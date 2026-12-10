/**
 * /oauth2/* — OIDC provider endpoints (flag-gated OIDC_ENABLED; see index.js).
 *
 * Public: /jwks, /token, /device_authorization.
 * Authenticated (platform token → authMiddleware → req.user): /authorize,
 * /device/approve — these are the points where the platform proves WHO the user
 * is before issuing a code / approving a device.
 *
 * First-party clients (xeno-post, …) skip the consent screen; the grant is still
 * recorded as an authorization_code row.
 */
import { CONNECT_AUDIENCE, connectExchangeGrant } from '../services/connectAuthority.js';
import { depotExchangeGrant, isDepotExchange } from '../services/depotAuthority.js';
import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { issuer, issuerForHost } from '../config/hosts.js';
import { verifyDpopProof } from '../utils/dpop.js';
import { requireSupportedTokenClient } from '../middleware/requireSupportedClient.js';
import { bindClientAgent } from '../services/xenoTasks.js';
import { countryFromRequest } from '../utils/signinCountry.js';
import {
  jwks,
  discovery,
  getClient,
  validateAuthorizationRequest,
  registerDynamicClient,
  createAuthorizationCode,
  exchangeAuthorizationCode,
  refreshTokenGrant,
  startDeviceAuthorization,
  inspectDeviceAuthorization,
  approveDevice,
  denyDevice,
  deviceTokenGrant,
  revokeToken,
  endSession,
  logoutEverywhere,
  introspectToken,
  verifyAccessToken,
  enrollBrokerInstallation,
  tokenExchangeGrant,
} from '../utils/oidcProvider.js';

const router = express.Router();

function sendOauthError(res, err) {
  const status = err.statusCode || 400;
  res.status(status).json({ error: err.oauthError || 'invalid_request', error_description: err.message });
}

function requireRecentOidcAuth({ scope, clients }) {
  return (req, res, next) => {
    const authTime = Number(req.auth?.authTime);
    const now = Math.floor(Date.now() / 1000);
    const scopes = new Set(String(req.auth?.scope || '').split(/\s+/).filter(Boolean));
    if (req.auth?.kind !== 'oidc' || !clients.includes(req.auth?.clientId) || !scopes.has(scope)
        || !Number.isFinite(authTime) || authTime > now + 60 || now - authTime > 5 * 60) {
      res.set('WWW-Authenticate', 'DPoP error="insufficient_user_authentication", max_age="300"');
      return res.status(401).json({ error: 'insufficient_user_authentication', max_age: 300 });
    }
    return next();
  };
}

async function requireDpopIfBound(req, res, next) {
  if (!req.auth?.dpopJkt) return next();
  const match = /^DPoP\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (!match) return sendOauthError(res, Object.assign(new Error('DPoP authorization required'), { oauthError: 'invalid_dpop_proof', statusCode: 401 }));
  try {
    await verifyDpopProof(req.db, {
      proof: String(req.headers.dpop || ''), method: req.method,
      url: `${issuer()}${req.baseUrl}${req.path}`, accessToken: match[1], requiredJkt: req.auth.dpopJkt,
    });
    return next();
  } catch (error) {
    return sendOauthError(res, error);
  }
}

// GET /oauth2/jwks — public keys
router.get('/jwks', async (req, res) => {
  try { res.set('Cache-Control', 'public, max-age=300'); res.json(await jwks(req.db)); } catch (e) { res.status(500).json({ error: 'server_error' }); }
});

// Discovery — served at both /api/oauth2/openid-configuration and the standard
// /api/oauth2/.well-known/openid-configuration.
// Each host is its own provider during the staged issuer move (config/hosts.js issuerForHost): its discovery names it.
const publicMeta = (req, res) => { res.set('Cache-Control', 'public, max-age=300'); res.json(discovery(issuerForHost(req.headers.host))); };
router.get('/openid-configuration', publicMeta);
router.get('/.well-known/openid-configuration', publicMeta);
// RFC 8414 authorization-server metadata — what MCP clients read (also served at the site root by nginx)
router.get('/.well-known/oauth-authorization-server', publicMeta);

// POST /oauth2/register — RFC 7591 dynamic client registration, for MCP clients. Public,
// PKCE-only, tasks:read/tasks:write only, own token audience; see registerDynamicClient.
router.post('/register', async (req, res) => {
  try {
    const out = await registerDynamicClient(req.db, req.body || {}, { from: String(req.ip || '') || null });
    res.set('cache-control', 'no-store');
    return res.status(201).json(out);
  } catch (e) {
    if (e && e.oauthError) return res.status(e.statusCode || 400).json({ error: e.oauthError, error_description: e.description || e.message });
    console.error('[oauth2] register', e);
    return res.status(500).json({ error: 'server_error' });
  }
});

// Public presentation metadata for the login consent sentence. Only registered
// database values are returned; raw query text is never rendered as an app name.
router.get('/client_info', async (req, res) => {
  try {
    const clientId = String(req.query.client_id || '');
    const client = clientId ? await getClient(req.db, clientId) : null;
    if (!client) return res.status(404).json({ error: 'invalid_client' });
    res.set('cache-control', 'no-store');
    return res.json({ client_id: client.client_id, name: client.name });
  } catch {
    return res.status(500).json({ error: 'server_error' });
  }
});

