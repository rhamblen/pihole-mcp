# Deployment

The recommended path is to pull the prebuilt multi-arch image from GHCR — no
local build. Images are published on every release by
[`.github/workflows/docker.yml`](../.github/workflows/docker.yml).

```bash
docker pull ghcr.io/rhamblen/pihole-mcp:0.3.0   # or :latest
```

## Docker Compose

The build/deploy files live under [`docker/`](../docker):

| File | Purpose |
|---|---|
| `docker/Dockerfile` | Multi-stage build (build context is the **repo root**). |
| `docker/docker-compose.example.yml` | Example stack: pulls the GHCR image, maps `8383:3000`, passwords via Docker secrets, hardened. |
| `docker/.env.example` | Template for instance names + base URLs (non-secret). |

### Steps

```bash
cd docker
cp docker-compose.example.yml docker-compose.yml
cp .env.example .env
# Edit .env with your instance names and base URLs.

mkdir -p secrets
printf '%s' 'your-pihole-password' > secrets/pihole_password
chmod 600 secrets/pihole_password

docker compose pull
docker compose up -d
```

Passwords are provided as Docker secrets (files under `docker/secrets/`), which
the server reads from `/run/secrets/<instance>_password`. See
[Configuration](Configuration.md) for the naming rules.

## Building from source

If you don't want the prebuilt image, build with the repo root as context and
the Dockerfile under `docker/`:

```bash
docker build -f docker/Dockerfile -t pihole-mcp:local .
```

## Verify a deploy

```bash
curl http://<host>:8383/health
# {"ok":true,"service":"pihole-mcp","version":"0.3.0"}

docker ps --filter name=pihole-mcp --format '{{.ID}}  {{.Image}}  {{.Status}}'
# The container ID must change after a real redeploy — a restart alone keeps
# the old ID.
```

Then connect your MCP client directly (no `mcp-remote` proxy needed):

```json
{ "mcpServers": { "pihole": { "url": "http://<host>:8383/mcp" } } }
```
