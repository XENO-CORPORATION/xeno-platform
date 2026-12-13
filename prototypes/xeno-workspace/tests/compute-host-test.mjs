// compute-host-test — XENO Compute on its own host, compute.xenosystem.ai (owner, 2026-12-04: "bring the interface live
// at compute.xenosystem.ai and use the same design we did for depot, motion, creator, shell, storage").
// Verifies from the production build (dist/) against /workspace/dev/spaces/compute:
//   1. exact workspace shell geometry at 1920x1080 & 768x1024 (rail, slot, flare, panel, rounded main plate),
//      animated collapse/expand flare (Ctrl+\), and 390x844 mobile drawer with 0 horizontal overflow;
//   2. rail carries Compute's places and nothing of the workspace's; sidebar carries "Compute" (no back button),
//      every view has its own icon, and clean host routes (/, /pool, /rent, /earnings, /usage, /budgets, /machines/<id>);
//   3. full Compute UI flows: compact single-line KPIs, GPU presence guard ("Install NVIDIA driver to list"),
//      + Add GPU Node slide-over wizard with real R2 installers, Proxmox VFIO VM warning, and live online detection;
//   4. 0 page/console errors.
//   npx vite build && node prototypes/xeno-workspace/tests/compute-host-test.mjs   (SHOT=1 saves captures)
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const dist = path.join(repo, 'dist');
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer');
const { WebSocketServer } = require('ws');

if (!fs.existsSync(path.join(dist, 'workspace', 'compute.html'))) throw new Error('build first: npx vite build');
let failed = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { failed++; console.log('FAIL', m); } };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const USER = { id: '7a5e3c1e-0000-4000-8000-000000000007', username: 'emilian', email: 'emilian@xenosystem.ai', display_name: 'Emilian', avatar_url: null, email_verified: true, role: 'admin', kind: 'human' };
const WS_ID = '11111111-2222-4333-8444-555555555555';

