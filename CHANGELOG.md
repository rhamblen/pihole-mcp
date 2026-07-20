# Changelog

All notable changes to this fork of pihole-mcp are recorded here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project follows [Semantic Versioning](https://semver.org/).

Convention: work is committed locally during a session and recorded here under
**[Unreleased]**. When a session is confirmed finished, the entry is versioned,
dated, and pushed to GitHub with a matching tag and Release — so the repository
always reflects the project's true current status.

## [Unreleased]
### Changed
- **Repository restructure** to match the standard layout: Docker build files
  moved under `docker/` (`Dockerfile`, `docker-compose.example.yml`,
  `.env.example`), documentation moved under `docs/` (`Transport-Fix.md`,
  `Configuration.md`, `Deployment.md`, and per-release notes under
  `docs/releases/`). Added root `CHANGELOG.md`, `VERSION`, and `.gitattributes`
  (LF endings for Linux-run files). The GitHub Actions workflow now builds with
  `file: docker/Dockerfile` and the repo root as context; no change to the
  published image.

## [0.3.0] - 2026-07-20
Fork of [ranklancer/pihole-mcp](https://github.com/ranklancer/pihole-mcp).
Full notes: [docs/releases/v0.3.0.md](docs/releases/v0.3.0.md).

### Fixed
- **Fatal HTTP transport bug.** The upstream server created a single stateful
  `StreamableHTTPServerTransport` at startup, which accepts exactly one
  `initialize` for its lifetime and rejects every later one with
  `-32600 Invalid Request: Server already initialized`. This broke `mcp-remote`
  (which initializes twice) so no tools ever registered. Each `/mcp` request now
  gets a fresh stateless server + transport pair, torn down on response close.
  See [docs/Transport-Fix.md](docs/Transport-Fix.md).

### Changed
- Migrated from the low-level `Server` class to `McpServer` + `registerTool`,
  removing a hand-rolled `zodToJsonSchema` helper that degraded array and nested
  inputs to `{ type: "string" }`. Tool input schemas are now correct.
- Committed `package-lock.json` so the Dockerfile's `npm ci` is reproducible.

### Added
- GitHub Actions workflow publishing a multi-arch (amd64/arm64) image to
  `ghcr.io/rhamblen/pihole-mcp` on release (semver + `latest` tags).
- Deployment guide for pulling the prebuilt GHCR image with Docker secrets.
