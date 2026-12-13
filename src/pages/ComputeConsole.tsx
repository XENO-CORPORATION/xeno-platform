import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  Code2,
  Coins,
  Copy,
  Cpu,
  ExternalLink,
  FileText,
  GitCommitHorizontal,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Store,
  Terminal,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import {
  ComputeApiError,
  buildComputeSnapshot,
  cancelComputeSnapshot,
  createComputeMachine,
  createMachinePortTicket,
  deleteComputeBlueprint,
  deleteComputeMachine,
  deleteComputeSecret,
  escalateComputeMachine,
  getComputeGitAuthor,
  getComputeSizes,
  getComputeSnapshot,
  getComputeSnapshotLog,
  getComputeUsageSplit,
  getMachineBootLog,
  getMyPoolListings,
  getPoolEarnings,
  launchComputeWave,
  listComputeBlueprints,
  listComputeCaps,
  listComputeMachines,
  listComputeNodes,
  listComputeSecrets,
  listComputeSnapshots,
  listPoolListings,
  rentPoolListing,
  revokeComputeNode,
  saveComputeBlueprint,
  setComputeCap,
  setComputeGitAuthor,
  setMachineIdleStop,
  startComputeMachine,
  stopComputeMachine,
  updateNodePoolListing,
  upsertComputeSecret,
  type ComputeBlueprint,
  type ComputeBlueprintTemplate,
  type ComputeBootLog,
  type ComputeCap,
  type ComputeGitAuthor,
  type ComputeMachine,
  type ComputeNode,
  type ComputeSize,
  type ComputeSnapshot,
  type ComputeSnapshotLog,
  type ComputeUsageSplit,
  type ComputeWaveResponse,
  type ComputeWorkspaceSecret,
  type HostPoolListing,
  type HostPoolSummary,
  type PoolEarningRow,
  type PoolEarningsSummary,
  type PoolMode,
  type PublicPoolListing,
} from '../services/computeService';
import { mountComputeDisplayViewer } from '../lib/computeDisplay';

type ConsoleTab = 'machines' | 'blueprints' | 'nodes' | 'marketplace' | 'earnings' | 'secrets';
type WizardOs = 'windows' | 'linux' | 'vps' | 'proxmox';

const VALID_TABS: ConsoleTab[] = ['machines', 'blueprints', 'nodes', 'marketplace', 'earnings', 'secrets'];

const IDLE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '15m', value: '15' },
  { label: '30m', value: '30' },
  { label: '60m', value: '60' },
  { label: '120m', value: '120' },
  { label: 'Never', value: 'never' },
];

function fmtCredits(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} cr`;
}

function fmtCompactCredits(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M cr`;
  if (abs >= 10_000) return `${(v / 1_000).toFixed(1)}k cr`;
  if (abs >= 1_000) return `${Math.round(v).toLocaleString('en-US')} cr`;
  return `${v.toFixed(2)} cr`;
}

