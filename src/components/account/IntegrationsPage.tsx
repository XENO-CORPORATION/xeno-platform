import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChevronRight, Clock3, Copy, Cpu, KeySquare, Plug, Power, Search, ShieldCheck, SquareArrowOutUpRight, Trash2, X } from 'lucide-react';
import chatService from '../../services/chatService';
import {
  fetchUserAcpBridges,
  revokeAcpBridge,
  subscribeUserAcpBridges,
  updateAcpBridge,
  type AcpBridgeRecord,
  type AcpDisclosureDetail,
} from '../../services/acpBridgeService';
import ResourceState from '../platform/ResourceState';
import AccountSettingsNav from './AccountSettingsNav';
import ExternalProvidersPanel from './ExternalProvidersPanel';
import DrawerLayoutControl, { type DrawerLayout } from '../platform/DrawerLayoutControl';

interface ConfirmedConnector {
  id?: string;
  key?: string;
  connector_key?: string;
  name?: string;
  type?: string;
  description?: string;
  status?: string;
  updated_at?: string;
}

const IntegrationsPage: React.FC = () => {
  const [items, setItems] = useState<ConfirmedConnector[]>([]);
  const [selected, setSelected] = useState<ConfirmedConnector | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [drawerLayout, setDrawerLayout] = useState<DrawerLayout>(() => localStorage.getItem('xeno_detail_layout') === 'full' ? 'full' : 'side');
  const changeDrawerLayout = (layout: DrawerLayout) => { setDrawerLayout(layout); localStorage.setItem('xeno_detail_layout', layout); };

  const [acpBridges, setAcpBridges] = useState<AcpBridgeRecord[]>([]);
  const [acpDisclosures, setAcpDisclosures] = useState<Record<string, AcpDisclosureDetail>>({});
  const [acpBusyId, setAcpBusyId] = useState<string | null>(null);
  const [acpError, setAcpError] = useState('');

  const loadAcp = useCallback(async () => {
    try {
      const res = await fetchUserAcpBridges();
      setAcpBridges(res.bridges || []);
      setAcpDisclosures(res.disclosures || {});
      setAcpError('');
    } catch (cause) {
      setAcpError(cause instanceof Error ? cause.message : 'Could not load connected ACP hosts.');
    }
  }, []);

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      const timeout = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('The connector service did not respond within 12 seconds.')), 12_000));
      setItems(await Promise.race([chatService.getConnectors(), timeout]));
      setState('ready');
    } catch (cause) {
      setItems([]);
      setError(cause instanceof Error ? cause.message : 'The connector service did not return confirmed state.');
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load();
    const unsubscribe = subscribeUserAcpBridges(
      (res) => {
        setAcpBridges(res.bridges || []);
        setAcpDisclosures(res.disclosures || {});
        setAcpError('');
      },
      () => { void loadAcp(); },
    );
    return () => unsubscribe();
  }, [load, loadAcp]);

  const [acpCopied, setAcpCopied] = useState(false);
  const copyAcpCommand = async () => {
    try {
      await navigator.clipboard.writeText('npx -y @xenosystem/acp connect');
      setAcpCopied(true);
      window.setTimeout(() => setAcpCopied(false), 2000);
    } catch {}
  };

  const handleToggleAcp = async (bridge: AcpBridgeRecord) => {
    setAcpBusyId(bridge.id);
    setAcpError('');
    try {
      await updateAcpBridge(bridge.id, { enabled: !bridge.enabled });
      await loadAcp();
    } catch (cause) {
      setAcpError(cause instanceof Error ? cause.message : 'Could not update ACP host.');
    } finally {
      setAcpBusyId(null);
    }
  };

  const handleRevokeAcp = async (bridge: AcpBridgeRecord) => {
    setAcpBusyId(bridge.id);
    setAcpError('');
    try {
      await revokeAcpBridge(bridge.id);
      await loadAcp();
    } catch (cause) {
      setAcpError(cause instanceof Error ? cause.message : 'Could not disconnect ACP host.');
    } finally {
      setAcpBusyId(null);
    }
  };

  return <main className="xeno-platform-page xeno-account-page">
    <header className="xeno-platform-page-header"><div><span className="xeno-page-eyebrow">Workspace</span><h1>Integrations</h1><p>Only connectors qualified by the server and attached to this account appear here.</p></div></header>
    <AccountSettingsNav />
    {/* Provider keys live on the XENO API platform, not in this service — this is only the way there. */}
    <div className="xeno-integration-grid">
      <a className="xeno-integration-card" href="https://api.xenosystem.ai/dashboard/byok" target="_blank" rel="noopener noreferrer">
        <span className="xeno-integration-logo"><KeySquare size={22} /></span>
        <span><strong>Bring your own key (Commercial API)</strong><small>XENO API platform · Team-shareable</small><p>Connect your own Commercial API keys (Anthropic, OpenAI, Google) for shared team workspaces, 24/7 cloud agents, and BYOK routing at €0 credits.</p></span>
        <span className="xeno-availability">Opens api.xenosystem.ai</span>
        <SquareArrowOutUpRight size={15} aria-hidden="true" />
      </a>
    </div>

    {/* Personal ACP Platform Bridge (XENO ACP PLATFORM BRIDGE - SPEC.md): 1:1 personal, zero credential custody, 0 XENO credits */}
    <section className="xeno-data-card" style={{ marginTop: 18, marginBottom: 18, padding: 18, borderRadius: 4 }} aria-label="Personal ACP Agents">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid var(--xeno-theme-border)' }}>
        <div>
          <span className="xeno-page-eyebrow">Personal AI Subscriptions · 0 XENO Credits</span>
          <h2 style={{ margin: '4px 0 4px', fontSize: 16, fontWeight: 600 }}>Connected Computers (ACP)</h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--xeno-theme-text-muted)' }}>
            Connect your own local AI plans (Google Antigravity, Claude Code, Codex, Gemini CLI, Kimi, OpenCode) strictly 1:1 to your account with zero credential custody.
          </p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 3, border: '1px solid var(--xeno-theme-border)', background: 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))', fontSize: 11, fontFamily: 'monospace', color: 'var(--xeno-theme-text)' }}>
          <ShieldCheck size={13} /> 1:1 PERSONAL · ZERO CUSTODY
        </span>
      </div>

      {acpError ? <p role="alert" style={{ margin: '0 0 10px', fontSize: 12.5, color: '#dc2626' }}>{acpError}</p> : null}

      {acpBridges.length === 0 ? (
        <div style={{ padding: '14px 16px', borderRadius: 3, border: '1px solid var(--xeno-theme-border)', background: 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 500 }}>
            <Cpu size={15} /> No computer connected yet
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--xeno-theme-text-muted)', lineHeight: 1.5 }}>
            Run this once in your terminal to detect your local AI tools and approve pairing in your browser. Connected computers appear automatically under <strong>My Agents (ACP)</strong> in XENO Chat.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, maxWidth: 460, height: 38, padding: '0 4px 0 12px', borderRadius: 3, border: '1px solid var(--xeno-theme-border)', background: 'var(--xeno-theme-canvas, var(--xeno-theme-surface))' }}>
            <code style={{ fontSize: 12.5, fontFamily: 'monospace', userSelect: 'all', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--xeno-theme-text)' }}>
              npx -y @xenosystem/acp connect
            </code>
            <button
              type="button"
              onClick={() => void copyAcpCommand()}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 10px', borderRadius: 3, border: '1px solid var(--xeno-theme-text)', background: 'var(--xeno-theme-text)', color: 'var(--xeno-theme-surface)', fontSize: 12, fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
            >
              {acpCopied ? <Check size={13} /> : <Copy size={13} />} {acpCopied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {acpDisclosures.personal_subscription_1to1 ? (
            <p style={{ margin: 0, fontSize: 11.5, color: 'var(--xeno-theme-text-muted)' }}>
              {acpDisclosures.personal_subscription_1to1.body}
            </p>
          ) : null}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {acpBridges.map((bridge) => (
            <div key={bridge.id} style={{ padding: '12px 14px', borderRadius: 3, border: '1px solid var(--xeno-theme-border)', background: 'var(--xeno-theme-surface)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <Cpu size={16} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 13.5 }}>{bridge.label}</strong>
                      <span style={{ padding: '1px 6px', borderRadius: 2, fontSize: 10.5, fontFamily: 'monospace', border: '1px solid var(--xeno-theme-border)', background: bridge.connected ? 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))' : 'transparent', color: 'var(--xeno-theme-text)', opacity: bridge.connected ? 1 : 0.6 }}>
                        {bridge.connected ? 'ONLINE' : 'OFFLINE'}
                      </span>
                      {bridge.os ? <span style={{ fontSize: 11, color: 'var(--xeno-theme-text-muted)', fontFamily: 'monospace' }}>{bridge.os}</span> : null}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--xeno-theme-text-muted)', marginTop: 2 }}>
                      {bridge.providers.length
                        ? bridge.providers.map((p) => `${p.displayName} (${p.complianceMode === 'native_acp' ? 'ACP' : 'CLI'})`).join(' · ')
                        : 'Waiting for provider inventory from host'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    disabled={acpBusyId === bridge.id}
                    onClick={() => void handleToggleAcp(bridge)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 10px', borderRadius: 3, border: '1px solid var(--xeno-theme-border)', background: 'var(--xeno-theme-surface)', color: 'var(--xeno-theme-text)', fontSize: 12, cursor: 'pointer' }}
                  >
                    <Power size={13} /> {bridge.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    disabled={acpBusyId === bridge.id}
                    onClick={() => void handleRevokeAcp(bridge)}
                    aria-label={`Disconnect ${bridge.label}`}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 10px', borderRadius: 3, border: '1px solid rgba(220,38,38,0.35)', background: 'transparent', color: '#dc2626', fontSize: 12, cursor: 'pointer' }}
                  >
                    <Trash2 size={13} /> Revoke
                  </button>
                </div>
              </div>
              {bridge.providers.some((p) => p.disclosureDetails?.length) ? (
                <div style={{ fontSize: 11.5, color: 'var(--xeno-theme-text-muted)', borderTop: '1px solid var(--xeno-theme-border)', paddingTop: 6 }}>
                  {Array.from(
                    new Map(
                      bridge.providers
                        .flatMap((p) => p.disclosureDetails || [])
                        .map((d) => [d.code, d]),
                    ).values(),
                  ).map((d) => (
                    <div key={d.code}><strong>{d.title}:</strong> {d.body}</div>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>

    {/* BYO Storage & BYO Compute Providers (Zero Vendor Lock-In) */}
    <ExternalProvidersPanel />

    {items.length ? <div className="xeno-project-toolbar"><label><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search integrations" /></label></div> : null}
    {state === 'loading' ? <ResourceState kind="loading" title="Loading confirmed integrations" detail="Reading qualified connector records from the account service." />
      : state === 'error' ? <ResourceState kind="error" layout="page" previewLabel="Workspace / Integrations" title="We couldn't load integrations" detail={error} actionLabel="Try again" onRetry={() => void load()} />
      : items.length === 0 ? <ResourceState kind="empty" layout="page" previewLabel="Workspace / Integrations" title="No qualified integrations" detail="The server has not qualified or connected any provider for this account. Static provider cards are intentionally not shown as real connections." />
      : <div className="xeno-integration-grid">{items.filter((item) => !query.trim() || `${item.name || ''} ${item.key || ''} ${item.type || ''} ${item.description || ''}`.toLowerCase().includes(query.trim().toLowerCase())).map((item) => {
        const key = item.connector_key || item.key || item.id || item.name || 'connector';
        return <button type="button" key={key} className="xeno-integration-card" onClick={() => setSelected(item)}><span className="xeno-integration-logo"><Plug size={22} /></span><span><strong>{item.name || key}</strong><small>{item.type || 'Connector'}</small><p>{item.description || 'Server-qualified workspace connector.'}</p></span><span className="xeno-availability">{item.status || 'not connected'}</span><ChevronRight size={16} /></button>;
      })}</div>}
    {selected ? <div className="xeno-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><aside className={`xeno-detail-drawer xeno-integration-drawer${drawerLayout === 'full' ? ' is-fullpage' : ''}`} role="dialog" aria-modal="true" aria-label={`${selected.name || 'Connector'} details`}><header><span className="xeno-integration-logo"><Plug size={22} /></span><span><small>{selected.type || 'Connector'}</small><h2>{selected.name || selected.connector_key || selected.key}</h2></span><span className="xeno-availability">{selected.status || 'not connected'}</span><DrawerLayoutControl value={drawerLayout} onChange={changeDrawerLayout} /><button type="button" onClick={() => setSelected(null)} aria-label="Close"><X size={18} /></button></header><nav className="xeno-drawer-tabs" aria-label="Integration detail sections"><button type="button" className="is-active">Overview</button><button type="button" disabled>Activity</button><span>Authenticated record</span></nav><section><div className="xeno-truth-banner"><ShieldCheck size={17} /><span><strong>Server-confirmed record</strong><small>This state came from the authenticated connector service.</small></span></div><div className="xeno-drawer-hero"><span className="xeno-integration-logo"><Plug size={24} /></span><div><span className="xeno-page-eyebrow">Integration overview</span><h3>{selected.name || selected.connector_key || selected.key}</h3><p>{selected.description || 'No additional provider description was returned.'}</p></div></div><dl className="xeno-drawer-facts"><div><dt>Status</dt><dd>{selected.status || 'not connected'}</dd></div><div><dt>Type</dt><dd>{selected.type || 'Connector'}</dd></div><div><dt>Record key</dt><dd>{selected.connector_key || selected.key || selected.id || 'Not returned'}</dd></div>{selected.updated_at ? <div><dt><Clock3 size={13} />Last updated</dt><dd>{new Date(selected.updated_at).toLocaleString()}</dd></div> : null}</dl></section></aside></div> : null}
  </main>;
};

export default IntegrationsPage;
