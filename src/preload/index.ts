import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC, type ChronoApi } from '../shared/ipc';

function subscribe<T>(channel: string, cb: (v: T) => void) {
  const handler = (_e: IpcRendererEvent, v: T) => cb(v);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const api: ChronoApi = {
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  updateSettings: (patch) => ipcRenderer.invoke(IPC.updateSettings, patch),
  resetSettings: () => ipcRenderer.invoke(IPC.resetSettings),
  onSettingsChanged: (cb) => subscribe(IPC.settingsChanged, cb),
  getStatus: () => ipcRenderer.invoke(IPC.getStatus),
  onStatusChanged: (cb) => subscribe(IPC.statusChanged, cb),
  getDisplays: () => ipcRenderer.invoke(IPC.getDisplays),
  onDisplaysChanged: (cb) => subscribe(IPC.displaysChanged, cb),
  identifyDisplays: () => ipcRenderer.invoke(IPC.identifyDisplays),
  previewScreensaver: (style) => ipcRenderer.invoke(IPC.preview, style),
  stopScreensaver: () => ipcRenderer.send(IPC.stop),
  getSaverContext: () => ipcRenderer.invoke(IPC.saverContext),
  setPaused: (paused, minutes) => ipcRenderer.invoke(IPC.setPaused, paused, minutes),
  getAppInfo: () => ipcRenderer.invoke(IPC.appInfo),
  openSettingsFolder: () => ipcRenderer.invoke(IPC.openSettingsFolder),
  onNavigate: (cb) => subscribe(IPC.navigate, cb),
  getNativeStatus: () => ipcRenderer.invoke(IPC.nativeStatus),
  installNative: () => ipcRenderer.invoke(IPC.nativeInstall),
  uninstallNative: () => ipcRenderer.invoke(IPC.nativeUninstall),
  openSystemScreensaverSettings: () => ipcRenderer.invoke(IPC.openSystemSettings),
  searchWeatherPlaces: (q) => ipcRenderer.invoke(IPC.weatherSearch, q),
  refreshWeather: () => ipcRenderer.invoke(IPC.weatherRefresh),
  getNowPlaying: () => ipcRenderer.invoke(IPC.getNowPlaying),
  onNowPlaying: (cb) => subscribe(IPC.nowPlaying, cb),
};

contextBridge.exposeInMainWorld('chrono', api);
