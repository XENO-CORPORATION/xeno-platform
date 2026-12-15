/**
 * Read the chat SSE stream.
 *
 * The server (`POST /api/ai/chat/stream`) emits newline-delimited `data:` frames carrying
 * the normalized events below. This turns that byte stream into typed events, and nothing
 * else — no React, no fetch, no state — so the parsing can be tested without a browser.
 *
 * ## The event vocabulary, and where it comes from
 *
 * Checked against how Anthropic, OpenAI and Gemini stream a hosted search (2026-09-14).
 * They differ in naming and agree on the architecture: the search happens inside ONE
 * streamed response and its phases are typed events beside the text. The rule they all
 * encode is that a search is a phase transition the user can SEE — query before results,
 * results before prose — rather than a silent pause the client has to guess at.
 *
 *   delta          assistant text, as it is written
 *   reasoning      thinking, when the model streams it
 *   search_start   the QUERY, emitted before the search runs
 *   search_result  what came back (count + sources)
 *   search_error   a search that failed — reported, never fatal
 *   sources        the deduped citations for the whole turn
 *   tool_use       how many searches/iterations, and whether the budget ran out
 *   usage          tokens + credits settled
 *   error          the turn failed
 *   done           end of turn
 *
 * ## 🔴 Two parsing traps this exists to get right
 *
 * 1. A `data:` frame can be SPLIT ACROSS CHUNKS. `fetch`'s reader hands back arbitrary
 *    byte boundaries, not lines, so a frame may arrive as `data: {"ty` + `pe":"delta"…}`.
 *    Parsing per chunk drops those frames — visibly, as missing words in the answer. The
 *    buffer here only ever consumes up to the last newline it has actually seen.
 *
 * 2. A multi-byte UTF-8 character can straddle a chunk boundary. `TextDecoder` is created
 *    ONCE and used with `{ stream: true }` so it holds the partial sequence; decoding each
 *    chunk independently turns any emoji or accented character unlucky enough to land on a
 *    boundary into U+FFFD. That is the same class of bug as the base64 chunk issue in
 *    xeno-use's exec stream, one layer up.
 */

/** An image the chat's generate_image tool made — a library asset, never inline bytes. */
export interface ChatGeneratedImage {
  id: string;
  contentUrl: string;
  prompt: string;
  aspectRatio: string;
  model?: string;
  width?: number;
  height?: number;
  /** The image call's own tokens, as the gateway reported them — shown in the message's info row. */
  usage?: { input: number; output: number; total: number };
  /**
   * A WebP of the same bytes, on the live `image_result` frame ONLY — never on the stored message.
   * The library copy is quarantined until its malware scan passes, and this is what the person who
   * asked sees in the meantime.
   */
  previewUrl?: string;
}

import type { Generation } from '@/lib/generations';

export const ACP_TURNS_ENDPOINT = '/api/account/acp-bridges/turns';

