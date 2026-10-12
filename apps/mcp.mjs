// Adapted Wagalo SDK tool registration; stdio does not create a second platform owner.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { VERSION } from './operations.mjs';
import { MCP_TOOLS, canonicalMcpName } from './mcp-adapter.mjs';
const url = new URL(process.env.SIFTWING_URL ?? 'http://127.0.0.1:4310');
if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('MCP upstream must be HTTP loopback');
const token = process.env.SIFTWING_TOKEN ?? readFileSync(join(resolve(process.env.SIFTWING_DATA_DIR ?? '.siftwing'), 'api-token'), 'utf8').trim();
const server = new Server({ name: 'siftwing', version: VERSION }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: MCP_TOOLS }));
server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
  try {
    const canonical = canonicalMcpName(request.params.name);
    const response = await fetch(new URL(`/v1/tools/${canonical}`, url), { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(request.params.arguments ?? {}), signal: AbortSignal.any([extra.signal, AbortSignal.timeout(30000)]) });
    const result = await response.json();
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: !response.ok || result.data?.ok === false };
  } catch (error) { return { content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }], isError: true }; }
});
await server.connect(new StdioServerTransport());
