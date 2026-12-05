import React, { useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import {
  AuthShell,
  CredentialForm,
  OrDivider,
  SocialSignIn,
  type AuthShellLayout,
  type AuthSpecRow,
} from '@xenosystem/components/auth';
import { Button } from '@xenosystem/elements-react';
import { transitionThemeWithWave } from '@xenosystem/blocks/shell';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getAuthApp } from '../lib/authApps';
import {
  authClientId,
  authPath,
  authReturnUrl,
  locationReturnPath,
  type AuthMode,
} from '../lib/authRouting.js';
import { stashReturnUrl, consumeReturnUrl } from '../lib/onboardingHandoff.js';
import { authService } from '../services/authService';
import { passkeysAvailable, signWithPasskey } from '../lib/passkeys';

const GATE_THEME_KEY = 'xeno.gate-theme';
const AUTH_LAYOUT_KEY = 'xeno.auth-layout';

function readInitialTheme(): 'dark' | 'light' {
  try {
    return window.localStorage.getItem(GATE_THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function readInitialShellLayout(search: string): AuthShellLayout {
  const param = new URLSearchParams(search).get('layout');
  if (param === 'spine' || param === 'split') return param;
  try {
    const saved = window.localStorage.getItem(AUTH_LAYOUT_KEY);
    if (saved === 'spine' || saved === 'split') return saved;
  } catch {
    // ignore storage failures
  }
  return 'split';
}

const AuthContent: React.FC<{ mode?: AuthMode }> = ({ mode = 'signin' }) => {
  const location = useLocation();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readInitialTheme());
  const [shellLayout, setShellLayout] = useState<AuthShellLayout>(() => readInitialShellLayout(location.search));

  const [activeTab, setActiveTab] = useState<AuthMode>(mode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  /* These MUST stay below the useState block above.
   *
   * They were originally written at the top of the component, reading
   * `password` and `activeTab` about ten lines BEFORE those states are
   * declared. `const` is hoisted but not initialised, so that is a temporal
   * dead zone error -- ReferenceError: Cannot access 'password' before
   * initialization -- thrown on EVERY render of the sign-in page.
   *
   * It survived because the only "typecheck" available in this worktree was
   * `npx tsc` resolving to a squatter package that prints a banner and exits
   * 0, and vite strips types without checking them. The build stayed green
   * over a page that could not render.
   */
  /**
   * Password rules, evaluated live.
   *
   * Shown only while the field is focused OR partly filled — a list of things
   * you have failed, displayed before you have typed anything, is a telling-off
   * for a crime not yet committed. It appears when it becomes relevant and
   * stays while there is progress to report.
   *
   * `letters` counts LENGTH, matching the copy ("Minimum 8 letters"). If the
   * label and the predicate disagree the list is worse than useless — it says
   * you failed a rule you passed.
   */
  const passwordRules = [
    { label: 'Minimum 8 letters', met: password.length >= 8 },
    { label: 'At least one number', met: /\d/.test(password) },
    { label: 'At least one special character', met: /[^A-Za-z0-9]/.test(password) },
  ];
  const navigate = useNavigate();
  const { login, register, user } = useAuth();
  const returnUrl = authReturnUrl(location.search);
  const clientId = authClientId(location.search);
  const fallbackAuthApp = getAuthApp(clientId ?? undefined);
  const [registeredClientName, setRegisteredClientName] = useState<string | null>(null);
  const authApp = registeredClientName
    ? { displayName: registeredClientName, productPath: fallbackAuthApp?.productPath }
    : fallbackAuthApp;

  // Unified-auth CLI/Hub browser-session mode: /auth/cli?session=… hands the
  // signed-in user back to the local app by completing the cli-auth session.
  const cliSession = new URLSearchParams(location.search).get('session');
  const [cliStatus, setCliStatus] = useState('');
  const finalizeCli = async () => {
    if (!cliSession || !user || cliStatus === 'authorizing') return;
    setCliStatus('authorizing');
    try {
      const r = await fetch('/api/auth/cli/complete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session_id: cliSession }),
      });
      const d = await r.json();
      if (r.ok && d.redirect_uri) { window.location.href = d.redirect_uri; return; }
      setCliStatus((d && d.error) || 'Authorization failed — please try again.');
    } catch {
      setCliStatus('Network error — please try again.');
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    const prevLayout = root.getAttribute('data-layout');
    const prevTheme = root.getAttribute('data-theme');
    root.setAttribute('data-layout', 'swiss');
    root.setAttribute('data-theme', theme);
    return () => {
      if (prevLayout === null) root.removeAttribute('data-layout');
      else root.setAttribute('data-layout', prevLayout);
      if (prevTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', prevTheme);
    };
  }, [theme]);

  const toggleTheme = () => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    const dir = next === 'light' ? 'br2tl' : 'tl2br';
    transitionThemeWithWave(() => {
      document.documentElement.setAttribute('data-theme', next);
      try {
        window.localStorage.setItem(GATE_THEME_KEY, next);
      } catch {
        // ignore storage failures
      }
      flushSync(() => setTheme(next));
    }, dir);
  };

  const selectShellLayout = (next: AuthShellLayout) => {
    setShellLayout(next);
    try {
      window.localStorage.setItem(AUTH_LAYOUT_KEY, next);
    } catch {
      // ignore storage failures
    }
  };

  useEffect(() => {
    setActiveTab(mode);
  }, [mode]);

  useEffect(() => {
    const canonical = authPath(mode, location.search);
    if (`${location.pathname}${location.search}` !== canonical) {
      navigate(canonical, { replace: true, state: location.state });
    }
  }, [location.pathname, location.search, location.state, mode, navigate]);

  // The registered OIDC client is the source of truth for the consent label.
  // Static presentation is only a loading/legacy fallback, never authority.
  useEffect(() => {
    setRegisteredClientName(null);
    if (!clientId) return;
    const controller = new AbortController();
    fetch(`/api/oauth2/client_info?client_id=${encodeURIComponent(clientId)}`, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.client_id === clientId && typeof data?.name === 'string') {
          setRegisteredClientName(data.name);
        }
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') setRegisteredClientName(null);
      });
    return () => controller.abort();
  }, [clientId]);

  // Already signed in (or auth just landed via social ?token, which AuthContext
  // stores) with a CLI session waiting → auto-complete (first-party). Depends on
  // `user` so it re-fires once the social/restored session resolves, not just on
  // mount (finalizeCli is idempotent via its 'authorizing' guard).
  useEffect(() => {
    if (cliSession && user) finalizeCli();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleTabChange = (tab: 'signin' | 'signup') => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    navigate(authPath(tab, location.search), { state: location.state });
  };

  const validateEmail = (email: string): boolean => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const submit = () => handleSubmit();

  // ---- the second step, and signing in with a passkey (services/twoStep.js) ----
  const [secondStep, setSecondStep] = useState<{ methods: string[] } | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [stepCode, setStepCode] = useState('');
  const [stepError, setStepError] = useState('');
  const [stepBusy, setStepBusy] = useState(false);
  useEffect(() => {
    if (!new URLSearchParams(location.search).get('two_step')) return;
    let live = true;
    fetch('/api/auth/two-step', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (live && d && d.methods) { setSecondStep({ methods: d.methods }); setUseRecovery(!d.methods.includes('authenticator') && !d.methods.includes('passkey')); } }).catch(() => {});
    return () => { live = false; };
  }, [location.search]);
  const signedIn = (d: { user?: unknown; redirect?: string }) => {
    authService.adoptSignIn(d.user);
    if (d.redirect) { window.location.href = d.redirect; return; }
    if (returnUrl) { consumeReturnUrl(); window.location.href = returnUrl; return; }
    window.location.href = cliSession ? location.pathname + location.search : locationReturnPath((location.state as any)?.from, '/workspace');
  };
  const postJson = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-xeno-session-mode': 'browser' }, body: JSON.stringify(body) });
    return { ok: r.ok, d: await r.json().catch(() => ({})) };
  };
  const sendStep = async (body: Record<string, unknown>) => {
    setStepBusy(true); setStepError('');
    try {
      const { ok, d } = await postJson('/api/auth/two-step/verify', body);
      if (ok && d.success) return signedIn(d);
      if (d.code === 'challenge_expired') { setSecondStep(null); setPasswordError(d.error); return; }
      setStepError(d.error || 'That didn’t work. Try again.'); setStepCode('');
    } catch { setStepError('Network error. Please try again.'); }
    finally { setStepBusy(false); }
  };
  const stepWithPasskey = async () => {
    setStepBusy(true); setStepError('');
    try {
      const { ok, d } = await postJson('/api/auth/two-step/passkey/options', {});
      if (!ok) { setStepError(d.error || 'Passkeys aren’t available right now.'); return; }
      const response = await signWithPasskey(d.options);
      await sendStep({ method: 'passkey', response });
    } catch { setStepError('The passkey wasn’t used. Try again, or use another way.'); }
    finally { setStepBusy(false); }
  };
  const signInWithPasskey = async () => {
    setIsSubmitting(true); setPasswordError(''); setEmailError('');
    try {
      const { ok, d } = await postJson('/api/auth/passkey/options', {});
      if (!ok) { setEmailError(d.error || 'Passkeys aren’t available right now.'); return; }
      const response = await signWithPasskey(d.options);
      const v = await postJson('/api/auth/passkey/verify', { ceremonyId: d.ceremonyId, response });
      if (v.ok && v.d.success) return signedIn(v.d);
      setPasswordError(v.d.error || 'That passkey didn’t work.');
    } catch { /* closing the passkey window is a choice, not an error */ }
    finally { setIsSubmitting(false); }
  };
  const startSocial = (provider: 'google' | 'github' | 'x') => {
    const socialReturnUrl = returnUrl
      || (cliSession ? location.pathname + location.search : null)
      || locationReturnPath((location.state as any)?.from, '/workspace');
    // the API's slug for X is still `twitter`
    const slug = provider === 'x' ? 'twitter' : provider;
    window.location.href = `/api/auth/${slug}?returnUrl=${encodeURIComponent(socialReturnUrl)}`;
  };
  const handleSubmit = async () => {
    setEmailError('');
    setPasswordError('');
    let isValid = true;

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      isValid = false;
    }
    if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      isValid = false;
    }

    if (activeTab === 'signup' && !name.trim()) {
      setEmailError('Please enter your full name');
      isValid = false;
    }

    if (!isValid) return;

    setIsSubmitting(true);

    try {
      let result;

      if (activeTab === 'signin') {
        result = await login(email, password);
      } else {
        result = await register({
          username: email.split('@')[0],
          email,
          password,
          display_name: name
        });
      }

      if ((result as any).code === 'two_step_required') {
        const methods: string[] = (result as any).methods || [];
        setSecondStep({ methods }); setUseRecovery(!methods.includes('authenticator') && !methods.includes('passkey'));
        return;
      }
      if (result.success) {
        // CLI/Hub browser-session: complete the cli-auth session → app callback.
        if (cliSession) { finalizeCli(); return; }
        // Unified-auth finalize: if we arrived with a returnUrl (the OIDC
        // /api/oauth2/authorize page, or a cli-auth handoff), send the user
        // straight back there instead of the dashboard — a full-page load so
        // the backend authorize route continues the grant.
        // A NEW account always activates first. Jumping to returnUrl here
        // used to consume the OIDC grant, then the activation interceptor
        // dumped them on /auth/activate with nothing to resume.
        if (activeTab === 'signup') {
          if (returnUrl) stashReturnUrl(returnUrl);
          navigate('/auth/activate', { replace: true });
          return;
        }
        if (returnUrl) {
          consumeReturnUrl();
          window.location.href = returnUrl;
          return;
        }
        const from = locationReturnPath((location.state as any)?.from, '/workspace');
        navigate(from, { replace: true });
      } else {
        if (activeTab === 'signin') {
          setPasswordError(result.error || 'Login failed');
        } else {
          setEmailError(result.error || 'Registration failed');
        }
      }
    } catch (error) {
      console.error('Authentication error:', error);
      setEmailError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const specLedger: AuthSpecRow[] = authApp
    ? [
        {
          key: 'CLIENT',
          value: authApp.productPath ? (
            <a
              href={authApp.productPath}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--xeno-text)', textDecoration: 'underline', textUnderlineOffset: '3px' }}
            >
              {authApp.displayName}
            </a>
          ) : (
            authApp.displayName
          ),
          tag: 'VERIFIED',
        },
        { key: 'PROTOCOL', value: 'OIDC + PKCE (S256)', tag: 'RFC 7636' },
        { key: 'SESSION', value: 'Hardware-backed OS keystore', tag: 'ZERO SECRETS' },
      ]
    : [
        { key: 'PROTOCOL', value: 'OIDC + PKCE (S256)', tag: 'RFC 7636' },
        { key: 'SESSION', value: 'Hardware-backed OS keystore', tag: 'ZERO SECRETS' },
        { key: 'PRODUCTS', value: 'API · Compute · Depot · Hub · Storage', tag: '1 ACCOUNT' },
      ];

  const mastControls = (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <div
        role="group"
        aria-label="Auth layout style"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          border: '1px solid var(--xeno-border)',
          borderRadius: '3px',
          overflow: 'hidden',
        }}
      >
        {(['split', 'spine'] as const).map((opt) => {
          const active = shellLayout === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => selectShellLayout(opt)}
              aria-pressed={active}
              style={{
                appearance: 'none',
                border: 0,
                padding: '0 8px',
                height: '26px',
                fontFamily: 'var(--xeno-font-mono)',
                fontSize: '10.5px',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: 'pointer',
                background: active ? 'var(--xeno-control)' : 'transparent',
                color: active ? 'var(--xeno-text)' : 'var(--xeno-muted)',
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme === 'dark' ? 'Switch to warm-stone light theme' : 'Switch to dark theme'}
        style={{
          appearance: 'none',
          width: '28px',
          height: '28px',
          padding: 0,
          borderRadius: '3px',
          border: '1px solid var(--xeno-border)',
          background: 'var(--xeno-surface)',
          color: 'var(--xeno-text)',
          display: 'grid',
          placeItems: 'center',
          cursor: 'pointer',
        }}
      >
        {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
      </button>
    </div>
  );

  return (
    <div className="xeno" data-layout="swiss" data-theme={theme} style={{ minHeight: '100dvh', width: '100%' }}>
      <AuthShell
        layout={shellLayout}
        backLink={
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontFamily: 'var(--xeno-font-mono)',
              fontSize: '11.5px',
              color: 'var(--xeno-muted-text)',
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={13} />
            <span>Back to home</span>
          </Link>
        }
        hostMeta={authApp ? `OAUTH · ${authApp.displayName.toUpperCase()}` : 'AUTH.XENOSYSTEM.AI · OIDC / PKCE'}
        themeToggle={mastControls}
        eyebrow={shellLayout === 'split' ? (authApp ? 'AUTHORIZE APPLICATION' : 'XENO IDENTITY · SINGLE SIGN-ON') : undefined}
        headline={
          shellLayout === 'split'
            ? authApp
              ? (
                <>
                  Sign in to
                  <br />
                  {authApp.displayName}.
                </>
              )
              : (
                <>
                  One account.
                  <br />
                  Every XENO system.
                </>
              )
            : undefined
        }
        lead={
          shellLayout === 'split'
            ? authApp
              ? 'Approve access using your XENOsystem account. Credentials stay on xenosystem.ai and are never shared with connected apps.'
              : 'Sign in once to unlock every XENO web surface, desktop workstation app, and CLI under one billing plan.'
            : undefined
        }
        specLedger={specLedger}
        footerLinks={
          <>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/support">Help</Link>
            <Link to="/contact">Contact</Link>
          </>
        }
        copyright="© 2026 XENO CORPORATION"
      >
        {cliStatus && (
          <p style={{ marginBottom: '20px', fontSize: '13px', color: 'var(--xeno-muted-text)' }} role="status">
            {cliStatus === 'authorizing' ? 'Authorizing — returning you to the app…' : cliStatus}
          </p>
        )}
        {secondStep ? (
          <form
            data-two-step
            style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}
            onSubmit={(e) => {
              e.preventDefault();
              if (stepCode.trim()) {
                sendStep(
                  useRecovery
                    ? { method: 'recovery_code', code: stepCode.trim() }
                    : { method: 'authenticator', code: stepCode.trim() },
                );
              }
            }}
          >
            <h2 style={{ fontSize: '24px', fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--xeno-text)', margin: 0 }}>
              Confirm it’s you
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--xeno-muted-text)', margin: 0 }}>
              {useRecovery
                ? 'Enter one of your recovery codes. Each works once.'
                : 'Enter the 6-digit code from your authenticator app.'}
            </p>
            {(useRecovery || secondStep.methods.includes('authenticator')) && (
              <input
                autoFocus
                aria-label={useRecovery ? 'Recovery code' : 'Code from your authenticator app'}
                autoComplete="one-time-code"
                inputMode={useRecovery ? 'text' : 'numeric'}
                value={stepCode}
                onChange={(e) => setStepCode(e.target.value)}
                style={{
                  height: '40px',
                  borderRadius: '3px',
                  border: '1px solid var(--xeno-border)',
                  background: 'var(--xeno-field)',
                  padding: '0 12px',
                  color: 'var(--xeno-text)',
                  fontSize: '14px',
                }}
              />
            )}
            {stepError && (
              <p role="alert" style={{ fontSize: '13px', color: 'var(--xeno-danger-text)', margin: 0 }}>
                {stepError}
              </p>
            )}
            {(useRecovery || secondStep.methods.includes('authenticator')) && (
              <Button type="submit" variant="primary" size="lg" disabled={stepBusy || !stepCode.trim()} className="w-full">
                Continue
              </Button>
            )}
            {secondStep.methods.includes('passkey') && (
              <Button type="button" variant="secondary" size="lg" disabled={stepBusy} onClick={stepWithPasskey} className="w-full">
                Use a passkey
              </Button>
            )}
            {secondStep.methods.includes('recovery_code') &&
              (secondStep.methods.includes('authenticator') || secondStep.methods.includes('passkey')) && (
                <button
                  type="button"
                  onClick={() => {
                    setUseRecovery((v) => !v);
                    setStepCode('');
                    setStepError('');
                  }}
                  style={{
                    background: 'none',
                    border: 0,
                    padding: '4px 0',
                    fontSize: '13px',
                    color: 'var(--xeno-muted-text)',
                    cursor: 'pointer',
                  }}
                >
                  {useRecovery ? 'Use another way' : 'Use a recovery code'}
                </button>
              )}
            <button
              type="button"
              onClick={() => {
                fetch('/api/auth/two-step', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
                setSecondStep(null);
                setPassword('');
              }}
              style={{
                background: 'none',
                border: 0,
                padding: '4px 0',
                fontSize: '13px',
                color: 'var(--xeno-muted-text)',
                cursor: 'pointer',
              }}
            >
              Start again
            </button>
          </form>
        ) : (
          <CredentialForm
            mode={activeTab}
            onModeChange={handleTabChange}
            values={{ name, email, password }}
            onChange={(v) => {
              setName(v.name);
              setEmail(v.email);
              setPassword(v.password);
            }}
            errors={{ email: emailError || undefined, password: passwordError || undefined }}
            submitting={isSubmitting}
            onSubmit={submit}
            open
            id="email-auth-form"
            title={activeTab === 'signin' ? 'Sign in' : 'Create account'}
            body={
              authApp ? (
                /* A CONSENT signal: which client you are authorising, BEFORE you type a credential. */
                <>
                  You are signing into{' '}
                  {authApp.productPath ? (
                    <a
                      href={authApp.productPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--xeno-text)', textDecoration: 'underline', textUnderlineOffset: '3px' }}
                    >
                      {authApp.displayName}
                    </a>
                  ) : (
                    <span style={{ color: 'var(--xeno-text)', fontWeight: 500 }}>{authApp.displayName}</span>
                  )}
                </>
              ) : activeTab === 'signin' ? (
                'Enter your XENO credentials to continue.'
              ) : (
                'Create your XENO account to get started.'
              )
            }
            before={
              <>
                <SocialSignIn onSelect={startSocial} disabled={isSubmitting} />
                {activeTab === 'signin' && passkeysAvailable() && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    data-passkey-sign-in
                    disabled={isSubmitting}
                    onClick={signInWithPasskey}
                    className="w-full"
                  >
                    Sign in with a passkey
                  </Button>
                )}
                <OrDivider>Or continue with email</OrDivider>
              </>
            }
            passwordRules={activeTab === 'signup' ? passwordRules : undefined}
            passwordAside={activeTab === 'signin' ? <Link to="/forgot-password">Forgot password?</Link> : undefined}
            subRowNote={activeTab === 'signin' ? 'OIDC / PKCE' : undefined}
            after={
              <>
                By continuing, you agree to our{' '}
                <Link to="/terms" style={{ color: 'var(--xeno-text)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" style={{ color: 'var(--xeno-text)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                  Privacy Policy
                </Link>
              </>
            }
          />
        )}
      </AuthShell>
    </div>
  );
};

export default AuthContent;
