import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  listAnimaConnectors,
  startAnimaConnectorConnect,
  completeAnimaConnectorConnect,
  setAnimaConnectorGrant,
  deleteAnimaConnector,
  assertMindConnectorGranted,
  validateAnimaOAuthReturnTo,
} from '../services/animaConnectors.js';
import { executeToolViaHandBus } from '../services/animaHandBus.js';

const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const WS_ID = '22222222-2222-4222-8222-222222222222';
const ANIMA_ID = '55555555-5555-4555-8555-555555555555';

function makeConnectorsFakeDb() {
  const anima = {
    id: ANIMA_ID,
    owner_user_id: OWNER_ID,
    workspace_id: WS_ID,
    name: 'Anima',
  };
  const grants = new Map();
  const ops = new Map();
  const approvals = [];

  return {
    anima,
    grants,
    ops,
    approvals,
    async query(sql, params = []) {
      const s = String(sql).trim();
      if (/SELECT \* FROM anima_instances WHERE id = \$1 AND owner_user_id = \$2/i.test(s)) {
        return params[0] === anima.id && params[1] === anima.owner_user_id ? { rows: [anima], rowCount: 1 } : { rows: [], rowCount: 0 };
      }
      if (/SELECT \* FROM anima_connector_grants WHERE anima_id = \$1 AND owner_user_id = \$2/i.test(s)) {
        const rows = [...grants.values()].filter((g) => g.anima_id === params[0] && g.owner_user_id === params[1]);
        return { rows, rowCount: rows.length };
      }
      if (/SELECT external_channel_id, scopes(?:, enabled)?\s+FROM anima_connector_grants/i.test(s)) {
        const animaId = params[0];
        const filterIds = Array.isArray(params[1]) ? new Set(params[1].map(String)) : null;
        const rows = [...grants.values()].filter(
          (g) => g.anima_id === animaId && g.enabled === true && (!filterIds || filterIds.has(g.external_channel_id)),
        );
        return { rows, rowCount: rows.length };
      }
      if (/INSERT INTO anima_connector_oauth_ops/i.test(s)) {
        const id = crypto.randomUUID();
        const row = {
          id,
          anima_id: params[0],
          owner_user_id: params[1],
          platform: params[2],
          requested_scopes: params[3],
          prior_channel_ids: params[4],
          expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
          completed_at: null,
        };
        ops.set(id, row);
        return { rows: [row], rowCount: 1 };
      }
      if (/SELECT \* FROM anima_connector_oauth_ops/i.test(s)) {
        const op = ops.get(params[0]);
        if (!op || op.anima_id !== params[1] || op.owner_user_id !== params[2]) return { rows: [], rowCount: 0 };
        return { rows: [op], rowCount: 1 };
      }
      if (/UPDATE anima_connector_oauth_ops SET completed_at/i.test(s)) {
        const op = ops.get(params[0]);
        if (op) op.completed_at = new Date().toISOString();
        return { rows: op ? [op] : [], rowCount: op ? 1 : 0 };
      }
      if (/INSERT INTO anima_connector_grants/i.test(s)) {
        const isStaticSource = /VALUES \(\$1, \$2, \$3, 'xeno_post'/i.test(s);
        const row = isStaticSource
          ? {
              anima_id: params[0],
              owner_user_id: params[1],
              provider: params[2],
              source: 'xeno_post',
              external_channel_id: params[3],
              external_label: params[4],
              scopes: params[5],
              enabled: true,
              granted_by_user_id: params[1],
            }
          : {
              anima_id: params[0],
              owner_user_id: params[1],
              provider: params[2],
              source: params[3],
              external_channel_id: params[4],
              external_label: params[5],
              scopes: params[6],
              enabled: params[7],
              granted_by_user_id: params[1],
            };
        grants.set(`${row.anima_id}:${row.source}:${row.external_channel_id}`, row);
        return { rows: [row], rowCount: 1 };
      }
      if (/DELETE FROM anima_connector_grants/i.test(s)) {
        for (const [k, v] of grants.entries()) {
          if (v.anima_id === params[0] && v.owner_user_id === params[1] && v.external_channel_id === params[2]) {
            grants.delete(k);
          }
        }
        return { rows: [], rowCount: 1 };
      }
      if (/INSERT INTO anima_approvals/i.test(s)) {
        const row = {
          id: crypto.randomUUID(),
          anima_id: params[0],
          wake_id: params[1],
          owner_user_id: params[2],
          action_kind: params[3],
          tool_name: params[4],
          title: params[5],
          detail: params[6],
          state: 'pending',
        };
        approvals.push(row);
        return { rows: [row], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test('P6: zero silent access — pre-existing XENO Post channels default OFF and are refused 403 until granted', async () => {
  const db = makeConnectorsFakeDb();
  const postChannels = [
    { id: 'ch_existing_x', platform: 'twitter', name: 'XENO Official', handle: '@xenosystem', status: 'active' },
  ];
  const postPlatforms = [
    { platform: 'twitter', label: 'X / Twitter', ready: true },
    { platform: 'youtube', label: 'YouTube', ready: true },
    { platform: 'linkedin', label: 'LinkedIn', ready: true },
  ];
  const xenoPostSvc = {
    async status() { return { configured: true, linked: true, postWorkspaceId: 'pw_1' }; },
    async listPlatforms() { return { platforms: postPlatforms }; },
    async listChannels() { return { channels: postChannels }; },
  };

  // 1. Existing channel shows available_to_grant (enabled=false), NEVER granted silently
  const catalog = await listAnimaConnectors(db, OWNER_ID, ANIMA_ID, { xenoPostSvc });
  assert.equal(catalog.postConfigured, true);
  assert.equal(catalog.postLinked, true);
  const tw = catalog.connectors.find((c) => c.provider === 'twitter');
  const yt = catalog.connectors.find((c) => c.provider === 'youtube');
  assert.equal(tw.status, 'available_to_grant');
  assert.equal(tw.enabled, false);
  assert.equal(yt.status, 'not_connected');

  // 2. Runtime hand bus REFUSES post_create_draft with 403 connector_not_granted
  const refused = await executeToolViaHandBus(db, {
    anima: db.anima,
    wake: { id: crypto.randomUUID(), payload_json: {} },
    actor: { id: OWNER_ID, kind: 'human' },
    mcpConn: null,
    toolName: 'post_create_draft',
    args: { channelIds: ['ch_existing_x'], text: 'Hello' },
  });
  assert.equal(refused.ok, false);
  assert.equal(refused.status, 403);
  assert.equal(refused.code, 'connector_not_granted');
  assert.match(refused.output.consentPrompt, /Grant Anima explicit access/i);
});

test('P6: opt-in OAuth connect uses allowlisted returnTo, grants on complete, enforces Checkpoint on publish, and revokes without touching XENO Post', async () => {
  const db = makeConnectorsFakeDb();
  const disconnectedAtPost = [];
  let seenReturnTo = null;
  const postChannels = [
    { id: 'ch_existing_x', platform: 'twitter', name: 'XENO Official', handle: '@xenosystem', status: 'active' },
  ];

  // Open-redirect refusal check
  assert.throws(() => validateAnimaOAuthReturnTo('https://evil.example/anima/oauth-complete'), /not allowlisted/i);
  assert.throws(() => validateAnimaOAuthReturnTo('https://xenosystem.ai/other-path'), /not allowlisted/i);

  const xenoPostSvc = {
    async status() { return { configured: true, linked: true, postWorkspaceId: 'pw_1' }; },
    async listPlatforms() { return { platforms: [{ platform: 'youtube', label: 'YouTube', ready: true }] }; },
    async listChannels() { return { channels: [...postChannels] }; },
    async connectChannelUrl(_db, _actor, { platform, returnTo }) {
      seenReturnTo = returnTo;
      return { url: `https://accounts.google.com/o/oauth2/v2/auth?state=${platform}` };
    },
    async disconnectChannel(_db, _actor, { channelId }) {
      disconnectedAtPost.push(channelId);
      return { disconnected: true };
    },
  };

  // Start Connect for YouTube
  const started = await startAnimaConnectorConnect(db, OWNER_ID, ANIMA_ID, {
    platform: 'youtube',
    scopes: ['read', 'draft', 'publish'],
    xenoPostSvc,
  });
  assert.ok(started.operationId);
  assert.match(started.authorizeUrl, /^https:\/\/accounts\.google\.com/);
  assert.equal(seenReturnTo, `https://xenosystem.ai/anima/oauth-complete?op=${encodeURIComponent(started.operationId)}`);

  // Simulate user completing OAuth in browser (new YouTube channel now exists in XENO Post)
  postChannels.push({ id: 'ch_new_yt', platform: 'youtube', name: 'Bunkerverse Devlogs', handle: '@bunkerverse', status: 'active' });
  const completed = await completeAnimaConnectorConnect(db, OWNER_ID, ANIMA_ID, {
    operationId: started.operationId,
    xenoPostSvc,
  });
  assert.equal(completed.granted, true);
  assert.equal(completed.channelId, 'ch_new_yt');

  // assertMindConnectorGranted now PASSES for ch_new_yt
  const allowed = await assertMindConnectorGranted(db, { animaId: ANIMA_ID, channelIds: ['ch_new_yt'], requiredScope: 'draft' });
  assert.equal(allowed.allowed, true);

  // Outbound post_publish STILL pauses at Human Checkpoint in anima_approvals!
  const publishRes = await executeToolViaHandBus(db, {
    anima: db.anima,
    wake: { id: crypto.randomUUID(), payload_json: {} },
    actor: { id: OWNER_ID, kind: 'human' },
    mcpConn: null,
    toolName: 'post_publish',
    args: { channelIds: ['ch_new_yt'], postId: 'post_1' },
  });
  assert.equal(publishRes.ok, false);
  assert.equal(publishRes.awaitingApproval, true);
  assert.equal(db.approvals.length, 1);
  assert.equal(db.approvals[0].tool_name, 'post_publish');

  // Revoking grant disables Anima immediately WITHOUT deleting XENO Post channel
  await setAnimaConnectorGrant(db, OWNER_ID, ANIMA_ID, 'ch_new_yt', { enabled: false, provider: 'youtube' });
  assert.equal(disconnectedAtPost.length, 0);
  await assert.rejects(
    () => assertMindConnectorGranted(db, { animaId: ANIMA_ID, channelIds: ['ch_new_yt'], requiredScope: 'read' }),
    (err) => err.status === 403 && err.code === 'connector_not_granted',
  );

  // deleteAnimaConnector with revokeAtPost=false keeps XENO Post channel intact
  await deleteAnimaConnector(db, OWNER_ID, ANIMA_ID, 'ch_new_yt', { revokeAtPost: false, xenoPostSvc });
  assert.equal(disconnectedAtPost.length, 0);
});
