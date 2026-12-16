import { playPetSound, playTimerAlert, playWakeUpSound, setMuted } from './sound.js';
import { ANIMATION_STATES as STATES, getCatalog } from './breeds.js';

const canvas = document.getElementById('cat-canvas');
const ctx = canvas.getContext('2d');
const catContainer = document.getElementById('cat-container');
const particlesEl = document.getElementById('particles');

const speechBubble = document.getElementById('speech-bubble');
const speechText = document.getElementById('speech-text');
const speechClose = document.getElementById('speech-close');

const timerPopover = document.getElementById('timer-popover');
const timerClose = document.getElementById('timer-close');
const timerMinutes = document.getElementById('timer-minutes');
const timerSeconds = document.getElementById('timer-seconds');
const timerMessage = document.getElementById('timer-message');
const timerRepeat = document.getElementById('timer-repeat');
const timerStartBtn = document.getElementById('timer-start');
const timerCancelBtn = document.getElementById('timer-cancel');
const timerCountdown = document.getElementById('timer-countdown');
const pomodoroBtn = document.getElementById('pomodoro-btn');
const timerChips = Array.from(document.querySelectorAll('.timer-chip'));

const petSlot = new URLSearchParams(window.location.search).get('slot') || 'primary';
const SIZE_PX = { small: 140, medium: 210, large: 270 };

function applyPetSize(sizeKey) {
  const px = SIZE_PX[sizeKey] || 210;
  document.documentElement.style.setProperty('--pet-size', `${px}px`);
}

const quietPopover = document.getElementById('quiet-popover');
const quietClose = document.getElementById('quiet-close');
const quietMinutes = document.getElementById('quiet-minutes');
const quietStartBtn = document.getElementById('quiet-start');
const quietWakeBtn = document.getElementById('quiet-wake');
const quietCountdown = document.getElementById('quiet-countdown');
const quietChips = Array.from(document.querySelectorAll('.quiet-chip'));

let atlasData = null;
let atlasImg = null;
let renderStarted = false;
let catalog = null;
let currentBreedId = 'mochi';
let currentCategory = 'cat';
let currentState = 'idle';
let frameIndex = 0;
let lastFrameTime = 0;
let stateRevertTimer = null;
let idleTimeout = null;
let timerInterval = null;
let remainingSeconds = 0;
let configuredSeconds = 0;
let quietNapActive = false;
let quietInterval = null;
let quietRemainingSec = 0;
let teaseMode = false;
let facingLeft = false;
let isDragging = false;
let didDrag = false;
let lastX = 0;
let lastY = 0;

function getCategoryMeta() {
  const base = catalog?.categories?.[currentCategory] || {
    alertPrefix: '🐾 Meow!',
    clickParticles: ['❤️', '✨'],
    feedParticle: '🐟',
    idleBehaviors: ['idle', 'idle', 'stretch', 'groom', 'roll', 'knead', 'jump'],
  };
  const pet = catalog?.pets?.find((p) => p.id === currentBreedId);
  return {
    ...base,
    ...(pet?.feedParticle ? { feedParticle: pet.feedParticle } : {}),
    ...(pet?.alertPrefix ? { alertPrefix: pet.alertPrefix } : {}),
  };
}

async function loadAtlas(breedId = currentBreedId) {
  if (!catalog) catalog = await getCatalog();
  const pet = catalog.pets.find((p) => p.id === breedId) || catalog.pets[0];
  currentBreedId = pet.id;
  currentCategory = pet.category;
  catContainer.classList.toggle('no-shadow', currentCategory === 'fish');

  const res = await fetch(`./${pet.atlasDir}/atlas.json`);
  const data = await res.json();
  const img = new Image();
  img.src = `./${pet.atlasDir}/atlas.png`;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });
  atlasData = data;
  atlasImg = img;
  if (!renderStarted) {
    renderStarted = true;
    requestAnimationFrame(renderLoop);
  }
}

