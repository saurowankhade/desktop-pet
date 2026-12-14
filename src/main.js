const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, systemPreferences } = require('electron');
const path = require('path');
const fs = require('fs');
const catalog = require('./shared/catalog.json');
let uIOhook = null;
try {
  uIOhook = require('uiohook-napi').uIOhook;
} catch {
  // Optional native hook fallback
}

let mainWindow = null;
let pickerWindow = null;
let tray = null;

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
  const defaults = { breed: 'mochi', openAtLogin: true };
  try {
    const raw = fs.readFileSync(getSettingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    const pet = catalog.pets.find((p) => p.id === parsed.breed);
    return {
      breed: pet && isPetReady(pet) ? pet.id : 'mochi',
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

function loadSelectedBreed() {
  return loadSettings().breed;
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
let roamState = {
  isDragging: false,
  pausedByUI: false,
  teaseMode: false,
  muted: false,
  quietNapUntil: 0,
  category: 'cat',
  catState: 'idle',
  x: 0,
  y: 0,
  targetX: null,
  targetY: null,
  pauseUntil: Date.now() + 1500,
  facingLeft: false,
};

const APP_LOGO_PATH = path.join(__dirname, 'renderer', 'assets', 'logo.png');
const TRAY_ICON_PATH = path.join(__dirname, 'renderer', 'assets', 'tray-icon.png');

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenW, height: screenH } = primaryDisplay.workAreaSize;

  const winWidth = 260;
  const winHeight = 300;

  const startX = screenW - winWidth - 40;
  const startY = screenH - winHeight - 20;
  roamState.x = startX;
  roamState.y = startY;

  mainWindow = new BrowserWindow({
    width: winWidth,
    height: winHeight,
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
    },
  });

  // Keep above full-screen apps on macOS when possible
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  startRoamLoop();
  startTypingListener();
}

function startTypingListener() {
  if (!uIOhook) return;
  try {
    let lastSent = 0;
    uIOhook.on('keydown', () => {
      if (Date.now() < roamState.quietNapUntil) return;
      const now = Date.now();
      if (now - lastSent < 180) return; // throttle to ~5/sec
      lastSent = now;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('user-typing');
      }
    });
    uIOhook.start();
  } catch {
    // Accessibility permission may not be granted yet
  }
}

function startRoamLoop() {
  setInterval(() => {
    if (!mainWindow || roamState.isDragging || roamState.pausedByUI) return;
    if (Date.now() < roamState.quietNapUntil) return;
    const busyStates = ['happy', 'eat', 'alert', 'sleep', 'type', 'stretch', 'groom', 'roll', 'knead', 'jump', 'drag'];
    if (busyStates.includes(roamState.catState)) return;

    const { width: screenW, height: screenH } = screen.getPrimaryDisplay().workAreaSize;
    const maxX = Math.max(0, screenW - 260);
    const maxY = Math.max(0, screenH - 300);

    let dx = 0;
    let dy = 0;
    // Calm, non-distracting movement speed
    let speed = roamState.category === 'bird' ? 1.2 : roamState.category === 'fish' ? 0.75 : 0.65;

    if (roamState.teaseMode) {
      const cursor = screen.getCursorScreenPoint();
      const tx = Math.min(maxX, Math.max(0, cursor.x - 130));
      const ty = Math.min(maxY, Math.max(0, cursor.y - 180));
      dx = tx - roamState.x;
      dy = ty - roamState.y;
      speed = Math.min(5.5, Math.hypot(dx, dy) * 0.08);
    } else {
      if (roamState.targetX === null) {
        if (Date.now() < roamState.pauseUntil) return;
        // Gentle local strolls instead of zipping across the whole screen
        const stepRange = 360;
        roamState.targetX = Math.min(maxX, Math.max(0, roamState.x + (Math.random() - 0.5) * 2 * stepRange));
        roamState.targetY = Math.min(maxY, Math.max(0, roamState.y + (Math.random() - 0.5) * 2 * stepRange));
      }
      dx = roamState.targetX - roamState.x;
      dy = roamState.targetY - roamState.y;
    }

    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      roamState.x += (dx / dist) * speed;
      let wave = 0;
      if (roamState.category === 'fish') wave = Math.sin(Date.now() * 0.005) * 0.55;
      else if (roamState.category === 'bird') wave = Math.sin(Date.now() * 0.008) * 0.4;
      roamState.y = Math.min(maxY, Math.max(0, roamState.y + (dy / dist) * speed + wave));
      const newFacingLeft = dx < 0;
      let moveState = roamState.teaseMode && dist > 100 ? 'pounce' : 'walk';
      if (roamState.category === 'bird') {
        moveState = 'pounce'; // Birds fly while moving across the screen
      }
      if (roamState.catState !== moveState || roamState.facingLeft !== newFacingLeft) {
        roamState.catState = moveState;
        roamState.facingLeft = newFacingLeft;
        mainWindow.webContents.send('roam-update', { state: moveState, facingLeft: newFacingLeft });
      }
      mainWindow.setPosition(Math.round(roamState.x), Math.round(roamState.y));
    } else {
      roamState.targetX = null;
      roamState.targetY = null;
      // Rest calmly for 15–30 seconds between strolls so user can focus
      roamState.pauseUntil = Date.now() + 15000 + Math.random() * 15000;
      if (roamState.catState === 'walk' || roamState.catState === 'pounce') {
        roamState.catState = 'idle';
        mainWindow.webContents.send('roam-update', { state: 'idle', facingLeft: roamState.facingLeft });
      }
    }
  }, 16);
}

