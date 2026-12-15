/**
 * agentMind.js — an agent's identity as an Anima Mind (docs/AGENT-IDENTITY-SKILLS-CORPUS.md D1).
 *
 * The persona lives in the agent's version (`persona: { role, body }`, workforceAgentRevision.js); this module turns it
 * into and out of a `mind.xeno`, Anima's own file format, with Anima's own parser, serializer and injection scanner —
 * never copies of them. So a Mind written in Anima becomes a XENO agent, and an agent can be taken into Anima.
 *
 *   exportMind  → the agent as mind.xeno text (its current persona; Anima's default body when it has none)
 *   importMind  → validate + scan a mind.xeno, then save its role and body as the agent's next version
 *   briefOf     → exactly what the agent is told before any task: who it is, how to work, its own instructions
 */
import { MIND_FORMAT_VERSION, createMind, serializeMind, validateMindText, scanMind, blockingFindings, formatFinding } from '@xenosystem/anima-mind';
import * as agents from './platformAgents.js';
import { guidanceFor } from './agentGuidance.js';
import { parseMindStudioConfig } from './agentDefinitionSchema.js';

export class MindError extends Error { constructor(message, code, status = 400, details) { super(message); this.name = 'MindError'; this.code = code; this.status = status; this.details = details; } }

const slug = (s) => String(s || 'agent').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'agent';
const STUDIO_BLOCK_RE = /\r?\n*```xeno-agent-config\r?\n([\s\S]*?)\r?\n```\s*$/;

function buildExportStudioConfig(a) {
  const cfg = { schemaVersion: 1 };
  let hasAny = false;
  if (a.specialty) { cfg.specialty = a.specialty; hasAny = true; }
  if (a.runtime && typeof a.runtime === 'object' && Object.keys(a.runtime).length) {
    const rt = { ...a.runtime };
    delete rt.acpBridgeId; // PC-specific pairing UUID never exports inside a portable .mind.xeno
    if (Object.keys(rt).length) { cfg.runtime = rt; hasAny = true; }
  }
  if (Array.isArray(a.plugins) && a.plugins.length) { cfg.plugins = a.plugins; hasAny = true; }
  if (a.mcpPolicy && a.mcpPolicy !== 'inherit-app') { cfg.mcpPolicy = a.mcpPolicy; hasAny = true; }
  if (Array.isArray(a.mcpServers) && a.mcpServers.length) { cfg.mcpServers = a.mcpServers; hasAny = true; }
  if (Array.isArray(a.workspaces) && a.workspaces.length) { cfg.workspaces = a.workspaces; hasAny = true; }
  if (a.guidance && typeof a.guidance === 'object' && Object.keys(a.guidance).length) { cfg.guidance = a.guidance; hasAny = true; }
  if (Array.isArray(a.hooks) && a.hooks.length) { cfg.hooks = a.hooks; hasAny = true; }
  return hasAny ? cfg : null;
}

export async function exportMind(db, me, publicId) {
  const a = await agents.get(db, me, publicId);
  const base = createMind({ id: slug(a.name), name: a.name, role: (a.persona && a.persona.role) || a.description || undefined });
  const baseBody = (a.persona && a.persona.body ? a.persona.body : base.body.raw).trimEnd();
  const studioConfig = buildExportStudioConfig(a);
  const raw = studioConfig
    ? `${baseBody}\n\n\`\`\`xeno-agent-config\n${JSON.stringify(studioConfig, null, 2)}\n\`\`\``
    : baseBody;
  return {
    filename: `${slug(a.name)}.mind.xeno`,
    text: serializeMind({ manifest: { ...base.manifest, xeno_mind_version: MIND_FORMAT_VERSION }, body: { raw, sections: [] } }),
    studioConfig,
  };
}

export async function importMind(db, me, publicId, text) {
  if (typeof text !== 'string' || !text.trim()) throw new MindError('Paste or upload a mind.xeno', 'mind_required');
  if (text.length > 64 * 1024) throw new MindError('A mind.xeno is at most 64 KB', 'mind_too_large');
  const v = validateMindText(text);
  if (!v.ok) throw new MindError('This is not a valid mind.xeno', 'invalid_mind', 400, v.errors.map((e) => String(e.message || e.path || e)).slice(0, 10));
  // a Mind someone else wrote is untrusted text that becomes a system prompt: refuse what Anima itself would refuse
  const blocking = blockingFindings(scanMind(v.mind));
  if (blocking.length) throw new MindError('This Mind contains instructions that try to take over the agent, so it was not imported', 'mind_unsafe', 422, blocking.slice(0, 5).map(formatFinding));

  let bodyRaw = v.mind.body.raw;
  let studioPatch = {};
  const match = STUDIO_BLOCK_RE.exec(bodyRaw);
  if (match) {
    bodyRaw = bodyRaw.slice(0, match.index).trimEnd();
    let parsedJson;
    try { parsedJson = JSON.parse(match[1]); }
    catch { throw new MindError('The embedded xeno-agent-config block is not valid JSON', 'invalid_mind', 400); }
    studioPatch = parseMindStudioConfig(parsedJson, {
      sanitizeForImport: true, // D7: imported run-script hooks forced enabled: false; acpBridgeId stripped
      fail: (_code, reason) => { throw new MindError(`The embedded xeno-agent-config block is not valid (${reason})`, 'invalid_mind', 400); },
    });
  }

  return agents.update(db, me, publicId, {
    persona: { role: v.mind.manifest.role || '', body: bodyRaw },
    ...studioPatch,
  });
}

/** What the agent is told before any particular task. A task adds its project's and area's instructions to this. */
export async function briefOf(db, me, publicId) {
  const a = await agents.get(db, me, publicId);
  const g = await guidanceFor(db, {}, a.userId);
  return { layers: g.layers, text: g.text };
}
