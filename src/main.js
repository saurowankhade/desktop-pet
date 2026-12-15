const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, systemPreferences, session } = require('electron');
const path = require('path');
const fs = require('fs');
const catalog = require('./shared/catalog.json');

let uIOhook = null;
try {
  uIOhook = require('uiohook-napi').uIOhook;
} catch {
  // Optional native hook fallback
}

const SIZE_PRESETS = {
  small: { winW: 200, winH: 240, petPx: 140 },
  medium: { winW: 260, winH: 300, petPx: 210 },
  large: { winW: 320, winH: 360, petPx: 270 },
};

const APP_LOGO_PATH = path.join(__dirname, 'renderer', 'assets', 'logo.png');
const TRAY_ICON_PATH = path.join(__dirname, 'renderer', 'assets', 'tray-icon.png');

let pickerWindow = null;
let tray = null;
let ghostMode = false;

const petSlots = {
  primary: null,
  secondary: null,
};

function isPetReady(pet) {
  return fs.existsSync(path.join(__dirname, 'renderer', pet.atlasDir, 'atlas.png'));
}

function getPetById(id) {
  return catalog.pets.find((p) => p.id === id) || catalog.pets[0];
}

function getAvailablePetIds() {
  return catalog.pets.filter(isPetReady).map((p) => p.id);
}

function getSettingsPath() {
  return path.join(app.getPath('userData'), 'cat-settings.json');
}

function loadSettings() {
  const defaults = {
    breed: 'mochi',
    secondBreed: null,
    size: 'medium',
    openAtLogin: true,
  };
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    const pet = catalog.pets.find((p) => p.id === parsed.breed);
    const secPet = parsed.secondBreed ? catalog.pets.find((p) => p.id === parsed.secondBreed) : null;
    return {
      breed: pet && isPetReady(pet) ? pet.id : 'mochi',
      secondBreed: secPet && isPetReady(secPet) ? secPet.id : null,
      size: SIZE_PRESETS[parsed.size] ? parsed.size : 'medium',
      openAtLogin: typeof parsed.openAtLogin === 'boolean' ? parsed.openAtLogin : true,
    };
  } catch {
    return defaults;
  }
}

function saveSettings(partial) {
  const next = { ...loadSettings(), ...partial };
  try {
    fs.writeFileSync(getSettingsPath(), JSON.stringify(next, null, 2));
  } catch {
    // ignore write error
  }
  return next;
}

function applyLoginItemSetting(enabled) {
  saveSettings({ openAtLogin: Boolean(enabled) });
  if (app.isPackaged) {
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    } catch {
      // ignore OS login item error
    }
  }
}

function applySizeSetting(sizeKey) {
  if (!SIZE_PRESETS[sizeKey]) return;
  saveSettings({ size: sizeKey });
  const { winW, winH } = SIZE_PRESETS[sizeKey];
  for (const slotObj of Object.values(petSlots)) {
    if (slotObj?.win && !slotObj.win.isDestroyed()) {
      slotObj.win.setSize(winW, winH);
      slotObj.win.webContents.send('size-changed', sizeKey);
    }
  }
  refreshTrayMenu();
}

function setGhostMode(enabled) {
  ghostMode = Boolean(enabled);
  for (const slotObj of Object.values(petSlots)) {
    if (slotObj?.win && !slotObj.win.isDestroyed()) {
      slotObj.win.setIgnoreMouseEvents(ghostMode, { forward: true });
    }
  }
  refreshTrayMenu();
}