const SIZES = [
  { size: 'small', vcpus: 4, memoryGb: 8, diskGb: 40, billingMode: 'metered', gpuModel: null, gpuVramGb: null, driver: 'cloud', priced: true, creditsPerHour: 4.5 },
  { size: 'gpu-l4', vcpus: 8, memoryGb: 32, diskGb: 150, billingMode: 'metered', gpuModel: 'NVIDIA L4', gpuVramGb: 24, driver: 'gpu-pool', priced: true, creditsPerHour: 42 },
  { size: 'win-cpu', vcpus: 8, memoryGb: 32, diskGb: 150, billingMode: 'metered', gpuModel: null, gpuVramGb: null, driver: 'gpu-pool', priced: true, creditsPerHour: 18 },
  { size: 'byo', vcpus: null, memoryGb: null, diskGb: null, billingMode: 'byo_free', gpuModel: 'BYO GPU', gpuVramGb: null, driver: 'byo', priced: true, creditsPerHour: 0 },
];
const BP_TEMPLATES = [
  {
    id: 'ue5-studio-win',
    name: 'Unreal Engine 5.8 Studio',
    os: 'windows',
    size: 'gpu-l4',
    summary: 'Windows Server 2022 + Unreal Engine 5.8 + Visual Studio 2022 + Git LFS on NVIDIA L4.',
    yaml: 'name: Unreal Engine 5.8 Studio\nruns-on: windows\ngpu: gpu-l4\nmin-free-gib: 50\ninitialize:\n  - name: Sync Engine & Tools\n    run: |\n      git --version\n      Write-Host "UE 5.8 ready"\nverify:\n  - name: Verify Disk & Toolchain\n    run: git --version\n',
  },
  {
    id: 'blank-win-gpu',
    name: 'Blank Windows GPU',
    os: 'windows',
    size: 'gpu-l4',
    summary: 'Clean Windows Server 2022 GPU starter.',
    yaml: 'name: Blank Windows GPU\nruns-on: windows\ngpu: gpu-l4\nmin-free-gib: 50\n',
  },
  {
    id: 'linux-gpu-cuda',
    name: 'Linux GPU (CUDA + Python)',
    os: 'linux',
    size: 'gpu-l4',
    summary: 'Ubuntu Linux + NVIDIA L4 CUDA runtime.',
    yaml: 'name: Linux GPU (CUDA + Python)\nruns-on: linux\ngpu: gpu-l4\nmin-free-gib: 50\n',
  },
];
const BLUEPRINTS = [
  {
    id: 'bp_ue58_studio_01',
    workspaceId: WS_ID,
    name: 'Unreal Engine 5.8 Studio',
    slug: 'unreal-engine-5-8-studio',
    yaml: BP_TEMPLATES[0].yaml,
    os: 'windows',
    size: 'gpu-l4',
    minFreeGiB: 50,
    knowledge: [{ name: 'UE5 Build Paths', contents: 'Engine lives at C:\\UE_5.8' }],
    latestSnapshotId: 'snap_ue58_ready01',
    latestAmiId: 'ami-0f9e8d7c6b5a43210',
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-13T13:15:00Z',
  },
];
const SNAPSHOTS = [
  {
    snapshotId: 'snap_ue58_ready01',
    blueprintId: 'bp_ue58_studio_01',
    workspaceId: WS_ID,
    blueprintName: 'Unreal Engine 5.8 Studio',
    blueprintSlug: 'unreal-engine-5-8-studio',
    os: 'windows',
    size: 'gpu-l4',
    state: 'ready',
    stage: 'ready',
    amiId: 'ami-0f9e8d7c6b5a43210',
    amiName: 'xeno-snap-unreal-engine-5-8-studio',
    manifest: { freeGiB: 68.4, steps: 2 },
    freeGiB: 68.4,
    error: null,
    secretKeys: ['GH_PAT', 'R2_BUCKET_TOKEN'],
    estimatedBuildUsd: 0.42,
    startedAt: '2026-12-13T12:40:00Z',
    finishedAt: '2026-12-13T13:12:00Z',
    updatedAt: '2026-12-13T13:12:00Z',
  },
];
const SECRETS = [
  { id: 'sec_1', workspaceId: WS_ID, name: 'GH_PAT', description: 'GitHub PAT for private repo clone during AMI build', createdAt: '2026-12-12T09:00:00Z', updatedAt: '2026-12-13T11:30:00Z' },
  { id: 'sec_2', workspaceId: WS_ID, name: 'R2_BUCKET_TOKEN', description: 'Artifact pack download credential', createdAt: '2026-12-12T09:05:00Z', updatedAt: '2026-12-13T11:31:00Z' },
];
const GIT_AUTHOR = { name: 'Emilian Cristea', email: 'emilian@bnkrsys.com', custom: true, fallbackName: 'Emilian', fallbackEmail: 'emilian@xenosystem.ai' };
const MACHINES = [
  { id: 'mch_01alpha', workspaceId: WS_ID, name: 'UE5 Build Box', size: 'gpu-l4', purpose: 'Cook & package Volume R2', os: 'linux', nodeId: null, isRental: false, state: 'running', failure: null, unfundedSince: null, idleStopMinutes: 60, homeBytes: 14_800_000_000, agent: { id: 'agt_1', name: 'Builder Agent' }, costSoFarCredits: 128.4, createdAt: '2026-12-04T12:00:00Z', updatedAt: '2026-12-04T18:00:00Z', events: [{ kind: 'created', at: '2026-12-04T12:00:00Z', detail: { size: 'gpu-l4' } }, { kind: 'started', at: '2026-12-04T12:01:00Z', detail: { payer: 'workspace', creditsPerHour: 42 } }] },
  { id: 'mch_02byo', workspaceId: WS_ID, name: 'Workstation RTX 5090', size: 'byo', purpose: 'Private Blender & UE5 rendering', os: 'windows', nodeId: 'node_win5090', isRental: false, state: 'stopped', failure: null, unfundedSince: null, idleStopMinutes: null, homeBytes: 4_200_000_000, agent: null, costSoFarCredits: 0, createdAt: '2026-12-03T10:00:00Z', updatedAt: '2026-12-04T14:00:00Z', events: [] },
];
const NODES = [
  {
    nodeId: 'node_kvm4090', workspaceId: WS_ID, label: 'EU-Central KVM RTX 4090', state: 'online', lastSeenAt: new Date(Date.now() - 12000).toISOString(),
    capabilities: { os: 'linux', gpus: [{ name: 'NVIDIA GeForce RTX 4090', vramGb: 24 }], nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['nvfbc', 'kms'], isolation: { method: 'kvm-vfio', kvm: true, iommu: true, vfio: true, isolationClass: 'strong', rentalPoolEligible: true } },
  },
  {
    nodeId: 'node_kvmnodriver', workspaceId: WS_ID, label: 'Proxmox VFIO VM (No Driver Yet)', state: 'online', lastSeenAt: new Date(Date.now() - 25000).toISOString(),
    capabilities: { os: 'linux', gpus: [], nvencCodecs: [], captureModes: [], isolation: { method: 'kvm-vfio', kvm: true, iommu: true, vfio: true, isolationClass: 'strong', rentalPoolEligible: false } },
  },
  {
    nodeId: 'node_win5090', workspaceId: WS_ID, label: 'Office Windows RTX 5090', state: 'online', lastSeenAt: new Date(Date.now() - 8000).toISOString(),
    capabilities: { os: 'windows', gpus: [{ name: 'NVIDIA GeForce RTX 5090', vramGb: 32 }], nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['dxgi'], isolation: { method: 'none', kvm: false, iommu: false, vfio: false, isolationClass: 'none', rentalPoolEligible: false } },
  },
];
const MY_LISTINGS = [
  { listingId: 'lst_1', nodeId: 'node_kvm4090', workspaceId: WS_ID, label: 'EU-Central KVM RTX 4090', state: 'online', online: true, activeRental: true, busy: true, poolMode: 'listed', rateCreditsPerHour: 85, maxSessionHours: 24, region: 'eu-central', platformFeeBps: 1500, totalRentalHours: 42.5, totalEarnedCredits: 3070.63, hardware: { os: 'linux', gpus: [{ name: 'NVIDIA GeForce RTX 4090', vramGb: 24 }], totalVramGb: 24, nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['nvfbc'], isolation: { kvm: true, iommu: true, vfio: true, isolationClass: 'strong', rentalPoolEligible: true } } },
  { listingId: null, nodeId: 'node_kvmnodriver', workspaceId: WS_ID, label: 'Proxmox VFIO VM (No Driver Yet)', state: 'online', online: true, activeRental: false, busy: false, poolMode: 'private', rateCreditsPerHour: null, maxSessionHours: 12, region: 'eu-central', platformFeeBps: 1500, totalRentalHours: 0, totalEarnedCredits: 0, hardware: { os: 'linux', gpus: [], totalVramGb: 0, nvencCodecs: [], captureModes: [], isolation: { kvm: true, iommu: true, vfio: true, isolationClass: 'strong', rentalPoolEligible: false } } },
  { listingId: null, nodeId: 'node_win5090', workspaceId: WS_ID, label: 'Office Windows RTX 5090', state: 'online', online: true, activeRental: false, busy: false, poolMode: 'private', rateCreditsPerHour: null, maxSessionHours: 12, region: null, platformFeeBps: 1500, totalRentalHours: 0, totalEarnedCredits: 0, hardware: { os: 'windows', gpus: [{ name: 'NVIDIA GeForce RTX 5090', vramGb: 32 }], totalVramGb: 32, nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['dxgi'], isolation: { kvm: false, iommu: false, vfio: false, isolationClass: 'none', rentalPoolEligible: false } } },
];
const PUBLIC_LISTINGS = [
  { listingId: 'lst_pub1', label: 'Frankfurt Bare-Metal 4090', gpus: [{ name: 'NVIDIA GeForce RTX 4090', vramGb: 24 }], totalVramGb: 24, nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['nvfbc'], region: 'eu-central', rateCreditsPerHour: 78, maxSessionHours: 24, platformFeeBps: 1500, isolationVerified: true, isolationClass: 'strong', totalRentalHours: 118, online: true, busy: false, available: true },
  { listingId: 'lst_pub2', label: 'Amsterdam L40S Pod', gpus: [{ name: 'NVIDIA L40S', vramGb: 48 }], totalVramGb: 48, nvencCodecs: ['h264', 'hevc', 'av1'], captureModes: ['nvfbc'], region: 'eu-west', rateCreditsPerHour: 135, maxSessionHours: 48, platformFeeBps: 1500, isolationVerified: true, isolationClass: 'strong', totalRentalHours: 240, online: true, busy: false, available: true },
];
const EARNINGS = [
  { id: 'ern_1', listingId: 'lst_1', nodeId: 'node_kvm4090', nodeLabel: 'EU-Central KVM RTX 4090', machineId: 'mch_r1', billedSeconds: 3600, billedMinutes: 60, grossCredits: 85, platformFeeCredits: 12.75, hostNetCredits: 72.25, payoutMode: 'credits', creditGrantId: 'grt_a1b2c3d4e5f6', settledAt: '2026-12-04T17:00:00Z' },
];

