const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  moveWindow: (dx, dy, slot = 'primary') => ipcRenderer.send('move-window', { dx, dy, slot }),
  getScreenBounds: () => ipcRenderer.invoke('get-screen-bounds'),
  getWindowPosition: (slot = 'primary') => ipcRenderer.invoke('get-window-position', slot),
  setWindowPos: (x, y, slot = 'primary') => ipcRenderer.send('set-window-pos', { x, y, slot }),
  getCursorPos: () => ipcRenderer.invoke('get-cursor-pos'),
  setRoamFlags: (flags, slot = 'primary') => ipcRenderer.send('set-roam-flags', { ...flags, slot }),
  setModalSize: (open, width = 360, height = 440, slot = 'primary') =>
    ipcRenderer.send('set-modal-size', { open, width, height, slot }),
  setFireExpand: (active, facingLeft = false, slot = 'primary') =>
    ipcRenderer.send('set-fire-expand', { active, facingLeft, slot }),
  onRoamUpdate: (callback) => ipcRenderer.on('roam-update', (_e, data) => callback(data)),
  triggerTimerAlert: (slot = 'primary') => ipcRenderer.send('timer-alert', slot),
  showContextMenu: (slot = 'primary') => ipcRenderer.send('show-context-menu', slot),
  onOpenTimer: (callback) => ipcRenderer.on('open-timer', () => callback()),
  onOpenQuiet: (callback) => ipcRenderer.on('open-quiet', () => callback()),
  onWakeCat: (callback) => ipcRenderer.on('wake-cat', () => callback()),
  onStartPomodoro: (callback) => ipcRenderer.on('start-pomodoro', () => callback()),
  onCatAction: (callback) => ipcRenderer.on('cat-action', (_e, action) => callback(action)),
  onToggleTease: (callback) => ipcRenderer.on('toggle-tease', (_e, enabled) => callback(enabled)),
  onUserTyping: (callback) => ipcRenderer.on('user-typing', () => callback()),
  onToggleMute: (callback) => ipcRenderer.on('toggle-mute', (_e, muted) => callback(muted)),
  getPetSize: () => ipcRenderer.invoke('get-pet-size'),
  onSizeChanged: (callback) => ipcRenderer.on('size-changed', (_e, size) => callback(size)),
  getSelectedBreed: (slot = 'primary') => ipcRenderer.invoke('get-selected-breed', slot),
  getAvailablePets: () => ipcRenderer.invoke('get-available-pets'),
  selectBreed: (breedId, slot = 'primary') => ipcRenderer.send('select-breed', { breedId, slot }),
  onBreedChanged: (callback) => ipcRenderer.on('breed-changed', (_e, breedId) => callback(breedId)),
});
