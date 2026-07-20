# The transport bug (why the upstream server never worked)

This fork exists to fix a fatal bug that made the upstream HTTP server unusable
with `mcp-remote` and any client that initializes more than once.

## Root cause

The upstream `src/index.ts` created a single `StreamableHTTPServerTransport` in
**stateful** mode at module load and connected it once at startup:

```ts
const transport = new StreamableHTTPServerTransport({
  sessionIdGenerator: () => crypto.randomUUID(),
});
await server.connect(transport);
```

A stateful `StreamableHTTPServerTransport` accepts exactly one `initialize` for
its lifetime. Every later one is rejected with:

```
-32600  Invalid Request: Server already initialized
```

`mcp-remote` is a proxy: it initializes its own upstream client connection
(claiming the only session), then forwards the downstream client's
`initialize` — which always fails. `mcp-remote` treats this as fatal and exits,
so no tools ever register. The failure is deterministic; restarting the
container cannot help, because the first client to connect consumes the session.

## Fix

Each `/mcp` request now gets a fresh `McpServer` + `StreamableHTTPServerTransport`
pair in **stateless** mode (`sessionIdGenerator: undefined`), torn down on
`res.on('close')`:

```ts
if (req.url?.startsWith('/mcp')) {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,   // stateless
    enableJsonResponse: true,
  });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res);
}
```

Repeated `initialize` calls now succeed, so `mcp-remote` and direct HTTP MCP
clients connect and register all 9 tools.

## Secondary fix: correct tool schemas

The migration from the low-level `Server` class to `McpServer` + `registerTool`
removed a hand-rolled `zodToJsonSchema` helper that only handled
string/number/boolean/enum and silently degraded arrays and nested objects to
`{ type: "string" }`. The SDK now emits correct JSON Schema for every tool input
(e.g. `limit` is a real bounded `integer` instead of a string).

## Verification

Two consecutive `initialize` calls both succeed (the second previously returned
`-32600`), and `tools/list` returns all 9 tools:

```
init#1 -> {"result":{...,"serverInfo":{"name":"pihole-mcp","version":"0.3.0"}},"id":1}
init#2 -> {"result":{...,"serverInfo":{"name":"pihole-mcp","version":"0.3.0"}},"id":1}
tools/list -> 9 tools
```

The same fix, kept minimal (transport lifecycle only, no `McpServer` migration),
was submitted upstream as [ranklancer/pihole-mcp#7](https://github.com/ranklancer/pihole-mcp/pull/7).
