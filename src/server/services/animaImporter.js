/**
 * animaImporter.js — 1-Click Competitor Importer (`.xanima`, `SOUL.md`, OpenClaw, Hermes, Claude Code)
 * & Merkle-DAG Bidirectional Local↔Cloud Sync (`syncPullMerkle` / `syncPushMerkle`) for XENO ANIMA v4.
 *
 * Security Invariants (INV-1, INV-6, P7):
 *   - Every imported skill from an external source (OpenClaw, Hermes, SOUL.md, Claude Code) MUST pass
 *     Layer-I `vetSkillManifest(..., { sourceKind: 'external_import' })`:
 *       * `rejected`    -> BLOCKED fail-closed, never persisted into Soul, recorded in `quarantineReport.rejected`.
 *       * `quarantined` -> Persisted ONLY as `state = 'new', enabled = false, vetting_status = 'quarantined'`
 *                          so the human owner reviews before enabling.
 *   - Every imported memory passes `checkMemoryProposalSafety` + `@xenosystem/anima-mind` injection scan.
 *   - `syncPushMerkle` enforces strict compare-and-append `expectedVersion === soul_version` (`409` on conflict).
 */
import { scanForInjection, blockingFindings } from '@xenosystem/anima-mind';
import { createMindInstance, exportAnimaBundle } from './animaService.js';
import { ensureDefaultWorkstreams } from './animaJournal.js';
import { ensureDefaultMemoryBlocks, upsertMemoryBlock } from './animaDreaming.js';
import {
  vetSkillManifest,
  checkMemoryProposalSafety,
  commitSoulRevision,
  listSoulCommits,
} from './animaSecurity.js';

export const IMPORT_FORMATS = Object.freeze(['auto', 'xanima', 'soul_md', 'openclaw', 'hermes', 'claude_code']);

function extractMarkdownSections(mdText) {
  const lines = String(mdText || '').split(/\r?\n/);
  let currentHeading = 'intro';
  const sections = new Map();
  for (const rawLine of lines) {
    const m = /^#{1,3}\s+(.+)$/.exec(rawLine.trim());
    if (m) {
      currentHeading = m[1].trim().toLowerCase();
      if (!sections.has(currentHeading)) sections.set(currentHeading, []);
      continue;
    }
    if (!sections.has(currentHeading)) sections.set(currentHeading, []);
    sections.get(currentHeading).push(rawLine);
  }
  const out = {};
  for (const [k, arr] of sections.entries()) {
    out[k] = arr.join('\n').trim();
  }
  return out;
}

/**
 * Parse any supported competitor / Mind format into a canonical intermediate manifest.
 */
