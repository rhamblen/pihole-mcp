#!/usr/bin/env node
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { toolDefs } from './tools.js';

const VERSION = '0.3.0';
const PORT = parseInt(process.env.PORT ?? '3000', 10);
const HOST = process.env.HOST ?? '0.0.0.0';

// ── MCP server factory ──────────────────────────────────────────────
//
// The transport runs stateless: a fresh McpServer + transport pair per
// request, torn down when the response closes. A single stateful
// transport accepts exactly one `initialize` for its lifetime and
// rejects every later one with -32600 "Server already initialized",
// which breaks proxies like mcp-remote that initialize twice.

function buildServer(): McpServer {
  const server = new McpServer({ name: 'pihole-mcp', version: VERSION });

  for (const t of toolDefs) {
    server.registerTool(
      t.name,
      {
        description: t.description,
        inputSchema: (t.schema as z.ZodObject<z.ZodRawShape>).shape,
      },
      async (args: Record<string, unknown>) => {
        try {
          const result = await t.handler(args);
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
          };
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          return { isError: true, content: [{ type: 'text' as const, text: msg }] };
        }
      },
    );
  }
  return server;
}

// ── HTTP transport ──────────────────────────────────────────────────

const httpServer = http.createServer(async (req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'pihole-mcp', version: VERSION }));
    return;
  }

  if (req.url?.startsWith('/mcp')) {
    const server = buildServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless
      enableJsonResponse: true,
    });

    res.on('close', () => {
      transport.close();
      server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (err) {
      console.error('mcp request failed:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error' },
          id: null,
        }));
      }
    }
    return;
  }

  res.writeHead(404).end('not found');
});

httpServer.listen(PORT, HOST, () => {
  console.log(`pihole-mcp v${VERSION} listening on http://${HOST}:${PORT}`);
});

function shutdown() { httpServer.close(); process.exit(0); }
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
