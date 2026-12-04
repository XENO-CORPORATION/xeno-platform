/**
 * XENO Compute GPU Rental Marketplace Pool integration tests against real Postgres + fake ByoNodeDO edge backend.
 *
 * Covers every contract in xeno-compute/docs/specs/compute-console-and-rental-pool.md:
 *   - Windows / non-VFIO BYO node refused from listing with 403 strong_isolation_required
 *   - Qualified Linux KVM+IOMMU+VFIO node registers & qualifies RES-03 compute_workers row and lists on edge
 *   - payoutMode = 'stripe_connect' cleanly refused with 400 payout_mode_not_enabled
 *   - GET /api/compute/pool/listings returns only online, qualified, listed GPUs with zero host PII / paths
 *   - Cross-workspace rental creates + starts a metered pool machine (rental: true) and holds 1st hour on renter
 *   - meterRunningMachines rolls the hour (does NOT skip pool rentals even though size='byo') & credits host 85/15
 *   - stopMachine settles remaining seconds & credits host ledger atomically with real credit_grant_id
 *   - Draining refuses new rentals with 409 node_draining while active rentals finish & settle cleanly
 *   - Revoking a listed node unlists it immediately from the public marketplace
 *
 *   node src/server/tests/compute-pool.test.mjs   (DATABASE_URL = disposable Postgres)
 */