function parseAcpModelId(raw: string | null | undefined): {
  bridgeId: string;
  providerId: string;
  modelId: string | null;
} | null {
  if (typeof raw !== 'string' || !raw.startsWith('acp::')) return null;
  const parts = raw.slice(5).split('::');
  if (parts.length < 2 || !parts[0] || !parts[1]) return null;
  return {
    bridgeId: parts[0],
    providerId: parts[1],
    modelId: parts.slice(2).join('::') || null,
  };
}
export type ChatStreamEvent =
  | { type: 'generation_proposal'; index?: number; generation: Generation }
  | { type: 'delta'; text: string }
  | { type: 'reasoning'; text: string }
  | { type: 'search_start'; query: string; iteration: number }
  | { type: 'search_result'; query: string; count: number; sources: Array<{ url: string; title: string }> }
  | { type: 'search_error'; query: string; code: string; message: string }
  // generate_image (2026-09-26): the shape first, so the placeholder is the right size; then the
  // stored library asset, or a failure the turn reports rather than a placeholder that vanishes.
  | { type: 'image_start'; index: number; prompt: string; aspectRatio: string; edit?: boolean }
  | { type: 'image_result'; index: number; image: ChatGeneratedImage; creditsCharged?: number }
  | { type: 'image_error'; index: number; code: string; message: string }
  // run_code (2026-09-27): the source and language first (the block shows the code before the wait),
  // then the completed run — its exit, output and produced files — or a failure the turn reports.
  | { type: 'code_start'; index: number; language: string; code: string }
  | { type: 'code_result'; index: number; status: string; exitCode: number | null; stdout: string; stderr: string; files?: Array<{ path: string; size?: number }>; libraryAssets?: Array<{ path: string; assetId: string }>; creditsCharged?: number; filesTruncated?: boolean }
  | { type: 'code_error'; index: number; message: string }
  // browser (2026-10-17): a step in the person's own browser through XENO Extension — the step first, then
  // "waiting for approval" while the person decides in that browser, then a one-line outcome or a refusal.
  | { type: 'browser_start'; index: number; tool: string; browser?: string | null; args?: Record<string, unknown> }
  | { type: 'browser_state'; index: number; state: string }
  | { type: 'browser_result'; index: number; summary: string }
  | { type: 'browser_error'; index: number; code: string; message: string }
  // personal ACP bridge (2026-12-14): direct UI or delegated subagent step on the user's own local harness (€0 credits)
  | { type: 'acp_start'; index: number; providerId: string; task: string }
  | { type: 'acp_state'; index: number; event: Record<string, unknown> }
  | { type: 'acp_result'; index: number; providerId: string; bridgeLabel?: string; summary: string }
  | { type: 'acp_error'; index: number; code: string; message: string }
  | { type: 'acp_permission_request'; turnId: string; permissionId: string; title?: string; description?: string; options?: Array<{ id?: string; label?: string }> }
  // ask_user (2026-10-02): the turn ENDS on a question; the composer shows it as a panel and the
  // person's answer is their next message (chatAskUserTool.js on the server).
  | { type: 'ask_user'; toolCallId: string | null; question: string; options: string[]; multiple: boolean }
  | { type: 'sources'; sources: Array<{ url: string; title: string }> }
  | { type: 'tool_use'; searches: number; images?: number; iterations: number; cappedOut: boolean }
  | { type: 'usage'; input: number; output: number; total: number; creditsSettled: number; upstreamCalls?: number }
  | { type: 'error'; error: string; message: string }
  | { type: 'done' };

/**
 * Turn a `fetch` response body into typed events.
 *
 * Yields rather than calling back so the consumer controls back-pressure: an `await` in the
 * loop body pauses reading, instead of React state updates queueing up unboundedly behind a
 * fast stream.
 */
export async function* readChatStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  // ONE decoder for the whole stream — see trap 2 above.
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline: number;
      // Only consume complete lines; a trailing partial frame stays in the buffer for the
      // next chunk to finish (trap 1).
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') return; // the OpenAI-compatible sentinel closes the stream
        let event: ChatStreamEvent;
        try {
          event = JSON.parse(payload) as ChatStreamEvent;
        } catch {
          continue; // a frame we cannot read is skipped, never fatal
        }
        yield event;
        if (event.type === 'done') return;
      }
    }
  } finally {
    // Releasing the lock lets the caller abort without the body staying pinned.
    try { reader.releaseLock(); } catch { /* already released */ }
  }
}

/**
 * What the UI shows while a turn is running.
 *
 * Kept as a plain reducer so the "what should be on screen right now" question has one
 * answer, testable without rendering anything.
 */
export interface ChatStreamState {
  text: string;
  reasoning: string;
  /** The search currently running, if any — this is what makes a wait legible. */
  activeSearch: string | null;
  searches: Array<{ query: string; count: number; failed?: boolean }>;
  sources: Array<{ url: string; title: string }>;
  cappedOut: boolean;
  error: string | null;
  done: boolean;
  usage: { input: number; output: number; total: number; creditsSettled: number } | null;
}

export const initialChatStreamState = (): ChatStreamState => ({
  text: '',
  reasoning: '',
  activeSearch: null,
  searches: [],
  sources: [],
  cappedOut: false,
  error: null,
  done: false,
  usage: null,
});