function createPetSlot(slotName, breedId) {
  const existing = petSlots[slotName];
  if (existing?.win && !existing.win.isDestroyed()) {
    existing.win.show();
    return;
  }

  const settings = loadSettings();
  const { winW, winH } = SIZE_PRESETS[settings.size];
  const { width: screenW, height: screenH } = screen.getPrimaryDisplay().workAreaSize;
  const offsetX = slotName === 'secondary' ? 280 : 40;
  const startX = Math.max(0, screenW - winW - offsetX);
  const startY = Math.max(0, screenH - winH - 20);

  const win = new BrowserWindow({
    width: winW,
    height: winH,
    x: startX,
    y: startY,
    title: 'Desktop Pet',
    icon: APP_LOGO_PATH,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (ghostMode) {
    win.setIgnoreMouseEvents(true, { forward: true });
  }
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query: { slot: slotName } });

  const slotObj = {
    slot: slotName,
    win,
    roamState: {
      isDragging: false,
      pausedByUI: false,
      teaseMode: false,
      muted: false,
      quietNapUntil: 0,
      breedId,
      category: getPetById(breedId).category,
      catState: 'idle',
      x: startX,
      y: startY,
      targetX: null,
      targetY: null,
      pauseUntil: Date.now() + 1500,
      facingLeft: false,
    },
  };

  win.on('closed', () => {
    petSlots[slotName] = null;
    refreshTrayMenu();
  });

  petSlots[slotName] = slotObj;
  refreshTrayMenu();
}

function removeSecondaryPet() {
  saveSettings({ secondBreed: null });
  const sec = petSlots.secondary;
  if (sec?.win && !sec.win.isDestroyed()) {
    sec.win.close();
  }
  petSlots.secondary = null;
  refreshTrayMenu();
}

function startTypingListener() {
  if (!uIOhook) return;
  try {
    let lastSent = 0;
    uIOhook.on('keydown', () => {
      const now = Date.now();
      if (now - lastSent < 180) return;
      lastSent = now;
      for (const slotObj of Object.values(petSlots)) {
        if (!slotObj?.win || slotObj.win.isDestroyed()) continue;
        if (now < slotObj.roamState.quietNapUntil) continue;
        slotObj.win.webContents.send('user-typing');
      }
    });
    uIOhook.start();
  } catch {
    // Accessibility permission may not be granted yet
  }
}

function startRoamLoop() {
  setInterval(() => {
    const { width: screenW, height: screenH } = screen.getPrimaryDisplay().workAreaSize;
    const settings = loadSettings();
    const { winW, winH } = SIZE_PRESETS[settings.size];
    const maxX = Math.max(0, screenW - winW);
    const maxY = Math.max(0, screenH - winH);

    for (const slotObj of Object.values(petSlots)) {
      if (!slotObj?.win || slotObj.win.isDestroyed()) continue;
      const rs = slotObj.roamState;
      if (rs.isDragging || rs.pausedByUI || Date.now() < rs.quietNapUntil) continue;
      const busyStates = ['happy', 'eat', 'alert', 'sleep', 'type', 'stretch', 'groom', 'roll', 'knead', 'jump', 'drag'];
      if (busyStates.includes(rs.catState)) continue;

      let dx = 0;
      let dy = 0;
      let speed = rs.category === 'bird' ? 1.2 : rs.category === 'fish' ? 0.75 : 0.65;

      if (rs.teaseMode) {
        const cursor = screen.getCursorScreenPoint();
        const tx = Math.min(maxX, Math.max(0, cursor.x - winW / 2));
        const ty = Math.min(maxY, Math.max(0, cursor.y - winH * 0.6));
        dx = tx - rs.x;
        dy = ty - rs.y;
        speed = Math.min(5.5, Math.hypot(dx, dy) * 0.08);
      } else {
        if (rs.targetX === null) {
          if (Date.now() < rs.pauseUntil) continue;
          const stepRange = 360;
          rs.targetX = Math.min(maxX, Math.max(0, rs.x + (Math.random() - 0.5) * 2 * stepRange));
          rs.targetY = Math.min(maxY, Math.max(0, rs.y + (Math.random() - 0.5) * 2 * stepRange));
        }
        dx = rs.targetX - rs.x;
        dy = rs.targetY - rs.y;
      }

      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        rs.x += (dx / dist) * speed;
        let wave = 0;
        if (rs.category === 'fish') wave = Math.sin(Date.now() * 0.005) * 0.55;
        else if (rs.category === 'bird') wave = Math.sin(Date.now() * 0.008) * 0.4;
        rs.y = Math.min(maxY, Math.max(0, rs.y + (dy / dist) * speed + wave));
        const newFacingLeft = dx < 0;
        let moveState = rs.teaseMode && dist > 100 ? 'pounce' : 'walk';
        if (rs.category === 'bird' || rs.breedId === 'dragon') moveState = 'pounce';

        if (rs.catState !== moveState || rs.facingLeft !== newFacingLeft) {
          rs.catState = moveState;
          rs.facingLeft = newFacingLeft;
          slotObj.win.webContents.send('roam-update', { state: moveState, facingLeft: newFacingLeft });
        }
        slotObj.win.setPosition(Math.round(rs.x), Math.round(rs.y));
      } else {
        rs.targetX = null;
        rs.targetY = null;
        rs.pauseUntil = Date.now() + 15000 + Math.random() * 15000;
        if (rs.catState === 'walk' || rs.catState === 'pounce') {
          rs.catState = 'idle';
          slotObj.win.webContents.send('roam-update', { state: 'idle', facingLeft: rs.facingLeft });
        }
      }
    }
  }, 16);
}