// GET /oauth2/authorize — browser entry point for "Sign in with XENO". This IS
// the XENO auth screen (served on the xenostudio.ai origin, like Google's consent
// page): if the user already has an opaque HttpOnly browser session it
// auto-continues; otherwise it shows a sign-in / create-account form, signs them
// in against /api/auth/*, then continues — so the user never hits a dead end.
// First-party clients auto-approve the grant (Identity Plan §2.3).
router.get('/authorize', async (req, res) => {
  const rawId = String(req.query.client_id || '');
  let client;
  try {
    client = await validateAuthorizationRequest(req.db, {
      clientId: rawId,
      redirectUri: String(req.query.redirect_uri || ''),
      codeChallenge: String(req.query.code_challenge || ''),
      codeChallengeMethod: String(req.query.code_challenge_method || ''),
    });
  } catch (e) {
    // Never redirect an invalid request: redirect_uri has not been trusted.
    return sendOauthError(res, e);
  }
  const requestedPrompt = String(req.query.prompt || '');
  // prompt=none (OIDC Core §3.1.2.1): a silent check. With a session the code is issued as usual; without one, or when
  // the client would need consent, the answer is an error on the redirect_uri (validated above), never a form. The
  // product hosts use it so a person signed in on xenosystem.ai is signed in on chat. and tasks. without a click.
  if (requestedPrompt && requestedPrompt !== 'login' && requestedPrompt !== 'none') {
    return sendOauthError(res, Object.assign(new Error('unsupported prompt'), { oauthError: 'invalid_request' }));
  }
  res.set('content-type', 'text/html; charset=utf-8');
  const appName = client.name || 'an application';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const app = esc(appName);
  res.send(`<!doctype html><html lang="en" data-layout="swiss" data-theme="dark"><head><meta charset="utf-8">
<title>Sign in with XENO</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<script>(function(){var r=document.documentElement;try{var s=new URLSearchParams(location.search);var l=s.get('style')||s.get('design')||localStorage.getItem('xeno.gate-layout');var t=s.get('theme')||localStorage.getItem('xeno.gate-theme');r.setAttribute('data-layout',(l==='grid'||l==='platform'||l==='swiss')?l:'swiss');r.setAttribute('data-theme',(t==='dark'||t==='dim'||t==='light')?t:'dark');}catch(e){r.setAttribute('data-layout','swiss');r.setAttribute('data-theme','dark');}})();</script>
<style>
*{box-sizing:border-box}
:root{
  --xeno-font-sans:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
  --xeno-font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  color-scheme:dark;
}
:root[data-theme='light']{color-scheme:light}

/* ── 1. Swiss Architectural Grid (default) ── */
:root,
:root[data-layout='swiss']{
  --xeno-canvas:#000000;--xeno-surface:#0a0a0a;--xeno-viewport:#0a0a0a;--xeno-field:#0e0e0e;--xeno-control:#171717;
  --xeno-border:#1f1f1f;--xeno-border-strong:#303030;--xeno-swiss-crosshair:#525252;
  --xeno-text:#ededed;--xeno-muted-text:#a1a1a1;--xeno-dim-text:#6b6b6b;
  --xeno-accent:#ededed;--xeno-accent-hover:#ffffff;--xeno-on-accent:#000000;--xeno-danger:#ef4444;--xeno-danger-text:#f87171;
  --xeno-chrome-seg-track:#0e0e0e;--xeno-chrome-seg-thumb:#1c1c1c;
  --di-stage-bg:var(--xeno-surface);--di-frame-bg:var(--xeno-canvas);--di-band-bg:var(--xeno-surface);
  --di-frame-radius:0px;--di-frame-border:var(--xeno-border-strong);--di-frame-shadow:none;
  --di-control-radius:3px;--di-seg-radius:3px;
}
:root[data-layout='swiss'][data-theme='dim']{
  --xeno-canvas:#14161a;--xeno-surface:#1b1e23;--xeno-viewport:#1b1e23;--xeno-field:#20242a;--xeno-control:#272b33;
  --xeno-border:#2e333c;--xeno-border-strong:#434955;--xeno-swiss-crosshair:#636b78;
  --xeno-text:#f1f3f5;--xeno-muted-text:#a7adb7;--xeno-dim-text:#7c838f;
  --xeno-accent:#f1f3f5;--xeno-accent-hover:#ffffff;--xeno-on-accent:#14161a;
  --xeno-chrome-seg-track:#20242a;--xeno-chrome-seg-thumb:#2d323b;
}
:root[data-layout='swiss'][data-theme='light']{
  --xeno-canvas:#ffffff;--xeno-surface:#f3f1ed;--xeno-viewport:#f3f1ed;--xeno-field:#ffffff;--xeno-control:#e9e6e1;
  --xeno-border:#d8d4cd;--xeno-border-strong:#b8b2a8;--xeno-swiss-crosshair:#a39e95;
  --xeno-text:#181716;--xeno-muted-text:#57534e;--xeno-dim-text:#78716c;
  --xeno-accent:#181716;--xeno-accent-hover:#2d2b29;--xeno-on-accent:#ffffff;--xeno-danger:#dc2626;--xeno-danger-text:#b91c1c;
  --xeno-chrome-seg-track:#e9e6e1;--xeno-chrome-seg-thumb:#ffffff;
}

/* ── 2. Platform Floating Plate ── */
:root[data-layout='platform']{
  --xeno-font-mono:var(--xeno-font-sans);
  --xeno-canvas:#0a0a0a;--xeno-surface:#111111;--xeno-viewport:#111111;--xeno-rail-bg:#171717;--xeno-field:#0a0a0a;--xeno-control:#1f1f1f;
  --xeno-border:#242424;--xeno-border-strong:rgba(255,255,255,.14);--xeno-plate-border:#1d1d1d;
  --xeno-text:#fafafa;--xeno-muted-text:#a3a3a3;--xeno-dim-text:#8b8b92;
  --xeno-accent:#fafafa;--xeno-accent-hover:#e5e5e5;--xeno-on-accent:#0a0a0a;--xeno-danger:#ef4444;--xeno-danger-text:#f87171;
  --xeno-chrome-seg-track:#111111;--xeno-chrome-seg-thumb:#1f1f1f;
  --di-stage-bg:var(--xeno-canvas);--di-frame-bg:var(--xeno-surface);--di-band-bg:var(--xeno-rail-bg);
  --di-frame-radius:14px;--di-frame-border:var(--xeno-plate-border);--di-frame-shadow:none;
  --di-control-radius:8px;--di-seg-radius:7px;
}
:root[data-layout='platform'][data-theme='dim']{
  --xeno-canvas:#181a1e;--xeno-surface:#202328;--xeno-viewport:#202328;--xeno-rail-bg:#24272c;--xeno-field:#181a1e;--xeno-control:#2b2f36;
  --xeno-border:#3c4047;--xeno-border-strong:rgba(255,255,255,.15);--xeno-plate-border:#2e3239;
  --xeno-text:#f4f5f7;--xeno-muted-text:#aeb2b8;--xeno-dim-text:#9499a1;
  --xeno-accent:#f4f5f7;--xeno-accent-hover:#e5e7eb;--xeno-on-accent:#181a1e;
  --xeno-chrome-seg-track:#202328;--xeno-chrome-seg-thumb:#2b2f36;
}
:root[data-layout='platform'][data-theme='light']{
  --xeno-canvas:#e9e6e1;--xeno-surface:#ffffff;--xeno-viewport:#ffffff;--xeno-rail-bg:#f3f1ed;--xeno-field:#ffffff;--xeno-control:#f2f0ec;
  --xeno-border:#dcd8d1;--xeno-border-strong:#c5c0b7;--xeno-plate-border:#dcd8d1;
  --xeno-text:#181716;--xeno-muted-text:#5c5853;--xeno-dim-text:#746f68;
  --xeno-accent:#181716;--xeno-accent-hover:#2f2d2a;--xeno-on-accent:#ffffff;--xeno-danger:#dc2626;--xeno-danger-text:#b91c1c;
  --xeno-chrome-seg-track:#f3f1ed;--xeno-chrome-seg-thumb:#ffffff;
  --di-frame-shadow:0 2px 10px rgba(24,23,22,.06),0 1px 2px rgba(24,23,22,.04);
}

/* ── 3. Industrial Flush Grid ── */
:root[data-layout='grid']{
  --xeno-canvas:#141312;--xeno-surface:#1c1b19;--xeno-viewport:#232220;--xeno-field:#2e2d2a;--xeno-control:#2e2d2a;
  --xeno-border:#33312e;--xeno-border-strong:#47443f;
  --xeno-text:#edebe7;--xeno-muted-text:#aaa59d;--xeno-dim-text:#7f7a72;
  --xeno-accent:#edebe7;--xeno-accent-hover:#ffffff;--xeno-on-accent:#1c1b19;--xeno-danger:#ef4444;--xeno-danger-text:#f87171;
  --xeno-chrome-seg-track:#1c1b19;--xeno-chrome-seg-thumb:#2e2d2a;
  --di-stage-bg:var(--xeno-canvas);--di-frame-bg:var(--xeno-viewport);--di-band-bg:var(--xeno-surface);
  --di-frame-radius:0px;--di-frame-border:var(--xeno-border);--di-frame-shadow:none;
  --di-control-radius:6px;--di-seg-radius:5px;
}
:root[data-layout='grid'][data-theme='dim']{
  --xeno-canvas:#22211f;--xeno-surface:#2a2926;--xeno-viewport:#31302c;--xeno-field:#262522;--xeno-control:#3d3b37;
  --xeno-border:#47443f;--xeno-border-strong:#5c5852;
  --xeno-text:#f3f1ed;--xeno-muted-text:#bab5ac;--xeno-dim-text:#9a948a;
  --xeno-accent:#f3f1ed;--xeno-accent-hover:#ffffff;--xeno-on-accent:#1c1b19;
  --xeno-chrome-seg-track:#2a2926;--xeno-chrome-seg-thumb:#3d3b37;
}
:root[data-layout='grid'][data-theme='light']{
  --xeno-canvas:#faf9f7;--xeno-surface:#f0efec;--xeno-viewport:#ffffff;--xeno-field:#ffffff;--xeno-control:#f0efec;
  --xeno-border:rgba(0,0,0,.12);--xeno-border-strong:rgba(0,0,0,.22);
  --xeno-text:#1a1815;--xeno-muted-text:#5f5b55;--xeno-dim-text:#6f6b64;
  --xeno-accent:#1a1815;--xeno-accent-hover:#33302b;--xeno-on-accent:#faf9f7;--xeno-danger:#dc2626;--xeno-danger-text:#b42318;
  --xeno-chrome-seg-track:#f0efec;--xeno-chrome-seg-thumb:#ffffff;
}

/* ── Barless Full-Viewport Perimeter + Centered 420px Portrait Instrument ── */
html,body{margin:0;padding:0;min-height:100%}
body{
  font:14px/1.55 var(--xeno-font-sans);
  background:var(--di-stage-bg);
  color:var(--xeno-text);
  min-height:100dvh;
  display:grid;
  grid-template-rows:auto 1fr auto;
  overflow-x:clip;
  -webkit-font-smoothing:antialiased;
}
.hide{display:none!important}

/* Floating top viewport corners */
.xc-di-edge-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 28px 0;background:transparent}
.xc-di-edge-left{display:inline-flex;align-items:center;gap:14px;min-width:0}
.xc-di-brand{display:inline-flex;align-items:center;gap:8px;color:var(--xeno-text);text-decoration:none;flex-shrink:0}
.xc-di-brand__word{font-family:var(--xeno-font-mono);font-size:12px;font-weight:700;letter-spacing:.22em;text-transform:uppercase}
.xc-di-edge-sep{width:1px;height:15px;background:var(--xeno-border-strong);flex-shrink:0}
.xc-di-back{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--xeno-muted-text);text-decoration:none;white-space:nowrap;transition:color 120ms ease}
.xc-di-back:hover{color:var(--xeno-text)}
.xc-di-controls{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.xc-di-seg{display:inline-flex;align-items:center;border:1px solid var(--xeno-border);border-radius:var(--di-seg-radius);overflow:hidden;background:var(--xeno-chrome-seg-track)}
.xc-di-seg button{appearance:none;border:0;margin:0;padding:0 10px;height:28px;font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;background:transparent;color:var(--xeno-muted-text);transition:color 120ms ease,background 120ms ease;width:auto;font-weight:400}
.xc-di-seg button:hover{color:var(--xeno-text)}
.xc-di-seg button[data-active='true']{background:var(--xeno-chrome-seg-thumb);color:var(--xeno-text);font-weight:600;box-shadow:inset 0 0 0 1px var(--xeno-border-strong)}

/* Centered Portrait Stage & Frame */
.xc-di-stage{display:flex;align-items:center;justify-content:center;padding:18px 20px}
.xc-di-frame{
  position:relative;width:100%;max-width:420px;display:flex;flex-direction:column;
  background:var(--di-frame-bg);border:1px solid var(--di-frame-border);
  border-radius:var(--di-frame-radius);box-shadow:var(--di-frame-shadow);
}
:root[data-layout='platform'] .xc-di-frame{overflow:hidden}

/* 4 Swiss + Crosshairs (rendered only when data-layout="swiss") */
.xc-di-cross{display:none;position:absolute;width:11px;height:11px;pointer-events:none;z-index:2}
:root[data-layout='swiss'] .xc-di-cross{display:block}
.xc-di-cross::before,.xc-di-cross::after{content:'';position:absolute;background:var(--xeno-swiss-crosshair,var(--xeno-border-strong))}
.xc-di-cross::before{left:5px;top:0;width:1px;height:11px}
.xc-di-cross::after{top:5px;left:0;width:11px;height:1px}
.xc-di-cross--tl{top:-6px;left:-6px}.xc-di-cross--tr{top:-6px;right:-6px}.xc-di-cross--bl{bottom:-6px;left:-6px}.xc-di-cross--br{bottom:-6px;right:-6px}

/* Band 1: Client Identity + Full-Width 3-Step Monochrome Track */
.xc-di-head{display:flex;flex-direction:column;border-bottom:1px solid var(--xeno-border);background:var(--di-frame-bg)}
.xc-di-client{display:flex;align-items:center;gap:12px;padding:18px 26px 16px;min-width:0}
.xc-di-client__mark{width:34px;height:34px;border-radius:var(--di-control-radius);border:1px solid var(--di-frame-border);background:var(--di-band-bg);color:var(--xeno-text);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.xc-di-client__mark svg{width:15px;height:15px}
.xc-di-client__meta{min-width:0}
.xc-di-client__name{font-size:14px;font-weight:600;letter-spacing:-.01em;color:var(--xeno-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xc-di-client__sub{margin-top:1px;font-size:12px;color:var(--xeno-muted-text)}
.xc-di-stepper{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 26px;border-top:1px solid var(--xeno-border)}
.xc-di-step{display:inline-flex;align-items:center;gap:7px;font-family:var(--xeno-font-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--xeno-muted-text);white-space:nowrap}
.xc-di-step[data-state='active']{color:var(--xeno-text);font-weight:600}
.xc-di-step[data-state='done']{color:var(--xeno-text);font-weight:500}
.xc-di-step__sq{width:7px;height:7px;border-radius:1px;background:transparent;border:1px solid var(--xeno-muted-text);flex-shrink:0}
.xc-di-step[data-state='active'] .xc-di-step__sq{background:var(--xeno-text);border-color:var(--xeno-text)}
.xc-di-step[data-state='done'] .xc-di-step__sq{background:transparent;border:1.5px solid var(--xeno-text)}
.xc-di-step__sep{flex:1;height:1px;background:var(--xeno-border);min-width:10px}

/* Band 2: Portrait Chamber */
.xc-di-body{flex:1;display:flex;flex-direction:column;justify-content:center;padding:34px 26px;background:var(--di-frame-bg);gap:18px}
#consent .xc-di-body{padding:26px 26px;gap:11px;justify-content:flex-start}
#consent .xc-di-title{font-size:17.5px;line-height:1.25}
:root[data-layout='swiss'] #consent .xc-di-title{font-size:18px;line-height:1.2}
#consent .xc-di-sub{margin-top:5px;font-size:12.5px;line-height:1.42}
#consent .xc-di-foot{padding:12px 26px}
.xc-di-eyebrow{font-family:var(--xeno-font-mono);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--xeno-muted-text)}
.xc-eyebrow-live{display:inline-flex;align-items:center;gap:8px}
.xc-di-title{margin:0;font-size:22px;font-weight:600;letter-spacing:-.025em;line-height:1.2;color:var(--xeno-text);overflow-wrap:anywhere}
:root[data-layout='swiss'] .xc-di-title{font-size:26px;font-weight:700;letter-spacing:-.035em;line-height:1.12}
.xc-di-sub{margin:6px 0 0;font-size:13.5px;line-height:1.5;color:var(--xeno-muted-text)}
.xc-di-sub b{color:var(--xeno-text);font-weight:600}

/* Loader Status Chamber */
.spin{width:11px;height:11px;border-radius:9999px;border:1.6px solid var(--xeno-border-strong);border-top-color:var(--xeno-text);animation:spin .75s linear infinite;flex-shrink:0}
@keyframes spin{to{transform:rotate(360deg)}}
.xc-di-facts{margin:2px 0 0;border:1px solid var(--xeno-border);border-radius:var(--di-control-radius);background:var(--di-band-bg)}
.xc-di-fact{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;font-size:13px}
.xc-di-fact+.xc-di-fact{border-top:1px solid var(--xeno-border)}
.xc-di-fact dt{font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--xeno-muted-text);flex-shrink:0}
.xc-di-fact dd{margin:0;color:var(--xeno-text);font-weight:400;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xc-loader-fallback{margin:2px 0 0;font-size:12.5px;color:var(--xeno-muted-text);display:flex;align-items:center;justify-content:space-between;gap:10px}
.xc-loader-fallback button{
  appearance:none;display:inline-flex;align-items:center;height:29px;padding:0 11px;
  border:1px solid var(--xeno-border-strong);border-radius:var(--di-control-radius);
  background:var(--di-frame-bg);color:var(--xeno-text);
  font-family:var(--xeno-font-mono);font-size:10.5px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;
  cursor:pointer;white-space:nowrap;transition:background 120ms ease,border-color 120ms ease;
}
.xc-loader-fallback button:hover{background:var(--xeno-control);border-color:var(--xeno-text)}

/* Consent Capabilities, Agent Picker & Actions */
.as{display:flex;flex-direction:column;gap:0;border:1px solid var(--xeno-border);border-radius:var(--di-control-radius);background:var(--di-band-bg);overflow:hidden}
.as-h{padding:7px 12px 5px;font-family:var(--xeno-font-mono);font-size:10px;font-weight:500;letter-spacing:.1em;text-transform:uppercase;color:var(--xeno-muted-text);border-bottom:1px solid var(--xeno-border)}
.as-list{display:flex;flex-direction:column;gap:0;max-height:132px;overflow:auto}
.as-o{width:100%;margin:0;display:flex;align-items:flex-start;gap:9px;padding:7px 12px;border:0;border-radius:0;background:transparent;color:var(--xeno-text);font:inherit;text-align:left;cursor:pointer;transition:background 120ms ease}
.as-o+.as-o{border-top:1px solid var(--xeno-border)}
.as-o:hover{background:var(--xeno-control)}
.as-o[aria-checked='true']{background:var(--xeno-control)}
.as-o i{flex:none;width:8px;height:8px;margin-top:4px;border:1px solid var(--xeno-muted-text);border-radius:1px;background:transparent}
.as-o[aria-checked='true'] i{border-color:var(--xeno-text);background:var(--xeno-text)}
.as-o span{display:flex;flex-direction:column;gap:1px;min-width:0}
.as-o b{font-size:12.5px;font-weight:600;color:var(--xeno-text);line-height:1.3}
.as-o small{font-size:11.5px;color:var(--xeno-muted-text);line-height:1.3}

.xc-perms{padding:11px 13px;border:1px solid var(--xeno-border);border-radius:var(--di-control-radius);background:var(--di-band-bg)}
.xc-perms__title{font-family:var(--xeno-font-mono);font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--xeno-muted-text);margin-bottom:7px}
.can{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px;font-size:12px;line-height:1.4;color:var(--xeno-text)}
.can li{padding-left:16px;position:relative}
.can li::before{content:'';position:absolute;left:2px;top:.52em;width:5px;height:5px;border-radius:1px;background:var(--xeno-text)}
.can li.no{color:var(--xeno-muted-text)}
.can li.no::before{background:transparent;border:1.5px solid var(--xeno-muted-text);width:5px;height:5px}

.warn{margin:0;padding:8px 12px;border:1px solid var(--xeno-border-strong);border-radius:var(--di-control-radius);background:var(--di-band-bg);font-size:12px;line-height:1.4;color:var(--xeno-muted-text)}
.warn b,.warn span{color:var(--xeno-text);font-weight:500}

.row{display:flex;flex-direction:row;align-items:stretch;gap:8px;margin-top:2px}
.btn-primary,.btn-ghost{
  appearance:none;min-height:36px;padding:0 16px;border-radius:var(--di-control-radius);
  font:400 13.5px/1 var(--xeno-font-sans);cursor:pointer;transition:background 120ms ease,border-color 120ms ease,color 120ms ease,opacity 120ms ease;
}
.btn-primary{flex:1;background:var(--xeno-accent);color:var(--xeno-on-accent);border:1px solid var(--xeno-accent)}
.btn-primary:hover:not(:disabled){background:var(--xeno-accent-hover);border-color:var(--xeno-accent-hover)}
.btn-primary:disabled{opacity:.55;cursor:default}
.btn-primary:focus-visible{outline:none;box-shadow:0 0 0 1px var(--xeno-border-strong)}
.btn-ghost{min-width:102px;background:transparent;color:var(--xeno-muted-text);border:1px solid var(--xeno-border-strong);font-weight:500;white-space:nowrap;padding:0 18px}
.btn-ghost:hover:not(:disabled){border-color:var(--xeno-text);color:var(--xeno-text);background:var(--di-band-bg)}

/* Fallback Sign-In Form */
.xc-form{display:flex;flex-direction:column;gap:12px}
.xc-field{display:flex;flex-direction:column;gap:6px}
.xc-field label{font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--xeno-muted-text)}
.xc-field input{
  width:100%;height:42px;padding:0 12px;background:var(--xeno-field);border:1px solid var(--xeno-border);
  border-radius:var(--di-control-radius);color:var(--xeno-text);font:14px/1 var(--xeno-font-sans);transition:border-color 120ms ease;
}
.xc-field input:focus{outline:none;border-color:var(--xeno-text)}
.err{padding:10px 12px;border:1px solid var(--xeno-border-strong);border-left:2px solid var(--xeno-danger);border-radius:var(--di-control-radius);background:var(--di-band-bg);color:var(--xeno-danger-text);font-size:12.5px;line-height:1.45}
.err:empty{display:none}
.muted{margin:4px 0 0;font-size:13px;color:var(--xeno-muted-text);text-align:center}
.muted a{color:var(--xeno-text);font-weight:500;cursor:pointer;text-decoration:underline;text-underline-offset:3px}

/* Band 3: Contextual Footer inside the portrait frame */
.xc-di-foot{display:flex;flex-direction:column;gap:9px;padding:18px 26px;border-top:1px solid var(--xeno-border);background:var(--di-band-bg);font-size:12.5px;color:var(--xeno-muted-text)}
.xc-di-foot__row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.xc-di-foot__account{margin:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--xeno-muted-text)}
.xc-di-foot__account b{color:var(--xeno-text);font-weight:500}
.xc-di-foot__note{font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--xeno-muted-text);white-space:nowrap;flex-shrink:0}
.xc-di-switch{
  display:inline-flex;align-items:center;padding:2px 8px;border:1px solid var(--xeno-border-strong);border-radius:var(--di-control-radius);
  background:transparent;color:var(--xeno-muted-text);font-family:var(--xeno-font-mono);font-size:10px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;
  text-decoration:none;white-space:nowrap;flex-shrink:0;transition:border-color 120ms ease,color 120ms ease,background 120ms ease;
}
.xc-di-switch:hover{border-color:var(--xeno-text);color:var(--xeno-text);background:var(--xeno-control)}

/* Floating bottom-left viewport links */
.xc-di-foot__sub{margin:0;font-size:12px;color:var(--xeno-muted-text);line-height:1.4}
.xc-di-edge-bottom{display:flex;align-items:center;justify-content:flex-start;padding:0 28px 20px;background:transparent}
.xc-di-edge-links{display:inline-flex;align-items:center;gap:18px;flex-wrap:wrap;font-size:12.5px}
.xc-di-edge-links a{color:var(--xeno-muted-text);text-decoration:none;transition:color 120ms ease}
.xc-di-edge-links a:hover{color:var(--xeno-text)}

button:focus-visible,a:focus-visible{outline:2px solid var(--xeno-muted-text);outline-offset:2px}
@media(max-width:640px){
  .xc-di-edge-top{flex-direction:column;align-items:flex-start;padding:14px 16px 0;gap:10px}
  .xc-di-edge-bottom{padding:0 16px 14px}
  .xc-di-stage{padding:16px 14px}
  .xc-di-client,.xc-di-body,.xc-di-foot{padding-left:16px;padding-right:16px}
  .xc-di-stepper{padding:10px 14px;gap:5px}
  .xc-di-step{font-size:9.5px;letter-spacing:.04em;gap:5px}
  .xc-di-step__sep{min-width:6px}
  .row{flex-direction:column}
  .xc-di-foot__row{flex-wrap:wrap;row-gap:8px}
}
@media(prefers-reduced-motion:reduce){.spin{animation:none}*{transition:none!important}}
</style></head>
<body>
  <div class="xc-di-edge-top">
    <div class="xc-di-edge-left">
      <a href="/" class="xc-di-brand" aria-label="XENO home">
        <svg width="19" height="19" viewBox="0 0 1082 1082" fill="none" aria-hidden="true"><path d="M489.1 219.763L323.457 39.7072L101.649 30.4597C51.6926 28.3769 39.5494 67.5718 39.7224 87.4296L30.4124 310.735L347.816 655.757L475.833 537.987L241.73 283.514C207.644 246.462 222.019 240.156 233.467 241.634L455.275 250.881L489.1 219.763Z" fill="currentColor"/><path d="M861.765 489.52L1041.69 323.704L1050.94 101.684C1053.03 51.6793 1013.87 39.5273 994.024 39.7019L770.9 30.3995L426.135 348.133L543.8 476.263L798.083 241.917C835.108 207.796 841.408 222.184 839.931 233.644L830.674 455.664L861.765 489.52Z" fill="currentColor"/><path d="M592.871 862.143L758.514 1042.2L980.322 1051.45C1030.28 1053.53 1042.42 1014.33 1042.25 994.477L1051.56 771.171L734.155 426.15L606.138 543.919L840.241 798.392C874.327 835.444 859.952 841.751 848.504 840.272L626.696 831.025L592.871 862.143Z" fill="currentColor"/><path d="M220.763 592.907L40.7063 758.55L31.4588 980.358C29.3761 1030.31 68.5709 1042.46 88.4287 1042.28L311.735 1051.59L656.756 734.191L538.986 606.174L284.514 840.277C247.462 874.363 241.155 859.988 242.633 848.54L251.881 626.733L220.763 592.907Z" fill="currentColor"/></svg>
        <span class="xc-di-brand__word">XENO</span>
      </a>
      <span class="xc-di-edge-sep" aria-hidden="true"></span>
      <a href="/" class="xc-di-back"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>Back to home</a>
    </div>
    <div class="xc-di-controls">
      <div role="group" aria-label="Design layout" class="xc-di-seg" id="segLayout">
        <button type="button" data-set-layout="grid">grid</button>
        <button type="button" data-set-layout="platform">platform</button>
        <button type="button" data-set-layout="swiss">swiss</button>
      </div>
      <div role="group" aria-label="Theme" class="xc-di-seg" id="segTheme">
        <button type="button" data-set-theme="dark">dark</button>
        <button type="button" data-set-theme="dim">dim</button>
        <button type="button" data-set-theme="light">light</button>
      </div>
    </div>
  </div>

  <main class="xc-di-stage">
    <!-- View 1: Automatic SSO / Authorization Handoff Loader -->
    <section id="loader" class="xc-di-frame" aria-label="Single sign-on">
      <span class="xc-di-cross xc-di-cross--tl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--tr" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--bl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--br" aria-hidden="true"></span>
      <div class="xc-di-head">
        <div class="xc-di-client">
          <div class="xc-di-client__mark" aria-hidden="true"><svg viewBox="0 0 1082 1082" fill="currentColor"><path d="M489.1 219.763L323.457 39.7072L101.649 30.4597C51.6926 28.3769 39.5494 67.5718 39.7224 87.4296L30.4124 310.735L347.816 655.757L475.833 537.987L241.73 283.514C207.644 246.462 222.019 240.156 233.467 241.634L455.275 250.881L489.1 219.763Z"/><path d="M861.765 489.52L1041.69 323.704L1050.94 101.684C1053.03 51.6793 1013.87 39.5273 994.024 39.7019L770.9 30.3995L426.135 348.133L543.8 476.263L798.083 241.917C835.108 207.796 841.408 222.184 839.931 233.644L830.674 455.664L861.765 489.52Z"/><path d="M592.871 862.143L758.514 1042.2L980.322 1051.45C1030.28 1053.53 1042.42 1014.33 1042.25 994.477L1051.56 771.171L734.155 426.15L606.138 543.919L840.241 798.392C874.327 835.444 859.952 841.751 848.504 840.272L626.696 831.025L592.871 862.143Z"/><path d="M220.763 592.907L40.7063 758.55L31.4588 980.358C29.3761 1030.31 68.5709 1042.46 88.4287 1042.28L311.735 1051.59L656.756 734.191L538.986 606.174L284.514 840.277C247.462 874.363 241.155 859.988 242.633 848.54L251.881 626.733L220.763 592.907Z"/></svg></div>
          <div class="xc-di-client__meta">
            <div class="xc-di-client__name">${app}</div>
            <div class="xc-di-client__sub">Single sign-on · xenosystem.ai</div>
          </div>
        </div>
        <div class="xc-di-stepper" aria-label="Authorization steps">
          <div class="xc-di-step" id="st1" data-state="active"><span class="xc-di-step__sq" aria-hidden="true"></span><span>01 Sign in</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" id="st2" data-state="pending"><span class="xc-di-step__sq" aria-hidden="true"></span><span>02 Verify</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" id="st3" data-state="pending"><span class="xc-di-step__sq" aria-hidden="true"></span><span>03 Return</span></div>
        </div>
      </div>
      <div class="xc-di-body">
        <div>
          <div class="xc-di-eyebrow xc-eyebrow-live"><span class="spin" aria-hidden="true"></span><span id="loaderEyebrow">Step 01 · Session Check</span></div>
          <h1 class="xc-di-title" id="status" role="status" aria-live="polite" style="margin-top:8px">Checking your XENO session…</h1>
          <p class="xc-di-sub">Confirming your browser session for <b id="app">${app}</b>.</p>
        </div>
        <dl class="xc-di-facts">
          <div class="xc-di-fact"><dt>Destination</dt><dd id="factDest">${app}</dd></div>
          <div class="xc-di-fact"><dt>Protocol</dt><dd>OAuth 2.0 · PKCE</dd></div>
          <div class="xc-di-fact"><dt>Status</dt><dd id="factStatus">Verifying session</dd></div>
        </dl>
        <div class="xc-loader-fallback">
          <span>Not redirected automatically?</span>
          <button type="button" id="loaderManual">Sign in manually</button>
        </div>
      </div>
      <div class="xc-di-foot">
        <div class="xc-di-foot__row">
          <span class="xc-di-foot__account"><b>XENO Identity</b></span>
          <span class="xc-di-foot__note">Secured SSO</span>
        </div>
        <p class="xc-di-foot__sub">Single-use authorization code. Never share your link.</p>
      </div>
    </section>

    <!-- View 2: Third-party / MCP OAuth Consent -->
    <section id="consent" class="xc-di-frame hide" role="dialog" aria-labelledby="cTitle">
      <span class="xc-di-cross xc-di-cross--tl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--tr" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--bl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--br" aria-hidden="true"></span>
      <div class="xc-di-head">
        <div class="xc-di-client">
          <div class="xc-di-client__mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg></div>
          <div class="xc-di-client__meta">
            <div class="xc-di-client__name" id="cHeadName">${app}</div>
            <div class="xc-di-client__sub">OAuth 2.0 application</div>
          </div>
        </div>
        <div class="xc-di-stepper" aria-label="Authorization steps">
          <div class="xc-di-step" data-state="done"><span class="xc-di-step__sq" aria-hidden="true"></span><span>01 Account</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" data-state="active"><span class="xc-di-step__sq" aria-hidden="true"></span><span>02 Consent</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" data-state="pending"><span class="xc-di-step__sq" aria-hidden="true"></span><span>03 Connect</span></div>
        </div>
      </div>
      <div class="xc-di-body">
        <div>
          <div class="xc-di-eyebrow">Step 02 · Access Approval</div>
          <h1 class="xc-di-title" id="cTitle" style="margin-top:6px"><span id="cName"></span> wants to work on your tasks</h1>
          <p class="xc-di-sub">It will act as <b id="cWho">your agent</b> in XENO Tasks — everything it does is shown as the agent's, and you can disconnect it at any time.</p>
        </div>
        <div id="cAs" class="as hide"><div class="as-h">Act as</div><div id="cAsList" class="as-list" role="radiogroup" aria-label="Which agent it acts as"></div></div>
        <div class="xc-perms">
          <div class="xc-perms__title"><span id="cPermApp">${app}</span> will be able to</div>
          <ul class="can"><li>See the tasks you can see, and the projects they are in</li><li id="cWrite">Take tasks, comment, report what it is doing, and send work for review — never accept its own work</li><li class="no">Nothing else: no chats, files, billing or account settings</li></ul>
        </div>
        <p class="warn">This app registered itself and has not been reviewed by XENO. Only continue if you started this sign-in from <span id="cApp"></span>. You will be sent back to <b id="cWhere"></b>.</p>
        <div class="row">
          <button id="cAllow" type="button" class="btn-primary">Authorize connection</button>
          <button id="cDeny" type="button" class="btn-ghost">Decline</button>
        </div>
      </div>
      <div class="xc-di-foot">
        <div class="xc-di-foot__row">
          <p id="cAccount" class="xc-di-foot__account"></p>
          <a id="cSwitch" class="xc-di-switch" href="#" aria-label="Use a different account" title="Use a different account">Switch</a>
        </div>
      </div>
    </section>

    <!-- View 3: Fallback Sign-In / Sign-Up Card -->
    <section id="cardWrap" class="xc-di-frame hide" aria-label="Sign in">
      <span class="xc-di-cross xc-di-cross--tl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--tr" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--bl" aria-hidden="true"></span>
      <span class="xc-di-cross xc-di-cross--br" aria-hidden="true"></span>
      <div class="xc-di-head">
        <div class="xc-di-client">
          <div class="xc-di-client__mark" aria-hidden="true"><svg viewBox="0 0 1082 1082" fill="currentColor"><path d="M489.1 219.763L323.457 39.7072L101.649 30.4597C51.6926 28.3769 39.5494 67.5718 39.7224 87.4296L30.4124 310.735L347.816 655.757L475.833 537.987L241.73 283.514C207.644 246.462 222.019 240.156 233.467 241.634L455.275 250.881L489.1 219.763Z"/><path d="M861.765 489.52L1041.69 323.704L1050.94 101.684C1053.03 51.6793 1013.87 39.5273 994.024 39.7019L770.9 30.3995L426.135 348.133L543.8 476.263L798.083 241.917C835.108 207.796 841.408 222.184 839.931 233.644L830.674 455.664L861.765 489.52Z"/><path d="M592.871 862.143L758.514 1042.2L980.322 1051.45C1030.28 1053.53 1042.42 1014.33 1042.25 994.477L1051.56 771.171L734.155 426.15L606.138 543.919L840.241 798.392C874.327 835.444 859.952 841.751 848.504 840.272L626.696 831.025L592.871 862.143Z"/><path d="M220.763 592.907L40.7063 758.55L31.4588 980.358C29.3761 1030.31 68.5709 1042.46 88.4287 1042.28L311.735 1051.59L656.756 734.191L538.986 606.174L284.514 840.277C247.462 874.363 241.155 859.988 242.633 848.54L251.881 626.733L220.763 592.907Z"/></svg></div>
          <div class="xc-di-client__meta">
            <div class="xc-di-client__name">${app}</div>
            <div class="xc-di-client__sub">XENO Account</div>
          </div>
        </div>
        <div class="xc-di-stepper" aria-label="Sign-in steps">
          <div class="xc-di-step" data-state="active"><span class="xc-di-step__sq" aria-hidden="true"></span><span>01 Sign in</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" data-state="pending"><span class="xc-di-step__sq" aria-hidden="true"></span><span>02 Authorize</span></div>
          <span class="xc-di-step__sep" aria-hidden="true"></span>
          <div class="xc-di-step" data-state="pending"><span class="xc-di-step__sq" aria-hidden="true"></span><span>03 Continue</span></div>
        </div>
      </div>
      <div class="xc-di-body">
        <div>
          <div class="xc-di-eyebrow">Step 01 · Account Sign-In</div>
          <h1 class="xc-di-title" id="title" style="margin-top:6px">Sign in to continue</h1>
          <p class="xc-di-sub">Continue to <b id="app2">${app}</b> with your XENO account.</p>
        </div>
        <form id="form" class="xc-form" autocomplete="on">
          <div id="nameRow" class="xc-field hide"><label for="name">Name</label><input id="name" type="text" placeholder="Jane Doe"></div>
          <div class="xc-field"><label for="email">Email</label><input id="email" type="email" placeholder="you@company.com" required></div>
          <div class="xc-field"><label for="password">Password</label><input id="password" type="password" placeholder="••••••••" required></div>
          <div class="err" id="err"></div>
          <button id="submit" type="submit" class="btn-primary">Sign in &amp; continue</button>
          <p class="muted"><span id="toggleText">New to XENO?</span> <a id="toggle">Create an account</a></p>
        </form>
      </div>
      <div class="xc-di-foot">
        <div class="xc-di-foot__row">
          <span class="xc-di-foot__account"><b>XENO Account</b></span>
          <span class="xc-di-foot__note">xenosystem.ai</span>
        </div>
      </div>
    </section>
  </main>

  <div class="xc-di-edge-bottom">
    <nav class="xc-di-edge-links" aria-label="Legal and help">
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="/support">Help</a>
      <a href="/contact">Contact</a>
    </nav>
  </div>
<script>
(function(){
  var rEl=document.documentElement;
  function syncSegs(){
    var curL=rEl.getAttribute('data-layout')||'swiss';
    var curT=rEl.getAttribute('data-theme')||'dark';
    [].forEach.call(document.querySelectorAll('[data-set-layout]'),function(b){var on=b.getAttribute('data-set-layout')===curL;b.setAttribute('data-active',String(on));b.setAttribute('aria-pressed',String(on));});
    [].forEach.call(document.querySelectorAll('[data-set-theme]'),function(b){var on=b.getAttribute('data-set-theme')===curT;b.setAttribute('data-active',String(on));b.setAttribute('aria-pressed',String(on));});
  }
  syncSegs();
  document.addEventListener('click',function(ev){
    var b=ev.target&&ev.target.closest&&ev.target.closest('[data-set-layout],[data-set-theme]');
    if(!b) return;
    var nl=b.getAttribute('data-set-layout');
    var nt=b.getAttribute('data-set-theme');
    if(nl){ rEl.setAttribute('data-layout',nl); try{localStorage.setItem('xeno.gate-layout',nl);}catch(e){} }
    if(nt){ rEl.setAttribute('data-theme',nt); try{localStorage.setItem('xeno.gate-theme',nt);}catch(e){} }
    syncSegs();
  });

  var p=new URLSearchParams(location.search);
  var $=function(id){return document.getElementById(id)};
  try{var ru=p.get('redirect_uri');if(ru&&$('factDest')) $('factDest').textContent=new URL(ru).host||$('factDest').textContent;}catch(e){}
  if($('loaderManual')) $('loaderManual').onclick=function(){ toAuth(); };
  // Hand unauthenticated users to the canonical human login route. The login
  // UI derives its consent label from this validated authorize transaction.
  // prompt=none: never a form. Answer the client on its (already validated) redirect_uri with the OIDC error code.
  function silentError(code){
    var back=new URL(p.get('redirect_uri'));
    back.searchParams.set('error',code);
    if(p.get('state')) back.searchParams.set('state',p.get('state'));
    location.replace(back.toString());
  }
  var silent=p.get('prompt')==='none';
  function toAuth(){
    if(silent){ silentError('login_required'); return; }
    var resume=new URL(location.href);
    if(p.get('prompt')==='login') resume.searchParams.set('stepup_complete','1');
    location.href='/login?returnUrl='+encodeURIComponent(resume.pathname+resume.search);
  }
  var mode='signin';
  function show(el,on){el.classList[on?'remove':'add']('hide')}
  function setStatus(t){
    show($('loader'),true);show($('cardWrap'),false);show($('consent'),false);
    $('status').textContent=t;
    var authorizing=t&&t.indexOf('Checking')<0;
    if($('st1')) $('st1').setAttribute('data-state',authorizing?'done':'active');
    if($('st2')) $('st2').setAttribute('data-state',authorizing?'active':'pending');
    if($('loaderEyebrow')) $('loaderEyebrow').textContent=authorizing?'Step 02 · Authorizing':'Step 01 · Session Verification';
    if($('factStatus')) $('factStatus').textContent=authorizing?(t.indexOf('Cancel')===0?'Cancelling sign-in':'Authorizing access'):'Verifying session';
  }
  function showForm(msg){show($('loader'),false);show($('consent'),false);show($('cardWrap'),true);$('err').textContent=msg||''}
  function fail(msg){$('err').textContent=msg;$('submit').disabled=false;$('submit').textContent=mode==='signup'?'Create account & continue':'Sign in & continue'}

  function csrf(){
    var hit=document.cookie.split(';').map(function(v){return v.trim()}).find(function(v){return v.indexOf('__Host-xeno_csrf=')===0||v.indexOf('xeno_csrf=')===0});
    return hit?decodeURIComponent(hit.slice(hit.indexOf('=')+1)):'';
  }
  function continueWith(extra){
    setStatus(extra&&extra.deny?'Cancelling…':'Signing you in…');
    fetch('/api/oauth2/authorize',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-xeno-csrf':csrf()},
      body:JSON.stringify(Object.assign((extra&&extra.actAs!==null&&extra.actAs!==undefined)?{act_as:extra.actAs}:{},{consent:!!(extra&&extra.consent),deny:!!(extra&&extra.deny),client_id:p.get('client_id'),redirect_uri:p.get('redirect_uri'),scope:p.get('scope'),code_challenge:p.get('code_challenge'),code_challenge_method:p.get('code_challenge_method'),state:p.get('state'),nonce:p.get('nonce'),prompt:p.get('prompt'),max_age:p.get('max_age'),acr_values:p.get('acr_values')}))})
    .then(function(r){ if(r.status===401){ toAuth(); throw 0;} return r.json(); })
    .then(function(d){ if(d&&d.redirect){ if($('st2')) $('st2').setAttribute('data-state','done'); if($('st3')) $('st3').setAttribute('data-state','active'); if($('factStatus')) $('factStatus').textContent='Redirecting…'; location.href=d.redirect; } else if(silent){ silentError(d&&d.error==='consent_required'?'consent_required':(d&&d.error==='login_required'?'login_required':'interaction_required')); } else if(d&&d.error==='consent_required'){ showConsent(d.consent); } else { showForm((d&&(d.error_description||d.error))||'Authorization failed'); } })
    .catch(function(e){ if(e!==0){ if(silent) silentError('interaction_required'); else showForm('Error: '+(e&&e.message||e)); } });
  }

  var actAs=null;
  function showConsent(c){
    var w=$('consent'); var tx=function(id,v){$(id).textContent=v};
    var ags=c.agents||[];
    tx('cAccount',c.accountLabel?'Signed in as '+c.accountLabel:'Signed in to your XENO account');
    if($('cHeadName')&&c.name) tx('cHeadName',c.name);
    if($('cPermApp')&&c.name) tx('cPermApp',c.name);
    if(ags.length){
      var list=$('cAsList'); list.textContent='';
      var opts=[{id:'',name:'Its own agent',description:'A new agent named after '+c.name+', made for this app'}].concat(ags);
      actAs=String(ags[0].id);
      opts.forEach(function(o){
        var b=document.createElement('button'); b.type='button'; b.className='as-o'; b.setAttribute('role','radio'); b.dataset.id=o.id;
        var i=document.createElement('i'); var sp=document.createElement('span'); var bb=document.createElement('b'); bb.textContent=o.name;
        var sm=document.createElement('small'); sm.textContent=(o.division?o.division+' · ':'')+(o.description||'');
        sp.appendChild(bb); if(sm.textContent) sp.appendChild(sm); b.appendChild(i); b.appendChild(sp);
        b.onclick=function(){ actAs=o.id; [].forEach.call(list.children,function(x){x.setAttribute('aria-checked',String(x.dataset.id===String(o.id)))}); tx('cWho',o.id?o.name:'your agent'); };
        list.appendChild(b);
      });
      [].forEach.call(list.children,function(x){x.setAttribute('aria-checked',String(x.dataset.id===actAs))});
      tx('cWho',ags[0].name); show($('cAs'),true);
    }
    tx('cName',c.name); tx('cApp',c.name); tx('cWhere',c.sendsTo||'the app');
    var can=c.scopes||[]; $('cWrite').hidden=can.indexOf('tasks:write')<0;
    // WORKSPACE AGENT SURFACE P2: a client asking for areas beyond Tasks says exactly which, and the Tasks-only lines go
    var AREA={'storage:read':'See your files and folders','storage:write':'Make folders and upload files to your Storage','share:create':'Share a folder by a link that needs sign-in — never a public link',
      'library:read':'See your Library','library:write':'Add to your Library','tasks:read':'See your tasks and projects','tasks:write':'Take, comment on and move tasks — never accept its own work',
      'chat:read':'Read your chats','chat:write':'Write in your chats','agents:read':'See your agents','agents:write':'Change your agents','wallet:read':'See your credits and budgets',
      'wallet:spend':'Spend your credits, within budget — large spends ask you again','workspace:read':'See your workspaces and members','workspace:admin':'Change workspace settings and members',
      'places:read':'See your Places','places:write':'Change Place layouts','marketplace:read':'See the Marketplace','marketplace:write':'Change your Marketplace listings','forum:read':'Read the Forum','forum:write':'Post in the Forum as your agent'};
    var wide=can.filter(function(s){return AREA[s]&&s.indexOf('tasks:')!==0;}).length>0;
    if(wide){
      tx('cTitle',''); $('cTitle').appendChild(document.createTextNode(c.name+' wants to work in your XENO workspace'));
      var ul=document.querySelector('#consent ul.can'); ul.textContent='';
      can.filter(function(s){return AREA[s];}).forEach(function(s){var li=document.createElement('li'); li.textContent=AREA[s]; ul.appendChild(li);});
      var no=document.createElement('li'); no.className='no'; no.textContent='Nothing else. Actions that cannot be undone ask you to sign in again.'; ul.appendChild(no);
    }
    $('cAllow').disabled=false;
    show($('loader'),false); show($('cardWrap'),false); show(w,true);
    $('cAllow').focus();
  }
  $('cAllow').onclick=function(){ $('cAllow').disabled=true; continueWith({consent:true,actAs:actAs}); };
  $('cDeny').onclick=function(){ continueWith({deny:true}); };
  $('cSwitch').onclick=function(event){event.preventDefault();var resume=new URL(location.href);resume.searchParams.set('prompt','login');resume.searchParams.delete('stepup_complete');location.href=resume.pathname+resume.search;};
  $('toggle').onclick=function(){
    mode=mode==='signin'?'signup':'signin';
    show($('nameRow'),mode==='signup');
    $('title').textContent=mode==='signup'?'Create your XENO account':'Sign in to continue';
    $('submit').textContent=mode==='signup'?'Create account & continue':'Sign in & continue';
    $('toggleText').textContent=mode==='signup'?'Already have an account?':'New to XENO?';
    $('toggle').textContent=mode==='signup'?'Sign in':'Create an account';
    $('err').textContent='';
  };

  $('form').onsubmit=function(e){
    e.preventDefault();
    var email=$('email').value.trim(), password=$('password').value, name=$('name').value.trim();
    if(!email||!password){ return fail('Email and password are required.'); }
    $('submit').disabled=true; $('submit').textContent='Please wait…'; $('err').textContent='';
    var url=mode==='signup'?'/api/auth/register':'/api/auth/login';
    var body=mode==='signup'
      ? {email:email,password:password,username:email.split('@')[0].slice(0,20),display_name:name||email.split('@')[0]}
      : {email:email,password:password};
    fetch(url,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-xeno-session-mode':'browser'},body:JSON.stringify(body)})
      .then(function(r){return r.json()}).then(function(d){
        if(d&&d.success){ continueWith(); }
        else if(d&&d.code==='two_step_required'){ location.href='/login?two_step=1&returnUrl='+encodeURIComponent(location.pathname+location.search); }
        else { fail((d&&d.error)||'Sign-in failed. Check your details and try again.'); }
      }).catch(function(e){ fail('Network error: '+(e&&e.message||e)); });
  };

  // Entry: the server-held cookie is the only browser credential. Attempt the
  // grant and let a 401 hand the user to the canonical login screen.
  if(p.get('prompt')==='login'&&p.get('stepup_complete')!=='1'){ toAuth(); }
  else { continueWith(); }
})();
</script></body></html>`);
});

