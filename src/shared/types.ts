export type IslandShapeMode = 'pill' | 'notch' | 'floating-card' | 'bubble';
export type IslandStage = 'hidden' | 'compact' | 'hover' | 'expanded';
export type SpringPreset = 'apple-smooth' | 'bouncy' | 'snappy' | 'custom';
export type WidgetId = 'media' | 'volume' | 'mic' | 'notifications' | 'clock';
export type GhostModePolicy = 'always' | 'maximized-only' | 'off';

export interface MediaInfo {
  title: string;
  artist: string;
  album?: string;
  appName: string;
  isPlaying: boolean;
  albumArt?: string; // data:image/png;base64,... or URL
  positionSec: number;
  durationSec: number;
}

export interface AudioState {
  volume: number; // 0 to 100
  muted: boolean;
  micMuted: boolean;
  micVolume: number; // 0 to 100
}

export interface AppNotification {
  id: string;
  appName: string;
  appId: string;
  sender: string;
  message: string;
  timestamp: number;
  read: boolean;
  accentColor: string;
  category?: 'chat' | 'social' | 'work' | 'system';
}

export interface AllowedAppRule {
  id: string;
  name: string;
  matchKeywords: string[]; // Match against appName or appId case-insensitively
  enabled: boolean;
  accentColor: string;
  keywordFilter?: string; // Optional content/sender keyword filter
}

export interface IslandThemeConfig {
  id: string;
  name: string;
  shape: IslandShapeMode;
  position: {
    monitorIndex: number;
    align: 'center' | 'left' | 'right';
    offsetX: number;
    offsetY: number;
    useCustomPosition?: boolean;
    customX?: number;
    customY?: number;
    lockPosition?: boolean;
    expandUpwards?: boolean;
  };
  dimensions: {
    compactWidth: number;
    compactHeight: number;
    bubbleSize?: number;
    hoverWidth: number;
    hoverHeight: number;
    expandedWidth: number;
    expandedHeight: number;
    borderRadius: number;
  };
  appearance: {
    backgroundColor: string;
    backgroundOpacity: number; // 0.1 to 1.0
    backdropBlurPx: number;
    borderColor: string;
    borderWidth: number;
    accentColor: string;
    useDynamicAlbumColor: boolean;
    glowIntensity: number; // 0 to 1
    textColor: string;
    fontScale: number; // 0.85 to 1.25
  };
  animation: {
    preset: SpringPreset;
    stiffness: number;
    damping: number;
    mass: number;
  };
  behavior: {
    autoHideWhenIdle: boolean;
    hideInFullscreen: boolean;
    launchAtStartup: boolean;
    volumeScrollStep: number;
    showVolumeOsdOnSystemChange: boolean;
    showMicIndicatorInCompact: boolean;
    notificationPopupDurationSec: number;
    privacyModeBlurMessages: boolean;
    micShortcut: string;
    studioShortcut: string;
    ghostMode?: GhostModePolicy;
    ghostOpacity?: number;
    ghostWakeOnAlt?: boolean;
    ghostWakeDelayMs?: number;
    ghostBrightenOnEvents?: boolean;
  };
  widgets: {
    compactLeft: WidgetId;
    compactRight: WidgetId;
    enabledTabs: ('media' | 'notifications' | 'quick-controls')[];
  };
  allowedApps: AllowedAppRule[];
  customCss: string;
}

export interface MonitorDescriptor {
  index: number;
  id: number;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
}

export type TransientPopup =
  | {
      type: 'notification';
      notification: AppNotification;
      expiresAt: number;
    }
  | {
      type: 'volume';
      volume: number;
      muted: boolean;
      expiresAt: number;
    }
  | {
      type: 'mic';
      micMuted: boolean;
      expiresAt: number;
    };

export interface SystemRuntimeState {
  media: MediaInfo | null;
  audio: AudioState;
  notifications: AppNotification[];
  discoveredApps: string[];
  isFullscreen: boolean;
  isMaximized?: boolean;
  islandPaused: boolean;
  activePopup: TransientPopup | null;
  monitors: MonitorDescriptor[];
}

export type SimulationPayload =
  | { kind: 'notification'; appName: string; sender: string; message: string; accentColor?: string }
  | { kind: 'media'; title: string; artist: string; isPlaying: boolean; paletteColor?: string }
  | { kind: 'volume'; volume: number; muted?: boolean }
  | { kind: 'mic'; micMuted: boolean };

export interface IslandBridgeApi {
  getInitialState: () => Promise<{ state: SystemRuntimeState; config: IslandThemeConfig; presets: IslandThemeConfig[] }>;
  onStateUpdate: (callback: (state: SystemRuntimeState) => void) => () => void;
  onConfigUpdate: (callback: (config: IslandThemeConfig) => void) => () => void;
  setIgnoreMouseEvents: (ignore: boolean) => void;
  updateConfig: (partial: Partial<IslandThemeConfig> | IslandThemeConfig) => Promise<IslandThemeConfig>;
  applyPreset: (presetId: string) => Promise<IslandThemeConfig>;
  exportConfigJson: () => Promise<string>;
  importConfigJson: (jsonStr: string) => Promise<IslandThemeConfig>;
  mediaAction: (action: 'play-pause' | 'next' | 'prev' | 'seek', value?: number) => Promise<void>;
  audioAction: (action: 'set-volume' | 'adjust-volume' | 'toggle-mute' | 'toggle-mic-mute' | 'set-mic-mute', value?: number | boolean) => Promise<void>;
  notificationAction: (action: 'mark-read' | 'mark-all-read' | 'clear-all' | 'dismiss' | 'focus-app', id?: string) => Promise<void>;
  simulateEvent: (payload: SimulationPayload) => Promise<void>;
  openSettingsStudio: () => Promise<void>;
  toggleIslandPaused: () => Promise<void>;
  startWindowDrag: () => void;
  endWindowDrag: () => Promise<IslandThemeConfig>;
  resetPosition: () => Promise<IslandThemeConfig>;
}
