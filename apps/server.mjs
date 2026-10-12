import http from 'node:http';
import { timingSafeEqual, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Platform } from '../packages/platform/index.mjs';
import { executeOperation, TOOLS, VERSION } from './operations.mjs';
import { createMcpHttp } from './mcp-adapter.mjs';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { probeHardware, resolveHardwareProfile } from '../packages/hardware/index.ts';
const appDir = fileURLToPath(new URL('.', import.meta.url));

export function loadToken(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const path = join(dataDir, 'api-token');
  if (!existsSync(path)) writeFileSync(path, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
  const token = readFileSync(path, 'utf8').trim();
  if (token.length < 24) throw new Error('API token must contain at least 24 characters');
  return token;
}
function authorized(req, token) {
  const value = req.headers.authorization;
  const supplied = typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : '';
  const a = Buffer.from(supplied), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > 1024 * 1024) throw Object.assign(new Error('Request body exceeds 1 MiB'), { statusCode: 413 }); chunks.push(chunk); }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return undefined;
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('Invalid JSON'), { statusCode: 400 }); }
}
function json(res, status, data) { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); }

export async function createHttpService({ platform, token, discovery, research, broker, hardwareProbe = probeHardware, port = 0, host = '127.0.0.1', schedulerIntervalMs = 1000 }) {
  if (!['127.0.0.1', '::1'].includes(host)) throw new Error('Service must bind to loopback');
  if (!token || token.length < 24) throw new Error('API token must contain at least 24 characters');
  const ownsEvidence = !platform.evidenceStore && !platform.evidence;
  platform.evidenceStore ??= platform.evidence ?? createEvidenceStore(platform.dataDir);
  const ownsDiscovery = !discovery && !platform.discovery;
  platform.discovery = discovery ?? platform.discovery ?? (await import('../packages/discovery/service.ts')).createDiscovery({ dataDir: platform.dataDir, evidenceStore: platform.evidenceStore });
  const ownsResearch = !research && !platform.research;
  platform.research = research ?? platform.research ?? (await import('../packages/research/index.ts')).createResearchService({ platform, discovery: platform.discovery, evidenceStore: platform.evidenceStore });
  const ownsBroker = !broker && !platform.broker;
  // Registering the broker performs no inventory, model load, hardware probe or generation.
  platform.broker = broker ?? platform.broker ?? (await import('../packages/broker/index.ts')).createModelBroker({ platform, secretResolver: async ref => /^[A-Za-z0-9_]{1,100}$/.test(ref) ? process.env[`SIFTWING_SECRET_${ref}`] : undefined });
  const previousDoctor = platform.hardwareDoctor;
  platform.hardwareDoctor = async overrides => resolveHardwareProfile(await hardwareProbe(), overrides);
  const previousHook = platform.onRunComplete;
  platform.onRunComplete = async (run, rows) => {
    const prior = previousHook ? await previousHook(run, rows) : [];
    const ids = [];
    // Ordinary arbitrary Actor data is NOT silently converted into source evidence.
    for (const row of rows) if (typeof row?.sourceUrl === 'string' && typeof row?.bytesBase64 === 'string' && typeof row?.text === 'string') {
      const result = await executeOperation(platform, 'evidence_import', { sourceUrl: row.sourceUrl, ...(row.finalUrl ? { finalUrl: row.finalUrl } : {}), ...(row.contentType ? { contentType: row.contentType } : {}), text: row.text, bytesBase64: row.bytesBase64, runId: run.id, completeness: row.completeness ?? 'partial', ...(row.retrievedAt ? { retrievedAt: row.retrievedAt } : {}) });
      ids.push(result.id);
    }
    return [...(Array.isArray(prior) ? prior : []), ...ids];
  };
  const mcp = createMcpHttp(platform);
  const server = http.createServer(async (req, res) => {
    const requestAbort = new AbortController();
    req.once('aborted', () => requestAbort.abort(new Error('Client disconnected')));
    res.once('close', () => { if (!res.writableEnded) requestAbort.abort(new Error('Client disconnected')); });
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    try {
      const authority = req.headers.host ?? '';
      if (!/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(authority)) return json(res, 403, { error: 'Invalid Host' });
      if (req.headers.origin && req.headers.origin !== `http://${authority}`) return json(res, 403, { error: 'Cross-origin requests are forbidden' });
      const path = new URL(req.url, `http://${authority}`).pathname;
      if (req.method === 'GET' && ['/', '/console.js', '/research-console.js', '/model-console.js'].includes(path)) {
        res.setHeader('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
        res.writeHead(200, { 'content-type': path === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
        res.end(readFileSync(join(appDir, path === '/' ? 'console.html' : path.slice(1)))); return;
      }
      if (!authorized(req, token)) return json(res, 401, { error: 'Bearer authentication required' });
      if (path === '/health' && req.method === 'GET') return json(res, 200, { ok: true, version: VERSION, backend: 'trusted-native', protocol: 'siftwing-v1', capabilities: TOOLS.map(tool => tool.name) });
      const body = req.method === 'POST' || req.method === 'PATCH' ? await readBody(req) : undefined;
      if (path === '/mcp/stream' || path === '/mcp/stateless') return await mcp.handle(req, res, body, path.endsWith('stateless'));
      if (path === '/v1/tools' && req.method === 'GET') return json(res, 200, { data: TOOLS });
      const opMatch = path.match(/^\/v1\/tools\/([a-z_]+)$/);
      if (opMatch && req.method === 'POST') return json(res, 200, { data: await executeOperation(platform, opMatch[1], body ?? {}, { signal: requestAbort.signal }) });
      const collection = { actors: ['actors_list', 'actor_create'], tasks: ['tasks_list', 'task_create'], runs: ['runs_list', null], schedules: ['schedules_list', 'schedule_create'], webhooks: ['webhooks_list', 'webhook_create'] };
      const list = path.match(/^\/v1\/(actors|tasks|runs|schedules|webhooks)$/);
      if (list) {
        const op = collection[list[1]][req.method === 'GET' ? 0 : req.method === 'POST' ? 1 : -1];
        if (op) return json(res, 200, { data: await executeOperation(platform, op, body ?? {}) });
      }
      const actor = path.match(/^\/v1\/(actors|tasks)\/([A-Za-z0-9_-]+)\/runs$/);
      if (actor && req.method === 'POST') return json(res, 202, { data: await executeOperation(platform, actor[1] === 'actors' ? 'actor_run' : 'task_run', { ...body, [actor[1] === 'actors' ? 'actorId' : 'taskId']: actor[2] }) });
      const run = path.match(/^\/v1\/runs\/([A-Za-z0-9_-]+)(?:\/(abort|dataset|records|logs))?$/);
      if (run && ((run[2] === 'abort' && req.method === 'POST') || (!run[2] || run[2] !== 'abort') && req.method === 'GET')) {
        const op = { abort: 'run_abort', dataset: 'dataset_get', records: 'records_get', logs: 'logs_get' }[run[2]] ?? 'run_get';
        const data = await executeOperation(platform, op, { runId: run[1] });
        return json(res, data === undefined || data === null ? 404 : 200, { data: data ?? null });
      }
      const schedule = path.match(/^\/v1\/schedules\/([A-Za-z0-9_-]+)$/);
      if (schedule && req.method === 'PATCH') return json(res, 200, { data: await executeOperation(platform, 'schedule_update', { scheduleId: schedule[1], patch: body ?? {} }) });
      if (path === '/v1/webhook-deliveries' && req.method === 'GET') return json(res, 200, { data: await executeOperation(platform, 'webhook_deliveries') });
      return json(res, 404, { error: 'Unknown endpoint' });
    } catch (error) { if (!res.headersSent) json(res, error.statusCode ?? 400, { error: error.message, code: error.code ?? 'OPERATION_FAILED', ...(error.receiptId ? { receiptId: error.receiptId } : {}), ...(error.admission ? { admission: error.admission } : {}), ...(error.hardware ? { hardware: error.hardware } : {}) }); else res.end(); }
  });
  let tickBusy = false;
  const tick = setInterval(async () => { if (tickBusy) return; tickBusy = true; try { await platform.tickSchedules(); await platform.deliverWebhooks(); } catch (error) { console.error(`Scheduler: ${error.message}`); } finally { tickBusy = false; } }, schedulerIntervalMs); tick.unref();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); });
  const address = server.address();
  return { server, url: `http://${host === '::1' ? '[::1]' : host}:${address.port}`, async close() { clearInterval(tick); await mcp.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); if (ownsBroker) { await platform.broker.close(); delete platform.broker; } if (ownsResearch) { await platform.research.close(); delete platform.research; } if (ownsDiscovery) { await platform.discovery.close(); delete platform.discovery; } platform.onRunComplete = previousHook; platform.hardwareDoctor = previousDoctor; if (ownsEvidence) { platform.evidenceStore.close(); delete platform.evidenceStore; } } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dataDir = resolve(process.env.SIFTWING_DATA_DIR ?? '.siftwing');
  const platform = new Platform({ dataDir, ...(process.env.SIFTWING_ACTOR_ROOT ? { actorRoot: resolve(process.env.SIFTWING_ACTOR_ROOT) } : {}) });
  const service = await createHttpService({ platform, token: process.env.SIFTWING_TOKEN ?? loadToken(dataDir), port: Number(process.env.SIFTWING_PORT ?? 4310) });
  console.log(`Siftwing console: ${service.url}. Token file: ${join(dataDir, 'api-token')}`);
  let stopping = false;
  const stop = async () => { if (stopping) return; stopping = true; await service.close(); await platform.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}