const file = (res, f) => { try { const b = fs.readFileSync(f); res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } };
const mutatingComputeCalls = [];
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const host = String(req.headers.host || '');
  const computeHost = host.startsWith('compute.');
  const json = (b, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };

  if (u.pathname.startsWith('/api/compute/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    mutatingComputeCalls.push(`${req.method} ${u.pathname}`);
  }

  if (u.pathname.startsWith('/api/')) {
    if (String(req.headers.accept || '').includes('text/event-stream') || u.pathname.endsWith('/events') || u.pathname.endsWith('/stream')) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write(':\n\n');
      return;
    }
    if (u.pathname === '/api/auth/me' || u.pathname === '/api/auth/validate') return json({ success: true, valid: true, user: USER });
    if (u.pathname === '/api/user-data/settings') {
      if (req.method === 'PATCH') {
        let raw = '';
        req.on('data', (c) => { raw += c; });
        req.on('end', () => {
          try {
            const body = JSON.parse(raw || '{}');
            const updates = Array.isArray(body.updates) ? body.updates : [];
            const theme = updates.find((x) => x.path === 'appearance.theme')?.value || 'dark';
            const themeBrightness = updates.find((x) => x.path === 'appearance.themeBrightness')?.value ?? 0;
            json({ success: true, settings: { appearance: { theme, themeBrightness } } });
          } catch { json({ success: true, settings: { appearance: { theme: 'dark', themeBrightness: 0 } } }); }
        });
        return;
      }
      return json({ success: true, settings: { appearance: { theme: 'light', themeBrightness: 100 } } });
    }
    if (u.pathname === '/api/auth/activation-status') return json({ success: true, activated: true });
    if (u.pathname === '/api/auth/onboarding') return json({ success: true, done: true, welcomeAcknowledged: true });
    if (u.pathname === '/api/workspaces') return json({ success: true, workspaces: [{ id: WS_ID, name: 'XENO Core', workspace_type: 'team', role: 'owner' }] });
    if (u.pathname === '/api/compute/sizes') return json({ success: true, sizes: SIZES });
    if (u.pathname === '/api/compute/machines' && req.method === 'GET') return json({ success: true, machines: MACHINES });
    if (u.pathname === '/api/compute/machines/mch_01alpha/ports/display/ticket' && req.method === 'POST') {
      const ticket = 'test_ticket_43_chars_long_1234567890abcdef1';
      return json({
        success: true,
        ticket,
        path: '/api/compute/machines/mch_01alpha/ports/display/',
        protocols: ['xeno-port.v1', `xeno-ticket.${ticket}`],
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        connect: {
          ticket,
          path: '/api/compute/machines/mch_01alpha/ports/display/',
          protocols: ['xeno-port.v1', `xeno-ticket.${ticket}`],
          expiresAt: new Date(Date.now() + 60000).toISOString(),
        },
      });
    }
    if (u.pathname.startsWith('/api/compute/machines/') && req.method === 'GET') {
      const id = u.pathname.split('/')[4];
      const found = MACHINES.find((x) => x.id === id);
      return found ? json({ success: true, machine: found }) : json({ success: false, error: 'Machine not found' }, 404);
    }
    if (u.pathname === '/api/compute/nodes') return json({ success: true, nodes: NODES });
    if (u.pathname === '/api/compute/usage/split') return json({ success: true, split: { from: '2026-11-27T00:00:00Z', aiCredits: 88880.12, machineCredits: 420.5 } });
    if (u.pathname === '/api/compute/usage') return json({ success: true, usage: { machineCredits: 420.5, byMachine: [{ id: 'mch_01alpha', name: 'UE5 Build Box', size: 'gpu-l4', hours: 10, credits: 420.5 }], byAgent: [{ agent: { id: 'agt_1', name: 'Builder Agent' }, credits: 420.5 }] } });
    if (u.pathname === '/api/compute/caps') return json({ success: true, caps: [{ scope: 'workspace', scopeId: WS_ID, maxMachines: 8, maxSize: 'gpu-l40s', monthlyCredits: 5000 }] });
    if (u.pathname === '/api/compute/pool/listings') return json({ success: true, listings: PUBLIC_LISTINGS });
    if (u.pathname === '/api/compute/pool/my-listings') return json({ success: true, listings: MY_LISTINGS, summary: { totalNodes: 3, listedCount: 1, activeRentals: 1, totalRentalHours: 42.5, totalEarnedCredits: 3070.63, platformFeeBps: 1500, payoutMode: 'credits', stripeConnectAvailable: false } });
    if (u.pathname === '/api/compute/pool/earnings') return json({ success: true, earnings: EARNINGS, summary: { settlementCount: 1, totalBilledHours: 1, totalEarnedCredits: 3070.63, platformFeeBps: 1500, payoutMode: 'credits', stripeConnectAvailable: false } });
    if (u.pathname === '/api/compute/blueprints' && req.method === 'GET') return json({ success: true, blueprints: BLUEPRINTS, templates: BP_TEMPLATES });
    if (u.pathname === '/api/compute/snapshots' && req.method === 'GET') return json({ success: true, snapshots: SNAPSHOTS });
    if (u.pathname === '/api/compute/snapshots/snap_ue58_ready01' && req.method === 'GET') return json({ success: true, snapshot: SNAPSHOTS[0] });
    if (u.pathname === '/api/compute/snapshots/snap_ue58_ready01/log' && req.method === 'GET') {
      return json({
        success: true,
        snapshotLog: {
          snapshotId: 'snap_ue58_ready01',
          available: true,
          log: '[12:41:02] Launching builder g6.2xlarge on base AMI ami-03a9d07553090bc8b\n[12:44:15] Injected 2 workspace secrets (values scrubbed)\n[12:58:40] Step "Sync Engine & Tools" exited 0\n[13:01:12] Verify "Verify Disk & Toolchain" exited 0 (68.4 GiB free >= 50 GiB)\n[13:12:00] Captured AMI ami-0f9e8d7c6b5a43210 — READY\n',
          bytes: 312,
          updatedAt: '2026-12-13T13:12:00Z',
          manifest: { freeGiB: 68.4 },
        },
      });
    }
    if (u.pathname === '/api/compute/secrets' && req.method === 'GET') return json({ success: true, secrets: SECRETS });
    if (u.pathname === '/api/compute/git-author' && req.method === 'GET') return json({ success: true, gitAuthor: GIT_AUTHOR });
    return json({ success: true });
  }
  if (u.pathname === '/env-config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end('window.__ENV__={};'); }
  if (computeHost && /^\/[^.]*$/.test(u.pathname)) return file(res, path.join(dist, 'workspace', 'compute.html'));
  if (!computeHost && /^\/workspace(\/[^.]*)?$/.test(u.pathname)) return file(res, path.join(dist, 'workspace', 'index.html'));
  return file(res, path.join(dist, decodeURIComponent(u.pathname)));
});

