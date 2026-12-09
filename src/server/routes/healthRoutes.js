/**
 * Health Check Endpoints
 *
 * /health       — Simple liveness probe (for Docker/k8s)
 * /api/health   — Detailed health with dependency checks
 * /api/ready    — Readiness probe (are all dependencies available?)
 * /api/live     — Liveness probe (is the process alive?)
 */

import { Router } from 'express';
import Redis from 'ioredis';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import nodePath from 'node:path';
import { updatesOrigin } from '../config/hosts.js';
import { decrypt, isConfigured } from '../utils/secretBox.js';
import { isLocalPreview } from '../services/runtimePolicy.js';

const router = Router();

// Track server start time
const SERVER_START_TIME = Date.now();

/*
 * secretBox check result, cached.
 *
 * The check costs one indexed LIMIT-5 query. /api/health is polled by the
 * off-box watcher every 5 minutes and by anything else that finds it, so the
 * result is cached for 5 minutes rather than run per request. A wrong key does
 * not fix itself between polls, so a stale-by-minutes answer is fine.
 */
const SECRETBOX_CACHE_MS = 5 * 60 * 1000;
let secretBoxCache = { at: 0, value: null };
const R2_CACHE_MS = 30 * 1000;
let r2Cache = { at: 0, value: null, degraded: false };
const BACKUP_CACHE_MS = 30 * 1000;
let backupCache = { at: 0, value: null };

// Lazy Redis connection for health checks
let redis = null;
function getRedis() {
  if (!redis) {
    const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
    redis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: true,
    });
    redis.on('error', () => {}); // Suppress connection errors in health checks
  }
  return redis;
}

