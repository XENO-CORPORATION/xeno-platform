/**
 * XENO Community Bots as agent MCP capabilities (`community_bots`).
 * Every tool delegates straight to services/communityBots.js — same ReBAC & secret boundaries as the UI.
 */
import * as bots from './communityBots.js';

export class CommunityBotsMcpError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'CommunityBotsMcpError';
    this.code = code;
  }
}

const RO = { readOnlyHint: true, openWorldHint: false };
const RW = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: data });
const WS = { type: 'string', description: 'The XENO workspace id (UUID). Omit for your owner’s Personal workspace.' };

export const TOOLS = [
  {
    name: 'list_bots',
    title: 'List community bots',
    annotations: RO,
    description: 'List the workspace’s community bots (Discord, Telegram, Slack, XENO Comms) with their status, webhook URL, and rule/command/member counts.',
    inputSchema: { type: 'object', properties: { workspace: WS, divisionId: { type: 'string' } }, additionalProperties: false },
  },
  {
    name: 'create_bot',
    title: 'Draft a community bot',
    annotations: RW,
    description: 'Create a community bot as a DRAFT with starter auto-moderation rules and commands. A human admin adds credentials and turns it on.',
    inputSchema: {
      type: 'object',
      required: ['name', 'platform'],
      properties: {
        workspace: WS,
        divisionId: { type: 'string' },
        name: { type: 'string', maxLength: 120 },
        platform: { type: 'string', enum: ['discord', 'telegram', 'slack', 'xeno_comms'] },
        externalServerName: { type: 'string', maxLength: 120 },
        commandPrefix: { type: 'string', maxLength: 4 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_rule',
    title: 'Add or update an auto-moderation rule',
    annotations: RW,
    description: 'Create or update an auto-moderation rule (bad_words, invite_filter, link_filter, caps_flood, mention_spam, anti_spam) on a community bot.',
    inputSchema: {
      type: 'object',
      required: ['botId', 'name', 'ruleType'],
      properties: {
        botId: { type: 'string' },
        id: { type: 'string' },
        name: { type: 'string', maxLength: 120 },
        ruleType: { type: 'string', enum: ['bad_words', 'invite_filter', 'link_filter', 'caps_flood', 'mention_spam', 'anti_spam'] },
        action: { type: 'string', enum: ['warn', 'delete', 'mute', 'kick', 'ban'] },
        warnThreshold: { type: 'integer', minimum: 1, maximum: 50 },
        escalateAction: { type: 'string', enum: ['none', 'mute', 'kick', 'ban'] },
        enabled: { type: 'boolean' },
        config: { type: 'object' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_command',
    title: 'Add or update a custom bot command',
    annotations: RW,
    description: 'Create or update a prefix/slash custom command (text, embed, ai_corpus, workflow, or ticket) on a community bot.',
    inputSchema: {
      type: 'object',
      required: ['botId', 'trigger', 'responseTemplate'],
      properties: {
        botId: { type: 'string' },
        trigger: { type: 'string', maxLength: 64 },
        description: { type: 'string', maxLength: 200 },
        responseType: { type: 'string', enum: ['text', 'embed', 'ai_corpus', 'workflow', 'ticket'] },
        responseTemplate: { type: 'string', maxLength: 4000 },
        cooldownSec: { type: 'integer', minimum: 0, maximum: 86400 },
        enabled: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'simulate_message',
    title: 'Simulate a community message or join',
    annotations: RO,
    description: 'Run a test message, slash command, or member join through a bot’s auto-moderation, command, welcome, and XP engines without sending external messages.',
    inputSchema: {
      type: 'object',
      required: ['botId'],
      properties: {
        botId: { type: 'string' },
        eventKind: { type: 'string', enum: ['message', 'member_joined', 'member_left'] },
        handle: { type: 'string', maxLength: 80 },
        content: { type: 'string', maxLength: 4000 },
        channelId: { type: 'string', maxLength: 80 },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_leaderboard',
    title: 'Read a bot XP leaderboard',
    annotations: RO,
    description: 'Read top community members ranked by XP and level for a community bot.',
    inputSchema: {
      type: 'object',
      required: ['botId'],
      properties: { botId: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 200 } },
      additionalProperties: false,
    },
  },
];

export async function callTool(db, actor, name, a = {}) {
  try {
    switch (name) {
      case 'list_bots': return ok(await bots.listBots(db, actor, { workspace: a.workspace, divisionId: a.divisionId }));
      case 'create_bot': {
        const res = await bots.createBot(db, actor, {
          workspace: a.workspace,
          divisionId: a.divisionId,
          name: a.name,
          platform: a.platform,
          externalServerName: a.externalServerName,
          commandPrefix: a.commandPrefix,
        });
        delete res.webhookSecret;
        return ok(res);
      }
      case 'upsert_rule': return ok(await bots.upsertRule(db, actor, a.botId, a));
      case 'upsert_command': return ok(await bots.upsertCommand(db, actor, a.botId, a));
      case 'simulate_message': return ok(await bots.simulateMessage(db, actor, a.botId, { ...a, persist: false }));
      case 'get_leaderboard': return ok(await bots.listLeaderboard(db, actor, a.botId, { limit: a.limit }));
      default: throw new CommunityBotsMcpError(`Unknown tool ${name}`, 'unknown_tool');
    }
  } catch (e) {
    if (e && e.name === 'CommunityBotError') throw new CommunityBotsMcpError(e.message, e.code);
    throw e;
  }
}
