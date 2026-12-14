// Multi-species realistic voice & sound engine (Cat, Dog, Fish, and 5 unique Bird voices)
let audioCtx = null;
let muted = false;

const CATEGORY_SOUNDS = {
  cat: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0 },
  dog: { src: './assets/sounds/dog_bark.mp3', volume: 0.78, maxMs: 1700 },
  fish: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0 },
  bird: { src: './assets/sounds/bird_budgie.ogg', volume: 0.8, maxMs: 1800 },
};

const BIRD_VOICES = {
  budgie: { src: './assets/sounds/bird_budgie.ogg', volume: 0.82, maxMs: 1800 },
  cockatiel: { src: './assets/sounds/bird_cockatiel.ogg', volume: 0.82, maxMs: 1800 },
  lovebird: { src: './assets/sounds/bird_lovebird.ogg', volume: 0.8, maxMs: 1800 },
  ringneck: { src: './assets/sounds/bird_ringneck.mp3', volume: 0.82, maxMs: 1800 },
  sparrow: { src: './assets/sounds/bird_sparrow.mp3', volume: 0.82, maxMs: 1800 },
};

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

function playClip(src, volume = 0.8, maxDurationMs = 0) {
  if (muted) return;
  try {
    const audio = new Audio(src);
    audio.volume = volume;
    audio.play().catch(() => {});

    if (maxDurationMs > 0) {
      setTimeout(() => {
        const fade = setInterval(() => {
          if (audio.volume > 0.06) {
            audio.volume = Math.max(0, audio.volume - 0.06);
          } else {
            clearInterval(fade);
            audio.pause();
            audio.currentTime = 0;
          }
        }, 40);
      }, maxDurationMs);
    }
  } catch {
    // ignore playback error
  }
}

export function playPetSound(category = 'cat', action = 'happy', breedId = '') {
  if (muted) return;
  if (category === 'fish' && action === 'jump') {
    playClip('./assets/sounds/fish_splash.mp3', 0.8);
    return;
  }
  if (category === 'bird' && BIRD_VOICES[breedId]) {
    const b = BIRD_VOICES[breedId];
    playClip(b.src, b.volume, b.maxMs);
    return;
  }
  const cfg = CATEGORY_SOUNDS[category] || CATEGORY_SOUNDS.cat;
  playClip(cfg.src, cfg.volume, cfg.maxMs);
}

// Backwards-compatible alias
export function playHappyMeow() {
  playPetSound('cat', 'happy');
}

export function playTimerAlert(category = 'cat', breedId = '') {
  if (muted) return;
  playPetSound(category, 'alert', breedId);
  setTimeout(() => playPetSound(category, 'happy', breedId), 950);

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
