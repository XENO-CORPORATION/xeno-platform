// XENO Depot through the platform's shared /api/mcp gateway (services/depotMcp.js + services/xenoMcp.js +
// services/depotAuthority.js; phase4-shared-mcp), against real Postgres.
// Proves:
//   1. All 20 Depot tools are listed when `depot` category is enabled and omitted when disabled.
//   2. Calling a depot_* tool with `depot` disabled is refused (`category_disabled`).
//   3. Staff-only door gating (`product_access_policy = 'depot'`, access = 'staff') blocks non-staff callers (`depot_closed`).
//   4. Staff caller mints a valid short-lived (<=120 s) `xeno-depot` JWT, verifies via depotAuthority.verifyToken,
//      forwards JSON-RPC `tools/call` to `${depotOrigin}/mcp` with `MCP-Protocol-Version: 2025-06-18`, and returns structured content.
//   5. Unauthorized repo / HTTP 404 surfaces cleanly as `not_found` tool error.
//   6. Standalone agent (`via: 'agent'`) minted MCP token preserves owner-capping through `depotAuthority.authorityFor`.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import * as mcp from '../services/xenoMcp.js';
import * as depotMcp from '../services/depotMcp.js';
import * as depot from '../services/depotAuthority.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

let passed = 0;
async function check(name, fn) { await fn(); passed += 1; console.log(`ok   ${name}`); }

