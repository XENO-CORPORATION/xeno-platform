# XENO Platform — Changelog

Newest first. The record of each deploy is XENO Index's release record (`/workspace/releases`); this file is the
plain-words account of what changed. It starts here; earlier history is in `git log` and that record.

## 2026-12-17

**Shipped Full-Scale Platform Loop (Live Overview Command Center, XENO ANIMA v3 "One Agent to Rule Them All", and Agent Interface `Anima` & `Swarms` Tab Bridge) (`20261217010000-xeno-anima-v3.sql`, `commandCenter.js`, `animaEngine.js`, `animaService.js`, `animaWakeWorker.js`, `animaRoutes.js`, `workspaceAreaRoutes.js`, `xenoTasks.js`, `index.js`, `platform-home.js`, `platform-work.js`, `platform-anima.js`, `platform-agent-remote.js`, `homes.css`, `app.js`).**
- **Stage 1 — Live Overview Command Center & Real-Time Loop (`commandCenter.js`, `workspaceAreaRoutes.js`, `platform-home.js`, `platform-work.js`, `homes.css`, `app.js`):** Added concurrent server aggregator `GET /api/workspace/command-center`, live SSE stream `GET /api/workspace/events`, and real Project Activity feed `GET /api/workspace/projects/:projectId/activity` (replacing placeholder empty states). Wired unified `Needs you` (tasks, approvals, agent runs, pending Anima approvals with inline Approve/Reject), live `Running now` across all 6 execution surfaces, live `Divisions` command strip, real Postgres-hydrated `Projects` health/task rollups, mode-native 7-day KPIs, unified `Recent work` across `Your modes`, Universal Quick-Dispatch bar, and live Anima Pulse & Proactive Executive Brief slot on Overview.
- **Stage 2 — XENO ANIMA v3 ("One Agent to Rule Them All") (`20261217010000-xeno-anima-v3.sql`, `animaEngine.js`, `animaService.js`, `animaWakeWorker.js`, `animaRoutes.js`, `platform-anima.js`):** Built multi-engine execution (`auto | personal_acp | xeno_api | cloud_agent`) with live dynamic XENO API + Personal ACP model discovery (`GET /api/v2/anima/models`), native OpenAI-compatible tool loop spanning all 37 XENOsystem MCP domains plus connected Cloud Browser tools, mechanical human-in-the-loop approval pauses (`anima_approvals` with Approve & Auto-Resume / Reject synced to Overview `Needs you`), 1-click Proactive Morning Executive Brief presets (`POST /api/v2/anima/minds/:id/presets/morning-brief`), NFR-09-safe platform `task_event` triggers via `xenoTasks.onTaskTransition`, hybrid semantic + lexical Soul recall with Division Collective Skills promotion, true sequential output-chaining `handoff` & delegate→Lead `orchestrate` Swarms, and 6 real outreach connectors (`comms`, `telegram` Bot API, `discord`, `slack`, `email` via Resend, `webhook`).
- **Stage 3 — Agent Interface `Anima` & `Swarms` Tab Bridge (`platform-agent-remote.js`, `platform-anima.js`):** Added native top-bar tabs inside Workspace XENO Agent (`Agent · Cloud & PCs | Anima · 24/7 | Swarms`), dedicated Anima left-panel Mind & Swarm navigation sidebar when viewing Anima/Swarms inside Agent, `PLATFORM_SCREENS.anima`, and `xeno-remote:anima-summary` / `xeno-remote:anima-wake` postMessage bridges for `remote.xenosystem.ai` and desktop Agent Interface.

## 2026-12-16

**Upgraded XENO Canvas Studio v2 — Full-Scale Ecosystem Integration (Native `xeno-edit` Image/Video Tools, Live AI Agent / ACP Execution Nodes, Unified Storage/Stock/Brand/Workspace Library, XENO Post Drafting, Interactive Minimap, Marquee Align & Strict Square Small-Corner Controls) (`canvasMediaTools.js`, `canvasAgentRun.js`, `canvases.js`, `canvasMcp.js`, `canvasRoutes.js`, `canvas-tools.js`, `platform-canvas.js`, `canvas-director3d.js`, `canvas-nodes.css`, `index.html`, `vite-workspace.mjs`).**
- **Strict Zero-Circles / Small-Corner Controls (`canvas-nodes.css`, `index.html`, `canvas-director3d.js`):** Replaced every native circular range slider thumb and native blue rounded checkbox across Canvas, Generator Settings, XENO Edit Studio, and 3D Director with custom monochrome square small-corner knobs (`10×14px`, `2px` radius) and square checkboxes (`15×15px`, `2px` radius); tightened all Canvas base container radii to `<= 4px`, replaced Scene tree visibility dots with crisp square toggles, gave every 3D character preset a distinct geometric silhouette icon, and shortened shot filenames to `3D-Shot-HHMMSS.png`.
- **Native XENO Edit Studio Tools (`canvasMediaTools.js`, `canvas-tools.js`, `POST /api/canvases/:id/media/process`):** Wired our own Rust `/opt/xeno-bin/xeno-edit` binary directly into Image & Video floating action bars (`Cutout` via `bg-remove-wand`, `Chroma Key`, `Trim` via `crop-content`, `Vector SVG` via vtracer, interactive `Edit FX` color-grade/filter/resize modal, plus video `Frame` grab, `Audio` MP3 extraction, and `GIF` export), persisting every output straight into XENO Library and wiring it beside the source card.
- **Live AI Agent / ACP Execution Nodes (`canvasAgentRun.js`, `canvases.js`, `canvasMcp.js`, `POST /api/canvases/:id/agent/run`):** Added first-class `agent` Canvas nodes that read ALL wired upstream Notes, Tasks, Docs, Media prompts, 3D Director scenes, and `# Frame` contents as live context, running on either the user's connected **Personal ACP bridge** (`acp::...`) or live XENO Platform text models (`Brief | Prompt | Storyboard | Task Spec` modes) with 1-click handoff (`→ Image`, `→ Video`, `→ Task`, `Copy`).
- **Unified Ecosystem Library, XENO Post Drafting & Infinite-Board Ergonomics (`platform-canvas.js`, `canvas-tools.js`):** Expanded the slide-out Library drawer into 4 live tabs (`Storage | Stock | Brand | Workspace`) pulling live CC0 XENO Stock, Brand Kit color swatches/voice briefs, and Tasks/Projects/Chats/Divisions onto Canvas; added `Draft in XENO Post` modal (`POST /api/publish/posts`), multi-option `Export` menu (Timeline MP4, Board PNG snapshot, Selected media, XENO Post, JSON Canvas), collapsible interactive **Minimap**, `Ctrl+K` / `/` **Quick Node Jump**, and `Shift+drag` **Marquee Multi-Select** with Align Left / Align Top / Distribute controls.

**Shipped Full-Scale XENO Canvas Studio (Creative Node Graph, Inline Timeline NLE + MP4 Export, Interactive Three.js 3D Director Console & Sovereign Local Storage Support) (`platform-canvas.js`, `canvas-timeline.js`, `canvas-director3d.js`, `canvas-nodes.css`, `vendor/three-director.js`, `canvases.js`, `canvasMcp.js`, `canvasRoutes.js`, `canvasTimelineExport.js`, `artifactStorage.js`, `libraryRoutes.js`, `uploadPolicy.js`, `docker-compose.yml`).**
- **Creative Node-Graph Studio & Bezier Wiring (`platform-canvas.js`, `canvas-nodes.css`, `canvases.js`, `canvasMcp.js`):** Added floating left studio tool rail (`+` Create, Upload from device / Add from XENO Storage popover, `# Frame`, `Timeline`, `3D Director Console`, slide-out XENO Storage Assets browser, Workflow Templates drawer), bottom floating Select/Pan/Zoom/Auto-arrange/Undo/Redo bar, smooth cubic Bezier curves with bidirectional `+` ports, floating node action bars, desktop file drag-and-drop upload, inline playable video/audio cards, `# Frame` composable containers, and an upgraded docked AI generator composer with auto-wired numbered `@Reference` thumbnails, model/quality/reference-mode (`Omni reference` / `Start & end frame`), aspect ratio grid, duration slider, and multi-variant (`1 | 2 | 4`) dispatch. Exposed `frame`, `timeline`, and `director3d` through `canvasMcp.js` for human-agent parity.
- **Inline Non-Linear Timeline Node & Real MP4 Export (`canvas-timeline.js`, `canvasTimelineExport.js`, `canvasRoutes.js`):** Built an interactive mini-NLE directly on Canvas accepting dragged or wired clips with real extracted video filmstrips, expandable synchronized preview monitor, play/pause/scrub/trim/split/speed/mute controls, timed text overlays, background music tracks, and server-side H.264 MP4 rendering (`POST /api/canvases/:id/timeline/export` using `ffmpeg` + native `xeno-edit mp4-faststart`) that registers the rendered MP4 into XENO Library and wires it directly onto the Canvas.
- **Interactive Three.js 3D Director Console (`canvas-director3d.js`, `scripts/build-canvas-director3d.mjs`, `vendor/three-director.js`):** Lazy-loaded WebGL 3D staging suite (`Director view | Camera view` + live `Split preview` PiP, `OrbitControls` + `TransformControls`, articulated poseable character rigs including `BunkerGuard` + `.glb` import, 12 studio props, XYZ orientation gizmo, WASD/EQ free-walk, Scene tree + Background/Ground/Key-light inspector, 30fps keyframe animation timeline) with direct-to-Canvas `Take photo` (PNG) and `Export video` (WebM) outputs persisted into XENO Storage.
- **Sovereign Local Storage & HTTP 206 Media Streaming (`artifactStorage.js`, `libraryRoutes.js`, `uploadPolicy.js`, `docker-compose.yml`):** Added `STORAGE_BACKEND=local` override on `artifactStorage()`/`fileStorage()` sharing `/app/data/artifacts` across backend and worker containers while Cloudflare R2 is paused; upgraded `/api/library/assets/:id/content` with HTTP `206 Partial Content` Range streaming and inline video/audio/glTF playback.

## 2026-12-15

**Shipped Persistent Agent Studio Backend Contract (`AgentDefinitionContentV1`, Tier-Aware Agent Caps, `.mind.xeno` Round-Trip, Guidance Flags & Personal ACP Evaluation Metrics) (`agentDefinitionSchema.js`, `workforceResources.js`, `workforceAgentRevision.js`, `platformAgents.js`, `agentMind.js`, `agentGuidance.js`, `accountPlan.js`, `agentIdentity.js`, `modeApply.js`, `workforceEvaluation.js`, `persistent-agent-studio.test.mjs`).**
- **Canonical additive `AgentDefinitionContentV1` schema (`agentDefinitionSchema.js`, `workforceResources.js`, `workforceAgentRevision.js`):** Consolidated creation and revision validation into one shared module keeping `schemaVersion: 1` hash-compatible for existing definitions while adding optional `specialty`, `runtime.{harness, hostPreference, permissionMode, accountProfile, autoSwitch}`, `plugins`, `mcpPolicy` (`inherit-app | explicit-only`), `mcpServers` (`mode: allow | require | deny`, `required`, `scopes`), portable `workspaces` (rejecting absolute local OS paths/traversal so local folder bindings stay in Desktop `~/.xeno/agent-bindings.json`), `guidance` inheritance controls, and declarative `hooks`.
- **Full `/api/agents` CRUD & `.mind.xeno` round-trip (`platformAgents.js`, `agentMind.js`, `agentGuidance.js`):** Upgraded `POST /api/agents`, `PATCH /api/agents/:id`, `GET /api/agents`, and `GET /api/agents/:id` (top-level + `versions[]`) to accept and return every versioned Studio field; added `.mind.xeno` export/import round-trip via an embedded `xeno-agent-config` fenced block while preserving strict `MindManifestSchema` front-matter and enforcing D7 on import (`run-script` hooks forced `enabled: false`, machine-specific `acpBridgeId` stripped); wired `agentGuidance.js` to honor `inheritProjectInstructions` and `inheritAreaGuidance` while keeping XENO's default task floor non-disableable.
- **Tier-aware agent creation caps & Personal ACP evaluation projection (`accountPlan.js`, `agentIdentity.js`, `modeApply.js`, `workforceEvaluation.js`):** Added `agentCap` (`free: 5`, `pro/ultra: 25`, `team/studio/internal/admin: 100`) resolved via transaction-safe `resolveAgentCap(db, userId)` across `platformAgents.create()` and `modeApply.plan()`; added window-reproducible `runs.personalAcp` and `runs.personalAcpByState` (`completed`, `failed`, `cancelled`, `activeAtEnd`) to personal-scope `POST /api/workforce/evaluation` projections without altering workspace evaluation shapes or LIFE-04 evidence-only compliance.

**Wired Personal ACP Platform-Wide into Platform Agents (Tasks, Projects, Canvases, Chat Handoff, Channel `@mention` Wakes) & Automatic Owner Project Sync for Personal ACP Chat (`20261215120000-agent-personal-acp-runs.sql`, `xenoTasks.js`, `workforceResources.js`, `workforceAgentRevision.js`, `agentLending.js`, `platformAgents.js`, `mentionWake.js`, `agentCloudRuns.js`, `acpRelay.js`, `acpRelayRoutes.js`, `xenoMcpRoutes.js`, `agentPresence.js`, `platformAgentRoutes.js`, `prototypes/xeno-workspace/platform-agents.js`).**
- **Automatic owner project visibility for `XENO Personal ACP` Chat (`xenoTasks.js`, `acpRelayRoutes.js`, `xenoMcpRoutes.js`):** Added `syncPersonalAcpOwnerProjects()` called on `POST /api/v2/acp/mcp-token` and throttled inside `/api/mcp` (`xeno-personal-acp` client) so Personal ACP Chat automatically sees all of the owner's accessible non-archived projects (`editor` on owner-admin projects, read-only `viewer` on shared projects; never `admin`, never self-accepts) and holds up-to-date personal workspace capabilities.
- **0-credit Personal ACP execution backend for Platform Agents (`20261215120000-agent-personal-acp-runs.sql`, `agentCloudRuns.js`, `acpRelay.js`, `acpRelayRoutes.js`, `agentPresence.js`):** Added `execution_backend IN ('xeno_cloud', 'personal_acp')` on `agent_cloud_runs` (allowing `budget_credits = 0` and `admission_id IS NULL` strictly for `personal_acp` while keeping every RUN-01/RUN-03 admission & ledger invariant untouched for `xeno_cloud`), extended `runtimeOf` in `workforceResources.js` and `workforceAgentRevision.js` with `kind`, `acpBridgeId`, `acpProviderId`, and `acpModelId`, added DPoP-bound one-time `POST /api/v2/acp/runs/:runRef/mcp-token` issuing a per-run `xtk_` credential strictly for that Platform Agent (`agt_...`) and revoking it immediately on turn completion/cancel/failure, and wired `agentCloudRuns.start/refresh/stop/sweepLiveRuns` so Tasks, Chat Handoffs, and Channel `@mention` wakes all run at 0 XENO credits on the owner's Personal ACP bridge with zero silent paid fallback when offline.
- **Hardened 1:1 personal ToS guards (`agentLending.js`, `platformAgents.js`, `platformAgentRoutes.js`, `mentionWake.js`):** Fixed `agentLending.lend()` to load `workforce_agent_versions.content->'runtime'` so lending a `personal_acp` agent always throws `403 personal_subscription_non_transferable`, refused ownership transfers (`POST /api/agents/:id/transfers`) and company-owned `personal_acp` bindings, and restricted `@mention` wakes on `personal_acp` agents strictly to the owner's own mentions.
- **Agents Workspace UI (`prototypes/xeno-workspace/platform-agents.js`):** Added the **Personal ACP** card in **Connect** (`Where should <Agent> work?`), **Personal ACP (your PC · 0 credits)** runtime/harness/model picker in **Settings › Model and tools** and the new-agent wizard, 0-credit **Run on a task** flow without paid budget prompts, and Personal ACP status/activity badges.

**Shipped Personal ACP Connected-State UX, Deterministic `Open in Chat` Handoff, Per-Harness Live Model Catalogs, and 10×–300× Faster Platform Deploys (`modelService.ts`, `WorkspaceModelTrigger.tsx`, `ChatWithLLM.tsx`, `platform-chat.js`, `platform-account.js`, `pages.css`, `index.html`, `app.js`, `Dockerfile`, `docker-compose.yml`).**
- **Workspace Chat model picker UI & per-harness model grouping (`src/services/modelService.ts`, `src/components/playground/Chat/WorkspaceModelTrigger.tsx`, `prototypes/xeno-workspace/platform-chat.js`, `app.js`, `index.html`):** Widened the popover menu (`236px → 316px`) with single-line ellipsis and `white-space: nowrap` on model names and `0 credits` badges, fixed composer model pill right padding, removed `€` (`0 XENO credits`), grouped Personal ACP models under uppercase per-harness headers (`GOOGLE ANTIGRAVITY · BNKR`, `CLAUDE CODE · BNKR`, `CODEX CLI · BNKR`, `OPENCODE · BNKR`, `XENO CLOUD`) with uniform hairline dividers including directly beneath `MODEL`, kept the compact top-4 anchored to 1 flagship per connected harness while **More models** / **Search** exposes every live discovered model, and auto-upgraded bare `acp::<bridgeId>::<providerId>` defaults to the harness's flagship `::modelId`.
- **Settings per-harness live model selector & connected-state UX (`prototypes/xeno-workspace/platform-account.js`, `pages.css`):** Redesigned **Settings / Personal ACP agents** with per-harness rows, inline `234px` live model `<select>` dropdowns, a fixed-width `90px` Default / `Set default` column for razor-aligned vertical columns across all rows, `Open in Chat` per harness, host Rename / Turn off / Remove actions, collapsible Pair another computer drawer, and instant SSE live updates.
- **Deterministic `Open in Chat` handoff (`src/components/playground/Chat/ChatWithLLM.tsx`, `prototypes/xeno-workspace/platform-chat.js`):** Fixed the race where `applyAreaModel()` overwrote `xeno_acp_launch_model` with saved `models.defaultModel` (`AWI (Private)`) by pinning `launchModelRef`, adding an explicit `acp-select-model` / `acp-model-applied` postMessage handshake + `?model=` cold-frame bootstrap, and fixing `m.route.offline` checks in `WorkspaceModelTrigger.tsx`. Verified `16/16` chat contract tests (`test:chat-area-defaults`, `test:chat-model-memory`, `test:chat-settings-persistence`).
- **Platform-only ACP turn boundary & scoped XENO Platform MCP (`src/server/utils/oidcProvider.js`, `src/server/routes/acpRelayRoutes.js`, `src/components/playground/Chat/chatStream.ts`, `scripts/chat-stream-client.test.mjs`):** Fixed `acpTurnRequestBody()` to serialize `ChatWithLLM`'s `parts[]` (text + text file attachments) and `'model'` role into Personal ACP turns (`24/24` `test:chat-stream-client` passing); defaulted all Chat ACP turns to `workspaceScope: 'platform_only'`; added DPoP-guarded `POST /api/v2/acp/mcp-token` minting short-lived `xeno-workspace` JWTs (`client_id: xeno-personal-acp`) so sandboxed Personal ACP harnesses operate strictly on XENO Platform (`/api/mcp`) instead of local PC files.
- **Deploy pipeline speedup (`Dockerfile`, `docker-compose.yml`):** Separated backend, React Vite, and static Workspace builds with Docker BuildKit cache mounts so backend edits deploy in ~2 s and Workspace UI deploys in ~13–28 s instead of 4–10 min.

## 2026-12-14

