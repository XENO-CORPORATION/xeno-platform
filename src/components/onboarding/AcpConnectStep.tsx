import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Monitor, Radio, RefreshCw, Terminal } from 'lucide-react';
import {
  encodeAcpModelId,
  fetchUserAcpBridges,
  subscribeUserAcpBridges,
  type AcpBridgeRecord,
} from '../../services/acpBridgeService';
import { cx } from './OnboardingPieces';

export const ACP_CONNECT_COMMAND = 'npx -y @xenosystem/acp connect';

const SUPPORTED_TOOLS: ReadonlyArray<{ label: string; match: RegExp }> = [
  { label: 'Google Antigravity', match: /antigravity|agy/i },
  { label: 'Claude Code', match: /claude/i },
  { label: 'OpenAI Codex', match: /codex/i },
  { label: 'Gemini', match: /gemini/i },
  { label: 'Kimi', match: /kimi/i },
  { label: 'OpenCode', match: /opencode/i },
];

export interface ConnectedAcpSummary {
  bridgeId: string;
  bridgeLabel: string;
  defaultModelId: string | null;
  primaryProviderName: string | null;
  providerNames: string[];
}

function summarizeOnlineBridges(bridges: AcpBridgeRecord[]): ConnectedAcpSummary | null {
  const online = bridges.filter((b) => b.enabled && b.connected);
  if (online.length === 0) return null;
  const primary = online.find((b) => (b.providers || []).length > 0) || online[0];
  const providers = primary.providers || [];
  const firstProvider = providers[0] || null;
  const firstSubmodel = firstProvider && Array.isArray(firstProvider.models) && firstProvider.models.length > 0
    ? firstProvider.models[0].id
    : null;
  const defaultModelId = firstProvider
    ? encodeAcpModelId(primary.id, firstProvider.providerId, firstSubmodel)
    : null;
  const providerNames = Array.from(
    new Set(
      online.flatMap((b) => (b.providers || []).map((p) => p.displayName || p.providerId).filter(Boolean)),
    ),
  );
  return {
    bridgeId: primary.id,
    bridgeLabel: primary.label,
    defaultModelId,
    primaryProviderName: firstProvider ? (firstProvider.displayName || firstProvider.providerId) : null,
    providerNames,
  };
}

const wave = (i: number, base = 0.05, step = 0.035): React.CSSProperties => ({
  animation: 'xenoRise 0.4s cubic-bezier(0.22,1,0.36,1) forwards',
  animationDelay: `${base + i * step}s`,
  opacity: 0,
});

