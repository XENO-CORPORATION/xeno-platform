import test from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import {
  GateError,
  R2Publisher,
  classifyR2Failure,
  probeR2Entitlement,
} from './lib/r2-upload.mjs';

test('classifyR2Failure distinguishes Cloudflare 403 NotEntitled from generic auth errors', () => {
  const notEntitled = classifyR2Failure(
    'Failed to lsjson: operation error S3: ListObjectsV2, StatusCode: 403, api error NotEntitled: Please enable R2 through the Cloudflare Dashboard.',
  );
  assert.equal(notEntitled?.code, 'R2_NOT_ENTITLED');
  assert.match(notEntitled?.actionable ?? '', /Cloudflare Dashboard/i);

  const denied = classifyR2Failure('StatusCode: 403 Forbidden: AccessDenied');
  assert.equal(denied?.code, 'R2_AUTH_DENIED');

  assert.equal(classifyR2Failure('object not found'), null);
});

test('R2Publisher.preflightEntitlement fails fast on 403 NotEntitled and warns in dry-run', (t) => {
  const calls = [];
  let mode = 'not_entitled';

  t.mock.method(childProcess, 'execFileSync', (exe, args) => {
    assert.equal(exe, 'rclone');
    calls.push(args);
    if (args[0] === 'lsjson') {
      if (mode === 'not_entitled') {
        const err = new Error('rclone failed');
        err.stderr = 'StatusCode: 403, api error NotEntitled: Please enable R2 through the Cloudflare Dashboard.';
        throw err;
      }
      if (mode === 'auth_denied') {
        const err = new Error('rclone failed');
        err.stderr = 'StatusCode: 403 Forbidden: AccessDenied';
        throw err;
      }
      return '[]';
    }
    throw new Error(`unexpected command: ${args.join(' ')}`);
  });
  syncBuiltinESMExports();

  try {
    const probe = probeR2Entitlement('r2:xeno-hub-releases');
    assert.equal(probe.ok, false);
    assert.equal(probe.code, 'R2_NOT_ENTITLED');

    const livePub = new R2Publisher({ remote: 'r2:xeno-hub-releases', dryRun: false });
    assert.throws(
      () => livePub.preflightEntitlement(),
      (err) => err instanceof GateError && /R2_NOT_ENTITLED/.test(err.message),
    );
    assert.equal(calls.filter((c) => c[0] === 'copyto').length, 0);

    const dryPub = new R2Publisher({ remote: 'r2:xeno-hub-releases', dryRun: true });
    const dryRes = dryPub.preflightEntitlement();
    assert.equal(dryRes.ok, false);
    assert.equal(dryRes.code, 'R2_NOT_ENTITLED');

    mode = 'auth_denied';
    assert.throws(
      () => livePub.preflightEntitlement(),
      (err) => err instanceof GateError && /R2_AUTH_DENIED/.test(err.message),
    );

    mode = 'ok';
    const okRes = livePub.preflightEntitlement();
    assert.equal(okRes.ok, true);
    const cachedRes = livePub.preflightEntitlement();
    assert.equal(cachedRes.cached, true);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
