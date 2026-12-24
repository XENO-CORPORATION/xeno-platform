import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Configure a deterministic 32-byte test key for AES-256-GCM secretBox before importing service
process.env.SECRET_BOX_KEY = crypto.randomBytes(32).toString('base64');

import {
  getProviderCatalog,
  buildAwsSigV4Headers,
  verifyExternalProviderConfig,
  createExternalProvider,
  listExternalProviders,
  verifyStoredExternalProvider,
  activateExternalProvider,
  useBuiltinXenoProvider,
  deleteExternalProvider,
  resolveActiveWorkspaceProvider,
  ExternalProviderError,
} from '../services/externalProviders.js';
import {
  resolveWorkspaceComputeBackend,
  setComputeBackend,
} from '../services/computeBackend.js';

/** Minimal in-memory Postgres query mock tailored to `workspace_external_providers`. */
function createMockDb() {
  const rows = [];
  return {
    rows,
    async query(sql, params = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (/^UPDATE workspace_external_providers SET is_active = false/i.test(q)) {
        const [wsId, cat, exceptId] = params;
        for (const r of rows) {
          if (r.workspace_id === wsId && r.category === cat && r.is_active && r.id !== exceptId) {
            r.is_active = false;
            r.updated_at = new Date().toISOString();
          }
        }
        return { rows: [] };
      }
      if (/^INSERT INTO workspace_external_providers/i.test(q)) {
        const [
          workspace_id, user_id, category, provider_key, label, endpoint_url,
          configJson, secret_encrypted, secret_fingerprint, secret_last4, is_active,
        ] = params;
        const now = new Date().toISOString();
        const row = {
          id: crypto.randomUUID(),
          workspace_id,
          user_id,
          category,
          provider_key,
          label,
          endpoint_url,
          config_json: JSON.parse(configJson),
          secret_encrypted,
          secret_fingerprint,
          secret_last4,
          is_active: Boolean(is_active),
          status: 'active',
          last_verified_at: now,
          last_error: null,
          created_at: now,
          updated_at: now,
        };
        rows.push(row);
        // Honor SAFE_SELECT_COLUMNS: never return secret_encrypted on INSERT RETURNING
        const { secret_encrypted: _hidden, ...safe } = row;
        return { rows: [safe] };
      }
      if (/^SELECT .* FROM workspace_external_providers WHERE id = \$1 AND workspace_id = \$2/i.test(q)) {
        const [id, wsId] = params;
        const found = rows.find((r) => r.id === id && r.workspace_id === wsId);
        if (!found) return { rows: [] };
        if (/secret_encrypted/i.test(q)) return { rows: [{ ...found }] };
        const { secret_encrypted: _hidden, ...safe } = found;
        return { rows: [safe] };
      }
      if (/^SELECT .* FROM workspace_external_providers WHERE workspace_id = \$1 AND category = \$2 AND is_active = true/i.test(q)) {
        const [wsId, cat] = params;
        const found = rows.find((r) => r.workspace_id === wsId && r.category === cat && r.is_active);
        if (!found) return { rows: [] };
        if (/secret_encrypted/i.test(q)) return { rows: [{ ...found }] };
        const { secret_encrypted: _hidden, ...safe } = found;
        return { rows: [safe] };
      }
      if (/^SELECT .* FROM workspace_external_providers WHERE workspace_id = \$1/i.test(q)) {
        const [wsId, cat] = params;
        const filtered = rows
          .filter((r) => r.workspace_id === wsId && (!cat || r.category === cat))
          .map(({ secret_encrypted: _hidden, ...safe }) => safe);
        return { rows: filtered };
      }
      if (/^UPDATE workspace_external_providers SET status = \$3/i.test(q)) {
        const [id, wsId, status, lastError] = params;
        const found = rows.find((r) => r.id === id && r.workspace_id === wsId);
        if (!found) return { rows: [] };
        found.status = status;
        found.last_error = lastError;
        found.last_verified_at = new Date().toISOString();
        found.updated_at = found.last_verified_at;
        const { secret_encrypted: _hidden, ...safe } = found;
        return { rows: [safe] };
      }
      if (/^UPDATE workspace_external_providers SET is_active = true/i.test(q)) {
        const [id, wsId] = params;
        const found = rows.find((r) => r.id === id && r.workspace_id === wsId);
        if (!found) return { rows: [] };
        found.is_active = true;
        found.updated_at = new Date().toISOString();
        const { secret_encrypted: _hidden, ...safe } = found;
        return { rows: [safe] };
      }
      if (/^DELETE FROM workspace_external_providers/i.test(q)) {
        const [id, wsId] = params;
        const idx = rows.findIndex((r) => r.id === id && r.workspace_id === wsId);
        if (idx === -1) return { rows: [] };
        const [removed] = rows.splice(idx, 1);
        return { rows: [{ id: removed.id, category: removed.category, provider_key: removed.provider_key, label: removed.label }] };
      }
      throw new Error(`Unhandled mock SQL: ${q}`);
    },
  };
}