function renderLoop(timestamp) {
  if (!atlasData || !atlasImg) return;
  const def = STATES[currentState] || STATES.idle;
  const interval = 1000 / def.fps;

  if (timestamp - lastFrameTime >= interval) {
    lastFrameTime = timestamp;
    frameIndex = (frameIndex + 1) % def.frames.length;
  }

  const frameName = def.frames[frameIndex % def.frames.length];
  const rect = atlasData.frames[frameName];

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (rect) {
    ctx.save();
    // Side-profile states (walk, pounce, stretch, jump, eat) flip horizontally when moving left
    const isDirectional = ['walk', 'pounce', 'stretch', 'jump', 'eat'].includes(currentState);
    if (isDirectional && facingLeft) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      atlasImg,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      0,
      0,
      canvas.width,
      canvas.height
    );
    ctx.restore();
  }

  requestAnimationFrame(renderLoop);
}

function setState(state, durationMs = 0) {
  if (!STATES[state]) state = 'idle';
  clearTimeout(stateRevertTimer);

  if (currentState !== state) {
    currentState = state;
    frameIndex = 0;
    lastFrameTime = performance.now();
  }

  catContainer.classList.toggle('airborne', state === 'drag' || state === 'jump');
  window.electronAPI?.setRoamFlags({ catState: state }, petSlot);

  if (durationMs > 0) {
    stateRevertTimer = setTimeout(() => {
      if (currentState === state) setState('idle');
    }, durationMs);
  }
}

function spawnParticle(symbol) {
  const el = document.createElement('span');
  el.className = 'particle';
  el.textContent = symbol;
  el.style.left = `${30 + Math.random() * 55}px`;
  particlesEl.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function resetIdleTimer() {
  clearTimeout(idleTimeout);
  idleTimeout = setTimeout(() => {
    if (currentState === 'idle' && !teaseMode && !isDragging) {
      setState('sleep');
      spawnParticle('💤');
    }
  }, 45000);
}

// Dragging & Happy Click (dragging also works silently during Quiet Nap so user can park pet anywhere)
catContainer.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  isDragging = true;
  didDrag = false;
  lastX = e.screenX;
  lastY = e.screenY;
  window.electronAPI?.setRoamFlags({ isDragging: true }, petSlot);
});

window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  const dx = e.screenX - lastX;
  const dy = e.screenY - lastY;
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
    if (!didDrag) {
      didDrag = true;
      if (!quietNapActive) setState('drag');
    }
    window.electronAPI?.moveWindow(dx, dy, petSlot);
    lastX = e.screenX;
    lastY = e.screenY;
  }
});

window.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  if (quietNapActive) {
    window.electronAPI?.setRoamFlags({ isDragging: false }, petSlot);
    setState('sleep');
    return;
  }
  if (didDrag) {
    // Sit calmly for 15s after drag & drop before resuming slow stroll
    window.electronAPI?.setRoamFlags({ isDragging: false, pauseDurationMs: 15000 }, petSlot);
    setState('idle');
    resetIdleTimer();
  } else {
    window.electronAPI?.setRoamFlags({ isDragging: false }, petSlot);
    const meta = getCategoryMeta();
    if (currentState === 'sleep') {
      setState('happy', 1500);
      spawnParticle('☀️');
      playWakeUpSound(currentCategory, currentBreedId);
      resetIdleTimer();
      return;
    }
    // Happy click interaction!
    playPetSound(currentCategory, 'happy', currentBreedId);
    setState('happy', 1400);
    meta.clickParticles.forEach((p) => spawnParticle(p));
    resetIdleTimer();
  }
});

// Make modals draggable anywhere (ignoring interactive form controls)
function makePopoverDraggable(el) {
  let draggingModal = false;
  let mx = 0;
  let my = 0;

  el.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, input, select, label')) return;
    draggingModal = true;
    mx = e.screenX;
    my = e.screenY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!draggingModal) return;
    const dx = e.screenX - mx;
    const dy = e.screenY - my;
    if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
      window.electronAPI?.moveWindow(dx, dy, petSlot);
      mx = e.screenX;
      my = e.screenY;
    }
  });

  window.addEventListener('mouseup', () => {
    draggingModal = false;
  });
}

makePopoverDraggable(timerPopover);
makePopoverDraggable(quietPopover);

// Right-click context menu
catContainer.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  window.electronAPI?.showContextMenu(petSlot);
});

