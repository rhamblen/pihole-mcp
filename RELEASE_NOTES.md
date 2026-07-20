# v0.3.0 — Transport fix + GHCR image

This is the first release of the [rhamblen](https://github.com/rhamblen/pihole-mcp) fork of
[ranklancer/pihole-mcp](https://github.com/ranklancer/pihole-mcp). All credit for the Pi-hole
v6 client, multi-instance configuration, and tool design goes to the original author.

## The bug this fixes

The upstream server created a single `StreamableHTTPServerTransport` in **stateful** mode at
module load and connected it once at startup. A stateful transport accepts exactly one
`initialize` for its lifetime — every later one is rejected with:

```
-32600  Invalid Request: Server already initialized
```

Proxies such as `mcp-remote` initialize their own upstream client connection (consuming the
only session), then forward the downstream client's `initialize`, which always fails. The proxy
treats this as fatal and exits, so **no tools ever registered**. This made the server unusable
for any `mcp-remote` user — deterministically, with no workaround.

## What changed

- **Stateless per-request transport.** Each `/mcp` request now gets a fresh `McpServer` +
  `StreamableHTTPServerTransport` (`sessionIdGenerator: undefined`), torn down on
  `res.on('close')`. Repeated `initialize` calls succeed; the double-init that proxies perform
  no longer breaks anything.
- **Migrated to `McpServer` + `registerTool`.** This removes a hand-rolled `zodToJsonSchema`
  helper that silently degraded array and nested-object inputs to `{type: "string"}`. Tool
  input schemas are now emitted correctly by the SDK.
- **Prebuilt image on GHCR.** A GitHub Actions workflow builds and pushes a multi-arch
  (amd64/arm64) image to `ghcr.io/rhamblen/pihole-mcp` on every release. Pull a known artifact
  instead of building locally:
  ```bash
  docker pull ghcr.io/rhamblen/pihole-mcp:0.3.0   # or :latest
  ```
- **Reproducible builds.** `package-lock.json` is now committed so the Dockerfile's `npm ci`
  is deterministic.
- **Version bump to 0.3.0** across `package.json`, `server.json`, README, and the `/health`
  endpoint — so `curl .../health` confirms which build is live.

## Verify

```bash
curl http://<host>:8383/health
# {"ok":true,"service":"pihole-mcp","version":"0.3.0"}
```

Connect Claude Desktop directly with `{"url": "http://<host>:8383/mcp"}` — no `mcp-remote`
proxy required. All 9 tools should register.
