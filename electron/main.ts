import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray
} from 'electron';
import * as path from 'path';
import { IslandThemeConfig, SimulationPayload } from '../src/shared/types';
import { OsBridgeManager } from './bridges/osBridgeManager';
import { ConfigStore } from './configStore';
import { createDynamicIslandPngBuffer, ensureAppIconsOnDisk } from './iconGenerator';

let islandWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let dragInterval: NodeJS.Timeout | null = null;

let configStore: ConfigStore;
let osBridge: OsBridgeManager;

const isSelfTest = process.argv.includes('--self-test');
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock && !isSelfTest) {
  app.quit();
} else {
  app.on('second-instance', () => {
    openSettingsWindow();
  });
}

function getRendererUrl(hash: 'island' | 'settings'): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl}/#${hash}`;
  }
  const indexHtml = path.join(__dirname, '..', '..', 'dist', 'index.html');
  return `file://${indexHtml.replace(/\\/g, '/')}#${hash}`;
}

function getPreloadPath(): string {
  return path.join(__dirname, 'preload.js');
}

function computeIslandWindowBounds(cfg: IslandThemeConfig): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const displays = screen.getAllDisplays();
  const targetDisplay =
    displays[cfg.position.monitorIndex] || screen.getPrimaryDisplay();
  const bounds = targetDisplay.bounds;

  const canvasWidth = Math.max(560, cfg.dimensions.expandedWidth + 120);
  const canvasHeight = Math.max(360, cfg.dimensions.expandedHeight + 110);

  if (
    cfg.position.useCustomPosition &&
    typeof cfg.position.customX === 'number' &&
    typeof cfg.position.customY === 'number'
  ) {
    return {
      x: Math.round(cfg.position.customX),
      y: Math.round(cfg.position.customY),
      width: canvasWidth,
      height: canvasHeight
    };
  }

  let x = bounds.x + Math.round((bounds.width - canvasWidth) / 2);
  if (cfg.position.align === 'left') {
    x = bounds.x + 24;
  } else if (cfg.position.align === 'right') {
    x = bounds.x + bounds.width - canvasWidth - 24;
  }

  x += cfg.position.offsetX;
  const y = bounds.y + Math.max(0, cfg.position.offsetY);

  return { x, y, width: canvasWidth, height: canvasHeight };
}

function shutdownApplication(): void {
  isQuitting = true;
  try {
    globalShortcut.unregisterAll();
    osBridge?.stop();
    if (islandWindow && !islandWindow.isDestroyed()) {
      islandWindow.destroy();
    }
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.destroy();
    }
    if (tray) {
      tray.destroy();
      tray = null;
    }
  } catch {
    // Ignore cleanup errors
  }
  app.quit();
  app.exit(0);
}

function createIslandWindow(): void {
  const cfg = configStore.getConfig();
  const rect = computeIslandWindowBounds(cfg);

  islandWindow = new BrowserWindow({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  islandWindow.setAlwaysOnTop(true, 'screen-saver');
  islandWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  islandWindow.setIgnoreMouseEvents(true, { forward: true });

  islandWindow.loadURL(getRendererUrl('island'));

  islandWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
    }
  });

  islandWindow.on('closed', () => {
    islandWindow = null;
  });
}