const displayWsEvents = [];
const displayWss = new WebSocketServer({
  server,
  path: '/api/compute/machines/mch_01alpha/ports/display/',
  handleProtocols: (protocols) => (protocols.has('xeno-port.v1') ? 'xeno-port.v1' : false),
});
displayWss.on('connection', (ws, req) => {
  const offered = String(req.headers['sec-websocket-protocol'] || '');
  displayWsEvents.push({ type: 'open', offered });
  ws.send(JSON.stringify({
    type: 'hello',
    width: 1920,
    height: 1080,
    zeroCopy: true,
    captureMode: 'dxgi-nvenc',
    displayState: 'streaming',
    monitors: [{ index: 0, name: 'NVIDIA Virtual Display', width: 1920, height: 1080, primary: true }],
    controlLease: { holder: 'agent', holder_user_id: null, lease_epoch: 1 },
  }));
  ws.send(JSON.stringify({
    type: 'stats',
    stats: { encodedFps: 60, targetFps: 60, encodeMs: 1.8, bitrateKbps: 10400, droppedFrames: 0 },
  }));
  ws.send(JSON.stringify({
    type: 'agent_overlay',
    overlay: {
      cursor: { x: 0.44, y: 0.42, visible: true },
      boundingBox: { x: 0.34, y: 0.30, w: 0.24, h: 0.18 },
      action: { label: 'Click Build Volume', kind: 'click' },
    },
  }));
  let epoch = 1;
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      displayWsEvents.push(msg);
      if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong', clientTs: msg.clientTs }));
      if (msg.type === 'claim_lease') {
        epoch += 1;
        ws.send(JSON.stringify({ type: 'lease_updated', controlLease: { holder: 'human', holder_user_id: msg.userId || USER.id, lease_epoch: epoch } }));
      }
      if (msg.type === 'release_lease') {
        epoch += 1;
        ws.send(JSON.stringify({ type: 'lease_updated', controlLease: { holder: 'agent', holder_user_id: null, lease_epoch: epoch } }));
      }
    } catch {}
  });
  ws.on('close', () => displayWsEvents.push({ type: 'close' }));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const HOST = `http://compute.localhost:${port}`;
const br = await puppeteer.launch({ headless: true, protocolTimeout: 120000 });

const geometry = () => {
  const q = (s) => document.querySelector(s);
  const rect = (e) => { if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  const slot = q('.slot'), main = q('.main'), panel = q('.slot .panel'), sm = getComputedStyle(main), sb = getComputedStyle(slot, '::before'), sa = getComputedStyle(slot, '::after');
  const mr = main.getBoundingClientRect(), pr = panel.getBoundingClientRect();
  return {
    panelState: document.documentElement.dataset.panel || null,
    rail: rect(q('.rail')),
    slot: rect(slot),
    fr: getComputedStyle(slot).getPropertyValue('--fr').trim(),
    flareTop: [sb.width, sb.height, sb.top],
    flareBottom: [sa.width, sa.height, sa.bottom],
    panel: rect(panel),
    panelRadius: getComputedStyle(panel).borderTopLeftRadius,
    main: [Math.round(mr.left), Math.round(mr.top), Math.round(innerWidth - mr.right), Math.round(innerHeight - mr.bottom)],
    radius: sm.borderTopLeftRadius,
    radiusBL: sm.borderBottomLeftRadius,
    stroke: sm.borderTopWidth,
    clip: sm.clipPath,
    panelToMain: Math.round(mr.left - pr.right),
  };
};

const errors = [];
const open = async (url, w, h, opts = {}) => {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h });
  if (!opts.firstRun) {
    await p.evaluateOnNewDocument(() => {
      try { localStorage.setItem('xw.productIntroSeen', JSON.stringify({ compute: 1 })); } catch {}
    });
  } else {
    await p.evaluateOnNewDocument(() => {
      try { localStorage.removeItem('xw.productIntroSeen'); localStorage.removeItem('xw.productPins'); } catch {}
    });
  }
  p.on('pageerror', (e) => errors.push(`pageerror ${url}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error ${url}: ${m.text()}`); });
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(async (err) => {
    if (!/ERR_ABORTED/.test(String(err))) throw err;
    await new Promise((r) => setTimeout(r, 300));
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  });
  await p.waitForSelector('.main', { timeout: 30000 });
  await p.waitForFunction(() => !document.documentElement.classList.contains('xp-wait'), { timeout: 30000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1500));
  return p;
};
const shotDir = process.env.SHOT_DIR || path.join(repo, 'scratchpad', 'compute-host');
const shot = async (p, name) => {
  if (!process.env.SHOT) return;
  const f = path.join(shotDir, name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  await p.bringToFront();
  await p.screenshot({ path: f });
  console.log('SHOT', f);
};
const toggle = async (p) => {
  await p.bringToFront();
  await p.keyboard.down('Control'); await p.keyboard.press('Backslash'); await p.keyboard.up('Control');
  const mid = [];
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 45));
    mid.push(parseFloat(await p.evaluate(() => getComputedStyle(document.querySelector('.slot')).getPropertyValue('--fr'))));
  }
  await new Promise((r) => setTimeout(r, 600));
  return { mid, end: await p.evaluate(geometry) };
};
const same = (a, b, keys) => keys.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

