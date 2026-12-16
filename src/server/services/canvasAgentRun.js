/**
 * Canvas AI Agent Node Execution — runs a real AI turn inside a Canvas graph using ALL wired
 * upstream nodes as structured context (Notes, Tasks, Docs, Media prompts, 3D Director scenes,
 * Projects, Divisions, Objectives, Runs, Tenets, and prior Agent nodes).
 *
 * When the user selects a connected ACP bridge (`acp::...`), the client executes directly over
 * `/api/account/acp/turns` using the exact same upstream context packet. When using platform
 * inference, this service executes via `xenoChatCompletion` (`src/server/utils/xenoChat.js`).
 */
import * as canvases from './canvases.js';
import { xenoChatCompletion, xenoModelCatalog, classifyUpstreamError } from '../utils/xenoChat.js';

const SYSTEM_BY_MODE = {
  markdown: 'You are an expert AI agent operating inside XENO Canvas. Use the wired upstream canvas nodes as ground-truth context and respond concisely in clean Markdown.',
  prompt: 'You are a master creative director and prompt engineer inside XENO Canvas. Synthesize the wired upstream nodes into ONE rich, production-ready generation prompt for an image or video generator. Output ONLY the final prompt text with zero preamble.',
  storyboard: 'You are a film director working inside XENO Canvas. Turn the wired upstream brief/assets into a crisp numbered shot-by-shot storyboard (Shot #, Framing/Lens, Action, Lighting, Duration) in clean Markdown.',
  task: 'You are a senior product engineer inside XENO Canvas. Synthesize the wired upstream nodes into a crisp actionable task specification (Title, Objective, Acceptance Criteria, Next Steps) in Markdown.',
};

const NON_TEXT_RE = /(meshy|veo|omni|image|sunburst|flare|banana|audio|music|tts|whisper|embed|moderation)/i;