// Speech bubble
function showSpeech(text) {
  speechText.textContent = text;
  speechBubble.classList.remove('hidden');
}

speechClose.addEventListener('click', () => {
  speechBubble.classList.add('hidden');
  if (currentState === 'alert') {
    setState(quietNapActive ? 'sleep' : 'idle');
  }
});

// Reminder Timer Logic
function formatTime(totalSec) {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerCancelBtn.classList.add('hidden');
  timerCountdown.classList.add('hidden');
  timerStartBtn.textContent = 'Set Reminder';
}

timerChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    timerChips.forEach((c) => c.classList.toggle('active', c === chip));
    timerMinutes.value = chip.dataset.mins;
    timerSeconds.value = '0';
  });
});

timerMinutes.addEventListener('input', () => {
  const val = timerMinutes.value;
  timerChips.forEach((c) => c.classList.toggle('active', c.dataset.mins === val && timerSeconds.value === '0'));
});

timerClose.addEventListener('click', () => {
  timerPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  window.electronAPI?.setRoamFlags({ pausedByUI: false }, petSlot);
});

timerCancelBtn.addEventListener('click', () => {
  pomodoroPhase = null;
  stopTimer();
});

let pomodoroPhase = null; // null | 'focus' | 'break'

function startPomodoro() {
  pomodoroPhase = 'focus';
  timerPopover.classList.add('hidden');
  quietPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  startQuietNap(25, () => {
    if (pomodoroPhase !== 'focus') return;
    pomodoroPhase = 'break';
    const meta = getCategoryMeta();
    window.electronAPI?.triggerTimerAlert(petSlot);
    setState('alert');
    showSpeech(`${meta.alertPrefix} 🍅 Focus done! Take a 5-min break!`);
    playTimerAlert(currentCategory, currentBreedId);

    clearInterval(timerInterval);
    remainingSeconds = 5 * 60;
    timerCountdown.textContent = formatTime(remainingSeconds);
    timerCountdown.classList.remove('hidden');
    timerCancelBtn.classList.remove('hidden');
    timerStartBtn.textContent = 'Restart';

    timerInterval = setInterval(() => {
      remainingSeconds -= 1;
      timerCountdown.textContent = formatTime(Math.max(0, remainingSeconds));
      if (remainingSeconds <= 0) {
        pomodoroPhase = null;
        stopTimer();
        window.electronAPI?.triggerTimerAlert(petSlot);
        setState('alert');
        showSpeech(`${meta.alertPrefix} 🍅 Break over! Ready for next focus?`);
        playTimerAlert(currentCategory, currentBreedId);
      }
    }, 1000);
  });

  const meta = getCategoryMeta();
  showSpeech(`${meta.alertPrefix} 🍅 25m Focus started (Quiet Nap ON)`);
  setTimeout(() => {
    if (speechText.textContent.includes('25m Focus started')) {
      speechBubble.classList.add('hidden');
    }
  }, 3000);
}

pomodoroBtn?.addEventListener('click', startPomodoro);

timerStartBtn.addEventListener('click', () => {
  pomodoroPhase = null;
  const mins = Math.max(0, parseInt(timerMinutes.value || '0', 10));
  const secs = Math.max(0, parseInt(timerSeconds.value || '0', 10));
  configuredSeconds = mins * 60 + secs;
  remainingSeconds = configuredSeconds;
  if (remainingSeconds <= 0) return;

  clearInterval(timerInterval);
  timerCountdown.textContent = formatTime(remainingSeconds);
  timerCountdown.classList.remove('hidden');
  timerCancelBtn.classList.remove('hidden');
  timerStartBtn.textContent = 'Update';

  // Close the modal immediately on accept and resume pet roaming
  timerPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  window.electronAPI?.setRoamFlags({ pausedByUI: false }, petSlot);
  const meta = getCategoryMeta();
  const label = formatTime(remainingSeconds);
  showSpeech(`${meta.alertPrefix} ⏰ Reminder set (${label})`);
  setTimeout(() => {
    if (speechText.textContent.includes('Reminder set')) {
      speechBubble.classList.add('hidden');
    }
  }, 2400);

  timerInterval = setInterval(() => {
    remainingSeconds -= 1;
    timerCountdown.textContent = formatTime(Math.max(0, remainingSeconds));

    if (remainingSeconds <= 0) {
      const msg = timerMessage.value || 'Take a break! 🐾';
      const meta = getCategoryMeta();
      timerPopover.classList.add('hidden');
      window.electronAPI?.setRoamFlags({ pausedByUI: false }, petSlot);
      window.electronAPI?.triggerTimerAlert(petSlot);
      setState('alert');
      showSpeech(`${meta.alertPrefix} ${msg}`);
      playTimerAlert(currentCategory, currentBreedId);

      if (timerRepeat.checked && configuredSeconds > 0) {
        remainingSeconds = configuredSeconds;
        timerCountdown.textContent = formatTime(remainingSeconds);
      } else {
        stopTimer();
      }
    }
  }, 1000);
});