try {
  // 1. Shell geometry parity vs /workspace/dev/spaces/compute at 1920 and 768
  for (const [w, h] of [[1920, 1080], [768, 1024]]) {
    const pw = await open(`http://localhost:${port}/workspace/dev/spaces/compute`, w, h);
    const pc = await open(`${HOST}/`, w, h);
    const ws = await pw.evaluate(geometry);
    const cm = await pc.evaluate(geometry);
    await shot(pc, `01-machines-${w}.png`);
    ok(!!cm.rail && same(cm, ws, ['rail']), `${w}px: rail matches workspace (${JSON.stringify(cm.rail)})`);
    ok(same(cm, ws, ['slot', 'panel', 'panelRadius']), `${w}px: panel matches workspace (${JSON.stringify(cm.panel)})`);
    ok(same(cm, ws, ['fr', 'flareTop', 'flareBottom']) && parseFloat(cm.fr) > 0, `${w}px: concave flare matches workspace (--fr ${cm.fr})`);
    ok(same(cm, ws, ['main', 'radius', 'radiusBL', 'stroke', 'clip', 'panelToMain']) && parseFloat(cm.radius) > 0, `${w}px: main plate matches workspace (${cm.radius})`);
    const cw = await toggle(pw), cc = await toggle(pc);
    const animated = (t, from, to) => t.mid.some((v) => v > Math.min(from, to) && v < Math.max(from, to));
    ok(cc.end.panelState === 'closed' && parseFloat(cc.end.fr) === 0 && animated(cc, 15, 0) && same(cc.end, cw.end, ['rail', 'main', 'radius']), `${w}px: collapsed with flare animation`);
    const ew = await toggle(pw), ec = await toggle(pc);
    ok(ec.end.panelState === 'open' && same(ec.end, ew.end, ['rail', 'slot', 'fr', 'main', 'panelToMain']) && animated(ec, 0, 15), `${w}px: expanded again matching workspace`);
    await pw.close(); await pc.close();
  }

  // Mobile 390x844
  {
    const pw = await open(`http://localhost:${port}/workspace/dev/spaces/compute`, 390, 844);
    const pc = await open(`${HOST}/`, 390, 844);
    const ws = await pw.evaluate(geometry), cm = await pc.evaluate(geometry);
    await shot(pc, '08-machines-390.png');
    ok(same(cm, ws, ['panelState', 'main', 'radius', 'stroke']), `390px: mobile drawer & plate match workspace`);
    const over = await pc.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(over <= 0, `390px: zero horizontal overflow (${over}px)`);
    await pw.close(); await pc.close();
  }

  // 2. Rail, sidebar, routing, KPI wrapping, GPU guard, and Add GPU Node wizard
  const p = await open(`${HOST}/`, 1920, 1080);
  const rail = await p.evaluate(() => [...document.querySelectorAll('#rail .rmid .rbtn')].map((b) => b.getAttribute('aria-label')));
  ok(JSON.stringify(rail) === JSON.stringify(['New machine', 'Machines', 'Blueprints', 'My GPU Pool', 'Rent GPUs', 'Host Earnings', 'Usage', 'Secrets', 'Budgets', 'Search']), `rail carries Compute places: ${rail.join(', ')}`);
  ok(await p.evaluate(() => !document.querySelector('#rail [data-product], #rail [data-go="projects"], #rail [data-go="market"]')), 'rail carries nothing of workspace');
  const head = await p.evaluate(() => ({ brand: document.querySelector('#panel .xch-brand b')?.textContent, back: !!document.querySelector('#panel [data-back]') }));
  ok(head.brand === 'Compute' && !head.back, `sidebar carries Compute brand with no back button (${JSON.stringify(head)})`);
  const chevrons = await p.evaluate(() => { const right = /data-glyph="([^"]*)"/.exec(window.XW.ic('right'))[1]; return [...document.querySelectorAll('#panel .views [data-item]')].filter((r) => r.querySelector('svg')?.getAttribute('data-glyph') === right).map((r) => r.textContent.trim()); });
  ok(chevrons.length === 0, 'every sidebar view has its own icon');
  ok(await p.evaluate(() => { const n = document.getElementById('xp-note'); return !n || n.hidden || !n.textContent; }), 'no workspace sample-data banner on host');

  // KPI single-line check (large 88.9k credit balance must not wrap) + topbar tabs unclipped
  const kpiWrap = await p.evaluate(() => [...document.querySelectorAll('.cm-kpi-val')].map((el) => ({ text: el.textContent.trim(), lines: el.getClientRects().length, h: Math.round(el.getBoundingClientRect().height) })));
  ok(kpiWrap.length === 4 && kpiWrap.every((k) => k.h <= 30), `KPI values stay single-line (${JSON.stringify(kpiWrap)})`);
  const tabsFit = await p.evaluate(() => {
    const left = document.querySelector('#main .topbar .pg-top-left');
    const btns = [...document.querySelectorAll('#main .topbar .pg-top-tabs button')];
    return { count: btns.length, scrollW: left?.scrollWidth || 0, clientW: left?.clientWidth || 0, unclipped: !!left && left.scrollWidth <= left.clientWidth + 1 };
  });
  ok(tabsFit.count === 8 && tabsFit.unclipped, `all 8 topbar tabs render unclipped (${JSON.stringify(tabsFit)})`);

  // Navigate through all 8 views via rail
  const routes = [
    ['Blueprints', '/blueprints', '19-blueprints-light-1920.png'],
    ['My GPU Pool', '/pool', '02-pool-1920.png'],
    ['Rent GPUs', '/rent', '03-rent-1920.png'],
    ['Host Earnings', '/earnings', '04-earnings-1920.png'],
    ['Usage', '/usage', '05-usage-1920.png'],
    ['Secrets', '/secrets', '20-secrets-light-1920.png'],
    ['Budgets', '/budgets', '06-budgets-1920.png'],
    ['Machines', '/', null],
  ];
  for (const [label, want, shotName] of routes) {
    await p.click(`#rail [aria-label="${label}"]`);
    await new Promise((r) => setTimeout(r, 450));
    const at = await p.evaluate(() => ({ path: location.pathname, current: document.querySelector('#rail .rmid [aria-current="true"]')?.getAttribute('aria-label') }));
    ok(at.path === want && at.current === label, `${label} -> ${want} (${JSON.stringify(at)})`);
    if (shotName) await shot(p, shotName);
  }

  // Deep link to /pool: check GPU driver guard on node_kvmnodriver and Share to Pool on node_kvm4090
  await p.click('#rail [aria-label="My GPU Pool"]');
  await new Promise((r) => setTimeout(r, 400));
  const poolChecks = await p.evaluate(() => {
    const noDriverRow = document.querySelector('[data-cm-node="node_kvmnodriver"]');
    const okRow = document.querySelector('[data-cm-node="node_kvm4090"]');
    return {
      guardBadge: noDriverRow?.querySelector('[data-cm-gpu-guard]')?.textContent?.trim() || null,
      noDriverHasEdit: !!noDriverRow?.querySelector('[data-cm-pool-edit]'),
      okHasEdit: !!okRow?.querySelector('[data-cm-pool-edit]'),
    };
  });
  ok(poolChecks.guardBadge === 'Install NVIDIA driver to list' && !poolChecks.noDriverHasEdit && poolChecks.okHasEdit, `GPU presence guard enforced (${JSON.stringify(poolChecks)})`);

  // Open + Add GPU Node docked right-hand plate, test Windows + Proxmox installer commands, alignment, plate geometry, no text-split, and dark theme
  await p.click('[data-cm-add-node]');
  await new Promise((r) => setTimeout(r, 400));
  const winCheck = await p.evaluate(() => {
    const sel = document.querySelector('[data-cm-wiz-ws]');
    const inp = document.querySelector('[data-cm-wiz-label]');
    const note = document.querySelector('[data-cm-wizard] .cm-note');
    const code = document.querySelector('[data-cm-install-cmd]');
    const drawer = document.querySelector('.cm-drawer');
    const overlay = document.querySelector('.cm-overlay');
    const main = document.querySelector('.main');
    const panel = document.querySelector('.panel');
    const sr = sel.getBoundingClientRect(), ir = inp.getBoundingClientRect();
    const dr = drawer.getBoundingClientRect(), mr = main.getBoundingClientRect();
    return {
      cmd: code?.textContent?.trim(),
      cmdClipped: code ? code.scrollWidth > code.clientWidth + 1 : true,
      noteDisplay: note ? getComputedStyle(note).display : null,
      rowAligned: Math.abs(sr.top - ir.top) <= 1 && Math.abs(sr.height - ir.height) <= 1,
      drawerShadow: drawer ? getComputedStyle(drawer).boxShadow : null,
      overlayBlur: overlay ? getComputedStyle(overlay).backdropFilter : null,
      overlayBg: overlay ? getComputedStyle(overlay).backgroundColor : null,
      drawerRadius: drawer ? getComputedStyle(drawer).borderTopLeftRadius : null,
      panelRadius: panel ? getComputedStyle(panel).borderTopLeftRadius : null,
      dockedBesideMain: Math.abs((dr.left - mr.right) - 7) <= 2 && dr.top >= 6 && (window.innerWidth - dr.right) >= 6,
      dockAttr: document.documentElement.dataset.cmDrawer || null,
    };
  });
  ok(winCheck.cmd === 'irm https://updates.xenostudio.ai/tools/compute-node/install.ps1 | iex' && !winCheck.cmdClipped && winCheck.noteDisplay === 'block' && winCheck.rowAligned && winCheck.drawerShadow === 'none' && (!winCheck.overlayBlur || winCheck.overlayBlur === 'none') && winCheck.overlayBg === 'rgba(0, 0, 0, 0)' && winCheck.drawerRadius === winCheck.panelRadius && winCheck.dockedBesideMain && winCheck.dockAttr === 'open', `Windows wizard docked plate geometry, alignment, full command wrap & inline note flow (${JSON.stringify(winCheck)})`);
  await p.evaluate(async () => { await window.XENO_THEME?.set?.('dark', 0); });
  await new Promise((r) => setTimeout(r, 250));
  const darkThemeApplied = await p.evaluate(() => document.documentElement.dataset.theme === 'dark');
  ok(darkThemeApplied, 'dark theme applies cleanly to compute host and drawer');
  await shot(p, '09-add-node-windows-dark-1920.png');
  await p.click('[data-cm-wiz-os="proxmox"]');
  await new Promise((r) => setTimeout(r, 250));
  const proxCheck = await p.evaluate(() => ({
    cmd: document.querySelector('[data-cm-install-cmd]')?.textContent?.trim(),
    join: document.querySelector('[data-cm-join-cmd]')?.textContent?.trim(),
    warn: document.querySelector('[data-cm-proxmox-warn]')?.textContent?.trim(),
    docsHref: document.querySelector('[data-cm-proxmox-docs]')?.getAttribute('href') || null,
    z: getComputedStyle(document.querySelector('.cm-overlay')).zIndex,
    stepsClipped: [...document.querySelectorAll('.cm-step')].some((el) => el.scrollHeight > el.clientHeight + 1),
  }));
  ok(proxCheck.cmd === 'curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh' && !/--workspace personal/.test(proxCheck.join || '') && /Ubuntu 24\.04 VM/i.test(proxCheck.warn || '') && /do not run/i.test(proxCheck.warn || '') && /\/docs\/compute\/byo-gpu-nodes#proxmox-ve--dedicated-gpu-vm-setup$/.test(proxCheck.docsHref || '') && Number(proxCheck.z) >= 10000 && !proxCheck.stepsClipped, `Proxmox R2 installer + Step 1 Ubuntu VM callout + docs link + clean join + z-index + zero step clipping (${JSON.stringify(proxCheck)})`);
  await shot(p, '07-add-node-proxmox-dark-1920.png');
  await p.click('[data-cm-close]');
  await new Promise((r) => setTimeout(r, 380));
  const afterClose = await p.evaluate(() => ({
    dockAttr: document.documentElement.dataset.cmDrawer || null,
    mainRightGap: Math.round(window.innerWidth - document.querySelector('.main').getBoundingClientRect().right),
  }));
  ok(afterClose.dockAttr === null && Math.abs(afterClose.mainRightGap - 7) <= 2, `closing docked drawer restores main plate width (${JSON.stringify(afterClose)})`);
  await p.click('#rail [aria-label="Machines"]');
  await new Promise((r) => setTimeout(r, 350));
  await shot(p, '10-machines-dark-1920.png');

  // Open 60 fps Live Screen modal on running machine mch_01alpha, verify ticket + WS + HUD + Take Control / Return to Agent
  const hasLiveBtn = await p.evaluate(() => !!document.querySelector('[data-cm-screen="mch_01alpha"]') && !document.querySelector('[data-cm-screen="mch_02byo"]'));
  ok(hasLiveBtn, 'Live Screen button appears on running machines only');
  await p.click('[data-cm-screen="mch_01alpha"]');
  await p.waitForSelector('.cm-modal--screen .xcd-pill.live', { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 1150));
  const liveAgentState = await p.evaluate(() => ({
    status: document.querySelector('.cm-modal--screen [data-role="status"]')?.textContent?.trim(),
    lease: document.querySelector('.cm-modal--screen [data-role="lease-strip"]')?.textContent?.trim(),
    leaseBtn: document.querySelector('.cm-modal--screen [data-role="lease-btn"]')?.textContent?.trim(),
    monitor: document.querySelector('.cm-modal--screen [data-role="monitor"] option')?.textContent?.trim(),
    bannerHidden: document.querySelector('.cm-modal--screen [data-role="banner"]')?.classList.contains('hidden'),
  }));
  ok(
    /LIVE · ZERO-COPY NVENC/.test(liveAgentState.status || '') &&
    /Agent Control \(ep\.1\)/.test(liveAgentState.lease || '') &&
    liveAgentState.leaseBtn === 'Take Control' &&
    /NVIDIA Virtual Display/.test(liveAgentState.monitor || '') &&
    liveAgentState.bannerHidden === true &&
    displayWsEvents.some((ev) => ev.type === 'open' && /xeno-port\.v1/.test(ev.offered) && /xeno-ticket\./.test(ev.offered)),
    `Live Screen opens 60fps zero-copy viewer over authenticated display port (${JSON.stringify(liveAgentState)})`,
  );
  await shot(p, '17-live-screen-agent-dark-1920.png');
  await p.click('.cm-modal--screen [data-role="lease-btn"]');
  await new Promise((r) => setTimeout(r, 250));
  const liveHumanState = await p.evaluate(() => ({
    lease: document.querySelector('.cm-modal--screen [data-role="lease-strip"]')?.textContent?.trim(),
    leaseBtn: document.querySelector('.cm-modal--screen [data-role="lease-btn"]')?.textContent?.trim(),
    humanStage: document.querySelector('.cm-modal--screen [data-role="stage"]')?.classList.contains('human-control'),
    barHeight: Math.round(document.querySelector('.cm-modal--screen .xcd-bar')?.getBoundingClientRect().height || 0),
    overlayWidth: document.querySelector('.cm-modal--screen [data-role="overlay"]')?.width || 0,
  }));
  ok(
    /Human Control \(ep\.2\)/.test(liveHumanState.lease || '') &&
    liveHumanState.leaseBtn === 'Return to Agent' &&
    liveHumanState.humanStage === true &&
    liveHumanState.barHeight <= 40 &&
    liveHumanState.overlayWidth === 1920,
    `Live Screen Take Control claims Human Control lease on single-line HUD with native 1920px overlay (${JSON.stringify(liveHumanState)})`,
  );
  await shot(p, '18-live-screen-human-dark-1920.png');
  await p.click('.cm-modal--screen [data-cm-close]');
  await new Promise((r) => setTimeout(r, 250));
  ok(displayWsEvents.some((ev) => ev.type === 'close') && !(await p.evaluate(() => !!document.querySelector('.cm-modal--screen'))), 'closing Live Screen modal cleanly disconnects WebSocket');

  // Layer 2: Blueprints YAML editor, Snapshot History, Logs modal, Launch Machine from Snapshot & Secrets/Git Author (dark theme + 1120px responsive check)
  await p.click('#rail [aria-label="Blueprints"]');
  await new Promise((r) => setTimeout(r, 400));
  const bpCheck = await p.evaluate(() => ({
    hasView: !!document.querySelector('[data-cm-blueprints-view]'),
    yamlLen: (document.querySelector('[data-cm-bp-yaml]')?.value || '').length,
    snapRow: !!document.querySelector('[data-cm-snap-row="snap_ue58_ready01"]'),
    amiVisible: /ami-0f9e8d7c6b5a43210/.test(document.querySelector('[data-cm-snapshots-table]')?.textContent || ''),
    freeBadge: /68\.4 GiB free/.test(document.querySelector('[data-cm-snapshots-table]')?.textContent || ''),
  }));
  ok(bpCheck.hasView && bpCheck.yamlLen > 40 && bpCheck.snapRow && bpCheck.amiVisible && bpCheck.freeBadge, `Blueprints view renders YAML editor, ready snapshot AMI & free GiB badge (${JSON.stringify(bpCheck)})`);
  await shot(p, '21-blueprints-dark-1920.png');
  await p.click('[data-cm-snap-log="snap_ue58_ready01"]');
  await new Promise((r) => setTimeout(r, 350));
  const logModalCheck = await p.evaluate(() => {
    const refBtn = document.querySelector('[data-cm-modal] [data-cm-snap-log-refresh]')?.getBoundingClientRect();
    const closeBtn = document.querySelector('[data-cm-modal] [data-cm-close]')?.getBoundingClientRect();
    return {
      hasTranscript: /Captured AMI ami-0f9e8d7c6b5a43210/.test(document.querySelector('.cm-bootlog')?.textContent || ''),
      headerHorizontal: !!(refBtn && closeBtn && Math.abs((refBtn.top + refBtn.height / 2) - (closeBtn.top + closeBtn.height / 2)) <= 3),
    };
  });
  ok(logModalCheck.hasTranscript && logModalCheck.headerHorizontal, `Snapshot build log modal streams secret-scrubbed R2 transcript with single-row header (${JSON.stringify(logModalCheck)})`);
  await shot(p, '22-snapshot-log-dark-1920.png');
  await p.click('[data-cm-modal] [data-cm-snap-launch="snap_ue58_ready01"]');
  await new Promise((r) => setTimeout(r, 300));
  const snapSelected = await p.evaluate(() => document.querySelector('[data-cm-new-snap]')?.value || '');
  ok(snapSelected === 'snap_ue58_ready01', `Launch Machine from Snapshot pre-binds snapshotId (${snapSelected})`);
  await p.click('[data-cm-modal] [data-cm-close]');
  await new Promise((r) => setTimeout(r, 200));

  await p.click('#rail [aria-label="Secrets"]');
  await new Promise((r) => setTimeout(r, 350));
  const secCheck = await p.evaluate(() => ({
    hasView: !!document.querySelector('[data-cm-secrets-view]'),
    ghPatRow: !!document.querySelector('[data-cm-secret-row="GH_PAT"]'),
    gitEffective: document.querySelector('[data-cm-git-effective]')?.textContent?.trim() || '',
    pwInput: document.querySelector('[data-cm-form="save-secret"] input[name="value"]')?.type || '',
  }));
  ok(secCheck.hasView && secCheck.ghPatRow && /Emilian Cristea/.test(secCheck.gitEffective) && secCheck.pwInput === 'password', `Secrets & Git Author view renders write-only metadata table & owner Git identity (${JSON.stringify(secCheck)})`);
  await shot(p, '23-secrets-dark-1920.png');
  await p.setViewport({ width: 1120, height: 800 });
  await new Promise((r) => setTimeout(r, 250));
  await p.click('#rail [aria-label="Blueprints"]');
  await new Promise((r) => setTimeout(r, 300));
  const narrowOver = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(narrowOver <= 0, `1120px Blueprints view has zero horizontal overflow (${narrowOver}px)`);
  await shot(p, '24-blueprints-dark-1120.png');
  await p.setViewport({ width: 1920, height: 1080 });

  // Deep link to /machines/mch_01alpha
  const deep = await open(`${HOST}/machines/mch_01alpha`, 1920, 1080);
  ok(await deep.evaluate(() => location.pathname === '/machines/mch_01alpha' && !!document.querySelector('[data-cm-machine="mch_01alpha"]')), 'deep link /machines/<id> opens machine detail');
  await deep.close();

  await p.close();

  // 3. Global Product Onboarding (Phase 1 #modeIntro + Phase 2 Full-Bleed Sandbox & Floating .rp Guide)
  mutatingComputeCalls.length = 0;
  const ob = await open(`${HOST}/`, 1920, 1080, { firstRun: true });
  await ob.evaluate(async () => { await window.XENO_THEME?.set?.('dark', 0); });
  await new Promise((r) => setTimeout(r, 400));
  const p1Open = await ob.evaluate(() => {
    const mc = document.querySelector('#modeIntro .mi-copy');
    const adp = document.querySelector('#modeIntro .adp');
    const btns = [...document.querySelectorAll('#modeIntro .adx-btns button')];
    return {
      open: !!document.querySelector('#modeIntro[data-product-intro="compute"].on'),
      tiles: document.querySelectorAll('#modeIntro .mi-tile').length,
      countBefore: document.querySelector('#modeIntro .mi-count')?.textContent?.trim(),
      copyContainer: mc ? getComputedStyle(mc).containerType : null,
      adpContainer: adp ? getComputedStyle(adp).containerType : null,
      btnsSingleLine: btns.length === 2 && btns.every((b) => getComputedStyle(b).whiteSpace === 'nowrap' && b.getBoundingClientRect().height <= 38),
    };
  });
  ok(p1Open.open && p1Open.tiles === 6 && p1Open.countBefore === '4 of 6' && p1Open.copyContainer === 'inline-size' && p1Open.adpContainer === 'inline-size' && p1Open.btnsSingleLine, `Phase 1 auto-opens verbatim #modeIntro with container-query scaling & single-line buttons (${JSON.stringify(p1Open)})`);
  await shot(ob, '11-onboarding-phase1-overview-1920.png');
  await ob.setViewport({ width: 1120, height: 760 });
  await new Promise((r) => setTimeout(r, 250));
  const p1Narrow = await ob.evaluate(() => {
    const btns = [...document.querySelectorAll('#modeIntro .adx-btns button')];
    return { btnsSingleLine: btns.every((b) => b.getBoundingClientRect().height <= 38 && b.scrollWidth <= b.clientWidth + 1) };
  });
  ok(p1Narrow.btnsSingleLine, `Phase 1 at 1120x760 keeps buttons single-line with zero clipping (${JSON.stringify(p1Narrow)})`);
  await shot(ob, '11b-onboarding-phase1-1120.png');
  await ob.setViewport({ width: 1920, height: 1080 });
  await new Promise((r) => setTimeout(r, 250));

  // Toggle pin live in Phase 1
  await ob.click('#modeIntro [data-mi-pin="usage"]');
  await new Promise((r) => setTimeout(r, 150));
  const pinUpdated = await ob.evaluate(() => ({
    countAfter: document.querySelector('#modeIntro .mi-count')?.textContent?.trim(),
    miniPin: !!document.querySelector('#modeIntro .mi-pinrow[data-p="usage"]'),
  }));
  ok(pinUpdated.countAfter === '5 of 6' && pinUpdated.miniPin, `Phase 1 tile click updates slotbar & miniature pins live (${JSON.stringify(pinUpdated)})`);

  // Switch to Tab 2 ("Your GPU") and verify continuous scene + sliding miniature drawer
  await ob.click('#modeIntro [data-mi-view="gpu"]');
  await new Promise((r) => setTimeout(r, 1400));
  const p1Gpu = await ob.evaluate(() => ({
    state: document.querySelector('#modeIntro .mw')?.dataset.state,
    drawerOpen: !!document.querySelector('#modeIntro [data-po-mini-drawer].open'),
  }));
  ok(p1Gpu.state === 'gpu' && p1Gpu.drawerOpen, `Phase 1 Your GPU scene collapses sidebar and opens miniature drawer (${JSON.stringify(p1Gpu)})`);
  await shot(ob, '12-onboarding-phase1-gpu-1920.png');

  // Transition to Phase 2 interactive guide
  await ob.click('#modeIntro [data-mi-start]');
  await new Promise((r) => setTimeout(r, 500));
  const p2Step0 = await ob.evaluate(() => ({
    sandbox: !!document.querySelector('#poSandbox.on'),
    guide: !!document.querySelector('#poGuideLayer.on'),
    title: document.querySelector('#poGuideCard .fg-title')?.textContent?.trim(),
    plates: document.querySelectorAll('#poGuideCard > .pl').length,
    width: Math.round(document.querySelector('#poGuideCard')?.getBoundingClientRect().width || 0),
    voiceBtn: !!document.querySelector('#poGuideCard .fg-voice-ib'),
  }));
  ok(p2Step0.sandbox && p2Step0.guide && /Compute command strip/i.test(p2Step0.title || '') && p2Step0.plates === 2 && p2Step0.width <= 360 && p2Step0.voiceBtn, `Phase 2 launches full-bleed sandbox + calm 2-plate floating .rp guide (${JSON.stringify(p2Step0)})`);

  // Keyboard ArrowRight to Step 2 (My GPU Pool sidebar spotlight)
  await ob.keyboard.press('ArrowRight');
  await new Promise((r) => setTimeout(r, 450));
  await shot(ob, '13-onboarding-phase2-sidebar-1920.png');

  // Click live target My GPU Pool -> Step 3 -> click + Add GPU Node -> Step 4 (open drawer)
  await ob.click('#poSandbox [data-guide="nav-pool"]');
  await new Promise((r) => setTimeout(r, 400));
  await ob.click('#poSandbox [data-guide="btn-add-node"]');
  await new Promise((r) => setTimeout(r, 450));
  const drawerOverlap = await ob.evaluate(() => {
    const card = document.querySelector('#poGuideCard')?.getBoundingClientRect();
    const drawer = document.querySelector('#poSandbox .cm-drawer')?.getBoundingClientRect();
    return {
      hasDrawer: !!drawer,
      cardRight: card ? Math.round(card.right) : 0,
      drawerLeft: drawer ? Math.round(drawer.left) : 0,
      noOverlap: !!(card && drawer && card.right <= drawer.left - 4),
    };
  });
  ok(drawerOverlap.hasDrawer && drawerOverlap.noOverlap, `Phase 2 floating .rp guide never overlaps open Add GPU Node drawer (${JSON.stringify(drawerOverlap)})`);
  await shot(ob, '14-onboarding-phase2-drawer-1920.png');

  // Pick Proxmox / KVM + simulate terminal install & browser approval -> auto-advances to Step 5 (Share to Pool)
  await ob.click('#poSandbox [data-guide="wiz-os-proxmox"]');
  await new Promise((r) => setTimeout(r, 250));
  await ob.click('#poSandbox [data-guide="btn-sim-install"]');
  await ob.waitForFunction(() => /Share idle GPU/i.test(document.querySelector('#poGuideCard .fg-title')?.textContent || ''), { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 350));
  await shot(ob, '15-onboarding-phase2-share-1920.png');

  // Share to Pool -> Step 6 -> Launch New Machine -> Completion plate
  await ob.click('#poSandbox [data-guide="btn-share-pool"]');
  await new Promise((r) => setTimeout(r, 350));
  const modalOverlap = await ob.evaluate(() => {
    const card = document.querySelector('#poGuideCard')?.getBoundingClientRect();
    const modal = document.querySelector('#poSandbox .cm-modal')?.getBoundingClientRect();
    return { noOverlap: !!(card && modal && (card.right <= modal.left - 4 || card.left >= modal.right + 4)) };
  });
  ok(modalOverlap.noOverlap, `Phase 2 floating .rp guide never overlaps open Share modal (${JSON.stringify(modalOverlap)})`);
  await ob.click('#poSandbox [data-guide="btn-confirm-share"]');
  await new Promise((r) => setTimeout(r, 400));
  await ob.click('#poSandbox [data-guide="btn-new-machine"]');
  await new Promise((r) => setTimeout(r, 350));
  await ob.click('#poSandbox [data-guide="btn-confirm-launch"]');
  await ob.waitForFunction(() => /ready for XENO Compute/i.test(document.querySelector('#poGuideCard .fg-title')?.textContent || ''), { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 350));
  await shot(ob, '16-onboarding-phase2-complete-1920.png');

  // Enter exits completion plate cleanly back to live workspace + zero live mutations + reopen triggers present
  await ob.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 300));
  const afterOnboarding = await ob.evaluate(() => ({
    sandboxOpen: !!document.querySelector('#poSandbox.on'),
    guideOpen: !!document.querySelector('#poGuideLayer.on'),
    seenSaved: Boolean(JSON.parse(localStorage.getItem('xw.productIntroSeen') || '{}').compute),
    hasTopIntro: !!document.querySelector('[data-cm-intro]'),
    hasTopGuide: !!document.querySelector('[data-cm-guide]'),
  }));
  ok(!afterOnboarding.sandboxOpen && !afterOnboarding.guideOpen && afterOnboarding.seenSaved && afterOnboarding.hasTopIntro && afterOnboarding.hasTopGuide && mutatingComputeCalls.length === 0, `Phase 2 exits cleanly with zero live API mutations & persistent reopen buttons (${JSON.stringify({ ...afterOnboarding, mutatingComputeCalls })})`);
  await ob.close();

  ok(errors.length === 0, `zero page/console errors (${errors.slice(0, 3).join(' | ')})`);
} finally {
  await br.close();
  displayWss.close();
  server.closeAllConnections?.();
  server.close();
}
console.log(failed ? `${failed} FAILED` : 'compute-host: all passed');
process.exit(failed ? 1 : 0);