// POST /oauth2/authorize — authenticated; issues an auth code, returns the redirect.
// (API-driven: the platform frontend calls this with the logged-in user's token,
//  then performs the browser redirect to redirect_uri?code=…&state=…)
router.post('/authorize', authMiddleware, async (req, res) => {
  try {
    const b = req.body || {};
    const client = await validateAuthorizationRequest(req.db, {
      clientId: b.client_id, redirectUri: b.redirect_uri, codeChallenge: b.code_challenge, codeChallengeMethod: b.code_challenge_method,
    });
    if (client.dynamic && b.consent !== true) {
      if (b.deny === true) {
        const sep = String(b.redirect_uri).includes('?') ? '&' : '?';
        return res.json({ redirect: `${b.redirect_uri}${sep}error=access_denied&error_description=${encodeURIComponent('The person declined')}${b.state ? `&state=${encodeURIComponent(b.state)}` : ''}` });
      }
      let host = ''; try { const u = new URL(b.redirect_uri); host = u.protocol === 'http:' ? 'this computer' : u.protocol === 'https:' ? u.host : u.protocol.slice(0, -1); } catch { host = ''; }
      const agents = (await req.db.query(`SELECT ai.public_id AS id, COALESCE(u.display_name, u.username) AS name, ai.description, d.name AS division
          FROM agent_identities ai JOIN users u ON u.id = ai.user_id
          LEFT JOIN workforce_division_ownership o ON o.resource_id = ai.workforce_resource_id LEFT JOIN workforce_divisions d ON d.id = o.division_id
         WHERE ai.owner_user_id = $1 AND ai.status = 'active' AND ai.public_id IS NOT NULL
           AND COALESCE(ai.agent_origin, '') NOT IN ('mcp', 'forum-loop-d', 'status-probe') ORDER BY ai.created_at`, [req.user.id])).rows;
      return res.status(400).json({ error: 'consent_required', consent: { name: client.name, registeredAt: client.created_at, sendsTo: host, agents,
        scopes: (client.allowed_scopes || []).filter((s) => s !== 'openid') } });
    }
    // "Act as": bind this app to one of the person's own agents (by its agt_ id), or clear the binding ("" = the
    // app's own agent). Only on the consent step of a self-registered client; an unknown or foreign id is refused.
    if (client.dynamic && b.consent === true && Object.hasOwn(b, 'act_as')) {
      let agentUserId = null;
      if (b.act_as) {
        const a = (await req.db.query(`SELECT user_id FROM agent_identities WHERE public_id = $1 AND owner_user_id = $2 AND status = 'active'`, [String(b.act_as), req.user.id])).rows[0];
        if (!a) return res.status(400).json({ error: 'invalid_request', error_description: 'unknown agent' });
        agentUserId = String(a.user_id);
      }
      await bindClientAgent(req.db, req.user.id, b.client_id, agentUserId);
    }
    const code = await createAuthorizationCode(req.db, {
      clientId: b.client_id,
      userId: req.user.id,
      redirectUri: b.redirect_uri,
      scope: b.scope,
      codeChallenge: b.code_challenge,
      codeChallengeMethod: b.code_challenge_method,
      nonce: b.nonce,
      authTime: req.auth?.authTime ? new Date(Number(req.auth.authTime) * 1000) : new Date(0),
      prompt: b.prompt || null,
      maxAge: b.max_age,
      acr: b.acr_values || null,
    });
    const sep = String(b.redirect_uri).includes('?') ? '&' : '?';
    const redirect = `${b.redirect_uri}${sep}code=${encodeURIComponent(code)}${b.state ? `&state=${encodeURIComponent(b.state)}` : ''}`;
    res.json({ code, redirect });
  } catch (e) { sendOauthError(res, e); }
});