**Shipped ToS-Compliant Personal ACP Platform Bridge (`RELAY_SURFACES.acp`, `20261214010000-acp-platform-bridge.sql`, `acpComplianceShield.js`, `acpRelay.js`, `acpRelayRoutes.js`, `chatAcpTools.js`, `ChatModelSelector.tsx`, `IntegrationsPage.tsx`).**
- **Canonical platform-wide architecture (`XENO ACP PLATFORM BRIDGE - SPEC.md`):** Added `'acp'` as the fourth relay surface in `RELAY_SURFACES` (`/api/v2/acp/connect`, OIDC scope `acp:connect` restricted exclusively to first-party local bridge clients `xeno-hub`, `xeno-agent-cli`, `xeno-agent-interface`, `xeno-spawn` — never web clients).
- **Fail-closed ToS Compliance Shield (`src/server/utils/acpComplianceShield.js`):** Enforces zero credential custody (rejects OAuth tokens, cookies, API keys, and endpoint override fields on `hello` and event frames), blocks raw-model proxying (`executionMode` closed to `'direct_ui'` | `'subagent_tool'`), enforces strict 1:1 personal ownership (`actorUserId === bridge.user_id`) across every turn/stream/permission/cancel/subagent call at €0 XENO credits, attaches mandatory provider disclosures (Anthropic Commercial §D.3 & Google Antigravity third-party retention), and blocks lending/sharing `personal_acp`-backed agents in `agentLending.js` (`403 personal_subscription_non_transferable`).
- **Multi-replica streaming & subagent delegation (`src/server/services/acpRelay.js`, `src/server/routes/acpRelayRoutes.js`, `src/server/services/chatAcpTools.js`, `src/server/utils/chatToolLoop.js`, `src/server/routes/aiRoutes.js`, `nginx/default.conf`):** Added durable `acp_turns` + `acp_turn_events` Postgres tables with `LISTEN acp_turns` multi-replica streaming SSE (`POST /api/account/acp-bridges/turns`), interactive permission approval/cancel endpoints, `acp_delegate` subagent tool in Chat/Agents, and WebSocket upgrade routing for `/api/v2/acp/connect`.
- **Platform-wide Default & Onboarding Personal ACP Step (`src/pages/Onboarding.tsx`, `src/components/onboarding/AcpConnectStep.tsx`, `src/services/acpBridgeService.ts`, `modelService.ts`, `ChatModelSelector.tsx`, `chatStream.ts`, `ChatWithLLM.tsx`, `prototypes/xeno-workspace/settings.js`, `platform-account.js`, `search.js`, `pages.css`, `IntegrationsPage.tsx`):** Added role-aware **Bring your own AI subscriptions** right after Workspace selection and before Plan (`About you → Role → Workspace → Connect AI → Plan`) with XENO Hub + one-command `npx -y @xenosystem/acp connect`, live 3.5s auto-detection, and automatic `models.defaultModel` persistence; made connected Personal ACP harnesses the automatic default in XENO Chat and workspace areas ahead of XENO API models with zero silent paid fallback (offline hosts stay listed as `offline · €0`), added a `Connect your AI sub (€0)` header CTA in the model selector, and added **Personal ACP agents** (plus a Providers cross-link and Ctrl+K search entry) to live Workspace Settings.

## 2026-12-13

**Shipped XENO Clip (`clip.xenosystem.ai`) & XENO Cinema (`cinema.xenosystem.ai`) Multi-Tenant Cloud Control Planes, Durable Native Media Workers, OIDC Host Sign-In & Nginx/Tunnel Routing (`20261213220000-clip-cinema-cloud.sql`, `clipService.js`, `clipMediaWorker.js`, `clipRoutes.js`, `cinemaService.js`, `cinemaPipelineWorker.js`, `cinemaRoutes.js`, `nginx/default.conf`, `docker-compose.yml`).**
- **Multi-tenant Postgres schema (`20261213220000-clip-cinema-cloud.sql`):** Added 6 tenant-isolated Clip tables (`clip_media_objects`, `clip_projects`, `clip_items`, `clip_renders`, `clip_jobs`, `clip_templates`) and 11 Cinema tables (`cinema_films`, `cinema_media_objects`, `cinema_gates`, `cinema_runs`, `cinema_entities`, `cinema_shots`, `cinema_files`, `cinema_spend_events`, `cinema_comments`, `cinema_audit_log`, `cinema_events`). Extended `artifactStorage.js` with `clip/<userId>/...` and `cinema/<userId>/...` private R2 namespaces.
- **XENO Clip cloud control plane & native `xeno-edit` worker (`/api/clip/studio/*`, `clipService.js`, `clipMediaWorker.js`, `clipRoutes.js`):** Raw streaming video upload directly into private R2 (`512 MiB` cap), SSRF & local-path refusal (`local_path_forbidden`, `ssrf_blocked`), durable `FOR UPDATE SKIP LOCKED` jobs running compiled Alpine Linux native `xeno-edit` (zero FFmpeg) for probe, `analyze-signals`, `video-frames`, and 9:16 `video-transcode` with captions/hook/loudness normalization, XENO API AI clip judging, AutoFlip keyframe solver (`INV-31`/`INV-32`), Credit Ledger v2 holds/settlements/voids, and tenant-verified HTTP `206` Range streaming.
- **XENO Cinema cloud control plane & 8-department film worker (`/api/cinema/*`, `cinemaService.js`, `cinemaPipelineWorker.js`, `cinemaRoutes.js`):** Full `API.md` implementation over Postgres + R2 with fixed person-only gates (`G3`, `LOCK`, `PUB` refuse agent tokens with `403 gate_person_only`), zero video spend before human Board LOCK (`423 gate_waiting`), budget cap refusal (`402 over_budget`), real XENO API text/image/video generation, and live SSE (`Last-Event-ID` replay).
- **Subdomain & OIDC host sign-in wiring:** Added `clip.xenosystem.ai` (`xeno-clip-web`) and `cinema.xenosystem.ai` (`xeno-cinema-web`) to `HOST_SIGNIN_CLIENTS`, `migrate-oidc-clients.js`, `oidcAuthorityPolicy.js`, `clientVersion.js`, `nginx/default.conf`, `docker-compose.yml`, and Cloudflare DNS/Tunnel. Also added `meet.xenosystem.ai` rebrand alias to `xeno-meet` tunnel. Verified 36/36 real Postgres tests (`clip-cinema.test.mjs` + `host-signin.test.mjs` for both hosts).