function openPickerWindow(slot = 'primary') {
  if (pickerWindow && !pickerWindow.isDestroyed()) {
    pickerWindow.loadFile(path.join(__dirname, 'renderer', 'picker.html'), { query: { slot } });
    pickerWindow.focus();
    return;
  }
  pickerWindow = new BrowserWindow({
    width: 640,
    height: 500,
    resizable: false,
    frame: false,
    title: 'Desktop Pet',
    icon: APP_LOGO_PATH,
    backgroundColor: '#faf6f0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  pickerWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  pickerWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  pickerWindow.loadFile(path.join(__dirname, 'renderer', 'picker.html'), { query: { slot } });
  pickerWindow.on('closed', () => {
    pickerWindow = null;
  });
}

function sendToPrimary(channel, ...args) {
  const p = petSlots.primary?.win;
  if (p && !p.isDestroyed()) {
    p.show();
    p.webContents.send(channel, ...args);
  }
}

function refreshTrayMenu() {
  if (!tray) return;
  const settings = loadSettings();
  const hasSecond = Boolean(petSlots.secondary?.win && !petSlots.secondary.win.isDestroyed());
  const pState = petSlots.primary?.roamState;

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '🐾 Choose Pet (Cat / Dog / Fish / Bird)...',
      click: () => openPickerWindow('primary'),
    },
    {
      label: hasSecond ? '🐾 Change 2nd Pet...' : '➕ Add 2nd Pet on Screen...',
      click: () => openPickerWindow('secondary'),
    },
    ...(hasSecond
      ? [
          {
            label: '✖️ Remove 2nd Pet',
            click: () => removeSecondaryPet(),
          },
        ]
      : []),
    { type: 'separator' },
    {
      label: '🍅 Start Pomodoro (25m Focus → 5m Break)',
      click: () => sendToPrimary('start-pomodoro'),
    },
    {
      label: '😴 Quiet Nap (Do Not Disturb)...',
      click: () => sendToPrimary('open-quiet'),
    },
    {
      label: '⏰ Set Reminder Timer...',
      click: () => sendToPrimary('open-timer'),
    },
    {
      label: '🪑 Sit & Stay Calm',
      click: () => sendToPrimary('cat-action', 'sit'),
    },
    { type: 'separator' },
    {
      label: '📐 Pet Size',
      submenu: [
        { label: 'Small', type: 'radio', checked: settings.size === 'small', click: () => applySizeSetting('small') },
        { label: 'Medium (Default)', type: 'radio', checked: settings.size === 'medium', click: () => applySizeSetting('medium') },
        { label: 'Large', type: 'radio', checked: settings.size === 'large', click: () => applySizeSetting('large') },
      ],
    },
    {
      label: '👻 Ghost Mode (Click-Through)',
      type: 'checkbox',
      checked: ghostMode,
      click: (menuItem) => setGhostMode(menuItem.checked),
    },
    {
      label: 'Toggle Tease Mode (Chase Cursor)',
      type: 'checkbox',
      checked: Boolean(pState?.teaseMode),
      click: (menuItem) => {
        if (pState) pState.teaseMode = menuItem.checked;
        sendToPrimary('toggle-tease', menuItem.checked);
      },
    },
    {
      label: 'Mute Pet Sounds',
      type: 'checkbox',
      checked: Boolean(pState?.muted),
      click: (menuItem) => {
        for (const s of Object.values(petSlots)) {
          if (s?.win && !s.win.isDestroyed()) {
            s.roamState.muted = menuItem.checked;
            s.win.webContents.send('toggle-mute', menuItem.checked);
          }
        }
      },
    },
    {
      label: '🚀 Start on Login',
      type: 'checkbox',
      checked: settings.openAtLogin,
      click: (menuItem) => applyLoginItemSetting(menuItem.checked),
    },
    { type: 'separator' },
    {
      label: 'Reset Position',
      click: () => {
        const { width, height } = screen.getPrimaryDisplay().workAreaSize;
        const { winW, winH } = SIZE_PRESETS[loadSettings().size];
        if (petSlots.primary?.win && !petSlots.primary.win.isDestroyed()) {
          const rs = petSlots.primary.roamState;
          rs.x = width - winW - 40;
          rs.y = height - winH - 20;
          rs.targetX = null;
          rs.targetY = null;
          petSlots.primary.win.setPosition(rs.x, rs.y);
        }
      },
    },
    ...(process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)
      ? [
          {
            label: '⌨️ Enable Typing Reaction (macOS Accessibility)',
            click: () => systemPreferences.isTrustedAccessibilityClient(true),
          },
        ]
      : []),
    {
      label: 'Quit Desktop Pet',
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  const icon = nativeImage.createFromPath(TRAY_ICON_PATH).resize({ width: 18, height: 18 });
  tray = new Tray(icon);
  tray.setToolTip('Desktop Pet');
  refreshTrayMenu();
  tray.on('click', () => {
    for (const s of Object.values(petSlots)) {
      if (s?.win && !s.win.isDestroyed()) s.win.show();
    }
  });
}

app.whenReady().then(() => {
  app.setName('Desktop Pet');
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });
  const settings = loadSettings();
  applyLoginItemSetting(settings.openAtLogin);
  createTray();
  createPetSlot('primary', settings.breed);
  if (settings.secondBreed) {
    createPetSlot('secondary', settings.secondBreed);
  }
  startRoamLoop();
  startTypingListener();

  app.on('activate', () => {
    if (!petSlots.primary) createPetSlot('primary', loadSettings().breed);
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  try {
    uIOhook?.stop();
  } catch {
    // ignore cleanup error
  }
});

// IPC Handlers (slot-aware, strictly validated)
ipcMain.on('move-window', (_event, payload = {}) => {
  const { dx, dy, slot = 'primary' } = payload || {};
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const s = petSlots[slot];
  if (!s?.win || s.win.isDestroyed()) return;
  s.roamState.x += dx;
  s.roamState.y += dy;
  s.win.setPosition(Math.round(s.roamState.x), Math.round(s.roamState.y));
});

ipcMain.on('set-roam-flags', (_event, payload = {}) => {
  const { slot = 'primary', pauseDurationMs, ...rest } = payload || {};
  const s = petSlots[slot];
  if (!s) return;
  if (typeof rest.isDragging === 'boolean') s.roamState.isDragging = rest.isDragging;
  if (typeof rest.pausedByUI === 'boolean') s.roamState.pausedByUI = rest.pausedByUI;
  if (typeof rest.teaseMode === 'boolean') s.roamState.teaseMode = rest.teaseMode;
  if (typeof rest.muted === 'boolean') s.roamState.muted = rest.muted;
  if (typeof rest.catState === 'string' && rest.catState.length <= 24) s.roamState.catState = rest.catState;
  if (typeof rest.quietNapUntil === 'number' && Number.isFinite(rest.quietNapUntil)) {
    s.roamState.quietNapUntil = rest.quietNapUntil;
  }
  if (typeof pauseDurationMs === 'number' && Number.isFinite(pauseDurationMs) && pauseDurationMs >= 0) {
    s.roamState.targetX = null;
    s.roamState.targetY = null;
    s.roamState.pauseUntil = Date.now() + Math.min(pauseDurationMs, 3600000);
  }
});

ipcMain.handle('get-screen-bounds', () => screen.getPrimaryDisplay().workAreaSize);

ipcMain.handle('get-window-position', (_event, slot = 'primary') => {
  const s = petSlots[slot];
  if (!s?.win || s.win.isDestroyed()) return [0, 0];
  return s.win.getPosition();
});

ipcMain.on('set-window-pos', (_event, payload = {}) => {
  const { x, y, slot = 'primary' } = payload || {};
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const s = petSlots[slot];
  if (!s?.win || s.win.isDestroyed()) return;
  s.win.setPosition(Math.round(x), Math.round(y));
});

ipcMain.handle('get-cursor-pos', () => screen.getCursorScreenPoint());

ipcMain.on('timer-alert', (_event, slot = 'primary') => {
  const s = petSlots[slot];
  if (!s?.win || s.win.isDestroyed()) return;
  s.win.show();
  s.win.setAlwaysOnTop(true, 'screen-saver');
  setTimeout(() => {
    if (s?.win && !s.win.isDestroyed()) s.win.setAlwaysOnTop(true);
  }, 5000);
});

ipcMain.handle('get-pet-size', () => loadSettings().size);

ipcMain.handle('get-selected-breed', (_event, slot = 'primary') => {
  const settings = loadSettings();
  if (slot === 'secondary') return settings.secondBreed || 'clownfish';
  return settings.breed;
});

ipcMain.handle('get-available-pets', () => getAvailablePetIds());

ipcMain.on('select-breed', (_event, { breedId, slot = 'primary' }) => {
  const pet = catalog.pets.find((p) => p.id === breedId);
  if (!pet || !isPetReady(pet)) return;

  if (slot === 'secondary') {
    saveSettings({ secondBreed: breedId });
    if (!petSlots.secondary?.win || petSlots.secondary.win.isDestroyed()) {
      createPetSlot('secondary', breedId);
    } else {
      petSlots.secondary.roamState.breedId = breedId;
      petSlots.secondary.roamState.category = pet.category;
      petSlots.secondary.win.webContents.send('breed-changed', breedId);
    }
    refreshTrayMenu();
  } else {
    saveSettings({ breed: breedId });
    if (petSlots.primary?.win && !petSlots.primary.win.isDestroyed()) {
      petSlots.primary.roamState.breedId = breedId;
      petSlots.primary.roamState.category = pet.category;
      petSlots.primary.win.webContents.send('breed-changed', breedId);
    }
  }
});

ipcMain.on('show-context-menu', (event, slot = 'primary') => {
  const s = petSlots[slot];
  if (!s) return;
  const rs = s.roamState;
  rs.pausedByUI = true;
  let openedPopover = false;
  const remainingQuietMin = Math.max(0, Math.ceil((rs.quietNapUntil - Date.now()) / 60000));
  const isQuietActive = remainingQuietMin > 0;
  const catMeta = catalog.categories[rs.category] || catalog.categories.cat;
  const settings = loadSettings();
  const hasSecond = Boolean(petSlots.secondary?.win && !petSlots.secondary.win.isDestroyed());

  const menu = Menu.buildFromTemplate([
    ...(isQuietActive
      ? [
          {
            label: `☀️ Wake Up Now (Quiet Nap: ${remainingQuietMin}m left)`,
            click: () => {
              rs.quietNapUntil = 0;
              event.sender.send('wake-cat');
            },
          },
          { type: 'separator' },
        ]
      : []),
    {
      label: slot === 'secondary' ? '🐾 Change 2nd Pet...' : '🐾 Choose Pet (Cat / Dog / Fish / Bird)...',
      click: () => openPickerWindow(slot),
    },
    ...(slot === 'primary'
      ? [
          {
            label: hasSecond ? '✖️ Remove 2nd Pet' : '➕ Add 2nd Pet on Screen...',
            click: () => (hasSecond ? removeSecondaryPet() : openPickerWindow('secondary')),
          },
        ]
      : [
          {
            label: '✖️ Remove This 2nd Pet',
            click: () => removeSecondaryPet(),
          },
        ]),
    {
      label: '🍅 Start Pomodoro (25m/5m)',
      click: () => event.sender.send('start-pomodoro'),
    },
    {
      label: '😴 Quiet Nap (Do Not Disturb)...',
      click: () => {
        openedPopover = true;
        event.sender.send('open-quiet');
      },
    },
    {
      label: '⏰ Set Reminder Timer',
      click: () => {
        openedPopover = true;
        event.sender.send('open-timer');
      },
    },
    { type: 'separator' },
    ...catMeta.actions.map((act) => ({
      label: act.label,
      click: () => event.sender.send('cat-action', act.id),
    })),
    {
      label: catMeta.teaseLabel,
      type: 'checkbox',
      checked: rs.teaseMode,
      click: (item) => {
        rs.teaseMode = item.checked;
        event.sender.send('toggle-tease', item.checked);
        refreshTrayMenu();
      },
    },
    {
      label: isQuietActive || rs.catState === 'sleep' ? '☀️ Wake Up' : '😴 Take a Nap',
      click: () => {
        if (isQuietActive || rs.catState === 'sleep') {
          rs.quietNapUntil = 0;
          event.sender.send('wake-cat');
        } else {
          event.sender.send('cat-action', 'sleep');
        }
      },
    },
    { type: 'separator' },
    {
      label: '📐 Pet Size',
      submenu: [
        { label: 'Small', type: 'radio', checked: settings.size === 'small', click: () => applySizeSetting('small') },
        { label: 'Medium', type: 'radio', checked: settings.size === 'medium', click: () => applySizeSetting('medium') },
        { label: 'Large', type: 'radio', checked: settings.size === 'large', click: () => applySizeSetting('large') },
      ],
    },
    {
      label: '👻 Ghost Mode (Click-Through)',
      type: 'checkbox',
      checked: ghostMode,
      click: (item) => setGhostMode(item.checked),
    },
    {
      label: '🔇 Mute Sounds',
      type: 'checkbox',
      checked: rs.muted,
      click: (item) => {
        rs.muted = item.checked;
        event.sender.send('toggle-mute', item.checked);
        refreshTrayMenu();
      },
    },
    {
      label: '🚀 Start on Login',
      type: 'checkbox',
      checked: settings.openAtLogin,
      click: (item) => {
        applyLoginItemSetting(item.checked);
        refreshTrayMenu();
      },
    },
    ...(process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)
      ? [
          {
            label: '⌨️ Enable Typing Reaction',
            click: () => systemPreferences.isTrustedAccessibilityClient(true),
          },
        ]
      : []),
    { type: 'separator' },
    {
      label: 'Quit Desktop Pet',
      click: () => app.quit(),
    },
  ]);

  menu.popup({
    window: BrowserWindow.fromWebContents(event.sender),
    callback: () => {
      if (!openedPopover) rs.pausedByUI = false;
    },
  });
});