/** Fold one event into the visible state. Pure: same input, same output, no side effects. */
export function applyChatStreamEvent(
  state: ChatStreamState,
  event: ChatStreamEvent,
): ChatStreamState {
  switch (event.type) {
    case 'delta':
      return { ...state, text: state.text + event.text };
    case 'reasoning':
      return { ...state, reasoning: state.reasoning + event.text };
    case 'search_start':
      // Shown immediately, and cleared by the matching result/error below. If this were
      // set after the search resolved it would never be visible, which is the whole point.
      return { ...state, activeSearch: event.query };
    case 'search_result':
      return {
        ...state,
        activeSearch: null,
        searches: [...state.searches, { query: event.query, count: event.count }],
        // Deduped by url: the same source legitimately appears across several searches in
        // one turn, and listing it twice reads as a bug.
        sources: mergeSources(state.sources, event.sources),
      };
    case 'search_error':
      return {
        ...state,
        activeSearch: null,
        searches: [...state.searches, { query: event.query, count: 0, failed: true }],
      };
    case 'sources':
      return { ...state, sources: mergeSources(state.sources, event.sources) };
    case 'tool_use':
      return { ...state, cappedOut: event.cappedOut };
    case 'usage':
      return {
        ...state,
        usage: {
          input: event.input,
          output: event.output,
          total: event.total,
          creditsSettled: event.creditsSettled,
        },
      };
    case 'error':
      // Terminal, and it keeps whatever text already arrived: a turn that failed halfway
      // still wrote real words, and discarding them loses work the user was billed for.
      return { ...state, error: event.message || 'The response failed.', activeSearch: null, done: true };
    case 'done':
      return { ...state, done: true, activeSearch: null };
    default:
      return state;
  }
}

/**
 * Which endpoint serves this turn.
 *
 * 🔴 The two routes are NOT interchangeable, and the split is not arbitrary.
 *
 * `/api/ai/chat/stream` serves a CHAT TURN: text, tools, project grounding, citations. It
 * streams tokens and emits a terminal `result` frame carrying the same fields the other
 * route returns, built by the same six shared modules.
 *
 * `/api/chat/generate` keeps the tasks that are NOT chat turns. `task: 'image'` is a
 * self-contained handler — it writes a file to disk, registers a library item and logs
 * credits, then returns before the chat path runs at all. `refine_image_prompt` is a
 * one-shot transformation whose reply is a prompt, not an answer. Neither produces an
 * assistant message, and both return fields (`libraryItemId`, `libraryContentUrl`,
 * `refinedPromptText`) that a chat turn cannot.
 *
 * ⚠️ Routing by task rather than by capability is deliberate. "Does this turn need
 * streaming?" is a judgement that would drift; "is this an image task?" is a fact on the
 * request. A wrong answer here sends an image generation to a route that cannot persist it.
 */
export type ChatTask = 'image' | 'refine_image_prompt' | undefined;

export const CHAT_STREAM_ENDPOINT = '/api/ai/chat/stream';

/** Build the Direct ACP UI turn body for `/api/account/acp-bridges/turns` (0 XENO credits, never raw proxy). */
export function acpTurnRequestBody(payload: Record<string, any>): Record<string, any> {
  const parsed = parseAcpModelId(payload.selectedModelId);
  if (!parsed) throw new Error('Invalid personal ACP agent selection.');
  const rawMessages: Array<{ role?: string; content?: unknown; parts?: unknown }> = Array.isArray(payload.messages)
    ? payload.messages
    : [];
  const textOf = (msg: { content?: unknown; parts?: unknown }): string => {
    const chunks: string[] = [];
    const collectPart = (p: any) => {
      if (!p) return;
      if (typeof p === 'string') {
        if (p.trim()) chunks.push(p);
        return;
      }
      if (typeof p.text === 'string' && p.text.trim()) {
        chunks.push(p.text);
        return;
      }
      if (p.type === 'file' && p.data_type === 'text' && typeof p.data === 'string' && p.data.trim()) {
        chunks.push(`[Attached file: ${p.name || 'file'}]\n${p.data}`);
      }
    };
    if (typeof msg.content === 'string') {
      if (msg.content.trim()) chunks.push(msg.content);
    } else if (Array.isArray(msg.content)) {
      msg.content.forEach(collectPart);
    }
    if (Array.isArray(msg.parts)) {
      msg.parts.forEach(collectPart);
    }
    return chunks.join('\n\n').trim();
  };
  const normalizeRole = (role?: string): 'user' | 'assistant' | null => {
    if (role === 'user') return 'user';
    if (role === 'assistant' || role === 'model' || role === 'ai') return 'assistant';
    return null;
  };
  const normalized = rawMessages
    .map((m) => {
      const role = m ? normalizeRole(m.role) : null;
      if (!role) return null;
      const content = textOf(m);
      return content ? { role, content } : null;
    })
    .filter((m): m is { role: 'user' | 'assistant'; content: string } => m !== null);
  const lastUserIdx = [...normalized].reverse().findIndex((m) => m.role === 'user');
  const activeIdx = lastUserIdx >= 0 ? normalized.length - 1 - lastUserIdx : normalized.length - 1;
  const prompt = activeIdx >= 0 ? normalized[activeIdx].content : '';
  const history = activeIdx > 0 ? normalized.slice(0, activeIdx) : [];

  return {
    bridgeId: parsed.bridgeId,
    providerId: parsed.providerId,
    modelId: parsed.modelId,
    executionMode: 'direct_ui',
    surface: 'chat',
    workspaceScope: 'platform_only',
    conversationId: payload.conversationId ?? null,
    projectId: payload.projectId ?? null,
    prompt,
    history,
  };
}

