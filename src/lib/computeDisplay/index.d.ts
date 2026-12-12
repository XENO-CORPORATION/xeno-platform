export interface DisplayMonitorInfo {
  index: number;
  name?: string;
  width: number;
  height: number;
  primary?: boolean;
}

export interface ControlLease {
  holder: 'agent' | 'human';
  holder_user_id: string | null;
  lease_epoch: number;
}

export interface AgentOverlay {
  cursor?: { x: number; y: number; visible?: boolean };
  boundingBox?: { x: number; y: number; w: number; h: number };
  action?: { label?: string; kind?: string };
}

export interface DisplayHello {
  type: 'hello';
  width?: number;
  height?: number;
  zeroCopy?: boolean;
  captureMode?: string | null;
  displayState?: string;
  monitors?: DisplayMonitorInfo[];
  controlLease?: ControlLease;
}

export interface DisplayState {
  status: 'disconnected' | 'connecting' | 'connected' | 'streaming';
  displayState: string;
  zeroCopy: boolean;
  captureMode: string | null;
  reason: string | null;
}

export interface DisplayStats {
  width: number;
  height: number;
  codec: string;
  zeroCopy: boolean;
  rxFps: number;
  decodedFps: number;
  hostFps: number;
  targetFps: number;
  hostEncodeMs: number;
  rttMs: number | null;
  rxKbps: number;
  bitrateKbps: number;
  droppedClientFrames: number;
  droppedHostFrames: number;
  totalDecodedFrames: number;
  decodeQueueSize: number;
}

export interface DisplayViewerOptions {
  url?: string;
  ticket?: string | null;
  getTicket?: () => Promise<string | { url?: string; ticket: string }>;
  userId?: string;
  autoClaimOnInteract?: boolean;
  autoReconnect?: boolean;
  codec?: string | null;
  fps?: number;
  bitrateKbps?: number;
  monitor?: number | null;
  constantFps?: boolean;
  onState?: (state: DisplayState) => void;
  onStats?: (stats: DisplayStats) => void;
  onLease?: (lease: ControlLease) => void;
  onOverlay?: (overlay: AgentOverlay) => void;
  onHello?: (hello: DisplayHello) => void;
  onError?: (err: Error) => void;
}

export declare class ComputeDisplayClient {
  url: string;
  ticket: string | null;
  status: DisplayState['status'];
  lease: ControlLease;
  constructor(opts: DisplayViewerOptions & { canvas: HTMLCanvasElement; overlayCanvas?: HTMLCanvasElement | null });
  connect(): Promise<void>;
  disconnect(): void;
  configure(opts?: { codec?: string | null; fps?: number | null; bitrateKbps?: number | null; monitor?: number | null; constantFps?: boolean | null }): boolean;
  requestKeyframe(): boolean;
  claimLease(userId?: string): boolean;
  releaseLease(): boolean;
  toggleControl(): boolean;
  sendInput(event: Record<string, unknown>): boolean;
  sendAgentOverlay(overlay: AgentOverlay): boolean;
  attachInputListeners(element: HTMLElement): () => void;
}

export interface DisplayViewerHandle {
  client: ComputeDisplayClient;
  destroy: () => void;
}

export declare function mountComputeDisplayViewer(
  container: HTMLElement,
  options: DisplayViewerOptions,
): DisplayViewerHandle;
