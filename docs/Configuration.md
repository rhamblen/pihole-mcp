# Configuration

All configuration is via environment variables. See
[`docker/.env.example`](../docker/.env.example) for a template.

## Instances

`PIHOLE_INSTANCES` is a comma-separated list of instance names (no spaces around
commas). Each name drives, by convention:

| Derived from name `piholeUR1` | Value |
|---|---|
| Env-var prefix (uppercased) | `PIHOLEUR1_` |
| Docker secret file (lowercased) | `/run/secrets/piholeur1_password` |
| `instance` selector shown to the AI | `piholeUR1` |

For each instance `<NAME>`:

| Variable | Required | Description |
|---|---|---|
| `<NAME>_BASE_URL` | Yes | Pi-hole base URL, e.g. `http://192.168.1.30` |
| `<NAME>_PASSWORD` | Yes* | Pi-hole API password. *Optional if a Docker secret is present. |
| `<NAME>_INSECURE_TLS` | No | `true` to skip TLS verification for self-signed certs (default `false`) |

### Single instance

```env
PIHOLE_INSTANCES=pihole
PIHOLE_BASE_URL=http://192.0.2.100
PIHOLE_PASSWORD=your-password
```

### Multiple instances

```env
PIHOLE_INSTANCES=primary,secondary
PRIMARY_BASE_URL=http://192.0.2.100
PRIMARY_PASSWORD=password1
SECONDARY_BASE_URL=https://198.51.100.101
SECONDARY_PASSWORD=password2
SECONDARY_INSECURE_TLS=true
```

## Passwords: env var vs Docker secret

The server resolves each instance's password in this order:

1. `<NAME>_PASSWORD` environment variable, if set and non-empty.
2. `/run/secrets/<name>_password` (lowercase), if that file exists.

Prefer Docker secrets for passwords (see [Deployment](Deployment.md)); reserve
env vars for the non-secret base URLs.

## Server settings

| Variable | Default | Description |
|---|---|---|
| `HOST` | `0.0.0.0` | Bind address |
| `PORT` | `3000` | Listen port (mapped to `8383` on the host in the example) |
| `TZ` | `UTC` | Container timezone |

## Endpoints

| Path | Purpose |
|---|---|
| `/mcp` | Streamable HTTP MCP endpoint |
| `/health` | `{"ok":true,"service":"pihole-mcp","version":"0.3.0"}` — confirms the live build |