function openPickerWindow() {
  if (pickerWindow && !pickerWindow.isDestroyed()) {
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
    },
  });
  pickerWindow.loadFile(path.join(__dirname, 'renderer', 'picker.html'));
  pickerWindow.on('closed', () => {
    pickerWindow = null;
  });
}

function refreshTrayMenu() {
  if (!tray) return;
  const settings = loadSettings();
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '🐾 Choose Pet (Cat / Dog / Fish / Bird)...',
      click: () => openPickerWindow(),
    },
    {
      label: '😴 Quiet Nap (Do Not Disturb)...',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.webContents.send('open-quiet');
        }
      },
    },
    {
      label: '⏰ Set Reminder Timer...',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.webContents.send('open-timer');
        }
      },
    },
    {
      label: '🪑 Sit & Stay Calm',
      click: () => {
        if (mainWindow) mainWindow.webContents.send('cat-action', 'sit');
      },
    },
    {
      label: 'Feed Pet',
      click: () => {
        if (mainWindow) mainWindow.webContents.send('cat-action', 'eat');
      },
    },
    {
      label: 'Toggle Tease Mode (Chase Cursor)',
      type: 'checkbox',
      checked: roamState.teaseMode,
      click: (menuItem) => {
        roamState.teaseMode = menuItem.checked;
        if (mainWindow) mainWindow.webContents.send('toggle-tease', menuItem.checked);
      },
    },
    {
      label: 'Mute Pet Sounds',
      type: 'checkbox',
      checked: roamState.muted,
      click: (menuItem) => {
        roamState.muted = menuItem.checked;
        if (mainWindow) mainWindow.webContents.send('toggle-mute', menuItem.checked);
      },
    },
    {
      label: '🚀 Start on Login',
      type: 'checkbox',
      checked: settings.openAtLogin,
      click: (menuItem) => {
        applyLoginItemSetting(menuItem.checked);
      },
    },
    { type: 'separator' },
    {
      label: 'Reset Position',
      click: () => {
        if (!mainWindow) return;
        const { width, height } = screen.getPrimaryDisplay().workAreaSize;
        roamState.x = width - 300;
        roamState.y = height - 320;
        roamState.targetX = null;
        roamState.targetY = null;
        mainWindow.setPosition(roamState.x, roamState.y);
      },
    },
    ...(process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)
      ? [
          {
            label: '⌨️ Enable Typing Reaction (macOS Accessibility)',
            click: () => {
              systemPreferences.isTrustedAccessibilityClient(true);
            },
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
    if (mainWindow) mainWindow.show();
  });
}