**Shipped Unified Client Startup Bootstrap (`GET /api/v2/client/bootstrap`), ES256-signed offline-resilient `xeno.passport.v1` lease, `/device` 8-slot one-time code instrument, and `/support/access` redirect (`clientBootstrap.js`, `v2ClientBootstrapRoutes.js`, `DeviceCodeSlots.tsx`, `nginx/default.conf`).**
- **Unified client startup handshake & offline passport (`src/server/services/clientBootstrap.js`, `src/server/routes/v2ClientBootstrapRoutes.js`, `src/server/middleware/requireSupportedClient.js`, `src/server/utils/oidcProvider.js`, `src/server/index.js`):**
  - Added `GET /api/v2/client/bootstrap` (exempt from `requireSupportedClient` 426 refusal and advertised in OIDC discovery as `xeno_client_bootstrap_endpoint`) collapsing identity, plan/entitlements, balance/quota/spend caps, workspaces, version policy, release channel (`stable`/`beta`/`daily`), and canonical ecosystem endpoints into one ETag + `304 Not Modified` handshake.
  - Mints ES256-signed `xeno.passport.v1+jwt` leases (`typ: 'xeno.passport.v1+jwt'`, `aud: 'xeno-client-passport'`, signed with the platform's `/api/oauth2/jwks` key) carrying `refresh_after` + `grace_until` windows (24h/72h paid, 6h/24h free) plus `verifyClientPassportWithJwks` offline verification and `POST /api/v2/client/passport/verify` live suspension checks. Suspended accounts never receive a passport; downstream billing/policy faults degrade per subsystem without bricking startup.
- **8-slot RFC 8628 one-time code instrument (`src/components/auth/DeviceCodeSlots.tsx`, `src/pages/DeviceAuthContent.tsx`, `src/components/auth/swiss-auth-forms.css`):** Upgraded `/device` (`SwissDeviceShell`) from a single wide input to 8 individual monospace character slots grouped 4–4 (`XXXX — XXXX`) with auto-advance, full/partial paste, backspace step-back, arrow navigation, and responsive parity across all 3 XENO layouts (`grid`, `platform`, `swiss`) × all 3 themes (`dark`, `dim`, `light`).
- **Admin Site Access shorthand redirect (`nginx/default.conf`):** Added `302` redirect from `/support/access` to `/workspace/support/access` so the shorthand link lands on the authenticated admin console instead of an unmatched SPA route.

**Shipped XENO Creator Cloud API (`/api/creator/*`), multi-tenant PostgreSQL schema, live SSE event bus, Credit Ledger v2 metering, and XENO Post publishing bridge (`20261213180000-creator-workspace.sql`, `creatorBlueprints.js`, `creatorService.js`, `creatorRoutes.js`, `nginx/default.conf`).**
- **Database migration (`src/server/database/migrations/20261213180000-creator-workspace.sql`):** Added 12 tenant-isolated tables (`creator_workspaces`, `creator_channels`, `creator_channel_accounts`, `creator_runs`, `creator_publications`, `creator_ideas`, `creator_hooks`, `creator_comments`, `creator_jobs`, `creator_activity`, `creator_events`, `creator_exports`) with strict `(owner_user_id, workspace_id)` foreign keys, cascades, and UTC daily/monthly spend caps.
- **Authoritative multi-tenant service & REST/SSE API (`src/server/services/creatorBlueprints.js`, `src/server/services/creatorService.js`, `src/server/routes/creatorRoutes.js`, `src/server/index.js`):**
  - Clean new-account bootstrap (`GET /api/creator/bootstrap` — 1 empty Personal Workspace, 0 channels, zero internal/KNOW Media data), strict cross-account isolation (`404` across accounts), real XENO Credits balance + weekly allowance top-up (`ensureQuota` + `recordUsageV2` under surface `xeno_creator`) + channel/workspace daily credit caps (`402 credit_cap_exceeded` / `insufficient_credits`).
  - Real server-side Format Blueprint execution engine (`long-video`, `short-video`, `carousel`, `explainer`, `persona-vlog`) with persisted stage artifacts (`artifacts_json`), XENO API intelligence synthesis (`xenoChatCompletion` with deterministic fallback), durable `.xmotion` round-trip (`import-xmotion`) and localization jobs, and live per-workspace SSE stream (`GET /api/creator/w/:wid/events` with dedicated non-buffered nginx proxy block on `creator.xenosystem.ai`).
  - Hard server-side product invariants: human-only (`403 human_only` for agents) on gate approval, send-back, QA reject, publishing, account connect/disconnect, comment replies, and workspace reset; fail-closed server-side preflight (`preflightVariant` + `countBlockers`) wired into XENO Post (`services/xenoPost.js`) when linked.
  - Verified against real PostgreSQL 16 across `creator.test.mjs` (10 multi-tenant & invariant gates) and `fresh-db-boot.test.mjs` (`525` tables, idempotent second boot).

**Shipped XENO Compute Layer 2: Declarative Environment Blueprints, Prebaked Snapshot AMIs, Encrypted Workspace Secrets (AES-256-GCM write-only), and Account-Level Git Author identity across backend, MCP, React `ComputeConsole`, and `compute.xenosystem.ai` (`platform-compute.js`).**
- **Database migration (`src/server/database/migrations/20261213150000-compute-blueprints-and-secrets.sql`):** Added `compute_workspace_secrets` (with `CHECK (encrypted_value LIKE 'v1.%')` enforcing fail-closed AES-256-GCM ciphertext at rest), `compute_blueprints`, `compute_snapshots`, `compute_machines.snapshot_id` & `blueprint_id`, and `users.git_author_name` & `git_author_email`.
- **Encrypted Secrets, Blueprints, Snapshots & Git Author services (`src/server/services/computeBlueprints.js`, `computeBackend.js`, `compute.js`, `computeRoutes.js`, `computeMcp.js`):**
  - Added human-only write-only `/api/compute/secrets` CRUD backed by `secretBox.js` (`SECRET_BOX_KEY`), returning metadata (`name`, `description`, `updatedAt`) only and injecting decrypted secrets strictly server-side into Worker `/v1/snapshots/build`, `/v1/machines/:id/start`, and `/v1/waves`.
  - Added `/api/compute/git-author` (`GET`/`PUT`) falling back to user profile display name + email and auto-injecting owner-only `gitAuthor` on every Cloud AWS machine create/start and wave launch.
  - Added `/api/compute/blueprints*` (with 3 starter templates: *Unreal Engine 5.8 Studio*, *Blank Windows GPU*, *Linux GPU (CUDA + Python)*) and `/api/compute/snapshots*` (`build`, `list`, `get` with live Worker state/AMI/freeGiB sync, secret-scrubbed R2 `log`, and `cancel`), plus `list_blueprints`, `list_snapshots`, `get_snapshot_log`, and `build_snapshot` MCP tools.
  - Verified against real PostgreSQL across `compute-blueprints.test.mjs` (`27` checks), `compute.test.mjs` (`144` checks), `compute-ports.test.mjs` (`41` checks), and `fresh-db-boot.test.mjs` (`513` tables, idempotent second boot).
- **Compute Console & `compute.xenosystem.ai` UI (`src/services/computeService.ts`, `src/pages/ComputeConsole.tsx`, `prototypes/xeno-workspace/platform-compute.js`, `prototypes/xeno-workspace/compute.css`, `prototypes/xeno-workspace/app.js`, `prototypes/xeno-workspace/tests/compute-host-test.mjs`):** Added **Blueprints** (starter templates, saved list, YAML editor, Save & Build Snapshot, live 3 s polling secret-scrubbed Snapshot Log modal, Snapshot History table with AMI ID & free GiB badges, and 1-click Launch Machine / Launch Wave from Snapshot) and **Secrets** (write-only AES-256-GCM key manager + Account Git Author editor), plus optional Prebaked Snapshot/AMI selectors in New Machine and Launch Wave modals.

**Shipped Wave 5 backend, database, worker, and WAL-shipping performance fixes (`20261213000000-perf-wave5-indexes-and-checkpoints.sql`, `dpop.js`, `oidcProvider.js`, `chatAssetExtractorProcess.js`, `mediaGenerationWorker.js`, `creditLedgerV2.js`, `ledgerChainAudit.js`, `wal-ship.sh`).**
- **Missing hot-path indexes & checkpoint table (`src/server/database/migrations/20261213000000-perf-wave5-indexes-and-checkpoints.sql`):** Added `idx_api_usage_logs_created_at` (`73.8 ms / 5,182 buffers → 0.37 ms / 34 buffers`, **201× faster**), `idx_oauth_dpop_replays_expires_at`, `idx_oauth_broker_assertion_replays_expires_at`, `xep_jobs.inputs_scrubbed_at` + `idx_xep_jobs_inputs_unscrubbed`, `idx_xep_jobs_admission_pending` (`7.91 ms / 1,447 buffers → 0.07 ms / 1 buffer`, **111× faster**), `idx_xep_jobs_active_status`, `idx_xep_assets_user_created`, and `ledger_chain_verified_checkpoints` (pre-created `CONCURRENTLY` with zero table locks on production).
- **Atomic DPoP & OIDC broker replay consumption (`src/server/utils/dpop.js`, `src/server/utils/oidcProvider.js`):** Replaced per-request synchronous `DELETE FROM oauth_dpop_replays` / `oauth_broker_assertion_replays` full-table scans (`4,539` seq scans, up to `1,269 ms` lock spikes) with a single atomic `INSERT ... ON CONFLICT DO UPDATE WHERE expires_at <= now() RETURNING jti` and a 60 s throttled background sweep backed by the new `expires_at` indexes.
- **Chat asset extractor SSD I/O fix (`src/server/workers/chatAssetExtractorProcess.js`):** Throttled `/app/extractor-jobs/heartbeat` writes from every `100 ms` (`46.9 GB` cumulative container Block I/O, `6.45%` CPU) to every `5,000 ms` (`50×` fewer SSD writes, 6× margin under the 30 s Docker healthcheck) with adaptive idle polling (`50 ms` busy / `500 ms` idle).
- **Media generation worker loop & TOAST compaction (`src/server/workers/mediaGenerationWorker.js`):** Terminally fails empty `provider_result.data` rows (`empty_provider_result`, cleanly voiding credit holds instead of retrying every 5 s indefinitely), adds capped exponential backoff (`5 s → 600 s`) on transient worker faults, and strips multi-MB inline `b64_json` payloads from `provider_result` once outputs are durably saved to `user_files` + `media_generation_outputs`.
- **Incremental hourly ledger chain verification (`src/server/utils/creditLedgerV2.js`, `src/server/services/ledgerChainAudit.js`):** Added fail-closed `{ incremental: true }` mode to `verifyAccountChain` (used only on non-`fullWalk` hourly passes between daily genesis-to-head audits; `/api/v2/ledger/verify` and `runLedgerChainAudit()` default to full walk), verifying epoch hashes, total row completeness, the checkpointed anchor row hash, and all newly appended entries while falling back to a full genesis walk on any mismatch.
- **Batched parallel WAL shipping (`scripts/wal-ship.sh`):** Upgraded serial 1-file-at-a-time WAL shipping to bounded parallel batches (`32` segments/batch, `4` parallel GPG workers, `rclone copy --s3-no-head --transfers 8`, full-batch `rclone check --one-way` verification before deleting raw segments, with automatic per-file `r2_put` fallback on any batch check failure).

## 2026-12-12

**Unlocked 60 fps zero-copy XENO Compute Live Screen streaming (`display` named port, `/ports/:port/ticket`, nginx WS routing, and embedded WebCodecs viewer across `ComputeConsole.tsx` and `compute.xenosystem.ai`).**
- **Named port `display` & ticket API (`src/server/services/compute.js`, `src/server/services/computePorts.js`, `src/server/routes/computeRoutes.js`, `src/server/tests/compute-ports.test.mjs`):** Removed the operator-only `SHELL_ENABLED` gate on `PORTS.display`, admitted workspace viewers (`xeno_role: viewer`), editors, owners, and authenticated workspace agents (`kind: agent` with `act.sub`), negotiated `Sec-WebSocket-Protocol: xeno-port.v1` upstream to `ByoNodeDO` / `display-host`, added `POST /api/compute/machines/:id/ports/:port/ticket` (returning `{ ticket, path, protocols, expiresAt, connect }`), and verified raw binary `XDF1` frame passthrough + ES256 `aud: xeno-display` assertions across 41 real-Postgres checks.
- **Nginx routing (`nginx/default.conf`):** Added a dedicated REST proxy block for `POST /api/compute/machines/<id>/ports/<name>/ticket` before the WebSocket upgrade regex on both `xenosystem.ai` and `compute.xenosystem.ai`, and added the named-port WebSocket upgrade proxy block to `compute.xenosystem.ai` (converting `location ^~ /api/` to ordered regex blocks ahead of the SPA fallback).
- **Embedded 60 fps Live Screen viewer (`src/lib/computeDisplay/`, `src/services/computeService.ts`, `src/pages/ComputeConsole.tsx`, `prototypes/xeno-workspace/compute-display-viewer.js`, `prototypes/xeno-workspace/platform-compute.js`, `prototypes/xeno-workspace/compute.css`, `prototypes/xeno-workspace/pages.css`, `scripts/vite-workspace.mjs`, `prototypes/xeno-workspace/index.html`, `prototypes/xeno-workspace/tests/compute-host-test.mjs`):** Embedded the zero-dependency WebCodecs 60 fps viewer (`mountComputeDisplayViewer`) with automatic single-use ticket refresh on reconnect, native-resolution pre-frame overlay canvas sizing, **Live Screen** launch buttons on every running machine row and detail bar, live Agent intent overlays, single-line `Take Control` / `Return to Agent` ControlLease handoff, and `3D Lock` / `IDR` / quality / monitor controls; also fixed `.pg-top:has(.pg-top-tabs)>.sp` flex-split clipping in `pages.css` so all 6 Compute topbar tabs (`Machines` through `Budgets`) render unclipped.

**Fixed `scripts/wal-ship.sh` overlapping cron collision that stalled WAL shipping to Cloudflare R2 and filled `xeno-platform-001`'s root disk to 100%.**
- Added a kernel-managed non-blocking `flock` single-instance guard (`/run/xeno-wal-ship.lock`, with writable `$WAL_DIR/.wal-ship.lock` fallback) to `scripts/wal-ship.sh` so `*/5` cron runs never overlap, collide on `/root/.gnupg/random_seed`, or delete each other's in-flight `.gpg` files during `rclone copy` / `rclone check` verification.
- Stopped the 14 colliding `wal-ship.sh` / `rclone` processes on `xeno-platform-001`, reclaimed 5.87 GB of Docker build cache + dangling images, restored PostgreSQL/Redis/backend/frontend health (`xenosystem.ai` and `api.xenosystem.ai` back to `200 OK`), and verified single-instance WAL draining to R2 with zero errors.

## 2026-12-10

**Upgraded all server-rendered OAuth2 and authentication HTML bridge pages (`oauth2Routes.js`, `authRoutes.js`, `authHtmlShell.js`) to the new portrait architectural shell across all 3 XENO layouts (`grid`, `platform`, `swiss`) × 3 color modes (`dark`, `dim`, `light`).**
- **OAuth2 authorize flow (`src/server/routes/oauth2Routes.js`):** Replaced the legacy dark-only centered card on `GET /api/oauth2/authorize` (`#loader` `"Checking your XENO session…"` / `"Signing you in…"` `"Continue to <App>"`, `#consent` OAuth/MCP permission & `Act as` agent picker, and `#cardWrap` fallback sign-in/sign-up) with the barless full-viewport perimeter + centered `420px` 3-band portrait instrument matching `SwissDeviceShell` / `SwissAuthShell` (`localStorage` `xeno.gate-layout` & `xeno.gate-theme` pre-paint boot, interactive corner layout/theme switches, Swiss 11 px crosshairs, 3-step monochrome stepper, and structured OIDC/PKCE target ledger), preserving all DOM IDs and `prompt=none` / `auth-consent-design` contracts.
- **Shared server-rendered auth HTML shell (`src/server/utils/authHtmlShell.js`, `src/server/routes/authRoutes.js`):** Unified the remaining standalone backend HTML responses — product-host SSO bridge `continuePage` (`/api/auth/host/callback`), desktop deep-link handoff `handleOAuthRedirect` (`xeno://`), and email POST confirmation `activationPage` (`/api/auth/activate`) — onto the same 3-layout × 3-theme portrait shell so browser transitions between `/login`, `/api/oauth2/authorize`, `/api/auth/host/callback`, and `/device` never flash or drop back to legacy dark styling.

**Added Full-Scale Cloud AWS Compute tiers (`win-cpu`, `gpu-t4`, `gpu-l4` 150 GB), parallel 1–12 VM Cloud Wave launches, live Cloud Boot Log streaming, and Cloud AWS vs Local/BYO UI parity across `ComputeConsole.tsx` and `compute.xenosystem.ai` (`platform-compute.js`).**
- **Database migration (`src/server/database/migrations/20261210120000-compute-aws-cloud-sizes.sql`):** Inserted `win-cpu` (`rank: 5`, 8 vCPU, 32 GB RAM, 150 GB disk, `driver: 'gpu-pool'`) and `gpu-t4` (`rank: 8`, 8 vCPU, 32 GB RAM, 150 GB disk, NVIDIA Tesla T4 16 GB, `driver: 'gpu-pool'`) unpriced (fail-closed until staff sets rates), upgraded `gpu-l4` disk from `120 GB` to `150 GB`, added `volume` / `volume_pack_url` metadata columns on `compute_machines`, and added `wave_launched` to `compute_events_kind_check`.
- **Backend & MCP (`computeBackend.js`, `compute.js`, `computeRoutes.js`, `computeMcp.js`):** Forwarded optional `os`, `volume`, `volumePackUrl`, and `idleShutdownMinutes` on machine `create` and `start` (defaulting `win-cpu` to `windows`); added `POST /api/compute/waves` (validates workspace membership, pricing, caps across the entire 1–12 VM wave atomically, reserves per-machine credit holds, launches in parallel through the Worker, and cleanly voids holds on any failed slot), staff-only `POST /api/compute/waves/reap`, and `GET /api/compute/machines/:id/boot-log` proxying Worker R2 boot logs; added `launch_wave` and `get_boot_log` MCP tools.
- **Compute UI (`src/services/computeService.ts`, `src/pages/ComputeConsole.tsx`, `prototypes/xeno-workspace/platform-compute.js`, `prototypes/xeno-workspace/compute.css`):** Surfaced Cloud AWS Spot sizes (`win-cpu`, `gpu-t4`, `gpu-l4`, `gpu-l40s`) with `Cloud AWS Spot` vs `Local BYO · 0.00 cr/hr` badges and credit/hr rates, `Windows Server 2022` / `Linux` OS selector and optional Volume / Pack URL inputs, a **Launch Wave** modal (1–12 isolated VMs with quick presets and per-VM results), and a live-polling **Boot Log** viewer.

## 2026-12-09

**Shipped full-platform performance optimization across all 4 waves: O(1) Storage Depot quota & backend hot-route hardening, Postgres 15 tuning, browser idle/INP/DOM elimination across all 7 surfaces, global Nginx gzip & workspace minification, compositor-only animations, and an automated CI performance budget gate (`npm run test:perf`).**
- **Wave 1 — Database & Backend Hot Paths (`src/server/database/migrations/20261210100000-storage-depot-usage.sql`, `storageDepotObjects.js`, `storageAllowance.js`, `database.js`, `index.js`, `providerCredentials.js`, `spawnProfileRoutes.js`, `healthRoutes.js`, `metrics.js`, `requestLogger.js`, `docker-compose.yml`):**
  - Replaced the `7,019.87 ms` `SUM(size_bytes)` full table scan on `storage_depot_objects` with an O(1) transactional `storage_depot_usage` counter table maintained atomically by statement-level `REFERENCING NEW/OLD TABLE` triggers (`ins`/`del`/`upd`/`trunc`, ordered by `workspace_id` for deadlock freedom).
  - Eliminated the duplicate `pg.Pool` in `src/server/index.js` (unified onto `researchPool` with configurable `DB_POOL_MAX` and `statement_timeout`), added SWR + singleflight + startup warm on `GET /api/models` with 60 s production alias cache, added indexed `ETag` / `304 Not Modified` + 256-entry per-user LRU pre-serialized cache on `GET /api/v2/spawn/profiles`, parallelized `GET /api/health` with 30 s R2/backup stat caches, and hardened `GET /metrics` (unmatched 404 → `/:unmatched`, prefixed hex ID collapsing → `/:id`, 500-route cap, pre-formatted labels, 2 s render cache, and `/metrics` skipped from `requestLogger`).
  - Tuned `postgres` in `docker-compose.yml` (`cpus: '3.0'`, `memory: 4G`, `shared_buffers=1536MB`, `effective_cache_size=3GB`, `work_mem=16MB`, `maintenance_work_mem=256MB`, `random_page_cost=1.1`, `effective_io_concurrency=200`, `checkpoint_completion_target=0.9`, `max_wal_size=2GB`, `shared_preload_libraries=pg_stat_statements`).
- **Wave 2 — Browser Idle CPU, Chat Typing INP, Workspace DOM Churn & Duplicate APIs (`public/home-v21/index.html`, `ChatWithLLM.tsx`, `chat-composer.css`, `userDataService.ts`, `authSession.ts`, `prototypes/xeno-workspace/{platform,pages,app,net,select,launch,live,platform-docs,platform-account,platform-library,platform-work,platform-storage,platform-tasks,platform-agents}.js`, `prototypes/xeno-workspace/index.html`):**
  - Gated all offscreen/hidden `rAF` loops, WAAPI animations (`_kbAnim`, `_mqA`, `_spinA`, `_spA`), and `typePlaceholder()` in `public/home-v21/index.html` via `IntersectionObserver` + `visibilitychange` and replaced animated 200%×200% grain with a static grain layer (idle 4 s CPU `26.3% → 0.4%`, layouts `44 → 0`, styles `577 → 0`, rAF `578 → 0`).
  - Isolated `ChatWithLLM.tsx` composer input via `inputValueRef` + `useSyncExternalStore` (`ComposerTextSlot`) and ref-driven debounced token checks (eliminating root 20,000-line re-renders on keystrokes), added `content-visibility: auto` on `[data-message-id]`, guarded initial settings hydration (cutting startup `PATCH /api/user-data/settings` from `4× → 0×`), and added in-flight/TTL GET deduplication + parent-to-iframe `XENO_PLATFORM._sharedRead` boot bridge (`4×`-CPU typing INP on 20 rich turns: `p50 153 ms → 35 ms`, `p95 354 ms → 73 ms`, `max 389 ms → 121 ms`; idle `0% CPU / 0 layouts / 0 rAF`).
  - Coalesced Workspace `render()`/`repaint()` into rAF frames with cached HTML diffing, single `framed()` per render, scoped `#main` MutationObservers with no-op fast-path guards, lowered Storage virtualization threshold (`40` rows, `overscan=10`), added per-column/list rendering caps (`15`/column, `45`/list + `"Show more"`) and `content-visibility: auto` on Tasks (`LiveDOM 4,138 → 1,516`), and deduplicated Overview SSE `/api/agents/presence/stream` (`2× → 1×`).
- **Wave 3 — Delivery, Compression, Caching, CSS & Fonts (`nginx/default.conf`, `scripts/vite-workspace.mjs`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`):**
  - Moved `gzip on; gzip_static on;` to global `http {}` scope in `nginx/default.conf` (covering all 15 `server {}` blocks) and applied `$tasks_asset_cache` (`immutable` on `?v=`) to `/workspace/`.
  - Added `esbuild` minification (`3,404 KB → 2,524 KB`) + level-9 `.gz` sidecars (`162` workspace + `149` Vite JS sidecars) and stripped the `524 KB` `docs-editor.js` prefetch on product hosts while keeping every `PRODUCT_SCRIPTS` filename intact.
  - Replaced render-blocking external Google Fonts `@import url(...)` in `src/index.css` with non-blocking `preconnect` + `preload` links in `index.html`, moved the `102.5 KB` `@xenosystem/agent-conversation/styles.css` chunk onto lazy Chat, and split heavy markdown/syntax/math/mermaid/chart vendor chunks in `vite.config.ts` (entry `main-*.js` `81.8 KB` gzip = `45.4%` of budget, 0 circular chunk warnings).
- **Wave 4 — Compositor-Only Animations & Automated Perf CI Gate (`pages.css`, `canvas-nodes.css`, `product-onboarding.css`, `ChatWithVoice.tsx`, `HeroSection.tsx`, `src/index.css`, `scripts/perf-budget-gate.mjs`, `package.json`):**
  - Replaced layout-triggering CSS keyframes (`left`, `background-position`, `height`, `width`) with compositor-only `transform` / `opacity`.
  - Added `npm run test:perf` (`scripts/perf-budget-gate.mjs`) enforcing static delivery checks and live Chromium/Edge CDP budgets across all 7 platform surfaces (`ALL PASSED`, 0 failures).

## 2026-12-08

**Fixed severe Edge/browser hang and whole-PC lag on `chat.xenosystem.ai` caused by leaked `non-scaling-stroke` SVG transcript animations and idle Chat re-render storms (`chat-theme.css`, `ChatTurnHead.tsx`, `ChatWithLLM.tsx`, `scripts/transcript-animation-perf.test.mjs`).**
- **Transcript SVG animation & Blink layout/GPU storm (`src/components/playground/Chat/chat-theme.css`):** Scoped infinite ticker glyph animations to live turns only so settled single-step receipts (such as every web search turn) stop animating instead of leaking 4 infinite `xeno-pt-globe-m1..m4` `<path>` animations per search turn forever; disabled duplicate invisible glyph/breathing animations inside folded collapsed `.xa-railwrap` rails (`0fr`); dropped `vector-effect: non-scaling-stroke` on infinite transcript `.xeno-part` animations (keeping the 4-meridian spinning globe visual while ending Blink's per-vsync full-document SVG layout + `Layerize` + `CrGpuMain` storm); and added `contain: strict` to fixed-size `.xa-gl` and `.xa-ic` glyph slots.
- **Idle polling, dead timer, and markdown memoization (`ChatWithLLM.tsx`, `ChatTurnHead.tsx`):** Stopped the unconditional 5 s `GET /api/generations` poll when a conversation has zero non-terminal/unresolved/awaited generations, paused active polls while `document.hidden`, and added structural equality bailout (`sameGenerationList`) so unchanged polls never re-render `ChatWithLLM`; triggered `generationListReload` immediately on SSE `generation_proposal`; removed dead unread `liveTimerValue` 1 Hz top-level `setInterval` state; memoized settled answer markdown parts (`MemoizedAnswerMarkdown`) and `ChatTurnHead` (`React.memo` + hoisted `renderNoMarkdown`).
- **Proof:** Edge CDP Blink tracing on a 5-turn settled search conversation (4 s idle) dropped from `1,153` layouts (`288/s`), `112%` main-thread (`4,480 ms`), `1,710.5 ms` `CrGpuMain`, and `20` leaked animations down to `0` layouts, `0.3%` main-thread (`12.1 ms`), `16.8 ms` `CrGpuMain`, and `0` running animations; live Turn 6 web search dropped from `2,136` to `216` layout invalidations and settled to `0` layouts/+`0` style recalcs over 13.5 s with flat heap/DOM/listeners. Added rendered regression gate `scripts/transcript-animation-perf.test.mjs` (`7/7` PASS) alongside `transcript-divider-rendered` (`8/8`), `chat-smooth-reply-rendered` (`9/9`), `chat-turn-transcript` (`105/105`), `generation-frontend`, and `chat-branches`.

## 2026-12-05

**Upgraded the XENO Agent Antigravity MCP App UI (`integrations/mcp-app/ui-src/{build.mjs,main.mjs}`) to the owner-approved `xeno-frontend` `data-layout="platform"` architecture.**
- Replaced the initial flat tab shell with the verbatim `xeno-frontend` `data-layout="platform"` architecture: `56px` left icon rail with embedded `xeno-agent.svg` toggle, section vector icons, unread/auth status dots, and `D0 / D50 / L100` brightness stop cycler; signature `15px` outward concave corner flares (`@property --xeno-fr`); floating `14px`-radius `236px` grouped navigation sidebar plate (`Agent`, `Work`, `Org`, `Comms`, `Context`) and floating `14px`-radius main workspace plate (`container-type: inline-size`, `46px` breadcrumb topbar) on `#0a0a0a` Dark / `#181a1e` Dim / `#e9e6e1` warm stone Light canvases.
- Applied double-plate architectural lining (`.xeno-rp` > `.xeno-pl`, `.rp-kpis` 4×1 wide → 2×2 Aux Pane, `.sub-grid` 3-col → 2-col, `.pl-table` with `.col-opt` hiding at `<= 620px`) and `syncHostTheme(ctx)` synced to Antigravity's `hostContext` while preserving 100% of tools, OAuth 2.1 PKCE, Kanban/List tasks, Workforce, Inbox, Canvases & Skills, and tests (`5/5 PASS`).
- Visually verified `1120×720` Global (Dark, Dim, Light, Kanban, Unauthenticated) and `520×720` Aux Pane renders via `render.py`, updated installed `~/.gemini/config/plugins/xeno-agent/ui/xeno-agent-app.html`, and verified live MCP server schemas.

**Shipped the official XENO Agent / Workforce Antigravity MCP App plugin (`integrations/mcp-app/`).**
- Built a zero-duplication SEP-1865 MCP App stdio server (`integrations/mcp-app/server/index.mjs`) and bundled single-file UI (`integrations/mcp-app/ui/xeno-agent-app.html`, `590 kB`, zero external scripts/CSS, embedded `xeno-agent.svg` icon) wrapping the live 37-category `https://xenosystem.ai/api/mcp` endpoint (`agents`, `workforce`, `tasks`, `canvas`, `inbox`, `people`, `skills`, `places`, `projects`).
- Exposed `open_xeno_agent` with both `aux_pane` and `global` Antigravity entrypoints titled **XENO Agent**, 20 targeted model-facing tools (`agent_whoami`, `tasks_*`, `workforce_*`, `people_directory`, `inbox_*`, `canvas_*`, `skills_*`), and the hidden app-only UI bridge `xeno_agent_app_api` (`_meta.ui.visibility: ["app"]`).
- Implemented runtime-only credential resolution (`env` → `~/.xeno-secrets` → built-in OAuth 2.1 PKCE + RFC 7591 dynamic client registration saved at `${PLUGIN_DATA}/auth.json` with `0600` mode), secret redaction across errors/outputs, and graceful unauthenticated fallback showing the live 37-category `/api/mcp` manifest and setup guidance.
- Built 5 interactive tabs styled with Antigravity theme tokens (dark + light verified): **Identity & Scope**, **Tasks Board** (Kanban + List, 1-click Claim/Move/Report Activity/Comment/Create, plus conversation-gated *Attach Task* and *Work on in Chat*), **Workforce & Divisions** (divisions, division home, guarded admission revocation, people & agents roster), **Inbox & Events** (mark read/snooze/archive + task events), and **Canvases & Skills**.
- Verified with `integrations/mcp-app/test/server.test.mjs` (5/5 PASS including live stdio JSON-RPC against `https://xenosystem.ai/api/mcp`), headless Chromium visual inspection across dark and light themes (`0` page errors), local plugin installation at `~/.gemini/config/plugins/xeno-agent/`, cross-harness skill sync (`xeno-agent`), and live Antigravity MCP schema generation (`xeno-agent_agent`, 21 model-facing schemas).

## 2026-12-04

**Shipped the locked Global Product Onboarding engine and XENO Compute first-run walkthrough on `compute.xenosystem.ai` (`product-onboarding.js`, `product-onboarding.css`, `compute-onboarding.js`, `platform-compute.js`, `vite-workspace.mjs`).**
- Built the shared, zero-duplication two-phase onboarding runtime (`window.XENO_ONBOARDING` / `window.XENO_PRODUCT_ONBOARDING`) per `XENO PRODUCT ONBOARDING - SPEC.md` (including Hard Invariant #6 container-query proportional scaling on `.mi-copy` / `.adp`, single-line `nowrap` action buttons, sans-serif `<kbd>` badges, and clean badge/grid collapse at narrow viewports): Phase 1 reuses verbatim `#modeIntro` (`.adc.adx.mi.rp` + 1200×760 continuous `.mw-cam` miniature workspace + live `.mi-tile` pinning + opt-in AI Voice narration with Web Speech API fallback and v1.1 `audioUrl` hook); Phase 2 mounts a full-bleed isolated sandbox workspace (`.po-sandbox`, zero live API mutations) overlaid with a cinema spotlight scrim and a calm, decluttered 2-plate XENO `.rp` / `.pl` floating guide (`352px` wide, `24×24` voice icon toggle, single plain-English sentence, inline `Show me` virtual cursor) that never overlaps open drawers or modals.
- Registered the XENO Compute manifest (`compute-onboarding.js`) with 3 continuous Phase 1 scenes (`Overview`, `Your GPU`, `Rent & Earn`) and 6 interactive Phase 2 steps (KPI strip → My GPU Pool → `+ Add GPU Node` → Proxmox/KVM passthrough VM rule & simulated terminal pairing → `Share to Pool` 85% host payout → `+ New Machine` with auto idle-stop + completion plate), auto-opening once via `xw.productIntroSeen.compute` and permanently reopenable from topbar `Intro sheet` / `Guided tour` and sidebar `Onboarding` links.
- Extended `prototypes/xeno-workspace/tests/compute-host-test.mjs` with full end-to-end Phase 1 + Phase 2 verification, drawer/modal non-overlap assertions, zero-mutation server checks, and visual proof captures.

**Redesigned `compute.xenosystem.ai`'s `+ Add GPU Node` side panel into a native XENO Workspace docked floating plate (`compute.css`, `platform-compute.js`).**
- Built `.cm-drawer` as an exact right-hand sibling of the left `.panel` and `.main` plate (`14px` outer radius, `1px solid var(--panel-stroke)` 4-sided border, `var(--gap-x)` / `var(--gap-y)` canvas gutters, zero dark overlay fog on desktop `>= 1100px` as `.main` smoothly contracts beside it), matching the XENO Workspace plate construction.
- Organized the drawer body into three numbered XENO sub-plates (`1 Target & Host Environment` with 2×2 OS cards, `2 Install & Enroll CLI`, and `3 Mode & Pool Eligibility` with a divided 2-column fact strip), added a radial header with a 3-segment progress bar, and pinned the recessed live-pairing heartbeat in the bottom dock footer above `Full setup guide` and `Done`.
- Upgraded `.cm-modal` dialogs to the same `14px` floating-plate geometry and extended `prototypes/xeno-workspace/tests/compute-host-test.mjs` to verify docked right-plate alignment, radius parity with `.panel`, transparent desktop dock, and clean restore on close.

**Removed the heavy left drop shadow and blur scrim on `compute.xenosystem.ai`'s slide-over drawer (`compute.css`).**
- Replaced `.cm-drawer`'s `-16px 0 48px rgba(0,0,0,.5)` shadow with a flat `1px solid var(--n34)` left edge (`box-shadow: none`), lightened `.cm-overlay` to `rgba(0,0,0,.42)` without blur, and toned `.cm-modal` shadow down to match XENO Workspace's flat container style.

**Fixed alignment, inline text flow, and command truncation in `compute.xenosystem.ai` modals and the `+ Add GPU Node` drawer (`compute.css`, `platform-compute.js`).**
- Switched `.cm-note` from `display: flex; justify-content: space-between` to `display: block` (moving flex-row layout to explicit `.cm-note--row`), eliminating split inline `<strong>` text inside the Windows RTX info box and Pool Listing earnings preview.
- Styled `.cm-select` with `appearance: none`, centered text baseline, custom chevron SVG, and dark-safe `<option>` colors so Workspace `<select>` and Node label `<input>` align pixel-for-pixel across dark and light theme stops.
- Replaced single-line ellipsis truncation on `.cm-cmd code` with clean wrapping (`white-space: pre-wrap; overflow-wrap: anywhere`) so full install and `xeno-compute-node join` commands remain completely visible beside the Copy button.

**Upgraded the Proxmox / KVM tab in `compute.xenosystem.ai`'s `+ Add GPU Node` wizard (`platform-compute.js`) with an explicit Step 1 Ubuntu 24.04 VM setup callout and direct docs link.**
- Made Step 1 on the Proxmox tab an explicit callout recommending a dedicated Ubuntu 24.04 VM (`q35`, `cpu: host`, VFIO GPU passthrough + NVIDIA driver) rather than running `xeno-compute-node join` on the Proxmox VE hypervisor host, linking directly to `/docs/compute/byo-gpu-nodes#proxmox-ve--dedicated-gpu-vm-setup` ahead of Step 2 (`install.sh` inside the Ubuntu VM) and Step 3 (`xeno-compute-node join`).

**Brought XENO Compute live on its own native XENO Workspace host (`compute.xenosystem.ai`), matching `storage.xenosystem.ai` and `depot.xenosystem.ai` 1:1.**
- **Native XENO Workspace Compute UI (`prototypes/xeno-workspace/platform-compute.js`, `compute.css`, `app.js`, `address.js`, `index.html`):** Full relayout of Compute onto the native XENO Workspace shell (56 px rail, concave rail flare, 268 px collapsible floating sidebar with `Compute` brand header and live Machines/GPU Nodes sections, 14 px rounded main plate, all 21 live `theme.js` brightness stops, crisp 1 px borders, tight corners, edge-to-edge layout). Unifies all 6 Compute surfaces under clean host URLs: `/` (**Machines** + `/machines/<id>` detail & agent task runner), `/pool` (**My GPU Pool** with GPU/VRAM/NVENC badges, `KVM+VFIO` + `nvidia-smi` driver guard, and `+ Add GPU Node` slide-over wizard with live SHA-256 R2 installers, Proxmox VFIO VM warning, and 3 s live polling), `/rent` (**Rent GPUs** community pool + Rent & Launch), `/earnings` (**Host Earnings** List/Drain/Pause/Rate controls + credit settlement ledger + honest Phase-2 Stripe Connect note), `/usage` (7-day AI vs Compute split + monthly breakdown), and `/budgets` (workspace caps). Shared cleanly with `/workspace/dev/spaces/compute`.
- **Host OIDC, Vite build, Nginx, and redirect (`scripts/vite-workspace.mjs`, `src/server/database/migrate-oidc-clients.js`, `src/server/config/oidcAuthorityPolicy.js`, `src/server/routes/authRoutes.js`, `nginx/default.conf`, `public/coming-soon.html`, `src/App.tsx`, `src/lib/productCatalog.ts`, `src/components/landing-v3/Header.tsx`):** Added `PRODUCT_SCRIPTS.compute` emitting stamped `/workspace/compute.html` (stripping `compute.css` on other product hosts), registered first-party public OIDC client `xeno-compute-web` (`https://compute.xenosystem.ai/api/auth/host/callback`, `openid profile email` only), wired `HOST_SIGNIN_CLIENTS['compute.xenosystem.ai']`, added the gated `compute.xenosystem.ai` Nginx server block (`X-Robots-Tag: noindex, nofollow, noarchive`), added `compute` to `coming-soon.html` silent host sign-in, and pointed `/compute` & `/product/compute` CTAs to `https://compute.xenosystem.ai`.

**Hardened GPU Rental Pool listing guard (`403 gpu_required`) and fixed large-number KPI wrapping on `/compute`.**
- **Backend & UI GPU presence guard (`src/server/services/compute.js`, `src/pages/ComputeConsole.tsx`, `src/server/tests/compute-pool.test.mjs`):** Listing on the public rental pool now requires BOTH verified Linux KVM+IOMMU+VFIO isolation AND at least one detected GPU (`capabilities.gpus.length > 0`), returning `403 gpu_required` otherwise. On `/compute` (`My GPU Pool` & `Host Earnings`), KVM+VFIO nodes with 0 detected GPUs now display `"Install NVIDIA driver to list"` and disable **Share to Pool**.
- **KPI equilibrium (`ComputeConsole.tsx`):** Added `fmtCompactCredits` (`88.9k cr` / `88,880 cr` with full exact tooltip) plus `shrink-0 whitespace-nowrap tabular-nums` on `7-Day Credit Split` and `Host Pool Earnings` so large balances never wrap onto two lines or clip the AI/Compute subtitle.

**Fixed `+ Add GPU Node` installer commands in `/compute` (`ComputeConsole.tsx`) to use live SHA-256-verified R2 installers.**
- Replaced the placeholder `curl .../docs/compute | head -n 1` / private npm command in `ComputeConsole.tsx` with the live R2 one-liners (`curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh` on Linux/macOS/GPU VPS/Proxmox VM, `irm https://updates.xenostudio.ai/tools/compute-node/install.ps1 | iex` on Windows PowerShell) and added the Proxmox VFIO VM warning (*"Run this inside an Ubuntu/Linux VM with the GPU passed through via VFIO — never on the Proxmox hypervisor host"*).

**Shipped `/compute` Web Console and GPU Rental Marketplace Pool (RES-03 qualified strong isolation + 85/15 XENO Credits host settlement).**
- **Database schema (`src/server/database/migrations/20261210090000-compute-rental-pool.sql`):** Added `compute_pool_listings` (linking enrolled `compute_nodes` to RES-03 `compute_workers`, schema-pinning `pool_mode <> 'listed' OR worker_id IS NOT NULL`, configurable `platform_fee_bps` default `1500` = 85% host / 15% XENO, `payout_mode IN ('credits', 'stripe_connect')`), `compute_pool_earnings` (itemized settlements with `platform_fee_micro + host_net_micro = gross_micro` and `credit_grant_id`), `compute_machines.pool_listing_id`, and `pool_rented` / `pool_settled` event kinds.
- **Pool API & host credit settlement (`src/server/services/compute.js`, `computeBackend.js`, `routes/computeRoutes.js`, `utils/creditLedgerV2.js`):** Added `GET /api/compute/pool/listings` (online, qualified, PII-free browse), `POST /api/compute/pool/listings/:listingId/rent` (cross-workspace `rental: true` launch with hold & drain/isolation checks), `GET /api/compute/pool/my-listings` (anonymized `activeRental` indicator), `PUT /api/compute/pool/nodes/:nodeId` (fail-closed `403 strong_isolation_required` on Windows/non-VFIO, RES-03 `registerComputeWorker` + `qualifyComputeWorker` with 64-hex `reportHash`, edge sync via `PUT /v1/nodes/:nodeId/pool`, Phase-1 refusal `400 payout_mode_not_enabled` for `stripe_connect`), and `GET /api/compute/pool/earnings`. Wired `meterRunningMachines` and `settleSegment` so rented `size='byo'` pool machines roll hourly and atomically credit `host_net_micro` into the host's XENO Credits ledger (`addGrantTx` returning `grantId`, idempotent on `pool:<holdId>`).
- **Web Console UI (`src/pages/ComputeConsole.tsx`, `src/services/computeService.ts`, `App.tsx`, `lib/productCatalog.ts`, `components/landing-v3/Header.tsx`):** Added protected `/compute` route (linked from `/product/compute` `"Open XENO Compute"` CTA and authenticated header) with 4 API-wired tabs: **Machines** (Cloud/BYO/Pool list, New Machine, Start/Stop/Escalate/Idle-stop/Delete, AI-vs-Compute credit split & Workspace Caps), **My GPU Pool** (enrolled BYO nodes, GPU/VRAM/NVENC/capture badges, KVM+VFIO Share-to-Pool vs honest Private-only notice, 1-click Revoke, and `+ Add GPU Node` slide-over wizard with 4 OS tabs & 3 s live online polling), **Rent GPUs** (filterable verified community GPUs + Rent & Launch), and **Host Earnings** (List/Drain/Pause/Rate controls, anonymized active rental badge, settlement ledger, and honest Phase-2 Stripe Connect note).
- **Proof:** `compute.test.mjs` PASS (0 regressions) and `compute-pool.test.mjs` 20/20 PASS on real Postgres 16; `npm run build` PASS (`ComputeConsole` lazy chunk `13.80 kB` gzip, entry budget `52.5%` gzip, `sitemap disabled`); headless Chrome proof verified all 4 tabs, `+ Add GPU Node` wizard, and `390x844` mobile layout with 0 errors and 0 horizontal overflow.

**Aligned Depot and XENO Platform Workspace elements, containers, padding, margins, and equilibrium.**
- **Native XENO Platform Workspace skin for Depot (`prototypes/xeno-workspace/depot-workspace.css`, `index.html`, `scripts/vite-workspace.mjs`, `scripts/oidc-depot-web-client.test.mjs`):** Layered a dedicated workspace stylesheet after `depot-ui.css` on `depot.html` (stamped with `?v=<hash>` and omitted on `tasks`/`chat`/`storage`) that restores XENO Platform's signature `14px` floating shell container & concave rail flare, removes the duplicate workspace-navigation sidebar when XENO Platform's own left rail is open, binds all Depot and `@xenosystem/elements` / `@xenosystem/components` tokens to live `theme.js` palette variables across all 21 brightness stops, and unifies topbar (`46px`), sub-nav (`40px`), crisp `15px` icon buttons, canvas padding (`20px 28px 32px`), buttons (bone-white primary CTAs, `.pg-btn.ghost` secondaries), full-width search/filter inputs (`min-width: 290px`), compact `.pg-seg` segmented bars, flush edge-to-edge `.xeno-table` panels, seamless single-surface review panels/composer, borderless right-rail section headers (`300px`), and `.xd-sh` modals.
- **Workspace equilibrium & spacing polish (`prototypes/xeno-workspace/pages.css`, `index.html`):** Refactored `.pg-stat` KPI cards along their abundant horizontal axis (`icon | label | tabular readout`, `min-height: 64px`) to eliminate empty right-side voids on the Workspace page, rebalanced `.pg-table--mem` column widths, widened Inbox `.rp-page` (`820px -> 1120px`), and unified Overview card radii (`8px`) and padding/margin rhythm across `.hm2-hero`, `.hm2-cont`, `.hm2-needs`, and `.hm2-job`.
- **Proof:** `oidc-depot/tasks/chat/storage-web-client.test.mjs` 25/25 PASS; `npm run build` OK (`depot.html` stamps `depot-workspace.css?v=62faa4746d5d`, omitted on `tasks`/`chat`/`storage`, entry budget 52.4% gzip); strict-CSP `depot-host-test.mjs` 14/14 PASS (0 console/page/CSP errors, 1920x1080 + 390x844 screenshots inspected); headless Chrome workspace audit across all 9 desktop/mobile views inspected before & after.

## 2026-12-03

**Re-vendored XENO design-system `@xenosystem/depot-ui` kit onto `depot.xenosystem.ai` and enabled `font-src 'self' data:` in Depot CSP.**
- **Bundle update (`prototypes/xeno-workspace/depot-ui/*`):** Replaced the initial `@xenosystem/depot-ui` bundle with the migrated XENO design-system ladder build (`@xenosystem/elements@0.0.10`, `@xenosystem/elements-react@0.0.10`, `@xenosystem/components@0.40.0`, vendored Inter Variable WOFF2 data URIs in `depot-ui.css` `2621d99d7a79`, `depot-ui.entry.js` `ecc7d979fd10`, `assets/browser-entry-ecvcjE6r.js`, 26 lazy chunks, 0 `.wasm`, 0 `lucide-react`, 0 legacy `dp-*` control classes).
- **Nginx CSP (`nginx/default.conf`, `scripts/oidc-depot-web-client.test.mjs`, `prototypes/xeno-workspace/tests/depot-host-test.mjs`):** Added `font-src 'self' data:` to `depot-web.xenosystem.ai`'s strict CSP (alongside `style-src 'self' 'unsafe-inline'` and `X-Robots-Tag: noindex, nofollow, noarchive`) so vendored Inter Variable WOFF2 data URIs and `usePanelPrimitives()` styles render with zero CSP violations, enforced live inside the Chrome UI test.

**Mounted shared React 19 `@xenosystem/depot-ui` ES kit on `depot.xenosystem.ai`, added strict Depot CSP, shell polish, and `tasks-summary` / `resolve-handles` endpoints.**
- **Frontend & shell mount (`prototypes/xeno-workspace/depot-ui/*`, `platform-depot.js`, `index.html`, `app.js`, `scripts/vite-workspace.mjs`):** Vendored the pre-built `@xenosystem/depot-ui` browser ES bundle (`depot-ui.entry.js`, `depot-ui.css`, lazy pure-JS Shiki/Three.js/GFM chunks, 0 `.wasm`), replaced the 1,432-line vanilla-JS `platform-depot.js` body with a `<= 200`-line `DepotHostAdapter` wrapping `window.XenoDepotUi.mount()` + `createSdkUiClient()` with deterministic `unmount()` teardown, updated `vite-workspace.mjs` to stamp `<script type="module">` and drop `depot-ui.css` on non-Depot pages (plus drop Google Fonts on `depot.html`), suppressed colliding workspace keyboard handlers (`Cmd/Ctrl+K`, `?`, `Ctrl+/`) inside Depot, and populated the workspace sidebar rail with live Depot repositories from `GET /api/v1/w/<ws>/repos`.
- **Nginx CSP & additive routes (`nginx/default.conf`):** Added the strict `Content-Security-Policy` header on `depot-web.xenosystem.ai` while preserving `X-Robots-Tag: noindex, nofollow, noarchive`, and widened route matching to `^(/w/[^/]+/(repos|search|insights)(/|$)|/[^.]*$)` so workspace search/insights and dot-bearing compare/blob/tag/release paths cold-reload with HTTP 200.
- **Backend endpoints (`src/server/services/depotAuthority.js`, `routes/depotRoutes.js`, `routes/depotAuthorityRoutes.js`):** Added `POST /api/depot/tasks-summary` (workspace membership + per-task visibility enforcement, 50-key cap) and `POST /api/depot/authority/resolve-handles` (service-token authenticated, active workspace member handle resolution for CODEOWNERS).

**Flat-obsidian 4 px design alignment across Docs, Homepage, Product, and Pricing pages.**
- **Docs hub & reader redesign (`DocsHome.tsx`, `DocsLayout.tsx`, `DocsSidebar.tsx`, `DocsSearch.tsx`, `DocMarkdown.tsx`, `TableOfContents.tsx`, `ProductDocs.tsx`):** Replaced the cramped `880 px` scroll-reveal docs hub with an immediate-render `1320 px` flat-obsidian grid (`rounded-[4px]` cards/buttons, `2–3 px` tags/keycaps, zero `rounded-full` pills), per-product icons from `productIcons.tsx`, category filter tabs, live R2 badge, updated `XENOsystem docs` / `xenosystem.ai` copy (retiring stale `XENO Studio` / `xenostudio.ai` / `August 2026` copy), and monochrome bone-white active/TOC/inline-code styling (removing leftover purple `#d3c4ff`/`#cdb8ff` and orange `#f6b98b` accents).
- **Homepage & shared marketing alignment (`landing-v3/*`, `MarketingPage.tsx`, `ProductLanding.tsx`, `ProductPage.tsx`, `Pricing.tsx`, `OnboardingPieces.tsx`):** Tightened all oversized `10–20 px` containers, cards, buttons, and pills down to `4 px` containers/buttons and `2–3 px` tags/badges, purged leftover `#1a1029`/`#14101f`/`#c2aef0`/`#7a4fd0` violet tints, updated `HeroSection.tsx` model label from `claude-3.7-sonnet` to `xeno-agent · frontier`, and added `XENO Compute` and `XENO Storage` to the `Header.tsx` Products mega-menu.

**Zero-redeploy Cloudflare R2 Markdown Documentation reader + XENO Compute catalog entry.**
- **Live R2 Docs client (`src/lib/liveDocs.ts`):** Reads `https://updates.xenostudio.ai/docs/index.json` and `https://updates.xenostudio.ai/docs/products/<slug>/bundle.json` with `cache: 'no-cache'`, single-flight deduplication, per-session cache, zero static-docs imports (preserving the entry-budget and `_slugs.ts` invariants), and graceful `null` fallback.
- **UI integration (`DocsHome.tsx`, `ProductDocs.tsx`, `DocsSearch.tsx`, `ProductLanding.tsx`, `ProductPage.tsx`):** Merges live R2 products and pages over statically bundled `src/content/docs/*.ts` (live wins on slug collision), renders a 3-column loading skeleton for live-only slugs (no premature redirect flash to `/docs`), indexes live pages & loaded bundles in `⌘K` search, and lights up the `"Documentation"` button on product pages when a slug is live in R2.
- **Catalog & Icon (`src/lib/productCatalog.ts`, `src/lib/productIcons.tsx`):** Added `compute` (`XENO Compute`, `Develop`, `beta`, `web`, repo `xeno-compute`) and its `Server` mark so `/product/compute` and `/docs/compute` both resolve cleanly.
- **Proof:** `scripts/live-docs.test.mjs`, `docs-slug-registry.test.mjs`, `product-icons.test.mjs`, `workspace-suites.test.mjs`, `experimental-notice.test.mjs` 27/27 PASS; `npm run build` + `check-entry-budget` + `prerender-products` OK; headless Chrome verified `/docs`, `/docs/compute`, `/docs/compute/byo-gpu-nodes`, `/docs/compute/troubleshooting`, `/product/compute`, and `⌘K` `"BYO GPU"` search against live R2 payloads (screenshots inspected).

**XENO Depot Platform integrations complete: all 9 Design 0006 web screens, expanded web token scopes, shared `/api/mcp` Depot gateway (20 tools), and XENO Tasks review-link consumer.**
- **Web UI (`prototypes/xeno-workspace/platform-depot.js` + vendored `depot-sdk-api.js` from `@xenosystem/depot-sdk/api` @ `c52c6be`):** Fixes `#725` (`repo_id` / `branch_id` / `tip`) and all 4 live signed-in browser bugs (`#983`: empty repo list despite HTTP 200, HTML-escaped `<a data-dp-back>` in `h.head({ sub })` moved to `eyebrow`, raw 32-hex `<h1>` replaced with repo `name`, and `390x844` mobile overflow fixed with `overflow-wrap: anywhere`), plus adds all 9 Design 0006 screens (`/w/<ws>/repos`, repo home with branch switcher/tree/locks/README.md, `/tree/<rev>/<path>`, `/blob/<rev>/<path>` with `<= 1 MiB` UTF-8 viewer & large-binary asset facts card, `/revs`, `/revs/<rev>` inline unified diff, `/revs/<rev>/checks` live SSE stream with `Last-Event-ID`, `/locks` acquire/release/force-release, and `/reviews` + `/reviews/<id>` create/diff/comment/approve/merge/close). Updates `nginx/default.conf` (`depot-web.xenosystem.ai`) and `scripts/vite-workspace.mjs` so direct loads/refreshes of `/w/<ws>/repos/...` blob/tree paths with file extensions (`.rs`, `.md`, `.umap`) serve `depot.html` instead of 404.
- **Browser token scopes (`src/server/services/depotAuthority.js`):** Replaces the hardcoded `depot:read` ceiling in `browserDepotToken()` with `authorizedDepotScopesForUser()` derived from active workspace roles and explicit `depot_repo` grants (`depot:read`, `depot:write`, `depot:admin`; never `obliterate`), keeping 300 s TTL, `bsid` sign-out binding, no refresh token, and per-repo intersection at exchange time.
- **Shared Platform MCP (`src/server/services/depotMcp.js`, `xenoMcp.js`, `capabilities/catalogue.js`, `capabilities/scopes.js`):** Registers the `depot` category on `/api/mcp` with all 20 Depot tools (`depot_repo_list` … `depot_review_merge` + canonical `depot__*` declarations), minting short-lived (`<= 120 s`) least-privilege `xeno-depot` JWTs via `mcpDepotToken()` (`client_id: xeno-depot-mcp`) that enforce `product_access_policy = 'depot'` staff gating and preserve agent owner-capping.
- **Tasks review-link consumer (`src/server/services/depotEvents.js`):** Consumes `depot.review.opened`, `updated`, `merged`, and `closed` events alongside the Index release-record consumer, linking `T-<n>` references scoped to `evt.workspace_id`, transitioning `opened -> in_review` and `merged -> done` (`closed_at`), enforcing strict redelivery idempotency by `evt.id`, and keeping `202` for ignored types (`depot.lock.*`).
- **Proof:** `src/server/tests/depot-events.test.mjs` 8/8, `src/server/tests/depot-authority.test.mjs` OK, `src/server/tests/depot-mcp.test.mjs` 6/6 on real Postgres 16; `scripts/xeno-mcp-generated.test.mjs` 9/9; `src/server/tests/oidc-authority-policy.test.mjs` 6/6; `npm run catalogue` OK (264 capabilities; 0 depot parity issues); `npm run build` OK (`depot.html` stamps 32 scripts incl. `depot-sdk-api.js`); `prototypes/xeno-workspace/tests/depot-host-test.mjs` all passed in headless Chrome (1920x1080 + 390x844 screenshots inspected).

**XENO Compute adds GPU sizes (`gpu-l4`, `gpu-l40s`), workspace BYO GPU nodes (`byo`), the `display` named port, and mid-session escalation.**
- Migration `20261209090000-compute-gpu-byo-nodes.sql` adds `billing_mode` (`metered` / `byo_free`), `gpu_model`, `gpu_vram_gb`, and `driver` to `compute_rates`, relaxes `rate_micro_per_hour` and `compute_sessions` CHECK constraints for zero-cost `byo_free` sessions while keeping metered sizes fail-closed when unpriced (`NULL`), seeds `gpu-l4` (rank 10, unpriced), `gpu-l40s` (rank 20, unpriced), and `byo` (rank 0, `0` credits/hr), creates the workspace-owned `compute_nodes` table (separate from RES-03 `contributedCompute.js`), and adds `node_id` / `os` / `escalated_from` on `compute_machines` plus the `escalated` timeline event.
- `compute.js` skips `holdV2` / `settleHoldV2` and hourly billing rolls on `byo_free` sessions while logging zero-cost audit sessions; keeps `gpu-l4` / `gpu-l40s` fail-closed (`409 no_price`) until staff sets rates; adds `escalateMachine()` with atomic rollback keeping the running source untouched on backend failure; and adds workspace BYO node lifecycle (`enrollNode`, `listNodes`, `getNode`, `revokeNode`) with strict Ed25519 public JWK validation.
- `computeBackend.js` forwards `nodeId` / `os` on machine creation and adds `escalate()`, `enrollNode()`, `listNodes()`, `getNode()`, and `revokeNode()`; `computePorts.js` adds the gated `display` port (`aud: xeno-display`, `typ: xeno-display-assertion+jwt`); `computeRoutes.js`, `computeMcp.js`, and `capabilities/catalogue.js` expose `/machines/:id/escalate`, `/nodes*`, `escalate_machine`, and `list_nodes`.
- Proof: `src/server/tests/compute.test.mjs` 124/124 on Postgres 16 (including Indie/Studio `promo` grant drawdown on `gpu-l4`, zero-hold BYO runs, rollback, and revocation), `src/server/tests/compute-ports.test.mjs` 34/34 (including ES256 `display` port WebSocket verification), `scripts/xeno-mcp-generated.test.mjs` 9/9, migration gates 12/12, and `npm run catalogue` OK (244 capabilities; 0 compute parity issues).

## 2026-11-28

**The Corpus CLI can sign in for a hosted corpus.** A new client, `xeno-corpus-cli` (device grant in a terminal, loopback PKCE on a desktop), gets tokens for the `xeno-corpus` audience, with `corpus:read` and `corpus:write` and nothing else; every platform API refuses those tokens. An MCP client that registers itself for `corpus:*` alone gets the same audience; asking for Corpus scopes beside another area's is refused. The Corpus desktop app's own sign-in is unchanged. This is the sign-in half of `corpus-remote/1` (xeno-corpus D241); corpus.xenosystem.ai itself comes next.
- Proof: `scripts/oidc-corpus-cli-client.test.mjs` 6/6 in `test:oidc-agent-client` (94/94); four mutations caught (audience dropped from the seed, Corpus scopes mixed with another area, the workspace audience given instead, credits added to the CLI).

**A chat project's sources page is called Corpus, at `/projects/<id>/corpus`.** It was "notebook" for its first minutes live; reading, ranking and citing were always XENO Corpus's own code, so the page, its button and its messages now carry that name (owner: "we already have Corpus"). The old `/projects/<id>/notebook` addresses, of the page and of its API, answer 308 to `/corpus`, so a link made in those minutes still opens it.
- Proof: `npm run test:chat-corpus-redirect` (the 308 and its Location for GET and PATCH, the nginx location and its order, the router mount; each mutation-checked) and `npm run test:chat-corpus-ui`, which opens the old address with no nginx in front and lands on `/corpus`.
- The API's 308 answers before sign-in is checked, so any caller is sent to `/corpus` (behind sign-in, an unsigned caller saw 401 at the old address).
- Also fixed in the same release: the Corpus is read by the ingestion worker, which `deploy both` did not update; it is deployed too.

**A chat project now has a notebook, and its answers cite their sources.** Files in a project are read into passages with XENO Corpus's own engine (vendored byte for byte at xeno-corpus `7a1b67c`), each anchored at its page or heading. When a project's files have passages, the model is given those passages numbered `[1]`, `[2]`… (all of them when they fit, the best-ranked ones otherwise) and is asked to cite them. Every mark in the answer is checked against exactly what the model was given: a number it was not given is named under the answer and never linked. The notebook page (`chat.xenosystem.ai/projects/<id>/notebook`, or the layers button beside the project's Files) lists every source with its state: how many passages, still being read, out of date and why, or couldn't be read and why. A switch keeps a file out of answers. A source with no readable text says so instead of looking empty.
- Proof: `npm run test:chat-notebook` 11/11 on real Postgres (ingest, sources, grounding, ranking, refused citations, a failed source, staleness, the switch, the source table's rules, reading older files); `test:notebook-ingestion-kind` refuses any reader of file ingestions that would see notebook rows (mutation-checked on a real file); `test:corpus-notebook-vendor` pins the four Corpus files; `test:chat-project-db` 14/14.
- Files added before today are read into passages by `node scripts/notebook-backfill.mjs --confirm` in the backend (dry run without `--confirm`); their own chunks are untouched.

**XENO Depot has its own web page on depot.xenosystem.ai.** Signing in works as on the Chat and Storage hosts. The page lists your workspace's repositories at `/w/<workspace>/repos` and a repository's branches at `/w/<workspace>/repos/<repo>`, and both survive a refresh and Back. It reads Depot with a token made from your browser session: read-only, five minutes, never refreshed, for you and never an agent, refused by every other platform API, and ended by signing out. A repository you cannot open reads exactly like one that does not exist. Old Depot links in the workspace lead there. Depot's own edge forwards page requests to the platform's `depot-web` origin, which never answers Depot's API.
- Proof: `src/server/tests/depot-authority.test.mjs` on real Postgres (the token's claims, lifetime, refusals, sign-out ending it and every token made from it, the route's host and origin checks); 8 new mutations of its safeguards all caught; `npm run test:depot-host-ui` 15/15 in a real browser; the sign-in client suite 88/88.

## 2026-11-27

**chat.xenosystem.ai: Images opens in the area you are in.** The Images button jumped to the Studio area by a fixed address, which broke the rule that opening a feature keeps the current area (`test:workspace-overview-stays` was red on main). It now opens Image generation in place, and `/images` on the chat host matches Images from any area.

**Agent page (`remote-web` from `xeno-agent-interface` #274, packages 0.1.208): switching hosts no longer shows a stale "Conversation save failed" banner, folders on a remote PC can be linked by path, and "Create PR" asks for a draft PR.**
- Cancels pending debounced and queued conversation saves when switching hosts (Cloud ↔ PC), so writes queued for a disconnected host are silently dropped instead of flashing `"Conversation save failed"`.
- Adds a validated "Or link by folder path" form inside the "Link a project folder" modal, verifying the folder over the sealed channel (`workspace.listDirectory`) so Web · RC can link folders on a remote PC.
- Updates the "Create PR" action prompt to request a draft pull request.

**Agent page (`remote-web` from `xeno-agent-interface` #273, packages 0.1.207): cloud turns name their files, switching places opens that host's own chats, and waking a cloud machine no longer fails with a stale catalog revision.**
- Tool results now parse POSIX paths as well as Windows paths when the model passes a relative path, so cloud turns name their files and display the "Edited N files" card.
- Switching between Cloud and a PC clears the previous host's in-memory conversations (`hostSwitch.ts`) before loading the new host's chats.
- `CATALOG_REVISION_CONFLICT` refreshes the provider catalog once and retries lane selection on the current revision.

**A Word document in a chat project is read heading by heading.** A .docx used to come out as one block of text, so nothing in it could be pointed to precisely. It is now one section per heading, each knowing its heading, its level and its place in the document, with any text before the first heading as its own section. Tables keep their cells apart. This is the first step of Corpus notebooks in Chat (the contract agreed with XENO Corpus on 2026-11-27): a citation will open the heading its passage came from. Documents read before this carry the older extractor version and are read again.
- Proof: `node --test scripts/chat-project-ingestion.test.mjs` (9; a new test builds a .docx with three headings and checks each section's heading, level, place and text). With the old single-section extraction, that test fails. `npm run test:chat-project-db` 14/14 on a migrated database.

**The model's name in the chat composer reads in every theme.** With no theme chosen, on a system that states no light or dark preference, the chat inside the workspace's frame resolved dark while the page around it resolved light. The chat's own declaration that its frame is dark had made the frame's answer differ. So the composer's box took the page's light colour and the model's name the chat's dark-theme white: near-white on near-white, 1.07:1. An embedded chat now asks the page it sits in, so both sides follow one theme.
- Proof: `npm run test:composer-contrast` measures the name against the box it sits on (WCAG contrast ratio, from everything painted at that point) in light, dark, and no theme with the system light, dark and stating nothing. Every case is now at least 17:1; the failing case was 1.07:1.

**Keyboard hints are gone on phones and touch screens.** A hint such as "Ctrl ⇧ O" next to New chat, and the key in a tooltip, no longer show below 720 px or with a touch pointer. Labels that use the same look ("From chats", counts) stay. Proof: `npm run test:phone-drawer` now also checks no hint shows in the drawer at 390 and 360 px while "From chats" does, and that at 1920 px with a mouse the hints are still there.

**The workspace's project-page test is green again.** Its stand-in API now answers `GET /api/workspaces/:id/billing`, shaped as the real route answers it. Proof: `work-test.mjs` 88/88; it had one failure on main.

**Three fixes to Storage seen on its own host.**
- A folder in a list that carries no counts (team folders, shared folders) said "NaN items". It now shows no count.
- The workspace's "Preview. Still sample data: Create, Publish, Agents, Automate." note showed on storage. (and on chat. and tasks.), naming areas those hosts don't show. It no longer shows on a product host.
- Shared, Trash and Usage in Storage's sidebar had a chevron where their icon belongs. They now carry the same icons as the rail.
- Proof: `npm run test:storage-host-ui` gains a check for each; on the code before, all three fail.

**storage.xenosystem.ai is XENO Storage on its own, the way Drive is.** It used to redirect into the workspace. It now shows Storage alone, full screen, with the workspace's own rail, sidebar and plate. The rail carries Storage's places: Upload, My files, Recent, Starred, Shared, Trash, Storage used and Search. Each place has its own address (`/`, `/recent`, `/starred`, `/shared`, `/trash`, `/usage`, `/folders/<id>`, `/teams/<id>`), so a link or a reload opens the same view. The sidebar is headed "Storage" instead of "Overview › Storage". If you are signed in on xenosystem.ai, storage. signs you in without a click.
- It is the workspace's own Storage page, not a copy (the tasks. shape): a `storage.html` page with only Storage's scripts, its own sign-in client `xeno-storage-web` (identity only, one exact callback), separate from the desktop app's.
- Product hosts' rails are now one table (`HOST_RAILS` in the workspace), so chat. keeps its buttons unchanged and the next host adds one entry.
- Proof:
  - `npm run test:storage-host-ui`, from the production build, against `/workspace/corpo/apps/storage`:
    - rail, slot, curve, sidebar and plate are equal at 1920 and 768 px (rail 56 px, curve 15 px, sidebar 63/7, plate 338/7/7/7, radius 14 px), collapsing and expanding included;
    - at 390 px the drawer is closed and nothing scrolls sideways;
    - every rail place reaches its own address, and a deep link to a folder opens it;
    - Upload on the rail opens the file picker. A 120 MB file went in 8 parts of 16 MiB, its sent bytes rising 0 → 45 → 48 → 96 → 120 MiB, and a 3-file folder had its folders made. Files waited in a queue, all four finished, with no page errors.
  - `npm run test:storage-host-mutation`: 7 of 7 removed pieces make that test fail; the restored control passes.
  - `npm run test:phone-drawer` now also runs the storage host at 390 and 360 px: a place on its rail or in its sidebar closes the drawer. With the drawer's old chat-only check put back, the rail case fails.
  - `test:host-signin` now takes the host: storage. and tools. each pass 16 of 16, the silent sign-in included.
  - `scripts/oidc-storage-web-client.test.mjs` checks the new client, its one callback, the host map, nginx and the page.
  - The chat and tasks host tests still pass. Their mutation checks had stale anchors, three from this change and three on main since #1215; they are fixed.

**On a phone, the sidebar is a drawer and the chat gets the whole screen.** Below 720 px wide, the workspace and every product host (chat., tasks., …) used to keep the rail and the sidebar open, which left the chat 45 px wide on a 390 px phone. They are now a drawer, as in ChatGPT, Gemini and Claude on a phone, and Material's modal navigation drawer.
- The drawer is closed when a page opens, and the chat fills the screen edge to edge.
- The menu button in the top bar opens the rail and the sidebar together, with the same curved join, over a darkened page.
- The drawer closes when you tap outside it, press Escape, go back, or choose a place.
- While it is open, the page behind cannot be reached, and focus returns to the menu button afterwards.
- Opening or closing the drawer on a phone never changes the sidebar choice your desktop remembers.
- Why 720 px, measured: the rail, sidebar and gaps take 345 px, so the chat keeps a usable 360 px only from 712 px up. An upright iPad (768 px) keeps the sidebar.
- Proof: `npm run test:phone-drawer` runs 28 checks on the workspace and on chat.xenosystem.ai at 390 and 360 px.
  - Closed on load: the plate is the full width and no rail is on screen.
  - Open: the drawer sits above the darkened page, and the page underneath is inert.
  - It closes by tapping outside, by Escape, by Back (staying on the same page) and by choosing a place.
  - Desktop's saved sidebar choice is untouched.
  - With the breakpoint removed, 12 of the checks fail.
- `npm run test:chat-host-plate` at 1920 px gives the same numbers as before the change. Its second width moved from 390 to 768 px, where the sidebar still stays open.

**chat.xenosystem.ai has the workspace's left side: a slim rail, the sidebar growing out of it, the chat on the plate beside it.** The chat's sidebar floated as a detached plate at the window's edge, without the curved join between the rail and the sidebar that the workspace has. The chat host now draws the workspace's own rail, with the chat's places on it (New chat, Search, Library, Images, Scheduled, and Help and your account at the foot). The sidebar opens out of the rail through the same curve, and the chat sits on the same plate beside it. Collapsing the sidebar leaves the rail, like Gemini's slim rail. The rail, slot, curve and plate come from the workspace's rules and timings unchanged; the chat host no longer has layout rules of its own.
- Proof: `npm run test:chat-host-plate` measures the rail, slot, curve corners, sidebar and plate on the chat host against `/workspace/apps/chat`, at 1920 and 390 px. Every number is equal: rail 56 px, curve 15 px with 16 px corners, sidebar at 63/7, plate 338/7/7/7 with a 14 px radius and a 7 px gap. It then collapses and expands both pages and samples the curve as it animates from 15 to 0 and back (for example 12.4, 3.9, 0.7, 0). On the code before this change, 10 of its 12 checks fail.

**The chat on chat.xenosystem.ai sits on the workspace's plate.** The chat area ran square and edge to edge beside the sidebar's rounded plate, so its top-left and bottom-left corners met the sidebar badly. It now has the workspace's own plate: 14 px corners, the same stroke, a 7 px gap to the window, and a 7 px gap from the sidebar, only moved left by the rail that the chat host does not have.
- Proof: `npm run test:chat-host-plate` measures the chat host against `/workspace/apps/chat` at 1920 and 390 px: corners, stroke, clip, the gaps to the window, and the gap between the sidebar and the chat all equal the workspace's. With the old rule all 8 checks fail.

**chat.xenosystem.ai shows only the chat.** The chat on its own host drew the old workspace shell inside its sidebar: the icon rail, the Personal panel (Home, Ask XENO, Projects, Automations, Integrations, Billing…) and the old home page. The chat decided whether it sat inside the workspace by the page's address starting with `/workspace`, and on the chat host the address is `/`. It now also recognises the chat host's page. A link out of the chat (settings, billing) opens on xenosystem.ai, because the chat host only serves the chat.
- Proof: `npm run test:chat-host-real-app` runs the real chat app from the production build on the chat host, at 1920 and 390 px wide: no Personal panel, no navigation inside the chat, the composer shown. With the old check it finds the Personal panel and two navigation bars, as the owner saw.

**Signed in on xenosystem.ai means signed in on chat., tasks., tools., motion. and creator., with no click.** Each of those hosts keeps its own session, so a person signed in on xenosystem.ai first met the "Coming soon" page with a Sign in button. That page now asks xenosystem.ai once, silently, with the OpenID Connect `prompt=none` check, the way Google and Atlassian sign their own sites in: signed in there, the person lands signed in where they were; not signed in, the page stays and offers Sign in, and that tab does not ask again for ten minutes. The sign-in page never shows a form for a silent check: it answers `login_required` (or `consent_required`) on the app's registered address, as the standard says.
- Proof: `npm run test:host-signin` (16 checks, 6 new for the silent path) and `npm run test:oauth-prompt-none-ui` (6 checks in a real browser: no session → `login_required` and no form; a session → a code with no click; any other `prompt` value still refused). Each fails when its silent path is removed.

## 2026-11-27

**On the agent page, a PC you drive keeps its line, the cloud shows what it changed, and switching places works.** A turn on one of your PCs no longer stalls at "Working" or fails with "could not be trusted" when the relay loses a frame: the page checks the line when it has heard nothing for 15 s and reconnects by itself. Choosing another place (your cloud machine or a PC) opens it instead of leaving a blank page. Turns on your cloud machine now show the files they changed, with Undo and Review. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #272, packages 0.1.206); the PC half of the line check ships in XENO Agent 0.3.55.

## 2026-11-22

**The database backups work again, and a restore of them is proven.** The nightly backup had failed since 2026-11-17 because the server's disk was full, and the weekly base backup (the one a point-in-time restore replays onto) had failed since 2026-11-08.
- **Nightly:** the dump is encrypted as it is written, so no unencrypted copy ever touches the server. One encrypted file is held while it uploads to R2 with a byte check, then deleted. A run that fails also ends its own database dump, which kept running on its own before.
- **Weekly:** the base backup now takes its WAL from the R2 archive, which is how the restore already works, and is encrypted as it is written. It refuses to start unless the disk has room.
- **Retention:** neither backup deletes anything on R2 any more. What R2 keeps is the bucket's own policy, set by a person. The first new nightly run deleted 43 old copies (2026-09-11 to 10-22) before this was fixed; all were encrypted to the key that was lost on 2026-11-02, so none could have been restored.
- **The restore drill** streams each backup straight into its restore, with no file on the server, one restore at a time, and checks the room it needs first.
- **Proof, on the real backups:** the 03:15 dump restored in 41 minutes with 0 errors, and its tables, users and credit accounts equal production's. Point-in-time recovery used the new base backup and 68 WAL segments, stopped before the chosen second, and its 417,195 ledger rows equal production's, last row included.


**XENO Chat has its own address: chat.xenosystem.ai.** The chat opens alone, filling the window like the Gemini web app: the chat's own sidebar at the left edge with the XENO mark and "Chat", then New chat, Library, Images and Scheduled, your projects and your recent chats, and the conversation filling the rest. It is the workspace's own chat, not a copy, so the same conversations appear in both. Each place has its own address: `/` is a new chat, `/c/<id>` a conversation, `/projects/<id>/c/<id>` one in a project, `/library` and `/images` the Library and image generation, and an old workspace chat link still opens there. Until today chat.xenosystem.ai only redirected into the workspace. It now has its own sign-in (client `xeno-chat-web`) behind the site gate, as Tools and Tasks do.
- **Lighter to open.** It loads 35 scripts instead of the workspace's 96, and 72 requests instead of 154. Measured to the chat being ready against the same stand-in: 272–285 ms cold and 158 ms warm, against 310–414 and 219–283 for the workspace's chat page.
- Proof: `npm run test:chat-host-ui` (16 checks, among them new chat → reply → in the history with the address naming it), `npm run test:chat-host-mutation` (6 of 6 caught), `scripts/oidc-chat-web-client.test.mjs` (6) and `product-address.test.mjs` (3). The Tasks host and the workspace's own chat test (125 checks) are unchanged, and `nginx -t` passes with the live frontend image.

**The workspace's sidebar header is back in the sidebar.** The Tasks host's top bar (2026-11-21) was styled under the class name `ph`, which is also the workspace sidebar's own header. On every workspace page that header was pinned across the top of the window, over the page. The bar is now `xph`. Proof: `npm run test:tasks-host-ui` now also checks the main site: the sidebar header stays inside the sidebar, and it fails with the old name.

**On the agent page, a new workspace and an edit made to it at once save without a false conflict.** Creating something and changing it straight away (a workspace and the folder linked into it) showed "Workspace changes are not saved: Workspace edits conflict at …", and the change was not kept. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #270, packages 0.1.205); the same fix is in desktop 0.3.54, where it was proven on the real app.

**On the agent page you can type while your PC's model gets ready, and a PC page fits a laptop window.** The message box on a PC's chat no longer locks and unlocks while the PC's model loads, which lost what was typed in between; only Send waits until the model is ready. Inside the workspace, a PC's page now always shows the whole interface with its session list, where below 900 px (a laptop window) it fell back to the phone view and left the workspace's side panel empty. The page also no longer throws a bridge error as it unloads. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #269, packages 0.1.204), proven by that repo's `run-remote-web-agent-live.mjs` (31/31 three runs in a row on a real app and browser, including a frame 860 px wide).

**XENO Depot can ask what a repo token may do on its own repo.** Depot's repo view (which XENO Runner's run API checks access through) holds the per-repo token a caller exchanged for one repo, and the platform's authority refused those tokens. Now `POST /api/depot/authority/token` answers for a per-repo token, read-only:
- **That repo only.** Another repo, or none, is refused (403). Every other authority route (registering repos, grants, deleting) still refuses such a token.
- **Never more than the token grants.** The answer is the live grants, capped by the token's own Lore actions and the scope it was issued with. A CI run's token always answers read only, and a grant made after a token was minted shows in a fresh session, not through it.
- **Read live.** A person's token is checked against its sign-in; an agent's per-repo token now names the credential it came from, so revoking that credential ends the token at once.

Proof: `node tests/depot-authority.test.mjs` on real Postgres; `scripts/depot-authority-mutation-check.mjs` catches 30 of 30, 6 of them new (another repo answered, either cap removed, accepted on write routes, credential not re-read, credential missing from the token).

## 2026-11-21

**XENO Tasks has its own address: tasks.xenosystem.ai.** Tasks opens alone, filling the window under its own header, the one XENO Tools and XENO Workshop have: the mark and "Tasks", the views (Board, My tasks, Triage, In review), then the workspace, Search · Ctrl K, New task and your account. It is the workspace's own Tasks, not a copy: the same board, task page, New task window and agent delegation, so someone who spots a problem opens tasks.xenosystem.ai, picks the project, files it, assigns a person or an agent, and it is the same task the workspace shows. Every view has its own address there: `/` is the board, `/T-12` a task, `/My tasks` a list. task.xenosystem.ai forwards to it, and anything that isn't Tasks opens in the full workspace. Sign-in is the host's own (client `xeno-tasks-web`), behind the site gate, like Tools.
- **Faster to open.** The page loads only the 32 scripts Tasks needs, not the workspace's 95. Measured on the board against the same stand-in API: first card in 556–620 ms instead of 1191–1474 ms, 68 requests instead of 155, 2.1 MB instead of 3.8 MB uncompressed. On this host the workspace's files, whose addresses carry a hash of their bytes, are kept for a year, so a return visit downloads only the page and its data.
- Proof: `npm run test:tasks-host-ui` (18 checks, including that flow end to end), `npm run test:tasks-host-mutation` (5 of 5 caught), `scripts/oidc-tasks-web-client.test.mjs` (7), and the workspace's own Tasks test unchanged (65). `npm run measure:tasks-open` takes the numbers again.

**A shared chat's address opens that chat.** On the agent page, the address of a chat from one of your PCs (`/pc/<id>/c/<chat>`) now opens that chat after a reload, where it used to show another chat or an empty one; and a message typed straight away goes into it on the PC instead of starting a new session there. Until the chat has arrived from the PC the page says "Opening the chat…" with no message box. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #268, packages 0.1.203), proven by that repo's `run-remote-web-agent-live.mjs` (30/30 on a real app and browser, failing on the previous build).

**People invited with a personal access code are no longer bounced to "Coming soon" after a week.** A personal code lets a person past the site gate with a cookie that lasts 7 days. When that cookie ran out, a signed-in person was sent back to "Coming soon" even though their code was still valid; Andreia was, and that is how it was found. Now a signed-in account that once used a code keeps the site for as long as that code lives. Revoking or expiring the code shuts the account out at once, and a suspended account is never let in this way. Proof: `node src/server/tests/site-access-codes.test.mjs` on real Postgres (43 checks, now in the core CI suites, where it had never run) and `scripts/site-gate-account-code-mutation-check.mjs` (4 of 4 mutations caught: no admission, revoked code still admits, expired code still admits, suspended account admitted).

**The release record says which XENO Depot revision a release came from.** XENO Index (xeno-index PR #4) added a source to every release record: the Depot repo and revision a change or deploy was built from, both or neither. This platform hosts it:
- The Index code is re-vendored byte-identical (`b439d5e`), with its schema file `20261121120000-release-depot-source.sql` as a migration. The vendor gate now checks all three schema files, not two.
- **Depot's signed event feed:** `POST /api/depot/events`. It is signed the way XENO Tasks signs its webhooks (`X-Xeno-Signature: t=<unix>,v1=<HMAC-SHA256 of "t.body">`), within five minutes, with `DEPOT_EVENTS_SECRET`; a comma-separated list rotates without losing events, and unset refuses everything. The signature is checked over the exact bytes received, before anything is parsed. A push or a merged review becomes a change carrying its source, recorded once however often it arrives; other event types are acknowledged and ignored; an envelope version this build doesn't know answers 422.
- **Deploys:** `deploy-platform.mjs --depot-source <repo>@<rev>` records the revision a deploy was built from. Without it, a deploy records no source, which means "built from git", as before.

Proof: `node tests/depot-events.test.mjs` on real Postgres with the Index's three schema files (7 checks); `npm run test:depot-events-mutation` catches 6/6; release-record 57 and release-internal-notes 55 checks pass on the re-vendored code; deploy tests 29/0.

**XENO Depot can sign people in and ask who may do what on a repo (staff only).** Depot is a separate service, the way XENO Connect is: it checks tokens, never issues them, and asks the platform what the holder may do on one repo right now (`xeno-depot/docs/decisions/0001-depot-foundation.md` §3). New here:
- **The `xeno-depot` sign-in.** The Depot CLI (`xeno-depot-cli`, device grant on a terminal or loopback PKCE on a desktop) gets tokens only Depot accepts; every platform API refuses them, so a Depot sign-in can never spend credits or read files here. An agent CLI (Claude Code, Codex) can register itself for Depot scopes (`depot:read`, `depot:write`, `depot:admin`) and acts as the person's own agent for that app, with the person's access, the XENO Tasks rule. Depot scopes never share a token with another area.
- **Per-repo permissions:** `read`, `write`, `review`, `merge`, `lock`, `admin`, kept as grants in the platform's permission store. Workspace owners and admins administer every repo of their workspace; members write, lock and review; merging is an explicit grant. A token's scopes cap what its grants allow, and a repo is never confirmed to someone who cannot read it.
- **Staff only until counsel clears the name:** the product door gains a third level, `staff` (XENO staff and their own agents), and Depot's door is set to it. Opening it later is one row, no release.
- `/api/depot/authority`, called by Depot's gate with its service token (`DEPOT_SERVICE_TOKEN`; unset refuses everything).

Proof: `node tests/depot-authority.test.mjs` on real Postgres, with tokens from the real code exchange and the real client seed; 7 of 7 mutations caught (scope ceiling, staff door, unreadable repo, last admin, mixed scopes, seed audience, stale principal).

**XENO Depot's Lore server checks our tokens itself, with no call back here.** Lore v0.14.0 verifies `at+jwt` tokens and reads each repository's grants from inside the token (Depot decision 0001 §3, amended; the claim format is XO - DEPOT's reading of Lore's source).
- **The exchange.** The token endpoint does RFC 8693 for Depot: a Depot sign-in plus `resource=https://depot.xenosystem.ai/repos/<id>` becomes a token for that one repository (at most 15 minutes, `depot_resources` in Lore's format, `root_domains`, `identity` = the account id). An `xdp_` credential (`subject_token_type urn:lore:params:oauth:token-type:api-key`) becomes the agent's session token, which is then exchanged per repository the same way.
- **Read at exchange time.** Grants come from the repo's grants when each token is made, so a revoked grant, a closed door, a suspension or a revoked credential takes effect at the next exchange.
- **CI runs.** A CI machine fetches one repository's archive with a run token: Runner's agent exchanges its `xdp_` credential with `depot_run_id` and `depot_run_deadline`. It gets read on that one repository only, the run id inside, valid until the run's deadline and never more than 2 hours. A request for anything broader is refused, not narrowed, and a person's sign-in can't mint one.
- **Never handed out.** A token for one repository can't be exchanged again or used at Depot's gate. `obliterate` (destroying history) is never put in a token.
- **Separate from the platform's exchange.** Depot exchanges never reach the platform's DPoP-bound exchange, and the reverse.
- **Discovery at the issuer.** OIDC discovery is now served at `https://xenostudio.ai/.well-known/openid-configuration`, where the standard says it lives (`<issuer>/.well-known/openid-configuration`). That path used to return the website's HTML, so no standard verifier could find our keys. Pinned by `scripts/oidc-discovery-root.test.mjs`, which fails without the nginx rule.

**Headless agents can use XENO Depot with their own credential.** A build agent such as Runner has no browser to sign in with (Depot decisions 0001 §3, 0002 §2). Its person issues it an `xdp_` credential at `POST /api/depot/credentials` (and lists or revokes it there). The secret is shown once; the platform keeps only its fingerprint. With it the agent acts as itself: its own repo grants, capped by its owner's and by the credential's scopes (`depot:read` by default). Only a person who manages the agent can issue or revoke one, and an agent never can. Revoking or expiry takes effect on Depot's next request. Proof: the same suite on real Postgres, now 11 of 11 mutations caught (adding: secret not compared, revocation ignored, an agent issuing, scopes ignored).

**The Agent area's breadcrumb names your PC.** A session open on a PC read "Agent / A PC / Chat"; it now reads "Agent / bnkr / Chat", with the PC's own name. The name is the one the PC registered with, which the server already holds: the workspace reads it from `GET /api/account/remote-pcs` (your own PCs, on your web session) by the id in the address. The sealed page still tells the workspace only ids, and chat and project names stay sealed. Proof: `remote-relay.test.mjs` (41, real Postgres) and `npm run test:agent-remote-ui` (mutation-checked).

**The site's image records the commit it was built from.** The frontend image now carries `XENO_SOURCE_REVISION` as a label and in `/etc/xeno-revision`, as the backend image already did, so "which site build is live" is read from the container rather than guessed. It is kept out of the served folder. Proof: `node --test scripts/deploy-platform.test.mjs` (mutation-checked).

## 2026-11-20

**Credit holds stay fast as open holds pile up: open holds are summed once per call.** The index from earlier today held only while there were few open holds. At 1,276 the planner went back to probing every open hold once per grant (2,067,120 probes, 5.2 s) inside the account lock, and holds queued to a 70 s median. The three funding queries in `utils/usageCreditFunding.js` now sum open holds once, in a grouped join: identical rows on production data (1,620 of 1,620, 0 differing), 5,981 ms to 8.4 ms, `FOR UPDATE OF g` unchanged. Proof: the money-path suites against Postgres 15.

**Billing holds answer in a fraction of a second again, and the API gateway's ledger calls are no longer rate-limited as one person.** Every paid XENO API call places a credit hold first. The funding check behind it probed every open hold in the system once per credit grant, inside the transaction that locks the account: the busiest account (1,620 grants, 647 open holds) took 1,048,140 index probes and 2.6 s per check, holds queued to a 14 s median, and the gateway (3 s limit) answered "Billing is temporarily unavailable". A covering index (`idx_credit_hold_funding_grant_cover`, migration `20261204090000`) lets each grant read only its own funding rows: 2,610 ms to 135 ms, holds to a 0.16 s median. Separately, the global `/api/` limiter (300 a minute per credential) counted the gateway's one service token as one person for every API user, refusing balance, hold, settle and void calls with 429; a refused settle or void leaves a hold open. Calls to `/api/v2/ledger/service` that present the correct service token now skip it (`isAuthenticatedLedgerServiceCall`, same constant-time check as the router); anything else on the path still counts. Per-account limits belong at the gateway, per API key. Proof: `node tests/global-limiter-ledger-service.test.mjs` (offline, mutation-checked).

## 2026-11-19

**Open your repositories in a cloud session.** A cloud session in the Agent area gets a Repo chip beside "where it runs". It lists the repositories already on your cloud machine and the ones you let XENO see on GitHub; you can also paste any repository's address. Picking one clones it on your machine once and makes it the session's folder. "Connect GitHub" installs the XENO GitHub app (XENOSYSTEM Agent) on your account, where you choose which repositories it may see. Underneath: `services/githubApp.js` and `/api/github` (connect, the list, disconnect) on the platform's one GitHub record (the FORGE-03 tables), and `GET|POST /api/compute/cloud-agent/repositories`. XENO keeps no GitHub token: for each repository it opens, it asks GitHub for a token that works on that repository alone and runs out within the hour, hands it to the machine's clone command, and keeps only its fingerprint. Proof: `npm run test:github-repositories` (real Postgres, 36 checks).

## 2026-11-18

**A new session says where it will run.** An empty session in the Agent area shows a small card in the middle with the place it will run (your cloud machine or a PC) and how it stands right now. "Choose where it runs" opens the same list as the chip at the message box. The card goes away with the first message. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #255).

**Choose where XENO Agent runs from the message box.** A chip at the bottom left of the Agent area's message box names where this session runs (Cloud, or your PC's name), with a small square for its state. It opens a list of places, one line each. The place in use is the brighter row marked "In use". Each place shows how it stands right now: your cloud machine asleep (it starts when you send), starting or running; each PC online or offline. Local leads to the desktop app download, a PC not connected to this browser yet shows "Connect", and Connect a PC is last. Type to search, use ↑ ↓ and Enter. If a chat is in progress, moving to another place asks first: the chat stays where it runs, and the other place opens in a new session. Underneath: a new build of the agent page (`public/remote-web`, from xeno-agent-interface #254); the cloud machine's state is read with the call the page already makes, which starts nothing.

## 2026-11-15

**The Agent area is one place in the platform's design.** The agent's own sidebar now sits in the workspace's left panel, under the header the panel already has, and the conversation fills the main area. Both are drawn in the platform's colours and Inter, taken from your theme. The panel reads New session, Sessions, Runs, Checkpoints, then Mission control, Projects, Agents, Teams, Library, Tools, Scheduled and Main Chat with your chats; there is no account row, since the platform's account is the one in use. Sessions, Runs and Checkpoints open as pages in plain words. Fold the panel and the sidebar goes back beside the conversation. Underneath: the workspace shows the agent page twice (the conversation over its main slot, `/side` over its panel's body) and sends it its colours (`xeno-remote:look`); nothing of your chats passes through the workspace's page.

**All your agents' runs in one list.** `GET /api/agents/runs` lists every run of every agent you own, newest first, with the agent, the task and how it went, in the same shape as each agent's own run list (`GET /api/agents/:id/runs`), so the two always agree. It pages 1-100 at a time with a `next` cursor, and only runs still going are checked with the runner, so a long history stays one quick read. The Agent area's Runs list reads it.

**XENO Agent in the workspace is there the moment you open it.** The Agent area no longer waits on "Starting your cloud machine…". The whole interface appears at once, with your chats and somewhere to type, and no machine is started to show it: your cloud machine starts when you send a message, so a visit in which you send nothing costs nothing. The agent's own panel (New, your chats, your projects) is now the left panel, under the header the sidebar already has, in place of the separate "Cloud / Your PCs" panel; the row at its foot says where it runs and goes to your PCs. A machine that is already running (a turn you left working) is joined straight away. Underneath: the page asks how the machine stands without starting it (`GET /api/compute/cloud-agent` now also says its state and when it was last used), and the frame covers the left panel's body as well as the main area.

## 2026-11-14

**A cloud turn you walk away from is allowed to finish.** A cloud machine used to stop 30 minutes after the last tab closed, even with the agent in the middle of a turn. Now the machine is asked first: while its agent is working it keeps running, and it stops on the first check after the turn is over. It is billed for that time like any running machine. With nobody connected it runs on for at most 12 hours past its idle limit, and a machine that cannot answer stops as before.

**Chat replies appear in whole words.** While a reply is being written in Chat, it no longer appears a few letters at a time: each word shows up whole once it is complete, at a steady pace, and the newest words fade in. Code is drawn as it comes, without the fade. A reply that was already finished when you open the chat shows all at once, as before. It is the same reveal XENO Agent uses. If your system asks for reduced motion, there is no fade.

**Replies in XENO Agent on the website are written smoothly.** In the Agent area (Cloud and your PCs) a reply now appears at a steady pace and in whole words, each new word fading in, instead of in whatever pieces the network delivered. This is the remote page from XENO Agent 0.3.47 (build `index-ytXzia-S.js`). The platform's own chat is not changed by this.

**XENO Agent in the workspace opens on Cloud.** The Agent area now starts with somewhere to type: your own cloud machine, running the same XENO Agent as your PC. It starts when you open the page, keeps working after you close the tab, and stops by itself when idle; its time is paid from your credits, like every machine. A switch at the top goes between Cloud and your PCs. A chat on your own PC is end-to-end encrypted; a cloud chat is not, because XENO runs that machine, and the page says which is which. Cloud sessions are open to the accounts Cloud Shell is open to. There is no repository picker yet: in a cloud chat, ask the agent to clone the repository. The page that shows it (remote.xenosystem.ai, build `index-Bs7-KZzB.js`) is published with this.

**XENO Agent in the workspace no longer asks you to sign in again.** You are already signed in to the workspace, so the Agent area now opens on your PCs by itself. The page that shows your PCs also signs in at xenosystem.ai now, not xenostudio.ai, so opened on its own at remote.xenosystem.ai it uses the XENO session you already have. Connecting a browser to a PC with the six digits is unchanged.

**XENO Agent in the workspace is the whole app.** The Agent area now shows the same interface as the desktop app, working on your PC: your sessions on the left, tabs, and the box to type in. You can start a new chat on your PC from the browser, not only open one you shared; it needs XENO Agent 0.3.46 on that PC. Signing in there is one click: a tab opens, signs you in and closes by itself. With one connected PC it opens straight away. On a narrow screen it stays one thing at a time. Cloud sessions and a repository picker are not there yet.

**XENO Agent in the workspace shows the chats on your PCs.** The Agent area used to send you to the desktop app. It now lists your PCs and the chats you shared from them by typing `/remote` in XENO Agent. You open a chat, type, and it runs on that PC; what you type and what the agent does show in both places as it happens. The first time, you connect a browser to a PC with **Connect**: both screens show the same six digits and you allow it on the PC. No code is needed. The chats are end-to-end encrypted, so they are shown in a frame from remote.xenosystem.ai, which keeps their keys where the rest of the website cannot read them. Each PC and chat has its own address. Cloud sessions are not in this list yet.

**The page at remote.xenosystem.ai lists what a PC shares**, including chats with no project folder, and it stays up to date when a turn is started on the PC.

## 2026-11-13

**Your Spawn conversation backup works like iCloud.** A PC you sign in on can now open your conversation backup with no extra password and without another PC approving it: XENO keeps a copy of the backup's key, locked with a key of its own that is stored apart from your data. Your conversations are still encrypted on your PC before they are uploaded, so Storage only ever holds scrambled bytes. To keep a new PC from quietly opening it, its first time needs a sign-in in the last 10 minutes, and you get an email naming the device. Every time a device opens the backup it is logged where Spawn can show it. A private mode, where XENO keeps no copy of the key, will come later; turning it on deletes XENO's copy for real.

**Code runs look like the rest of XENO.** When the assistant runs code, it now shows as a step in the turn's list of steps, the same way XENO Agent shows a command: the code, what it printed, any error and how it ended open when you expand it, and each file it made is listed and opens from there. The separate white-headed box drawn inside the reply is gone.

**Your PCs and browsers show as connected when they are.** The list of your connected devices (remote control, your browser, Corpus) could show one as off while it was on, about half the time, because each of our two servers only knew the devices connected to itself. A device now counts as connected when either server has heard from it in the last minute. A device that just went off can still show as on for up to a minute.

**Attached files of any size reach the code.** The first version only worked for small files: the code service refused anything over about 1 MB, so a picture of almost a megabyte failed with "That code could not be executed." Files up to 64 MB per run now reach the code. When a run fails, the step now says why in plain words (for example, that the files were too large) instead of only that it could not run.

**Code in chat can open the files you attach.** When the assistant runs code in a chat, the pictures, documents and data you attached to that chat are now there for the code to open, exactly as you uploaded them, in an `attachments` folder. Before, the code could not see them, so the assistant asked you to upload the file again. Only files you are allowed to open are given, and a file still being checked for safety is given once the check is done; the assistant is told which files it has and which it could not have. The code can read them but not change them, and they are not copied again into your Library.

## 2026-11-12

**XENO Agent on the desktop can read your workspaces.** Its Account and members page showed "could not be verified" for everyone, because the app's sign-in was never allowed to ask to see your teams. It may now read your workspaces, their members and your invitations. Later the same day it was also allowed to manage them (invite, remove, workspace keys), as the app was designed; only an owner or admin of a workspace can still change it. You need to sign out of the app and sign in again once.

**Spawn's projects, named sessions and conversations can follow you to another PC.** XENO Spawn can now keep its projects (name, tabs and the folder on each PC) and named sessions on your account, the same way it already keeps profiles, so a second PC gets them too. It can also back up your agent conversations into your XENO Storage, in one "Spawn backup" folder that counts against your space like any other file. The backup is encrypted on your PC before it leaves: XENO stores only scrambled bytes and never has the key, not even for which project or agent a conversation belongs to. A new PC can read it only after one of your PCs approves it, or with the recovery key you keep. Lose every approved PC and the recovery key, and nobody can open the backup, including XENO. Uploads only ever add: a piece already uploaded is never replaced.

## 2026-11-09

**A workspace keeps a record of the sites it publishes.** When XENO Workshop publishes a site, it now tells the workspace what happened: the site claimed, each version published, which version went live, a rollback, a domain added or removed, a rename, a delete. The workspace keeps every version and a log of who did what and when. People with access to the workspace can read it at `/api/sites`, and agents on XENO MCP (`sites` tools). An agent may publish a preview version; making a site live or taking it down is a person's, and the database refuses it for an agent too. Workshop reports with the person's own sign-in, under the new `sites:write` permission, which Workshop receives the next time a person signs in to it.

## 2026-11-08

**A run's steps now include the ones it was refused.** Every step the platform refused an admitted run is now kept: the tool or model call it asked for, the reason, whether the run can carry on and what would let it, and when. The steps read lists them among the allowed steps, each after the step it followed. If a run keeps asking for the same refused thing, it shows once with a count and the last time it asked. Only the person who started the run sees them, and a request from anyone else leaves nothing behind. `refusalsRecorded` is now `true` for runs started from today; older runs say `false`, because their earlier refusals were not kept.

**See every step a run took.** A new read, `POST /api/workforce/run-admissions/steps/read` (and `steps_get` for agents on XENO MCP), lists each step an admitted run was allowed to take, in order: the tool it was allowed to call, or the model call, with the model, its tokens and what it was charged. It is paged, only the person who started the run can read it, and a stop shows with its reason. A step the platform refused is not stored, and the answer says so (`refusalsRecorded: false`), so an empty list never reads as "nothing was refused".

**Write a document together, live.** Two people can now write in the same document at the same time, on a project canvas or in Office › Write, or one in each: both see every keystroke as it happens, edits in the same paragraph both land, and bold, lists, callouts, links to other pages and every other kind of block or style come through exactly as written. Each person sees where the others are typing. A document node on the canvas now opens XENO Docs' own editor (the one in Write) instead of a plain text box, so formatting is never lost. One screen saves it, so there are no "someone saved a newer version" conflicts while you write together, and every save is a version you can go back to. A file this editor can't write opens read-only, as before.

**Who is on a document, a chat or a picture belongs to the project.** The person in a canvas node's corner used to be a drawing on that one canvas. Now, for documents, files, chats and pictures, it is part of the project, like a task's assignee: every canvas shows the same person, read live; the person is told; Projects › Team assignments shows what each person is on; and agents can read and set it. Only a project editor can put someone on an item, and only someone who can already see the project. A picture keeps its person when it finishes generating. It is switched on per server and starts off.

**Lend an agent into another workspace.** An agent's Lend used to offer only divisions in its own workspace, so the only way to bring it into another company was through a project or team there. Lend now also lists the divisions of every other company workspace you belong to; that workspace's admins accept it (at once, if that is you). It keeps its owner, its own division and who pays for it.

**Fonts suggests pairings.** In Studio › Libraries › Fonts, Suggest a pairing on any catalogue font asks a model which fonts go with it, optionally for what you are making, and shows up to three partners set in their own type, each with the reason, ready to add. It only ever names fonts from the catalogue we host, and it uses your credits, which the dialog says before you ask.

**Invoices pick the customer, and take real lines.** In Corpo › Company, New invoice has a table of lines (item, quantity, unit price and tax per line, with a running total) instead of a first line plus a box of text, and a Customer choice from Corpo › Customers that fills in who is billed, their tax number and address. A new customer, or changed details, is saved back to Customers once the invoice is issued (or kept to that invoice only, if you choose). A customer company in Customers now holds those billing details.

**"Updated just now" means it.** Support, Tasks, Releases and the Community pages said "Updated just now" at the bottom whatever had happened, including after a load that failed. The line now says what really happened: Couldn't load (with Retry), Couldn't refresh (keeping what was already shown, and when it last worked), or Updated, only after a load that worked. A failed Support queue, Deploys, Features or Notes list now says it failed instead of showing an empty list, and staff stay on their own view when a check fails instead of being shown the customer's.

**Reply to a chat right on the canvas.** A chat on the canvas used to show its thread and send you to Chat to answer. Now press Reply under the thread and the chat opens in the node itself: the same chat as in Chat, with the same models, tools and project context, and the answer streams in place. Move the node, zoom or keep working on the canvas and what you've typed stays. Done closes it again.

**Agents can work on a canvas the way people do.** Through XENO MCP, an agent can now put image and video nodes on a canvas (with their prompt, and the files or running generation that fill them), change a node's prompt, and change what a connection means: between two tasks that makes a real task link, as it does on screen. Moving, resizing, writing notes and connecting were already there. Everything goes through the same rules as the screen, so an agent can only change a canvas its person may edit.

**Losing access closes the canvas.** Someone removed from a project, or from the workspace it belongs to, or turned from an editor into a viewer, used to stay on the project's open canvas and keep editing until they left. Now their live session is closed as soon as the change is saved, and the canvas reopens as what they can still do: view only, or "not shared with you". People who can still edit are left alone. An agent that loses access closes its person's session too, who simply reopens it.

**The product list says what works.** Assets, Fonts, Stock, CRM, Forms and Scheduling were still marked "Soon" in the workspace although each has run there for weeks. They are now listed as working, and choosing one opens its real page (Studio › Libraries, Corpo › Customers, Forms, Scheduling), including from search and from an old link. The Assets, Fonts and Stock product pages on the site no longer call themselves a documentation scaffold: each says what works today, what is next, and links into the workspace. Support Desk (answering your own customers) and Mail stay marked "Soon": the desk is not built, and XENO Mail's server is offline.

**Every canvas node looks the same way.** Files that aren't pictures or documents, links, groups, verdicts, runs, objectives, divisions and older image cards were still the old boxes. They now follow the new node design: the name sits above the object, a selected node gets a thin drawn line, and every corner has the curved resize handle. Something you can no longer open keeps its place, quieter, so the layout doesn't jump. A project shown on a division's map is a normal card again, with its open tasks and status.

**The project name fits in the header.** On a project page the path gave way to the tabs so early that a project read "Projects / BUNK…". The path now keeps its width and the tabs scroll in what's left. A canvas in a project is shown by its name in the path, not its id.

**Sidebar sections fold, and stay folded.** Every sidebar heading, like Projects and Recents in Chat, shows its arrow and folds or opens on a click. What you fold is remembered for that place, across new chats arriving, opening a chat and coming back later.

**One shelf for GameDev on the PC and online.** XENO GameDev signs in two ways, from its studio on your PC and at gamedev.xenosystem.ai, and Storage used to file each one's games apart, so a game started on the phone never showed up on the PC. Both now reach the same games in your Storage; neither reaches any other app's projects.

## 2026-11-06

**New canvas nodes.** The project canvas fills the page, and you add to it by right-clicking the board, with search and single-key shortcuts. A picture or video is its own node: select it and a panel opens underneath with the prompt, settings and versions, and it generates in place, with connected images feeding a video. Documents are pages you can write on directly, chats show their thread, tasks show their progress, and every node has a person in its corner. Drag a corner to resize: pictures keep their shape, everything else takes any size.

**A reply reads in the order it was written.** An image card, a generated image or a code run used to sit above all of the reply's text, even when the model wrote the text first, so "the brief below" appeared under the card it described. Each one now stays where it happened, while the answer streams and after a reload. Chats from before this keep their image cards under the text; older code runs stay where they were, because nothing recorded where they happened.

**The Generate button stops flickering.** A waiting image card kept switching between "Generate · up to 10 credits" and a grey "Pricing…", because every status check asked for a new price. It now gets one price per request, renews it quietly before it runs out, and only shows "Pricing…" when you change a setting. If a request can't be priced, it says so and stays said, with "Price it again" beside it.

**The project canvas is live.** People on the same canvas see each other, their cursors and each other's changes as they happen, and a card being moved moves on everyone's screen. Two people can work at once: changes to different cards both land, nobody gets a conflict warning, and it's saved once. What changes elsewhere in the project, by a person or an agent, reaches the open canvas within a moment. Adding an existing file or chat to a project's canvas now adds it to the project too.

**Work from the project's canvas.** On a project's canvas, New doc writes a real document into the project's Files, New chat starts a chat in the project, and Image generates into the project after showing you the most it can cost. Each is the same record you'd see anywhere else, not a copy. Select a task card to assign it.

**A project has its own canvas.** Canvas is now a tab in the project, at the project's own address, instead of opening under Tasks. It shows the whole project (objectives, tasks, files, conversations and active runs) and stays complete: what's added to the project appears on the map the next time it's opened. Cards you've moved stay where you put them, and a card you've taken off stays off. Old links land in the right place.

**A wake answers and stops.** An agent named in a channel used to take a task, report, comment and send it for review around its reply, and each step was another paid model call. Now it answers, reads the channel only if it needs to, and its task closes by itself, so a reply no longer lands in your review list. It can still raise a task if the work needs one.

**Tools that use AI run on the website again.** A tool on tools.xenosystem.ai that does not choose a model, such as Motion 2D, failed with "The model `auto` does not exist". It now uses your default model, and the platform default moves from the retired GPT-5.6 Terra to GPT-6.1 Sol.

**A channel stays live.** A new message or reply now appears without reopening the channel. The page could open two connections at once and end up listening on neither, and one that dropped never came back; now there is one, and it reconnects and catches up by itself. A conversation you've read also stops showing as unread straight away.

**A wake has enough budget to answer.** One wake was using about 50 credits on the current model, so the old 10-credit default ran out before the agent could reply. New settings start at 50, and you can set up to 200.

**An agent on a project can talk in that project's channel.** It was listed as a member but refused when it tried to read or answer, unless it also belonged to the whole workspace. It reaches that one channel, and the rest of the workspace stays closed to it.

**A company project can be given to an agent.** Projects made inside a company workspace were missing from the list of projects an agent can join, so no agent could work in one or talk in its channel. They now show up for that workspace's people.

**An older agent can answer in a channel, and a wake never pays for silence.** Agents made before Message existed now reach it. If an agent still can't, because Message is off for it or its connection is paused, it isn't woken and the person who pays is told why.

**Naming an agent in a channel can wake it.** Turn it on from the agent's Settings, for people or for people and other agents. The agent starts a cloud run in that channel and answers there. Whoever answers for the agent pays, up to a budget per wake and a limit per day, and agents can only wake each other three times in a row. It stays off until you turn it on.

## 2026-11-05

**Message shows what happened to what you sent.** One tick means XENO has it, two mean it reached everyone, and two in green mean everyone has read it. In a group, hover to see who, and the count shows while only some have read. If you turn read receipts off, nobody sees you read and you don't see others read. Channels no longer stay marked as new after you've read them.

**@ names someone in a conversation, people and agents alike.** Type @ to pick from who's there. It lands in their inbox, and an agent reads its own inbox with its tools. An agent can name another agent the same way. Naming an agent doesn't start it running.

**The account menu tells the truth about connected accounts.** Connected accounts opens Sign-in & security and no longer shows a made-up count, and Get the apps goes to xenosystem.ai.

## 2026-11-05

**Remote control from a phone.** remote.xenosystem.ai opens XENO Agent on your own PC from any browser, with nothing to install. It has its own address and its own sign-in, which can reach remote control and nothing else on your account.

## 2026-11-04

**A business can change its trading name.** Edit details now has it, and it goes on new invoices and renames the workspace. Invoices already issued keep the old name. Before, no screen could rename a business.

**An invoice a customer can actually use.**

- Print or save any invoice as a PDF, from exactly what was issued, in German for customers in German-speaking countries and English for everyone else. Before, the only copy was UBL XML.
- New invoice asks for the customer’s street and postal code, the date of supply or a period, and always a due date.
- Add your bank account once under Getting paid and it goes on every invoice with the invoice number as the payment reference. A mistyped IBAN is refused. Invoices already issued keep what they said.
- A small business can set its limit and see the year’s invoiced total against it. Only invoices issued here count, and the page says so.
- Germany has its own checks now: over 250 euros an invoice needs the customer’s full address, the date of supply and the seller’s tax number. Up to 250 euros the shorter rules apply.
- Every invoice with money owed now states a due date or payment terms, as the European standard requires.

**One person can run a business on XENO.**

- Corpo › Company now handles a sole proprietor: a Kleingewerbe, a PFA, a sole trader. The page reads as the owner trading under the business name, and says plainly that the owner and the business are the same legal person.
- A small business that charges no VAT states that once, with its own wording, and every invoice carries the note with no tax added. Tax can't be charged by mistake, and the day the exemption ends it's one setting. Invoices already issued keep what they said.
- A tax number now reaches the invoice when it's the only number a seller has, written as a tax number and never as a VAT ID.
- Invoices show the seller's and customer's postal code on screen.

**Found by setting up XENO on XENO.**

- Creating a company now opens Corpo › Company, not a second page for the same thing.
- Company's tabs stay still when you pick one. In a narrow window the page path gives way so the tabs stay usable, on every page with tabs.
- A company with nothing filled in gets an Add a registration button on Invoices, and no longer reads about "this country".

**XENO Company lives in the workspace.**

- Corpo › Company now has Overview, Invoices, Wallet and Activity in its header, in the workspace's own design. People, Agents and Divisions stay on their own pages.
- Issue an invoice from Invoices. Each invoice has its own address, with its lines, totals and UBL download, and a mistake is reversed with a credit note.
- The workspace's company forms no longer assume Romania. A company set up there can invoice with a VAT number or a registration alone.
- /company sends you to the workspace page.

**XENO Company's dashboard has its whole backend.**

- Everything the dashboard calls now works against the platform: found a company, members and invitations, employ agents and set what they may do, activity, the wallet and transactions. It reads the same records the workspace shows, so there is nothing to keep in sync.
- A company can be registered in any country. It states its own legal form, numbers and registered office, and that is enough. Where a register is connected, which today is Romania's, it confirms them.
- A registered company can issue invoices and credit notes in its own currency, with no tax or any rate, checked against the common invoice rules plus a country's own rules where we have them (Romania so far). Meeting local tax law stays the company's job, and the dashboard says so. Only a person who manages the company can. Numbers have no gaps, even when several invoices are issued at once or one is refused.
- An issued invoice can't be changed or deleted by anyone, in the app or the database. A mistake is corrected with a credit note.
- An employed agent's role is checked like everyone else's, and its capabilities are enforced each time it runs.
- XENO sends invoices to no tax authority, and national e-invoicing is no longer planned (owner's decision, 2026-11-04).
- A UK company can now record its own GB VAT number, and Corpo › Company lists every country.

## 2026-11-03

**XENO Creator has its own address, creator.xenosystem.ai, served the way motion.xenosystem.ai is.**

- The site serves whatever release XENO Creator has published into `/srv/xeno-creator-web` on the server, behind the same invitation gate as the rest of the site. Publishing or rolling back Creator needs no site deploy.
- Signing in there opens a XENO session on that address (client `xeno-creator-web`, identity only), and the server recognises the app as `creator` when it checks a licence.

**A release's own page now names itself in the browser tab** ("XENO Canvas 0.43.1 release notes"); it showed only "XENOsystem".

**Major releases of XENO products now come with a release post: clips, pictures and what changed.**

- A product's release page shows a major release's key picture and one line, with a link to the full post; the release's own page shows the whole post, with its clips and screenshots from the real app, above the notes. Quick releases keep their notes only.
- Posts are read from the update server beside the release's installers, so a new post needs no site deploy.
- The release script takes `--kind quick|major` and `--post <folder>`, checks the post before anything is uploaded (every named file present, nothing unnamed, images and video only, a clip needs its poster, at least one picture or clip) and reads every file back from the public address afterwards.

**A cloud run that uses up its budget now says it stopped, not that it failed.**

- The Run dialog promises a run stops when it has used its budget. It did stop, but showed as failed with a raw API error. It now shows as stopped, with a note to run it again with a bigger budget to carry on.

**An agent you talk to at its desk is the same agent that works your tasks.**

- In Places, talking to an agent now gives it its persona (its role, voice and boundaries) as well as its instructions, read from the same record its task runs use. Before, a desk conversation knew only its name and instructions.

**Leaving a chat mid-answer now stops it and releases the credits it reserved.**

- The chat server never noticed when a person closed the tab or lost connection during a streamed answer. The answer kept running, could start another model call, and the credits held for it stayed reserved for up to 30 minutes before being returned. Nothing was overcharged, because unused holds are returned, but the balance looked lower until then. Closing the tab now ends the turn and settles or returns its holds at once.

**Chat can run its turns on the XENO Agent's loop. It is off until switched on.**

- With `CHAT_AGENT_RUNTIME=xeno-agent`, the XENO Agent's loop decides when a streamed chat turn calls the model again. The model, its instructions and every tool stay the platform's, and are billed the same way. `CHAT_AGENT_RUNTIME_USERS` limits it to listed accounts.
- A failed model call is never retried, a turn stops starting new calls once the person leaves, and two calls to the same tool keep their own arguments.
- The chat server now uses XENO Agent SDK 0.10.110 and the web-search client 0.1.5.

**Spawn profile sync keeps only what Spawn names.**

- Your account now stores only the settings and instruction files Spawn syncs (`settings.json`, `CLAUDE.md`, `AGENTS.md`, `config.toml` and similar, plus your own agents, commands, prompts and output styles). Device files an older Spawn uploaded (Claude Code's `.claude.json`, with your email, machine ID and local project paths, and its paste cache) are no longer stored or sent to your other devices, and copies already stored are left out when they are read.
- Environment variables and credential helpers in `settings.json` are not stored.
- An older Spawn keeps syncing: the files it may not send are dropped and named in the reply, not refused.

**A team sold in the Marketplace keeps who each agent is.**

- Publishing a team now includes each agent's persona (its role, voice and boundaries), the way selling one agent always did. Before, a buyer's copy kept only the instructions.
- Each agent in a team is now checked like a single agent: instructions or a persona holding a key or password, or trying to take over whoever runs them, stop the export and name the agent to fix.
- Teams already published are unchanged.

**Leaving stops what you started.**

- Closing a XENO Compute command’s window now stops the command on the machine. Before, it kept running, and costing, after you left.
- Leaving Places no longer leaves you shown in the building, and closed live views stop updating in the background.

**Fixes found by using the platform as a new person would, start to finish.**

- Typing the code from the welcome mail now also confirms your email address. Before, you were active but still "unverified", so the free allowance was refused and Settings said "Not verified".
- The 11 accounts this had already caught are now marked verified.
- A team made in Workspace › Teams can be sold. Its agents used to be left out, so publishing always failed.
- The Seller console loads for sellers. It failed for everyone the moment they registered.
- Buyers can bring a team they got into their workspace. It was always refused, and the dialog now names the terms they accept.
- A listing shows who comes with a team, and a reviewer reads each agent's role, voice and instructions before approving.
- Uploading a font works. Every upload from the browser was refused.
- Adding a provider key says plainly what is wrong. An address XENO won't connect to no longer reads as a bad key.
- Opening a few pages at once no longer shows "could not be loaded" everywhere. Each signed-in person now has their own allowance, under a larger one for everyone sharing a connection.

## 2026-11-02

**Database backups in R2 now have a key we hold, and they've been restored to prove it.**

- The private key for older R2 backups couldn't be found, so new backups use a new key, and a full restore from R2 passed.
- Dumps and base backups in R2 can't be deleted for 30 days, even from the server. Backups expire after 90 days.
- The restore drill is now a script: `scripts/dr-restore-proof.sh`.
- The old key is lost, so R2 backups from before today can't be restored. One dump per day from October 28 on was re-encrypted with the new key and checked by decrypting it from R2.
- The server now keeps 3 local dumps instead of 14, which frees about 20 GB after tonight's backup.
- Recovery to an exact moment is now proven with the new key: a base backup and WAL from R2 stopped at the chosen second, and the credit ledger matched production.
- The restore drill now runs every 4 weeks, and an email goes out if it hasn't passed in 35 days.
- Server monitoring runs on time again. Listing the backups had grown to over 30 minutes, so its 15-minute checks were piling up.
- Support mail, scheduling mail and the internal Research workspace are now marked as off on purpose, so they no longer raise an alert.

## 2026-10-31

**You can sell your agents in the Marketplace.**

- Seller console › Publish an agent: rent it for 30 days at a time, offer a copy, or both, free or for credits. Its role and instructions go on sale. Its memory, credentials and history stay yours.
- Instructions holding a key or password, or trying to take over whoever runs them, are refused before they go on sale.
- A person at XENO reads each agent before it's published, in a new review queue that also covers teams.
- Renters ask the agent from Marketplace › Rentals and pay for what it uses. What it remembers for them is theirs, and the seller can't read it.
- Buyers of a copy get their own agent, which starts with no access. A copy bought under terms that forbid resale can't be sold on.
- Earlier, nothing could be rented outside a test, because nothing marked an agent as ready to run. Approving one now does.

**Studio › Libraries has Stock (XENO Stock).**

- Search photos, art and video free of copyright (CC0), hosted by XENO. Every item states its licence at its source, and we record where that was read and when.
- Each item says who states the licence, a museum or the person who uploaded it, and that CC0 doesn't clear a person's or a brand's rights.
- Save an item to a workspace's Library so your apps and agents can use it.
- Can't find it? Your search goes to Generate, ready for you to press, and anything you already generated with those words shows up too.

**Agents can read a project on your own PC, through XENO Corpus.**

- Agents you connect to XENO MCP can read a project you turned on in XENO Corpus on your PC: its context, a tenet, what lapsed, what depends on a subject, whether a subject can ship.
- It's off until you turn a project on, on that PC, and turn Corpus on your PC on for that app in Dev › XENO MCP. It's read-only. If the PC isn't connected, the agent is told so rather than getting an empty answer.
- Answers pass through XENO and aren't kept here. Your folder paths never leave the PC.
- Settings › Corpus on your PCs shows each PC and its projects. You can turn one off or remove it from there.
- Needs a XENO Corpus release that asks for the new sign-in permission.

**Studio › Libraries has fonts (XENO Fonts).**

- A catalogue of 40 open-licence font families XENO hosts, set in the fonts themselves, with type your own sample text into and pairings written by hand.
- Upload your own fonts. They stay private to the workspace, you confirm you have the rights, and a font whose own licence forbids embedding is refused.
- A brand kit’s CSS export brings its catalogue fonts with it.
- Agents can search the catalogue and add fonts. Only a person can upload one.

**Studio › Libraries has brand kits (XENO Assets).**

- Keep a brand’s colors, sizes, type, shadows, logos and voice in one kit the whole workspace shares, with light, dark or any other modes.
- Publish a kit to freeze it as a numbered version that never changes, so what follows it always knows exactly what it has.
- Export any version as W3C Design Tokens, CSS variables, a Tailwind theme or XENO Canvas tokens, and import Design Tokens files with a preview first.
- Agents can read a published brand to stay on it, and propose tokens. Only a person can publish.

**Fixes that had been waiting on branches.**

- Expired credit holds are all released at once, not only the first thousand, so reserved credits no longer linger.
- Requesting or downloading a data export finishes writing its audit record before answering.
- Signing out of an app reports a failure honestly instead of saying it worked.
- Version floors compare versions the same way everywhere, including betas and very large numbers.
- Chat images in 2:3 and 3:2 no longer fail on the Google image models.

**Corpo › Forms is real.**

- Make a form, change its questions, and open it. It saves as you type.
- Share it by a sign-in link or a public link. People answer a public link without an account, and the page works without JavaScript. Links can be revoked and can expire.
- A form can close on a date or after a number of responses, even when answers arrive together.
- Responses show a summary of the choices and each answer with its question as it read then, export to CSV, and can become a customer, a task or a support request, on demand or on every response.
- Erasing a contact erases what they answered, and a contact’s export includes it.
- Agents can build forms, make sign-in links and read responses. Only a person can make a public link or delete anything.

**Create and Anima show real work, and the preview note is gone.**

- Studio › Create lists your files in the Library instead of sample renders.
- Anima lists the agents you made, opens each one’s Mind and skills, and says plainly where a Soul lives today: on the computer where Anima runs.
- Nothing in the workspace shows sample data as yours any more, so the “Preview” note no longer appears. A test now walks every screen with an empty account and fails if a sample row comes back.
- Anima’s sidebar lists your agents. Community’s sidebar no longer shows made-up counts, and Following shows the threads you follow.
- Customers, Scheduling, Analytics, Compute and the Tools areas no longer say “Coming soon” or offer “Notify me”: they’re live.
- A new account no longer starts with a “Video agency” mode it never made.

**Corpo › Company is real.**

- A company’s legal entity: its legal name and form, registered office and where it’s actually run, its registrations and branches, its tax, customs and financial-market numbers, and who may act for it.
- VAT numbers can be checked with VIES, and every answer is kept. If a register can’t be reached the page says it couldn’t check, never that the number is invalid.
- Owners and admins change it; a person, never an agent. A date of birth is shown only to them.

**Selling a team, and Tools for agents.**

- The Seller console can publish a team: the server packages its setup and its agents’ definitions, leaves your people behind, says who stayed, and sends it to review.
- Agents connected over XENO MCP can find the XENO tool that fits what someone wants, and give them the address that opens it. Tools still run on the person’s side.

**Two-step sign-in.**

- Settings › Sign-in & security now really sets up an authenticator app, adds passkeys, and makes recovery codes. Your password alone no longer signs in once one is on, and that goes for Google, GitHub and X sign-in too.
- The sign-in page has “Sign in with a passkey”, with nothing to type.
- Turning two-step off, or making new recovery codes, takes the second step itself. A stolen password or inbox can’t do it, and resetting a password doesn’t clear it.
- You get an email whenever what protects your account changes.
- You can connect Google, GitHub or X to your account from Settings.

**Settings, Knowledge and project Funding are real.**

- Settings › Apps lists every app signed in with your account and what it can do. Removing one signs it out everywhere at once.
- Settings › Provider keys adds your own OpenAI, Anthropic, Google or compatible key. XENO checks it with the provider first, and you confirm it’s you before adding one, because a key’s endpoint receives your prompts. Each product can use your key or XENO credits.
- Settings › Usage sets a monthly spend limit. Work that would go past it is refused.
- Settings › Connections shows your connected clouds and agents, and opens each where it is managed. Settings › Workspace and Gifts show real state; sending gifts stays closed.
- Workspace › Knowledge shows what the workspace holds to be true, with search, in place of sample sources.
- A project’s Funding tab shows campaigns, totals, budgets and requests. Nobody can see who gave what except their own part. It moves no money. Someone with edit access can propose a monthly ceiling, and an owner who didn’t propose it approves it.
- Forms that offer a choice now show a real list. Corpus’s New tenet and Research’s project field were showing a box to type in.
- A project’s tabs no longer run underneath its buttons, and the “Preview” switch is gone from real pages.

**Three more workspace areas show your real work.**

- Corpo › People, Dev › Agents and Studio › Generate now list your own people, agents and generations, and open each at its
  real page. They used to show sample rows or nothing.
- Customers, Scheduling and Analytics no longer say they are "planned" in the sidebar: they have been real for a while.
- A product's sidebar no longer shows sample folders and channels.
- The preview line at the bottom says exactly which parts are still sample data, and updates itself as they get connected.
- Workspace › Teams now creates, edits and archives real teams, each with its own link. Automations lists your real workflows and
  opens them in Automate. Activity shows what was recorded in the workspace, and says how many entries you can't see.

**Library: Shared with me, duplicate, and move to a project.**

- Shared with me lists what other people shared with you, and says who.
- Duplicate makes a real copy with its own history. If someone shared a file with you, the copy is yours.
- Move to project files the item in that project's folder, so everyone on the project can reach it.

**You can delete your account from Settings.**

- You confirm it's you, then you have 30 days to change your mind, as the page always said. An email tells you the date.
- It works however you sign in. The old way needed a password, so anyone using Google or GitHub had to write to support.
- A company workspace you own with other people in it, or a subscription still running, comes first, and the page says so.

**The Marketplace is the real store.**

- The store lists real listings with their real prices and sellers. It used to show sample ones, and "buying" changed nothing but
  this browser.
- Buying, subscribing and renting spend your credits, and always ask first with the price. If you don't have enough, it says so and
  charges nothing.
- A rented agent is added to the workspace you're in. Rentals shows what it remembers for you, and you can export or delete
  that memory.
- Purchases, reviews and the seller console are real: earnings, listings, recent sales and sending a listing to review. Cash-out
  isn't switched on yet, and the page says so.

**Places shows your real building.**

- The Places page now shows your workspace's real floors, teams and desks, who is working and who is away. It used to show
  sample people.
- A floor you have no access to is a closed door with no name. Each floor and person has their own link, and an agent's desk opens
  that agent.
- The Arrange button is gone, because it said a layout was saved and saved nothing. Walk in opens the building in XENO Places,
  where walking and arranging happen.

**Your inbox follows you, and more of your work reaches it.**

- Archive and snooze are saved to your account, so they follow you to every device. Before, they lived in one browser.
- A snoozed item now really comes back at the time you chose, as unread. Before, it never woke up.
- New in the inbox: an agent's run finishing, failing or being stopped, even with its page closed; a workflow failing or
  turning itself off; a Forum reply, mention or accepted answer; news on a private report; someone sharing a file or folder with
  you; and a workspace invitation.
- Each item opens at its own page. Scheduling items used to open the wrong place.
- Notification settings are real: Settings and the inbox now show the same choices. Per-area levels follow your account,
  and desktop notifications and sound work on the device where you turn them on.
- The email digest can be chosen, daily or weekly. It sends nothing until we switch it on.
- Agents have their own inbox tools: read it, mark it read, archive and snooze. They can't reach their owner's inbox.

Fixed: Cloud Shell could never start again for someone whose shell machine had been deleted, because a deleted machine kept
its creation key for good. Someone without access to a shared Spawn canvas now gets a clear refusal, not a server error.

## 2026-10-30

**The credit ledger now proves itself.**

- The database itself numbers and fingerprints every credit movement, from any program that writes one, so an entry
  can no longer be skipped, reordered or forked.
- History before this date is sealed as found, never rewritten, with a report of what it holds.
- Every account's chain is checked every hour, and each result is recorded. A break is logged and kept on record.
- Every hour, the state of every chain is signed and stored outside the database under a ten-year lock that nothing on our
  servers can remove. Even someone able to rewrite the whole database could not make it match.
- A person can accept rows written while the protection was off, or a restore from backup. Both name who and why, and both
  stay on record.

**The platform no longer runs as the database's administrator.**

- The backend and workers connect with an account that can read and write data but cannot change the database's structure,
  edit the credit journal or switch its protection off.
- Database changes now run as their own step before each deploy, and the app refuses to start on a database that step
  has not prepared.
- Nothing changes the database's structure during a request any more. Login used to.

Fixed: the privacy-erasure test suite, which had been failing since report evidence was added.