async function setup() {
  await pool.query('CREATE TABLE credit_transactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, reference_type varchar(64), reference_id varchar(128))');
  await pool.query('CREATE TABLE external_identity_links (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system varchar(64) NOT NULL, external_user_id text, external_email text, platform_user_id uuid NOT NULL, metadata jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now())');
  await migrateAccountV2(pool);
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text, username text, display_name text, avatar_url text,
    email_verified boolean DEFAULT true, is_active boolean NOT NULL DEFAULT true,
    role text NOT NULL DEFAULT 'user', status text NOT NULL DEFAULT 'active',
    auth_epoch int NOT NULL DEFAULT 1, created_at timestamptz DEFAULT now()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id uuid REFERENCES users(id),
    name text NOT NULL DEFAULT 'w',
    status text NOT NULL DEFAULT 'active',
    workspace_type text NOT NULL DEFAULT 'team'
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS workforce_resources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_workspace_id uuid, owner_user_id uuid
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS agent_identities (
    user_id uuid PRIMARY KEY REFERENCES users(id),
    public_id text UNIQUE NOT NULL,
    owner_user_id uuid NOT NULL REFERENCES users(id),
    agent_role text DEFAULT 'worker', agent_origin text DEFAULT 'mcp',
    workforce_resource_id uuid,
    status text NOT NULL DEFAULT 'active', created_at timestamptz DEFAULT now()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS product_access_policy (
    product text PRIMARY KEY,
    access text NOT NULL CHECK (access IN ('account','paid-plan','staff')),
    message text,
    updated_at timestamptz DEFAULT now(), updated_by uuid
  )`);
  await pool.query("INSERT INTO product_access_policy (product, access, message) VALUES ('depot', 'staff', 'staff only during preview')");
  await pool.query(`CREATE TABLE mcp_idempotency (
    connection_id uuid NOT NULL, key text NOT NULL, capability text NOT NULL, result jsonb,
    created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (connection_id, key)
  )`);
}

async function main() {
  await setup();

  const staffId = (await pool.query("INSERT INTO users (email, username, display_name, role) VALUES ('staff@xeno.test','staff','Staff','admin') RETURNING id")).rows[0].id;
  const plainId = (await pool.query("INSERT INTO users (email, username, display_name, role) VALUES ('plain@xeno.test','plain','Plain','user') RETURNING id")).rows[0].id;
  const agentId = (await pool.query("INSERT INTO users (email, username, display_name, role) VALUES ('bot@xeno.test','bot','Bot','user') RETURNING id")).rows[0].id;
  await pool.query("INSERT INTO agent_identities (user_id, public_id, owner_user_id) VALUES ($1, 'agt_depot1', $2)", [agentId, staffId]);
  const wsId = (await pool.query('INSERT INTO workspaces (owner_user_id) VALUES ($1) RETURNING id', [staffId])).rows[0].id;
  const repoId = '0123456789abcdef0123456789abcdef';
  await pool.query("INSERT INTO relationship_tuples (object_type, object_id, relation, subject_type, subject_id) VALUES ('depot_repo', $1, 'workspace', 'workspace', $2)", [repoId, wsId]);
  await pool.query("INSERT INTO relationship_tuples (object_type, object_id, relation, subject_type, subject_id) VALUES ('depot_repo', $1, 'read', 'user', $2)", [repoId, agentId]);

  await check('all 20 depot tools are listed when depot category is enabled and absent when disabled', async () => {
    const withDepot = mcp.listTools({ categories: ['depot'] }, { kind: 'human' });
    const legacy = withDepot.filter((t) => !t.name.includes('__')).map((t) => t.name);
    const canonical = withDepot.filter((t) => t.name.includes('__')).map((t) => t.name);
    assert.equal(legacy.length, 20);
    assert.equal(canonical.length, 20);
    assert.ok(legacy.includes('depot_repo_list'));
    assert.ok(legacy.includes('depot_tree'));
    assert.ok(legacy.includes('depot_review_merge'));
    assert.ok(canonical.includes('depot__repo__list'));
    assert.ok(canonical.includes('depot__review__merge'));

    const withoutDepot = mcp.listTools({ categories: ['tasks'] }, { kind: 'human' });
    assert.equal(withoutDepot.some((t) => t.name.startsWith('depot')), false);
  });

  await check('calling a depot tool with depot category disabled is refused with category_disabled', async () => {
    const res = await mcp.callTool(pool, { id: staffId, kind: 'human' }, { categories: ['tasks'] }, 'depot_repo_list', { workspace_id: wsId });
    assert.equal(res.result.isError, true);
    assert.equal(res.result.structuredContent.code, 'category_disabled');
  });

  await check('non-staff caller is blocked while product_access_policy depot=staff', async () => {
    let called = false;
    depotMcp.setDepotMcpTransport(async () => { called = true; return { status: 200, json: {} }; });
    try {
      const res = await mcp.callTool(pool, { id: plainId, kind: 'human' }, { categories: ['depot'] }, 'depot_repo_list', { workspace_id: wsId });
      assert.equal(res.result.isError, true);
      assert.equal(res.result.structuredContent.code, 'depot_closed');
      assert.equal(called, false, 'upstream Depot MCP must never be called when door is closed');
    } finally {
      depotMcp.setDepotMcpTransport(null);
    }
  });

  await check('staff caller proxies depot_repo_list and depot_tree with valid short-lived xeno-depot JWT and MCP-Protocol-Version header', async () => {
    const seen = [];
    depotMcp.setDepotMcpTransport(async (req) => {
      seen.push(req);
      const token = req.headers.Authorization.replace(/^Bearer /, '');
      const verified = await depot.verifyToken(pool, token);
      assert.equal(verified.via, 'person');
      assert.equal(String(verified.principal.id), String(staffId));
      assert.deepEqual(verified.scopes, ['depot:read']);
      const claims = jwt.decode(token);
      assert.ok(claims.exp - claims.iat <= 120);
      assert.deepEqual(claims.aud, ['xeno-depot']);
      if (req.body.params.name === 'depot_repo_list') {
        return {
          status: 200,
          json: {
            jsonrpc: '2.0',
            id: req.body.id,
            result: { content: [{ type: 'text', text: JSON.stringify({ repos: [{ repo_id: repoId, name: 'citadel' }] }) }] },
          },
        };
      }
      return {
        status: 200,
        json: {
          jsonrpc: '2.0',
          id: req.body.id,
          result: { content: [{ type: 'text', text: JSON.stringify({ entries: [{ name: 'README.md', kind: 'file', size: 42 }] }) }] },
        },
      };
    });
    try {
      const r1 = await mcp.callTool(pool, { id: staffId, kind: 'human' }, { categories: ['depot'] }, 'depot_repo_list', { workspace_id: wsId });
      assert.equal(r1.result.isError, undefined);
      assert.deepEqual(r1.result.structuredContent.repos, [{ repo_id: repoId, name: 'citadel' }]);

      const r2 = await mcp.callTool(pool, { id: staffId, kind: 'human' }, { categories: ['depot'] }, 'depot__tree__list', { repo: repoId, rev: 'a'.repeat(64) });
      assert.equal(r2.result.isError, undefined);
      assert.deepEqual(r2.result.structuredContent.entries, [{ name: 'README.md', kind: 'file', size: 42 }]);

      assert.equal(seen.length, 2);
      assert.equal(seen[0].headers['MCP-Protocol-Version'], '2025-06-18');
      assert.equal(seen[0].body.method, 'tools/call');
      assert.equal(seen[0].body.params.name, 'depot_repo_list');
      assert.equal(seen[1].body.params.name, 'depot_tree');
    } finally {
      depotMcp.setDepotMcpTransport(null);
    }
  });

  await check('HTTP 404 from Depot surfaces cleanly as not_found tool error', async () => {
    depotMcp.setDepotMcpTransport(async () => ({ status: 404, json: { error: { message: 'repo not found' } } }));
    try {
      const r = await mcp.callTool(pool, { id: staffId, kind: 'human' }, { categories: ['depot'] }, 'depot_repo_view', { repo: 'f'.repeat(32) });
      assert.equal(r.result.isError, true);
      assert.equal(r.result.structuredContent.code, 'not_found');
    } finally {
      depotMcp.setDepotMcpTransport(null);
    }
  });

  await check('standalone agent MCP token preserves owner-capping (agent has read only, cannot exceed own or owner grants)', async () => {
    let capturedToken = null;
    depotMcp.setDepotMcpTransport(async (req) => {
      capturedToken = req.headers.Authorization.replace(/^Bearer /, '');
      return { status: 200, json: { jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify({ locks: [] }) }] } } };
    });
    try {
      const r = await mcp.callTool(pool, { id: agentId, kind: 'agent' }, { categories: ['depot'] }, 'depot_lock_acquire', { repo: repoId, paths: ['a.txt'] });
      assert.equal(r.result.isError, undefined);
      const actor = await depot.verifyToken(pool, capturedToken);
      assert.equal(actor.via, 'agent');
      assert.equal(actor.accountableId, String(staffId));
      // Even though staff owner is workspace owner (admin) and token has depot:write, agent only holds explicit 'read'
      const auth = await depot.authorityFor(pool, actor, { repoId });
      assert.deepEqual(auth.repo.permissions, ['read']);
    } finally {
      depotMcp.setDepotMcpTransport(null);
    }
  });

  console.log(`depot-mcp: ${passed} passed, 0 failed`);
}

main().then(() => pool.end()).catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