// POST /oauth2/token — public; grant_type dispatch. A product client below its
// version floor is refused first (middleware/requireSupportedClient.js,
// requireSupportedTokenClient) — the only lever that reaches builds which send no
// identity of their own.
router.post('/token', requireSupportedTokenClient, async (req, res) => {
  const b = req.body || {};
  // The provider this token endpoint belongs to: the tokens it mints carry its issuer (config/hosts.js).
  const iss = issuerForHost(req.headers.host);
  try {
    if (b.grant_type === 'urn:ietf:params:oauth:grant-type:token-exchange' && isDepotExchange(b)) {
      // XENO Depot (services/depotAuthority.js): Lore's client exchanges a Bearer Depot token, or an xdp_ credential,
      // for a short token carrying one repo's grants. Its own rules; never the platform's DPoP-bound exchange below.
      // depot_run_id + depot_run_deadline (unix seconds): a CI run's read-only, run-scoped archive token (XO - RUNNER).
      const run = b.depot_run_id !== undefined ? { id: b.depot_run_id, deadline: b.depot_run_deadline } : null;
      return res.json(await depotExchangeGrant(req.db, {
        subjectToken: b.subject_token, subjectTokenType: b.subject_token_type, resource: b.resource, scope: b.scope, run, iss,
      }));
    }
    if (b.grant_type === 'urn:ietf:params:oauth:grant-type:token-exchange') {
      const auth = /^DPoP\s+(.+)$/i.exec(String(req.headers.authorization || ''));
      if (!auth || auth[1] !== b.subject_token) {
        throw Object.assign(new Error('subject token must match DPoP authorization'), { oauthError: 'invalid_grant', statusCode: 400 });
      }
      const subjectPayload = await verifyAccessToken(req.db, b.subject_token);
      const hubProof = await verifyDpopProof(req.db, {
        proof: String(req.headers.dpop || ''), method: 'POST', url: `${iss}/api/oauth2/token`,
        accessToken: b.subject_token, requiredJkt: subjectPayload.cnf?.jkt,
      });
      // XENO Connect: the client's own key, not the Hub broker — see services/connectAuthority.js.
      if (b.audience === CONNECT_AUDIENCE) {
        return res.json(await connectExchangeGrant(req.db, {
          subjectPayload, proofJkt: hubProof.jkt,
          subjectTokenType: b.subject_token_type, requestedTokenType: b.requested_token_type,
          resource: b.resource, audience: b.audience, scope: b.scope,
        }));
      }
      return res.json(await tokenExchangeGrant(req.db, {
        subjectToken: b.subject_token, subjectPayload, hubDpopJkt: hubProof.jkt,
        subjectTokenType: b.subject_token_type, requestedTokenType: b.requested_token_type,
        resource: b.resource, audience: b.audience, scope: b.scope,
        childClientId: b.child_client_id, childPublicJwk: b.child_jwk,
        brokerAssertion: b.broker_assertion,
      }));
    }
    const dpop = req.headers.dpop
      ? await verifyDpopProof(req.db, {
        proof: String(req.headers.dpop), method: 'POST', url: `${iss}/api/oauth2/token`,
      })
      : null;
    if (b.grant_type === 'authorization_code') {
      return res.json(await exchangeAuthorizationCode(req.db, {
        code: b.code, clientId: b.client_id, redirectUri: b.redirect_uri, codeVerifier: b.code_verifier,
        dpopJkt: dpop?.jkt || null, iss,
      }));
    }
    if (b.grant_type === 'refresh_token') {
      return res.json(await refreshTokenGrant(req.db, {
        refreshToken: b.refresh_token, clientId: b.client_id, dpopJkt: dpop?.jkt || null,
        rotationId: b.rotation_id, iss, host: req.headers.host,
      }));
    }
    if (b.grant_type === 'urn:ietf:params:oauth:grant-type:device_code') {
      return res.json(await deviceTokenGrant(req.db, {
        deviceCode: b.device_code, clientId: b.client_id, dpopJkt: dpop?.jkt || null, iss,
      }));
    }
    return res.status(400).json({ error: 'unsupported_grant_type' });
  } catch (e) {
    // WHY a token request was refused, in the log (a Spawn sign-in failed with invalid_grant and the log said only 400).
    // The reasons are fixed strings; the code appears as its first 8 characters only, the prefix an operator queries by.
    const b = req.body || {};
    console.warn(`[oauth2] token refused grant=${String(b.grant_type || '').slice(0, 60)} client=${String(b.client_id || '').slice(0, 64)} error=${e.oauthError || 'invalid_request'} reason=${JSON.stringify(String(e.message || '').slice(0, 120))}${typeof b.code === 'string' ? ` code=${b.code.slice(0, 8)}…` : ''}`);
    sendOauthError(res, e);
  }
});

