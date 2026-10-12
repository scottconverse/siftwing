// Wigolo's CLI/HTTP/MCP shared-contract pattern, applied to reused platform services.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TOOLS } from './operations.mjs';
const [operation = 'help', raw = '{}'] = process.argv.slice(2);
if (operation === 'help' || operation === '--help') {
  console.log(`siftwing <operation> <JSON arguments>\nOperations: ${TOOLS.map(tool => tool.name).join(', ')}\nSIFTWING_URL defaults to http://127.0.0.1:4310. SIFTWING_TOKEN or <SIFTWING_DATA_DIR>/api-token authenticates.`);
} else {
  try {
    const args = JSON.parse(raw);
    const token = process.env.SIFTWING_TOKEN ?? readFileSync(join(resolve(process.env.SIFTWING_DATA_DIR ?? '.siftwing'), 'api-token'), 'utf8').trim();
    const url = new URL(process.env.SIFTWING_URL ?? 'http://127.0.0.1:4310');
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('CLI service URL must be HTTP loopback');
    if (!/^[a-z_]+$/.test(operation)) throw new Error('Invalid operation name');
    const response = await fetch(new URL(`/v1/tools/${operation}`, url), { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? `HTTP ${response.status}`);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