/**
 * Read a Direct ACP UI turn stream from `POST /api/account/acp-bridges/turns` and return the same
 * terminal payload shape as `readStreamedTurn`, so ChatWithLLM persists and renders it seamlessly.
 */
export async function readAcpStreamedTurn(
  response: Response,
  onProgress?: (event: ChatStreamEvent) => void,
): Promise<any> {
  if (!response.body) throw new Error('The ACP stream response had no body.');
  let assembledText = '';
  let assembledReasoning = '';
  let finalText: string | null = null;
  let failure: string | null = null;
  let activeTurnId = '';
  let bridgeLabel = '';
  let providerId = '';

  for await (const raw of readChatStream(response.body) as AsyncGenerator<any>) {
    switch (raw.type) {
      case 'acp_turn_started':
        activeTurnId = String(raw.turnId || '');
        bridgeLabel = String(raw.bridgeLabel || '');
        providerId = String(raw.providerId || '');
        break;
      case 'delta':
        if (typeof raw.text === 'string' && raw.text) {
          assembledText += raw.text;
          onProgress?.({ type: 'delta', text: raw.text });
        }
        break;
      case 'thought':
        if (typeof raw.text === 'string' && raw.text) {
          assembledReasoning += raw.text;
          onProgress?.({ type: 'reasoning', text: raw.text });
        }
        break;
      case 'tool_call':
      case 'tool_update': {
        const line = `\n[ACP · ${raw.title || raw.name || 'tool'}${raw.status ? ` (${raw.status})` : ''}]\n`;
        assembledReasoning += line;
        onProgress?.({ type: 'reasoning', text: line });
        break;
      }
      case 'permission_request':
        onProgress?.({
          type: 'acp_permission_request',
          turnId: String(raw.turnId || activeTurnId),
          permissionId: String(raw.permissionId || ''),
          title: typeof raw.title === 'string' ? raw.title : undefined,
          description: typeof raw.description === 'string' ? raw.description : undefined,
          options: Array.isArray(raw.options) ? raw.options : undefined,
        });
        break;
      case 'done':
        if (typeof raw.finalText === 'string' && raw.finalText.length > 0) {
          finalText = raw.finalText;
        }
        break;
      case 'error':
        failure = raw.message || raw.code || 'The personal ACP turn failed.';
        break;
      default:
        break;
    }
  }

  if (failure) throw new Error(failure);
  const content = finalText ?? assembledText;
  return {
    success: true,
    content,
    text: content,
    thinking: assembledReasoning || undefined,
    reasoning: assembledReasoning || undefined,
    reasoningProcessed: false,
    model: providerId || 'personal-acp',
    provider: bridgeLabel ? `${providerId} (${bridgeLabel})` : (providerId || 'personal-acp'),
    path: 'personal_acp',
    metered: false,
    creditsCharged: 0,
    turnId: activeTurnId || undefined,
  };
}