// POST /oauth2/device_authorization — public; start the device grant.
router.post('/device_authorization', async (req, res) => {
  try {
    res.json(await startDeviceAuthorization(req.db, { clientId: (req.body || {}).client_id, scope: (req.body || {}).scope, requestCountry: countryFromRequest(req) }));
  } catch (e) { sendOauthError(res, e); }
});

// POST /oauth2/revoke — RFC 7009; revoke a refresh token + its family. Public, so
// it accepts ONLY a token (proof of possession) — NEVER a sid (that would let
// anyone log out any session). sid-based logout is on /end_session (authed).
//
// The three answers, and why each one is the answer:
//  - 200 {} — the token was revoked, or it is not a live token (unknown, expired,
//    already revoked). RFC 7009 §2.2 requires this: the client cannot act on the
//    difference, and the response must not reveal which tokens exist.
//  - 400 invalid_request — the `token` parameter is missing, empty or not a string.
//    RFC 7009 §2.1 makes it REQUIRED, and RFC 6749 §5.2 names a request that lacks a
//    required parameter invalid_request. Refused before the database is touched.
//  - 503 temporarily_unavailable — the revocation write failed. Answering 200 would
//    tell the client a token is dead while it may still be usable. The cause is
//    logged below by its error code or name, never its message. The body says nothing about it. Retrying is safe, because the
//    state writes in revokeToken are idempotent.
const REVOKE_UNAVAILABLE = 'The revocation service is temporarily unavailable. Retry the request.';