// --------------------------------------------------------------------------
// Simple liveness — always returns 200 if the process is running
// --------------------------------------------------------------------------
router.get('/live', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// --------------------------------------------------------------------------
// Readiness — checks all critical dependencies
// --------------------------------------------------------------------------
router.get('/ready', async (req, res) => {
  const checks = {};
  let allHealthy = true;

  // Migration gate: not ready until every startup migration has succeeded, so the
  // LB never routes traffic to a box running on a half-migrated schema.
  const migrationsReady = req.app?.locals?.migrationsReady === true;
  if (!migrationsReady) allHealthy = false;
  checks.migrations = { status: migrationsReady ? 'ok' : 'pending' };

  // Database check. SECURITY: never echo driver error messages — pg errors embed
  // hostnames/ports/db names. Coarse state + latency only.
  try {
    const dbStart = Date.now();
    await req.db.query('SELECT 1');
    checks.database = { status: 'ok', responseMs: Date.now() - dbStart };
  } catch (err) {
    allHealthy = false;
    checks.database = { status: 'down' };
  }

  // Redis check (same rule: ioredis errors embed host:port).
  try {
    const redisClient = getRedis();
    const redisStart = Date.now();
    await redisClient.ping();
    checks.redis = { status: 'ok', responseMs: Date.now() - redisStart };
  } catch (err) {
    allHealthy = false;
    checks.redis = { status: 'down' };
  }

  const status = allHealthy ? 'ready' : 'not_ready';
  res.status(allHealthy ? 200 : 503).json({
    status,
    ...(isLocalPreview() ? { preview: { instance: process.env.XENO_PREVIEW_INSTANCE, backgroundWork: false } } : {}),
    timestamp: new Date().toISOString(),
    checks,
  });
});

// --------------------------------------------------------------------------
// Detailed health — comprehensive system information
// --------------------------------------------------------------------------
// SECURITY: this endpoint is public. It must NOT fingerprint the stack — no exact
// Postgres server version, no Node version, no NODE_ENV, no Redis memory internals,
// and NEVER raw driver err.message (pg/ioredis errors embed hostnames/ports/db names).
// Coarse states ('ok'/'degraded'/'down') + latency numbers only.
router.get('/health', async (req, res) => {
  const checks = {};
  let overallStatus = 'ok';

  // Run all independent health probes in parallel (previously serial + uncached external R2 HEAD -> p50 287 ms).
  const checkDb = async () => {
    try {
      const dbStart = Date.now();
      await req.db.query('SELECT 1');
      checks.database = { status: 'ok', responseMs: Date.now() - dbStart };
    } catch {
      overallStatus = 'degraded';
      checks.database = { status: 'down' };
    }
  };

  const checkRedis = async () => {
    try {
      const redisClient = getRedis();
      const redisStart = Date.now();
      await redisClient.ping();
      checks.redis = { status: 'ok', responseMs: Date.now() - redisStart };
    } catch {
      overallStatus = 'degraded';
      checks.redis = { status: 'down' };
    }
  };

  const checkR2 = async () => {
    const now = Date.now();
    if (r2Cache.value && (now - r2Cache.at) < R2_CACHE_MS) {
      checks.r2_cdn = r2Cache.value;
      if (r2Cache.degraded && overallStatus === 'ok') overallStatus = 'degraded';
      return;
    }
    try {
      const r2Start = Date.now();
      const response = await fetch(`${updatesOrigin()}/`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(3000),
      });
      const edgeBroken = response.status >= 500;
      if (edgeBroken && overallStatus === 'ok') overallStatus = 'degraded';
      const val = {
        status: edgeBroken ? 'degraded' : 'ok',
        responseMs: Date.now() - r2Start,
        statusCode: response.status,
      };
      r2Cache = { at: now, value: val, degraded: edgeBroken };
      checks.r2_cdn = val;
    } catch {
      if (overallStatus === 'ok') overallStatus = 'degraded';
      const val = { status: 'degraded', error: 'unreachable' };
      r2Cache = { at: now, value: val, degraded: true };
      checks.r2_cdn = val;
    }
  };

  const checkBackup = async () => {
    const now = Date.now();
    if (backupCache.value && (now - backupCache.at) < BACKUP_CACHE_MS) {
      checks.backup = backupCache.value;
      return;
    }
    try {
      const dir = process.env.BACKUP_DIR || '/app/backups';
      const names = (await fsp.readdir(dir)).filter((n) => n.endsWith('.dump'));
      if (names.length === 0) {
        checks.backup = { status: 'error', error: 'no dump found' };
      } else {
        const stats = await Promise.all(names.map((name) => fsp.stat(nodePath.join(dir, name))));
        let newest = 0;
        for (const st of stats) if (st.mtimeMs > newest) newest = st.mtimeMs;
        const ageHours = Math.floor((Date.now() - newest) / 3_600_000);
        checks.backup = { status: ageHours > 36 ? 'stale' : 'ok', ageHours, count: names.length };
      }
      backupCache = { at: now, value: checks.backup };
    } catch {
      checks.backup = { status: 'unknown', error: 'backup_unavailable' };
      backupCache = { at: now, value: checks.backup };
    }
  };

  const checkSecretBox = async () => {
    try {
      const fresh = Date.now() - secretBoxCache.at < SECRETBOX_CACHE_MS;
      if (fresh && secretBoxCache.value) {
        checks.secretbox = secretBoxCache.value;
      } else if (!isConfigured()) {
        checks.secretbox = { status: 'missing' };
        secretBoxCache = { at: Date.now(), value: checks.secretbox };
      } else {
        const { rows } = await req.db.query(
          "SELECT access_token FROM youtube_channels WHERE access_token LIKE 'v1.%' LIMIT 5"
        );
        if (rows.length === 0) {
          checks.secretbox = { status: 'no-data', configured: true };
        } else {
          let opened = 0;
          for (const row of rows) {
            try {
              if (decrypt(row.access_token)) opened += 1;
            } catch {
              /* counted below as a failure to open */
            }
          }
          checks.secretbox =
            opened === rows.length
              ? { status: 'ok', sampled: rows.length }
              : { status: 'mismatch', sampled: rows.length, opened };
        }
        secretBoxCache = { at: Date.now(), value: checks.secretbox };
      }
    } catch {
      checks.secretbox = { status: 'unknown', error: 'secretbox_unavailable' };
    }
  };

  await Promise.all([checkDb(), checkRedis(), checkR2(), checkBackup(), checkSecretBox()]);

  const uptimeSeconds = Math.floor((Date.now() - SERVER_START_TIME) / 1000);

  res.status(overallStatus === 'ok' ? 200 : 503).json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    revision: sourceRevision(),
    uptime: {
      seconds: uptimeSeconds,
      human: formatUptime(uptimeSeconds),
    },
    checks,
  });
});

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------
/*
 * Which commit this build came from. Written by Dockerfile.backend from the
 * --build-arg that scripts/remote-deploy.sh passes.
 *
 * Measured 2026-09-09: the running image carried no revision label and no
 * revision file, so "which commit is live" could not be answered from the box
 * at all — and every post-deploy gate, rollback decision and incident timeline
 * is a claim about a revision nobody can name. A commit SHA is not a secret.
 *
 * Reported as 'unknown' when absent. A local or older build genuinely does not
 * know, and saying so is the point: an invented value would be worse than none.
 */
let revisionCache;
function sourceRevision() {
  if (revisionCache === undefined) {
    try {
      revisionCache = fs.readFileSync('/app/.xeno-revision', 'utf8').trim() || 'unknown';
    } catch { revisionCache = 'unknown'; }
  }
  return revisionCache;
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

export default router;