// Quiet Nap (Focus / Do Not Disturb) Logic
function endQuietNap(skipWakeState = false) {
  clearInterval(quietInterval);
  quietInterval = null;
  quietRemainingSec = 0;
  quietNapActive = false;
  catContainer.classList.remove('quiet-locked');
  quietWakeBtn.classList.add('hidden');
  quietCountdown.classList.add('hidden');
  quietStartBtn.textContent = 'Sleep Quietly';
  window.electronAPI?.setRoamFlags({ quietNapUntil: 0, pausedByUI: false }, petSlot);
  if (!skipWakeState && currentState === 'sleep') {
    setState('happy', 1600);
    spawnParticle('☀️');
    playWakeUpSound(currentCategory, currentBreedId);
    const meta = getCategoryMeta();
    showSpeech(`${meta.alertPrefix} ☀️ Awake & ready!`);
    setTimeout(() => {
      if (speechText.textContent.includes('Awake & ready')) {
        speechBubble.classList.add('hidden');
      }
    }, 2400);
    resetIdleTimer();
  }
}

function startQuietNap(minutes, onComplete = null) {
  const secs = Math.max(60, Math.round(minutes * 60));
  clearInterval(quietInterval);
  quietNapActive = true;
  quietRemainingSec = secs;
  catContainer.classList.add('quiet-locked');
  quietPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  quietWakeBtn.classList.remove('hidden');
  quietCountdown.classList.remove('hidden');
  quietCountdown.textContent = formatTime(quietRemainingSec);
  quietStartBtn.textContent = 'Update';

  window.electronAPI?.setRoamFlags({
    quietNapUntil: Date.now() + secs * 1000,
    pausedByUI: false,
  }, petSlot);
  setState('sleep');
  spawnParticle('💤');

  quietInterval = setInterval(() => {
    quietRemainingSec -= 1;
    quietCountdown.textContent = formatTime(Math.max(0, quietRemainingSec));
    if (quietRemainingSec <= 0) {
      endQuietNap(Boolean(onComplete));
      if (onComplete) onComplete();
    }
  }, 1000);
}

quietChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    quietChips.forEach((c) => c.classList.toggle('active', c === chip));
    quietMinutes.value = chip.dataset.mins;
  });
});

quietMinutes.addEventListener('input', () => {
  const val = quietMinutes.value;
  quietChips.forEach((c) => c.classList.toggle('active', c.dataset.mins === val));
});

quietClose.addEventListener('click', () => {
  quietPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  window.electronAPI?.setRoamFlags({ pausedByUI: false }, petSlot);
});

quietStartBtn.addEventListener('click', () => {
  pomodoroPhase = null;
  const mins = Math.max(1, parseInt(quietMinutes.value || '30', 10));
  startQuietNap(mins);
});

quietWakeBtn.addEventListener('click', () => {
  pomodoroPhase = null;
  quietPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  endQuietNap();
});

// IPC listeners from Main process
window.electronAPI?.onOpenTimer(() => {
  quietPopover.classList.add('hidden');
  timerPopover.classList.remove('hidden');
  window.electronAPI?.setModalSize?.(true, 368, 430, petSlot);
  window.electronAPI?.setRoamFlags({ pausedByUI: true }, petSlot);
  if (!quietNapActive) setState('idle');
});

