const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  moveWindow: (dx, dy) => ipcRenderer.send('move-window', { dx, dy }),
  getScreenBounds: () => ipcRenderer.invoke('get-screen-bounds'),
  getWindowPosition: () => ipcRenderer.invoke('get-window-position'),
  setWindowPos: (x, y) => ipcRenderer.send('set-window-pos', { x, y }),
  getCursorPos: () => ipcRenderer.invoke('get-cursor-pos'),
  setRoamFlags: (flags) => ipcRenderer.send('set-roam-flags', flags),
  onRoamUpdate: (callback) => ipcRenderer.on('roam-update', (_e, data) => callback(data)),
  triggerTimerAlert: () => ipcRenderer.send('timer-alert'),
  showContextMenu: () => ipcRenderer.send('show-context-menu'),
  onOpenTimer: (callback) => ipcRenderer.on('open-timer', () => callback()),
  onOpenQuiet: (callback) => ipcRenderer.on('open-quiet', () => callback()),
  onWakeCat: (callback) => ipcRenderer.on('wake-cat', () => callback()),
  onCatAction: (callback) => ipcRenderer.on('cat-action', (_e, action) => callback(action)),
  onToggleTease: (callback) => ipcRenderer.on('toggle-tease', (_e, enabled) => callback(enabled)),
  onUserTyping: (callback) => ipcRenderer.on('user-typing', () => callback()),
  onToggleMute: (callback) => ipcRenderer.on('toggle-mute', (_e, muted) => callback(muted)),
  getSelectedBreed: () => ipcRenderer.invoke('get-selected-breed'),
  getAvailablePets: () => ipcRenderer.invoke('get-available-pets'),
  selectBreed: (breedId) => ipcRenderer.send('select-breed', breedId),
  onBreedChanged: (callback) => ipcRenderer.on('breed-changed', (_e, breedId) => callback(breedId)),
});
