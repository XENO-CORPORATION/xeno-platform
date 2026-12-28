import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { getBillingSummary, type BillingSummary } from '../../services/billingService';

const ACCENT = '#e8e3dc';

interface UpgradePromptProps {
  /** Where it's shown, for the copy. */
  context?: 'cloudSync' | 'crossApp' | 'agents' | 'collaboration' | 'resolution' | 'credits' | 'commercial' | 'general';
  /** Compact inline variant (e.g. under a generated image) vs. full banner. */
  variant?: 'banner' | 'inline';
  className?: string;
  dismissible?: boolean;
}

// v2: the free/paid boundary is the connected Platform (server-backed features),
// not cosmetics. No watermark copy — the standalone tool is clean and unwatermarked.
const COPY: Record<string, { title: string; sub: string }> = {
  cloudSync: { title: 'Sync across your devices', sub: 'Everything adds managed XENO Cloud sync + multi-device continuity.' },
  crossApp: { title: 'Connect your workflows', sub: 'Everything unlocks 1-click Managed OAuth and cross-app workflows.' },
  agents: { title: 'Run Anima 24/7 in the cloud', sub: 'Local Personal ACP pauses when your PC sleeps. Everything adds 24/7 Cloud Anima & automated cloud runs.' },
  collaboration: { title: 'Work together in real time', sub: 'Team adds unlimited shared agents beyond 1:1 ACP, shared workspaces, and company governance.' },
  resolution: { title: 'Unlock 4K managed generation', sub: 'Generate up to 4K on managed models and XENO Compute GPU workflows.' },
  credits: { title: 'Running low on compute balance', sub: 'Top up your XENO Compute & XENO API wallet, or compare plan features.' },
  commercial: { title: 'Commercial dual-license', sub: 'Free is open-source AGPLv3. Everything adds a commercial license with no AGPL copyleft obligation.' },
  general: { title: 'Choose Everything', sub: '24/7 Cloud Anima · cloud sync · managed OAuth · commercial license.' },
};

/**
 * Free→Everything upgrade nudge. Renders ONLY for Free-plan users (self-resolves the plan),
 * so it can be dropped anywhere without gating logic at the call site. Links to the
 * central billing page.
 */
const UpgradePrompt: React.FC<UpgradePromptProps> = ({ context = 'general', variant = 'banner', className = '', dismissible = true }) => {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => { getBillingSummary().then(setSummary).catch(() => {}); }, []);

  // Only Free users see the nudge (Everything/Team/Studio already have it).
  if (dismissed || !summary || (summary.plan && summary.plan !== 'free')) return null;

  const c = COPY[context] || COPY.general;
  const goToBilling = () => { window.location.href = '/overview/billing'; };

  if (variant === 'inline') {
    return (
      <button
        onClick={goToBilling}
        className={`inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[3px] px-2.5 py-1 transition-colors ${className}`}
        style={{ color: ACCENT, background: 'rgba(255, 255, 255,0.12)' }}
      >
        <Sparkles className="w-3 h-3" /> {c.title}
      </button>
    );
  }

  return (
    <div className={`relative flex items-center gap-3 rounded-[4px] border px-4 py-3 ${className}`}
      style={{ borderColor: 'rgba(255, 255, 255,0.22)', background: 'rgba(255, 255, 255,0.06)' }}>
      <div className="grid place-items-center w-9 h-9 rounded-[3px] shrink-0" style={{ background: 'rgba(255, 255, 255,0.12)' }}>
        <Sparkles className="w-4.5 h-4.5" style={{ color: ACCENT }} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-white">{c.title}</div>
        <div className="text-[13px] text-white/55 truncate">{c.sub}</div>
      </div>
      <button onClick={goToBilling}
        className="shrink-0 rounded-[3px] text-black font-semibold text-[13px] px-3.5 py-2 transition-colors hover:bg-white"
        style={{ background: ACCENT }}>
        Upgrade
      </button>
      {dismissible && (
        <button onClick={() => setDismissed(true)} className="shrink-0 text-white/30 hover:text-white/60 transition-colors" aria-label="Dismiss">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default UpgradePrompt;