test('catalog exposes built-in XENO Cloud & XENO Compute alongside full BYO Storage and BYO Compute providers', () => {
  const cat = getProviderCatalog();
  assert.equal(cat.builtins.storage.key, 'xeno-cloud');
  assert.equal(cat.builtins.compute.key, 'xeno-compute');
  assert.deepEqual(
    cat.storage.map((s) => s.key),
    ['s3-compatible', 'google-drive', 'onedrive', 'webdav', 'github-repo'],
  );
  assert.deepEqual(
    cat.compute.map((c) => c.key),
    ['byo-pc-node', 'custom-xeno-compute', 'runpod', 'hetzner-cloud', 'aws-ec2', 'modal', 'ssh-host'],
  );
});

test('AWS SigV4 signer produces valid AWS4-HMAC-SHA256 Authorization header and content hash', () => {
  const headers = buildAwsSigV4Headers({
    method: 'GET',
    url: 'https://account123.r2.cloudflarestorage.com/my-bucket?list-type=2&max-keys=1',
    region: 'auto',
    service: 's3',
    accessKeyId: 'TEST_KEY_ID',
    secretAccessKey: 'TEST_SECRET_VALUE',
    now: new Date('2026-12-24T12:00:00Z'),
  });
  assert.equal(headers['x-amz-date'], '20261224T120000Z');
  assert.match(headers['x-amz-content-sha256'], /^[a-f0-9]{64}$/);
  assert.match(
    headers.Authorization,
    /^AWS4-HMAC-SHA256 Credential=TEST_KEY_ID\/20261224\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/,
  );
});

