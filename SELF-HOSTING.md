# Self-Hosting XENOsystem (`xeno-platform`)

`xeno-platform` is open source under the **[GNU Affero General Public License v3.0](LICENSE)** (with a [Commercial Dual-License](COMMERCIAL-LICENSE.md) available for organizations that want closed-source redistribution without AGPLv3 copyleft obligations).

Self-hosted XENOsystem runs **100% independently with zero vendor lock-in** — no mandatory XENO Cloud account, no watermarks, and no required XENO API credits.

## 1. Prerequisites

- Docker Engine 24+ with Docker Compose v2 (`docker compose`) and BuildKit enabled
- 4+ GB RAM recommended for building the frontend bundle

## 2. Generate Secrets & Start in 3 Commands

```bash
cp .env.selfhost.example .env.selfhost
```

Generate strong unique secrets and paste them into `.env.selfhost`:

```bash
node -e "const c=require('crypto'); console.log('POSTGRES_PASSWORD='+c.randomBytes(24).toString('hex')+'\nREDIS_PASSWORD='+c.randomBytes(24).toString('hex')+'\nJWT_SECRET='+c.randomBytes(48).toString('hex')+'\nSECRET_BOX_KEY='+c.randomBytes(32).toString('base64')+'\nLEDGER_SERVICE_TOKEN='+c.randomBytes(32).toString('hex'))"
```

Launch the full stack (PostgreSQL + pgvector, Redis, Express Backend, Nginx Frontend):

```bash
docker compose --env-file .env.selfhost -f docker-compose.selfhost.yml up -d --build
```

Open **`http://localhost:8080`** and create your first account. On first startup, the backend applies all PostgreSQL migrations automatically.

## 3. Connect Your Own AI, Storage & Compute (Zero Lock-In)

After signing in, open **Settings → Connections** (`/workspace/settings/connections`) or **Overview → Integrations** (`/overview/integrations`):

- **Personal AI Subscriptions (€0 credits):** Run `npx -y @xenosystem/acp connect` on your computer to pair Google Antigravity, Claude Code, Codex CLI, Gemini CLI, Kimi CLI, or OpenCode 1:1 with zero credential custody.
- **BYO Commercial API Keys & Local Models:** Connect OpenAI, Anthropic, Google Gemini, OpenRouter, Azure OpenAI, Ollama, or local `xeno-rt`.
- **BYO Storage:** Connect AWS S3, Cloudflare R2, MinIO, Backblaze B2 (SigV4), Google Drive, Microsoft OneDrive, WebDAV / Nextcloud, or GitHub Repository Storage.
- **BYO Compute:** Route compute to your Local PC (`Anima Local PC Hand`), your own self-hosted HTTPS `ComputeBackend`, RunPod, Hetzner Cloud, AWS EC2 (SigV4), Modal, or a public SSH GPU server.
- **Optional All-in-One:** If you prefer managed cloud sync, Spot GPUs, Blueprint Snapshots, and multi-model routing under one credit wallet, you can plug into hosted **XENO Cloud** and **XENO Compute** at `https://xenosystem.ai`.

## Production Reverse Proxy Notes

- Place Caddy, Nginx, or Cloudflare Tunnel in front of `localhost:8080` to terminate HTTPS/TLS.
- Update `XENO_SITE_ORIGIN` and `AUTH_FRONTEND_URL` in `.env.selfhost` to your HTTPS origin (`https://xeno.yourdomain.com`).
- Back up `SECRET_BOX_KEY` and the `xeno_selfhost_pg` volume securely.