router.post('/revoke', async (req, res) => {
  const token = (req.body || {}).token;
  if (typeof token !== 'string' || token === '') {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: 'the token parameter is required and must be a non-empty string',
    });
  }
  try {
    await revokeToken(req.db, { token });
    return res.status(200).json({});
  } catch (error) {
    // The token itself is not logged: this line carries only the error's code, not its
    // message: a driver's message can name the database host, role and database. The token never enters a query (revokeToken queries its hash).
    console.error('[oauth2/revoke] revocation failed, answering 503:', error?.code || error?.name || 'error');
    return res.status(503).json({ error: 'temporarily_unavailable', error_description: REVOKE_UNAVAILABLE });
  }
});

// POST /oauth2/introspect — RFC 7662; phantom-token edge validation.
router.post('/introspect', async (req, res) => {
  try {
    res.json(await introspectToken(req.db, { token: (req.body || {}).token }));
  } catch (e) { res.json({ active: false }); }
});

// POST /oauth2/end_session — revoke the authenticated token's OWN session. The
// SID comes from the verified token, never the body (foreign-SID revocation bug).
router.post('/end_session', authMiddleware, requireDpopIfBound, async (req, res) => {
  try {
    res.status(200).json(await endSession(req.db, { sid: req.auth?.sid, userId: req.user.id }));
  } catch (e) { sendOauthError(res, e); }
});