test('live probe verifiers dispatch exact provider protocols (S3 SigV4, WebDAV OPTIONS, GitHub, RunPod GraphQL, Hetzner, AWS STS, Custom Compute)', async () => {
  const seen = [];
  const transport = async (url, opts) => {
    seen.push({ url, method: opts.method, headers: opts.headers, body: opts.body });
    if (url.includes('runpod.io')) {
      return { status: 200, body: JSON.stringify({ data: { myself: { id: 'usr_rp_1' } } }) };
    }
    return { status: 200, body: '{"ok":true}' };
  };

  const s3 = await verifyExternalProviderConfig({
    category: 'storage',
    providerKey: 's3-compatible',
    endpointUrl: 'https://r2.example.com',
    config: { bucket: 'workspace-assets', region: 'auto' },
    secret: { accessKeyId: 'AK_TEST_01', secretAccessKey: 'SECRET_TEST_01' },
  }, { transport });
  assert.equal(s3.ok, true);

  const dav = await verifyExternalProviderConfig({
    category: 'storage',
    providerKey: 'webdav',
    endpointUrl: 'https://cloud.example.com/dav',
    config: { username: 'alice' },
    secret: { password: 'app-password-xyz' },
  }, { transport });
  assert.equal(dav.ok, true);

  const gh = await verifyExternalProviderConfig({
    category: 'storage',
    providerKey: 'github-repo',
    endpointUrl: null,
    config: { owner: 'acme', repo: 'xeno-files' },
    secret: { token: 'token_fixture_12345' },
  }, { transport });
  assert.equal(gh.ok, true);

  const rp = await verifyExternalProviderConfig({
    category: 'compute',
    providerKey: 'runpod',
    endpointUrl: null,
    config: {},
    secret: { apiKey: 'rp_fixture_12345' },
  }, { transport });
  assert.equal(rp.ok, true);

  const hetzner = await verifyExternalProviderConfig({
    category: 'compute',
    providerKey: 'hetzner-cloud',
    endpointUrl: null,
    config: { location: 'fsn1' },
    secret: { apiToken: 'hz_fixture_12345' },
  }, { transport });
  assert.equal(hetzner.ok, true);

  const aws = await verifyExternalProviderConfig({
    category: 'compute',
    providerKey: 'aws-ec2',
    endpointUrl: null,
    config: { region: 'eu-central-1' },
    secret: { accessKeyId: 'AK_TEST_02', secretAccessKey: 'SECRET_TEST_02' },
  }, { transport });
  assert.equal(aws.ok, true);

  const custom = await verifyExternalProviderConfig({
    category: 'compute',
    providerKey: 'custom-xeno-compute',
    endpointUrl: 'https://compute.customer.example.com',
    config: {},
    secret: { apiToken: 'custom_token_9999' },
  }, { transport });
  assert.equal(custom.ok, true);

  assert.equal(seen[0].headers.Authorization.startsWith('AWS4-HMAC-SHA256 '), true);
  assert.equal(seen[1].method, 'OPTIONS');
  assert.equal(seen[1].headers.Authorization.startsWith('Basic '), true);
  assert.equal(seen[2].url, 'https://api.github.com/repos/acme/xeno-files');
  assert.equal(seen[3].method, 'POST');
  assert.equal(seen[4].url, 'https://api.hetzner.cloud/v1/servers?per_page=1');
  assert.equal(seen[5].url, 'https://sts.eu-central-1.amazonaws.com/');
  assert.equal(seen[6].url, 'https://compute.customer.example.com/health');

  // RunPod GraphQL returning 200 with errors must fail closed as rejected_by_provider
  const rpBad = await verifyExternalProviderConfig({
    category: 'compute',
    providerKey: 'runpod',
    endpointUrl: null,
    config: {},
    secret: { apiKey: 'bad_key_1234' },
  }, {
    transport: async () => ({ status: 200, body: JSON.stringify({ errors: [{ message: 'Unauthorized' }] }) }),
  });
  assert.equal(rpBad.ok, false);
  assert.equal(rpBad.reason, 'rejected_by_provider');
});

test('SSRF and endpoint boundary checks refuse plaintext HTTP, loopback, metadata IP, RFC1918, XENO self-URL, and private SSH hosts', async () => {
  const db = createMockDb();
  const wsId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const neverCalled = async () => { throw new Error('transport must not be called for refused URL'); };

  for (const badUrl of [
    'http://s3.example.com',
    'https://127.0.0.1/bucket',
    'https://169.254.169.254/latest/meta-data',
    'https://10.0.0.5/bucket',
    'https://api.xenosystem.ai/v1',
    'https://user:pass@r2.example.com',
  ]) {
    await assert.rejects(
      () => createExternalProvider(db, {
        workspaceId: wsId,
        userId,
        category: 'storage',
        providerKey: 's3-compatible',
        label: 'Bad S3',
        endpointUrl: badUrl,
        config: { bucket: 'test-bucket' },
        secret: { accessKeyId: 'AK_TEST_01', secretAccessKey: 'SECRET_TEST_01' },
      }, { transport: neverCalled }),
      (err) => err instanceof ExternalProviderError && err.code.startsWith('endpoint_'),
      `expected SSRF refusal for ${badUrl}`,
    );
  }

  for (const badSshHost of ['127.0.0.1', '10.0.0.10', '169.254.169.254', 'localhost', 'api.xenosystem.ai']) {
    await assert.rejects(
      () => createExternalProvider(db, {
        workspaceId: wsId,
        userId,
        category: 'compute',
        providerKey: 'ssh-host',
        label: 'Private SSH',
        config: { host: badSshHost, username: 'root', port: 22 },
        secret: { privateKey: '-----BEGIN OPENSSH PRIVATE KEY-----\nfixture\n-----END OPENSSH PRIVATE KEY-----' },
      }, { transport: neverCalled }),
      (err) => err instanceof ExternalProviderError && err.code === 'endpoint_forbidden_address',
      `expected SSH private-host refusal for ${badSshHost}`,
    );
  }
});