import crypto from 'node:crypto';
import pg from 'pg';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import { writeTuples } from '../utils/authzReBAC.js';
import * as compute from '../services/compute.js';
import { setComputeBackend } from '../services/computeBackend.js';
import { addGrant, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { updateUsageCredits } from '../services/usageCreditsService.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let passed = 0;
const check = (ok, label) => {
  if (!ok) throw new Error(`FAIL: ${label}`);
  passed += 1;
  console.log(`  ok  ${label}`);
};
const errOf = async (fn) => {
  try { await fn(); return null; }
  catch (e) { return { code: e.code || null, status: e.statusCode || null, message: e.message }; }
};

const tag = `pool${Date.now().toString(36)}`;
const pubJwk = () => ({ kty: 'OKP', crv: 'Ed25519', x: crypto.randomBytes(32).toString('base64url') });
const sha256Hex = (s) => crypto.createHash('sha256').update(s).digest('hex');

const calls = [];
const nodes = new Map();
const machines = new Map();

const fake = {
  name: 'fake-pool-edge',
  enrollNode: async (body) => {
    calls.push(['enrollNode', body.nodeId]);
    nodes.set(body.nodeId, {
      nodeId: body.nodeId,
      workspaceId: body.workspaceId,
      label: body.label,
      state: 'online',
      poolMode: 'private',
      poolRateMicroPerHour: null,
      activeMachineId: null,
      activeRentalWorkspaceId: null,
      lastSeenAt: new Date().toISOString(),
      capabilities: body.capabilities || {},
    });
    return { nodeId: body.nodeId, state: 'enrolled', connectUrl: `wss://compute.test/v1/nodes/${body.nodeId}/tunnel` };
  },
  listNodes: async (wsId) => ({ nodes: [...nodes.values()].filter((n) => n.workspaceId === wsId) }),
  getNode: async (nodeId) => nodes.get(nodeId) || null,
  setNodePool: async (nodeId, body) => {
    calls.push(['setNodePool', nodeId, body]);
    const n = nodes.get(nodeId);
    if (!n) throw Object.assign(new Error('No such node'), { code: 'node_not_found', statusCode: 404 });
    if (body.poolMode === 'listed' && n.capabilities?.isolation?.isolationClass !== 'strong') {
      throw Object.assign(new Error('Strong KVM+VFIO isolation required'), { code: 'strong_isolation_required', statusCode: 403 });
    }
    n.poolMode = body.poolMode;
    n.poolRateMicroPerHour = body.rateMicroPerHour ?? null;
    return { nodeId, poolMode: n.poolMode, poolRateMicroPerHour: n.poolRateMicroPerHour, activeMachineId: n.activeMachineId, activeRentalWorkspaceId: n.activeRentalWorkspaceId };
  },
  revokeNode: async (nodeId) => {
    calls.push(['revokeNode', nodeId]);
    const n = nodes.get(nodeId);
    if (n) { n.state = 'revoked'; n.poolMode = 'private'; n.activeMachineId = null; n.activeRentalWorkspaceId = null; }
    return { nodeId, state: 'revoked' };
  },
  create: async (m) => {
    calls.push(['create', m.id, m]);
    if (m.nodeId) {
      const n = nodes.get(m.nodeId);
      if (!n) throw Object.assign(new Error('Node not found'), { code: 'node_not_found', statusCode: 404 });
      if (m.rental) {
        if (n.capabilities?.isolation?.isolationClass !== 'strong') throw Object.assign(new Error('Strong isolation required'), { code: 'strong_isolation_required', statusCode: 403 });
        if (n.poolMode === 'draining') throw Object.assign(new Error('Node is draining'), { code: 'node_draining', statusCode: 409 });
        if (n.poolMode !== 'listed') throw Object.assign(new Error('Node is not listed'), { code: 'node_not_listed', statusCode: 403 });
      }
    }
    machines.set(m.id, { ...m, state: 'stopped' });
    return { ref: `edge-${m.id}` };
  },
  start: async (m) => {
    calls.push(['start', m.id]);
    const rec = machines.get(m.id);
    if (rec?.nodeId) {
      const n = nodes.get(rec.nodeId);
      if (n.activeMachineId && n.activeMachineId !== m.id) {
        throw Object.assign(new Error('Node busy'), { code: 'node_busy', statusCode: 409 });
      }
      n.activeMachineId = m.id;
      n.activeRentalWorkspaceId = rec.rental ? rec.workspaceId : null;
    }
    return { state: 'running', restored: null };
  },
  stop: async (m) => {
    calls.push(['stop', m.id]);
    const rec = machines.get(m.id);
    if (rec?.nodeId) {
      const n = nodes.get(rec.nodeId);
      if (n && n.activeMachineId === m.id) {
        n.activeMachineId = null;
        n.activeRentalWorkspaceId = null;
      }
    }
    return { state: 'stopped', saved: { bytes: 1024 }, saveError: null };
  },
  remove: async (m) => {
    calls.push(['remove', m.id]);
    machines.delete(m.id);
    return { state: 'deleted' };
  },
  save: async () => ({ saved: { bytes: 1024 } }),
};

const backSession = (machineId, minutes) => pool.query(
  `UPDATE compute_sessions
      SET segment_started_at = segment_started_at - ($2 || ' minutes')::interval,
          started_at = started_at - ($2 || ' minutes')::interval
    WHERE machine_id = $1 AND ended_at IS NULL`,
  [machineId, String(minutes)],
);

async function main() {
  await runAllMigrations(pool);
  await migrateAccountV2(pool);
  setComputeBackend(fake);

  const mkUser = async (name) => (await pool.query(
    `INSERT INTO users (username, email, display_name, email_verified, is_active, password_hash, workspace_activated_at, role)
     VALUES ($1,$2,$3,true,true,'x',NOW(),'user') RETURNING id`,
    [`${tag}_${name}`, `${tag}_${name}@xeno.test`, name],
  )).rows[0].id;

  const hostId = await mkUser('host');
  const renterId = await mkUser('renter');
  const renter2Id = await mkUser('renter2');

  const mkWs = async (ownerId, slug) => {
    const id = (await pool.query(
      `INSERT INTO workspaces (owner_user_id, workspace_type, name, slug) VALUES ($1,'team',$2,$3) RETURNING id`,
      [ownerId, slug, `${tag}-${slug}`],
    )).rows[0].id;
    await writeTuples(pool, {
      writes: ['owner', 'admin', 'editor', 'viewer'].map((relation) => ({ object: `workspace:${id}`, subject: `user:${ownerId}`, relation })),
    });
    return id;
  };

  const hostWs = await mkWs(hostId, 'host-ws');
  const renterWs = await mkWs(renterId, 'renter-ws');
  const renter2Ws = await mkWs(renter2Id, 'renter2-ws');

  const HOST = { id: hostId, kind: 'human' };
  const RENTER = { id: renterId, kind: 'human' };
  const RENTER2 = { id: renter2Id, kind: 'human' };

  // 1. Enroll a Windows RTX desktop (non-VFIO) and verify it is REFUSED from public rental listing
  const winNode = await compute.enrollNode(pool, HOST, {
    workspace: hostWs,
    label: 'Windows RTX 4090 Desk',
    publicKeyJwk: pubJwk(),
    capabilities: {
      os: 'windows',
      hostname: 'SECRET-WIN-PC',
      workspaceRoot: 'C:\\Users\\secret\\work',
      gpus: [{ name: 'NVIDIA GeForce RTX 4090', vramGb: 24 }],
      nvencCodecs: ['h264', 'hevc', 'av1'],
      captureModes: ['dxgi'],
      isolation: {
        method: 'xeno-compute-node-probe-v1',
        kvm: false,
        iommu: false,
        vfio: false,
        isolationClass: 'none',
        rentalPoolEligible: false,
        reportHash: sha256Hex('win-4090'),
        reasons: ['Host OS is windows; public rental pool requires Linux KVM+VFIO'],
      },
    },
  });

  const winRefuse = await errOf(() => compute.upsertNodePoolListing(pool, HOST, winNode.nodeId, {
    workspace: hostWs,
    poolMode: 'listed',
    creditsPerHour: 120,
  }));
  check(winRefuse?.code === 'strong_isolation_required' && winRefuse?.status === 403, 'Windows/non-VFIO node is refused from public listing (403 strong_isolation_required)');

  // 1b. Enroll a Linux KVM+IOMMU+VFIO host with 0 detected GPUs (e.g. Proxmox host without nvidia-smi) -> refused 403 gpu_required
  const noGpuNode = await compute.enrollNode(pool, HOST, {
    workspace: hostWs,
    label: 'Proxmox Host No-GPU',
    publicKeyJwk: pubJwk(),
    capabilities: {
      os: 'linux',
      gpus: [],
      nvencCodecs: [],
      captureModes: [],
      isolation: {
        method: 'xeno-compute-node-probe-v1',
        kvm: true,
        iommu: true,
        vfio: true,
        isolationClass: 'strong',
        rentalPoolEligible: false,
        reportHash: sha256Hex(`${tag}-proxmox-no-gpu`),
        reasons: ['No GPU detected'],
      },
    },
  });
  const noGpuRefuse = await errOf(() => compute.upsertNodePoolListing(pool, HOST, noGpuNode.nodeId, {
    workspace: hostWs,
    poolMode: 'listed',
    creditsPerHour: 80,
  }));
  check(noGpuRefuse?.code === 'gpu_required' && noGpuRefuse?.status === 403, 'Strong-isolation Linux host with 0 detected GPUs is refused from public listing (403 gpu_required)');

  // 2. Enroll a qualified Linux KVM+IOMMU+VFIO GPU host
  const reportHash = sha256Hex(`${tag}-linux-kvm-vfio-4090`);
  const linuxNode = await compute.enrollNode(pool, HOST, {
    workspace: hostWs,
    label: 'Frankfurt RTX 4090 Node',
    publicKeyJwk: pubJwk(),
    capabilities: {
      os: 'linux',
      hostname: 'private-host-01.internal',
      workspaceRoot: '/var/lib/xeno-secret-root',
      gpus: [{ name: 'NVIDIA GeForce RTX 4090', vramGb: 24 }],
      nvencCodecs: ['h264', 'hevc', 'av1'],
      captureModes: ['nvfbc'],
      isolation: {
        method: 'xeno-compute-node-probe-v1',
        kvm: true,
        iommu: true,
        vfio: true,
        isolationClass: 'strong',
        rentalPoolEligible: true,
        reportHash,
        reasons: [],
      },
    },
  });

  // Stripe Connect payout mode refused cleanly in Phase 1
  const payoutRefuse = await errOf(() => compute.upsertNodePoolListing(pool, HOST, linuxNode.nodeId, {
    workspace: hostWs,
    poolMode: 'listed',
    creditsPerHour: 100,
    payoutMode: 'stripe_connect',
  }));
  check(payoutRefuse?.code === 'payout_mode_not_enabled' && payoutRefuse?.status === 400, 'payoutMode=stripe_connect is cleanly refused in Phase 1 (400 payout_mode_not_enabled)');

  // List qualified node at 100 credits/hr (100_000_000 micro/hr)
  const listed = await compute.upsertNodePoolListing(pool, HOST, linuxNode.nodeId, {
    workspace: hostWs,
    poolMode: 'listed',
    creditsPerHour: 100,
    maxSessionHours: 24,
    region: 'eu-central',
  });
  check(listed.poolMode === 'listed' && listed.rateCreditsPerHour === 100 && listed.qualified && Boolean(listed.workerId), 'Linux KVM+VFIO node lists at 100 credits/hr with linked RES-03 compute_workers row');

  const workerRow = (await pool.query('SELECT isolation_class, egress_policy, device_access, trust, qualification_evidence FROM compute_workers WHERE id = $1', [listed.workerId])).rows[0];
  check(
    workerRow.trust === 'qualified'
    && workerRow.isolation_class === 'strong'
    && workerRow.egress_policy === 'restricted'
    && workerRow.device_access === 'none'
    && workerRow.qualification_evidence?.reportHash === reportHash,
    'RES-03 compute_workers row is qualified with strong/restricted/none and recorded 64-hex reportHash',
  );

  // 3. Public browse returns only the qualified listed GPU and leaks ZERO host PII/hostname/paths
  const browse = await compute.listPoolListings(pool, RENTER, { gpu: '4090', minVramGb: 16, maxCreditsPerHour: 150 });
  const item = browse.find((x) => x.listingId === listed.listingId);
  check(Boolean(item) && item.available === true && item.isolationVerified === true && item.totalVramGb === 24, 'GET /pool/listings returns online qualified GPU matching filters');
  const serialized = JSON.stringify(item);
  check(!serialized.includes('private-host-01.internal') && !serialized.includes('xeno-secret-root') && !serialized.includes(hostId), 'Public listing never leaks host hostname, private workspaceRoot, or host_user_id');

  // 4. Same-workspace self-rental is refused (directs to free BYO)
  const selfRent = await errOf(() => compute.rentPoolListing(pool, HOST, listed.listingId, { workspace: hostWs }));
  check(selfRent?.code === 'own_workspace_node' && selfRent?.status === 409, 'Renting own workspace node is refused (use free BYO at 0 credits/hr)');

  // 5. Cross-workspace rental: insolvent renter refused cleanly with 402
  const insolvent = await errOf(() => compute.rentPoolListing(pool, RENTER, listed.listingId, { workspace: renterWs, name: 'No funds' }));
  check(insolvent?.code === 'insufficient_credits' && insolvent?.status === 402, 'Insolvent renter is refused with 402 insufficient_credits');

  // Fund renter with 500 credits and switch on usage credits consent, then rent the GPU
  await addGrant(pool, renterId, { amountMicro: 500 * MICRO_PER_CREDIT, kind: 'paid', sourceRef: `${tag}-renter-topup` });
  await updateUsageCredits(pool, renterId, true);
  const rented = await compute.rentPoolListing(pool, RENTER, listed.listingId, { workspace: renterWs, name: 'Render Job 1', idleStopMinutes: 120 });
  check(rented.machine.state === 'running' && rented.machine.isRental === true && rented.machine.poolListingId === listed.listingId, 'Funded renter launches running cross-workspace rental machine');
  check(calls.some((c) => c[0] === 'create' && c[1] === rented.machine.id && c[2].rental === true), 'Edge create call received rental: true');

  // Host my-listings shows anonymized activeRental=true (never renter workspace/user id)
  const hostMine = await compute.getMyPoolListings(pool, HOST);
  const hostEntry = hostMine.listings.find((l) => l.nodeId === linuxNode.nodeId);
  check(hostEntry?.activeRental === true && !JSON.stringify(hostEntry).includes(renterId) && !JSON.stringify(hostEntry).includes(renterWs), 'Host my-listings shows anonymized activeRental=true with zero renter PII');

  // 6. Meter rolls 1 exact hour (3600 s) -> renter charged 100 credits, host earns 85 credits (85/15 split!)
  const openSess = (await pool.query('SELECT segment_started_at FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL', [rented.machine.id])).rows[0];
  const oneHourLater = new Date(openSess.segment_started_at).getTime() + 3600 * 1000;
  const meterOut = await compute.meterRunningMachines(pool, { now: oneHourLater });
  check(meterOut.rolled >= 1, 'meterRunningMachines rolls open hour for pool rental (does NOT skip size=byo)');

  const hostBalAfterHour = Number((await pool.query('SELECT balance FROM credit_accounts WHERE user_id = $1', [hostId])).rows[0]?.balance || 0);
  check(hostBalAfterHour === 85 * MICRO_PER_CREDIT, `Host XENO Credits wallet credited 85.00 credits after 1h at 100 cr/hr (got ${hostBalAfterHour})`);

  const earn1 = await compute.getPoolEarnings(pool, HOST);
  check(
    earn1.earnings.length === 1
    && earn1.earnings[0].grossMicro === 100 * MICRO_PER_CREDIT
    && earn1.earnings[0].platformFeeMicro === 15 * MICRO_PER_CREDIT
    && earn1.earnings[0].hostNetMicro === 85 * MICRO_PER_CREDIT
    && Boolean(earn1.earnings[0].creditGrantId)
    && earn1.summary.totalEarnedCredits === 85,
    'compute_pool_earnings records exact 85/15 split with linked credit_grant_id',
  );

  // 7. Host switches node to 'draining': new rentals refused 409 node_draining, while active rental finishes & settles cleanly
  const drained = await compute.upsertNodePoolListing(pool, HOST, linuxNode.nodeId, { workspace: hostWs, poolMode: 'draining' });
  check(drained.poolMode === 'draining', 'Host switches node to draining mode');

  await addGrant(pool, renter2Id, { amountMicro: 500 * MICRO_PER_CREDIT, kind: 'paid', sourceRef: `${tag}-renter2-topup` });
  await updateUsageCredits(pool, renter2Id, true);
  const drainRefuse = await errOf(() => compute.rentPoolListing(pool, RENTER2, listed.listingId, { workspace: renter2Ws }));
  check(drainRefuse?.code === 'node_draining' && drainRefuse?.status === 409, 'Draining node refuses new renters with 409 node_draining');

  // Active renter runs another 30 minutes and stops cleanly -> host receives ~42.5 more credits (total ~127.5 credits)
  await pool.query("UPDATE compute_sessions SET segment_started_at = now() - interval '30 minutes' WHERE machine_id = $1 AND ended_at IS NULL", [rented.machine.id]);
  const stopped = await compute.stopMachine(pool, RENTER, rented.machine.id, { workspace: renterWs });
  check(stopped.state === 'stopped', 'Active renter finishes and stops cleanly while host is draining');

  const earn2 = await compute.getPoolEarnings(pool, HOST);
  const hostBalFinal = Number((await pool.query('SELECT balance FROM credit_accounts WHERE user_id = $1', [hostId])).rows[0]?.balance || 0);
  check(
    earn2.earnings.length === 2
    && earn2.summary.totalEarnedCredits >= 127.49 && earn2.summary.totalEarnedCredits <= 127.55
    && hostBalFinal >= 127_490_000 && hostBalFinal <= 127_550_000,
    `Second settlement (30m @ 100 cr/hr = 50 gross -> 42.5 host net) brings host wallet to ~127.5 credits (got ${hostBalFinal})`,
  );

  // 8. Re-list then revoke -> immediately removed from public marketplace
  await compute.upsertNodePoolListing(pool, HOST, linuxNode.nodeId, { workspace: hostWs, poolMode: 'listed', creditsPerHour: 100 });
  const browseBeforeRevoke = await compute.listPoolListings(pool, RENTER);
  check(browseBeforeRevoke.some((x) => x.listingId === listed.listingId), 'Re-listed node reappears in public marketplace');

  await compute.revokeNode(pool, HOST, linuxNode.nodeId, { workspace: hostWs });
  const browseAfterRevoke = await compute.listPoolListings(pool, RENTER);
  check(!browseAfterRevoke.some((x) => x.listingId === listed.listingId), 'Revoked node immediately disappears from public marketplace');

  console.log(`\ncompute-pool: all ${passed} checks passed`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
