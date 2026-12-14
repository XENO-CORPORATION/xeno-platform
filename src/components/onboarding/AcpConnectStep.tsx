import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Monitor, Radio, RefreshCw, Terminal } from 'lucide-react';
import {
  encodeAcpModelId,
  fetchUserAcpBridges,
  type AcpBridgeRecord,
} from '../../services/acpBridgeService';
import { cx } from './OnboardingPieces';

export const ACP_CONNECT_COMMAND = 'npx -y @xenosystem/acp connect';

const SUPPORTED_TOOLS = [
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

function joinHuman(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const wave = (i: number, base = 0.06, step = 0.04): React.CSSProperties => ({
  animation: 'xenoRise 0.45s cubic-bezier(0.22,1,0.36,1) forwards',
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

  const statusBanner = (idx: number) => (
    <div
      key="status"
      style={wave(idx)}
      className={cx(
        'flex flex-col gap-3 rounded-[4px] border px-4 py-3.5 transition-colors duration-300 sm:flex-row sm:items-center sm:justify-between',
        connected
          ? 'border-emerald-500/45 bg-emerald-500/[0.08]'
          : 'border-white/[0.12] bg-[#111111]',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {connected ? (
          <span
            aria-hidden
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border border-emerald-400/40 bg-emerald-500/20 text-emerald-300"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
        ) : (
          <span
            aria-hidden
            className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border border-white/15 bg-white/[0.06] text-white/80"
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
                <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Connected · Default
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-white/75">
                {connected.providerNames.length > 0
                  ? `${joinHuman(connected.providerNames)} ${connected.providerNames.length === 1 ? 'is' : 'are'} now set as your default across XENO Chat and agents.`
                  : 'Your computer is now set as your default across XENO Chat and agents.'}
              </p>
            </>
          ) : (
            <>
              <p className="text-[13.5px] font-medium text-white">
                Listening for your computer…
              </p>
              <p className="mt-0.5 text-[12.5px] text-white/70">
                Sign in with XENO Hub or approve in your browser — this screen updates automatically. You can also connect later in Settings.
              </p>
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void pollBridges(true)}
        disabled={checking}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[3px] border border-white/20 bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition-colors hover:border-white/35 hover:bg-white/[0.09] hover:text-white disabled:opacity-40"
      >
        <RefreshCw className={cx('h-3.5 w-3.5', checking && 'animate-spin')} />
        <span>{checking ? 'Checking…' : 'Check now'}</span>
      </button>
    </div>
  );

  const hubCard = (idx: number) => (
    <div
      key="hub"
      style={wave(idx)}
      className={cx(
        'flex flex-col justify-between rounded-[4px] border p-5 transition-colors',
        hubPrimary && !connected
          ? 'border-white/30 bg-[#161616]'
          : 'border-white/[0.11] bg-[#111111]',
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/70">
            <Monitor className="h-3.5 w-3.5" />
            Desktop app
          </span>
          {hubPrimary && (
            <span className="rounded-[3px] border border-white/25 bg-white/[0.09] px-2 py-0.5 text-[11px] font-medium text-white">
              Recommended · no terminal
            </span>
          )}
        </div>

        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
          Connect with XENO Hub
        </h2>

        <p className="min-h-[42px] text-[13px] leading-relaxed text-white/70">
          Sign in once in XENO Hub on your computer. It detects your installed AI subscriptions automatically and keeps them connected.
        </p>
      </div>

      <div className="mt-5 flex h-10 items-center justify-between gap-3">
        <span className="text-[12px] text-white/60">Windows · macOS · Linux</span>
        <a
          href="/product/hub"
          target="_blank"
          rel="noopener noreferrer"
          className={cx(
            'inline-flex h-9 items-center gap-1.5 rounded-[4px] border px-3.5 text-[12.5px] font-semibold transition-colors',
            hubPrimary && !connected
              ? 'border-white/35 bg-white/[0.12] text-white hover:bg-white/[0.18]'
              : 'border-white/20 bg-transparent text-white/90 hover:border-white/35 hover:bg-white/[0.06]',
          )}
        >
          <span>Get XENO Hub</span>
          <ExternalLink className="h-3.5 w-3.5 text-white/70" />
        </a>
      </div>
    </div>
  );

  const terminalCard = (idx: number) => (
    <div
      key="terminal"
      style={wave(idx)}
      className={cx(
        'flex flex-col justify-between rounded-[4px] border p-5 transition-colors',
        preferTerminal && !connected
          ? 'border-white/30 bg-[#161616]'
          : 'border-white/[0.11] bg-[#111111]',
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.11em] text-white/70">
            <Terminal className="h-3.5 w-3.5" />
            Terminal
          </span>
          {preferTerminal && (
            <span className="rounded-[3px] border border-white/25 bg-white/[0.09] px-2 py-0.5 text-[11px] font-medium text-white">
              Fastest · 1 command
            </span>
          )}
        </div>

        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
          Pair from your terminal
        </h2>

        <p className="min-h-[42px] text-[13px] leading-relaxed text-white/70">
          Run one command to detect your local AI tools and open a one-click approval tab in this browser.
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
            'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[3px] border px-2.5 text-[12px] font-semibold transition-colors',
            copied
              ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
              : 'border-white/25 bg-white/[0.10] text-white hover:bg-white/[0.18]',
          )}
        >
          {copied ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* When already connected, promote the live confirmation banner to the very top */}
      {connected && statusBanner(0)}

      {/* Supported AI tools row */}
      <div style={wave(connected ? 1 : 0)} className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-medium text-white/65">Supported AI tools:</span>
        {SUPPORTED_TOOLS.map((name) => (
          <span
            key={name}
            className="rounded-[3px] border border-white/[0.12] bg-[#141414] px-2.5 py-0.5 text-[11.5px] text-white/80"
          >
            {name}
          </span>
        ))}
      </div>

      {/* Two connection paths side by side — clean single borders, role-aware order */}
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

      {/* While waiting, show the live listening bar underneath the pairing cards */}
      {!connected && statusBanner(3)}

      {/* Plain-English privacy & billing promises (2x2 or 3 clean columns aligned cleanly) */}
      <div
        style={wave(4)}
        className="grid gap-4 border-t border-white/[0.08] pt-4 sm:grid-cols-3"
      >
        <div>
          <p className="text-[12.5px] font-semibold text-white/95">Private to your account</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/65">
            Only you can use your connected computer. It is never shared with teammates or other accounts.
          </p>
        </div>
        <div>
          <p className="text-[12.5px] font-semibold text-white/95">Logins stay on your device</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/65">
            Your provider accounts stay signed in on your computer. XENO never sees or stores your passwords or tokens.
          </p>
        </div>
        <div>
          <p className="text-[12.5px] font-semibold text-white/95">Zero XENO credit charges</p>
          <p className="mt-1 text-[12px] leading-relaxed text-white/65">
            Every chat and agent run goes straight through your own subscription with no extra markup.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AcpConnectStep;