function updateIslandWindowPosition(): void {
  if (!islandWindow || islandWindow.isDestroyed()) return;
  const cfg = configStore.getConfig();
  const rect = computeIslandWindowBounds(cfg);
  islandWindow.setBounds(rect, false);
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  const iconBuffer = createDynamicIslandPngBuffer(64, false);
  const appIcon = nativeImage.createFromBuffer(iconBuffer);

  settingsWindow = new BrowserWindow({
    width: 1140,
    height: 780,
    minWidth: 940,
    minHeight: 640,
    title: 'Ilha Dinâmica — Estúdio de Personalização',
    backgroundColor: '#090910',
    icon: appIcon,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.loadURL(getRendererUrl('settings'));

  settingsWindow.once('ready-to-show', () => {
    settingsWindow?.show();
    settingsWindow?.focus();
  });

  settingsWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      settingsWindow?.hide();
    }
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function createOrUpdateTray(): void {
  const state = osBridge.getState();
  const cfg = configStore.getConfig();
  const presets = configStore.getPresets();

  const iconBuffer = createDynamicIslandPngBuffer(32, state.audio.micMuted);
  const trayIcon = nativeImage.createFromBuffer(iconBuffer);

  if (!tray) {
    tray = new Tray(trayIcon);
    tray.on('click', () => {
      openSettingsWindow();
    });
    tray.on('double-click', () => {
      openSettingsWindow();
    });
  } else {
    tray.setImage(trayIcon);
  }

  const micLabel = state.audio.micMuted
    ? '🔴 Microfone: MUTADO (Clique para Ativar)'
    : '🟢 Microfone: ATIVO (Clique para Mutar)';

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '✨ Ilha Dinâmica Studio v1.0',
      enabled: false
    },
    { type: 'separator' },
    {
      label: '🎨 Abrir Estúdio de Personalização (Ctrl+Shift+I)',
      click: () => openSettingsWindow()
    },
    {
      label: micLabel,
      click: () => {
        osBridge.audioAction('toggle-mic-mute');
      }
    },
    {
      label: state.islandPaused ? '▶️ Exibir Ilha Dinâmica' : '⏸️ Ocultar / Pausar Ilha',
      click: () => {
        osBridge.toggleIslandPaused();
        createOrUpdateTray();
      }
    },
    {
      label:
        cfg.shape === 'bubble'
          ? '💊 Mudar Formato para Pílula'
          : '🔵 Mudar Formato para Bolinha (Bubble)',
      click: () => {
        const updated = configStore.updateConfig({
          shape: cfg.shape === 'bubble' ? 'pill' : 'bubble'
        });
        updateIslandWindowPosition();
        broadcastConfig(updated);
        createOrUpdateTray();
      }
    },
    {
      label: '📍 Centralizar Ilha no Topo (Resetar Posição)',
      click: () => {
        const updated = configStore.updateConfig({
          position: {
            ...cfg.position,
            useCustomPosition: false,
            align: 'center',
            offsetX: 0,
            offsetY: cfg.shape === 'notch' ? 0 : 10,
            expandUpwards: false
          }
        });
        updateIslandWindowPosition();
        broadcastConfig(updated);
        createOrUpdateTray();
      }
    },
    {
      label: '🔒 Travar Posição (Bloquear Arraste)',
      type: 'checkbox',
      checked: Boolean(cfg.position.lockPosition),
      click: (menuItem) => {
        const updated = configStore.updateConfig({
          position: {
            ...cfg.position,
            lockPosition: menuItem.checked
          }
        });
        broadcastConfig(updated);
        createOrUpdateTray();
      }
    },
    {
      label: '👻 Modo Fantasma Atravessável (Não Atrapalhar Abas)',
      submenu: [
        {
          label: 'Sempre Fantasma em Repouso (Recomendado)',
          type: 'radio',
          checked: (cfg.behavior.ghostMode || 'always') === 'always',
          click: () => {
            const updated = configStore.updateConfig({
              behavior: { ...cfg.behavior, ghostMode: 'always' }
            });
            broadcastConfig(updated);
            createOrUpdateTray();
          }
        },
        {
          label: 'Apenas Quando Houver Janela Maximizada',
          type: 'radio',
          checked: cfg.behavior.ghostMode === 'maximized-only',
          click: () => {
            const updated = configStore.updateConfig({
              behavior: { ...cfg.behavior, ghostMode: 'maximized-only' }
            });
            broadcastConfig(updated);
            createOrUpdateTray();
          }
        },
        {
          label: 'Desativado (Sempre Sólida)',
          type: 'radio',
          checked: cfg.behavior.ghostMode === 'off',
          click: () => {
            const updated = configStore.updateConfig({
              behavior: { ...cfg.behavior, ghostMode: 'off' }
            });
            broadcastConfig(updated);
            createOrUpdateTray();
          }
        }
      ]
    },
    { type: 'separator' },
    {
      label: '🎭 Temas Rápidos',
      submenu: presets.map((preset) => ({
        label: preset.name,
        type: 'radio',
        checked: cfg.id === preset.id,
        click: () => {
          const updated = configStore.applyPreset(preset.id);
          updateIslandWindowPosition();
          broadcastConfig(updated);
          createOrUpdateTray();
        }
      }))
    },
    {
      label: '🧪 Simular Mensagem (WhatsApp)',
      click: () => {
        osBridge.simulateEvent({
          kind: 'notification',
          appName: 'WhatsApp',
          sender: 'Equipe do Projeto',
          message: 'A Ilha Dinâmica está rodando perfeitamente na bandeja do sistema! 🚀',
          accentColor: '#25D366'
        });
      }
    },
    { type: 'separator' },
    {
      label: '🚀 Iniciar junto com o Sistema',
      type: 'checkbox',
      checked: cfg.behavior.launchAtStartup,
      click: (menuItem) => {
        const enabled = menuItem.checked;
        applyAutoStart(enabled);
        const updated = configStore.updateConfig({
          behavior: { ...cfg.behavior, launchAtStartup: enabled }
        });
        broadcastConfig(updated);
        createOrUpdateTray();
      }
    },
    { type: 'separator' },
    {
      label: '❌ Sair Completamente',
      click: () => {
        shutdownApplication();
      }
    }
  ]);

  tray.setToolTip(
    `Ilha Dinâmica • ${state.audio.micMuted ? 'Microfone Mutado' : 'Microfone Ativo'} • Vol ${state.audio.volume}%`
  );
  tray.setContextMenu(contextMenu);
}

