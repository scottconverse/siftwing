import { Agent, fetch as undiciFetch } from "undici";
import { Parser } from "htmlparser2";
import { decodeHTML } from "entities";
import { isIP } from "node:net";
import { assertPublicHttpUrl, resolvePublic } from "./ssrf.ts";
import { operationSignal } from "./execution.ts";

export const UA = "Siftwing/0.1 (public research; https://github.com/scottconverse/siftwing)";
// Keep the fetch implementation and its Dispatcher on the same Undici version.
// Node's built-in fetch may carry an older, incompatible Dispatcher contract.
export const httpTransport = { async fetch(url: URL, options: RequestInit & { dispatcher: Agent }): Promise<Response> {
  return await undiciFetch(url, options as Parameters<typeof undiciFetch>[1]) as unknown as Response;
} };
export class EngineHttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; this.name = "EngineHttpError"; }
}
export type HttpOptions = { allowNotModified?: boolean; afterRequest?: () => void; beforeRequest?: (url: URL,signal:AbortSignal) => Promise<void>; transport?: typeof httpTransport.fetch; resolver?: typeof resolvePublic; timeoutMs?: number; accept?: string; headers?: Record<string, string>; maxBytes?: number; signal?: AbortSignal };
export async function readLimitedBytes(res: Response, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = []; let n = 0;
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > maxBytes) throw Object.assign(new Error(`Response exceeded byte limit (${maxBytes})`), { code: "BODY_LIMIT" });
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  return Buffer.concat(chunks);
}
export async function fetchBytes(url: string, opts: HttpOptions = {}) {
  const ctrl = new AbortController();
  const inherited = operationSignal(opts.signal);
  const signal = inherited ? AbortSignal.any([ctrl.signal, inherited]) : ctrl.signal;
  const overallTimer = setTimeout(() => ctrl.abort(Object.assign(new Error("HTTP watchdog timeout"), { code: "TIMEOUT" })), 180_000);
  let current = url;
  try {
    for (let hop = 0; hop <= 5; hop++) {
      signal.throwIfAborted();
      const target = assertPublicHttpUrl(current);
      try {
        await opts.beforeRequest?.(target, signal);
        signal.throwIfAborted();
        const addresses = await (opts.resolver ?? resolvePublic)(target.hostname);
        signal.throwIfAborted();
        const hopCtrl = new AbortController();
        const hopSignal = AbortSignal.any([hopCtrl.signal, signal]);
        const timer = setTimeout(() => hopCtrl.abort(Object.assign(new Error("HTTP timeout"), { code: "TIMEOUT" })), opts.timeoutMs ?? 7000);
        let dispatcher: Agent | undefined;
        try {
          signal.throwIfAborted();
          dispatcher = new Agent({ connect: { lookup: (_host, options, callback) => {
            const rows = addresses.map(address => ({ address, family: isIP(address) }));
            const selected = rows.find(r => !options.family || r.family === options.family) ?? rows[0];
            if (options.all) callback(null, rows);
            else callback(null, selected.address, selected.family);
          } } });
          hopSignal.throwIfAborted();
          const res = await (opts.transport ?? httpTransport.fetch)(target, { signal: hopSignal, redirect: "manual", headers: { "user-agent": UA, accept: opts.accept ?? "*/*", ...opts.headers }, dispatcher });
          if(res.status===304&&opts.allowNotModified){await res.body?.cancel();return {bytes:Buffer.alloc(0),contentType:res.headers.get('content-type')??'',status:304,finalUrl:target.toString(),headers:Object.fromEntries(res.headers.entries())};}
          if ([301, 302, 303, 307, 308].includes(res.status)) {
            await res.body?.cancel();
            const location = res.headers.get("location");
            if (!location) throw new EngineHttpError(res.status, `Redirect without location: ${current}`);
            const next = new URL(location, current);
            if (next.origin !== target.origin && opts.headers && Object.keys(opts.headers).some(k => /authorization|cookie|api[-_]?key|token|secret/i.test(k))) throw new Error("Refusing to forward credentials across redirect origins");
            current = next.toString();
          } else {
            if (!res.ok) { await res.body?.cancel(); throw Object.assign(new EngineHttpError(res.status, `${res.status} ${target}`),{retryAfter:res.headers.get('retry-after')}); }
            const bytes = await readLimitedBytes(res, opts.maxBytes ?? 2_000_000);
            return { bytes, contentType: res.headers.get("content-type") ?? "", status: res.status, finalUrl: target.toString(),headers:Object.fromEntries(res.headers.entries()) };
          }
        } finally {
          clearTimeout(timer);
          if (dispatcher) {
            try {
              if (hopSignal.aborted) await dispatcher.destroy();
              else await dispatcher.close();
            } catch { /* ignore cleanup errors */ }
          }
        }
      } finally {
        opts.afterRequest?.();
      }
    }
    throw Object.assign(new Error("Too many redirects"), { code: "REDIRECT_LIMIT" });
  } finally {
    clearTimeout(overallTimer);
  }
}
export async function fetchText(url: string, opts: HttpOptions = {}) {
  const { bytes, ...meta } = await fetchBytes(url, opts);
  return { ...meta, text: bytes.toString("utf8") };
}
export async function fetchJson<T>(url: string, opts: HttpOptions = {}): Promise<T> {
  return JSON.parse((await fetchText(url, { ...opts, accept: "application/json" })).text) as T;
}
export function htmlToMarkdown(html: string): string {
  let text = "", hidden = 0, pre = false;
  const links: string[] = [];
  const parser = new Parser({
    onopentag(name, attributes) {
      if (["script", "style", "noscript"].includes(name)) { hidden++; return; }
      if (hidden) return;
      if (name === "a") { links.push(attributes.href ?? ""); if (attributes.href) text += "["; }
      if (name === "code" && !pre) text += "`";
      if (/^h[1-6]$/.test(name)) text += `\n\n${"#".repeat(Number(name[1]))} `;
      if (["p", "div", "section", "article", "table"].includes(name)) text += "\n\n";
      if (["br", "tr"].includes(name)) text += "\n";
      if (name === "li") text += "\n- ";
      if (name === "td" || name === "th") text += " | ";
      if (name === "pre") { pre = true; text += "\n```\n"; }
    },
    ontext(value) { if (!hidden) text += pre ? value : value.replace(/\s+/g, " "); },
    onclosetag(name) {
      if (["script", "style", "noscript"].includes(name)) { hidden = Math.max(0, hidden - 1); return; }
      if (hidden) return;
      if (name === "a") { const href = links.pop(); if (href) text += `](${href.replace(/\)/g, "%29")})`; }
      if (name === "code" && !pre) text += "`";
      if (/^h[1-6]$/.test(name) || ["p", "div", "section", "article"].includes(name)) text += "\n\n";
      if (name === "tr") text += " |\n";
      if (name === "pre") { pre = false; text += "\n```\n"; }
    },
  }, { decodeEntities: true });
  parser.end(html);
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function stripHtml(html: string): string {
  let text = "", hidden = 0;
  const parser = new Parser({ onopentag(name) { if (["script", "style", "noscript"].includes(name)) hidden++; else if (!hidden) text += " "; }, ontext(value) { if (!hidden) text += value; }, onclosetag(name) { if (["script", "style", "noscript"].includes(name)) hidden = Math.max(0, hidden - 1); else if (!hidden) text += " "; } }, { decodeEntities: true });
  parser.end(html); return text.replace(/\s+/g, " ").trim();
}
export function decodeXml(s: string): string { return decodeHTML(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).trim(); }