// POST /oauth2/logout_everywhere — subject-keyed global revocation. Until the
// interactive step-up transaction lands, a freshly authenticated OIDC session
// (auth_time <= 5m) is the fail-closed step-up proof accepted here.
router.post(
  '/logout_everywhere',
  authMiddleware,
  requireDpopIfBound,
  requireRecentOidcAuth({ scope: 'account:logout', clients: ['xeno-hub', 'xeno-web'] }),
  async (req, res) => {
  try {
    res.status(200).json(await logoutEverywhere(req.db, { userId: req.user.id }));
  } catch (e) { sendOauthError(res, e); }
  },
);

router.post(
  '/broker/installations',
  authMiddleware,
  requireDpopIfBound,
  requireRecentOidcAuth({ scope: 'broker:enroll', clients: ['xeno-hub'] }),
  async (req, res) => {
    try {
      res.status(201).json(await enrollBrokerInstallation(req.db, {
        userId: req.user.id, publicKeyJwk: (req.body || {}).public_jwk,
      }));
    } catch (e) { sendOauthError(res, e); }
  },
);

// POST /oauth2/device/approve — authenticated; the activate UI calls this.
router.post('/device/inspect', authMiddleware, async (req, res) => {
  try {
    // viewer_country: where THIS browser is, so the page can warn when the request started elsewhere
    res.json({ ...(await inspectDeviceAuthorization(req.db, { userCode: (req.body || {}).user_code })), viewer_country: countryFromRequest(req) });
  } catch (e) { sendOauthError(res, e); }
});

router.post('/device/approve', authMiddleware, async (req, res) => {
  try {
    res.json(await approveDevice(req.db, { userCode: (req.body || {}).user_code, userId: req.user.id }));
  } catch (e) { sendOauthError(res, e); }
});

router.post('/device/deny', authMiddleware, async (req, res) => {
  try {
    res.json(await denyDevice(req.db, { userCode: (req.body || {}).user_code }));
  } catch (e) { sendOauthError(res, e); }
});

export default router;