/**
 * @internal The endpoint `endpointForTask` returns for image tasks. Exported so the routing
 * test can assert WHERE an image task goes by name rather than re-typing the path — a test
 * that hardcodes the string would keep passing if this value changed, which is the one
 * mistake that matters here (an image generation routed to a route that cannot persist it).
 * No `src/` module imports it; the component only ever compares against CHAT_STREAM_ENDPOINT.
 */
export const CHAT_GENERATE_ENDPOINT = '/api/chat/generate';

export const endpointForTask = (task: ChatTask): string =>
  (task === 'image' || task === 'refine_image_prompt'
    ? CHAT_GENERATE_ENDPOINT
    : CHAT_STREAM_ENDPOINT);

/**
 * The streaming route's request shape.
 *
 * ⚠️ It takes `model`, not `selectedModelId`, and `reasoning`, not
 * `effectiveReasoningState` — the names differ because that route predates the chat client
 * and is also an API surface for callers sending OpenAI-shaped requests. Translating here,
 * in one place, is what keeps the component from carrying two payload shapes.
 */
export const streamRequestBody = (payload: Record<string, any>): Record<string, any> => ({
  model: payload.selectedModelId,
  messages: payload.messages,
  reasoning: payload.effectiveReasoningState,
  reasoningEffort: payload.reasoningEffort,
  systemPrompt: payload.systemPrompt,
  conversationId: payload.conversationId,
  projectId: payload.projectId,
  chatSurface: payload.chatSurface,
  supportsVision: payload.supportsVision === true,
  temperature: payload.temperature,
  max_tokens: payload.max_tokens,
  // What this client can render. The server offers ask_user ONLY to a client that lists it: a
  // client that cannot show the panel would get a turn that ends on a question nobody can see.
  clientCapabilities: ['ask_user', 'generation_proposal', 'browser'],
});

/**
 * Read `/api/chat/generate` when progress frames were requested.
 *
 * The route answers ONE of two ways, and this hides the difference from the caller:
 *   - plain JSON, when the server did not stream (an older build, or a turn with no tools)
 *   - SSE, where `search_start` frames arrive while the turn runs and the SAME response
 *     object the JSON path would have returned arrives last as a `result` frame
 *
 * 🔴 Returning the identical object in both cases is the whole design. `fetchAiResponse`
 * has ~400 lines of downstream handling keyed off that shape — reasoning, project sources,
 * images, usage — and a second, subtly different payload would fork all of it. Streaming
 * changes WHEN the caller learns things, never WHAT it gets.
 *
 * `onProgress` is fired for the phases that happen before the answer exists; it is the only
 * new information, and a caller that ignores it behaves exactly as before.
 */
export async function readGenerateResponse(
  response: Response,
  onProgress?: (event: ChatStreamEvent) => void,
): Promise<any> {
  const contentType = response.headers.get('content-type') || '';
  // The server only streams when it decided to; never assume from the request.
  if (!contentType.includes('text/event-stream') || !response.body) {
    return response.json();
  }

  let result: any = null;
  let failure: { code: string; message: string } | null = null;

  for await (const event of readNamedEvents(response.body)) {
    if (event.name === 'result') {
      result = event.data;
    } else if (event.name === 'error') {
      failure = { code: event.data?.code || 'generation_failed', message: event.data?.message || 'Generation failed.' };
    } else if (event.name === 'search_start') {
      onProgress?.({ type: 'search_start', query: event.data?.query, iteration: event.data?.iteration });
    } else if (event.name === 'delta') {
      /*
       * Assistant text, as it is written.
       *
       * ⚠️ The caller renders these incrementally, but the FINAL text always comes from the
       * `result` frame — never from accumulating deltas. A dropped frame (the server does not
       * block on back-pressure, deliberately, to avoid holding a credit hold open on a slow
       * client) would otherwise silently truncate the stored message. Deltas are for the eye;
       * the result is the record.
       */
      if (event.data?.text) onProgress?.({ type: 'delta', text: event.data.text });
    } else if (event.name === 'reasoning') {
      if (event.data?.text) onProgress?.({ type: 'reasoning', text: event.data.text });
    }
  }

  /*
   * An error frame becomes a thrown Error, so the caller's existing catch handles it — the
   * same path a non-200 already takes. A streamed failure arrives with HTTP 200 (the status
   * was fixed the moment the first frame went out), so without this it would read as success
   * with an empty body.
   */
  if (failure) throw new Error(failure.message);
  if (!result) throw new Error('The response ended before an answer arrived.');
  return result;
}