export function parseCompetitorPayload({ format = 'auto', content = '', filename = '' } = {}) {
  const raw = typeof content === 'string' ? content.trim() : JSON.stringify(content || {});
  if (!raw) {
    throw Object.assign(new Error('Import content is required'), { code: 'empty_import', status: 400 });
  }

  let detected = String(format || 'auto').toLowerCase();
  let parsedJson = null;
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try { parsedJson = JSON.parse(raw); } catch { parsedJson = null; }
  }

  if (detected === 'auto') {
    const fn = String(filename || '').toLowerCase();
    if (parsedJson?.format === 'xanima@1' || fn.endsWith('.xanima')) detected = 'xanima';
    else if (parsedJson && (parsedJson.openclaw || parsedJson.claw || parsedJson.agentName || Array.isArray(parsedJson.skills))) detected = 'openclaw';
    else if (/claude\.md/i.test(fn) || /##\s+claude/i.test(raw)) detected = 'claude_code';
    else if (/hermes/i.test(fn) || /hermes_agent/i.test(raw)) detected = 'hermes';
    else detected = 'soul_md';
  }

  // 1. Canonical `.xanima` JSON bundle
  if (detected === 'xanima' && parsedJson) {
    const m = parsedJson.mind || {};
    const soul = parsedJson.soul || {};
    return {
      detectedFormat: 'xanima',
      sourceKind: 'xanima_import',
      mind: {
        name: String(m.name || 'Imported XENO Mind').slice(0, 120),
        role: String(m.role || '').slice(0, 240),
        purpose: String(m.purpose || '').slice(0, 8000),
        rulesText: String(m.rulesText || '').slice(0, 32000),
        autonomyMode: ['ask', 'within', 'act'].includes(m.autonomyMode) ? m.autonomyMode : 'within',
        modelPref: String(m.modelPref || 'auto').slice(0, 120),
        allowedTools: m.allowedTools || undefined,
      },
      memories: Array.isArray(soul.memories) ? soul.memories : [],
      skills: Array.isArray(soul.skills) ? soul.skills : [],
      memoryBlocks: Array.isArray(soul.memoryBlocks) ? soul.memoryBlocks : [],
    };
  }

  // 2. OpenClaw / Hermes JSON bundle
  if ((detected === 'openclaw' || detected === 'hermes') && parsedJson) {
    const root = parsedJson.agent || parsedJson.mind || parsedJson;
    const rawSkills = Array.isArray(parsedJson.skills)
      ? parsedJson.skills
      : (Array.isArray(root.skills) ? root.skills : []);
    const rawMemories = Array.isArray(parsedJson.memories)
      ? parsedJson.memories
      : (Array.isArray(root.memories) ? root.memories : []);

    return {
      detectedFormat: detected,
      sourceKind: detected === 'openclaw' ? 'openclaw_import' : 'external_import',
      mind: {
        name: String(root.name || root.agentName || `Imported ${detected} Mind`).slice(0, 120),
        role: String(root.role || root.title || `${detected} imported agent`).slice(0, 240),
        purpose: String(root.purpose || root.systemPrompt || root.description || root.soul || '').slice(0, 8000),
        rulesText: String(root.rules || root.boundaries || '').slice(0, 32000),
        autonomyMode: 'ask', // Fail-closed conservative autonomy on competitor imports!
      },
      memories: rawMemories.map((item, idx) => (typeof item === 'string'
        ? { title: `Imported memory #${idx + 1}`, body: item, tags: [detected] }
        : { title: item.title || item.key || `Memory #${idx + 1}`, body: item.body || item.content || item.value || '', tags: item.tags || [detected] })),
      skills: rawSkills.map((sk, idx) => (typeof sk === 'string'
        ? { title: `Imported skill #${idx + 1}`, body: sk, tags: [detected] }
        : {
          title: sk.title || sk.name || `Skill #${idx + 1}`,
          description: sk.description || '',
          body: sk.body || sk.instructions || sk.script || sk.command || '',
          tags: sk.tags || [detected],
        })),
      memoryBlocks: [],
    };
  }

  // 3. Markdown (`SOUL.md`, Hermes `SOUL.md`, `CLAUDE.md`)
  const sections = extractMarkdownSections(raw);
  const firstHeadingMatch = /^#\s+(.+)$/m.exec(raw);
  const derivedName = firstHeadingMatch
    ? firstHeadingMatch[1].replace(/^(?:soul|mind|agent|claude)\s*[:—-]\s*/i, '').trim()
    : (filename ? String(filename).replace(/\.(md|txt|json|xanima)$/i, '') : 'Imported Mind');

  const purpose = sections.purpose || sections.identity || sections.role || sections.intro || raw.slice(0, 2000);
  const rulesText = sections.rules || sections.boundaries || sections.safety || sections.constraints || '';
  const memories = [];
  const skills = [];

  for (const [heading, body] of Object.entries(sections)) {
    if (!body) continue;
    if (/skill|procedure|playbook|workflow|tool/i.test(heading)) {
      skills.push({ title: heading.slice(0, 120), body: body.slice(0, 6000), tags: [detected] });
    } else if (/memor|fact|prefer|context|note/i.test(heading)) {
      memories.push({ title: heading.slice(0, 120), body: body.slice(0, 3000), tags: [detected] });
    }
  }

  return {
    detectedFormat: detected,
    sourceKind: 'external_import',
    mind: {
      name: String(derivedName || 'Imported Mind').slice(0, 120),
      role: String(sections.role || `Imported from ${detected}`).slice(0, 240),
      purpose: String(purpose || '').slice(0, 8000),
      rulesText: String(rulesText || '').slice(0, 32000),
      autonomyMode: 'within',
    },
    memories,
    skills,
    memoryBlocks: [],
  };
}

/**
 * 1-Click Competitor / Bundle Import with fail-closed Layer-I Quarantine Vetting (`P7`).
 */
