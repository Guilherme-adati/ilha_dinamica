import { ChildProcess, spawn } from 'child_process';
import { app, screen } from 'electron';
import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import {
  AllowedAppRule,
  AppNotification,
  IslandThemeConfig,
  MediaInfo,
  MonitorDescriptor,
  SimulationPayload,
  SystemRuntimeState,
  TransientPopup
} from '../../src/shared/types';
import { LinuxBridge } from './linuxBridge';

function createSvgAlbumCover(primaryColor: string, secondaryColor: string, title: string): string {
  const safeLetter = (title || 'M').trim().charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${primaryColor}" />
        <stop offset="100%" stop-color="${secondaryColor}" />
      </linearGradient>
    </defs>
    <rect width="240" height="240" rx="44" fill="url(#g)" />
    <circle cx="120" cy="120" r="78" fill="rgba(0,0,0,0.28)" />
    <circle cx="120" cy="120" r="24" fill="rgba(255,255,255,0.22)" />
    <text x="120" y="136" font-family="Segoe UI, Inter, sans-serif" font-weight="800" font-size="48" fill="#ffffff" text-anchor="middle">${safeLetter}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export class OsBridgeManager extends EventEmitter {
  private winProcess: ChildProcess | null = null;
  private linuxBridge: LinuxBridge | null = null;
  private popupTimeout: NodeJS.Timeout | null = null;
  private simulatedMediaTimer: NodeJS.Timeout | null = null;
  private isUsingSimulatedMedia = false;
  private getConfigFn: () => IslandThemeConfig;

  private state: SystemRuntimeState = {
    media: null,
    audio: {
      volume: 65,
      muted: false,
      micMuted: false,
      micVolume: 100
    },
    notifications: [
      {
        id: 'welcome-1',
        appName: 'WhatsApp',
        appId: 'whatsapp',
        sender: 'Ilha Dinâmica Pronta ✨',
        message: 'Passe o mouse para expandir, gire o scroll para volume ou abra o Estúdio (Ctrl+Shift+I).',
        timestamp: Date.now(),
        read: false,
        accentColor: '#25D366'
      }
    ],
    discoveredApps: ['WhatsApp', 'Discord', 'Telegram', 'Slack', 'Spotify'],
    isFullscreen: false,
    islandPaused: false,
    activePopup: null,
    monitors: []
  };

  constructor(getConfigFn: () => IslandThemeConfig) {
    super();
    this.getConfigFn = getConfigFn;
  }

  public start(): void {
    this.refreshMonitors();
    if (process.platform === 'win32') {
      this.startWindowsBridge();
    } else {
      this.startLinuxBridge();
    }
  }

  public stop(): void {
    if (this.popupTimeout) clearTimeout(this.popupTimeout);
    if (this.simulatedMediaTimer) clearInterval(this.simulatedMediaTimer);
    if (this.winProcess) {
      this.winProcess.kill();
      this.winProcess = null;
    }
    if (this.linuxBridge) {
      this.linuxBridge.stop();
      this.linuxBridge = null;
    }
  }

  public refreshMonitors(): MonitorDescriptor[] {
    try {
      const displays = screen.getAllDisplays();
      const primaryId = screen.getPrimaryDisplay().id;
      this.state.monitors = displays.map((d, idx) => ({
        index: idx,
        id: d.id,
        label: `Monitor ${idx + 1} (${d.bounds.width}x${d.bounds.height})${d.id === primaryId ? ' • Principal' : ''}`,
        width: d.bounds.width,
        height: d.bounds.height,
        isPrimary: d.id === primaryId
      }));
    } catch {
      this.state.monitors = [
        { index: 0, id: 1, label: 'Monitor 1 • Principal', width: 1920, height: 1080, isPrimary: true }
      ];
    }
    return this.state.monitors;
  }

  public getState(): SystemRuntimeState {
    return this.state;
  }

  public setIslandPaused(paused: boolean): void {
    this.state.islandPaused = paused;
    this.emitState();
  }

  public toggleIslandPaused(): boolean {
    this.state.islandPaused = !this.state.islandPaused;
    this.emitState();
    return this.state.islandPaused;
  }

  private resolveWinBridgeExecutable(): string | null {
    const candidates = [
      path.join(process.resourcesPath || '', 'bin', 'win', 'WinBridge.exe'),
      path.join(app.getAppPath(), 'resources', 'bin', 'win', 'WinBridge.exe'),
      path.join(process.cwd(), 'resources', 'bin', 'win', 'WinBridge.exe')
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  private startWindowsBridge(): void {
    const exePath = this.resolveWinBridgeExecutable();
    if (!exePath) {
      return;
    }

    try {
      this.winProcess = spawn(exePath, [], {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true
      });

      if (this.winProcess.stdout) {
        const rl = readline.createInterface({ input: this.winProcess.stdout });
        rl.on('line', (line) => {
          this.handleWinBridgeLine(line);
        });
      }

      this.winProcess.on('exit', () => {
        this.winProcess = null;
      });
    } catch {
      // Fallback safely if native bridge fails to spawn
    }
  }

  private handleWinBridgeLine(line: string): void {
    try {
      const data = JSON.parse(line);
      switch (data.type) {
        case 'audio': {
          const prevVol = this.state.audio.volume;
          const prevMuted = this.state.audio.muted;
          const prevMicMuted = this.state.audio.micMuted;

          this.state.audio = {
            volume: typeof data.volume === 'number' ? data.volume : prevVol,
            muted: Boolean(data.muted),
            micMuted: Boolean(data.micMuted),
            micVolume: typeof data.micVolume === 'number' ? data.micVolume : 100
          };

          const cfg = this.getConfigFn();
          if (data.systemMicChanged && this.state.audio.micMuted !== prevMicMuted) {
            this.triggerPopup({
              type: 'mic',
              micMuted: this.state.audio.micMuted,
              expiresAt: Date.now() + 2600
            }, 2600);
          } else if (
            data.systemVolumeChanged &&
            cfg.behavior.showVolumeOsdOnSystemChange &&
            (this.state.audio.volume !== prevVol || this.state.audio.muted !== prevMuted)
          ) {
            this.triggerPopup({
              type: 'volume',
              volume: this.state.audio.volume,
              muted: this.state.audio.muted,
              expiresAt: Date.now() + 2200
            }, 2200);
          }
          this.emitState();
          break;
        }

        case 'media': {
          if (data.media) {
            this.isUsingSimulatedMedia = false;
            this.state.media = data.media as MediaInfo;
          } else if (!this.isUsingSimulatedMedia) {
            this.state.media = null;
          }
          this.emitState();
          break;
        }

        case 'notification': {
          this.handleIncomingNotification({
            id: data.id || `notif-${Date.now()}`,
            appName: data.appName || 'Aplicativo',
            appId: data.appId || 'app',
            sender: data.sender || data.appName || 'Mensagem',
            message: data.message || '',
            timestamp: data.timestamp || Date.now()
          });
          break;
        }

        case 'fullscreen': {
          this.state.isFullscreen = Boolean(data.isFullscreen);
          this.state.isMaximized = Boolean(data.isMaximized);
          this.emitState();
          break;
        }
      }
    } catch {
      // Ignore malformed JSON lines
    }
  }

  private startLinuxBridge(): void {
    this.linuxBridge = new LinuxBridge();
    this.linuxBridge.on('audio', (data) => {
      this.state.audio = {
        volume: data.volume,
        muted: data.muted,
        micMuted: data.micMuted,
        micVolume: data.micVolume
      };
      const cfg = this.getConfigFn();
      if (data.systemMicChanged) {
        this.triggerPopup({
          type: 'mic',
          micMuted: this.state.audio.micMuted,
          expiresAt: Date.now() + 2600
        }, 2600);
      } else if (data.systemVolumeChanged && cfg.behavior.showVolumeOsdOnSystemChange) {
        this.triggerPopup({
          type: 'volume',
          volume: this.state.audio.volume,
          muted: this.state.audio.muted,
          expiresAt: Date.now() + 2200
        }, 2200);
      }
      this.emitState();
    });

    this.linuxBridge.on('media', (media: MediaInfo | null) => {
      if (media) {
        this.isUsingSimulatedMedia = false;
        this.state.media = media;
      } else if (!this.isUsingSimulatedMedia) {
        this.state.media = null;
      }
      this.emitState();
    });

    this.linuxBridge.on('notification', (notif) => {
      this.handleIncomingNotification(notif);
    });

    this.linuxBridge.on('fullscreen', (payload: { isFullscreen: boolean; isMaximized?: boolean } | boolean) => {
      if (typeof payload === 'boolean') {
        this.state.isFullscreen = payload;
      } else {
        this.state.isFullscreen = Boolean(payload.isFullscreen);
        this.state.isMaximized = Boolean(payload.isMaximized);
      }
      this.emitState();
    });

    this.linuxBridge.start();
  }

  private matchAllowedApp(appName: string, appId: string, sender: string, message: string): AllowedAppRule | null {
    const cfg = this.getConfigFn();
    const haystack = `${appName} ${appId}`.toLowerCase();

    for (const rule of cfg.allowedApps) {
      if (!rule.enabled) continue;
      const matched = rule.matchKeywords.some((kw) => haystack.includes(kw.toLowerCase()));
      if (!matched) continue;

      if (rule.keywordFilter && rule.keywordFilter.trim()) {
        const contentHaystack = `${sender} ${message}`.toLowerCase();
        if (!contentHaystack.includes(rule.keywordFilter.trim().toLowerCase())) {
          return null;
        }
      }
      return rule;
    }
    return null;
  }

  private handleIncomingNotification(raw: {
    id: string;
    appName: string;
    appId: string;
    sender: string;
    message: string;
    timestamp: number;
    forceAllow?: boolean;
    accentColor?: string;
  }): void {
    if (raw.appName && !this.state.discoveredApps.includes(raw.appName)) {
      this.state.discoveredApps = [raw.appName, ...this.state.discoveredApps].slice(0, 30);
    }

    const matchedRule = this.matchAllowedApp(raw.appName, raw.appId, raw.sender, raw.message);
    if (!raw.forceAllow && !matchedRule) {
      this.emitState();
      return;
    }

    const notif: AppNotification = {
      id: raw.id,
      appName: matchedRule?.name || raw.appName,
      appId: raw.appId,
      sender: raw.sender,
      message: raw.message,
      timestamp: raw.timestamp,
      read: false,
      accentColor: raw.accentColor || matchedRule?.accentColor || '#8b5cf6'
    };

    this.state.notifications = [notif, ...this.state.notifications].slice(0, 40);

    const durationMs = Math.max(2, this.getConfigFn().behavior.notificationPopupDurationSec) * 1000;
    this.triggerPopup(
      {
        type: 'notification',
        notification: notif,
        expiresAt: Date.now() + durationMs
      },
      durationMs
    );
    this.emitState();
  }

  private triggerPopup(popup: TransientPopup, durationMs: number): void {
    this.state.activePopup = popup;
    if (this.popupTimeout) {
      clearTimeout(this.popupTimeout);
    }
    this.popupTimeout = setTimeout(() => {
      this.state.activePopup = null;
      this.emitState();
    }, durationMs);
  }

  private sendWinCommand(payload: Record<string, unknown>): void {
    if (this.winProcess && this.winProcess.stdin?.writable) {
      try {
        this.winProcess.stdin.write(JSON.stringify(payload) + '\n');
      } catch {
        // Ignore write error
      }
    }
  }

  public async mediaAction(action: 'play-pause' | 'next' | 'prev' | 'seek', value?: number): Promise<void> {
    if (this.isUsingSimulatedMedia && this.state.media) {
      if (action === 'play-pause') {
        this.state.media.isPlaying = !this.state.media.isPlaying;
      } else if (action === 'next') {
        this.simulateEvent({
          kind: 'media',
          title: 'Starboy (Deluxe Edition)',
          artist: 'The Weeknd, Daft Punk',
          isPlaying: true,
          paletteColor: '#e11d48'
        });
        return;
      } else if (action === 'prev') {
        this.simulateEvent({
          kind: 'media',
          title: 'Midnight City',
          artist: 'M83',
          isPlaying: true,
          paletteColor: '#7c3aed'
        });
        return;
      } else if (action === 'seek' && typeof value === 'number') {
        this.state.media.positionSec = Math.max(0, Math.min(this.state.media.durationSec, value));
      }
      this.emitState();
      return;
    }

    const cmd = `media:${action}`;
    if (process.platform === 'win32') {
      this.sendWinCommand({ cmd, value });
    } else if (this.linuxBridge) {
      await this.linuxBridge.sendCommand(cmd, value);
    }
  }

  public async audioAction(
    action: 'set-volume' | 'adjust-volume' | 'toggle-mute' | 'toggle-mic-mute' | 'set-mic-mute',
    value?: number | boolean
  ): Promise<void> {
    if (action === 'set-volume' || action === 'adjust-volume') {
      const target =
        action === 'set-volume'
          ? Math.max(0, Math.min(100, Number(value)))
          : Math.max(0, Math.min(100, this.state.audio.volume + Number(value)));

      this.state.audio.volume = target;
      if (target > 0) this.state.audio.muted = false;

      this.triggerPopup(
        {
          type: 'volume',
          volume: this.state.audio.volume,
          muted: this.state.audio.muted,
          expiresAt: Date.now() + 1800
        },
        1800
      );
      this.emitState();

      if (process.platform === 'win32') {
        this.sendWinCommand({ cmd: 'audio:set-volume', value: target });
      } else if (this.linuxBridge) {
        await this.linuxBridge.sendCommand('audio:set-volume', target);
      }
      return;
    }

    if (action === 'toggle-mute') {
      const targetMute = !this.state.audio.muted;
      this.state.audio.muted = targetMute;
      this.triggerPopup(
        {
          type: 'volume',
          volume: this.state.audio.volume,
          muted: targetMute,
          expiresAt: Date.now() + 1800
        },
        1800
      );
      this.emitState();

      if (process.platform === 'win32') {
        this.sendWinCommand({ cmd: 'audio:set-mute', value: targetMute });
      } else if (this.linuxBridge) {
        await this.linuxBridge.sendCommand('audio:set-mute', targetMute);
      }
      return;
    }

    if (action === 'toggle-mic-mute' || action === 'set-mic-mute') {
      const targetMicMute =
        action === 'toggle-mic-mute' ? !this.state.audio.micMuted : Boolean(value);
      this.state.audio.micMuted = targetMicMute;

      this.triggerPopup(
        {
          type: 'mic',
          micMuted: targetMicMute,
          expiresAt: Date.now() + 2400
        },
        2400
      );
      this.emitState();

      if (process.platform === 'win32') {
        this.sendWinCommand({ cmd: 'audio:set-mic-mute', value: targetMicMute });
      } else if (this.linuxBridge) {
        await this.linuxBridge.sendCommand('audio:set-mic-mute', targetMicMute);
      }
    }
  }

  public notificationAction(
    action: 'mark-read' | 'mark-all-read' | 'clear-all' | 'dismiss' | 'focus-app',
    id?: string
  ): void {
    if (action === 'mark-read' && id) {
      this.state.notifications = this.state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
    } else if (action === 'mark-all-read') {
      this.state.notifications = this.state.notifications.map((n) => ({ ...n, read: true }));
    } else if (action === 'dismiss' && id) {
      this.state.notifications = this.state.notifications.filter((n) => n.id !== id);
    } else if (action === 'clear-all') {
      this.state.notifications = [];
    } else if (action === 'focus-app' && id) {
      this.state.notifications = this.state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
    }

    if (this.state.activePopup?.type === 'notification') {
      this.state.activePopup = null;
    }
    this.emitState();
  }

  public simulateEvent(payload: SimulationPayload): void {
    if (payload.kind === 'notification') {
      this.handleIncomingNotification({
        id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        appName: payload.appName,
        appId: payload.appName.toLowerCase(),
        sender: payload.sender,
        message: payload.message,
        timestamp: Date.now(),
        forceAllow: true,
        accentColor: payload.accentColor
      });
      return;
    }

    if (payload.kind === 'media') {
      this.isUsingSimulatedMedia = true;
      const primary = payload.paletteColor || '#8b5cf6';
      const secondary = '#0ea5e9';
      this.state.media = {
        title: payload.title,
        artist: payload.artist,
        album: 'Ilha Dinâmica Studio Session',
        appName: 'Spotify',
        isPlaying: payload.isPlaying,
        albumArt: createSvgAlbumCover(primary, secondary, payload.title),
        positionSec: 42,
        durationSec: 214
      };

      if (!this.simulatedMediaTimer) {
        this.simulatedMediaTimer = setInterval(() => {
          if (this.isUsingSimulatedMedia && this.state.media && this.state.media.isPlaying) {
            this.state.media.positionSec =
              (this.state.media.positionSec + 1) % Math.max(1, this.state.media.durationSec);
            this.emitState();
          }
        }, 1000);
      }
      this.emitState();
      return;
    }

    if (payload.kind === 'volume') {
      this.audioAction('set-volume', payload.volume);
      return;
    }

    if (payload.kind === 'mic') {
      this.audioAction('set-mic-mute', payload.micMuted);
    }
  }

  private emitState(): void {
    this.emit('state-changed', this.state);
  }
}
