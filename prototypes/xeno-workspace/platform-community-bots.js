/* platform-community-bots.js — Social › Bots (XENO Community Bots).
 *
 * MEE6-grade community moderation, XP/leveling, custom slash/prefix commands, welcome/goodbye
 * cards, verified Discord / Telegram / Slack / XENO Comms webhooks, Automate event bus triggers,
 * and an interactive Live Message Simulator. Registers XENO_ZONE_LIVE['social.bots'].
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) return;
  const X = () => window.XW, api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (k) => { try { return X()?.ic?.(k) || ''; } catch { return ''; } };
  const toast = (m) => X()?.toast?.(m);
  const said = (r, fb) => (r && r.d && typeof r.d.error === 'string' && r.d.error) || fb;

  const PLATFORMS = {
    discord: 'Discord',
    telegram: 'Telegram',
    slack: 'Slack',
    xeno_comms: 'XENO Comms',
  };
  const RULE_TYPES = [
    ['invite_filter', 'Invite Link Filter'],
    ['bad_words', 'Blocked Words'],
    ['link_filter', 'External Link Filter'],
    ['caps_flood', 'Excessive Caps'],
    ['mention_spam', 'Mention Spam'],
    ['anti_spam', 'Message Flood (Anti-Spam)'],
  ];
  const MOD_ACTIONS = [
    ['warn', 'Warn'],
    ['delete', 'Delete'],
    ['mute', 'Mute (10m)'],
    ['kick', 'Kick'],
    ['ban', 'Ban'],
  ];
  const ESCALATE_ACTIONS = [
    ['mute', 'Escalate to Mute'],
    ['kick', 'Escalate to Kick'],
    ['ban', 'Escalate to Ban'],
    ['none', 'No Escalation'],
  ];
  const RESPONSE_TYPES = [
    ['text', 'Plain text reply'],
    ['embed', 'Rich card / embed'],
    ['ai_corpus', 'AI Corpus Knowledge Q&A'],
    ['workflow', 'Trigger Automate workflow'],
    ['ticket', 'Open support ticket'],
  ];

  const S = {
    status: 'idle',
    ws: undefined,
    bots: [],
    canEdit: false,
    error: null,
    selectedId: null,
    detail: null,
    tab: 'overview',
    lastSecret: null,
    simResult: null,
  };

  const wsId = () => (window.XENO_SCOPE && window.XENO_SCOPE.served ? window.XENO_SCOPE.uuid() : null);
  const divisions = () => {
    try { return (window.XENO_HOME_LIVE?.snapshot?.()?.divisions || []).filter((d) => d && d.id); } catch { return []; }
  };
  const divName = (id) => {
    if (!id) return '';
    const d = divisions().find((x) => String(x.id) === String(id));
    return d ? d.name : '';
  };
  const q = (extra = {}) => {
    const p = new URLSearchParams();
    if (S.ws) p.set('workspace', S.ws);
    for (const [k, v] of Object.entries(extra)) if (v !== '' && v != null) p.set(k, v);
    const str = p.toString();
    return str ? '?' + str : '';
  };
  const here = () => { const s = X()?.S; return s && s.view === 'zone' && s.zone === 'bots'; };
  const paint = () => { try { X()?.renderRail?.(); X()?.refreshPanel?.(); if (here()) X().render(); } catch {} };
  const when = (iso) => { try { return iso ? new Date(iso).toLocaleString() : '—'; } catch { return '—'; } };

  async function load() {
    S.ws = wsId();
    S.status = 'loading';
    S.error = null;
    const r = await api('GET', '/api/community-bots' + q()).catch(() => null);
    if (!r || !r.ok) {
      S.status = 'error';
      S.error = said(r, 'Community Bots could not be loaded.');
      return paint();
    }
    S.bots = r.d.bots || [];
    S.canEdit = !!r.d.canEdit;
    S.status = 'ready';
    paint();
  }

  async function openBot(id, tab) {
    S.selectedId = id;
    if (tab) S.tab = tab;
    S.detail = null;
    S.simResult = null;
    paint();
    const r = await api('GET', `/api/community-bots/${encodeURIComponent(id)}`).catch(() => null);
    if (S.selectedId !== id) return;
    if (!r || !r.ok) {
      S.detail = { error: said(r, 'Could not load this bot.') };
      return paint();
    }
    S.detail = r.d;
    paint();
  }

  function newBotModal() {
    const divs = divisions();
    window.XD.form({
      title: 'New community bot',
      sub: 'Create a MEE6-grade moderation, leveling, and custom-command bot for Discord, Telegram, Slack, or XENO Comms.',
      submit: 'Create bot',
      fields: [
        { id: 'name', label: 'Bot name', required: true, max: 120, placeholder: 'e.g. XENO Builders Guard' },
        { id: 'platform', label: 'Platform', type: 'choice', value: 'discord', options: Object.entries(PLATFORMS) },
        { id: 'externalServerName', label: 'Server / community name', max: 120, placeholder: 'e.g. XENO Official Discord' },
        ...(divs.length ? [{ id: 'divisionId', label: 'Owning division (optional)', type: 'choice', value: '', options: [['', 'Whole workspace'], ...divs.map((d) => [d.id, d.name])] }] : []),
        { id: 'commandPrefix', label: 'Prefix command symbol', value: '!', max: 4 },
        { id: 'publicKey', label: 'Discord Ed25519 public key (64 hex chars, optional)', max: 64, placeholder: 'Paste from Discord Developer Portal' },
        { id: 'botToken', label: 'Bot token (encrypted at rest, optional)', type: 'password', max: 256, placeholder: 'Optional — you can simulate first without a token' },
      ],
      onSubmit: async (v) => {
        const r = await api('POST', '/api/community-bots' + q(), {
          name: v.name,
          platform: v.platform,
          externalServerName: v.externalServerName || '',
          divisionId: v.divisionId || null,
          commandPrefix: v.commandPrefix || '!',
          ...(v.publicKey ? { publicKey: v.publicKey } : {}),
          ...(v.botToken ? { botToken: v.botToken } : {}),
          ...(S.ws ? { workspace: S.ws } : {}),
        }).catch(() => null);
        if (!r || !r.ok) return said(r, 'Could not create the bot.');
        S.lastSecret = r.d.webhookSecret || null;
        await load();
        await openBot(r.d.bot.id, 'overview');
        toast(`Created ${r.d.bot.name} with starter rules and commands`);
        return null;
      },
    });
  }

  function newRuleModal(botId) {
    window.XD.form({
      title: 'Add auto-moderation rule',
      submit: 'Save rule',
      fields: [
        { id: 'name', label: 'Rule name', required: true, max: 120, placeholder: 'e.g. Block spam keywords' },
        { id: 'ruleType', label: 'Detector', type: 'choice', value: 'bad_words', options: RULE_TYPES },
        { id: 'action', label: 'Action on match', type: 'choice', value: 'warn', options: MOD_ACTIONS },
        { id: 'warnThreshold', label: 'Warnings before escalation', type: 'number', value: 3 },
        { id: 'escalateAction', label: 'Escalation action', type: 'choice', value: 'mute', options: ESCALATE_ACTIONS },
        { id: 'words', label: 'Blocked words / allowlist domains (comma-separated, when applicable)', max: 1000, placeholder: 'scam, phishing, free nitro' },
        { id: 'limitNum', label: 'Threshold (max mentions / max messages / caps %)', type: 'number', value: 5 },
      ],
      onSubmit: async (v) => {
        const cfg = {};
        if (v.ruleType === 'bad_words') cfg.words = String(v.words || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (v.ruleType === 'link_filter') cfg.allowDomains = String(v.words || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (v.ruleType === 'invite_filter') cfg.allowCodes = String(v.words || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (v.ruleType === 'caps_flood') { cfg.minLength = 12; cfg.thresholdPct = Number(v.limitNum) || 75; }
        if (v.ruleType === 'mention_spam') cfg.maxMentions = Number(v.limitNum) || 5;
        if (v.ruleType === 'anti_spam') { cfg.maxMessages = Number(v.limitNum) || 5; cfg.windowSec = 10; }
        const r = await api('POST', `/api/community-bots/${encodeURIComponent(botId)}/rules`, {
          name: v.name,
          ruleType: v.ruleType,
          action: v.action,
          warnThreshold: Number(v.warnThreshold) || 3,
          escalateAction: v.escalateAction,
          config: cfg,
        }).catch(() => null);
        if (!r || !r.ok) return said(r, 'Could not save rule.');
        toast('Rule added');
        await openBot(botId, 'automod');
        return null;
      },
    });
  }

  function newCommandModal(botId, prefix) {
    window.XD.form({
      title: 'Add custom command',
      sub: `Works with ${prefix}trigger and /trigger. Variables: {user}, {server}, {channel}, {level}, {xp}, {args}.`,
      submit: 'Save command',
      fields: [
        { id: 'trigger', label: 'Trigger word (without prefix)', required: true, max: 64, placeholder: 'faq' },
        { id: 'description', label: 'Description', max: 200, placeholder: 'Answer common questions' },
        { id: 'responseType', label: 'Behavior', type: 'choice', value: 'text', options: RESPONSE_TYPES },
        { id: 'responseTemplate', label: 'Reply template', type: 'textarea', required: true, max: 4000, placeholder: 'Hey {user}, read our docs at https://xenosystem.ai/docs' },
        { id: 'cooldownSec', label: 'Cooldown (seconds)', type: 'number', value: 5 },
      ],
      onSubmit: async (v) => {
        const r = await api('POST', `/api/community-bots/${encodeURIComponent(botId)}/commands`, {
          trigger: v.trigger,
          description: v.description || '',
          responseType: v.responseType,
          responseTemplate: v.responseTemplate,
          cooldownSec: Number(v.cooldownSec) || 0,
        }).catch(() => null);
        if (!r || !r.ok) return said(r, 'Could not save command.');
        toast(`Saved ${prefix}${r.d.command.trigger}`);
        await openBot(botId, 'commands');
        return null;
      },
    });
  }

  function renderFleet() {
    const header = `<div class="cb-head">
      <div class="cb-head-l">
        <h1 class="cb-title">${ic('bot')}Community Bots</h1>
        <p class="cb-sub">MEE6-grade auto-moderation, XP leveling, custom commands, welcome cards, and verified Discord, Telegram, Slack &amp; XENO Comms webhooks — connected straight to XENO Automate and Corpus.</p>
      </div>
      <div class="cb-acts">
        <button type="button" class="cb-btn" data-cb-reload>${ic('refresh')}Refresh</button>
        ${S.canEdit ? `<button type="button" class="cb-btn cb-btn--main" data-cb-new>${ic('plus')}New bot</button>` : ''}
      </div>
    </div>`;

    if (S.status === 'loading') return `<div class="cb-wrap">${header}<div class="cb-empty"><h3>Loading community bots…</h3></div></div>`;
    if (S.status === 'error') return `<div class="cb-wrap">${header}<div class="cb-empty"><h3>${esc(S.error)}</h3><button type="button" class="cb-btn" data-cb-reload>Try again</button></div></div>`;

    if (!S.bots.length) {
      return `<div class="cb-wrap">${header}
        <div class="cb-empty">
          <h3>No community bots yet</h3>
          <p>Launch a moderation and engagement bot for your Discord server, Telegram group, Slack workspace, or XENO Comms community. Every bot includes starter auto-mod rules, custom commands, XP leveling, and a live simulator.</p>
          ${S.canEdit ? `<button type="button" class="cb-btn cb-btn--main" data-cb-new>${ic('plus')}Create your first bot</button>` : ''}
        </div>
      </div>`;
    }

    const cards = S.bots.map((b) => {
      const dn = divName(b.divisionId);
      return `<button type="button" class="cb-card" data-cb-open="${esc(b.id)}">
        <div class="cb-card-top">
          <div>
            <div class="cb-card-name">${esc(b.name)}</div>
            <div class="cb-card-meta">${esc(PLATFORMS[b.platform] || b.platform)}${b.externalServerName ? ' · ' + esc(b.externalServerName) : ''}${dn ? ' · ' + esc(dn) : ''}</div>
          </div>
          <span class="cb-badge ${b.status === 'active' ? 'cb-badge--active' : ''}">${b.status === 'active' ? '<i class="cb-pip"></i>' : ''}${esc(b.status)}</span>
        </div>
        <div class="cb-kpis">
          <div class="cb-kpi"><b>${b.stats.rules}</b><small>Rules</small></div>
          <div class="cb-kpi"><b>${b.stats.commands}</b><small>Commands</small></div>
          <div class="cb-kpi"><b>${b.stats.members}</b><small>Members</small></div>
          <div class="cb-kpi"><b>${b.stats.events}</b><small>Events</small></div>
        </div>
      </button>`;
    }).join('');

    return `<div class="cb-wrap">${header}<div class="cb-grid">${cards}</div></div>`;
  }

  function renderDetail() {
    if (!S.detail) return `<div class="cb-wrap"><div class="cb-empty"><h3>Loading bot console…</h3></div></div>`;
    if (S.detail.error) return `<div class="cb-wrap"><div class="cb-empty"><h3>${esc(S.detail.error)}</h3><button type="button" class="cb-btn" data-cb-back>Back to bots</button></div></div>`;

    const { bot, rules, commands, leaderboard, events } = S.detail;
    const tabs = [
      ['overview', 'Overview & Setup'],
      ['automod', `Auto-Mod (${rules.length})`],
      ['commands', `Commands (${commands.length})`],
      ['leveling', `XP & Leaderboard (${leaderboard.length})`],
      ['simulator', `Simulator & Log (${events.length})`],
    ];
    const nextStatus = bot.status === 'active' ? 'paused' : 'active';
    const header = `<div class="cb-head">
      <div class="cb-head-l">
        <div class="cb-crumb"><button type="button" data-cb-back>Community Bots</button><span>/</span><span>${esc(PLATFORMS[bot.platform] || bot.platform)}</span></div>
        <h1 class="cb-title">${esc(bot.name)} <span class="cb-badge ${bot.status === 'active' ? 'cb-badge--active' : ''}">${esc(bot.status)}</span></h1>
        <p class="cb-sub">${esc(bot.externalServerName || 'Server not named yet')} · Prefix <span class="cb-mono">${esc(bot.commandPrefix)}</span> · ${bot.tokenConfigured ? `Token ····${esc(bot.tokenLast4 || '')}` : 'Simulator-ready (add token when connecting live)'}</p>
      </div>
      <div class="cb-acts">
        ${S.canEdit ? `<button type="button" class="cb-btn ${bot.status === 'active' ? '' : 'cb-btn--main'}" data-cb-status="${nextStatus}">${bot.status === 'active' ? 'Pause bot' : 'Activate bot'}</button>` : ''}
        ${S.canEdit ? `<button type="button" class="cb-btn cb-btn--danger" data-cb-delete="${esc(bot.id)}">Delete</button>` : ''}
      </div>
    </div>
    <div class="cb-tabs" role="tablist">
      ${tabs.map(([id, label]) => `<button type="button" class="cb-tab" role="tab" aria-selected="${S.tab === id}" data-cb-tab="${id}">${esc(label)}</button>`).join('')}
    </div>`;

    let body = '';
    if (S.tab === 'overview') {
      const secretNote = S.lastSecret
        ? `<div class="cb-field"><label>Generated Webhook Secret (shown once — save for Telegram X-Telegram-Bot-Api-Secret-Token)</label><div class="cb-codebox"><code>${esc(S.lastSecret)}</code><button type="button" class="cb-btn cb-btn--sm" data-cb-copy="${esc(S.lastSecret)}">Copy</button></div></div>`
        : '';
      body = `<div class="cb-split">
        <div class="cb-box">
          <div class="cb-box-h"><h3>Webhook &amp; Platform Credentials</h3><small>${esc(PLATFORMS[bot.platform] || bot.platform)}</small></div>
          <div class="cb-field">
            <label>Verified Inbound Endpoint URL</label>
            <div class="cb-codebox"><code>${esc(bot.webhookUrl)}</code><button type="button" class="cb-btn cb-btn--sm" data-cb-copy="${esc(bot.webhookUrl)}">Copy</button></div>
          </div>
          ${secretNote}
          <form data-cb-creds-form>
            <div class="cb-row2">
              <div class="cb-field"><label>Server / Guild Name</label><input class="cb-input" name="externalServerName" value="${esc(bot.externalServerName)}"></div>
              <div class="cb-field"><label>Command Prefix</label><input class="cb-input" name="commandPrefix" maxlength="4" value="${esc(bot.commandPrefix)}"></div>
            </div>
            ${bot.platform === 'discord' ? `<div class="cb-field" style="margin-top:10px"><label>Discord Ed25519 Public Key (64 hex chars)</label><input class="cb-input cb-mono" name="publicKey" value="${esc(bot.publicKey || '')}" placeholder="Paste from Discord Developer Portal"></div>` : ''}
            <div class="cb-row2" style="margin-top:10px">
              <div class="cb-field"><label>Bot Token (${bot.tokenConfigured ? `configured ····${esc(bot.tokenLast4 || '')}` : 'not set'})</label><input class="cb-input" type="password" name="botToken" placeholder="Leave blank to keep existing"></div>
              <div class="cb-field"><label>${bot.platform === 'slack' ? 'Slack Signing Secret' : 'Webhook Secret Token'} (${(bot.signingSecretConfigured || bot.webhookSecretConfigured) ? 'configured' : 'not set'})</label><input class="cb-input" type="password" name="${bot.platform === 'slack' ? 'signingSecret' : 'webhookSecret'}" placeholder="Leave blank to keep existing"></div>
            </div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end">
              ${S.canEdit ? '<button type="submit" class="cb-btn cb-btn--main">Save connection</button>' : ''}
            </div>
          </form>
        </div>
        <div class="cb-box">
          <div class="cb-box-h"><h3>Welcome, Goodbye &amp; AI Knowledge</h3><small>Template vars: {user}, {server}</small></div>
          <form data-cb-welcome-form>
            <label class="cb-check"><input type="checkbox" name="welcomeEnabled" ${bot.welcomeConfig.enabled ? 'checked' : ''}> Send welcome message when a member joins</label>
            <div class="cb-row2" style="margin-top:8px">
              <div class="cb-field"><label>Welcome Channel</label><input class="cb-input" name="channelName" value="${esc(bot.welcomeConfig.channelName || 'welcome')}"></div>
              <div class="cb-field"><label>Auto-assign Role</label><input class="cb-input" name="autoRole" value="${esc(bot.welcomeConfig.autoRole || '')}" placeholder="e.g. Member"></div>
            </div>
            <div class="cb-field" style="margin-top:8px"><label>Welcome Message</label><textarea class="cb-textarea" name="welcomeMessage">${esc(bot.welcomeConfig.message || '')}</textarea></div>
            <label class="cb-check" style="margin-top:10px"><input type="checkbox" name="aiEnabled" ${bot.aiConfig.enabled ? 'checked' : ''}> Enable AI Corpus Knowledge Q&amp;A commands</label>
            <div class="cb-field" style="margin-top:8px"><label>AI Moderator Tone</label><input class="cb-input" name="systemTone" value="${esc(bot.aiConfig.systemTone || '')}"></div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end">
              ${S.canEdit ? '<button type="submit" class="cb-btn cb-btn--main">Save welcome &amp; AI</button>' : ''}
            </div>
          </form>
        </div>
      </div>`;
    } else if (S.tab === 'automod') {
      const rows = rules.map((r) => `<tr>
        <td><b>${esc(r.name)}</b><div class="cb-card-meta">${esc(r.ruleType)} · priority ${r.priority}</div></td>
        <td><span class="cb-badge ${r.action === 'ban' || r.action === 'kick' ? 'cb-badge--danger' : 'cb-badge--warn'}">${esc(r.action)}</span></td>
        <td>${r.escalateAction !== 'none' ? `After ${r.warnThreshold} warns → <b>${esc(r.escalateAction)}</b>` : 'No escalation'}</td>
        <td class="cb-mono">${r.hitsCount}</td>
        <td>
          ${S.canEdit ? `<button type="button" class="cb-btn cb-btn--sm" data-cb-rule-toggle="${esc(r.id)}" data-cb-rule-enabled="${!r.enabled}">${r.enabled ? 'Enabled' : 'Paused'}</button>
          <button type="button" class="cb-btn cb-btn--sm cb-btn--danger" data-cb-rule-del="${esc(r.id)}">Remove</button>` : (r.enabled ? 'Enabled' : 'Paused')}
        </td>
      </tr>`).join('');
      body = `<div class="cb-box">
        <div class="cb-box-h"><h3>Auto-Moderation Rule Stack</h3>${S.canEdit ? `<button type="button" class="cb-btn cb-btn--main cb-btn--sm" data-cb-add-rule>${ic('plus')}Add rule</button>` : ''}</div>
        ${rules.length ? `<table class="cb-table"><thead><tr><th>Rule</th><th>Action</th><th>Escalation</th><th>Hits</th><th>Controls</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="cb-sub">No rules configured yet.</p>'}
      </div>`;
    } else if (S.tab === 'commands') {
      const rows = commands.map((c) => `<tr>
        <td class="cb-mono"><b>${esc(bot.commandPrefix)}${esc(c.trigger)}</b> / /${esc(c.trigger)}</td>
        <td><span class="cb-badge">${esc(c.responseType)}</span></td>
        <td>${esc(c.description || c.responseTemplate.slice(0, 70))}</td>
        <td class="cb-mono">${c.usesCount}</td>
        <td>${S.canEdit ? `<button type="button" class="cb-btn cb-btn--sm cb-btn--danger" data-cb-cmd-del="${esc(c.id)}">Remove</button>` : ''}</td>
      </tr>`).join('');
      body = `<div class="cb-box">
        <div class="cb-box-h"><h3>Custom Slash &amp; Prefix Commands</h3>${S.canEdit ? `<button type="button" class="cb-btn cb-btn--main cb-btn--sm" data-cb-add-cmd>${ic('plus')}Add command</button>` : ''}</div>
        ${commands.length ? `<table class="cb-table"><thead><tr><th>Trigger</th><th>Type</th><th>Description / Output</th><th>Uses</th><th>Controls</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="cb-sub">No commands configured yet.</p>'}
      </div>`;
    } else if (S.tab === 'leveling') {
      const rows = leaderboard.map((m, i) => `<tr>
        <td class="cb-mono">#${i + 1}</td>
        <td><b>${esc(m.displayName)}</b> <span class="cb-card-meta">${esc(m.handle)}</span></td>
        <td class="cb-mono">Lv ${m.level}</td>
        <td><span class="cb-bar"><i style="width:${m.progressPct}%"></i></span> <span class="cb-mono">${m.xp} XP</span></td>
        <td class="cb-mono">${m.messagesCount}</td>
        <td class="cb-mono">${m.warningsCount}</td>
      </tr>`).join('');
      body = `<div class="cb-split">
        <div class="cb-box">
          <div class="cb-box-h"><h3>XP &amp; Leveling Settings</h3><small>Quadratic MEE6 progression curve</small></div>
          <form data-cb-leveling-form>
            <label class="cb-check"><input type="checkbox" name="enabled" ${bot.levelingConfig.enabled ? 'checked' : ''}> Award XP for qualifying messages</label>
            <div class="cb-row3" style="margin-top:10px">
              <div class="cb-field"><label>XP Min</label><input class="cb-input" type="number" name="xpMin" value="${Number(bot.levelingConfig.xpMin ?? 15)}"></div>
              <div class="cb-field"><label>XP Max</label><input class="cb-input" type="number" name="xpMax" value="${Number(bot.levelingConfig.xpMax ?? 25)}"></div>
              <div class="cb-field"><label>Cooldown (s)</label><input class="cb-input" type="number" name="cooldownSec" value="${Number(bot.levelingConfig.cooldownSec ?? 60)}"></div>
            </div>
            <div class="cb-field" style="margin-top:10px"><label>Level-up Message</label><input class="cb-input" name="levelUpMessage" value="${esc(bot.levelingConfig.levelUpMessage || '{user} reached Level {level}!')}"></div>
            <div style="margin-top:12px;display:flex;justify-content:flex-end">
              ${S.canEdit ? '<button type="submit" class="cb-btn cb-btn--main">Save XP settings</button>' : ''}
            </div>
          </form>
        </div>
        <div class="cb-box">
          <div class="cb-box-h"><h3>Member Leaderboard</h3><small>Top 50 by XP</small></div>
          ${leaderboard.length ? `<table class="cb-table"><thead><tr><th>#</th><th>Member</th><th>Level</th><th>XP Progress</th><th>Msgs</th><th>Warns</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="cb-sub">No members tracked yet. Send a test message in Simulator &amp; Log to populate the leaderboard.</p>'}
        </div>
      </div>`;
    } else if (S.tab === 'simulator') {
      const simOut = S.simResult ? `<div class="cb-sim-out ${S.simResult.outcome === 'moderated' ? 'cb-sim-out--mod' : ''}">
        <div class="cb-sim-chips">
          <span class="cb-badge ${S.simResult.outcome === 'moderated' ? 'cb-badge--danger' : 'cb-badge--active'}">Outcome: ${esc(S.simResult.outcome)}</span>
          ${S.simResult.xpAwarded ? `<span class="cb-badge">+${S.simResult.xpAwarded} XP (Lv ${S.simResult.member?.level ?? 0})</span>` : ''}
          ${S.simResult.action ? `<span class="cb-badge cb-badge--warn">Action: ${esc(S.simResult.action)}${S.simResult.escalated ? ' (escalated)' : ''}</span>` : ''}
        </div>
        <div>${esc(S.simResult.reply || 'Message accepted cleanly with no moderation hits.')}</div>
      </div>` : '';
      const evRows = events.map((ev) => `<tr>
        <td><span class="cb-badge ${ev.eventType === 'mod_action' ? 'cb-badge--danger' : ''}">${esc(ev.eventType)}</span></td>
        <td>${esc(ev.summary)}</td>
        <td class="cb-mono">${esc(ev.actionTaken || '—')}</td>
        <td class="cb-card-meta">${esc(when(ev.createdAt))}</td>
      </tr>`).join('');
      body = `<div class="cb-split">
        <div class="cb-box">
          <div class="cb-box-h"><h3>Interactive Bot Simulator</h3><small>Test live without external credentials</small></div>
          <form data-cb-sim-form>
            <div class="cb-row2">
              <div class="cb-field"><label>Event Type</label><select class="cb-select" name="eventKind"><option value="message">Channel Message / Command</option><option value="member_joined">Member Joined</option><option value="member_left">Member Left</option></select></div>
              <div class="cb-field"><label>Member Handle</label><input class="cb-input" name="handle" value="@alex"></div>
            </div>
            <div class="cb-field" style="margin-top:8px"><label>Message or Command</label><input class="cb-input" name="content" value="${esc(bot.commandPrefix)}rules" placeholder="Type a message, ${esc(bot.commandPrefix)}rules, or discord.gg/spam"></div>
            <div class="cb-acts" style="margin-top:10px">
              <button type="submit" class="cb-btn cb-btn--main">Run test</button>
              <button type="button" class="cb-btn cb-btn--sm" data-cb-sim-preset="discord.gg/unapproved-invite">Test invite block</button>
              <button type="button" class="cb-btn cb-btn--sm" data-cb-sim-preset="${esc(bot.commandPrefix)}rank">Test ${esc(bot.commandPrefix)}rank</button>
              <button type="button" class="cb-btn cb-btn--sm" data-cb-sim-join>Test welcome</button>
            </div>
          </form>
          ${simOut}
        </div>
        <div class="cb-box">
          <div class="cb-box-h"><h3>Recent Audit Log</h3><small>Latest 50 events</small></div>
          ${events.length ? `<table class="cb-table"><thead><tr><th>Event</th><th>Summary</th><th>Action</th><th>When</th></tr></thead><tbody>${evRows}</tbody></table>` : '<p class="cb-sub">No events recorded yet.</p>'}
        </div>
      </div>`;
    }

    return `<div class="cb-wrap">${header}${body}</div>`;
  }

  const page = () => {
    if (S.status === 'ready' && S.ws !== wsId()) load();
    return S.selectedId ? renderDetail() : renderFleet();
  };

  window.XENO_ZONE_LIVE = window.XENO_ZONE_LIVE || {};
  const live = window.XENO_ZONE_LIVE['social.bots'] = {
    served: true,
    work: () => (S.status === 'ready' ? ['Community Bots', S.bots.slice(0, 6).map((b) => [b.name, PLATFORMS[b.platform] || b.platform])] : null),
    badge: () => null,
    page,
    reload: () => (S.selectedId ? openBot(S.selectedId) : load()),
    state: () => ({ status: S.status, bots: S.bots.length, selectedId: S.selectedId }),
  };
  P.lazyZone(live, () => load());

  document.addEventListener('click', async (e) => {
    if (!here()) return;
    const t = e.target.closest('[data-cb-reload],[data-cb-new],[data-cb-open],[data-cb-back],[data-cb-tab],[data-cb-copy],[data-cb-status],[data-cb-delete],[data-cb-add-rule],[data-cb-rule-toggle],[data-cb-rule-del],[data-cb-add-cmd],[data-cb-cmd-del],[data-cb-sim-preset],[data-cb-sim-join]');
    if (!t) return;
    e.preventDefault();
    const d = t.dataset;
    if ('cbReload' in d) return load();
    if ('cbNew' in d) return newBotModal();
    if (d.cbOpen) return openBot(d.cbOpen, 'overview');
    if ('cbBack' in d) { S.selectedId = null; S.detail = null; S.lastSecret = null; return paint(); }
    if (d.cbTab) { S.tab = d.cbTab; return paint(); }
    if (d.cbCopy) { try { await navigator.clipboard.writeText(d.cbCopy); toast('Copied to clipboard'); } catch { toast('Copy failed'); } return; }
    if (d.cbStatus && S.selectedId) {
      const r = await api('PATCH', `/api/community-bots/${encodeURIComponent(S.selectedId)}`, { status: d.cbStatus }).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not update bot status'));
      toast(d.cbStatus === 'active' ? 'Bot activated' : 'Bot paused');
      await load();
      return openBot(S.selectedId);
    }
    if (d.cbDelete) {
      const ok = await window.XD.confirm({ title: 'Delete this community bot?', body: 'Its auto-moderation rules, custom commands, leaderboard, and audit log will be removed permanently.', action: 'Delete bot' });
      if (!ok) return;
      const r = await api('DELETE', `/api/community-bots/${encodeURIComponent(d.cbDelete)}`).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not delete bot'));
      toast('Bot deleted');
      S.selectedId = null; S.detail = null;
      return load();
    }
    if ('cbAddRule' in d && S.selectedId) return newRuleModal(S.selectedId);
    if (d.cbRuleToggle && S.selectedId && S.detail) {
      const rule = S.detail.rules.find((x) => x.id === d.cbRuleToggle);
      if (!rule) return;
      const r = await api('PATCH', `/api/community-bots/${encodeURIComponent(S.selectedId)}/rules/${encodeURIComponent(rule.id)}`, {
        name: rule.name, ruleType: rule.ruleType, action: rule.action, warnThreshold: rule.warnThreshold, escalateAction: rule.escalateAction, config: rule.config, enabled: d.cbRuleEnabled === 'true',
      }).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not update rule'));
      return openBot(S.selectedId, 'automod');
    }
    if (d.cbRuleDel && S.selectedId) {
      const r = await api('DELETE', `/api/community-bots/${encodeURIComponent(S.selectedId)}/rules/${encodeURIComponent(d.cbRuleDel)}`).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not delete rule'));
      toast('Rule removed');
      return openBot(S.selectedId, 'automod');
    }
    if ('cbAddCmd' in d && S.selectedId && S.detail) return newCommandModal(S.selectedId, S.detail.bot.commandPrefix || '!');
    if (d.cbCmdDel && S.selectedId) {
      const r = await api('DELETE', `/api/community-bots/${encodeURIComponent(S.selectedId)}/commands/${encodeURIComponent(d.cbCmdDel)}`).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not delete command'));
      toast('Command removed');
      return openBot(S.selectedId, 'commands');
    }
    if ((d.cbSimPreset || 'cbSimJoin' in d) && S.selectedId) {
      const payload = 'cbSimJoin' in d
        ? { eventKind: 'member_joined', handle: '@newcomer', channelId: 'welcome' }
        : { eventKind: 'message', handle: '@alex', channelId: 'general', content: d.cbSimPreset };
      const r = await api('POST', `/api/community-bots/${encodeURIComponent(S.selectedId)}/simulate`, payload).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Simulation failed'));
      S.simResult = r.d;
      await openBot(S.selectedId, 'simulator');
      S.simResult = r.d;
      return paint();
    }
  });

  document.addEventListener('submit', async (e) => {
    if (!here() || !S.selectedId) return;
    const form = e.target;
    if (form.matches('[data-cb-creds-form]')) {
      e.preventDefault();
      const fd = new FormData(form);
      const patch = {
        externalServerName: String(fd.get('externalServerName') || ''),
        commandPrefix: String(fd.get('commandPrefix') || '!'),
      };
      if (fd.has('publicKey')) patch.publicKey = String(fd.get('publicKey') || '');
      if (String(fd.get('botToken') || '').trim()) patch.botToken = String(fd.get('botToken')).trim();
      if (String(fd.get('signingSecret') || '').trim()) patch.signingSecret = String(fd.get('signingSecret')).trim();
      if (String(fd.get('webhookSecret') || '').trim()) patch.webhookSecret = String(fd.get('webhookSecret')).trim();
      const r = await api('PATCH', `/api/community-bots/${encodeURIComponent(S.selectedId)}`, patch).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not save credentials'));
      toast('Connection saved');
      return openBot(S.selectedId, 'overview');
    }
    if (form.matches('[data-cb-welcome-form]')) {
      e.preventDefault();
      const fd = new FormData(form);
      const r = await api('PATCH', `/api/community-bots/${encodeURIComponent(S.selectedId)}`, {
        welcomeConfig: {
          enabled: form.querySelector('[name="welcomeEnabled"]').checked,
          channelName: String(fd.get('channelName') || 'welcome'),
          autoRole: String(fd.get('autoRole') || ''),
          message: String(fd.get('welcomeMessage') || ''),
        },
        aiConfig: {
          enabled: form.querySelector('[name="aiEnabled"]').checked,
          systemTone: String(fd.get('systemTone') || ''),
        },
      }).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not save welcome settings'));
      toast('Welcome & AI settings saved');
      return openBot(S.selectedId, 'overview');
    }
    if (form.matches('[data-cb-leveling-form]')) {
      e.preventDefault();
      const fd = new FormData(form);
      const r = await api('PATCH', `/api/community-bots/${encodeURIComponent(S.selectedId)}`, {
        levelingConfig: {
          enabled: form.querySelector('[name="enabled"]').checked,
          xpMin: Number(fd.get('xpMin') || 15),
          xpMax: Number(fd.get('xpMax') || 25),
          cooldownSec: Number(fd.get('cooldownSec') || 60),
          levelUpMessage: String(fd.get('levelUpMessage') || '{user} reached Level {level}!'),
        },
      }).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Could not save leveling settings'));
      toast('XP settings saved');
      return openBot(S.selectedId, 'leveling');
    }
    if (form.matches('[data-cb-sim-form]')) {
      e.preventDefault();
      const fd = new FormData(form);
      const r = await api('POST', `/api/community-bots/${encodeURIComponent(S.selectedId)}/simulate`, {
        eventKind: String(fd.get('eventKind') || 'message'),
        handle: String(fd.get('handle') || '@alex'),
        content: String(fd.get('content') || ''),
        channelId: 'general',
      }).catch(() => null);
      if (!r || !r.ok) return toast(said(r, 'Simulation failed'));
      S.simResult = r.d;
      await openBot(S.selectedId, 'simulator');
      S.simResult = r.d;
      paint();
    }
  });
})();
