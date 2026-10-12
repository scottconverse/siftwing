// Wigolo's CLI/HTTP/MCP shared-contract pattern, applied to reused platform services.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TOOLS, VERSION } from './operations.mjs';
const [operation = 'help', ...argumentsList] = process.argv.slice(2);
const commands = ['ask','search','research','extract','ocr','jobs','cancel','export','models','serve','mcp','doctor','version'];
if (['help','--help','-h'].includes(operation)) {
  console.log(`siftwing <command> <JSON arguments>\nCommands: ${commands.join(', ')}\nCanonical operations: ${TOOLS.map(tool => tool.name).join(', ')}\nUse jobs with runId for status; export with exactly one runId or collectionId; models with connectionId for inventory.\nDoctor supports --profile <generic|strix-halo-128|nvidia-16gb> before or after optional JSON. This overrides policy for this diagnostic only, without changing hardware or loading models.\nSIFTWING_URL defaults to http://127.0.0.1:4310. SIFTWING_TOKEN or <SIFTWING_DATA_DIR>/api-token authenticates.`);
} else if (['version','--version','-V'].includes(operation)) {
  console.log(VERSION);
} else {
  try {
    // Wigolo's flag bridge derives enum validation from shared tool schemas.
    // Reuse that contract here; the only new glue maps the required profile flag.
    let profile, raw = '{}', hasJson = false;
    for (let i = 0; i < argumentsList.length; i++) {
      const value = argumentsList[i];
      if (value === '--profile' || value.startsWith('--profile=')) {
        if (!['doctor', 'hardware_doctor'].includes(operation)) throw new Error('--profile is supported by doctor and hardware_doctor only');
        if (profile !== undefined) throw new Error('--profile may be specified only once');
        profile = value === '--profile' ? argumentsList[++i] : value.slice('--profile='.length);
        const allowed = TOOLS.find(tool => tool.name === 'doctor').inputSchema.properties.hardwareOverrides.properties.profile.enum;
        if (!allowed.includes(profile)) throw new Error('--profile requires generic, strix-halo-128 or nvidia-16gb');
      } else {
        if (value.startsWith('-')) throw new Error('Unknown CLI option');
        if (hasJson) throw new Error('Only one JSON argument object is accepted');
        raw = value; hasJson = true;
      }
    }
    const args = JSON.parse(raw);
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('JSON arguments must be an object');
    if (profile !== undefined) {
      const key = operation === 'doctor' ? 'hardwareOverrides' : 'overrides';
      const overrides = args[key] ?? {};
      if (typeof overrides !== 'object' || Array.isArray(overrides)) throw new Error('Hardware overrides must be an object');
      if (overrides.profile !== undefined && overrides.profile !== profile) throw new Error('--profile conflicts with the JSON hardware profile');
      args[key] = { ...overrides, profile };
    }
    if (operation === 'serve' || operation === 'mcp') {
      if (Object.keys(args).length) throw new Error('serve and mcp use environment configuration, without JSON arguments');
      if (operation === 'serve') await (await import('./server.mjs')).startService();
      else await import('./mcp.mjs');
    } else {
    const aliases = { ask:'ask_create',search:'web_search',research:'research_create',extract:'document_extract',ocr:'document_create',jobs:args.runId?'run_get':'runs_list',cancel:'run_abort',models:args.connectionId?'model_inventory':'model_connections_list',doctor:'doctor' };
    if (operation === 'export' && Number(!!args.runId)+Number(!!args.collectionId)!==1) throw new Error('export requires exactly one runId or collectionId');
    const canonical = operation === 'export' ? (args.runId?'research_export':'collection_export') : aliases[operation] ?? operation;
    if (!TOOLS.some(tool=>tool.name===canonical)) throw new Error('Unknown command or operation');
    const token = process.env.SIFTWING_TOKEN ?? readFileSync(join(resolve(process.env.SIFTWING_DATA_DIR ?? '.siftwing'), 'api-token'), 'utf8').trim();
    const url = new URL(process.env.SIFTWING_URL ?? 'http://127.0.0.1:4310');
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('CLI service URL must be HTTP loopback');
    if (!/^[a-z_]+$/.test(operation)) throw new Error('Invalid operation name');
    let requestTimeoutMs = 30000;
    if (canonical === 'document_extract' && args.routeId) {
      const completionTimeoutMs = args.timeoutMs ?? 60000;
      if (!Number.isInteger(completionTimeoutMs) || completionTimeoutMs < 1 || completionTimeoutMs > 150000) throw new Error('Schema completion timeoutMs must be an integer from 1 to 150000');
      requestTimeoutMs = completionTimeoutMs + 5000;
    }
    const response = await fetch(new URL(`/v1/tools/${canonical}`, url), { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(requestTimeoutMs) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? `HTTP ${response.status}`);
    console.log(JSON.stringify(result, null, 2));
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
