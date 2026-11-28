import { ChildProcess, exec, spawn } from 'child_process';
import { EventEmitter } from 'events';
import { AudioState, MediaInfo } from '../../src/shared/types';

function execPromise(cmd: string): Promise<string> {
  return new Promise((resolve) => {
    exec(cmd, { timeout: 2000 }, (err, stdout) => {
      if (err) {
        resolve('');
        return;
      }
      resolve(stdout.trim());
    });
  });
}

export class LinuxBridge extends EventEmitter {
  private pollTimer: NodeJS.Timeout | null = null;
  private dbusMonitor: ChildProcess | null = null;
  private lastAudio: AudioState = { volume: 65, muted: false, micMuted: false, micVolume: 100 };
  private lastMediaJson = '';
  private lastFullscreen = false;

  public start(): void {
    this.pollAll(true);
    this.pollTimer = setInterval(() => {
      this.pollAll(false);
    }, 800);
    this.startNotificationMonitor();
  }

  public stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.dbusMonitor) {
      this.dbusMonitor.kill();
      this.dbusMonitor = null;
    }
  }

  private async pollAll(forceEmit: boolean): Promise<void> {
    await Promise.all([
      this.pollAudio(forceEmit),
      this.pollMedia(forceEmit),
      this.pollFullscreen()
    ]);
  }

  private async pollAudio(forceEmit: boolean): Promise<void> {
    // Support both PipeWire (wpctl) and PulseAudio (pactl)
    const volOut = await execPromise('pactl get-sink-volume @DEFAULT_SINK@');
    const muteOut = await execPromise('pactl get-sink-mute @DEFAULT_SINK@');
    const micMuteOut = await execPromise('pactl get-source-mute @DEFAULT_SOURCE@');

    let volume = this.lastAudio.volume;
    let muted = this.lastAudio.muted;
    let micMuted = this.lastAudio.micMuted;

    const volMatch = volOut.match(/(\d+)%/);
    if (volMatch) {
      volume = Math.min(100, Math.max(0, parseInt(volMatch[1], 10)));
    }
    if (muteOut) {
      muted = muteOut.toLowerCase().includes('yes') || muteOut.toLowerCase().includes('sim');
    }
    if (micMuteOut) {
      micMuted = micMuteOut.toLowerCase().includes('yes') || micMuteOut.toLowerCase().includes('sim');
    }

    const systemVolumeChanged =
      !forceEmit && (volume !== this.lastAudio.volume || muted !== this.lastAudio.muted);
    const systemMicChanged = !forceEmit && micMuted !== this.lastAudio.micMuted;

    if (
      forceEmit ||
      volume !== this.lastAudio.volume ||
      muted !== this.lastAudio.muted ||
      micMuted !== this.lastAudio.micMuted
    ) {
      this.lastAudio = { volume, muted, micMuted, micVolume: 100 };
      this.emit('audio', {
        ...this.lastAudio,
        systemVolumeChanged,
        systemMicChanged
      });
    }
  }

  private async pollMedia(forceEmit: boolean): Promise<void> {
    const status = await execPromise('playerctl status');
    if (!status || status.toLowerCase().includes('no players')) {
      if (forceEmit || this.lastMediaJson !== 'null') {
        this.lastMediaJson = 'null';
        this.emit('media', null);
      }
      return;
    }

    const metaRaw = await execPromise(
      'playerctl metadata --format "{{title}}|||{{artist}}|||{{album}}|||{{playerName}}|||{{mpris:artUrl}}|||{{position}}|||{{mpris:length}}"'
    );
    if (!metaRaw) return;

    const [title, artist, album, appName, artUrl, posUs, lenUs] = metaRaw.split('|||');
    if (!title) return;

    const media: MediaInfo = {
      title: title || 'Faixa Desconhecida',
      artist: artist || '',
      album: album || '',
      appName: appName || 'MPRIS Player',
      isPlaying: status.toLowerCase() === 'playing',
      albumArt: artUrl || undefined,
      positionSec: posUs ? Math.round(parseInt(posUs, 10) / 1_000_000) : 0,
      durationSec: lenUs ? Math.round(parseInt(lenUs, 10) / 1_000_000) : 0
    };

    const json = JSON.stringify(media);
    if (forceEmit || json !== this.lastMediaJson) {
      this.lastMediaJson = json;
      this.emit('media', media);
    }
  }

  private async pollFullscreen(): Promise<void> {
    const out = await execPromise(
      'xprop -root _NET_ACTIVE_WINDOW | awk \'{print $5}\' | xargs -I{} xprop -id {} _NET_WM_STATE'
    );
    const isFs = out.includes('_NET_WM_STATE_FULLSCREEN');
    const isMax =
      out.includes('_NET_WM_STATE_MAXIMIZED_VERT') ||
      out.includes('_NET_WM_STATE_MAXIMIZED_HORZ');
    if (isFs !== this.lastFullscreen) {
      this.lastFullscreen = isFs;
      this.emit('fullscreen', { isFullscreen: isFs, isMaximized: isMax });
    }
  }

  private startNotificationMonitor(): void {
    try {
      this.dbusMonitor = spawn('dbus-monitor', [
        "interface='org.freedesktop.Notifications',member='Notify'"
      ]);

      let buffer = '';
      this.dbusMonitor.stdout?.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        if (buffer.includes('method call')) {
          const strings = [...buffer.matchAll(/string "([^"]*)"/g)].map((m) => m[1]);
          if (strings.length >= 4) {
            const appName = strings[0] || 'Linux App';
            const sender = strings[2] || appName;
            const message = strings[3] || '';
            if (sender || message) {
              this.emit('notification', {
                id: `linux-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                appName,
                appId: appName.toLowerCase(),
                sender,
                message,
                timestamp: Date.now()
              });
            }
            buffer = '';
          }
        }
      });
    } catch {
      // D-Bus monitor optional
    }
  }

  public async sendCommand(cmd: string, value?: number | boolean): Promise<void> {
    switch (cmd) {
      case 'audio:set-volume':
        await execPromise(`pactl set-sink-volume @DEFAULT_SINK@ ${Number(value)}%`);
        await this.pollAudio(true);
        break;
      case 'audio:set-mute':
        await execPromise(`pactl set-sink-mute @DEFAULT_SINK@ ${value ? '1' : '0'}`);
        await this.pollAudio(true);
        break;
      case 'audio:set-mic-mute':
        await execPromise(`pactl set-source-mute @DEFAULT_SOURCE@ ${value ? '1' : '0'}`);
        await this.pollAudio(true);
        break;
      case 'audio:toggle-mic-mute':
        await execPromise('pactl set-source-mute @DEFAULT_SOURCE@ toggle');
        await this.pollAudio(true);
        break;
      case 'media:play-pause':
        await execPromise('playerctl play-pause');
        await this.pollMedia(true);
        break;
      case 'media:next':
        await execPromise('playerctl next');
        await this.pollMedia(true);
        break;
      case 'media:prev':
        await execPromise('playerctl previous');
        await this.pollMedia(true);
        break;
      case 'media:seek':
        await execPromise(`playerctl position ${Number(value)}`);
        await this.pollMedia(true);
        break;
    }
  }
}
