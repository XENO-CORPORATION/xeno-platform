import React, { useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { AuthShell, type AuthShellLayout, type AuthSpecRow } from '@xenosystem/components/auth';
import { transitionThemeWithWave } from '@xenosystem/blocks/shell';
import './swiss-auth-forms.css';

export type SwissAuthTheme = 'dark' | 'dim' | 'light';
export type XenoDesignLayout = 'grid' | 'platform' | 'swiss';

const GATE_THEME_KEY = 'xeno.gate-theme';
const GATE_LAYOUT_KEY = 'xeno.gate-layout';
const AUTH_LAYOUT_KEY = 'xeno.auth-layout';

export const SWISS_THEME_ORDER: readonly SwissAuthTheme[] = ['dark', 'dim', 'light'] as const;
export const XENO_LAYOUT_ORDER: readonly XenoDesignLayout[] = ['grid', 'platform', 'swiss'] as const;

function isSwissAuthTheme(value: string | null): value is SwissAuthTheme {
  return value === 'dark' || value === 'dim' || value === 'light';
}

function isXenoDesignLayout(value: string | null): value is XenoDesignLayout {
  return value === 'grid' || value === 'platform' || value === 'swiss';
}

function readInitialTheme(search: string): SwissAuthTheme {
  const param = new URLSearchParams(search).get('theme');
  if (isSwissAuthTheme(param)) return param;
  try {
    const saved = window.localStorage.getItem(GATE_THEME_KEY);
    if (isSwissAuthTheme(saved)) return saved;
  } catch {
    // ignore storage failures (SSR / sandboxed frames)
  }
  return 'dark';
}

function readInitialDesignLayout(search: string): XenoDesignLayout {
  const params = new URLSearchParams(search);
  const param = params.get('style') ?? params.get('design');
  if (isXenoDesignLayout(param)) return param;
  try {
    const saved = window.localStorage.getItem(GATE_LAYOUT_KEY);
    if (isXenoDesignLayout(saved)) return saved;
  } catch {
    // ignore storage failures
  }
  return 'swiss';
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

export function useXenoAuthAppearance(search: string) {
  const [theme, setTheme] = useState<SwissAuthTheme>(() => readInitialTheme(search));
  const [designLayout, setDesignLayout] = useState<XenoDesignLayout>(() => readInitialDesignLayout(search));

  useEffect(() => {
    const root = document.documentElement;
    const prevLayout = root.getAttribute('data-layout');
    const prevTheme = root.getAttribute('data-theme');
    root.setAttribute('data-layout', designLayout);
    root.setAttribute('data-theme', theme);
    return () => {
      if (prevLayout === null) root.removeAttribute('data-layout');
      else root.setAttribute('data-layout', prevLayout);
      if (prevTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', prevTheme);
    };
  }, [theme, designLayout]);

  const selectTheme = (next: SwissAuthTheme) => {
    if (next === theme) return;
    const dir = SWISS_THEME_ORDER.indexOf(next) > SWISS_THEME_ORDER.indexOf(theme) ? 'br2tl' : 'tl2br';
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

  const selectDesignLayout = (next: XenoDesignLayout) => {
    if (next === designLayout) return;
    document.documentElement.setAttribute('data-layout', next);
    try {
      window.localStorage.setItem(GATE_LAYOUT_KEY, next);
    } catch {
      // ignore storage failures
    }
    setDesignLayout(next);
  };

  return { theme, selectTheme, designLayout, selectDesignLayout };
}

export const useSwissAuthTheme = useXenoAuthAppearance;

export interface SwissAuthShellProps {
  hostMeta: string;
  eyebrow?: string;
  headline?: ReactNode;
  lead?: ReactNode;
  infoContent?: ReactNode;
  specLedger?: AuthSpecRow[];
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}

/**
 * Shared 3-layout (Grid / Platform / Swiss) × 3-theme (Dark / Dim / Light) auth shell
 * for /login, /signup, /forgot-password, /reset-password, /verify-email, and /account/connected.
 */
export const SwissAuthShell: React.FC<SwissAuthShellProps> = ({
  hostMeta,
  eyebrow,
  headline,
  lead,
  infoContent,
  specLedger,
  backTo = '/',
  backLabel = 'Back to home',
  children,
}) => {
  const location = useLocation();
  const { theme, selectTheme, designLayout, selectDesignLayout } = useXenoAuthAppearance(location.search);
  const [shellLayout, setShellLayout] = useState<AuthShellLayout>(() => readInitialShellLayout(location.search));

  const selectShellLayout = (next: AuthShellLayout) => {
    setShellLayout(next);
    try {
      window.localStorage.setItem(AUTH_LAYOUT_KEY, next);
    } catch {
      // ignore storage failures
    }
  };

  const segGroupStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    border: '1px solid var(--xeno-border)',
    borderRadius: '3px',
    overflow: 'hidden',
    background: 'var(--xeno-chrome-seg-track, var(--xeno-field))',
  };

  const segBtnStyle = (active: boolean): React.CSSProperties => ({
    appearance: 'none',
    border: 0,
    padding: '0 8px',
    height: '26px',
    fontFamily: 'var(--xeno-font-mono)',
    fontSize: '10.5px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    cursor: 'pointer',
    background: active ? 'var(--xeno-chrome-seg-thumb, var(--xeno-control))' : 'transparent',
    color: active ? 'var(--xeno-text)' : 'var(--xeno-muted)',
  });

  const mastControls = (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <div role="group" aria-label="Design style" style={segGroupStyle}>
        {XENO_LAYOUT_ORDER.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => selectDesignLayout(opt)}
            aria-pressed={designLayout === opt}
            aria-label={`Switch to ${opt} layout`}
            title={`Switch to ${opt} layout`}
            style={segBtnStyle(designLayout === opt)}
          >
            {opt}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Auth layout style" style={segGroupStyle}>
        {(['split', 'spine'] as const).map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => selectShellLayout(opt)}
            aria-pressed={shellLayout === opt}
            style={segBtnStyle(shellLayout === opt)}
          >
            {opt}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Theme" style={segGroupStyle}>
        {SWISS_THEME_ORDER.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => selectTheme(opt)}
            aria-pressed={theme === opt}
            aria-label={`Switch to ${opt} theme`}
            title={`Switch to ${opt} theme`}
            style={segBtnStyle(theme === opt)}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="xeno" data-layout={designLayout} data-theme={theme} style={{ minHeight: '100dvh', width: '100%' }}>
      <AuthShell
        layout={shellLayout}
        backLink={
          <Link
            to={backTo}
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
            <span>{backLabel}</span>
          </Link>
        }
        hostMeta={hostMeta}
        themeToggle={mastControls}
        eyebrow={shellLayout === 'split' ? eyebrow : undefined}
        headline={shellLayout === 'split' ? headline : undefined}
        lead={shellLayout === 'split' ? lead : undefined}
        infoContent={shellLayout === 'split' ? infoContent : undefined}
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
        {children}
      </AuthShell>
    </div>
  );
};

export default SwissAuthShell;
