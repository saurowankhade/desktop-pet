// Realistic domestic cat voice engine using meow_domestic.ogg
let audioCtx = null;
let muted = false;

const MEOW_SRC = './assets/meow_domestic.ogg';

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function setMuted(isMuted) {
  muted = Boolean(isMuted);
}

export function playHappyMeow() {
  if (muted) return;
  try {
    const audio = new Audio(MEOW_SRC);
    audio.volume = 0.85;
    audio.play().catch(() => {});
  } catch {
    // ignore playback error
  }
}

export function playTimerAlert() {
  if (muted) return;
  playHappyMeow();
  setTimeout(() => playHappyMeow(), 850);

  const ctx = getAudioContext();
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const start = now + 0.25 + idx * 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.2, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.46);
  });
}