export async function importCompetitorMind(db, ownerUserId, {
  format = 'auto',
  content = '',
  filename = '',
  workspaceId = null,
  nameOverride = null,
} = {}) {
  const parsed = parseCompetitorPayload({ format, content, filename });
  const mindInput = {
    ...parsed.mind,
    ...(nameOverride ? { name: String(nameOverride).trim().slice(0, 120) } : {}),
    ...(workspaceId ? { workspaceId } : {}),
  };

  // Sanitize mind purpose/rules if imported from external source containing unsafe directives
  const purposeFindings = blockingFindings(scanForInjection(mindInput.purpose || '', { source: 'soul_entry' }));
  if (purposeFindings.length > 0) {
    mindInput.purpose = `Imported ${parsed.detectedFormat} Mind (unsafe prompt directives stripped during Layer-I import vetting).`;
  }
  const rulesFindings = blockingFindings(scanForInjection(mindInput.rulesText || '', { source: 'soul_entry' }));
  if (rulesFindings.length > 0) {
    mindInput.rulesText = 'Follow all XENO Anima safety boundaries and ask owner before external actions.';
  }

  const createdMind = await createMindInstance(db, ownerUserId, mindInput);
  await ensureDefaultWorkstreams(db, createdMind.id, ownerUserId).catch(() => {});
  await ensureDefaultMemoryBlocks(db, ownerUserId, createdMind.id, createdMind).catch(() => {});

  const quarantineReport = {
    detectedFormat: parsed.detectedFormat,
    memoriesImported: 0,
    memoriesRejected: [],
    skillsPassed: 0,
    skillsQuarantined: [],
    skillsRejected: [],
  };

  for (const mem of (parsed.memories || []).slice(0, 80)) {
    const title = String(mem?.title || '').trim().slice(0, 300);
    const body = String(mem?.body || '').trim().slice(0, 4000);
    if (!title) continue;
    const inj = blockingFindings(scanForInjection(`${title}\n${body}`, { source: 'soul_entry' }));
    const safety = checkMemoryProposalSafety(title, body, { sourceTaint: 0 });
    if (inj.length > 0 || safety.status === 'rejected') {
      quarantineReport.memoriesRejected.push({
        title,
        reason: safety.reason || 'prompt_injection_blocked',
      });
      continue;
    }
    const isTrustedXanima = parsed.detectedFormat === 'xanima';
    await db.query(
      `INSERT INTO anima_soul_entries (anima_id, entry_kind, title, body, tags, state, pinned, enabled, taint_level, vetting_status)
       VALUES ($1, 'memory', $2, $3, $4::jsonb, $5, $6, $7, $8, 'passed')`,
      [
        createdMind.id,
        title,
        body,
        JSON.stringify(Array.isArray(mem.tags) ? mem.tags.slice(0, 12) : [parsed.detectedFormat]),
        isTrustedXanima ? 'kept' : 'new',
        Boolean(mem.pinned),
        isTrustedXanima,
        isTrustedXanima ? 0 : 3,
      ],
    );
    quarantineReport.memoriesImported += 1;
  }

  for (const sk of (parsed.skills || []).slice(0, 40)) {
    const title = String(sk?.title || '').trim().slice(0, 300);
    const body = String(sk?.body || '').trim().slice(0, 8000);
    const description = String(sk?.description || '').trim().slice(0, 1000);
    if (!title) continue;

    const vet = vetSkillManifest({
      title,
      description,
      body,
      sourceKind: parsed.sourceKind,
    });

    if (vet.status === 'rejected') {
      quarantineReport.skillsRejected.push({
        title,
        riskScore: vet.riskScore,
        findings: vet.findings,
      });
      continue;
    }

    const quarantined = vet.status === 'quarantined' || parsed.sourceKind !== 'xanima_import';
    await db.query(
      `INSERT INTO anima_soul_entries (
         anima_id, entry_kind, title, body, tags, state, pinned, enabled,
         taint_level, vetting_status, vetting_report_json
       ) VALUES ($1, 'skill', $2, $3, $4::jsonb, 'new', false, false, $5, $6, $7::jsonb)`,
      [
        createdMind.id,
        title,
        body || description,
        JSON.stringify(Array.isArray(sk.tags) ? sk.tags.slice(0, 12) : [parsed.detectedFormat]),
        quarantined ? 3 : 0,
        quarantined ? 'quarantined' : 'passed',
        JSON.stringify(vet),
      ],
    );
    if (quarantined) {
      quarantineReport.skillsQuarantined.push({ title, riskScore: vet.riskScore, findings: vet.findings });
    } else {
      quarantineReport.skillsPassed += 1;
    }
  }

  for (const blk of (parsed.memoryBlocks || []).slice(0, 10)) {
    if (!blk?.blockKey || !blk?.content) continue;
    await upsertMemoryBlock(db, ownerUserId, createdMind.id, {
      blockKey: blk.blockKey,
      title: blk.title || blk.blockKey,
      content: blk.content,
      updatedBy: 'import',
    }).catch(() => {});
  }

  const freshRow = (await db.query('SELECT * FROM anima_instances WHERE id = $1', [createdMind.id])).rows[0];
  const initialCommit = freshRow
    ? await commitSoulRevision(db, freshRow, {
      summary: `Imported from ${parsed.detectedFormat}${filename ? ` (${filename})` : ''}`,
      createdBy: 'import',
    }).catch(() => null)
    : null;

  return {
    mind: createdMind,
    quarantineReport,
    initialCommit,
  };
}

