import { contextBridge, ipcRenderer } from 'electron';
import {
  IslandBridgeApi,
  IslandThemeConfig,
  SimulationPayload,
  SystemRuntimeState
} from '../src/shared/types';

const api: IslandBridgeApi = {
  getInitialState: () => ipcRenderer.invoke('island:get-initial-state'),

  onStateUpdate: (callback: (state: SystemRuntimeState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: SystemRuntimeState) => {
      callback(state);
    };
    ipcRenderer.on('island:state-updated', listener);
    return () => {
      ipcRenderer.removeListener('island:state-updated', listener);
    };
  },

  onConfigUpdate: (callback: (config: IslandThemeConfig) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, config: IslandThemeConfig) => {
      callback(config);
    };
    ipcRenderer.on('island:config-updated', listener);
    return () => {
      ipcRenderer.removeListener('island:config-updated', listener);
    };
  },

  setIgnoreMouseEvents: (ignore: boolean) => {
    ipcRenderer.send('island:set-mouse-ignore', ignore);
  },

  updateConfig: (partial: Partial<IslandThemeConfig> | IslandThemeConfig) =>
    ipcRenderer.invoke('island:update-config', partial),

  applyPreset: (presetId: string) => ipcRenderer.invoke('island:apply-preset', presetId),

  exportConfigJson: () => ipcRenderer.invoke('island:export-config'),

  importConfigJson: (jsonStr: string) => ipcRenderer.invoke('island:import-config', jsonStr),

  mediaAction: (action, value) => ipcRenderer.invoke('island:media-action', action, value),

  audioAction: (action, value) => ipcRenderer.invoke('island:audio-action', action, value),

  notificationAction: (action, id) => ipcRenderer.invoke('island:notification-action', action, id),

  simulateEvent: (payload: SimulationPayload) => ipcRenderer.invoke('island:simulate-event', payload),

  openSettingsStudio: () => ipcRenderer.invoke('island:open-settings'),

  toggleIslandPaused: () => ipcRenderer.invoke('island:toggle-paused'),

  startWindowDrag: () => ipcRenderer.send('island:start-drag'),

  endWindowDrag: () => ipcRenderer.invoke('island:end-drag'),

  resetPosition: () => ipcRenderer.invoke('island:reset-position')
};

contextBridge.exposeInMainWorld('islandApi', api);
