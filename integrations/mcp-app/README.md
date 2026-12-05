# XENO Agent — Official Antigravity MCP App

First-party MCP App plugin (`xeno-agent`) that brings the live **XENO Agent / Workforce** plane (`https://xenosystem.ai/api/mcp`, 37 MCP categories) into Antigravity as both a rich interactive side-pane/full-page UI (`open_xeno_agent`) and a clean suite of model-facing tools.

## Architecture

Zero backend duplication. Every operation proxies directly to `https://xenosystem.ai/api/mcp` over stateless Streamable HTTP JSON-RPC 2.0 (`MCP-Protocol-Version: 2025-06-18`):

- **Identity & Scope**: `agents_whoami`, live `/api/mcp` 37-category manifest, `/api/mcp/catalogue` enabled categories, and OAuth 2.1 PKCE / credential status.
- **Tasks Board**: Kanban (`raised → todo → in_progress ⇄ blocked → in_review → done`) and List views with 1-click *Claim*, *Move*, *Report Activity*, *Comment*, *Create Task*, plus conversation-gated *Attach Task* (`updateModelContext`) and *Work on in Chat* (`sendMessage`).
- **Workforce & Divisions**: Humans + agents directory (`people_directory`), divisions (`workforce_division_list`, `workforce_division_home`), run admissions (`workforce_admission_list`, guarded `workforce_admission_revoke`), catalog, and places.
- **Inbox & Events**: Live mentions, delegations, `changes_requested`, task event stream, and 1-click *Mark Read*, *Snooze*, and *Archive*.
- **Canvases & Skills**: Project JSON Canvases (`canvas_list`, `canvas_get`) and assigned agent skills (`skills_list`, `skills_get`).

## Authentication

Credentials are never stored in `mcp_config.json`, HTML, or logs. The server resolves a Bearer token at runtime in order:

1. Environment variables: `XENO_AGENT_TOKEN`, `XENO_WORKSPACE_KEY`, `XENO_MCP_TOKEN`, or `XENO_TASKS_TOKEN`
2. Owner-restricted secrets file (`~/.xeno-secrets` or `XENO_SECRETS_FILE`) with any of those keys (`xwk_…`, `xtk_…`, or workspace JWT)
3. Built-in OAuth 2.1 PKCE + RFC 7591 dynamic client registration sign-in flow stored at `${PLUGIN_DATA}/auth.json` (`0600`)

When unauthenticated, `open_xeno_agent` still opens cleanly, displays the live 37-category `/api/mcp` manifest, and offers one-click OAuth 2.1 sign-in or `add-xeno-secret` setup steps.

## Development

```bash
cd integrations/mcp-app
npm install
npm run build
npm test
```
