import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_UPDATES_REMOTE, defaultUpdatesRemote } from './lib/r2-upload.mjs';

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));

const PUBLISHERS = [
  'xeno-release.mjs',
  'seed-releases.mjs',
  'publish-model-bundle.mjs',
  'publish-tool-packages.mjs',
  'retire-pointer.mjs',
  'publish-cli-releases.mjs',
  'publish-extension-releases.mjs',
  'amend-release-entry.mjs',
];

function withEnv(vars, fn) {
  const prev = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

test('defaultUpdatesRemote follows canonical vendor-neutral precedence and strips trailing slashes', () => {
  withEnv({ XENO_UPDATES_REMOTE: undefined, XENO_R2_REMOTE: undefined, R2_REMOTE: undefined }, () => {
    assert.equal(defaultUpdatesRemote(), DEFAULT_UPDATES_REMOTE);
    assert.equal(defaultUpdatesRemote('s3:xeno-releases///'), 's3:xeno-releases');
  });
  withEnv({ XENO_UPDATES_REMOTE: undefined, XENO_R2_REMOTE: undefined, R2_REMOTE: 'b2:bucket/' }, () => {
    assert.equal(defaultUpdatesRemote(), 'b2:bucket');
  });
  withEnv({ XENO_UPDATES_REMOTE: undefined, XENO_R2_REMOTE: 'hetzner:xeno-updates/', R2_REMOTE: 'b2:bucket/' }, () => {
    assert.equal(defaultUpdatesRemote(), 'hetzner:xeno-updates');
  });
  withEnv({ XENO_UPDATES_REMOTE: 's3:primary-bucket/', XENO_R2_REMOTE: 'hetzner:xeno-updates/', R2_REMOTE: 'b2:bucket/' }, () => {
    assert.equal(defaultUpdatesRemote(), 's3:primary-bucket');
    assert.equal(defaultUpdatesRemote('cli:override/'), 'cli:override');
  });
});

test('every release/model/tool/CLI/extension publisher resolves its remote via defaultUpdatesRemote()', () => {
  for (const file of PUBLISHERS) {
    const src = readFileSync(join(SCRIPTS_DIR, file), 'utf8');
    assert.ok(
      src.includes('defaultUpdatesRemote('),
      `${file} must resolve its storage remote via defaultUpdatesRemote() so storage backends can switch with XENO_UPDATES_REMOTE`,
    );
    assert.ok(
      !/['"]r2:xeno-hub-releases['"]/.test(src),
      `${file} must not hardcode literal 'r2:xeno-hub-releases'`,
    );
  }
});

test('publish-model-bundle and publish-extension-releases derive public origin from XENO_UPDATES_BASE / updatesOrigin()', () => {
  for (const file of ['publish-model-bundle.mjs', 'publish-extension-releases.mjs']) {
    const src = readFileSync(join(SCRIPTS_DIR, file), 'utf8');
    assert.ok(src.includes('XENO_UPDATES_BASE') && src.includes('updatesOrigin()'),
      `${file} must honor XENO_UPDATES_BASE / updatesOrigin()`);
  }
});
