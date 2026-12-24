import React, { useCallback, useEffect, useState } from 'react';
import { Check, Cpu, HardDrive, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  activateExternalProvider,
  createExternalProvider,
  deleteExternalProvider,
  fetchExternalProviders,
  fetchProviderCatalog,
  useBuiltinXenoProvider,
  verifyExternalProvider,
  type ActiveProviderSummary,
  type ExternalProviderCategory,
  type ExternalProviderDef,
  type ExternalProviderRecord,
  type ProviderCatalogResponse,
} from '../../services/externalProvidersService';

interface ExternalProvidersPanelProps {
  workspaceId?: string | null;
}

const pipStyle = (active: boolean, invalid = false): React.CSSProperties => ({
  display: 'inline-block',
  width: 7,
  height: 7,
  borderRadius: 1,
  flexShrink: 0,
  background: invalid
    ? '#dc2626'
    : active
      ? 'var(--xeno-theme-text, currentColor)'
      : 'var(--xeno-theme-text-muted, currentColor)',
  opacity: invalid ? 1 : active ? 1 : 0.45,
});

const buttonGhostStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 30,
  padding: '0 10px',
  borderRadius: 3,
  border: '1px solid var(--xeno-theme-border)',
  background: 'var(--xeno-theme-surface)',
  color: 'var(--xeno-theme-text)',
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer',
};

const buttonPrimaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 30,
  padding: '0 11px',
  borderRadius: 3,
  border: '1px solid var(--xeno-theme-text)',
  background: 'var(--xeno-theme-text)',
  color: 'var(--xeno-theme-surface)',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: 34,
  padding: '0 10px',
  borderRadius: 3,
  border: '1px solid var(--xeno-theme-border)',
  background: 'var(--xeno-theme-canvas, var(--xeno-theme-surface))',
  color: 'var(--xeno-theme-text)',
  fontSize: 12.5,
  boxSizing: 'border-box',
};

const textareaStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 84,
  padding: '8px 10px',
  borderRadius: 3,
  border: '1px solid var(--xeno-theme-border)',
  background: 'var(--xeno-theme-canvas, var(--xeno-theme-surface))',
  color: 'var(--xeno-theme-text)',
  fontSize: 12,
  fontFamily: 'monospace',
  boxSizing: 'border-box',
  resize: 'vertical',
};