function fmtBytes(b: number | null | undefined): string {
  if (b == null || !Number.isFinite(b)) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function fmtRelative(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function StateBadge({ state }: { state: string }) {
  const styles: Record<string, string> = {
    running: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    ready: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    online: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    listed: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    stopped: 'border-white/15 bg-white/[0.04] text-[#b6afa5]',
    cancelled: 'border-white/15 bg-white/[0.04] text-[#b6afa5]',
    enrolled: 'border-white/15 bg-white/[0.04] text-[#b6afa5]',
    private: 'border-white/15 bg-white/[0.04] text-[#b6afa5]',
    creating: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    building: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    launching: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    verifying: 'border-sky-400/35 bg-sky-400/10 text-sky-200',
    capturing: 'border-sky-400/35 bg-sky-400/10 text-sky-200',
    reconnecting: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    draining: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    paused: 'border-white/20 bg-white/[0.06] text-[#d7d1c9]',
    offline: 'border-white/15 bg-white/[0.03] text-[#827b71]',
    failed: 'border-red-500/35 bg-red-500/10 text-red-300',
    revoked: 'border-red-500/35 bg-red-500/10 text-red-300',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.04em] ${styles[state] || styles.stopped}`}>
      <span className="h-1.5 w-1.5 rounded-[1px] bg-current" />
      {state}
    </span>
  );
}

export default function ComputeConsole() {
  const { user } = useAuth();
  const { workspaces, activeWorkspace, switchWorkspace } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab') as ConsoleTab | null;
  const activeTab: ConsoleTab = tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'machines';

  const setTab = (next: ConsoleTab) => {
    const p = new URLSearchParams(searchParams);
    p.set('tab', next);
    setSearchParams(p, { replace: true });
  };

  const wsId = activeWorkspace?.id || null;

  // Core state
  const [sizes, setSizes] = useState<ComputeSize[]>([]);
  const [machines, setMachines] = useState<ComputeMachine[]>([]);
  const [nodes, setNodes] = useState<ComputeNode[]>([]);
  const [usageSplit, setUsageSplit] = useState<ComputeUsageSplit | null>(null);
  const [caps, setCaps] = useState<ComputeCap[]>([]);
  const [poolListings, setPoolListings] = useState<PublicPoolListing[]>([]);
  const [myListings, setMyListings] = useState<HostPoolListing[]>([]);
  const [hostSummary, setHostSummary] = useState<HostPoolSummary | null>(null);
  const [earnings, setEarnings] = useState<PoolEarningRow[]>([]);
  const [earningsSummary, setEarningsSummary] = useState<PoolEarningsSummary | null>(null);
  const [blueprints, setBlueprints] = useState<ComputeBlueprint[]>([]);
  const [blueprintTemplates, setBlueprintTemplates] = useState<ComputeBlueprintTemplate[]>([]);
  const [snapshots, setSnapshots] = useState<ComputeSnapshot[]>([]);
  const [secrets, setSecrets] = useState<ComputeWorkspaceSecret[]>([]);
  const [gitAuthor, setGitAuthor] = useState<ComputeGitAuthor | null>(null);

  // Blueprints & Snapshots Editor / Live Log state
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string | null>(null);
  const [bpYaml, setBpYaml] = useState('');
  const [bpNameOverride, setBpNameOverride] = useState('');
  const [snapLogTarget, setSnapLogTarget] = useState<ComputeSnapshot | null>(null);
  const [snapLogData, setSnapLogData] = useState<ComputeSnapshotLog | null>(null);
  const [snapLogLoading, setSnapLogLoading] = useState(false);
  const [snapLogError, setSnapLogError] = useState<string | null>(null);
  const [snapLogAutoPoll, setSnapLogAutoPoll] = useState(true);

  // Encrypted Workspace Secrets (write-only) & Account Git Author forms
  const [secretName, setSecretName] = useState('');
  const [secretValue, setSecretValue] = useState('');
  const [secretDesc, setSecretDesc] = useState('');
  const [gitNameInput, setGitNameInput] = useState('');
  const [gitEmailInput, setGitEmailInput] = useState('');
  const secretValueInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  // Filters
  const [machineQuery, setMachineQuery] = useState('');
  const [gpuFilter, setGpuFilter] = useState('');
  const [minVramFilter, setMinVramFilter] = useState<number | ''>('');
  const [maxRateFilter, setMaxRateFilter] = useState<number | ''>('');
  const [regionFilter, setRegionFilter] = useState('');

  // Modals & Drawers
  const [showNewMachine, setShowNewMachine] = useState(false);
  const [showWaveModal, setShowWaveModal] = useState(false);
  const [showCapsModal, setShowCapsModal] = useState(false);
  const [showAddNodeWizard, setShowAddNodeWizard] = useState(false);
  const [escalateTarget, setEscalateTarget] = useState<ComputeMachine | null>(null);
  const [rentTarget, setRentTarget] = useState<PublicPoolListing | null>(null);
  const [poolEditNode, setPoolEditNode] = useState<HostPoolListing | null>(null);
  const [bootLogTarget, setBootLogTarget] = useState<ComputeMachine | null>(null);
  const [bootLogData, setBootLogData] = useState<ComputeBootLog | null>(null);
  const [bootLogLoading, setBootLogLoading] = useState(false);
  const [bootLogError, setBootLogError] = useState<string | null>(null);
  const [bootLogAutoPoll, setBootLogAutoPoll] = useState(true);
  const [liveScreenTarget, setLiveScreenTarget] = useState<ComputeMachine | null>(null);
  const liveScreenHostRef = useRef<HTMLDivElement | null>(null);

  // New Machine Form
  const [newName, setNewName] = useState('');
  const [newTier, setNewTier] = useState<'cloud' | 'byo'>('cloud');
  const [newSize, setNewSize] = useState('win-cpu');
  const [newNodeId, setNewNodeId] = useState('');
  const [newOs, setNewOs] = useState<'linux' | 'windows'>('windows');
  const [newIdle, setNewIdle] = useState('30');
  const [newVolume, setNewVolume] = useState('');
  const [newVolumePackUrl, setNewVolumePackUrl] = useState('');
  const [newSnapshotId, setNewSnapshotId] = useState('');

  // Launch Wave Form (1..12 isolated Cloud AWS VMs)
  const [waveSize, setWaveSize] = useState('win-cpu');
  const [waveOs, setWaveOs] = useState<'linux' | 'windows'>('windows');
  const [waveCount, setWaveCount] = useState(4);
  const [waveVolumesText, setWaveVolumesText] = useState('');
  const [wavePackUrl, setWavePackUrl] = useState('');
  const [waveSnapshotId, setWaveSnapshotId] = useState('');
  const [waveIdle, setWaveIdle] = useState('15');
  const [waveLastResult, setWaveLastResult] = useState<ComputeWaveResponse | null>(null);

  // Escalate Form
  const [escSize, setEscSize] = useState('gpu-l4');
  const [escNodeId, setEscNodeId] = useState('');

  // Caps Form
  const [capMaxMachines, setCapMaxMachines] = useState('');
  const [capMaxSize, setCapMaxSize] = useState('');
  const [capMonthlyCredits, setCapMonthlyCredits] = useState('');

  // Add GPU Node Wizard
  const [wizardOs, setWizardOs] = useState<WizardOs>('windows');
  const [wizardLabel, setWizardLabel] = useState('Workstation RTX GPU');
  const [wizardWsId, setWizardWsId] = useState('');
  const [wizardInitialNodeIds, setWizardInitialNodeIds] = useState<string[]>([]);
  const [wizardDetectedNode, setWizardDetectedNode] = useState<ComputeNode | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  // Rent Modal Form
  const [rentName, setRentName] = useState('');
  const [rentIdle, setRentIdle] = useState('30');

  // Host Pool Listing Editor
  const [editPoolMode, setEditPoolMode] = useState<PoolMode>('listed');
  const [editRate, setEditRate] = useState('80');
  const [editMaxHours, setEditMaxHours] = useState('12');
  const [editRegion, setEditRegion] = useState('eu-central');

  const notify = (kind: 'error' | 'ok', text: string) => {
    setBanner({ kind, text });
  };

  const loadAll = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const [
        sizesRes,
        machinesRes,
        nodesRes,
        splitRes,
        capsRes,
        poolRes,
        myRes,
        earnRes,
        bpRes,
        snapRes,
        secRes,
        gitRes,
      ] = await Promise.allSettled([
        getComputeSizes(),
        listComputeMachines(wsId),
        listComputeNodes(wsId),
        getComputeUsageSplit(),
        listComputeCaps(wsId),
        listPoolListings({ gpu: gpuFilter, minVramGb: minVramFilter, maxCreditsPerHour: maxRateFilter, region: regionFilter }),
        getMyPoolListings(wsId),
        getPoolEarnings(50),
        listComputeBlueprints(wsId),
        listComputeSnapshots(wsId),
        listComputeSecrets(wsId),
        getComputeGitAuthor(),
      ]);

      if (sizesRes.status === 'fulfilled') setSizes(sizesRes.value.sizes);
      if (machinesRes.status === 'fulfilled') setMachines(machinesRes.value.machines);
      if (nodesRes.status === 'fulfilled') setNodes(nodesRes.value.nodes);
      if (splitRes.status === 'fulfilled') setUsageSplit(splitRes.value.split);
      if (capsRes.status === 'fulfilled') {
        setCaps(capsRes.value.caps);
        const wsCap = capsRes.value.caps.find((c) => c.scope === 'workspace');
        setCapMaxMachines(wsCap?.maxMachines != null ? String(wsCap.maxMachines) : '');
        setCapMaxSize(wsCap?.maxSize || '');
        setCapMonthlyCredits(wsCap?.monthlyCredits != null ? String(wsCap.monthlyCredits) : '');
      }
      if (poolRes.status === 'fulfilled') setPoolListings(poolRes.value.listings);
      if (myRes.status === 'fulfilled') {
        setMyListings(myRes.value.listings);
        setHostSummary(myRes.value.summary);
      }
      if (earnRes.status === 'fulfilled') {
        setEarnings(earnRes.value.earnings);
        setEarningsSummary(earnRes.value.summary);
      }
      if (bpRes.status === 'fulfilled') {
        setBlueprints(bpRes.value.blueprints || []);
        setBlueprintTemplates(bpRes.value.templates || []);
        setBpYaml((prev) => {
          if (prev.trim()) return prev;
          const firstBp = (bpRes.value.blueprints || [])[0];
          if (firstBp) {
            setSelectedBlueprintId(firstBp.id);
            setBpNameOverride(firstBp.name);
            return firstBp.yaml;
          }
          const firstTpl = (bpRes.value.templates || [])[0];
          return firstTpl ? firstTpl.yaml : '';
        });
      }
      if (snapRes.status === 'fulfilled') setSnapshots(snapRes.value.snapshots || []);
      if (secRes.status === 'fulfilled') setSecrets(secRes.value.secrets || []);
      if (gitRes.status === 'fulfilled' && gitRes.value.gitAuthor) {
        setGitAuthor(gitRes.value.gitAuthor);
        setGitNameInput((prev) => (prev ? prev : gitRes.value.gitAuthor.name || ''));
        setGitEmailInput((prev) => (prev ? prev : gitRes.value.gitAuthor.email || ''));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [wsId, gpuFilter, minVramFilter, maxRateFilter, regionFilter]);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  // Mount live 60 fps remote desktop viewer while Live Screen modal is open
  useEffect(() => {
    if (!liveScreenTarget || !liveScreenHostRef.current) return;
    const hostEl = liveScreenHostRef.current;
    const machineId = liveScreenTarget.id;
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const handle = mountComputeDisplayViewer(hostEl, {
      getTicket: async () => {
        const res = await createMachinePortTicket(machineId, 'display', wsId || undefined);
        return {
          url: `${wsProto}//${window.location.host}${res.path}`,
          ticket: res.ticket,
        };
      },
      userId: user?.id ? String(user.id) : 'human',
      fps: 60,
      bitrateKbps: 10000,
      autoClaimOnInteract: true,
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if ((e.target as HTMLElement | null)?.closest?.('.xcd-stage.human-control')) return;
      e.preventDefault();
      setLiveScreenTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      handle.destroy();
    };
  }, [liveScreenTarget, wsId, user?.id]);

  // Live polling while Add GPU Node wizard is open
  useEffect(() => {
    if (!showAddNodeWizard) return;
    const targetWs = wizardWsId || wsId;
    const timer = window.setInterval(async () => {
      try {
        const res = await listComputeNodes(targetWs);
        setNodes(res.nodes);
        const freshOnline = res.nodes.find(
          (n) => n.state === 'online' && !wizardInitialNodeIds.includes(n.nodeId),
        );
        if (freshOnline) {
          setWizardDetectedNode(freshOnline);
          loadAll(true);
        }
      } catch {
        // keep polling silently
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [showAddNodeWizard, wizardWsId, wsId, wizardInitialNodeIds, loadAll]);

  const onlineNodes = useMemo(() => nodes.filter((n) => n.state === 'online'), [nodes]);
  const runningMachines = useMemo(() => machines.filter((m) => m.state === 'running'), [machines]);
  const myListingByNode = useMemo(
    () => new Map(myListings.map((l) => [l.nodeId, l])),
    [myListings],
  );

  const filteredMachines = useMemo(() => {
    const q = machineQuery.trim().toLowerCase();
    if (!q) return machines;
    return machines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.size.toLowerCase().includes(q) ||
        m.state.toLowerCase().includes(q),
    );
  }, [machines, machineQuery]);

  const cloudSizes = useMemo(() => sizes.filter((s) => s.billingMode === 'metered'), [sizes]);
  const awsPoolSizes = useMemo(() => sizes.filter((s) => s.driver === 'gpu-pool'), [sizes]);
  const sizeByKey = useMemo(() => new Map(sizes.map((s) => [s.size, s])), [sizes]);
  const readySnapshots = useMemo(() => snapshots.filter((s) => s.state === 'ready' && s.amiId), [snapshots]);

  const fetchSnapshotLog = useCallback(async (snap: ComputeSnapshot, quiet = false) => {
    if (!quiet) setSnapLogLoading(true);
    setSnapLogError(null);
    try {
      const [statusRes, logRes] = await Promise.all([
        getComputeSnapshot(snap.snapshotId, wsId),
        getComputeSnapshotLog(snap.snapshotId, wsId),
      ]);
      setSnapLogTarget(statusRes.snapshot);
      setSnapLogData(logRes.snapshotLog);
      setSnapshots((prev) => prev.map((x) => (x.snapshotId === statusRes.snapshot.snapshotId ? statusRes.snapshot : x)));
      if (snap.state === 'building' && statusRes.snapshot.state !== 'building') {
        void loadAll(true);
      }
    } catch (err) {
      setSnapLogError(err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setSnapLogLoading(false);
    }
  }, [wsId, loadAll]);

  useEffect(() => {
    if (!snapLogTarget) return;
    void fetchSnapshotLog(snapLogTarget, false);
    if (!snapLogAutoPoll || snapLogTarget.state !== 'building') return;
    const timer = window.setInterval(() => {
      void fetchSnapshotLog(snapLogTarget, true);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [snapLogTarget?.snapshotId, snapLogTarget?.state, snapLogAutoPoll, fetchSnapshotLog]);

  const fetchBootLog = useCallback(async (machine: ComputeMachine, quiet = false) => {
    if (!quiet) setBootLogLoading(true);
    setBootLogError(null);
    try {
      const res = await getMachineBootLog(machine.id, wsId);
      setBootLogData(res.bootLog);
    } catch (err) {
      setBootLogError(err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBootLogLoading(false);
    }
  }, [wsId]);

  useEffect(() => {
    if (!bootLogTarget) return;
    void fetchBootLog(bootLogTarget, false);
    if (!bootLogAutoPoll) return;
    const timer = window.setInterval(() => {
      void fetchBootLog(bootLogTarget, true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [bootLogTarget, bootLogAutoPoll, fetchBootLog]);

  const openWizard = () => {
    setWizardWsId(wsId || workspaces[0]?.id || '');
    setWizardInitialNodeIds(nodes.map((n) => n.nodeId));
    setWizardDetectedNode(null);
    setShowAddNodeWizard(true);
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCmd(key);
    window.setTimeout(() => setCopiedCmd((cur) => (cur === key ? null : cur)), 1600);
  };

  const handleMachineAction = async (id: string, fn: () => Promise<unknown>, okMsg: string) => {
    setBusyId(id);
    setBanner(null);
    try {
      await fn();
      notify('ok', okMsg);
      await loadAll(true);
    } catch (e) {
      notify('error', e instanceof ComputeApiError ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('create-machine');
    setBanner(null);
    try {
      const selectedDesc = sizeByKey.get(newSize);
      const isAwsPool = selectedDesc?.driver === 'gpu-pool';
      const payload =
        newTier === 'byo'
          ? {
              workspace: wsId || undefined,
              name: newName.trim() || 'BYO GPU Machine',
              size: 'byo',
              nodeId: newNodeId || onlineNodes[0]?.nodeId,
              os: newOs,
              idleStopMinutes: newIdle === 'never' ? null : Number(newIdle),
            }
          : {
              workspace: wsId || undefined,
              name: newName.trim() || `${newSize} machine`,
              size: newSize,
              os: newOs,
              ...(isAwsPool && newVolume.trim() ? { volume: newVolume.trim() } : {}),
              ...(isAwsPool && newVolumePackUrl.trim() ? { volumePackUrl: newVolumePackUrl.trim() } : {}),
              ...(isAwsPool && newSnapshotId ? { snapshotId: newSnapshotId } : {}),
              idleStopMinutes: newIdle === 'never' ? null : Number(newIdle),
            };
      const res = await createComputeMachine(payload);
      setShowNewMachine(false);
      setNewName('');
      setNewVolume('');
      setNewVolumePackUrl('');
      setNewSnapshotId('');
      notify('ok', `Created machine ${res.machine.name} (${res.machine.id}). Click Start when ready.`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleLaunchWave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('launch-wave');
    setBanner(null);
    setWaveLastResult(null);
    try {
      const count = Math.max(1, Math.min(12, Math.trunc(Number(waveCount) || 1)));
      const parsedVolumes = waveVolumesText
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const idleMin = Math.max(5, Math.min(1440, Math.trunc(Number(waveIdle) || 15)));
      const specs = Array.from({ length: count }, (_, idx) => {
        const vol = parsedVolumes[idx] || `Volume-${String(idx + 1).padStart(2, '0')}`;
        return {
          name: `${vol} · ${waveSize}`,
          size: waveSize,
          os: waveOs,
          volume: vol,
          ...(wavePackUrl.trim() ? { volumePackUrl: wavePackUrl.trim() } : {}),
          ...(waveSnapshotId ? { snapshotId: waveSnapshotId } : {}),
          idleShutdownMinutes: idleMin,
        };
      });
      const res = await launchComputeWave({
        workspace: wsId || undefined,
        ...(waveSnapshotId ? { snapshotId: waveSnapshotId } : {}),
        idleShutdownMinutes: idleMin,
        machines: specs,
      });
      setWaveLastResult(res.wave);
      if (res.wave.launchedCount > 0) {
        notify(
          res.wave.failedCount > 0 ? 'error' : 'ok',
          `Wave launched ${res.wave.launchedCount}/${res.wave.requested} Cloud AWS VM(s)` +
            (res.wave.failedCount > 0 ? ` (${res.wave.failedCount} failed — holds voided)` : '') +
            ` · est. ${fmtCredits(res.wave.estimatedWaveCreditsPerHour)}/hr.`,
        );
      } else {
        const firstErr = res.wave.results.find((r) => !r.ok)?.error || 'All machines in wave failed to launch';
        notify('error', `Wave launched 0/${res.wave.requested}: ${firstErr}`);
      }
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleEscalate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateTarget) return;
    setBusyId(escalateTarget.id);
    setBanner(null);
    try {
      const res = await escalateComputeMachine(escalateTarget.id, {
        workspace: wsId || undefined,
        targetSize: escSize,
        ...(escSize === 'byo' ? { targetNodeId: escNodeId || onlineNodes[0]?.nodeId } : {}),
      });
      setEscalateTarget(null);
      notify('ok', `Escalated to ${res.escalation.target.name} (${res.escalation.target.size}).`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCaps = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('save-caps');
    setBanner(null);
    try {
      await setComputeCap({
        workspace: wsId || undefined,
        scope: 'workspace',
        maxMachines: capMaxMachines.trim() ? Number(capMaxMachines) : null,
        maxSize: capMaxSize.trim() || null,
        monthlyCredits: capMonthlyCredits.trim() ? Number(capMonthlyCredits) : null,
      });
      setShowCapsModal(false);
      notify('ok', 'Workspace compute caps saved.');
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rentTarget) return;
    setBusyId(rentTarget.listingId);
    setBanner(null);
    try {
      const res = await rentPoolListing(rentTarget.listingId, {
        workspace: wsId || undefined,
        name: rentName.trim() || `Pool GPU · ${rentTarget.label}`,
        idleStopMinutes: rentIdle === 'never' ? null : Number(rentIdle),
      });
      setRentTarget(null);
      setRentName('');
      setTab('machines');
      notify('ok', `Rented & launched ${res.machine.name} at ${fmtCredits(res.rateCreditsPerHour)}/hr.`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const openPoolEditor = (listing: HostPoolListing, defaultMode?: PoolMode) => {
    setPoolEditNode(listing);
    setEditPoolMode(defaultMode || (listing.poolMode === 'private' ? 'listed' : listing.poolMode));
    setEditRate(listing.rateCreditsPerHour != null ? String(listing.rateCreditsPerHour) : '80');
    setEditMaxHours(String(listing.maxSessionHours || 12));
    setEditRegion(listing.region || 'eu-central');
  };

  const handleSavePoolListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poolEditNode) return;
    setBusyId(poolEditNode.nodeId);
    setBanner(null);
    try {
      await updateNodePoolListing(poolEditNode.nodeId, {
        workspace: poolEditNode.workspaceId,
        poolMode: editPoolMode,
        creditsPerHour: Number(editRate),
        maxSessionHours: Number(editMaxHours),
        region: editRegion.trim() || null,
      });
      setPoolEditNode(null);
      notify('ok', `Updated ${poolEditNode.label} pool state to "${editPoolMode}".`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickPoolMode = async (listing: HostPoolListing, nextMode: PoolMode) => {
    setBusyId(listing.nodeId);
    setBanner(null);
    try {
      await updateNodePoolListing(listing.nodeId, {
        workspace: listing.workspaceId,
        poolMode: nextMode,
        ...(listing.rateCreditsPerHour != null ? { creditsPerHour: listing.rateCreditsPerHour } : {}),
      });
      notify('ok', `${listing.label} is now "${nextMode}".`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  // Layer 2 Handlers: Blueprints, Snapshots, Encrypted Secrets (Write-Only) & Git Author
  const handleLoadTemplate = (tpl: ComputeBlueprintTemplate) => {
    setSelectedBlueprintId(null);
    setBpNameOverride(tpl.name);
    setBpYaml(tpl.yaml);
    setBanner(null);
  };

  const handleSelectBlueprint = (bpItem: ComputeBlueprint) => {
    setSelectedBlueprintId(bpItem.id);
    setBpNameOverride(bpItem.name);
    setBpYaml(bpItem.yaml);
    setBanner(null);
  };

  const handleSaveBlueprint = async (andBuild = false) => {
    if (!bpYaml.trim()) {
      notify('error', 'Blueprint YAML cannot be empty.');
      return;
    }
    setBusyId(andBuild ? 'build-snapshot' : 'save-blueprint');
    setBanner(null);
    try {
      const saved = await saveComputeBlueprint({
        workspace: wsId || undefined,
        id: selectedBlueprintId,
        name: bpNameOverride.trim() || undefined,
        yaml: bpYaml,
      });
      setSelectedBlueprintId(saved.blueprint.id);
      setBpNameOverride(saved.blueprint.name);
      if (andBuild) {
        const built = await buildComputeSnapshot({
          workspace: wsId || undefined,
          blueprintId: saved.blueprint.id,
        });
        notify('ok', `Snapshot build ${built.snapshot.snapshotId} started for "${saved.blueprint.name}".`);
        setSnapLogTarget(built.snapshot);
        setSnapLogData(null);
        setSnapLogAutoPoll(true);
      } else {
        notify('ok', `Saved blueprint "${saved.blueprint.name}" (${saved.blueprint.os} · ${saved.blueprint.size}).`);
      }
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteBlueprint = async (bpItem: ComputeBlueprint) => {
    if (!window.confirm(`Delete blueprint "${bpItem.name}"? Existing snapshots stay in history.`)) return;
    setBusyId(bpItem.id);
    setBanner(null);
    try {
      await deleteComputeBlueprint(bpItem.id, wsId || undefined);
      if (selectedBlueprintId === bpItem.id) {
        setSelectedBlueprintId(null);
        setBpNameOverride('');
      }
      notify('ok', `Deleted blueprint "${bpItem.name}".`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelSnapshot = async (snap: ComputeSnapshot) => {
    if (!window.confirm(`Cancel snapshot build ${snap.snapshotId}? The builder EC2 instance will terminate immediately.`)) return;
    setBusyId(snap.snapshotId);
    setBanner(null);
    try {
      const res = await cancelComputeSnapshot(snap.snapshotId, wsId);
      notify('ok', `Cancelled snapshot build ${res.snapshot.snapshotId}.`);
      if (snapLogTarget?.snapshotId === snap.snapshotId) setSnapLogTarget(res.snapshot);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const openLaunchMachineFromSnapshot = (snap: ComputeSnapshot) => {
    setNewTier('cloud');
    setNewSize(snap.size || awsPoolSizes[0]?.size || 'gpu-l4');
    setNewOs(snap.os || 'windows');
    setNewSnapshotId(snap.snapshotId);
    setNewName(`${snap.blueprintName || 'Snapshot'} VM`);
    setShowNewMachine(true);
  };

  const openLaunchWaveFromSnapshot = (snap: ComputeSnapshot) => {
    setWaveSize(snap.size || awsPoolSizes[0]?.size || 'gpu-l4');
    setWaveOs(snap.os || 'windows');
    setWaveSnapshotId(snap.snapshotId);
    setWaveLastResult(null);
    setShowWaveModal(true);
  };

  const handleSaveSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = secretName.trim().toUpperCase();
    if (!cleanKey || !secretValue) {
      notify('error', 'Both secret name and value are required.');
      return;
    }
    setBusyId('save-secret');
    setBanner(null);
    try {
      const res = await upsertComputeSecret({
        workspace: wsId || undefined,
        name: cleanKey,
        value: secretValue,
        description: secretDesc.trim() || null,
      });
      setSecretName('');
      setSecretValue('');
      setSecretDesc('');
      notify('ok', `Encrypted secret "${res.secret.name}" saved (AES-256-GCM write-only).`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSecret = async (sec: ComputeWorkspaceSecret) => {
    if (!window.confirm(`Delete workspace secret "${sec.name}"? Future snapshot builds and machines will no longer receive it.`)) return;
    setBusyId(`sec-${sec.name}`);
    setBanner(null);
    try {
      await deleteComputeSecret(sec.name, wsId || undefined);
      notify('ok', `Deleted secret "${sec.name}".`);
      await loadAll(true);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveGitAuthor = async (e: React.FormEvent, reset = false) => {
    e.preventDefault();
    setBusyId('save-git-author');
    setBanner(null);
    try {
      const res = await setComputeGitAuthor(
        reset ? { name: null, email: null } : { name: gitNameInput.trim() || null, email: gitEmailInput.trim() || null },
      );
      setGitAuthor(res.gitAuthor);
      setGitNameInput(res.gitAuthor.name || '');
      setGitEmailInput(res.gitAuthor.email || '');
      notify('ok', reset ? 'Reset Git author identity to account default.' : `Saved Git author "${res.gitAuthor.name} <${res.gitAuthor.email}>".`);
    } catch (err) {
      notify('error', err instanceof ComputeApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const wizardJoinCmd = useMemo(() => {
    const cleanLabel = (wizardLabel.trim() || 'My RTX GPU').replace(/"/g, '');
    const wsFlag = wizardWsId ? ` --workspace ${wizardWsId}` : '';
    return `xeno-compute-node join --label "${cleanLabel}"${wsFlag}`;
  }, [wizardLabel, wizardWsId]);

  const wizardInstallCmd =
    wizardOs === 'windows'
      ? 'irm https://updates.xenostudio.ai/tools/compute-node/install.ps1 | iex'
      : 'curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh';

  const platformFeePct = Math.round(((hostSummary?.platformFeeBps ?? 1500) / 100) * 10) / 10;
  const hostSharePct = Math.round((100 - platformFeePct) * 10) / 10;

  return (
    <div className="min-h-screen bg-[#060606] text-[#ece7df] font-['Inter',sans-serif] antialiased overflow-x-clip">
      {/* ── Top Console Bar ──────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#060606]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="text-[15px] font-semibold tracking-tight text-white hover:opacity-85">
              XENOsystem
            </Link>
            <span className="text-white/25">/</span>
            <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#ece7df]">
              <Server className="h-4 w-4 text-[#948d83]" />
              Compute Console
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {workspaces.length > 0 && (
              <select
                aria-label="Active workspace"
                value={wsId || ''}
                onChange={(e) => { if (e.target.value) void switchWorkspace(e.target.value); }}
                className="h-8 rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-2.5 text-[12.5px] text-[#ece7df] outline-none focus:border-white/35"
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.workspace_type})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
              className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-3 text-[12.5px] font-medium text-[#d7d1c9] hover:border-white/25 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/docs/compute"
              className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-white/[0.10] px-2.5 text-[12.5px] text-[#948d83] hover:border-white/20 hover:text-white"
            >
              Docs
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/workspace"
              className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-white/[0.10] px-2.5 text-[12.5px] text-[#948d83] hover:border-white/20 hover:text-white"
            >
              Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6">
        {/* ── Horizontal KPI Strip (Equilibrium Law #5) ──────────────────────── */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-h-[64px] items-center justify-between gap-3 rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cpu className="h-4 w-4 shrink-0 text-[#948d83]" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#827b71]">Running Machines</div>
                <div className="text-[11.5px] text-[#69635b] truncate">{machines.length} total in workspace</div>
              </div>
            </div>
            <div className="text-[20px] font-semibold tabular-nums text-white">{runningMachines.length}</div>
          </div>

          <div className="flex min-h-[64px] items-center justify-between gap-3 rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <HardDrive className="h-4 w-4 shrink-0 text-[#948d83]" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#827b71]">Workspace GPU Nodes</div>
                <div className="text-[11.5px] text-[#69635b] truncate">{nodes.length} enrolled · 0 cr/hr private</div>
              </div>
            </div>
            <div className="text-[20px] font-semibold tabular-nums text-white">{onlineNodes.length}</div>
          </div>

          <div className="flex min-h-[64px] items-center justify-between gap-3 rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Zap className="h-4 w-4 shrink-0 text-[#948d83]" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#827b71]">7-Day Credit Split</div>
                <div
                  className="text-[11.5px] text-[#69635b] truncate"
                  title={`AI ${fmtCredits(usageSplit?.aiCredits ?? 0)} · Compute ${fmtCredits(usageSplit?.machineCredits ?? 0)}`}
                >
                  AI {fmtCompactCredits(usageSplit?.aiCredits ?? 0)} · Compute {fmtCompactCredits(usageSplit?.machineCredits ?? 0)}
                </div>
              </div>
            </div>
            <div
              className="shrink-0 whitespace-nowrap text-[16px] font-semibold tabular-nums text-white"
              title={fmtCredits((usageSplit?.aiCredits ?? 0) + (usageSplit?.machineCredits ?? 0))}
            >
              {fmtCompactCredits((usageSplit?.aiCredits ?? 0) + (usageSplit?.machineCredits ?? 0))}
            </div>
          </div>

          <div className="flex min-h-[64px] items-center justify-between gap-3 rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Coins className="h-4 w-4 shrink-0 text-[#948d83]" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#827b71]">Host Pool Earnings</div>
                <div className="text-[11.5px] text-[#69635b] truncate">
                  {hostSummary?.listedCount ?? 0} listed · {hostSharePct}% host share
                </div>
              </div>
            </div>
            <div
              className="shrink-0 whitespace-nowrap text-[18px] font-semibold tabular-nums text-emerald-300"
              title={fmtCredits(earningsSummary?.totalEarnedCredits ?? hostSummary?.totalEarnedCredits ?? 0)}
            >
              {fmtCompactCredits(earningsSummary?.totalEarnedCredits ?? hostSummary?.totalEarnedCredits ?? 0)}
            </div>
          </div>
        </section>

        {/* ── Notification Banner ────────────────────────────────────────────── */}
        {banner && (
          <div
            role="status"
            className={`mt-4 flex items-center justify-between gap-3 rounded-[4px] border px-4 py-2.5 text-[13px] ${
              banner.kind === 'error'
                ? 'border-red-500/35 bg-red-500/10 text-red-200'
                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)} className="opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ── Tab Bar ────────────────────────────────────────────────────────── */}
        <nav aria-label="Compute Console sections" className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-1" role="tablist">
            {(
              [
                { id: 'machines', label: 'Machines', count: machines.length, icon: Cpu },
                { id: 'blueprints', label: 'Blueprints', count: blueprints.length, icon: Layers },
                { id: 'nodes', label: 'My GPU Pool', count: nodes.length, icon: HardDrive },
                { id: 'marketplace', label: 'Rent GPUs', count: poolListings.length, icon: Store },
                { id: 'earnings', label: 'Host Earnings', count: hostSummary?.listedCount ?? 0, icon: Coins },
                { id: 'secrets', label: 'Secrets & Git', count: secrets.length, icon: Lock },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const selected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex h-10 items-center gap-2 border-b-2 px-3.5 text-[13px] font-medium transition-colors ${
                    selected
                      ? 'border-[#ece7df] text-white'
                      : 'border-transparent text-[#8d867e] hover:text-[#d7d1c9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                  <span className="rounded-[3px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 text-[10.5px] tabular-nums text-[#948d83]">
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pb-2">
            {activeTab === 'machines' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowCapsModal(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.14] bg-[#0d0d0d] px-3 text-[12.5px] font-medium text-[#d7d1c9] hover:border-white/25 hover:text-white"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Workspace Caps
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defAws = awsPoolSizes[0]?.size || 'win-cpu';
                    setWaveSize(defAws);
                    setWaveOs(defAws === 'win-cpu' ? 'windows' : 'windows');
                    setWaveLastResult(null);
                    setShowWaveModal(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-amber-400/35 bg-amber-400/10 px-3 text-[12.5px] font-medium text-amber-200 hover:border-amber-300/60 hover:text-white"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Launch Wave
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defSize = awsPoolSizes[0]?.size || cloudSizes[0]?.size || 'small';
                    setNewSize(defSize);
                    setNewOs(defSize === 'win-cpu' ? 'windows' : 'linux');
                    setNewNodeId(onlineNodes[0]?.nodeId || '');
                    setShowNewMachine(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Machine
                </button>
              </>
            )}
            {activeTab === 'blueprints' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBlueprintId(null);
                  setBpNameOverride('');
                  if (blueprintTemplates[0]) setBpYaml(blueprintTemplates[0].yaml);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.14] bg-[#0d0d0d] px-3 text-[12.5px] font-medium text-[#d7d1c9] hover:border-white/25 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                New Blueprint
              </button>
            )}
            {activeTab === 'nodes' && (
              <button
                type="button"
                onClick={openWizard}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add GPU Node
              </button>
            )}
            {activeTab === 'marketplace' && (
              <button
                type="button"
                onClick={() => setTab('nodes')}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.14] bg-[#0d0d0d] px-3 text-[12.5px] font-medium text-[#d7d1c9] hover:border-white/25 hover:text-white"
              >
                Host Your GPU
              </button>
            )}
            {activeTab === 'earnings' && (
              <button
                type="button"
                onClick={openWizard}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Enroll Host Node
              </button>
            )}
          </div>
        </nav>

        {/* ── TAB 1: MACHINES ────────────────────────────────────────────────── */}
        {activeTab === 'machines' && (
          <section className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={machineQuery}
                onChange={(e) => setMachineQuery(e.target.value)}
                placeholder="Filter machines by name, ID, size, or state..."
                className="h-8 w-full max-w-[340px] rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-3 text-[13px] text-white placeholder-[#69635b] outline-none focus:border-white/30"
              />
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#827b71]">
                {caps.length > 0 ? (
                  caps.map((c) => (
                    <span key={`${c.scope}-${c.scopeId}`} className="rounded-[3px] border border-white/[0.09] bg-[#0d0d0d] px-2 py-1">
                      Cap ({c.scope}): {c.maxMachines != null ? `${c.maxMachines} max` : 'unlimited'} · {c.maxSize || 'any size'} · {c.monthlyCredits != null ? `${c.monthlyCredits} cr/mo` : 'no budget limit'}
                    </span>
                  ))
                ) : (
                  <span>No workspace compute caps set · billed from your unified XENO Credits wallet</span>
                )}
              </div>
            </div>

            <div className="overflow-x-auto rounded-[6px] border border-white/[0.09] bg-[#0d0d0d]">
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#131313] text-[11.5px] font-medium text-[#8d867e]">
                    <th className="px-4 py-2.5">Machine</th>
                    <th className="px-4 py-2.5">Tier / Size</th>
                    <th className="px-4 py-2.5">State</th>
                    <th className="px-4 py-2.5">Idle Stop</th>
                    <th className="px-4 py-2.5">Home / Cost</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#827b71]">Loading machines...</td>
                    </tr>
                  ) : filteredMachines.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <div className="text-[13.5px] font-medium text-[#d7d1c9]">No compute machines in this workspace yet</div>
                        <p className="mt-1 text-[12.5px] text-[#827b71]">
                          Launch a Cloud CPU/GPU machine, attach a free BYO GPU node, or rent a verified community GPU.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowNewMachine(true)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
                          >
                            <Plus className="h-3.5 w-3.5" /> New Machine
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab('marketplace')}
                            className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.14] px-3 text-[12.5px] text-[#d7d1c9] hover:border-white/25 hover:text-white"
                          >
                            Browse Rental GPUs
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredMachines.map((m) => {
                      const rowBusy = busyId === m.id;
                      const sz = sizeByKey.get(m.size);
                      const isAwsSpot = sz?.driver === 'gpu-pool';
                      const tierLabel = m.isRental
                        ? 'Pool Rental'
                        : m.size === 'byo'
                          ? 'Local BYO · 0 cr/hr'
                          : isAwsSpot
                            ? `Cloud AWS Spot${sz?.priced ? ` · ${fmtCredits(sz.creditsPerHour)}/hr` : ''}`
                            : `Cloud${sz?.priced ? ` · ${fmtCredits(sz.creditsPerHour)}/hr` : ''}`;
                      return (
                        <tr key={m.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{m.name}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#756f66]">
                              <span>{m.id}</span>
                              {m.volume && <span className="rounded-[2px] border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.2 font-sans text-amber-200">{m.volume}</span>}
                              {m.agent && <span className="rounded-[2px] border border-white/10 px-1.5 py-0.2 font-sans text-[#b6afa5]">agent: {m.agent.name}</span>}
                            </div>
                            {m.failure && <div className="mt-1 text-[11.5px] text-red-300">{m.failure}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[12px] text-[#ece7df]">{m.size}</span>
                              <span className={`rounded-[3px] border px-1.5 py-0.5 text-[10.5px] ${
                                m.isRental
                                  ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                                  : m.size === 'byo'
                                    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                                    : isAwsSpot
                                      ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                                      : 'border-white/12 bg-white/[0.04] text-[#948d83]'
                              }`}>
                                {tierLabel}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-[#756f66]">
                              {m.os === 'windows' ? 'Windows Server 2022' : (m.os || 'linux')}{sz?.gpuModel && m.size !== 'byo' ? ` · ${sz.gpuModel}` : ''}{m.nodeId ? ` · ${m.nodeId.slice(0, 12)}…` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StateBadge state={m.state} />
                            {m.unfundedSince && (
                              <div className="mt-1 text-[11px] text-amber-300">Unfunded since {fmtRelative(m.unfundedSince)}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Idle stop for ${m.name}`}
                              disabled={rowBusy || m.state === 'deleted'}
                              value={m.idleStopMinutes == null ? 'never' : String(m.idleStopMinutes)}
                              onChange={(e) => {
                                const val = e.target.value === 'never' ? null : Number(e.target.value);
                                void handleMachineAction(
                                  m.id,
                                  () => setMachineIdleStop(m.id, val, wsId || undefined),
                                  `Updated idle-stop for ${m.name}.`,
                                );
                              }}
                              className="h-7 rounded-[4px] border border-white/[0.12] bg-[#141414] px-2 text-[12px] text-[#d7d1c9] outline-none focus:border-white/30"
                            >
                              {IDLE_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                              ))}
                              {m.idleStopMinutes != null && !IDLE_OPTIONS.some((o) => o.value === String(m.idleStopMinutes)) && (
                                <option value={String(m.idleStopMinutes)}>{m.idleStopMinutes}m</option>
                              )}
                            </select>
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            <div className="text-[#ece7df]">{fmtCredits(m.costSoFarCredits)}</div>
                            <div className="text-[11.5px] text-[#756f66]">{fmtBytes(m.homeBytes)} home</div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {isAwsSpot && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBootLogData(null);
                                    setBootLogError(null);
                                    setBootLogAutoPoll(m.state === 'running' || m.state === 'creating');
                                    setBootLogTarget(m);
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 hover:text-white"
                                  title="View Cloud AWS boot log"
                                >
                                  <FileText className="h-3 w-3" /> Boot Log
                                </button>
                              )}
                              {m.state === 'stopped' && (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => void handleMachineAction(m.id, () => startComputeMachine(m.id, wsId || undefined), `Started ${m.name}.`)}
                                  className="inline-flex h-7 items-center gap-1 rounded-[4px] bg-[#f2f0ec] px-2.5 text-[12px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
                                >
                                  <Play className="h-3 w-3" /> Start
                                </button>
                              )}
                              {m.state === 'running' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={rowBusy}
                                    onClick={() => setLiveScreenTarget(m)}
                                    className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-emerald-400/35 bg-emerald-400/12 px-2.5 text-[12px] font-medium text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-400/20 disabled:opacity-50"
                                    title="Open 60 fps Live Screen remote desktop"
                                  >
                                    <Monitor className="h-3 w-3" /> Live Screen
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowBusy}
                                    onClick={() => {
                                      setEscSize(onlineNodes.length > 0 ? 'byo' : 'gpu-l4');
                                      setEscNodeId(onlineNodes[0]?.nodeId || '');
                                      setEscalateTarget(m);
                                    }}
                                    className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#ece7df] hover:border-white/30 disabled:opacity-50"
                                  >
                                    <Zap className="h-3 w-3" /> Escalate
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowBusy}
                                    onClick={() => void handleMachineAction(m.id, () => stopComputeMachine(m.id, wsId || undefined), `Stopped ${m.name} and settled billing.`)}
                                    className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 disabled:opacity-50"
                                  >
                                    <Square className="h-3 w-3" /> Stop
                                  </button>
                                </>
                              )}
                              {(m.state === 'stopped' || m.state === 'failed') && (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => void handleMachineAction(m.id, () => deleteComputeMachine(m.id, wsId || undefined), `Deleted ${m.name}.`)}
                                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-red-500/25 bg-red-500/10 px-2 text-[12px] text-red-300 hover:border-red-400/45 disabled:opacity-50"
                                  title="Delete machine"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ── TAB 2: MY GPU POOL (BYO NODES) ─────────────────────────────────── */}
        {activeTab === 'nodes' && (
          <section className="mt-5 space-y-4">
            <div className="rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3 text-[12.5px] text-[#948d83]">
              <strong className="font-medium text-[#ece7df]">Two clear modes:</strong> Private Workspace GPU nodes run on any Windows RTX desktop, Linux workstation, or GPU VPS for your team & agents at <strong className="text-emerald-300">0 credits/hr</strong>. Public Rental Pool hosting requires verified <strong className="text-[#ece7df]">Linux + KVM + IOMMU + VFIO</strong> hardware VM isolation (RES-03).
            </div>

            <div className="overflow-x-auto rounded-[6px] border border-white/[0.09] bg-[#0d0d0d]">
              <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#131313] text-[11.5px] font-medium text-[#8d867e]">
                    <th className="px-4 py-2.5">GPU Node</th>
                    <th className="px-4 py-2.5">Hardware / NVENC</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Isolation & Public Pool</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-[#827b71]">Loading enrolled GPU nodes...</td>
                    </tr>
                  ) : nodes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center">
                        <div className="text-[13.5px] font-medium text-[#d7d1c9]">No BYO GPU nodes enrolled in this workspace</div>
                        <p className="mt-1 text-[12.5px] text-[#827b71]">
                          Connect a Windows RTX PC, Linux workstation, or GPU VPS in 60 seconds with outbound WSS — no open ports required.
                        </p>
                        <button
                          type="button"
                          onClick={openWizard}
                          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add GPU Node
                        </button>
                      </td>
                    </tr>
                  ) : (
                    nodes.map((node) => {
                      const listing = myListingByNode.get(node.nodeId);
                      const gpus = node.capabilities?.gpus || listing?.hardware.gpus || [];
                      const codecs = node.capabilities?.nvencCodecs || listing?.hardware.nvencCodecs || [];
                      const captures = node.capabilities?.captureModes || listing?.hardware.captureModes || [];
                      const iso = listing?.hardware.isolation || node.capabilities?.isolation;
                      const hasGpu = Array.isArray(gpus) && gpus.length > 0;
                      const strongIsolation = Boolean(iso?.isolationClass === 'strong' && iso?.kvm && iso?.iommu && iso?.vfio);
                      const strongEligible = strongIsolation && hasGpu && (iso?.rentalPoolEligible !== false);
                      const poolMode = listing?.poolMode || 'private';
                      const rowBusy = busyId === node.nodeId;

                      return (
                        <tr key={node.nodeId} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{node.label}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-[#756f66]">
                              {node.nodeId} · {node.capabilities?.os || 'unknown os'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[#ece7df]">
                              {gpus.length > 0
                                ? gpus.map((g) => `${g.name}${g.vramGb ? ` (${g.vramGb} GB)` : ''}`).join(', ')
                                : 'No GPU metadata reported'}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {codecs.map((c) => (
                                <span key={c} className="rounded-[2px] border border-white/12 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#b6afa5]">
                                  NVENC {c}
                                </span>
                              ))}
                              {captures.map((m) => (
                                <span key={m} className="rounded-[2px] border border-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#827b71]">
                                  {m}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StateBadge state={node.state} />
                            <div className="mt-1 text-[11px] text-[#756f66]">
                              {node.lastSeenAt ? `Seen ${fmtRelative(node.lastSeenAt)}` : 'Waiting for daemon'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {strongEligible ? (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-[3px] border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                    <ShieldCheck className="h-3 w-3" /> KVM+VFIO Verified
                                  </span>
                                  <StateBadge state={poolMode} />
                                </div>
                                {listing?.rateCreditsPerHour != null && poolMode !== 'private' && (
                                  <div className="text-[11.5px] text-[#b6afa5]">
                                    Listed at {fmtCredits(listing.rateCreditsPerHour)}/hr · {listing.region || 'global'}
                                  </div>
                                )}
                              </div>
                            ) : strongIsolation && !hasGpu ? (
                              <div className="max-w-[300px] space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 rounded-[3px] border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                    <ShieldCheck className="h-3 w-3" /> KVM+VFIO
                                  </span>
                                  <span
                                    title="Public rental pool requires at least one GPU detected via nvidia-smi."
                                    className="inline-flex items-center gap-1 rounded-[3px] border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-200"
                                  >
                                    Install NVIDIA driver to list
                                  </span>
                                </div>
                                <p className="text-[11px] leading-snug text-[#756f66]">
                                  No GPU detected via <code className="font-mono text-[#a39c93]">nvidia-smi</code> yet. Pass through a GPU into a Linux VM and install NVIDIA drivers before sharing to the pool.
                                </p>
                              </div>
                            ) : (
                              <div className="max-w-[300px]">
                                <span className="inline-flex items-center gap-1 rounded-[3px] border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#b6afa5]">
                                  <ShieldAlert className="h-3 w-3 text-[#8d867e]" /> Private Workspace Only (0 cr/hr)
                                </span>
                                <p className="mt-1 text-[11px] leading-snug text-[#756f66]">
                                  Public rental hosting requires Linux + KVM + IOMMU + VFIO PCI passthrough. Run <code className="font-mono text-[#a39c93]">xeno-compute-node qualify</code> on Linux.
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {strongEligible && listing && (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => openPoolEditor(listing)}
                                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.16] bg-[#141414] px-2.5 text-[12px] font-medium text-white hover:border-white/35 disabled:opacity-50"
                                >
                                  {poolMode === 'listed' ? 'Edit Pool' : 'Share to Pool'}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => {
                                  if (!window.confirm(`Revoke "${node.label}"? Active sessions on this node will terminate immediately.`)) return;
                                  void handleMachineAction(
                                    node.nodeId,
                                    () => revokeComputeNode(node.nodeId, wsId || undefined),
                                    `Revoked node ${node.label}.`,
                                  );
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-red-500/25 bg-red-500/10 px-2.5 text-[12px] text-red-300 hover:border-red-400/45 disabled:opacity-50"
                              >
                                Revoke
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ── TAB 3: RENT GPUS (MARKETPLACE) ─────────────────────────────────── */}
        {activeTab === 'marketplace' && (
          <section className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={gpuFilter}
                onChange={(e) => setGpuFilter(e.target.value)}
                placeholder="GPU model (e.g. RTX 4090, L40S)..."
                className="h-8 w-full sm:w-[240px] rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-3 text-[12.5px] text-white placeholder-[#69635b] outline-none focus:border-white/30"
              />
              <select
                aria-label="Minimum VRAM"
                value={minVramFilter}
                onChange={(e) => setMinVramFilter(e.target.value ? Number(e.target.value) : '')}
                className="h-8 rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-2.5 text-[12.5px] text-[#ece7df] outline-none focus:border-white/30"
              >
                <option value="">Any VRAM</option>
                <option value="8">8+ GB VRAM</option>
                <option value="16">16+ GB VRAM</option>
                <option value="24">24+ GB VRAM</option>
                <option value="48">48+ GB VRAM</option>
              </select>
              <input
                type="number"
                min={1}
                value={maxRateFilter}
                onChange={(e) => setMaxRateFilter(e.target.value ? Number(e.target.value) : '')}
                placeholder="Max cr/hr"
                className="h-8 w-[120px] rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-2.5 text-[12.5px] text-white placeholder-[#69635b] outline-none focus:border-white/30"
              />
              <input
                type="text"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                placeholder="Region (e.g. eu-central)"
                className="h-8 w-[160px] rounded-[4px] border border-white/[0.12] bg-[#0d0d0d] px-2.5 text-[12.5px] text-white placeholder-[#69635b] outline-none focus:border-white/30"
              />
            </div>

            {loading ? (
              <div className="rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-10 text-center text-[13px] text-[#827b71]">
                Scanning online verified community GPUs...
              </div>
            ) : poolListings.length === 0 ? (
              <div className="rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-6 py-12 text-center">
                <div className="text-[14px] font-medium text-[#ece7df]">No qualified community GPUs currently match these filters</div>
                <p className="mx-auto mt-1.5 max-w-[520px] text-[12.5px] text-[#827b71]">
                  Only online Linux hosts with verified KVM + IOMMU + VFIO hardware isolation appear on the public pool. You can launch a Managed Cloud GPU in the Machines tab or list your own KVM+VFIO host to earn {hostSharePct}% in XENO Credits.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setGpuFilter(''); setMinVramFilter(''); setMaxRateFilter(''); setRegionFilter(''); }}
                    className="inline-flex h-8 items-center rounded-[4px] border border-white/[0.14] px-3 text-[12.5px] text-[#d7d1c9] hover:border-white/25 hover:text-white"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('nodes')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
                  >
                    List Your GPU Host
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {poolListings.map((item) => (
                  <div
                    key={item.listingId}
                    className="flex flex-col justify-between rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold text-white">
                            {item.gpus.map((g) => g.name).join(' + ') || item.label}
                          </div>
                          <div className="mt-0.5 text-[12px] text-[#8d867e]">
                            {item.label} · {item.region || 'Global'}
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-[15px] font-semibold text-white">{fmtCredits(item.rateCreditsPerHour)}</div>
                          <div className="text-[11px] text-[#756f66]">per hour</div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-[3px] border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          <ShieldCheck className="h-3 w-3" /> KVM+VFIO Verified
                        </span>
                        <span className="rounded-[3px] border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[11px] tabular-nums text-[#d7d1c9]">
                          {item.totalVramGb} GB VRAM
                        </span>
                        {item.nvencCodecs.slice(0, 3).map((c) => (
                          <span key={c} className="rounded-[3px] border border-white/10 px-1.5 py-0.5 font-mono text-[10.5px] uppercase text-[#948d83]">
                            NVENC {c}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                      <div className="text-[11.5px] text-[#827b71] tabular-nums">
                        Max {item.maxSessionHours}h · {item.totalRentalHours}h served ·{' '}
                        <span className={item.available ? 'text-emerald-300' : 'text-amber-300'}>
                          {item.available ? 'Available' : 'In use'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!item.available || busyId === item.listingId}
                        onClick={() => {
                          setRentName(`Pool GPU · ${item.label}`);
                          setRentIdle('30');
                          setRentTarget(item);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3 text-[12px] font-semibold text-[#060606] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Play className="h-3 w-3" /> Rent & Launch
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ── TAB 4: HOST EARNINGS ───────────────────────────────────────────── */}
        {activeTab === 'earnings' && (
          <section className="mt-5 space-y-5">
            {/* Payout Mode Strip — Phase 1 Active vs Phase 2 Planned */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3.5">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-white">Host Payout Settlement ({hostSharePct}% Host / {platformFeePct}% XENO)</div>
                <p className="mt-0.5 text-[12px] text-[#8d867e]">
                  Metered per second on every hourly roll and machine stop. Credits land automatically in your unified XENO Credits ledger.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3 text-[12px] font-medium text-emerald-200">
                  <Check className="h-3.5 w-3.5" /> XENO Credits Payout (Active)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    notify(
                      'ok',
                      'XENO Credits payout is active now (85% host share). Cash EUR/USD payouts via Stripe Connect Express are planned next.',
                    )
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.12] bg-[#141414] px-3 text-[12px] text-[#8d867e] hover:border-white/25 hover:text-[#d7d1c9]"
                >
                  Stripe Connect Cash Payout (Planned Next)
                </button>
              </div>
            </div>

            {/* My Host Nodes & Pool Controls */}
            <div className="overflow-x-auto rounded-[6px] border border-white/[0.09] bg-[#0d0d0d]">
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#131313] px-4 py-2.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">Your Host GPU Listings</span>
                <span className="text-[12px] text-[#827b71] tabular-nums">
                  {hostSummary?.activeRentals ?? 0} active rental(s) · {hostSummary?.totalRentalHours ?? 0}h rented
                </span>
              </div>
              <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11.5px] font-medium text-[#827b71]">
                    <th className="px-4 py-2.5">Node</th>
                    <th className="px-4 py-2.5">Pool State</th>
                    <th className="px-4 py-2.5">Rate</th>
                    <th className="px-4 py-2.5">Active Renter</th>
                    <th className="px-4 py-2.5">Lifetime Earned</th>
                    <th className="px-4 py-2.5 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {myListings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#827b71]">
                        No GPU nodes enrolled yet. Add a Linux KVM+VFIO host in My GPU Pool to start earning XENO Credits.
                      </td>
                    </tr>
                  ) : (
                    myListings.map((l) => {
                      const hasGpu = Array.isArray(l.hardware.gpus) && l.hardware.gpus.length > 0;
                      const strongIso = l.hardware.isolation.isolationClass === 'strong' && l.hardware.isolation.kvm && l.hardware.isolation.iommu && l.hardware.isolation.vfio;
                      const eligible = l.hardware.isolation.rentalPoolEligible && hasGpu;
                      const rowBusy = busyId === l.nodeId;
                      return (
                        <tr key={l.nodeId} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{l.label}</div>
                            <div className="text-[11.5px] text-[#756f66]">
                              {l.hardware.gpus.map((g) => g.name).join(', ') || l.nodeId}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StateBadge state={l.poolMode} />
                            {!eligible && (
                              <div className="mt-1 text-[11px] text-[#756f66]">
                                {strongIso && !hasGpu ? 'Install NVIDIA driver to list' : 'Requires Linux KVM+VFIO'}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-[#ece7df]">
                            {l.rateCreditsPerHour != null ? `${fmtCredits(l.rateCreditsPerHour)}/hr` : '—'}
                          </td>
                          <td className="px-4 py-3">
                            {l.activeRental ? (
                              <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-sky-400/35 bg-sky-400/10 px-2 py-0.5 text-[11px] text-sky-200">
                                Active rental session
                              </span>
                            ) : (
                              <span className="text-[12px] text-[#69635b]">Idle</span>
                            )}
                          </td>
                          <td className="px-4 py-3 tabular-nums">
                            <div className="font-medium text-emerald-300">{fmtCredits(l.totalEarnedCredits)}</div>
                            <div className="text-[11px] text-[#756f66]">{l.totalRentalHours}h total</div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {eligible ? (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {l.poolMode !== 'listed' && (
                                  <button
                                    type="button"
                                    disabled={rowBusy}
                                    onClick={() => openPoolEditor(l, 'listed')}
                                    className="inline-flex h-7 items-center gap-1 rounded-[4px] bg-[#f2f0ec] px-2.5 text-[12px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
                                  >
                                    <Play className="h-3 w-3" /> List
                                  </button>
                                )}
                                {l.poolMode === 'listed' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={rowBusy}
                                      onClick={() => void handleQuickPoolMode(l, 'draining')}
                                      className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-amber-400/35 bg-amber-400/10 px-2.5 text-[12px] text-amber-200 hover:border-amber-300/60 disabled:opacity-50"
                                    >
                                      Drain
                                    </button>
                                    <button
                                      type="button"
                                      disabled={rowBusy}
                                      onClick={() => void handleQuickPoolMode(l, 'paused')}
                                      className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 disabled:opacity-50"
                                    >
                                      <Pause className="h-3 w-3" /> Pause
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => openPoolEditor(l)}
                                  className="inline-flex h-7 items-center rounded-[4px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 disabled:opacity-50"
                                >
                                  Rate
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11.5px] text-[#69635b]">Private only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Settlement Ledger */}
            <div className="overflow-x-auto rounded-[6px] border border-white/[0.09] bg-[#0d0d0d]">
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#131313] px-4 py-2.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">Credit Settlement Ledger</span>
                <span className="text-[12px] text-[#827b71] tabular-nums">
                  {earningsSummary?.settlementCount ?? 0} settlements · Total {fmtCredits(earningsSummary?.totalEarnedCredits ?? 0)}
                </span>
              </div>
              <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11.5px] font-medium text-[#827b71]">
                    <th className="px-4 py-2.5">Settled</th>
                    <th className="px-4 py-2.5">Node</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Gross</th>
                    <th className="px-4 py-2.5">Platform Fee</th>
                    <th className="px-4 py-2.5">Host Net</th>
                    <th className="px-4 py-2.5">Grant Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {earnings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#827b71]">
                        No settled pool earnings yet. Earnings appear automatically as renters settle hourly segments or stop sessions.
                      </td>
                    </tr>
                  ) : (
                    earnings.map((e) => (
                      <tr key={e.id} className="hover:bg-white/[0.02] tabular-nums">
                        <td className="px-4 py-2.5 text-[#b6afa5]">{new Date(e.settledAt).toLocaleString()}</td>
                        <td className="px-4 py-2.5 text-white">{e.nodeLabel}</td>
                        <td className="px-4 py-2.5 text-[#d7d1c9]">{e.billedMinutes} min</td>
                        <td className="px-4 py-2.5 text-[#b6afa5]">{fmtCredits(e.grossCredits)}</td>
                        <td className="px-4 py-2.5 text-[#827b71]">−{fmtCredits(e.platformFeeCredits)}</td>
                        <td className="px-4 py-2.5 font-semibold text-emerald-300">+{fmtCredits(e.hostNetCredits)}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#756f66]">
                          {e.creditGrantId ? `${e.creditGrantId.slice(0, 12)}…` : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ── TAB 5: ENVIRONMENT BLUEPRINTS & SNAPSHOTS ──────────────────────── */}
        {activeTab === 'blueprints' && (
          <section className="mt-5 space-y-5">
            {/* Starter Templates Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-white/[0.09] bg-[#0d0d0d] px-4 py-3">
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-white">Declarative Environment Blueprints → Prebaked Cloud AMIs</div>
                <p className="mt-0.5 text-[12px] text-[#8d867e]">
                  Define toolchains, verification checks, and agent knowledge once in YAML. Builds inject encrypted Workspace Secrets server-side and capture a clean EBS Snapshot AMI.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] uppercase tracking-[0.05em] text-[#756f66] mr-1">Templates:</span>
                {blueprintTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleLoadTemplate(tpl)}
                    title={tpl.summary}
                    className="inline-flex h-7 items-center gap-1.5 rounded-[3px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] font-medium text-[#d7d1c9] hover:border-white/30 hover:text-white"
                  >
                    <Code2 className="h-3 w-3 text-[#8d867e]" />
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Saved Blueprints + YAML Editor Split */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-[4px] border border-white/[0.09] bg-[#0d0d0d] flex flex-col">
                <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#131313] px-3.5 py-2.5">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">
                    Workspace Blueprints ({blueprints.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBlueprintId(null);
                      setBpNameOverride('');
                      if (blueprintTemplates[0]) setBpYaml(blueprintTemplates[0].yaml);
                    }}
                    className="inline-flex h-6 items-center gap-1 rounded-[3px] border border-white/[0.12] bg-[#181818] px-2 text-[11px] text-[#d7d1c9] hover:border-white/30 hover:text-white"
                  >
                    <Plus className="h-3 w-3" /> New
                  </button>
                </div>
                <div className="divide-y divide-white/[0.06] flex-1 overflow-y-auto max-h-[420px]">
                  {blueprints.length === 0 ? (
                    <div className="p-5 text-[12.5px] text-[#827b71]">
                      No saved blueprints yet. Pick a starter template above and click <strong className="text-[#ece7df]">Save &amp; Build Snapshot</strong>.
                    </div>
                  ) : (
                    blueprints.map((b) => {
                      const active = selectedBlueprintId === b.id;
                      return (
                        <div
                          key={b.id}
                          onClick={() => handleSelectBlueprint(b)}
                          className={`cursor-pointer px-3.5 py-3 transition-colors ${
                            active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.025]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-medium text-white">{b.name}</div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="rounded-[2px] border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] text-[#b6afa5]">
                                  {b.os}
                                </span>
                                <span className="rounded-[2px] border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] text-[#b6afa5]">
                                  {b.size}
                                </span>
                                {b.latestAmiId ? (
                                  <span className="rounded-[2px] border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                                    {b.latestAmiId}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#69635b]">Not built yet</span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete ${b.name}`}
                              disabled={busyId === b.id}
                              onClick={(e) => { e.stopPropagation(); void handleDeleteBlueprint(b); }}
                              className="rounded-[3px] p-1 text-[#756f66] hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 rounded-[4px] border border-white/[0.09] bg-[#0d0d0d] flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#131313] px-3.5 py-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5] shrink-0">
                      {selectedBlueprintId ? 'Editing Blueprint' : 'New Blueprint'}
                    </span>
                    <input
                      type="text"
                      value={bpNameOverride}
                      onChange={(e) => setBpNameOverride(e.target.value)}
                      placeholder="Blueprint name (optional — defaults to YAML name:)"
                      className="h-7 flex-1 min-w-[180px] rounded-[3px] border border-white/[0.10] bg-[#080808] px-2.5 text-[12px] text-white placeholder-[#69635b] outline-none focus:border-white/30"
                    />
                  </div>
                  <span className="text-[11px] text-[#756f66]">
                    {secrets.length} workspace secret{secrets.length === 1 ? '' : 's'} available server-side
                  </span>
                </div>
                <textarea
                  value={bpYaml}
                  onChange={(e) => setBpYaml(e.target.value)}
                  spellCheck={false}
                  rows={16}
                  placeholder="name: Unreal Engine 5.8 Studio&#10;runs-on: windows&#10;gpu: gpu-l4&#10;min-free-gib: 50&#10;initialize:&#10;  - name: Setup&#10;    run: ..."
                  className="w-full flex-1 resize-y bg-[#060606] p-3.5 font-mono text-[12px] leading-relaxed text-[#ece7df] placeholder-[#524d47] outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#111111] px-3.5 py-2.5">
                  <span className="text-[11.5px] text-[#827b71]">
                    Secrets are referenced via <code className="text-[#d7d1c9]">$env:KEY</code> (Windows) or <code className="text-[#d7d1c9]">$KEY</code> (Linux) — never paste plaintext tokens in YAML.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === 'save-blueprint' || busyId === 'build-snapshot'}
                      onClick={() => void handleSaveBlueprint(false)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/[0.14] bg-[#161616] px-3 text-[12px] font-medium text-[#d7d1c9] hover:border-white/30 hover:text-white disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Blueprint
                    </button>
                    <button
                      type="button"
                      disabled={busyId === 'save-blueprint' || busyId === 'build-snapshot'}
                      onClick={() => void handleSaveBlueprint(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Save &amp; Build Snapshot
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Snapshot History Table */}
            <div className="overflow-x-auto rounded-[4px] border border-white/[0.09] bg-[#0d0d0d]">
              <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#131313] px-4 py-2.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">
                  Snapshot History &amp; Prebaked AMIs ({snapshots.length})
                </span>
                <span className="text-[11.5px] text-[#827b71] tabular-nums">
                  {readySnapshots.length} ready · launch 1 VM or 1–12 parallel wave in seconds
                </span>
              </div>
              <table className="w-full min-w-[920px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11.5px] font-medium text-[#827b71]">
                    <th className="px-4 py-2.5">Snapshot / Blueprint</th>
                    <th className="px-4 py-2.5">Tier / OS</th>
                    <th className="px-4 py-2.5">State / Stage</th>
                    <th className="px-4 py-2.5">AMI ID &amp; Disk Free</th>
                    <th className="px-4 py-2.5">Started</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {snapshots.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#827b71]">
                        No snapshots built in this workspace yet. Save a Blueprint and click <strong className="text-[#ece7df]">Save &amp; Build Snapshot</strong> to bake your first custom AMI.
                      </td>
                    </tr>
                  ) : (
                    snapshots.map((snap) => {
                      const rowBusy = busyId === snap.snapshotId;
                      return (
                        <tr key={snap.snapshotId} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{snap.blueprintName || snap.blueprintSlug || 'Custom Blueprint'}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-[#756f66]">
                              {snap.snapshotId}
                              {snap.secretKeys.length > 0 ? ` · ${snap.secretKeys.length} secret key(s)` : ''}
                            </div>
                            {snap.error && <div className="mt-1 text-[11.5px] text-red-300">{snap.error}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded-[2px] border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] text-[#ece7df]">
                                {snap.size || '—'}
                              </span>
                              <span className="text-[12px] text-[#948d83]">{snap.os || '—'}</span>
                            </div>
                            {snap.estimatedBuildUsd != null && (
                              <div className="mt-0.5 text-[11px] text-[#756f66] tabular-nums">
                                Est. ${snap.estimatedBuildUsd.toFixed(2)} build
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StateBadge state={snap.state} />
                              {snap.stage && snap.stage !== snap.state && (
                                <span className="rounded-[2px] border border-white/[0.10] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10.5px] text-[#b6afa5]">
                                  {snap.stage}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {snap.amiId ? (
                                <span className="rounded-[2px] border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                                  {snap.amiId}
                                </span>
                              ) : (
                                <span className="text-[12px] text-[#69635b]">Pending capture</span>
                              )}
                              {snap.freeGiB != null && (
                                <span
                                  className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums ${
                                    snap.freeGiB >= 50
                                      ? 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-300'
                                      : 'border-amber-400/35 bg-amber-400/10 text-amber-200'
                                  }`}
                                >
                                  {snap.freeGiB} GiB free
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[12px] text-[#948d83] tabular-nums">
                            <div>{fmtRelative(snap.startedAt)}</div>
                            {snap.finishedAt && <div className="text-[11px] text-[#69635b]">Done {fmtRelative(snap.finishedAt)}</div>}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSnapLogTarget(snap);
                                  setSnapLogData(null);
                                  setSnapLogAutoPoll(snap.state === 'building');
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-white/[0.14] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 hover:text-white"
                              >
                                <FileText className="h-3 w-3" /> Logs
                              </button>
                              {snap.state === 'building' && (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => void handleCancelSnapshot(snap)}
                                  className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-red-500/35 bg-red-500/10 px-2.5 text-[12px] text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                                >
                                  <XCircle className="h-3 w-3" /> Cancel
                                </button>
                              )}
                              {snap.state === 'ready' && snap.amiId && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openLaunchMachineFromSnapshot(snap)}
                                    className="inline-flex h-7 items-center gap-1 rounded-[3px] bg-[#f2f0ec] px-2.5 text-[12px] font-semibold text-[#060606] hover:bg-white"
                                  >
                                    <Play className="h-3 w-3" /> Launch Machine
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openLaunchWaveFromSnapshot(snap)}
                                    className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-amber-400/35 bg-amber-400/10 px-2.5 text-[12px] font-medium text-amber-200 hover:border-amber-300/60 hover:text-white"
                                  >
                                    <Layers className="h-3 w-3" /> Launch Wave
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ── TAB 6: ENCRYPTED WORKSPACE SECRETS & GIT AUTHOR ────────────────── */}
        {activeTab === 'secrets' && (
          <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Workspace Secrets (Write-Only AES-256-GCM) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-[4px] border border-emerald-500/25 bg-emerald-500/[0.05] px-4 py-3 text-[12.5px] text-[#d7d1c9]">
                <div className="flex items-center gap-2 font-semibold text-emerald-200">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  Write-Only Encrypted Workspace Secrets (AES-256-GCM)
                </div>
                <p className="mt-1 text-[12px] text-[#948d83]">
                  Secret values are encrypted at rest with <code className="text-[#ece7df]">v1</code> authenticated encryption and can never be read back via API or UI. They are injected strictly server-side into Snapshot builds and Cloud GPU sessions, and scrubbed from all logs.
                </p>
              </div>

              <form onSubmit={handleSaveSecret} className="rounded-[4px] border border-white/[0.09] bg-[#0d0d0d] p-4 space-y-3">
                <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">Add or Rotate Secret</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#948d83]">Secret Key (uppercase)</label>
                    <input
                      type="text"
                      required
                      value={secretName}
                      onChange={(e) => setSecretName(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                      placeholder="GH_PAT, R2_TOKEN, EPIC_KEY"
                      maxLength={64}
                      className="mt-1 h-8 w-full rounded-[3px] border border-white/[0.12] bg-[#060606] px-2.5 font-mono text-[12.5px] text-white outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#948d83]">Secret Value (write-only)</label>
                    <input
                      ref={secretValueInputRef}
                      type="password"
                      required
                      autoComplete="new-password"
                      value={secretValue}
                      onChange={(e) => setSecretValue(e.target.value)}
                      placeholder="Paste secret value — never displayed again"
                      className="mt-1 h-8 w-full rounded-[3px] border border-white/[0.12] bg-[#060606] px-2.5 font-mono text-[12.5px] text-white outline-none focus:border-white/30"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[11.5px] font-medium text-[#948d83]">Description (optional)</label>
                    <input
                      type="text"
                      value={secretDesc}
                      onChange={(e) => setSecretDesc(e.target.value)}
                      placeholder="e.g. GitHub PAT for private UE5 repository clone"
                      maxLength={240}
                      className="mt-1 h-8 w-full rounded-[3px] border border-white/[0.12] bg-[#060606] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyId === 'save-secret' || !secretName.trim() || !secretValue}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    {busyId === 'save-secret' ? 'Encrypting...' : 'Save Secret'}
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-[4px] border border-white/[0.09] bg-[#0d0d0d]">
                <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#131313] px-4 py-2.5">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#b6afa5]">
                    Stored Workspace Secrets ({secrets.length})
                  </span>
                  <span className="text-[11px] text-[#756f66]">Metadata only · values hidden</span>
                </div>
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11.5px] font-medium text-[#827b71]">
                      <th className="px-4 py-2.5">Key</th>
                      <th className="px-4 py-2.5">Description</th>
                      <th className="px-4 py-2.5">Updated</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {secrets.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-[#827b71]">
                          No secrets configured for this workspace yet.
                        </td>
                      </tr>
                    ) : (
                      secrets.map((sec) => (
                        <tr key={sec.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-2.5 font-mono font-medium text-white">{sec.name}</td>
                          <td className="px-4 py-2.5 text-[#948d83]">{sec.description || '—'}</td>
                          <td className="px-4 py-2.5 text-[#756f66] tabular-nums">{fmtRelative(sec.updatedAt)}</td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSecretName(sec.name);
                                  setSecretDesc(sec.description || '');
                                  setSecretValue('');
                                  secretValueInputRef.current?.focus();
                                }}
                                className="inline-flex h-7 items-center rounded-[3px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30 hover:text-white"
                              >
                                Rotate
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `sec-${sec.name}`}
                                onClick={() => void handleDeleteSecret(sec)}
                                className="inline-flex h-7 items-center rounded-[3px] border border-red-500/35 bg-red-500/10 px-2 text-[12px] text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                                aria-label={`Delete secret ${sec.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Account-Level Git Author Identity */}
            <div className="lg:col-span-5 space-y-4">
              <form onSubmit={(e) => void handleSaveGitAuthor(e, false)} className="rounded-[4px] border border-white/[0.09] bg-[#0d0d0d] p-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
                      <GitCommitHorizontal className="h-4 w-4 text-[#948d83]" />
                      Account Git Author Identity
                    </div>
                    <p className="mt-1 text-[12px] text-[#8d867e]">
                      Injected automatically into <code className="text-[#d7d1c9]">git config --global</code> on every Cloud AWS machine and parallel wave so commits go strictly under your identity.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-[2px] border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10.5px] uppercase tracking-[0.04em] text-[#b6afa5]">
                    {gitAuthor?.custom ? 'Custom' : 'Default'}
                  </span>
                </div>

                {gitAuthor && (
                  <div className="rounded-[3px] border border-white/[0.08] bg-[#080808] px-3 py-2.5 font-mono text-[12px] text-[#ece7df]">
                    <div className="text-[10.5px] uppercase tracking-[0.05em] text-[#756f66]">Effective Commit Identity</div>
                    <div className="mt-1 truncate">
                      {gitAuthor.name || '—'} &lt;{gitAuthor.email || '—'}&gt;
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#948d83]">user.name</label>
                    <input
                      type="text"
                      value={gitNameInput}
                      onChange={(e) => setGitNameInput(e.target.value)}
                      placeholder={gitAuthor?.fallbackName || 'Your Name'}
                      maxLength={120}
                      className="mt-1 h-8 w-full rounded-[3px] border border-white/[0.12] bg-[#060606] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#948d83]">user.email</label>
                    <input
                      type="email"
                      value={gitEmailInput}
                      onChange={(e) => setGitEmailInput(e.target.value)}
                      placeholder={gitAuthor?.fallbackEmail || 'you@example.com'}
                      maxLength={160}
                      className="mt-1 h-8 w-full rounded-[3px] border border-white/[0.12] bg-[#060606] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {gitAuthor?.custom ? (
                    <button
                      type="button"
                      disabled={busyId === 'save-git-author'}
                      onClick={(e) => void handleSaveGitAuthor(e, true)}
                      className="inline-flex h-8 items-center rounded-[4px] border border-white/[0.12] px-3 text-[12px] text-[#b6afa5] hover:border-white/25 hover:text-white disabled:opacity-50"
                    >
                      Reset to Default
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#69635b]">Using XENO account profile</span>
                  )}
                  <button
                    type="submit"
                    disabled={busyId === 'save-git-author'}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-3.5 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {busyId === 'save-git-author' ? 'Saving...' : 'Save Git Author'}
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}
      </main>

      {/* ── MODAL: NEW MACHINE ───────────────────────────────────────────────── */}
      {showNewMachine && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateMachine}
            className="w-full max-w-[520px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-white">New Compute Machine</h2>
              <button type="button" onClick={() => setShowNewMachine(false)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Machine name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. UE5 Build Box or Agent GPU"
                  className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none focus:border-white/30"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setNewTier('cloud')}
                  className={`rounded-[4px] border px-3 py-2 text-left text-[12px] ${
                    newTier === 'cloud' ? 'border-white/40 bg-white/[0.07] text-white' : 'border-white/10 text-[#8d867e]'
                  }`}
                >
                  <div className="font-semibold">Cloud CPU/GPU</div>
                  <div className="text-[11px] opacity-75">Managed tiers</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewTier('byo')}
                  className={`rounded-[4px] border px-3 py-2 text-left text-[12px] ${
                    newTier === 'byo' ? 'border-white/40 bg-white/[0.07] text-white' : 'border-white/10 text-[#8d867e]'
                  }`}
                >
                  <div className="font-semibold">My BYO GPU</div>
                  <div className="text-[11px] text-emerald-300">0 credits/hr</div>
                </button>
                <button
                  type="button"
                  onClick={() => { setShowNewMachine(false); setTab('marketplace'); }}
                  className="rounded-[4px] border border-white/10 px-3 py-2 text-left text-[12px] text-[#8d867e] hover:border-white/25 hover:text-white"
                >
                  <div className="font-semibold">Community Pool</div>
                  <div className="text-[11px] opacity-75">Rent GPUs →</div>
                </button>
              </div>

              {newTier === 'cloud' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#b6afa5]">Size</label>
                    <select
                      value={newSize}
                      onChange={(e) => {
                        const next = e.target.value;
                        setNewSize(next);
                        if (next === 'win-cpu') setNewOs('windows');
                      }}
                      className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none focus:border-white/30"
                    >
                      {cloudSizes.map((s) => (
                        <option key={s.size} value={s.size}>
                          {s.driver === 'gpu-pool' ? '[AWS Spot] ' : '[Cloud] '}
                          {s.size} — {s.vcpus} vCPU · {s.memoryGb} GB RAM · {s.diskGb} GB disk{s.gpuModel ? ` · ${s.gpuModel} (${s.gpuVramGb} GB)` : ''} · {s.priced ? `${fmtCredits(s.creditsPerHour)}/hr` : 'unpriced'}
                        </option>
                      ))}
                    </select>
                  </div>
                  {sizeByKey.get(newSize)?.driver === 'gpu-pool' && (
                    <div className="space-y-2.5 rounded-[4px] border border-amber-400/25 bg-amber-400/[0.06] p-3">
                      <div className="flex items-center justify-between text-[11.5px] text-amber-200">
                        <span className="font-semibold">Cloud AWS Spot Studio / GPU VM</span>
                        <span>150 GB NVMe · Auto-idle terminate</span>
                      </div>
                      {readySnapshots.length > 0 && (
                        <div>
                          <label className="block text-[11.5px] text-[#b6afa5]">Prebaked Snapshot / AMI (optional)</label>
                          <select
                            value={newSnapshotId}
                            onChange={(e) => {
                              const sid = e.target.value;
                              setNewSnapshotId(sid);
                              const snap = readySnapshots.find((s) => s.snapshotId === sid);
                              if (snap?.os) setNewOs(snap.os);
                              if (snap?.size) setNewSize(snap.size);
                            }}
                            className="mt-1 h-8 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                          >
                            <option value="">Base OS AMI (default)</option>
                            {readySnapshots.map((s) => (
                              <option key={s.snapshotId} value={s.snapshotId}>
                                {s.blueprintName || s.snapshotId} · {s.amiId}
                                {s.freeGiB != null ? ` (${s.freeGiB} GiB free)` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-[11.5px] text-[#b6afa5]">Volume label (optional)</label>
                          <input
                            type="text"
                            value={newVolume}
                            onChange={(e) => setNewVolume(e.target.value)}
                            placeholder="e.g. Frontier-Island"
                            maxLength={120}
                            className="mt-1 h-8 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                          />
                        </div>
                        <div>
                          <label className="block text-[11.5px] text-[#b6afa5]">Volume pack URL (optional)</label>
                          <input
                            type="url"
                            value={newVolumePackUrl}
                            onChange={(e) => setNewVolumePackUrl(e.target.value)}
                            placeholder="https://..."
                            className="mt-1 h-8 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-2.5 text-[12.5px] text-white outline-none focus:border-white/30"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Workspace BYO GPU Node</label>
                  {onlineNodes.length === 0 ? (
                    <div className="mt-1.5 rounded-[4px] border border-amber-400/30 bg-amber-400/10 p-3 text-[12px] text-amber-200">
                      No online BYO nodes in this workspace yet.{' '}
                      <button
                        type="button"
                        onClick={() => { setShowNewMachine(false); openWizard(); }}
                        className="underline font-semibold"
                      >
                        Add a GPU node first
                      </button>
                    </div>
                  ) : (
                    <select
                      value={newNodeId}
                      onChange={(e) => setNewNodeId(e.target.value)}
                      className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none focus:border-white/30"
                    >
                      {onlineNodes.map((n) => (
                        <option key={n.nodeId} value={n.nodeId}>
                          {n.label} ({n.nodeId.slice(0, 12)}…)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">OS</label>
                  <select
                    value={newOs}
                    onChange={(e) => setNewOs(e.target.value as 'linux' | 'windows')}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    <option value="windows">Windows Server 2022</option>
                    <option value="linux">Linux</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Idle auto-stop</label>
                  <select
                    value={newIdle}
                    onChange={(e) => setNewIdle(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    {IDLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setShowNewMachine(false)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5] hover:text-white">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'create-machine' || (newTier === 'byo' && onlineNodes.length === 0)}
                className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
              >
                {busyId === 'create-machine' ? 'Creating...' : 'Create Machine'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: LAUNCH CLOUD AWS WAVE (1..12 VMs) ─────────────────────────── */}
      {showWaveModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form onSubmit={handleLaunchWave} className="w-full max-w-[560px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div>
                <h2 className="text-[14px] font-semibold text-white">Launch Cloud AWS Wave</h2>
                <p className="mt-0.5 text-[11.5px] text-[#827b71]">Launch 1 to 12 isolated AWS EC2 Spot VMs in parallel under workspace caps.</p>
              </div>
              <button type="button" onClick={() => setShowWaveModal(false)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">AWS Spot Size</label>
                  <select
                    value={waveSize}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWaveSize(next);
                      if (next === 'win-cpu') setWaveOs('windows');
                    }}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    {(awsPoolSizes.length > 0 ? awsPoolSizes : cloudSizes).map((s) => (
                      <option key={s.size} value={s.size}>
                        {s.size} — {s.vcpus} vCPU · {s.memoryGb} GB{s.gpuModel ? ` · ${s.gpuModel}` : ''} · {s.priced ? `${fmtCredits(s.creditsPerHour)}/hr` : 'unpriced'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">OS Image</label>
                  <select
                    value={waveOs}
                    onChange={(e) => setWaveOs(e.target.value as 'linux' | 'windows')}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    <option value="windows">Windows Server 2022 (Prebaked Studio)</option>
                    <option value="linux">Linux</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">VM Count (1–12)</label>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={waveCount}
                      onChange={(e) => setWaveCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                      className="h-9 w-20 rounded-[4px] border border-white/[0.12] bg-[#080808] px-2.5 text-[13px] tabular-nums text-white outline-none"
                    />
                    {[1, 4, 8, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setWaveCount(n)}
                        className={`h-9 flex-1 rounded-[4px] border text-[12px] font-medium tabular-nums ${
                          waveCount === n ? 'border-amber-400/50 bg-amber-400/15 text-amber-200' : 'border-white/10 bg-[#141414] text-[#8d867e] hover:text-white'
                        }`}
                      >
                        {n}×
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Idle auto-terminate</label>
                  <select
                    value={waveIdle}
                    onChange={(e) => setWaveIdle(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    <option value="15">15m idle (recommended)</option>
                    <option value="30">30m idle</option>
                    <option value="60">60m idle</option>
                    <option value="120">120m idle</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Volume names (optional, one per line or comma-separated)</label>
                <textarea
                  rows={2}
                  value={waveVolumesText}
                  onChange={(e) => setWaveVolumesText(e.target.value)}
                  placeholder="Volume-01, Volume-02, Volume-03..."
                  className="mt-1.5 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 py-2 text-[12.5px] text-white placeholder-[#69635b] outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Prebaked Snapshot / AMI (optional)</label>
                <select
                  value={waveSnapshotId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    setWaveSnapshotId(sid);
                    const snap = readySnapshots.find((s) => s.snapshotId === sid);
                    if (snap?.os) setWaveOs(snap.os);
                    if (snap?.size) setWaveSize(snap.size);
                  }}
                  className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[12.5px] text-white outline-none"
                >
                  <option value="">Base OS AMI (default)</option>
                  {readySnapshots.map((s) => (
                    <option key={s.snapshotId} value={s.snapshotId}>
                      {s.blueprintName || s.snapshotId} · {s.amiId}
                      {s.freeGiB != null ? ` (${s.freeGiB} GiB free)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Shared Volume Pack URL (optional https://)</label>
                <input
                  type="url"
                  value={wavePackUrl}
                  onChange={(e) => setWavePackUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[12.5px] text-white placeholder-[#69635b] outline-none"
                />
              </div>

              {(() => {
                const desc = sizeByKey.get(waveSize);
                const estCr = desc?.priced && desc.creditsPerHour != null ? desc.creditsPerHour * waveCount : null;
                return (
                  <div className="flex items-center justify-between rounded-[4px] border border-white/[0.09] bg-[#141414] px-3 py-2 text-[12px]">
                    <span className="text-[#948d83]">
                      {waveCount} × <strong className="text-white">{waveSize}</strong> ({waveOs === 'windows' ? 'Windows Server 2022' : 'Linux'})
                    </span>
                    <span className="tabular-nums font-semibold text-white">
                      {estCr != null ? `Est. ${fmtCredits(estCr)}/hr` : 'Unpriced (staff rate required)'}
                    </span>
                  </div>
                );
              })()}

              {waveLastResult && (
                <div className="max-h-[160px] space-y-1.5 overflow-y-auto rounded-[4px] border border-white/[0.10] bg-[#080808] p-2.5 text-[11.5px]">
                  <div className="font-medium text-[#ece7df]">
                    Wave result: {waveLastResult.launchedCount} launched · {waveLastResult.failedCount} failed
                  </div>
                  {waveLastResult.results.map((r) => (
                    <div key={r.machineId} className="flex items-center justify-between gap-2 font-mono">
                      <span className="truncate text-[#b6afa5]">{r.volume || r.machineId}</span>
                      <span className={r.ok ? 'text-emerald-300' : 'text-red-300'}>
                        {r.ok ? `running (${r.vm?.instanceType || 'ok'})` : `${r.code || 'failed'}: ${r.error || ''}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setShowWaveModal(false)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5] hover:text-white">
                Close
              </button>
              <button
                type="submit"
                disabled={busyId === 'launch-wave'}
                className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5" />
                {busyId === 'launch-wave' ? 'Launching Wave...' : `Launch ${waveCount} VM${waveCount === 1 ? '' : 's'}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: SNAPSHOT LIVE BUILD LOG ───────────────────────────────────── */}
      {snapLogTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[85vh] w-full max-w-[820px] flex-col rounded-[4px] border border-white/[0.14] bg-[#0c0c0c] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-[14px] font-semibold text-white">
                    Snapshot Build · {snapLogTarget.blueprintName || snapLogTarget.snapshotId}
                  </h2>
                  <StateBadge state={snapLogTarget.state} />
                  {snapLogTarget.stage && snapLogTarget.stage !== snapLogTarget.state && (
                    <span className="rounded-[2px] border border-white/[0.10] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10.5px] text-[#b6afa5]">
                      {snapLogTarget.stage}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#827b71]">
                  <span>{snapLogTarget.snapshotId}</span>
                  {snapLogTarget.amiId && <><span>·</span><span className="text-emerald-300">{snapLogTarget.amiId}</span></>}
                  {snapLogTarget.freeGiB != null && <><span>·</span><span>{snapLogTarget.freeGiB} GiB free</span></>}
                  {snapLogData?.bytes != null && <><span>·</span><span>{fmtBytes(snapLogData.bytes)}</span></>}
                  {snapLogData?.updatedAt && <><span>·</span><span>updated {fmtRelative(snapLogData.updatedAt)}</span></>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {snapLogTarget.state === 'building' && (
                  <>
                    <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#948d83]">
                      <input
                        type="checkbox"
                        checked={snapLogAutoPoll}
                        onChange={(e) => setSnapLogAutoPoll(e.target.checked)}
                        className="accent-emerald-400"
                      />
                      Live (3s)
                    </label>
                    <button
                      type="button"
                      disabled={busyId === snapLogTarget.snapshotId}
                      onClick={() => void handleCancelSnapshot(snapLogTarget)}
                      className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-red-500/35 bg-red-500/10 px-2.5 text-[12px] text-red-300 hover:bg-red-500/20"
                    >
                      <XCircle className="h-3 w-3" /> Cancel Build
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void fetchSnapshotLog(snapLogTarget, false)}
                  disabled={snapLogLoading}
                  className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30"
                >
                  <RefreshCw className={`h-3 w-3 ${snapLogLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                {snapLogData?.log && (
                  <button
                    type="button"
                    onClick={() => copyText('snaplog', snapLogData.log)}
                    className="inline-flex h-7 items-center gap-1 rounded-[3px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30"
                  >
                    {copiedCmd === 'snaplog' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                )}
                <button type="button" onClick={() => setSnapLogTarget(null)} className="text-[#827b71] hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#060606] p-4 font-mono text-[11.5px] leading-relaxed text-[#d7d1c9]">
              {snapLogError ? (
                <div className="text-red-300">{snapLogError}</div>
              ) : snapLogLoading && !snapLogData ? (
                <div className="text-[#827b71]">Loading snapshot build transcript...</div>
              ) : snapLogData?.available ? (
                <pre className="whitespace-pre-wrap break-words">{snapLogData.log || '(empty log)'}</pre>
              ) : (
                <div className="text-[#827b71]">
                  Waiting for builder EC2 instance to stream its first secret-scrubbed log upload for {snapLogTarget.snapshotId}...
                </div>
              )}
            </div>
            {snapLogTarget.state === 'ready' && snapLogTarget.amiId && (
              <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] bg-[#111111] px-5 py-3">
                <button
                  type="button"
                  onClick={() => {
                    const s = snapLogTarget;
                    setSnapLogTarget(null);
                    openLaunchWaveFromSnapshot(s);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-amber-400/35 bg-amber-400/10 px-3 text-[12px] font-medium text-amber-200 hover:border-amber-300/60"
                >
                  <Layers className="h-3.5 w-3.5" /> Launch Wave
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const s = snapLogTarget;
                    setSnapLogTarget(null);
                    openLaunchMachineFromSnapshot(s);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[3px] bg-[#f2f0ec] px-3.5 text-[12px] font-semibold text-[#060606] hover:bg-white"
                >
                  <Play className="h-3.5 w-3.5" /> Launch Machine from Snapshot
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL: LIVE CLOUD BOOT LOG VIEWER ────────────────────────────────── */}
      {bootLogTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[85vh] w-full max-w-[780px] flex-col rounded-[6px] border border-white/[0.14] bg-[#0c0c0c] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-[14px] font-semibold text-white">Boot Log · {bootLogTarget.name}</h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#827b71]">
                  <span>{bootLogTarget.id}</span>
                  <span>·</span>
                  <span>{bootLogTarget.size}</span>
                  {bootLogData?.bytes != null && <><span>·</span><span>{fmtBytes(bootLogData.bytes)}</span></>}
                  {bootLogData?.updatedAt && <><span>·</span><span>updated {fmtRelative(bootLogData.updatedAt)}</span></>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#948d83]">
                  <input
                    type="checkbox"
                    checked={bootLogAutoPoll}
                    onChange={(e) => setBootLogAutoPoll(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  Live (4s)
                </label>
                <button
                  type="button"
                  onClick={() => void fetchBootLog(bootLogTarget, false)}
                  disabled={bootLogLoading}
                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30"
                >
                  <RefreshCw className={`h-3 w-3 ${bootLogLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                {bootLogData?.log && (
                  <button
                    type="button"
                    onClick={() => copyText('bootlog', bootLogData.log)}
                    className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12px] text-[#d7d1c9] hover:border-white/30"
                  >
                    {copiedCmd === 'bootlog' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                )}
                <button type="button" onClick={() => setBootLogTarget(null)} className="text-[#827b71] hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#060606] p-4 font-mono text-[11.5px] leading-relaxed text-[#d7d1c9]">
              {bootLogError ? (
                <div className="text-red-300">{bootLogError}</div>
              ) : bootLogLoading && !bootLogData ? (
                <div className="text-[#827b71]">Loading boot log...</div>
              ) : bootLogData?.available ? (
                <pre className="whitespace-pre-wrap break-words">{bootLogData.log || '(empty log)'}</pre>
              ) : (
                <div className="text-[#827b71]">
                  No boot log uploaded yet for {bootLogTarget.id}. AWS EC2 instances upload C:\xeno-boot.log automatically as bootstrap completes.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: 60 FPS LIVE SCREEN ────────────────────────────────────────── */}
      {liveScreenTarget && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-[2px]"
          onClick={(e) => { if (e.target === e.currentTarget) setLiveScreenTarget(null); }}
        >
          <div className="flex h-[86vh] max-h-[860px] w-[94vw] max-w-[1320px] flex-col overflow-hidden rounded-[4px] border border-white/[0.14] bg-[#0b0d10]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#10141a] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Monitor className="h-4 w-4 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <h2 className="truncate text-[13.5px] font-semibold text-white">
                    Live Screen · {liveScreenTarget.name}
                  </h2>
                  <p className="truncate font-mono text-[11px] text-[#8d867e]">
                    {liveScreenTarget.id} · {liveScreenTarget.size} · {liveScreenTarget.os === 'windows' ? 'Windows' : (liveScreenTarget.os || 'linux')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveScreenTarget(null)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] border border-white/[0.12] bg-[#161b23] text-[#a3a3a3] hover:border-white/30 hover:text-white"
                aria-label="Close Live Screen"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div ref={liveScreenHostRef} className="flex min-h-0 flex-1 flex-col bg-[#050709] p-2" />
          </div>
        </div>
      )}

      {/* ── MODAL: ESCALATE TO GPU ───────────────────────────────────────────── */}
      {escalateTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form onSubmit={handleEscalate} className="w-full max-w-[460px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-white">Escalate {escalateTarget.name} to GPU</h2>
              <button type="button" onClick={() => setEscalateTarget(null)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-[13px]">
              <p className="text-[12.5px] text-[#948d83]">
                Atomically saves your running home directory, boots the GPU target, restores your files, and stops the CPU source once healthy.
              </p>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Target GPU tier</label>
                <select
                  value={escSize}
                  onChange={(e) => setEscSize(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                >
                  {sizes.filter((s) => s.gpuModel || s.size === 'byo').map((s) => (
                    <option key={s.size} value={s.size}>
                      {s.size === 'byo' ? 'My Workspace BYO GPU (0 cr/hr)' : `${s.size} — ${s.gpuModel} (${s.gpuVramGb} GB)`}
                    </option>
                  ))}
                </select>
              </div>
              {escSize === 'byo' && (
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Target BYO Node</label>
                  <select
                    value={escNodeId}
                    onChange={(e) => setEscNodeId(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  >
                    {onlineNodes.map((n) => <option key={n.nodeId} value={n.nodeId}>{n.label}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setEscalateTarget(null)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5]">Cancel</button>
              <button type="submit" disabled={busyId === escalateTarget.id || (escSize === 'byo' && onlineNodes.length === 0)} className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50">
                Escalate Now
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: WORKSPACE CAPS ────────────────────────────────────────────── */}
      {showCapsModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form onSubmit={handleSaveCaps} className="w-full max-w-[440px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-white">Workspace Compute Caps</h2>
              <button type="button" onClick={() => setShowCapsModal(false)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              <p className="text-[12px] text-[#8d867e]">
                Leave any field blank to remove that limit. Caps refuse new starts or larger sizes without silently killing active work.
              </p>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Max concurrent machines</label>
                <input
                  type="number"
                  min={0}
                  value={capMaxMachines}
                  onChange={(e) => setCapMaxMachines(e.target.value)}
                  placeholder="Unlimited"
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Max machine size</label>
                <select
                  value={capMaxSize}
                  onChange={(e) => setCapMaxSize(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                >
                  <option value="">Any size</option>
                  {sizes.map((s) => <option key={s.size} value={s.size}>{s.size}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Monthly compute credit budget</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={capMonthlyCredits}
                  onChange={(e) => setCapMonthlyCredits(e.target.value)}
                  placeholder="Unlimited"
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setShowCapsModal(false)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5]">Cancel</button>
              <button type="submit" disabled={busyId === 'save-caps'} className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white">
                Save Caps
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: RENT & LAUNCH POOL GPU ────────────────────────────────────── */}
      {rentTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form onSubmit={handleRentSubmit} className="w-full max-w-[460px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-white">Rent & Launch Community GPU</h2>
              <button type="button" onClick={() => setRentTarget(null)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div className="rounded-[4px] border border-white/[0.09] bg-[#141414] p-3 text-[12.5px]">
                <div className="font-semibold text-white">{rentTarget.gpus.map((g) => g.name).join(' + ') || rentTarget.label}</div>
                <div className="mt-1 flex flex-wrap gap-2 text-[#948d83]">
                  <span>{rentTarget.totalVramGb} GB VRAM</span>
                  <span>·</span>
                  <span className="text-white font-medium">{fmtCredits(rentTarget.rateCreditsPerHour)}/hr</span>
                  <span>·</span>
                  <span className="text-emerald-300">KVM+VFIO Isolated</span>
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Machine name</label>
                <input
                  type="text"
                  value={rentName}
                  onChange={(e) => setRentName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Idle auto-stop</label>
                <select
                  value={rentIdle}
                  onChange={(e) => setRentIdle(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                >
                  {IDLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <p className="text-[11.5px] text-[#756f66]">
                1 hour ({fmtCredits(rentTarget.rateCreditsPerHour)}) is held on start and settled strictly for the exact seconds used when stopped.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setRentTarget(null)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5]">Cancel</button>
              <button type="submit" disabled={busyId === rentTarget.listingId} className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50">
                {busyId === rentTarget.listingId ? 'Launching...' : 'Rent & Launch'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: EDIT HOST POOL LISTING ────────────────────────────────────── */}
      {poolEditNode && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
          <form onSubmit={handleSavePoolListing} className="w-full max-w-[460px] rounded-[6px] border border-white/[0.14] bg-[#0e0e0e]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <h2 className="text-[14px] font-semibold text-white">Pool Listing · {poolEditNode.label}</h2>
              <button type="button" onClick={() => setPoolEditNode(null)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Pool mode</label>
                <select
                  value={editPoolMode}
                  onChange={(e) => setEditPoolMode(e.target.value as PoolMode)}
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                >
                  <option value="listed">Listed — Accepting public rentals</option>
                  <option value="draining">Draining — Finish active rentals, refuse new ones</option>
                  <option value="paused">Paused — Temporarily hidden from marketplace</option>
                  <option value="private">Private — Workspace only (0 cr/hr)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Hourly rate (credits/hr)</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    step="0.5"
                    required
                    value={editRate}
                    onChange={(e) => setEditRate(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#b6afa5]">Max session (hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    required
                    value={editMaxHours}
                    onChange={(e) => setEditMaxHours(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#b6afa5]">Region label</label>
                <input
                  type="text"
                  value={editRegion}
                  onChange={(e) => setEditRegion(e.target.value)}
                  placeholder="e.g. eu-central, us-east"
                  className="mt-1 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#080808] px-3 text-[13px] text-white outline-none"
                />
              </div>
              <div className="rounded-[4px] border border-white/[0.08] bg-[#141414] px-3 py-2 text-[11.5px] text-[#948d83]">
                You earn <strong className="text-emerald-300">{hostSharePct}%</strong> of settled charges ({fmtCredits(Number(editRate || 0) * (hostSharePct / 100))}/hr) in XENO Credits.
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-3">
              <button type="button" onClick={() => setPoolEditNode(null)} className="h-8 rounded-[4px] border border-white/[0.12] px-3 text-[12.5px] text-[#b6afa5]">Cancel</button>
              <button type="submit" disabled={busyId === poolEditNode.nodeId} className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white disabled:opacity-50">
                Save Listing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── SLIDE-OVER WIZARD: + ADD GPU NODE ────────────────────────────────── */}
      {showAddNodeWizard && (
        <div className="fixed inset-0 z-[10000] flex justify-end bg-black/70 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-[540px] flex-col border-l border-white/[0.12] bg-[#0c0c0c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-white">Add GPU Node</h2>
                <p className="mt-0.5 text-[12px] text-[#827b71]">Enroll via outbound WSS in ~60 seconds. No open firewall ports.</p>
              </div>
              <button type="button" onClick={() => setShowAddNodeWizard(false)} className="text-[#827b71] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Step 1: Workspace + Label */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#8d867e]">Workspace</label>
                  <select
                    value={wizardWsId}
                    onChange={(e) => setWizardWsId(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#141414] px-2.5 text-[12.5px] text-white outline-none"
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#8d867e]">Node label</label>
                  <input
                    type="text"
                    value={wizardLabel}
                    onChange={(e) => setWizardLabel(e.target.value)}
                    placeholder="My RTX 4090"
                    className="mt-1.5 h-9 w-full rounded-[4px] border border-white/[0.12] bg-[#141414] px-3 text-[12.5px] text-white outline-none"
                  />
                </div>
              </div>

              {/* Step 2: OS Selector */}
              <div>
                <div className="text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#8d867e]">Host Environment</div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: 'windows', label: 'Windows RTX' },
                      { id: 'linux', label: 'Linux Desktop' },
                      { id: 'vps', label: 'GPU VPS' },
                      { id: 'proxmox', label: 'Proxmox / KVM' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setWizardOs(o.id)}
                      className={`h-8 rounded-[4px] border text-[12px] font-medium ${
                        wizardOs === o.id
                          ? 'border-white/40 bg-white/[0.08] text-white'
                          : 'border-white/[0.10] bg-[#121212] text-[#8d867e] hover:text-white'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Copyable Commands */}
              <div className="space-y-3">
                {wizardOs === 'proxmox' && (
                  <div className="rounded-[4px] border border-amber-400/35 bg-amber-400/10 px-3 py-2.5 text-[12px] text-amber-200">
                    Run this inside an Ubuntu/Linux VM with the GPU passed through via VFIO — never on the Proxmox hypervisor host.
                  </div>
                )}

                <div>
                  <div className="text-[12px] font-medium text-[#d7d1c9]">
                    1. Install the XENO Compute Node CLI {wizardOs === 'windows' ? '(PowerShell)' : '(SHA-256 verified)'}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[4px] border border-white/[0.10] bg-[#060606] px-3 py-2.5 font-mono text-[12px] text-[#d7d1c9]">
                    <span className="flex items-center gap-2 truncate">
                      <Terminal className="h-3.5 w-3.5 shrink-0 text-[#69635b]" />
                      <span className="truncate">{wizardInstallCmd}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('install', wizardInstallCmd)}
                      className="shrink-0 text-[#8d867e] hover:text-white"
                      title="Copy install command"
                    >
                      {copiedCmd === 'install' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[12px] font-medium text-[#d7d1c9]">2. Enroll & connect to {activeWorkspace?.name || 'your workspace'}</div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[4px] border border-white/[0.10] bg-[#060606] px-3 py-2.5 font-mono text-[12px] text-white">
                    <span className="truncate">{wizardJoinCmd}</span>
                    <button
                      type="button"
                      onClick={() => copyText('join', wizardJoinCmd)}
                      className="shrink-0 text-[#8d867e] hover:text-white"
                      title="Copy join command"
                    >
                      {copiedCmd === 'join' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#756f66]">
                    Opens browser device sign-in ({user?.email || 'your XENO account'}), probes GPUs & NVENC codecs, generates an Ed25519 node keypair, and connects outbound WSS.
                  </p>
                </div>

                {(wizardOs === 'proxmox' || wizardOs === 'vps' || wizardOs === 'linux') && (
                  <div className="rounded-[4px] border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                    <div className="text-[12px] font-medium text-emerald-200">Optional: Qualify for Public Rental Pool (earn {hostSharePct}%)</div>
                    <p className="mt-1 text-[11.5px] text-[#b6afa5]">
                      Verify Linux KVM + IOMMU + VFIO PCI passthrough, then list right from Host Earnings or CLI:
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-[4px] border border-white/10 bg-[#060606] px-2.5 py-2 font-mono text-[11.5px] text-[#ece7df]">
                      <span className="truncate">xeno-compute-node qualify &amp;&amp; xeno-compute-node pool list --rate 80</span>
                      <button
                        type="button"
                        onClick={() => copyText('qualify', 'xeno-compute-node qualify && xeno-compute-node pool list --rate 80')}
                        className="shrink-0 text-[#8d867e] hover:text-white"
                      >
                        {copiedCmd === 'qualify' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {wizardOs === 'windows' && (
                  <div className="rounded-[4px] border border-white/[0.09] bg-[#141414] p-3 text-[12px] text-[#948d83]">
                    Windows RTX desktops run in <strong className="text-[#ece7df]">Private Workspace mode (0 credits/hr)</strong> with GPU-direct DXGI + NVENC display streaming. They are never listed on the public rental pool.
                  </div>
                )}
              </div>

              {/* Step 4: Live Online Polling Status */}
              <div className={`rounded-[4px] border p-3.5 text-[12.5px] ${
                wizardDetectedNode
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-white/[0.09] bg-[#121212] text-[#948d83]'
              }`}>
                {wizardDetectedNode ? (
                  <div className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                    <div>
                      <div className="font-semibold text-white">Node online: {wizardDetectedNode.label}</div>
                      <div className="text-[11.5px] text-emerald-200/85">Detected automatically — ready for machines right now.</div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#8d867e]" />
                    <span>Listening for new online node in this workspace (polling every 3s)...</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.08] px-5 py-3">
              <Link to="/docs/compute/byo-gpu-nodes" className="inline-flex items-center gap-1 text-[12px] text-[#8d867e] hover:text-white">
                Full setup guide <ExternalLink className="h-3 w-3" />
              </Link>
              <button
                type="button"
                onClick={() => setShowAddNodeWizard(false)}
                className="h-8 rounded-[4px] bg-[#f2f0ec] px-4 text-[12.5px] font-semibold text-[#060606] hover:bg-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
