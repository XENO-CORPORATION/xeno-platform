import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Terminal } from 'lucide-react';
import MarketingPage, { Section, CTA } from '../components/marketing/MarketingPage';

interface FlagshipRepo {
  name: string;
  license: 'Apache-2.0' | 'AGPL-3.0-only';
  role: string;
  summary: string;
}

const WAVE1_REPOS: FlagshipRepo[] = [
  {
    name: 'xeno-platform',
    license: 'AGPL-3.0-only',
    role: 'Web OS & Self-Hosting Stack',
    summary: 'Full XENOsystem workspace, chat, projects, tasks, canvas, BYO Storage/Compute connectors, and 1-command Docker Compose self-hosting.',
  },
  {
    name: 'xeno-agent-interface',
    license: 'AGPL-3.0-only',
    role: 'Desktop & Agent UI',
    summary: 'Agent-native desktop shell with Anima mode, multi-agent swarm views, approvals, and transcript inspection.',
  },
  {
    name: 'xeno-agent-cli',
    license: 'AGPL-3.0-only',
    role: 'Agent CLI Harness',
    summary: 'Terminal agent runtime, daemon host, tool execution sandbox, and multi-host session handoff.',
  },
  {
    name: 'xeno-use',
    license: 'AGPL-3.0-only',
    role: 'Computer-Use Driver',
    summary: 'Desktop and browser automation engine with lease-bounded execution, signed replay tapes, and human-takeover guards.',
  },
  {
    name: 'xeno-acp',
    license: 'Apache-2.0',
    role: 'Personal AI Bridge',
    summary: 'Connect your existing AI subscriptions (Google Antigravity, Claude Code, Codex CLI, OpenCode) over DPoP WebSocket at €0 XENO credits.',
  },
  {
    name: 'xeno-agent-sdk',
    license: 'Apache-2.0',
    role: 'Agent & Panel SDK',
    summary: 'Zero-copyleft TypeScript SDK for embedding agent loops, permissions, memory, MCP tools, and XENO panels into any app.',
  },
  {
    name: 'xeno-lib',
    license: 'Apache-2.0',
    role: 'Native Media Engine',
    summary: 'Rust + N-API media, image, and codec engine (xeno-edit) powering zero-dependency editing across the suite.',
  },
  {
    name: 'xeno-primitives',
    license: 'Apache-2.0',
    role: 'Local Home & Keystore',
    summary: 'Cross-language TypeScript + Rust contract for atomic files, locks, OS credential stores, and ~/.xeno layout.',
  },
  {
    name: 'xeno-rt',
    license: 'Apache-2.0',
    role: 'Local Inference Runtime',
    summary: 'OpenAI-compatible Rust/CUDA local model runtime for running GGUF models on your own GPU with zero external calls.',
  },
];

const SELFHOST_COMMANDS = `git clone https://github.com/XENO-CORPORATION/xeno-platform.git
cd xeno-platform
cp .env.selfhost.example .env.selfhost
# Generate strong local secrets into .env.selfhost (see SELF-HOSTING.md)
docker compose --env-file .env.selfhost -f docker-compose.selfhost.yml up -d --build`;

const ACP_COMMAND = 'npx -y @xenosystem/acp connect';