function applyAutoStart(enable: boolean): void {
  try {
    app.setLoginItemSettings({
      openAtLogin: enable,
      openAsHidden: true
    });
  } catch {
    // Ignore in environments that restrict login items
  }
}

function registerGlobalShortcuts(): void {
  globalShortcut.unregisterAll();
  const cfg = configStore.getConfig();

  try {
    globalShortcut.register(cfg.behavior.studioShortcut || 'CommandOrControl+Shift+I', () => {
      openSettingsWindow();
    });
  } catch {
    // Shortcut already in use
  }

  try {
    globalShortcut.register(cfg.behavior.micShortcut || 'CommandOrControl+Shift+M', () => {
      osBridge.audioAction('toggle-mic-mute');
    });
  } catch {
    // Shortcut already in use
  }
}

function broadcastState(): void {
  const state = osBridge.getState();
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.webContents.send('island:state-updated', state);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('island:state-updated', state);
  }
  createOrUpdateTray();
}

function broadcastConfig(cfg: IslandThemeConfig): void {
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.webContents.send('island:config-updated', cfg);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('island:config-updated', cfg);
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('island:get-initial-state', () => {
    osBridge.refreshMonitors();
    return {
      state: osBridge.getState(),
      config: configStore.getConfig(),
      presets: configStore.getPresets()
    };
  });

  ipcMain.on('island:set-mouse-ignore', (_event, ignore: boolean) => {
    if (!islandWindow || islandWindow.isDestroyed()) return;
    if (ignore) {
      islandWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      islandWindow.setIgnoreMouseEvents(false);
    }
  });

  ipcMain.handle('island:update-config', (_event, partial: Partial<IslandThemeConfig>) => {
    const prev = configStore.getConfig();
    const updated = configStore.updateConfig(partial);

    if (updated.behavior.launchAtStartup !== prev.behavior.launchAtStartup) {
      applyAutoStart(updated.behavior.launchAtStartup);
    }
    if (
      updated.behavior.micShortcut !== prev.behavior.micShortcut ||
      updated.behavior.studioShortcut !== prev.behavior.studioShortcut
    ) {
      registerGlobalShortcuts();
    }

    updateIslandWindowPosition();
    broadcastConfig(updated);
    createOrUpdateTray();
    return updated;
  });

  ipcMain.handle('island:apply-preset', (_event, presetId: string) => {
    const updated = configStore.applyPreset(presetId);
    updateIslandWindowPosition();
    broadcastConfig(updated);
    createOrUpdateTray();
    return updated;
  });

  ipcMain.handle('island:export-config', () => {
    return configStore.exportJson();
  });

  ipcMain.handle('island:import-config', (_event, jsonStr: string) => {
    const updated = configStore.importJson(jsonStr);
    updateIslandWindowPosition();
    broadcastConfig(updated);
    createOrUpdateTray();
    return updated;
  });

  ipcMain.handle(
    'island:media-action',
    async (_event, action: 'play-pause' | 'next' | 'prev' | 'seek', value?: number) => {
      await osBridge.mediaAction(action, value);
    }
  );

  ipcMain.handle(
    'island:audio-action',
    async (
      _event,
      action: 'set-volume' | 'adjust-volume' | 'toggle-mute' | 'toggle-mic-mute' | 'set-mic-mute',
      value?: number | boolean
    ) => {
      await osBridge.audioAction(action, value);
    }
  );

  ipcMain.handle(
    'island:notification-action',
    (_event, action: 'mark-read' | 'mark-all-read' | 'clear-all' | 'dismiss' | 'focus-app', id?: string) => {
      osBridge.notificationAction(action, id);
    }
  );

  ipcMain.handle('island:simulate-event', (_event, payload: SimulationPayload) => {
    osBridge.simulateEvent(payload);
  });

  ipcMain.handle('island:open-settings', () => {
    openSettingsWindow();
  });

  ipcMain.handle('island:toggle-paused', () => {
    osBridge.toggleIslandPaused();
  });

  ipcMain.on('island:start-drag', () => {
    if (!islandWindow || islandWindow.isDestroyed()) return;
    const cfg = configStore.getConfig();
    if (cfg.position.lockPosition) return;

    if (dragInterval) {
      clearInterval(dragInterval);
      dragInterval = null;
    }

    const startCursor = screen.getCursorScreenPoint();
    const startBounds = islandWindow.getBounds();
    islandWindow.setIgnoreMouseEvents(false);

    dragInterval = setInterval(() => {
      if (!islandWindow || islandWindow.isDestroyed()) {
        if (dragInterval) clearInterval(dragInterval);
        dragInterval = null;
        return;
      }
      const cursor = screen.getCursorScreenPoint();
      const nextX = Math.round(startBounds.x + (cursor.x - startCursor.x));
      const nextY = Math.round(startBounds.y + (cursor.y - startCursor.y));
      islandWindow.setPosition(nextX, nextY, false);
    }, 8);
  });

  ipcMain.handle('island:end-drag', () => {
    if (dragInterval) {
      clearInterval(dragInterval);
      dragInterval = null;
    }

    const cfg = configStore.getConfig();
    if (!islandWindow || islandWindow.isDestroyed() || cfg.position.lockPosition) {
      return cfg;
    }

    const finalBounds = islandWindow.getBounds();
    const displays = screen.getAllDisplays();
    const matchedDisplay = screen.getDisplayMatching(finalBounds);
    const monitorIdx = Math.max(
      0,
      displays.findIndex((d) => d.id === matchedDisplay.id)
    );

    const expandUpwards =
      finalBounds.y + finalBounds.height / 2 >
      matchedDisplay.bounds.y + matchedDisplay.bounds.height * 0.58;

    const updated = configStore.updateConfig({
      position: {
        ...cfg.position,
        monitorIndex: monitorIdx,
        useCustomPosition: true,
        customX: finalBounds.x,
        customY: finalBounds.y,
        expandUpwards
      }
    });

    broadcastConfig(updated);
    createOrUpdateTray();
    return updated;
  });

  ipcMain.handle('island:reset-position', () => {
    const cfg = configStore.getConfig();
    const updated = configStore.updateConfig({
      position: {
        ...cfg.position,
        useCustomPosition: false,
        align: 'center',
        offsetX: 0,
        offsetY: cfg.shape === 'notch' ? 0 : 10,
        expandUpwards: false
      }
    });
    updateIslandWindowPosition();
    broadcastConfig(updated);
    createOrUpdateTray();
    return updated;
  });
}

app.whenReady().then(() => {
  ensureAppIconsOnDisk(process.cwd());

  configStore = new ConfigStore();
  osBridge = new OsBridgeManager(() => configStore.getConfig());

  osBridge.on('state-changed', () => {
    broadcastState();
  });

  registerIpcHandlers();
  osBridge.start();
  createIslandWindow();
  createOrUpdateTray();
  registerGlobalShortcuts();

  screen.on('display-added', () => {
    osBridge.refreshMonitors();
    updateIslandWindowPosition();
    broadcastState();
  });

  screen.on('display-removed', () => {
    osBridge.refreshMonitors();
    updateIslandWindowPosition();
    broadcastState();
  });

  if (isSelfTest) {
    setTimeout(() => {
      console.log(
        JSON.stringify({
          selfTest: 'ok',
          platform: process.platform,
          trayInitialized: Boolean(tray),
          islandWindowCreated: Boolean(islandWindow),
          audio: osBridge.getState().audio,
          monitors: osBridge.getState().monitors.length
        })
      );
      shutdownApplication();
    }, 1800);
  }
});

app.on('window-all-closed', () => {
  // Keep running in the Windows / Linux system tray
});

app.on('before-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  osBridge?.stop();
});