const ExternalProvidersPanel: React.FC<ExternalProvidersPanelProps> = ({ workspaceId = null }) => {
  const [catalog, setCatalog] = useState<ProviderCatalogResponse | null>(null);
  const [providers, setProviders] = useState<ExternalProviderRecord[]>([]);
  const [active, setActive] = useState<{ storage: ActiveProviderSummary; compute: ActiveProviderSummary } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Add-provider form state
  const [addingCategory, setAddingCategory] = useState<ExternalProviderCategory | null>(null);
  const [selectedDefKey, setSelectedDefKey] = useState<string>('');
  const [label, setLabel] = useState('');
  const [configValues, setConfigValues] = useState<Record<string, string>>({});
  const [secretValues, setSecretValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cat, list] = await Promise.all([
        fetchProviderCatalog(),
        fetchExternalProviders(workspaceId),
      ]);
      setCatalog(cat);
      setProviders(list.providers || []);
      setActive(list.active);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load workspace storage and compute providers.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openAdd = (cat: ExternalProviderCategory, presetKey?: string) => {
    const defs = catalog?.[cat] || [];
    const first = defs.find((d) => d.key === presetKey) || defs[0];
    setAddingCategory(cat);
    setSelectedDefKey(first?.key || '');
    setLabel('');
    setConfigValues({});
    setSecretValues({});
    setFormError('');
  };

  const closeAdd = () => {
    setAddingCategory(null);
    setSelectedDefKey('');
    setFormError('');
  };

  const activeDef: ExternalProviderDef | null = addingCategory && catalog
    ? (catalog[addingCategory].find((d) => d.key === selectedDefKey) || null)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingCategory || !activeDef) return;
    setSaving(true);
    setFormError('');
    try {
      const endpointUrl = configValues.endpointUrl?.trim() || null;
      const cfg: Record<string, string | number> = {};
      for (const f of activeDef.configFields) {
        if (f.name === 'endpointUrl') continue;
        const v = (configValues[f.name] || '').trim();
        if (v) cfg[f.name] = f.type === 'number' ? Number(v) : v;
      }
      const sec: Record<string, string> = {};
      for (const f of activeDef.secretFields) {
        const v = (secretValues[f.name] || '').trim();
        if (v) sec[f.name] = v;
      }
      await createExternalProvider({
        workspaceId,
        category: addingCategory,
        providerKey: activeDef.key,
        label: label.trim() || activeDef.name,
        endpointUrl,
        config: cfg,
        secret: activeDef.requiresSecret ? sec : null,
        activate: true,
      });
      closeAdd();
      await loadAll();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Verification failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUseXeno = async (cat: ExternalProviderCategory) => {
    setBusyKey(`xeno:${cat}`);
    setError('');
    try {
      await useBuiltinXenoProvider(cat, workspaceId);
      await loadAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not switch to built-in XENO provider.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerify = async (id: string) => {
    setBusyKey(`verify:${id}`);
    setError('');
    try {
      await verifyExternalProvider(id, workspaceId);
      await loadAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification request failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleActivate = async (id: string) => {
    setBusyKey(`act:${id}`);
    setError('');
    try {
      await activateExternalProvider(id, workspaceId);
      await loadAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not activate provider.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyKey(`del:${id}`);
    setError('');
    try {
      await deleteExternalProvider(id, workspaceId);
      await loadAll();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove provider.');
    } finally {
      setBusyKey(null);
    }
  };

  const renderSection = (category: ExternalProviderCategory) => {
    const isStorage = category === 'storage';
    const Icon = isStorage ? HardDrive : Cpu;
    const builtin = catalog?.builtins?.[category];
    const defs = catalog?.[category] || [];
    const list = providers.filter((p) => p.category === category);
    const activeSummary = active?.[category];
    const usingXeno = !activeSummary || activeSummary.mode === 'xeno';

    return (
      <section
        key={category}
        className="xeno-data-card"
        style={{ marginTop: 18, marginBottom: 18, padding: 18, borderRadius: 4 }}
        aria-label={isStorage ? 'Storage Providers' : 'Compute Providers'}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 14,
            paddingBottom: 12,
            borderBottom: '1px solid var(--xeno-theme-border)',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 320px' }}>
            <span className="xeno-page-eyebrow">
              {isStorage ? 'Zero Vendor Lock-In · BYO Storage or XENO Cloud' : 'Zero Vendor Lock-In · BYO Compute or XENO Compute'}
            </span>
            <h2 style={{ margin: '4px 0 4px', fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon size={16} /> {isStorage ? 'Storage Providers' : 'Compute Providers'}
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--xeno-theme-text-muted)', lineHeight: 1.5 }}>
              {isStorage
                ? 'Store workspace files, artifacts, and snapshots in your own S3/R2, Drive, OneDrive, WebDAV, or GitHub repo — or keep XENO Cloud as your all-in-one default.'
                : 'Run agent workspaces on your own local PC, self-hosted ComputeBackend, RunPod, Hetzner, AWS EC2, Modal, or SSH server — or use XENO Compute for Cloud Machines, Spot GPUs, Snapshots, and XENO API in one place.'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 8px',
                borderRadius: 3,
                border: '1px solid var(--xeno-theme-border)',
                background: 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))',
                fontSize: 11,
                fontFamily: 'monospace',
                color: 'var(--xeno-theme-text)',
              }}
            >
              <span style={pipStyle(true, activeSummary?.status === 'invalid')} />
              ACTIVE: {activeSummary ? activeSummary.label : (builtin?.name || 'XENO Default')}
            </span>
            <button
              type="button"
              onClick={() => openAdd(category)}
              style={buttonPrimaryStyle}
            >
              <Plus size={13} /> Connect {isStorage ? 'storage' : 'compute'}
            </button>
          </div>
        </div>

        {/* Built-in XENO all-in-one option */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 3,
            border: usingXeno ? '1px solid var(--xeno-theme-text)' : '1px solid var(--xeno-theme-border)',
            background: 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 300px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={pipStyle(usingXeno)} />
              <strong style={{ fontSize: 13.5 }}>{builtin?.name || (isStorage ? 'XENO Cloud Storage' : 'XENO Compute (All-in-One)')}</strong>
              <span
                style={{
                  padding: '1px 6px',
                  borderRadius: 2,
                  fontSize: 10.5,
                  fontFamily: 'monospace',
                  border: '1px solid var(--xeno-theme-border)',
                  color: 'var(--xeno-theme-text-muted)',
                }}
              >
                {usingXeno ? 'ACTIVE DEFAULT' : 'ALL-IN-ONE'}
              </span>
            </div>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--xeno-theme-text-muted)', lineHeight: 1.45 }}>
              {builtin?.tagline}
            </p>
          </div>
          {!usingXeno ? (
            <button
              type="button"
              disabled={busyKey === `xeno:${category}`}
              onClick={() => void handleUseXeno(category)}
              style={buttonGhostStyle}
            >
              <Check size={13} /> Switch to {isStorage ? 'XENO Cloud' : 'XENO Compute'}
            </button>
          ) : (
            <span style={{ fontSize: 11.5, color: 'var(--xeno-theme-text-muted)', fontFamily: 'monospace' }}>
              {builtin?.creditsLabel}
            </span>
          )}
        </div>

        {/* Saved BYO providers */}
        {list.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            {list.map((item) => {
              const isInvalid = item.status === 'invalid';
              return (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 3,
                    border: item.isActive ? '1px solid var(--xeno-theme-text)' : '1px solid var(--xeno-theme-border)',
                    background: 'var(--xeno-theme-surface)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <span style={pipStyle(item.isActive, isInvalid)} />
                      <strong style={{ fontSize: 13.5 }}>{item.label}</strong>
                      <span
                        style={{
                          padding: '1px 6px',
                          borderRadius: 2,
                          fontSize: 10.5,
                          fontFamily: 'monospace',
                          border: '1px solid var(--xeno-theme-border)',
                          color: isInvalid ? '#dc2626' : item.isActive ? 'var(--xeno-theme-text)' : 'var(--xeno-theme-text-muted)',
                        }}
                      >
                        {item.isActive ? 'ACTIVE' : isInvalid ? 'INVALID' : 'READY'}
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--xeno-theme-text-muted)' }}>
                        {item.providerName}
                      </span>
                      {item.secretLast4 ? (
                        <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--xeno-theme-text-muted)' }}>
                          ••••{item.secretLast4}
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--xeno-theme-text-muted)', marginTop: 3 }}>
                      {item.endpointUrl ? `${item.endpointUrl} · ` : ''}
                      {Object.entries(item.config || {}).map(([k, v]) => `${k}=${v}`).join(' · ') || 'Encrypted vault record · €0 XENO credits'}
                    </div>
                    {item.lastError ? (
                      <div style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>
                        Fail-closed: {item.lastError}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {!item.isActive && item.status === 'active' ? (
                      <button
                        type="button"
                        disabled={busyKey === `act:${item.id}`}
                        onClick={() => void handleActivate(item.id)}
                        style={buttonGhostStyle}
                      >
                        <Check size={12} /> Set active
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyKey === `verify:${item.id}`}
                      onClick={() => void handleVerify(item.id)}
                      style={buttonGhostStyle}
                    >
                      <RefreshCw size={12} /> Verify
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `del:${item.id}`}
                      onClick={() => void handleDelete(item.id)}
                      aria-label={`Remove ${item.label}`}
                      style={{ ...buttonGhostStyle, color: '#dc2626' }}
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Quick-connect provider pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingTop: 4 }}>
          <span style={{ fontSize: 11.5, color: 'var(--xeno-theme-text-muted)', marginRight: 4 }}>
            Supported BYO {isStorage ? 'storage' : 'compute'}:
          </span>
          {defs.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => openAdd(category, d.key)}
              style={{
                padding: '3px 8px',
                borderRadius: 3,
                border: '1px solid var(--xeno-theme-border)',
                background: 'var(--xeno-theme-surface)',
                color: 'var(--xeno-theme-text)',
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              + {d.name}
            </button>
          ))}
        </div>

        {/* Inline Add Form for this category */}
        {addingCategory === category && activeDef ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            style={{
              marginTop: 14,
              padding: 16,
              borderRadius: 4,
              border: '1px solid var(--xeno-theme-border)',
              background: 'var(--xeno-theme-surface-subtle, var(--xeno-theme-surface))',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <strong style={{ fontSize: 13.5 }}>Connect BYO {isStorage ? 'Storage' : 'Compute'}</strong>
                <div style={{ fontSize: 12, color: 'var(--xeno-theme-text-muted)', marginTop: 2 }}>
                  Verified live over SSRF-guarded HTTPS before activation. Secrets are AES-256-GCM encrypted and never returned.
                </div>
              </div>
              <button type="button" onClick={closeAdd} aria-label="Close form" style={buttonGhostStyle}>
                <X size={13} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Provider</span>
                <select
                  value={selectedDefKey}
                  onChange={(e) => {
                    setSelectedDefKey(e.target.value);
                    setConfigValues({});
                    setSecretValues({});
                    setFormError('');
                  }}
                  style={inputStyle}
                >
                  {defs.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: 11, color: 'var(--xeno-theme-text-muted)' }}>
                  {activeDef.providersLabel}
                </span>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Display label</span>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`My ${activeDef.name}`}
                  style={inputStyle}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {activeDef.configFields.map((f) => (
                <label key={f.name} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                  <span style={{ fontWeight: 500 }}>
                    {f.label} {f.required ? '*' : ''}
                  </span>
                  <input
                    type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
                    required={f.required}
                    value={configValues[f.name] || ''}
                    onChange={(e) => setConfigValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                    placeholder={f.placeholder || ''}
                    style={inputStyle}
                  />
                </label>
              ))}
            </div>

            {activeDef.secretFields.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                {activeDef.secretFields.map((f) => (
                  <label key={f.name} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                    <span style={{ fontWeight: 500 }}>
                      {f.label} {f.required ? '*' : ''}
                    </span>
                    {f.name === 'privateKey' ? (
                      <textarea
                        required={f.required}
                        value={secretValues[f.name] || ''}
                        onChange={(e) => setSecretValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        placeholder="Paste your SSH private key in PEM format"
                        style={textareaStyle}
                      />
                    ) : (
                      <input
                        type="password"
                        autoComplete="off"
                        required={f.required}
                        value={secretValues[f.name] || ''}
                        onChange={(e) => setSecretValues((prev) => ({ ...prev, [f.name]: e.target.value }))}
                        placeholder="Encrypted at rest · never shown again"
                        style={inputStyle}
                      />
                    )}
                  </label>
                ))}
              </div>
            ) : null}

            {formError ? (
              <div role="alert" style={{ fontSize: 12, color: '#dc2626' }}>
                {formError}
              </div>
            ) : null}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--xeno-theme-text-muted)' }}>
                <ShieldCheck size={13} /> Fail-closed routing · AES-256-GCM vault · €0 XENO credits
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={closeAdd} style={buttonGhostStyle}>
                  Cancel
                </button>
                <button type="submit" disabled={saving} style={buttonPrimaryStyle}>
                  {saving ? 'Verifying…' : 'Verify & activate'}
                </button>
              </div>
            </div>
          </form>
        ) : null}
      </section>
    );
  };

  if (loading && !catalog) {
    return (
      <section className="xeno-data-card" style={{ marginTop: 18, marginBottom: 18, padding: 18, borderRadius: 4 }}>
        <span style={{ fontSize: 12.5, color: 'var(--xeno-theme-text-muted)' }}>Loading BYO storage &amp; compute providers…</span>
      </section>
    );
  }

  return (
    <>
      {error ? (
        <div role="alert" style={{ margin: '12px 0', padding: '10px 12px', borderRadius: 3, border: '1px solid rgba(220,38,38,0.4)', fontSize: 12.5, color: '#dc2626' }}>
          {error}
        </div>
      ) : null}
      {renderSection('storage')}
      {renderSection('compute')}
    </>
  );
};

export default ExternalProvidersPanel;