function CopyCommandBlock({ label, command }: { label: string; command: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(command);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="rounded-[4px] border border-white/[0.08] bg-[#0a0b0d]">
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#8f887f]">
          <Terminal className="h-3.5 w-3.5" />
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-[3px] border border-white/[0.12] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-[#e3ded5] transition-colors hover:border-white/[0.24] hover:bg-white/[0.08]"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12px] leading-[1.65] text-[#ece7df]">
        <code>{command}</code>
      </pre>
    </div>
  );
}

const OpenSource: React.FC = () => {
  return (
    <MarketingPage
      eyebrow="Open Source · Zero Vendor Lock-In"
      title="XENOsystem is open source. Your stack, your compute, your rules."
      subtitle="Dual-licensed under AGPL-3.0-only + Commercial for the core Agent OS and apps, and Apache-2.0 for SDKs, protocols, and the local runtime. Bring your own AI subscriptions, storage, and compute — or plug into managed XENO Compute in one click."
      heroAlign="center"
      contentMaxWidth={1040}
      heroActions={
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#self-host"
            className="rounded-[4px] bg-[#f2f0ec] px-5 py-2.5 text-[13.5px] font-semibold text-[#060606] transition-colors hover:bg-white"
          >
            Self-host with Docker
          </a>
          <Link
            to="/pricing"
            className="rounded-[4px] border border-white/[0.16] bg-white/[0.03] px-5 py-2.5 text-[13.5px] font-medium text-[#ece7df] transition-colors hover:border-white/[0.28] hover:bg-white/[0.07]"
          >
            Cloud &amp; Commercial Plans
          </Link>
          <a
            href="https://github.com/XENO-CORPORATION"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.12] px-4 py-2.5 font-mono text-[12px] text-[#b6afa5] transition-colors hover:border-white/[0.24] hover:text-white"
          >
            GitHub Org
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      }
    >
      {/* Two-Half Architecture */}
      <Section title="Two halves: open harness, optional managed infrastructure">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-[4px] border border-white/[0.10] bg-[#0c0d0f] p-5">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="text-[15px] font-semibold text-[#ece7df]">XENOsystem (Open Source)</h3>
              <span className="rounded-[2px] border border-white/[0.16] bg-white/[0.05] px-2 py-0.5 font-mono text-[10.5px] text-[#e3ded5]">
                AGPL-3.0 + Apache-2.0
              </span>
            </div>
            <p className="mb-4 text-[13px] leading-[1.6] text-[#9b948a]">
              Every layer of the user-facing Agent OS, web platform, desktop apps, CLI, SDKs, protocols, and local inference runtime. Zero vendor lock-in.
            </p>
            <ul className="space-y-2 text-[12.5px] leading-[1.55] text-[#c7c0b6]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#ece7df]" />
                <span><strong className="text-[#ece7df]">Bring Your Own AI (€0 XENO credits):</strong> Personal ACP (<code className="font-mono text-[11.5px] text-[#ece7df]">@xenosystem/acp</code>), direct commercial API keys (BYOK), or local <code className="font-mono text-[11.5px] text-[#ece7df]">xeno-rt</code> / Ollama / vLLM.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#ece7df]" />
                <span><strong className="text-[#ece7df]">Bring Your Own Storage:</strong> S3, Cloudflare R2, MinIO, Google Drive, OneDrive, WebDAV, or GitHub encrypted per workspace.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#ece7df]" />
                <span><strong className="text-[#ece7df]">Bring Your Own Compute:</strong> Local PC node, self-hosted <code className="font-mono text-[11.5px] text-[#ece7df]">ComputeBackend</code>, RunPod, Hetzner, AWS EC2, Modal, or SSH hosts.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[4px] border border-white/[0.10] bg-[#0c0d0f] p-5">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="text-[15px] font-semibold text-[#ece7df]">XENO Compute &amp; Cloud (Managed)</h3>
              <span className="rounded-[2px] border border-white/[0.12] bg-white/[0.02] px-2 py-0.5 font-mono text-[10.5px] text-[#9b948a]">
                Proprietary · Optional
              </span>
            </div>
            <p className="mb-4 text-[13px] leading-[1.6] text-[#9b948a]">
              The strictly private infrastructure engine that powers our managed all-in-one cloud — completely optional and replaceable through open protocol boundaries.
            </p>
            <ul className="space-y-2 text-[12.5px] leading-[1.55] text-[#c7c0b6]">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#8f887f]" />
                <span><strong className="text-[#ece7df]">Managed Cloud Machines:</strong> Instant CPU/GPU sandboxes, Spot GPU arbitrage, Layer 2 blueprint snapshots, and 60fps streaming.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#8f887f]" />
                <span><strong className="text-[#ece7df]">Unified XENO API &amp; Cloud Anima:</strong> Single-bill multi-model routing, 24/7 always-on cloud agents, and managed OAuth connectors.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#8f887f]" />
                <span><strong className="text-[#ece7df]">Commercial Dual-License:</strong> For teams embedding, white-labeling, or hosting modified XENOsystem derivatives without AGPL disclosure.</span>
              </li>
            </ul>
          </div>
        </div>
      </Section>

      {/* Self-Hosting Quickstart */}
      <Section title="Self-host XENOsystem in one command">
        <div id="self-host" className="scroll-mt-24 space-y-4">
          <p className="text-[13.5px] leading-[1.65] text-[#9b948a]">
            Run the entire platform on your own Linux, macOS, or Windows Docker host with PostgreSQL + pgvector, Redis, the XENO backend (auto-migrating on first boot), and the React frontend.
          </p>
          <CopyCommandBlock label="1. Boot standalone Docker stack" command={SELFHOST_COMMANDS} />
          <CopyCommandBlock label="2. Pair your local AI subscriptions (€0 credits)" command={ACP_COMMAND} />
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
            <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#8f887f]">Step 01</div>
              <div className="mt-1 text-[13.5px] font-semibold text-[#ece7df]">Encrypted at rest</div>
              <p className="mt-1 text-[12px] leading-[1.55] text-[#948d83]">
                BYO API keys, S3/R2 storage keys, and SSH/GPU compute endpoints are AES-256-GCM sealed with your local <code className="font-mono text-[11px] text-[#ece7df]">SECRET_BOX_KEY</code>.
              </p>
            </div>
            <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#8f887f]">Step 02</div>
              <div className="mt-1 text-[13.5px] font-semibold text-[#ece7df]">Zero credential custody</div>
              <p className="mt-1 text-[12px] leading-[1.55] text-[#948d83]">
                Personal ACP runs your unmodified AI harnesses on your own computer; vendor OAuth tokens never leave your machine.
              </p>
            </div>
            <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#8f887f]">Step 03</div>
              <div className="mt-1 text-[13.5px] font-semibold text-[#ece7df]">Optional XENO Compute</div>
              <p className="mt-1 text-[12px] leading-[1.55] text-[#948d83]">
                Stay 100% self-hosted forever, or attach <code className="font-mono text-[11px] text-[#ece7df]">XENO_COMPUTE_API_URL</code> anytime for one-click managed GPU sandboxes.
              </p>
            </div>
          </div>
        </div>
      </Section>

      {/* Flagship Repositories */}
      <Section title="Wave 1 flagship open-source stack">
        <p className="mb-4 text-[13px] leading-[1.6] text-[#9b948a]">
          Foundational SDKs, protocols, and the local runtime ship under <strong className="text-[#ece7df]">Apache-2.0</strong> so any developer or enterprise can integrate with zero copyleft friction. Core Agent OS apps and the web platform ship under <strong className="text-[#ece7df]">AGPL-3.0-only + Commercial Dual-License</strong>.
        </p>
        <div className="overflow-x-auto rounded-[4px] border border-white/[0.08] bg-[#0c0d0f]">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.02] font-mono text-[10.5px] uppercase tracking-[0.05em] text-[#8f887f]">
                <th className="px-4 py-2.5">Repository</th>
                <th className="px-4 py-2.5">License</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Scope</th>
              </tr>
            </thead>
            <tbody>
              {WAVE1_REPOS.map((repo) => (
                <tr key={repo.name} className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono font-semibold text-[#ece7df] whitespace-nowrap">
                    <a
                      href={`https://github.com/XENO-CORPORATION/${repo.name}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-white/20 underline-offset-2 hover:decoration-white"
                    >
                      {repo.name}
                    </a>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] ${
                        repo.license === 'Apache-2.0'
                          ? 'border-white/[0.20] bg-white/[0.06] text-[#ece7df]'
                          : 'border-white/[0.12] bg-white/[0.02] text-[#c7c0b6]'
                      }`}
                    >
                      {repo.license}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#c7c0b6] whitespace-nowrap">{repo.role}</td>
                  <td className="px-4 py-3 text-[#948d83]">{repo.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* Licensing & Governance */}
      <Section title="Licensing, contributions & commercial buyout">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-5">
            <h3 className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[#ece7df]">Apache-2.0 (SDKs &amp; Runtime)</h3>
            <p className="mt-2 text-[12.5px] leading-[1.6] text-[#948d83]">
              Use <code className="font-mono text-[11.5px] text-[#ece7df]">@xenosystem/acp</code>, <code className="font-mono text-[11.5px] text-[#ece7df]">@xenosystem/agent-sdk</code>, <code className="font-mono text-[11.5px] text-[#ece7df]">xeno-lib</code>, <code className="font-mono text-[11.5px] text-[#ece7df]">xeno-primitives</code>, and <code className="font-mono text-[11.5px] text-[#ece7df]">xeno-rt</code> in open-source or proprietary commercial software with full patent grant and zero copyleft requirements.
            </p>
          </div>
          <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-5">
            <h3 className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[#ece7df]">AGPL-3.0-only (Apps &amp; Platform)</h3>
            <p className="mt-2 text-[12.5px] leading-[1.6] text-[#948d83]">
              Self-host and modify XENOsystem freely for personal, research, or commercial teams. If you distribute or offer a modified version over a network, publish your source modifications under AGPL-3.0-only.
            </p>
          </div>
          <div className="rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-5">
            <h3 className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-[#ece7df]">Commercial License &amp; CLA</h3>
            <p className="mt-2 text-[12.5px] leading-[1.6] text-[#948d83]">
              Need to embed, white-label, or ship private proprietary derivatives without AGPL disclosure? Commercial licenses are available directly from XENO Corporation. All upstream PRs follow <code className="font-mono text-[11.5px] text-[#ece7df]">CLA.md</code> and <code className="font-mono text-[11.5px] text-[#ece7df]">TRADEMARK.md</code>.
            </p>
          </div>
        </div>
      </Section>

      <CTA
        title="Self-host free forever, or scale on managed XENO Compute."
        desc="Compare Free / Self-Hosted, Pro Cloud, Team, and Commercial Dual-License options."
        href="/pricing"
        label="View Pricing & Commercial"
      />
    </MarketingPage>
  );
};

export default OpenSource;
