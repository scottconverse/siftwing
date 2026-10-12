// Adapted from Wagalo src/lib/wagalo/streamable.ts, AGPL-3.0-or-later.
// Copyright upstream Wagalo contributors. See THIRD_PARTY_NOTICES.md.
import { randomUUID } from 'node:crypto';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema, isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { TOOLS, executeOperation, VERSION } from './operations.mjs';

export function createMcpServer(platform) {
  const server = new Server({ name: 'siftwing', version: VERSION }, { capabilities: { tools: {} }, instructions: 'Siftwing personal Actor workbench. Native Actors execute trusted local code. Inspect run status and retained results; successful execution does not establish factual support.' });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    try {
      const data = await executeOperation(platform, request.params.name, request.params.arguments ?? {}, { signal: extra.signal });
      const result = { data: data ?? null };
      return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: data?.ok === false };
    } catch (error) {
      return { content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }], isError: true };
    }
  });
  return server;
}

export function createMcpHttp(platform) {
  const sessions = new Map();
  const sweep = setInterval(() => {
    for (const [id, entry] of sessions) if (Date.now() - entry.used > 30 * 60000) { sessions.delete(id); void entry.server.close(); }
  }, 60000); sweep.unref();
  return {
    async handle(req, res, body, stateless = false) {
      if (stateless) {
        const server = createMcpServer(platform);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        res.once('close', () => { void server.close(); });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
        return;
      }
      const id = req.headers['mcp-session-id'];
      let entry = typeof id === 'string' ? sessions.get(id) : undefined;
      if (id && !entry) { res.writeHead(404); res.end('MCP session expired; initialize again'); return; }
      if (!entry) {
        if (req.method !== 'POST' || !isInitializeRequest(body)) { res.writeHead(400); res.end('Initialize an MCP session first'); return; }
        if (sessions.size >= 64) { res.writeHead(503); res.end('MCP session capacity reached'); return; }
        const server = createMcpServer(platform);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: randomUUID, enableJsonResponse: true,
          onsessioninitialized: sessionId => sessions.set(sessionId, { server, transport, used: Date.now() }) });
        await server.connect(transport);
        server.onclose = () => { if (transport.sessionId) sessions.delete(transport.sessionId); };
        entry = { server, transport, used: Date.now() };
      }
      entry.used = Date.now();
      await entry.transport.handleRequest(req, res, body);
    },
    async close() { clearInterval(sweep); await Promise.all([...sessions.values()].map(s => s.server.close())); sessions.clear(); },
  };
}