/**
 * Parse `event:` / `data:` framed SSE.
 *
 * Distinct from `readChatStream` above, which reads the bare `data:`-only shape the
 * inference stream uses. Same two byte-level traps apply and are handled identically: one
 * decoder for the whole stream, and only consume up to the last newline actually seen.
 */
async function* readNamedEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<{ name: string; data: any }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let name = 'message';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) { name = 'message'; continue; } // a blank line ends the event
        if (line.startsWith('event:')) { name = line.slice(6).trim(); continue; }
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') return;
        try {
          yield { name, data: JSON.parse(payload) };
        } catch {
          /* an unreadable frame is skipped, never fatal */
        }
      }
    }
  } finally {
    try { reader.releaseLock(); } catch { /* already released */ }
  }
}

/**
 * Read a turn from `/api/ai/chat/stream`.
 *
 * Returns the SAME object `/api/chat/generate` returns, so the ~400 downstream lines in
 * `fetchAiResponse` are untouched — they are keyed off that shape, and a second, subtly
 * different payload would fork all of it.
 *
 * ⚠️ This route frames differently from the other one: bare `data:` lines carrying a
 * `type`, rather than `event:`-named frames. Two readers, deliberately — guessing the
 * framing from the content is how a parser silently starts dropping a frame kind.
 *
 * 🔴 The final text comes from the `result` frame, never from accumulated deltas. The
 * server does not block on back-pressure (pausing the read would hold a credit hold open on
 * a slow client), so a dropped delta must not be able to truncate the stored message.
 * Deltas are for the eye; the result is the record.
 */
export async function readStreamedTurn(
  response: Response,
  onProgress?: (event: ChatStreamEvent) => void,
): Promise<any> {
  if (!response.body) throw new Error('The response had no body.');

  let result: any = null;
  let failure: string | null = null;

  for await (const event of readChatStream(response.body)) {
    switch (event.type) {
      case 'delta':
      case 'reasoning':
      case 'search_start':
      case 'search_result':
      case 'search_error':
      case 'image_start':
      case 'image_result':
      case 'image_error':
      // 🔴 run_code's events were never forwarded (2026-09-27 → 2026-10-02): the server sent them and
      // the chat had a handler, but this switch dropped them in between, so a run never showed while it
      // ran and was never saved with the turn — the record is built from exactly these events.
      case 'code_start':
      case 'code_result':
      case 'code_error':
      case 'browser_start':
      case 'browser_state':
      case 'browser_result':
      case 'browser_error':
      case 'acp_start':
      case 'acp_state':
      case 'acp_result':
      case 'acp_error':
      case 'generation_proposal':
      case 'ask_user':
        onProgress?.(event);
        break;
      case 'error':
        failure = event.message || 'The response failed.';
        break;
      default:
        // `result` is not in ChatStreamEvent — it is this route's terminal payload.
        if ((event as any).type === 'result') result = event;
        break;
    }
  }

  /*
   * A streamed failure arrives with HTTP 200 — the status was fixed the moment the first
   * frame went out — so it must become a thrown Error for the caller's existing catch.
   * Without this it reads as success with an empty body.
   */
  if (failure) throw new Error(failure);
  if (!result) throw new Error('The response ended before an answer arrived.');

  // Drop the frame's own discriminator so the caller sees exactly the generate-route shape.
  const { type: _type, ...data } = result;
  return data;
}

/** Merge source lists, keeping first-seen order and one entry per URL. */
function mergeSources(
  existing: Array<{ url: string; title: string }>,
  incoming: Array<{ url: string; title: string }>,
): Array<{ url: string; title: string }> {
  const seen = new Set(existing.map((s) => s.url));
  const merged = [...existing];
  for (const source of incoming) {
    if (!source?.url || seen.has(source.url)) continue;
    seen.add(source.url);
    merged.push(source);
  }
  return merged;
}