test('CRUD lifecycle encrypts at rest, NEVER leaks plaintext secrets, switches cleanly between BYO and XENO, and fails closed when invalid', async () => {
  const db = createMockDb();
  const wsId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const rawToken = 'super_secret_custom_compute_token_9876';

  let probeShouldFail = false;
  const transport = async () => ({ status: probeShouldFail ? 401 : 200, body: '{"status":"ok"}' });

  // 1. Default workspace state is built-in XENO Cloud & XENO Compute
  const initial = await listExternalProviders(db, wsId);
  assert.equal(initial.active.storage.mode, 'xeno');
  assert.equal(initial.active.storage.providerKey, 'xeno-cloud');
  assert.equal(initial.active.compute.mode, 'xeno');
  assert.equal(initial.active.compute.providerKey, 'xeno-compute');

  // 2. Create and activate custom-xeno-compute provider
  const created = await createExternalProvider(db, {
    workspaceId: wsId,
    userId,
    category: 'compute',
    providerKey: 'custom-xeno-compute',
    label: 'My GPU Cluster',
    endpointUrl: 'https://compute.mycluster.example.com',
    config: {},
    secret: { apiToken: rawToken },
    activate: true,
  }, { transport });

  assert.equal(created.isActive, true);
  assert.equal(created.status, 'active');
  assert.equal(created.secretLast4, '9876');
  assert.equal(JSON.stringify(created).includes(rawToken), false, 'plaintext secret leaked in create response');
  assert.equal('secret_encrypted' in created, false, 'ciphertext column leaked in create response');

  // Verify database row actually stores v1. AES-256-GCM ciphertext, never plaintext
  assert.equal(db.rows.length, 1);
  assert.ok(db.rows[0].secret_encrypted.startsWith('v1.'));
  assert.equal(db.rows[0].secret_encrypted.includes(rawToken), false);

  // 3. List providers also never exposes plaintext or ciphertext
  const listed = await listExternalProviders(db, wsId);
  assert.equal(listed.active.compute.mode, 'byo');
  assert.equal(listed.active.compute.providerKey, 'custom-xeno-compute');
  assert.equal(JSON.stringify(listed).includes(rawToken), false);
  assert.equal(JSON.stringify(listed).includes('secret_encrypted'), false);

  // 4. resolveWorkspaceComputeBackend dispatches to custom HTTP backend with decrypted token
  setComputeBackend(null);
  const backend = await resolveWorkspaceComputeBackend(db, wsId);
  assert.equal(backend.name, 'http');

  // 5. Re-verify fails -> status flips to invalid -> resolve fails CLOSED (HTTP 424), NEVER silently falls back to XENO credits!
  probeShouldFail = true;
  const recheck = await verifyStoredExternalProvider(db, wsId, created.id, { transport });
  assert.equal(recheck.ok, false);
  assert.equal(recheck.provider.status, 'invalid');

  await assert.rejects(
    () => resolveActiveWorkspaceProvider(db, wsId, 'compute'),
    (err) => err instanceof ExternalProviderError && err.code === 'external_provider_invalid' && err.http === 424,
  );
  await assert.rejects(
    () => resolveWorkspaceComputeBackend(db, wsId),
    (err) => err instanceof ExternalProviderError && err.code === 'external_provider_invalid' && err.http === 424,
  );

  // Refuses activating an invalid provider until re-verified
  await useBuiltinXenoProvider(db, wsId, 'compute');
  await assert.rejects(
    () => activateExternalProvider(db, wsId, created.id),
    (err) => err instanceof ExternalProviderError && err.code === 'provider_not_verified',
  );

  // 6. Explicit switch to built-in XENO Compute restores xeno default cleanly
  const backToXeno = await resolveActiveWorkspaceProvider(db, wsId, 'compute');
  assert.equal(backToXeno.mode, 'xeno');
  assert.equal(backToXeno.providerKey, 'xeno-compute');

  // 7. Re-verify succeeds, re-activate succeeds, delete removes cleanly
  probeShouldFail = false;
  const healed = await verifyStoredExternalProvider(db, wsId, created.id, { transport });
  assert.equal(healed.ok, true);
  assert.equal(healed.provider.status, 'active');

  const reactivated = await activateExternalProvider(db, wsId, created.id);
  assert.equal(reactivated.isActive, true);

  const removed = await deleteExternalProvider(db, wsId, created.id);
  assert.equal(removed.deleted, true);
  assert.equal(db.rows.length, 0);
});
