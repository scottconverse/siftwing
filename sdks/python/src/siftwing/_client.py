"""Synchronous Siftwing transport adapted from Wigolo's Python REST client.

No retry, cache, interpretation or local daemon. The shared Siftwing service
owns all work. Socket timeout is connect/read inactivity, not a total job deadline.
"""
from __future__ import annotations
import json
import math
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Optional
from ._errors import SiftwingAPIError, SiftwingConnectionError

_DEFAULT_BASE_URL = 'http://127.0.0.1:4310'
_LOOPBACK_HOSTS = frozenset({'127.0.0.1', 'localhost', '::1'})

def _is_loopback(base_url: str) -> bool:
    try:
        host = urllib.parse.urlsplit(base_url).hostname or ''
    except ValueError:
        return False
    return host.lower() in _LOOPBACK_HOSTS

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

# Adapted actual Wigolo opener: loopback never leaks bearer tokens to a proxy.
_NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect())
_REMOTE_OPENER = urllib.request.build_opener(_NoRedirect())

class Client:
    def __init__(self, base_url: Optional[str] = None, token: Optional[str] = None,
                 timeout: float = 60.0, *, token_file: Optional[str] = None,
                 max_response_bytes: int = 8 * 1024 * 1024) -> None:
        self._base_url = (base_url if base_url is not None else os.environ.get('SIFTWING_BASE_URL') or _DEFAULT_BASE_URL).rstrip('/')
        parts = urllib.parse.urlsplit(self._base_url)
        if parts.scheme not in ('http', 'https') or not parts.hostname or parts.username is not None or parts.password is not None or parts.query or parts.fragment or parts.path:
            raise ValueError('Base URL must be an HTTP(S) origin without credentials, path, query or fragment')
        try:
            parts.port
        except ValueError:
            raise ValueError('Invalid base URL port') from None
        self._timeout = self._validated_timeout(timeout)
        if not isinstance(max_response_bytes, int) or isinstance(max_response_bytes, bool) or not 1 <= max_response_bytes <= 64 * 1024 * 1024:
            raise ValueError('Response cap must be 1 through 64 MiB')
        self._max_response_bytes = max_response_bytes
        reference = token_file if token_file is not None else os.environ.get('SIFTWING_TOKEN_FILE')
        if token is not None:
            resolved_token = token
        elif token_file is not None:
            resolved_token = self._read_token(reference)
        else:
            resolved_token = os.environ.get('SIFTWING_TOKEN') or (self._read_token(reference) if reference else None)
        if resolved_token is not None and (not isinstance(resolved_token, str) or len(resolved_token) > 4096 or any(ord(char) < 32 or ord(char) == 127 for char in resolved_token)):
            raise ValueError('Invalid bearer token')
        self._token = resolved_token
        if self._token and parts.scheme == 'http' and not _is_loopback(self._base_url):
            raise ValueError('Bearer tokens require HTTPS for remote origins')
        self._urlopen = _NO_PROXY_OPENER.open if _is_loopback(self._base_url) else _REMOTE_OPENER.open

    @staticmethod
    def _read_token(reference: str) -> str:
        try:
            with open(reference, 'r', encoding='utf-8') as stream:
                token = stream.read(4097).strip()
        except (OSError, UnicodeError):
            raise ValueError('Token file cannot be read') from None
        if not token or len(token) > 4096:
            raise ValueError('Token file is empty or too large')
        return token

    @staticmethod
    def _validated_timeout(value: float) -> float:
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0 or value > 86400:
            raise ValueError('Timeout must be finite seconds greater than zero and at most 86400')
        return float(value)

    def _headers(self) -> dict[str, str]:
        headers = {'Content-Type': 'application/json', 'Accept': 'application/json'}
        if self._token:
            headers['Authorization'] = f'Bearer {self._token}'
        return headers

    def _read_bounded(self, response) -> bytes:
        raw = response.read(self._max_response_bytes + 1)
        if len(raw) > self._max_response_bytes:
            raise SiftwingConnectionError('Siftwing response exceeds configured byte limit')
        return raw

    @staticmethod
    def _parse_ok(raw: bytes) -> Any:
        def reject_nonfinite(value):
            raise ValueError('Nonfinite JSON number')
        try:
            return json.loads(raw.decode('utf-8'), parse_constant=reject_nonfinite)
        except (UnicodeError, ValueError, RecursionError):
            # Never quote raw bodies: a proxy/provider can echo credentials.
            raise SiftwingConnectionError('Siftwing returned invalid UTF-8 JSON') from None

    def _api_error_from_http(self, exc: urllib.error.HTTPError) -> SiftwingAPIError:
        retry_after = None
        try:
            retry_after = int(exc.headers.get('Retry-After', '').strip())
        except (ValueError, AttributeError):
            pass
        code = None
        try:
            envelope = self._parse_ok(self._read_bounded(exc))
            candidate = envelope.get('code') if isinstance(envelope, dict) else None
            if isinstance(candidate, str) and re.fullmatch(r'[A-Z][A-Z0-9_]{0,79}', candidate) and (not self._token or self._token not in candidate):
                code = candidate
        except (SiftwingConnectionError, OSError):
            pass
        finally:
            exc.close()
        return SiftwingAPIError(f'Siftwing API error {exc.code}', status=exc.code, code=code, retry_after=retry_after)

    def _request(self, method: str, path: str, *, body=None, timeout=None) -> Any:
        data = json.dumps(body, allow_nan=False).encode('utf-8') if body is not None else None
        if data is not None and len(data) > 1024 * 1024:
            raise ValueError('Siftwing request exceeds 1 MiB')
        req = urllib.request.Request(f'{self._base_url}{path}', data=data, method=method, headers=self._headers())
        effective_timeout = self._validated_timeout(timeout) if timeout is not None else self._timeout
        try:
            with self._urlopen(req, timeout=effective_timeout) as response:
                return self._parse_ok(self._read_bounded(response))
        except urllib.error.HTTPError as exc:
            raise self._api_error_from_http(exc) from None
        except (urllib.error.URLError, ConnectionError, OSError):
            raise SiftwingConnectionError('Could not connect to the Siftwing service, or request timed out') from None

    def call(self, name: str, arguments: Optional[dict[str, Any]] = None, *, timeout=None) -> Any:
        if not isinstance(name, str) or not re.fullmatch('[a-z_]+', name):
            raise ValueError('Invalid Siftwing operation name')
        if arguments is not None and not isinstance(arguments, dict):
            raise ValueError('Operation arguments must be an object')
        envelope = self._request('POST', f'/v1/tools/{name}', body=arguments or {}, timeout=timeout)
        if not isinstance(envelope, dict) or 'data' not in envelope:
            raise SiftwingConnectionError('Siftwing response lacks the data envelope')
        return envelope['data']

    def health(self, *, timeout=None):
        return self._request('GET', '/health', timeout=timeout)

    def list_tools(self, *, timeout=None):
        envelope = self._request('GET', '/v1/tools', timeout=timeout)
        if not isinstance(envelope, dict) or not isinstance(envelope.get('data'), list):
            raise SiftwingConnectionError('Siftwing tool catalog is invalid')
        return envelope['data']

    def close(self):
        """No owned daemon or background thread; each response is closed per call."""

    def _call_tool(self, tool, params, timeout=None):
        # Adapted Wigolo _call_tool: omit unset optional parameters only.
        return self.call(tool, {key: value for key, value in params.items() if value is not None}, timeout=timeout)

    def search(self, query=None, *, cursor=None, category=None, max_results=None,
               engines=None, force_refresh=None, timeout=None):
        return self._call_tool('web_search', {'query':query, 'cursor':cursor, 'category':category, 'maxResults':max_results, 'engines':engines, 'forceRefresh':force_refresh}, timeout)

    def fetch(self, url, *, max_chars=None, force_refresh=None, timeout=None):
        return self._call_tool('web_fetch', {'url':url, 'maxChars':max_chars, 'forceRefresh':force_refresh}, timeout)

    def extract(self, *, evidence_id=None, url=None, mode=None, schema=None, route_id=None, max_tokens=None, timeout_ms=None, max_prompt_chars=None, max_source_chars=None, max_repairs=None, max_chars=None, force_refresh=None, timeout=None):
        return self._call_tool('document_extract', {'evidenceId':evidence_id, 'url':url, 'mode':mode, 'schema':schema, 'routeId':route_id, 'maxTokens':max_tokens, 'timeoutMs':timeout_ms, 'maxPromptChars':max_prompt_chars, 'maxSourceChars':max_source_chars, 'maxRepairs':max_repairs, 'maxChars':max_chars, 'forceRefresh':force_refresh}, timeout)

    def research(self, question, *, requirements=None, seed_urls=None, max_searches=None,
                 max_fetches=None, deadline_ms=None, timeout=None):
        return self._call_tool('research_create', {'question':question, 'requirements':requirements, 'seedUrls':seed_urls, 'maxSearches':max_searches, 'maxFetches':max_fetches, 'deadlineMs':deadline_ms}, timeout)

    def list_jobs(self, *, timeout=None):
        return self.call('runs_list', timeout=timeout)

    def job_status(self, run_id, *, timeout=None):
        return self.call('run_get', {'runId':run_id}, timeout=timeout)

    def cancel(self, run_id, *, timeout=None):
        return self.call('run_abort', {'runId':run_id}, timeout=timeout)

    def pause(self, run_id, *, timeout=None):
        return self.call('research_pause', {'runId':run_id}, timeout=timeout)

    def resume(self, run_id, *, timeout=None):
        return self.call('research_resume', {'runId':run_id}, timeout=timeout)

    def result(self, run_id, *, timeout=None):
        return self.call('research_result', {'runId':run_id}, timeout=timeout)

    def export(self, run_id, *, format='json', timeout=None):
        return self.call('research_export', {'runId':run_id, 'format':format}, timeout=timeout)

    def create_collection(self, name, *, evidence_ids=None, pinned=None, timeout=None):
        return self._call_tool('collection_create', {'name':name, 'evidenceIds':evidence_ids, 'pinned':pinned}, timeout)

    def get_collection(self, collection_id, *, timeout=None):
        return self.call('collection_get', {'collectionId':collection_id}, timeout=timeout)

    def list_collections(self, *, timeout=None):
        return self.call('collection_list', timeout=timeout)

    def add_to_collection(self, collection_id, evidence_ids, *, timeout=None):
        return self.call('collection_add', {'collectionId':collection_id, 'evidenceIds':evidence_ids}, timeout=timeout)

    def pin_collection(self, collection_id, pinned, *, timeout=None):
        return self.call('collection_pin', {'collectionId':collection_id, 'pinned':pinned}, timeout=timeout)

    def export_collection(self, collection_id, *, format='json', timeout=None):
        return self.call('collection_export', {'collectionId':collection_id, 'format':format}, timeout=timeout)

    def evidence_page(self, evidence_id, *, offset=None, size=None, timeout=None):
        return self._call_tool('evidence_page', {'evidenceId':evidence_id, 'offset':offset, 'size':size}, timeout)

    def evidence_search(self, query, *, limit=None, collection_id=None, timeout=None):
        return self._call_tool('evidence_search', {'query':query, 'limit':limit, 'collectionId':collection_id}, timeout)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()
