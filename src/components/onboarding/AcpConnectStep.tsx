import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Monitor, Radio, RefreshCw, Terminal } from 'lucide-react';
import {
  encodeAcpModelId,
  fetchUserAcpBridges,
  type AcpBridgeRecord,
} from '../../services/acpBridgeService';
import { cx } from './OnboardingPieces';

export const ACP_CONNECT_COMMAND = 'npx -y @xenosystem/acp connect';

const SUPPORTED_TOOLS: ReadonlyArray<{ label: string; match: RegExp }> = [
  { label: 'Google Antigravity', match: /antigravity|agy/i },
  { label: 'Claude', match: /claude/i },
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
    void pollBridges(false);
    const interval = window.setInterval(() => {
      void pollBridges(false);
    }, 3500);
    return () => {
      window.clearInterval(interval);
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
              borderColor: 'rgba(52, 211, 153, 0.6)',
              background: 'rgba(16, 185, 129, 0.11)',
            }
          : {
              borderColor: 'rgba(255, 255, 255, 0.14)',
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
              borderColor: 'rgba(52, 211, 153, 0.65)',
              background: 'rgba(16, 185, 129, 0.22)',
              color: '#6ee7b7',
            }}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ) : (
          <span
            aria-hidden
            style={{
              borderColor: 'rgba(52, 211, 153, 0.35)',
              background: 'rgba(16, 185, 129, 0.10)',
              color: '#6ee7b7',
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
                    borderColor: 'rgba(52, 211, 153, 0.55)',
                    background: 'rgba(16, 185, 129, 0.22)',
                    color: '#a7f3d0',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11.5px] font-semibold"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Connected · Default
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/80">
                {connected.primaryProviderName
                  ? `${connected.primaryProviderName} is now your default across XENO${otherProviders.length ? ` (${otherProviders.join(', ')} also ready)` : ''}.`
                  : 'Your computer is now set as your default across XENO.'}
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-[13.5px] font-semibold text-white">
                  Listening for your computer…
                </p>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/70">
                Approve in XENO Hub or your browser tab — this page updates automatically, or set it up later in Settings.
              </p>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void pollBridges(true)}
        disabled={checking}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[3px] border border-white/20 bg-white/[0.05] px-3 text-[12px] font-medium text-white/85 transition-colors hover:border-white/35 hover:bg-white/[0.10] hover:text-white disabled:opacity-40"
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
          borderColor: emphasized ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.11)',
          background: emphasized ? '#191919' : '#111111',
        }}
        className="flex flex-col justify-between rounded-[4px] border p-5 transition-colors"
      >
        <div className="space-y-2.5">
          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/75">
              <Monitor className="h-3.5 w-3.5" />
              Desktop app
            </span>
            {emphasized && (
              <span className="rounded-[3px] bg-white px-2 py-0.5 text-[11px] font-semibold text-black">
                Recommended · no terminal
              </span>
            )}
          </div>

          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
            Connect with XENO Hub
          </h2>

          <p className="min-h-[42px] text-[13px] leading-relaxed text-white/75">
            Sign in once in XENO Hub on your computer. It finds your installed AI subscriptions automatically and keeps them ready in the background.
          </p>
        </div>

        <div className="mt-5 flex h-10 items-center justify-between gap-3">
          <span className="text-[12px] text-white/60">Windows · macOS · Linux</span>
          <a
            href="/product/hub"
            target="_blank"
            rel="noopener noreferrer"
            className={cx(
              'inline-flex h-9 items-center gap-1.5 rounded-[4px] px-3.5 text-[12.5px] font-semibold transition-colors',
              emphasized && !connected
                ? 'bg-white text-black hover:bg-white/90'
                : 'border border-white/25 bg-white/[0.06] text-white hover:border-white/40 hover:bg-white/[0.12]',
            )}
          >
            <span>Get XENO Hub</span>
            <ExternalLink className={cx('h-3.5 w-3.5', emphasized && !connected ? 'text-black/70' : 'text-white/70')} />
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
          borderColor: emphasized ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.11)',
          background: emphasized ? '#191919' : '#111111',
        }}
        className="flex flex-col justify-between rounded-[4px] border p-5 transition-colors"
      >
        <div className="space-y-2.5">
          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/75">
              <Terminal className="h-3.5 w-3.5" />
              Terminal
            </span>
            {emphasized && (
              <span className="rounded-[3px] bg-white px-2 py-0.5 text-[11px] font-semibold text-black">
                Fastest · 1 command
              </span>
            )}
          </div>

          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
            Pair from your terminal
          </h2>

          <p className="min-h-[42px] text-[13px] leading-relaxed text-white/75">
            Run one command (requires Node.js) to detect your local AI tools and open an instant approval tab in this browser.
          </p>
        </div>

        <div className="mt-5 flex h-10 items-center justify-between gap-2 rounded-[4px] border border-white/15 bg-[#09090b] pl-3 pr-1.5">
          <code className="select-all truncate font-mono text-[12.5px] text-white/95">
            {ACP_CONNECT_COMMAND}
          </code>
          <button
            type="button"
            onClick={() => void copyCommand()}
            className={cx(
              'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[3px] px-2.5 text-[12px] font-semibold transition-colors',
              copied
                ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : emphasized && !connected
                  ? 'bg-white text-black hover:bg-white/90'
                  : 'border border-white/25 bg-white/[0.08] text-white hover:bg-white/[0.16]',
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
      {/* When connected, promote the emerald confirmation banner directly under the heading */}
      {connected && statusBanner(0)}

      {/* Quiet informational subscription list — highlights detected providers in emerald */}
      <div style={wave(connected ? 1 : 0)} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
        <span className="font-medium text-white/60">Works with your existing plans:</span>
        {SUPPORTED_TOOLS.map((tool, i) => {
          const active = Boolean(connected?.providerNames.some((p) => tool.match.test(p)));
          return (
            <React.Fragment key={tool.label}>
              <span
                className={cx(
                  'inline-flex items-center gap-1.5',
                  active ? 'font-semibold text-emerald-300' : 'text-white/80',
                )}
              >
                {active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                {tool.label}
              </span>
              {i < SUPPORTED_TOOLS.length - 1 && (
                <span aria-hidden className="text-white/25">·</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* When already connected, clarify that the two cards below are optional for adding another computer */}
      {connected && (
        <p className="pt-0.5 text-[11.5px] font-medium uppercase tracking-[0.10em] text-white/55">
          Need to pair another computer?
        </p>
      )}

      {/* Two connection paths side by side — clean single borders, role-aware emphasis */}
      <div className="grid gap-4 md:grid-cols-2">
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

      {/* While waiting, show the live listening bar underneath */}
      {!connected && statusBanner(3)}

      {/* Plain-English privacy & billing promises (subdued hierarchy below the main choice) */}
      <div
        style={wave(4)}
        className="grid gap-4 border-t border-white/[0.08] pt-3.5 sm:grid-cols-3"
      >
        <div>
          <p className="text-[12px] font-medium text-white/85">Private to your account</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Only you can reach your computer — never shared with teammates or other accounts.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/85">Logins stay on your device</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Your AI accounts stay signed in locally. XENO never sees or stores your credentials.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/85">Zero extra platform cost</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/60">
            Every chat and task runs straight through your own plan with no extra XENO charges.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AcpConnectStep;