window.electronAPI?.onOpenQuiet(() => {
  timerPopover.classList.add('hidden');
  quietPopover.classList.remove('hidden');
  window.electronAPI?.setModalSize?.(true, 348, 340, petSlot);
  window.electronAPI?.setRoamFlags({ pausedByUI: true }, petSlot);
});

window.electronAPI?.onWakeCat(() => {
  pomodoroPhase = null;
  quietPopover.classList.add('hidden');
  window.electronAPI?.setModalSize?.(false, 0, 0, petSlot);
  endQuietNap();
});

window.electronAPI?.onStartPomodoro?.(() => {
  startPomodoro();
});

window.electronAPI?.onSizeChanged?.((sizeKey) => {
  applyPetSize(sizeKey);
});

window.electronAPI?.onCatAction((action) => {
  if (quietNapActive) return;
  resetIdleTimer();
  const meta = getCategoryMeta();
  if (action === 'sit') {
    window.electronAPI?.setRoamFlags({ pauseDurationMs: 120000 }, petSlot);
    setState('idle');
  } else if (action === 'eat') {
    setState('eat', 2400);
    spawnParticle(meta.feedParticle);
    playPetSound(currentCategory, 'eat', currentBreedId);
  } else if (action === 'sleep') {
    setState('sleep');
    spawnParticle('💤');
  } else if (action === 'happy') {
    setState('happy', 2200);
    meta.clickParticles.forEach((p) => spawnParticle(p));
    playPetSound(currentCategory, 'happy', currentBreedId);
  } else if (action === 'jump') {
    setState('jump', 1600);
    if (currentCategory === 'fish') spawnParticle('💦');
    playPetSound(currentCategory, 'jump', currentBreedId);
  } else if (action === 'knead') {
    setState('knead', 2200);
    playPetSound(currentCategory, 'knead', currentBreedId);
  } else if (['stretch', 'groom', 'roll', 'pounce'].includes(action)) {
    setState(action, 2200);
  }
});

window.electronAPI?.onToggleMute?.((isMuted) => {
  setMuted(isMuted);
});

window.electronAPI?.onToggleTease((enabled) => {
  teaseMode = enabled;
  window.electronAPI?.setRoamFlags({ teaseMode: enabled }, petSlot);
  if (enabled && currentState === 'sleep' && !quietNapActive) {
    setState('idle');
  }
});

window.electronAPI?.onRoamUpdate(({ state, facingLeft: isLeft }) => {
  if (quietNapActive) return;
  facingLeft = isLeft;
  if (state === 'idle' && (currentState === 'walk' || currentState === 'pounce')) {
    const behaviors = getCategoryMeta().idleBehaviors;
    const pick = behaviors[Math.floor(Math.random() * behaviors.length)];
    if (pick !== 'idle') {
      setState(pick, 2200);
      return;
    }
  }
  if (currentState !== state) {
    currentState = state;
    frameIndex = 0;
    lastFrameTime = performance.now();
    catContainer.classList.toggle('airborne', state === 'drag' || state === 'jump');
  }
});

let typingTimeout = null;
let lastTypeParticle = 0;
window.electronAPI?.onUserTyping(() => {
  if (quietNapActive) return;
  if (isDragging || currentState === 'alert' || currentState === 'eat') return;
  resetIdleTimer();
  if (currentState !== 'type') {
    setState('type');
  }
  const now = Date.now();
  if (now - lastTypeParticle > 1200) {
    lastTypeParticle = now;
    spawnParticle('⌨️');
  }
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    if (currentState === 'type') {
      setState('idle');
    }
  }, 1100);
});

window.electronAPI?.onBreedChanged?.(async (breedId) => {
  await loadAtlas(breedId);
  setState('happy', 1400);
  getCategoryMeta().clickParticles.forEach((p) => spawnParticle(p));
});

async function bootstrap() {
  catalog = await getCatalog();
  const [saved, sizeKey] = await Promise.all([
    window.electronAPI?.getSelectedBreed?.(petSlot),
    window.electronAPI?.getPetSize?.(),
  ]);
  applyPetSize(sizeKey || 'medium');
  await loadAtlas(saved || 'mochi');
  resetIdleTimer();
}

bootstrap();