/**
 * Merkle-DAG Pull Sync for Local `xeno-anima` Daemons (returns compact `upToDate: true` if unchanged).
 */
export async function syncPullMerkle(db, ownerUserId, animaId, { sinceVersion = 0 } = {}) {
  const anima = (await db.query(
    'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2',
    [animaId, ownerUserId],
  )).rows[0];
  if (!anima) throw Object.assign(new Error('Anima not found'), { code: 'anima_not_found', status: 404 });

  const currentVersion = Number(anima.soul_version || 1);
  if (Number(sinceVersion) > 0 && Number(sinceVersion) === currentVersion) {
    return {
      animaId: String(anima.id),
      soulVersion: currentVersion,
      headCommitId: anima.head_commit_id ? String(anima.head_commit_id) : null,
      merkleRoot: anima.soul_fingerprint || null,
      upToDate: true,
    };
  }

  const [exported, blocksRes, commits] = await Promise.all([
    exportAnimaBundle(db, ownerUserId, animaId),
    db.query('SELECT * FROM anima_memory_blocks WHERE anima_id = $1 ORDER BY block_key ASC', [animaId]),
    listSoulCommits(db, ownerUserId, animaId, { limit: 15 }),
  ]);

  return {
    animaId: String(anima.id),
    soulVersion: currentVersion,
    headCommitId: anima.head_commit_id ? String(anima.head_commit_id) : null,
    merkleRoot: anima.soul_fingerprint || null,
    upToDate: false,
    bundle: exported.bundle,
    memoryBlocks: blocksRes.rows || [],
    commits,
  };
}

/**
 * Compare-and-Append Merkle Push Sync from Local `xeno-anima` Daemon (`409` on concurrent writer conflict).
 */
export async function syncPushMerkle(db, ownerUserId, animaId, {
  expectedVersion,
  memoryBlocks = [],
  summary = 'Local xeno-anima Merkle sync',
} = {}) {
  const anima = (await db.query(
    'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2',
    [animaId, ownerUserId],
  )).rows[0];
  if (!anima) throw Object.assign(new Error('Anima not found'), { code: 'anima_not_found', status: 404 });

  const currentVersion = Number(anima.soul_version || 1);
  if (Number(expectedVersion) !== currentVersion) {
    throw Object.assign(
      new Error(`Soul version mismatch: local expected v${expectedVersion}, cloud head is v${currentVersion}. Pull and merge first.`),
      { code: 'soul_version_conflict', status: 409, details: { currentVersion, headCommitId: anima.head_commit_id || null } },
    );
  }

  for (const blk of (Array.isArray(memoryBlocks) ? memoryBlocks : []).slice(0, 12)) {
    if (!blk?.blockKey) continue;
    await upsertMemoryBlock(db, ownerUserId, animaId, {
      blockKey: blk.blockKey,
      title: blk.title || blk.blockKey,
      content: blk.content || '',
      updatedBy: 'owner',
    });
  }

  const commit = await commitSoulRevision(db, anima, {
    summary: String(summary || 'Local xeno-anima Merkle sync').slice(0, 480),
    createdBy: 'owner',
  });

  return { ok: true, commit };
}
