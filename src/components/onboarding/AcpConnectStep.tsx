import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Monitor, RefreshCw, Terminal } from 'lucide-react';
import {
  encodeAcpModelId,
  fetchUserAcpBridges,
  type AcpBridgeRecord,
} from '../../services/acpBridgeService';
import { cx } from './OnboardingPieces';

export const ACP_CONNECT_COMMAND = 'npx -y @xenosystem/acp connect';

const SUPPORTED_HARNESSES = [
  'Google Antigravity',
  'Claude Code',
  'Codex CLI',
  'Gemini CLI',
  'Kimi CLI',
  'OpenCode',
] as const;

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

const wave = (i: number, base = 0.08, step = 0.045): React.CSSProperties => ({
  animation: 'xenoRise 0.5s cubic-bezier(0.22,1,0.36,1) forwards',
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
      // Non-blocking: onboarding stays responsive even if the bridge check fails transiently.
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

  const hubCard = (idx: number) => (
    <div
      key="hub"
      style={{
        background: '#08080a',
        boxShadow: hubPrimary
          ? '0 22px 54px -20px rgba(0,0,0,0.95), 0 0 0 1px rgba(255,255,255,0.04)'
          : '0 10px 30px -16px rgba(0,0,0,0.85)',
        ...wave(idx),
      }}
      className={cx(
        'relative flex flex-col gap-[2px] rounded-[4px] border p-1.5',
        hubPrimary ? 'border-white/30' : 'border-white/[0.08]',
      )}
    >
      {hubPrimary && (
        <span
          className="absolute -top-[9px] left-4 z-10 rounded-[2px] border border-white/45 bg-white px-2 py-[3px]
                     text-[9.5px] font-semibold uppercase tracking-[0.12em] text-black"
        >
          Easiest · no terminal
        </span>
      )}

      <div
        className="flex flex-col gap-1.5 rounded-t-[3px] px-4 pb-3.5 pt-5"
        style={{ background: hubPrimary ? '#242424' : '#1a1a1a' }}
      >
        <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-white/70">
          <Monitor className="h-3.5 w-3.5" />
          Desktop app
        </span>
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
          Connect with XENO Hub
        </h2>
      </div>

      <div
        className="flex flex-1 flex-col justify-between gap-4 rounded-b-[3px] px-4 py-4"
        style={{ background: '#111111' }}
      >
        <p className="text-[13px] font-normal leading-relaxed text-white/70">
          Sign in once in XENO Hub on your computer. It detects your installed AI tools automatically and keeps them paired in the background.
        </p>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-[11.5px] text-white/60">Windows · macOS · Linux</span>
          <a
            href="/product/hub"
            target="_blank"
            rel="noopener noreferrer"
            className={cx(
              'inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-2 text-[12.5px] font-semibold transition-colors',
              hubPrimary
                ? 'bg-white text-black hover:bg-white/90'
                : 'border border-white/[0.16] text-white/90 hover:border-white/35 hover:bg-white/[0.05]',
            )}
          >
            <span>Get XENO Hub</span>
            <ExternalLink className={cx('h-3.5 w-3.5', hubPrimary ? 'text-black/70' : 'text-white/60')} />
          </a>
        </div>
      </div>
    </div>
  );

  const terminalCard = (idx: number) => (
    <div
      key="terminal"
      style={{
        background: '#08080a',
        boxShadow: preferTerminal
          ? '0 22px 54px -20px rgba(0,0,0,0.95), 0 0 0 1px rgba(255,255,255,0.04)'
          : '0 10px 30px -16px rgba(0,0,0,0.85)',
        ...wave(idx),
      }}
      className={cx(
        'relative flex flex-col gap-[2px] rounded-[4px] border p-1.5',
        preferTerminal ? 'border-white/30' : 'border-white/[0.08]',
      )}
    >
      {preferTerminal && (
        <span
          className="absolute -top-[9px] left-4 z-10 rounded-[2px] border border-white/45 bg-white px-2 py-[3px]
                     text-[9.5px] font-semibold uppercase tracking-[0.12em] text-black"
        >
          Fastest · 1 command
        </span>
      )}

      <div
        className="flex flex-col gap-1.5 rounded-t-[3px] px-4 pb-3.5 pt-5"
        style={{ background: preferTerminal ? '#242424' : '#1a1a1a' }}
      >
        <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-white/70">
          <Terminal className="h-3.5 w-3.5" />
          Terminal · 1 command
        </span>
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
          Pair from your terminal
        </h2>
      </div>

      <div
        className="flex flex-1 flex-col justify-between gap-4 rounded-b-[3px] px-4 py-4"
        style={{ background: '#111111' }}
      >
        <p className="text-[13px] font-normal leading-relaxed text-white/70">
          Already in a shell? Run one command to detect your local AI CLIs and open a one-click approval tab in this browser.
        </p>

        <div
          className="flex items-center justify-between gap-2 rounded-[3px] border border-white/[0.12] px-3 py-2"
          style={{ background: '#08080a' }}
        >
          <code className="select-all truncate font-mono text-[12.5px] text-white/95">
            {ACP_CONNECT_COMMAND}
          </code>
          <button
            type="button"
            onClick={() => void copyCommand()}
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors',
              copied || preferTerminal
                ? 'bg-white text-black hover:bg-white/90'
                : 'border border-white/[0.18] bg-white/[0.06] text-white hover:bg-white/[0.12]',
            )}
          >
            {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Supported subscriptions bar — shared calmly across both connection methods */}
      <div style={wave(0)} className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-medium text-white/60">Works with:</span>
        {SUPPORTED_HARNESSES.map((name) => (
          <span
            key={name}
            className="rounded-[2px] border border-white/[0.11] px-2 py-0.5 text-[11px] text-white/70"
            style={{ background: '#141414' }}
          >
            {name}
          </span>
        ))}
      </div>

      {/* Two connection paths side by side — role-aware order */}
      <div className="grid gap-3.5 md:grid-cols-2">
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

      {/* Live detection status bar — fixed 20x20 icon slot guarantees 0px internal text shift */}
      <div
        style={{ background: '#08080a', ...wave(3) }}
        className={cx(
          'rounded-[4px] border p-1.5 transition-colors duration-300',
          connected ? 'border-white/40' : 'border-white/[0.08]',
        )}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] px-4 py-3"
          style={{ background: connected ? '#1a1a1a' : '#111111' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-5 w-5 shrink-0 place-items-center">
              {connected ? (
                <span className="grid h-5 w-5 place-items-center rounded-[2px] bg-white text-black">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                </span>
              ) : (
                <span
                  aria-hidden
                  className="h-2 w-2 rounded-[2px] bg-white/50 animate-pulse"
                />
              )}
            </span>
            <div className="min-w-0">
              {connected ? (
                <>
                  <p className="truncate text-[13px] font-medium text-white">
                    Connected: {connected.bridgeLabel}
                    {connected.providerNames.length > 0 ? ` · ${connected.providerNames.join(', ')}` : ''}
                  </p>
                  <p className="text-[12px] text-white/70">
                    Set as your default for XENO Chat and personal agents — €0 XENO credits.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[13px] font-medium text-white/90">
                    Ready whenever you connect
                  </p>
                  <p className="text-[12px] text-white/60">
                    This screen detects your host automatically once approved, or you can connect later in Settings → Personal ACP agents.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {connected && (
              <span className="rounded-[2px] bg-white px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-black">
                Default · €0
              </span>
            )}
            <button
              type="button"
              onClick={() => void pollBridges(true)}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-white/[0.12] px-2.5 py-1.5 text-[12px] text-white/70 transition-colors hover:border-white/30 hover:text-white disabled:opacity-40"
            >
              <RefreshCw className={cx('h-3 w-3', checking && 'animate-spin')} />
              <span>{checking ? 'Checking' : 'Check now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compliance & ownership posture strip */}
      <div
        style={wave(4)}
        className="grid gap-3 border-t border-white/[0.07] pt-3.5 sm:grid-cols-3"
      >
        <div>
          <p className="text-[12px] font-medium text-white/90">1:1 personal ownership</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/60">
            Strictly private to your account — never shared with teams, Marketplace, or pooled.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/90">Zero credential custody</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/60">
            Vendor OAuth tokens and logins stay exclusively inside your local unmodified harness.
          </p>
        </div>
        <div>
          <p className="text-[12px] font-medium text-white/90">€0 XENO credits</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-white/60">
            Direct ACP UI and personal subagent delegation only — never a raw-model proxy.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AcpConnectStep;