export const AcpConnectStep: React.FC<{
  connected: ConnectedAcpSummary | null;
  preferTerminal?: boolean;
  onDetected: (summary: ConnectedAcpSummary | null) => void;
}> = ({ connected, preferTerminal = false, onDetected }) => {
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const pollBridges = useCallback(async (manual = false) => {
    if (manual) setChecking(true);
    try {
      const data = await fetchUserAcpBridges();
      onDetectedRef.current(summarizeOnlineBridges(data.bridges || []));
    } catch {
      // Non-blocking: onboarding stays responsive even if the check fails transiently.
    } finally {
      if (manual) setChecking(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeUserAcpBridges((data) => {
      onDetectedRef.current(summarizeOnlineBridges(data.bridges || []));
    });
    const onFocus = () => { void pollBridges(false); };
    window.addEventListener('focus', onFocus);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', onFocus);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, [pollBridges]);

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(ACP_CONNECT_COMMAND);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable in restricted contexts; command stays selectable.
    }
  };

  const hubPrimary = !preferTerminal;
  const otherProviders = connected
    ? connected.providerNames.filter((n) => n !== connected.primaryProviderName)
    : [];

  const statusBanner = (idx: number) => (
    <div
      key="status"
      style={{
        ...wave(idx),
        ...(connected
          ? {
              borderColor: 'rgba(255, 255, 255, 0.28)',
              background: '#161618',
            }
          : {
              borderColor: 'rgba(255, 255, 255, 0.12)',
              background: '#111111',
            }),
      }}
      className="flex flex-col gap-3 rounded-[4px] border px-4 py-3.5 transition-colors duration-300 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {connected ? (
          <span
            aria-hidden
            style={{
              background: '#ffffff',
              color: '#08080a',
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px]"
          >
            <Check className="h-4 w-4" strokeWidth={2.75} />
          </span>
        ) : (
          <span
            aria-hidden
            style={{
              borderColor: 'rgba(255, 255, 255, 0.14)',
              background: '#1a1a1a',
              color: '#d8d8de',
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border"
          >
            <Radio className="h-3.5 w-3.5 animate-pulse" />
          </span>
        )}
        <div className="min-w-0">
          {connected ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-[14px] font-semibold text-white">
                  {connected.bridgeLabel} is connected
                </p>
                <span
                  style={{
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                    background: 'rgba(255, 255, 255, 0.09)',
                    color: '#ffffff',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  Connected
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/70">
                {connected.primaryProviderName ? (
                  <>
                    <strong className="font-semibold text-white">{connected.primaryProviderName}</strong>
                    {' '}is set as your default across XENO
                    {otherProviders.length ? ` (${otherProviders.join(', ')} also ready).` : '.'}
                  </>
                ) : (
                  'Your computer is set as your default across XENO.'
                )}
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13.5px] font-semibold text-white">
                  Listening for your computer…
                </p>
                <span
                  style={{
                    borderColor: 'rgba(255, 255, 255, 0.16)',
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: '#d8d8de',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  Live
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/60">
                Approve once in XENO Hub or your browser — this step finishes automatically.
              </p>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void pollBridges(true)}
        disabled={checking}
        style={{
          borderColor: 'rgba(255, 255, 255, 0.16)',
          background: 'rgba(255, 255, 255, 0.05)',
        }}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[3px] border px-3 text-[12px] font-medium text-white/80 transition-colors hover:bg-white/[0.10] hover:text-white disabled:opacity-40"
      >
        <RefreshCw className={cx('h-3.5 w-3.5', checking && 'animate-spin')} />
        <span>{checking ? 'Checking…' : connected ? 'Refresh' : 'Check now'}</span>
      </button>
    </div>
  );

  const hubCard = (idx: number) => {
    const emphasized = hubPrimary;
    return (
      <div
        key="hub"
        style={{
          ...wave(idx),
          borderColor: emphasized ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.09)',
          background: emphasized
            ? 'linear-gradient(180deg, #1c1c1f 0%, #141416 100%)'
            : '#0d0d0f',
          boxShadow: emphasized
            ? '0 22px 48px -24px rgba(0, 0, 0, 0.96), inset 0 1px 0 rgba(255, 255, 255, 0.10)'
            : 'none',
        }}
        className={cx(
          'flex flex-col justify-between rounded-[4px] border transition-colors',
          emphasized ? 'p-5' : 'p-4',
        )}
      >
        <div className="space-y-3">
          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <span
              style={{ color: emphasized ? '#d8d8de' : '#8a8a92' }}
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em]"
            >
              {!emphasized && <Monitor className="h-3.5 w-3.5" />}
              Desktop app
            </span>
            {emphasized && (
              <span
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.22)',
                  background: 'rgba(255, 255, 255, 0.09)',
                }}
                className="rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold text-white"
              >
                Recommended · no terminal
              </span>
            )}
          </div>

          <div className="flex items-start gap-3">
            {emphasized && (
              <span
                aria-hidden
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.18)',
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
                className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[4px] border text-white"
              >
                <Monitor className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className={cx(
                'tracking-[-0.015em]',
                emphasized
                  ? 'text-[18px] font-semibold text-white'
                  : 'text-[15.5px] font-medium text-white/80',
              )}>
                Connect with XENO Hub
              </h2>
              <p className={cx(
                'mt-1.5 leading-relaxed',
                emphasized
                  ? 'text-[13.5px] text-white/80'
                  : 'text-[12.5px] text-white/60',
              )}>
                Sign in once in XENO Hub on your computer. It finds the AI plans you already have and keeps them ready automatically.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span style={{ color: emphasized ? '#a8a8b1' : '#7f7f86' }} className="text-[12px]">
            Windows · macOS · Linux
          </span>
          <a
            href="/product/hub"
            target="_blank"
            rel="noopener noreferrer"
            style={emphasized && !connected
              ? undefined
              : {
                  borderColor: 'rgba(255, 255, 255, 0.16)',
                  background: 'rgba(255, 255, 255, 0.04)',
                }}
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-[4px] font-semibold transition-colors',
              emphasized && !connected
                ? 'h-10 bg-white px-4 text-[13.5px] text-black hover:bg-white/90'
                : 'h-8 border px-3 text-[12px] text-white/80 hover:bg-white/[0.10] hover:text-white',
            )}
          >
            <span>Get XENO Hub</span>
            <ExternalLink className={cx('h-3.5 w-3.5', emphasized && !connected ? 'text-black/70' : 'text-white/60')} />
          </a>
        </div>
      </div>
    );
  };

  const terminalCard = (idx: number) => {
    const emphasized = preferTerminal;
    return (
      <div
        key="terminal"
        style={{
          ...wave(idx),
          borderColor: emphasized ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.09)',
          background: emphasized
            ? 'linear-gradient(180deg, #1c1c1f 0%, #141416 100%)'
            : '#0d0d0f',
          boxShadow: emphasized
            ? '0 22px 48px -24px rgba(0, 0, 0, 0.96), inset 0 1px 0 rgba(255, 255, 255, 0.10)'
            : 'none',
        }}
        className={cx(
          'flex flex-col justify-between rounded-[4px] border transition-colors',
          emphasized ? 'p-5' : 'p-4',
        )}
      >
        <div className="space-y-3">
          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <span
              style={{ color: emphasized ? '#d8d8de' : '#8a8a92' }}
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em]"
            >
              {!emphasized && <Terminal className="h-3.5 w-3.5" />}
              Terminal
            </span>
            {emphasized && (
              <span
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.22)',
                  background: 'rgba(255, 255, 255, 0.09)',
                }}
                className="rounded-[3px] border px-2 py-0.5 text-[11px] font-semibold text-white"
              >
                Fastest · 1 command
              </span>
            )}
          </div>

          <div className="flex items-start gap-3">
            {emphasized && (
              <span
                aria-hidden
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.18)',
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
                className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[4px] border text-white"
              >
                <Terminal className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className={cx(
                'tracking-[-0.015em]',
                emphasized
                  ? 'text-[18px] font-semibold text-white'
                  : 'text-[15.5px] font-medium text-white/80',
              )}>
                {emphasized ? 'Pair from your terminal' : 'Or link via command line'}
              </h2>
              <p className={cx(
                'mt-1.5 leading-relaxed',
                emphasized
                  ? 'text-[13.5px] text-white/80'
                  : 'text-[12.5px] text-white/60',
              )}>
                {emphasized
                  ? 'Run this once to find your installed AI tools and approve pairing right in your browser.'
                  : 'Prefer typing a command? Paste this once to pair your computer and approve in your browser.'}
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            borderColor: emphasized ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.10)',
            background: '#08080a',
          }}
          className={cx(
            'mt-4 flex items-center justify-between gap-2 rounded-[4px] border pl-3 pr-1.5',
            emphasized ? 'h-11' : 'h-9',
          )}
        >
          <code className={cx(
            'select-all truncate font-mono',
            emphasized ? 'text-[13px] text-white' : 'text-[11.5px] text-white/70',
          )}>
            {ACP_CONNECT_COMMAND}
          </code>
          <button
            type="button"
            onClick={() => void copyCommand()}
            style={
              copied
                ? {
                    borderColor: 'rgba(255, 255, 255, 0.40)',
                    background: '#ffffff',
                    color: '#08080a',
                  }
                : emphasized && !connected
                  ? undefined
                  : {
                      borderColor: 'rgba(255, 255, 255, 0.14)',
                      background: 'rgba(255, 255, 255, 0.05)',
                      color: emphasized ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.72)',
                    }
            }
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-[3px] font-semibold transition-colors',
              copied
                ? 'h-7 border px-2.5 text-[12px]'
                : emphasized && !connected
                  ? 'h-8 bg-white px-3 text-[12.5px] text-black hover:bg-white/90'
                  : 'h-7 border px-2.5 text-[11.5px] hover:bg-white/[0.12]',
            )}
          >
            {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* When connected, promote the monochrome confirmation banner directly under the heading */}
      {connected && statusBanner(0)}

      {/* Quiet informational subscription list — highlights detected providers in crisp monochrome */}
      <div style={wave(connected ? 1 : 0)} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px]">
        <span className="font-medium text-white/50">Works with your existing plans:</span>
        {SUPPORTED_TOOLS.map((tool, i) => {
          const active = Boolean(connected?.providerNames.some((p) => tool.match.test(p)));
          if (connected) {
            return (
              <span
                key={tool.label}
                style={active
                  ? {
                      borderColor: 'rgba(255, 255, 255, 0.28)',
                      background: '#1c1c1f',
                      color: '#ffffff',
                    }
                  : undefined}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-[3px] px-2 py-0.5',
                  active ? 'border font-semibold' : 'text-white/50',
                )}
              >
                {active && <Check className="h-3 w-3 text-white" strokeWidth={2.5} />}
                {tool.label}
              </span>
            );
          }
          return (
            <React.Fragment key={tool.label}>
              <span className="text-white/70">{tool.label}</span>
              {i < SUPPORTED_TOOLS.length - 1 && (
                <span aria-hidden style={{ color: 'rgba(255, 255, 255, 0.32)' }}>·</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* When already connected, clarify that the two cards below are optional for adding another computer */}
      {connected && (
        <p className="pt-0.5 text-[11px] font-medium uppercase tracking-[0.10em] text-white/50">
          Need to pair another computer?
        </p>
      )}

      {/* Asymmetric two-card grid — recommended option leads wider & elevated, fallback recessed */}
      <div className="grid gap-4 md:grid-cols-[1.35fr_1fr]">
        {preferTerminal ? (
          <>
            {terminalCard(1)}
            {hubCard(2)}
          </>
        ) : (
          <>
            {hubCard(1)}
            {terminalCard(2)}
          </>
        )}
      </div>

      {/* While waiting, show the monochrome live listening bar underneath */}
      {!connected && statusBanner(3)}

      {/* Plain-English privacy & control promises (billing is stated once in the subtitle above) */}
      <div
        style={{
          ...wave(4),
          borderColor: 'rgba(255, 255, 255, 0.08)',
        }}
        className="grid gap-4 border-t pt-3.5 sm:grid-cols-3"
      >
        <div>
          <p className="text-[12px] font-medium text-white/80">Logins stay on your device</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Your AI accounts stay signed in on your computer. XENO never sees your passwords or keys.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/80">Private to your account</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Your connection works only for you — never shared, pooled, or visible to anyone else.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/80">Switch anytime</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Run on your own subscriptions by default, or switch to XENO cloud whenever you want.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AcpConnectStep;