/** Collect all upstream nodes wired into `nodeId` (expanding wired #Frame / group containers). */
export function collectUpstreamContext(canvas, nodeId) {
  const nodes = canvas?.content?.nodes || [];
  const edges = canvas?.content?.edges || [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const seen = new Set();
  const blocks = [];

  const describeNode = (n) => {
    if (!n || seen.has(n.id) || n.id === nodeId) return;
    seen.add(n.id);
    if (n.type === 'text') {
      blocks.push(`[Note]\n${String(n.text || '').trim()}`);
    } else if (n.type === 'agent') {
      const a = n.agent || {};
      const body = a.output || a.prompt || '';
      if (body.trim()) blocks.push(`[Agent: ${a.label || 'AI Agent'}]\n${body.trim()}`);
    } else if (n.type === 'media') {
      const m = n.media || {};
      blocks.push(`[Media (${m.kind || 'image'}): ${m.label || 'Media'}]\nModel: ${m.model || 'default'} | Ratio: ${m.ratio || '16:9'}\nPrompt: ${m.prompt || '(none)'}`);
    } else if (n.type === 'director3d') {
      const s = n.scene3d || {};
      const chars = (s.characters || []).map((c) => `${c.name} (${c.preset}, pose=${c.pose}, pos=${(c.position || []).join(',')})`).join('; ');
      const objs = (s.objects || []).map((o) => `${o.name} (${o.preset})`).join('; ');
      blocks.push(`[3D Director Scene: ${s.label || '3D Director'}]\nCameras: ${(s.cameras || []).length} | Characters: ${chars || 'none'} | Props: ${objs || 'none'} | Duration: ${s.duration || 5}s`);
    } else if (n.type === 'timeline') {
      const t = n.timeline || {};
      const clips = (t.clips || []).map((c) => `${c.name} (${c.kind}, ${c.trimOut - c.trimIn}s)`).join(', ');
      const texts = (t.texts || []).map((x) => `"${x.text}"`).join(', ');
      blocks.push(`[Timeline: ${t.label || 'Timeline'}]\nRatio: ${t.ratio || '16:9'} | Clips: ${clips || 'none'} | Text overlays: ${texts || 'none'}`);
    } else if (n.type === 'link') {
      blocks.push(`[Link]\n${n.url}`);
    } else if (n.type === 'xeno-ref') {
      const k = n.ref?.kind, id = n.ref?.id;
      if (k === 'task') {
        const t = canvas.records?.tasks?.[id];
        blocks.push(`[Task ${id}]\nTitle: ${t?.title || '(private)'}\nStatus: ${t?.status || 'unknown'}\nPriority: ${t?.priority || ''}`);
      } else if (k === 'file') {
        const f = canvas.records?.files?.[id];
        blocks.push(`[File: ${f?.name || id}]\nType: ${f?.type || 'unknown'}`);
      } else if (k === 'chat') {
        const c = canvas.records?.chats?.[id];
        blocks.push(`[Chat: ${c?.title || id}]`);
      } else if (k === 'tenet') {
        const tn = canvas.records?.tenets?.[id];
        blocks.push(`[Corpus Tenet: ${tn?.title || id}]\nVerdict: ${tn?.verdict || 'unknown'}`);
      } else if (k && id) {
        const rec = canvas.records?.[k + 's']?.[id];
        blocks.push(`[${k}: ${rec?.name || rec?.title || id}]`);
      }
    }
  };

  for (const e of edges) {
    if (e.toNode !== nodeId) continue;
    const src = byId.get(e.fromNode);
    if (!src) continue;
    if (src.type === 'frame' || src.type === 'group') {
      for (const child of nodes) {
        if (child.id !== src.id && child.type !== 'frame' && child.type !== 'group' &&
            child.x >= src.x - 8 && child.y >= src.y - 8 &&
            child.x + child.width <= src.x + src.width + 8 && child.y + child.height <= src.y + src.height + 8) {
          describeNode(child);
        }
      }
    } else {
      describeNode(src);
    }
  }
  return blocks;
}

async function pickDefaultTextModel() {
  try {
    const raw = await xenoModelCatalog();
    const list = Array.isArray(raw) ? raw : [];
    const preferred = ['deepseek-v4.1-flash', 'grok-4.5-high-fast', 'grok-4.5', 'gpt-6-astra', 'grok-4.6'];
    for (const id of preferred) {
      if (list.some((m) => m.id === id && m.available !== false && m.enabled !== false)) return id;
    }
    const fallback = list.find((m) => m.available !== false && m.enabled !== false && (!m.execution?.endpoint || m.execution.endpoint === '/v1/chat/completions') && !NON_TEXT_RE.test(m.id));
    if (fallback) return fallback.id;
  } catch {}
  return 'deepseek-v4.1-flash';
}

export async function listCanvasTextModels() {
  try {
    const raw = await xenoModelCatalog();
    const list = Array.isArray(raw) ? raw : [];
    return list
      .filter((m) => m.available !== false && m.enabled !== false && (!m.execution?.endpoint || m.execution.endpoint === '/v1/chat/completions') && !NON_TEXT_RE.test(m.id))
      .slice(0, 24)
      .map((m) => ({ id: m.id, name: m.display_name || m.name || m.id }));
  } catch {
    return [];
  }
}

export async function runCanvasAgent(db, me, canvasId, { nodeId = null, prompt = '', model = '', mode = 'markdown' } = {}) {
  const cv = await canvases.getCanvas(db, me, canvasId);
  if (!cv.can?.edit) throw new canvases.CanvasError('Only canvas editors can run canvas agents', 'forbidden', 403);
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) throw new canvases.CanvasError('Write an instruction for the agent before running', 'empty_prompt', 400);
  if (cleanPrompt.length > 16000) throw new canvases.CanvasError('Prompt is too long (max 16,000 characters)', 'prompt_too_long', 400);

  const safeMode = SYSTEM_BY_MODE[mode] ? mode : 'markdown';
  const contextBlocks = nodeId ? collectUpstreamContext(cv, String(nodeId)) : [];
  const chosenModel = String(model || '').trim() || await pickDefaultTextModel();

  const userContent = contextBlocks.length
    ? `Wired Canvas Upstream Context (${contextBlocks.length} node${contextBlocks.length === 1 ? '' : 's'}):\n\n${contextBlocks.join('\n\n---\n\n')}\n\n---\nInstruction:\n${cleanPrompt}`
    : cleanPrompt;

  try {
    const completion = await xenoChatCompletion({
      model: chosenModel,
      messages: [
        { role: 'system', content: SYSTEM_BY_MODE[safeMode] },
        { role: 'user', content: userContent.slice(0, 48000) },
      ],
      temperature: safeMode === 'task' ? 0.3 : 0.7,
      max_tokens: 1400,
    });
    const output = String(completion?.choices?.[0]?.message?.content || '').trim();
    if (!output) throw new canvases.CanvasError('The model returned an empty response', 'empty_output', 502);
    return {
      output,
      model: completion?.model || chosenModel,
      usage: completion?.usage || null,
      wiredCount: contextBlocks.length,
      ranAt: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof canvases.CanvasError) throw err;
    const mapped = classifyUpstreamError(err);
    if (mapped) throw new canvases.CanvasError(mapped.body.message, mapped.body.error, mapped.status);
    throw new canvases.CanvasError(err?.message || 'Canvas agent run failed', 'agent_run_failed', err?.http || 502);
  }
}