app.whenReady().then(() => {
  app.setName('Desktop Pet');
  const settings = loadSettings();
  applyLoginItemSetting(settings.openAtLogin);
  roamState.category = getPetById(settings.breed).category;
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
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

// IPC Handlers
ipcMain.on('move-window', (_event, { dx, dy }) => {
  if (!mainWindow) return;
  roamState.x += dx;
  roamState.y += dy;
  mainWindow.setPosition(Math.round(roamState.x), Math.round(roamState.y));
});

ipcMain.on('set-roam-flags', (_event, flags) => {
  const { pauseDurationMs, ...rest } = flags;
  Object.assign(roamState, rest);
  if (typeof pauseDurationMs === 'number') {
    roamState.targetX = null;
    roamState.targetY = null;
    roamState.pauseUntil = Date.now() + pauseDurationMs;
  }
});

ipcMain.handle('get-screen-bounds', () => {
  return screen.getPrimaryDisplay().workAreaSize;
});

ipcMain.handle('get-window-position', () => {
  if (!mainWindow) return [0, 0];
  return mainWindow.getPosition();
});

ipcMain.on('set-window-pos', (_event, { x, y }) => {
  if (!mainWindow) return;
  mainWindow.setPosition(Math.round(x), Math.round(y));
});

ipcMain.handle('get-cursor-pos', () => {
  return screen.getCursorScreenPoint();
});

ipcMain.on('timer-alert', () => {
  if (!mainWindow) return;
  mainWindow.show();
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  setTimeout(() => {
    if (mainWindow) mainWindow.setAlwaysOnTop(true);
  }, 5000);
});

ipcMain.handle('get-selected-breed', () => {
  return loadSelectedBreed();
});

ipcMain.handle('get-available-pets', () => {
  return getAvailablePetIds();
});

ipcMain.on('select-breed', (_event, breedId) => {
  const pet = catalog.pets.find((p) => p.id === breedId);
  if (!pet || !isPetReady(pet)) return;
  saveSettings({ breed: breedId });
  roamState.category = pet.category;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('breed-changed', breedId);
  }
});

ipcMain.on('show-context-menu', (event) => {
  roamState.pausedByUI = true;
  let openedPopover = false;
  const remainingQuietMin = Math.max(
    0,
    Math.ceil((roamState.quietNapUntil - Date.now()) / 60000)
  );
  const isQuietActive = remainingQuietMin > 0;
  const catMeta = catalog.categories[roamState.category] || catalog.categories.cat;

  const menu = Menu.buildFromTemplate([
    ...(isQuietActive
      ? [
          {
            label: `☀️ Wake Up Now (Quiet Nap: ${remainingQuietMin}m left)`,
            click: () => {
              roamState.quietNapUntil = 0;
              event.sender.send('wake-cat');
            },
          },
          { type: 'separator' },
        ]
      : []),
    {
      label: '🐾 Choose Pet (Cat / Dog / Fish / Bird)...',
      click: () => openPickerWindow(),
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
      checked: roamState.teaseMode,
      click: (item) => {
        roamState.teaseMode = item.checked;
        event.sender.send('toggle-tease', item.checked);
      },
    },
    {
      label: isQuietActive || roamState.catState === 'sleep' ? '☀️ Wake Up' : '😴 Take a Nap',
      click: () => {
        if (isQuietActive || roamState.catState === 'sleep') {
          roamState.quietNapUntil = 0;
          event.sender.send('wake-cat');
        } else {
          event.sender.send('cat-action', 'sleep');
        }
      },
    },
    { type: 'separator' },
    {
      label: '🔇 Mute Sounds',
      type: 'checkbox',
      checked: roamState.muted,
      click: (item) => {
        roamState.muted = item.checked;
        event.sender.send('toggle-mute', item.checked);
        refreshTrayMenu();
      },
    },
    {
      label: '🚀 Start on Login',
      type: 'checkbox',
      checked: loadSettings().openAtLogin,
      click: (item) => {
        applyLoginItemSetting(item.checked);
        refreshTrayMenu();
      },
    },
    ...(process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false)
      ? [
          {
            label: '⌨️ Enable Typing Reaction',
            click: () => {
              systemPreferences.isTrustedAccessibilityClient(true);
            },
          },
        ]
      : []),
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ]);
  menu.popup({
    window: BrowserWindow.fromWebContents(event.sender),
    callback: () => {
      if (!openedPopover) roamState.pausedByUI = false;
    },
  });
});
