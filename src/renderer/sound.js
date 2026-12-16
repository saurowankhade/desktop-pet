// Multi-species realistic voice & sound engine (unique voice per character, short & clean)
let audioCtx = null;
let muted = false;

const CATEGORY_SOUNDS = {
  cat: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0 },
  dog: { src: './assets/sounds/dog_golden.m4a', volume: 0.8, maxMs: 0 },
  fish: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0 },
  bird: { src: './assets/sounds/bird_budgie.ogg', volume: 0.8, maxMs: 1600 },
  mascot: { src: './assets/sounds/mascot_panda.ogg', volume: 0.85, maxMs: 1800 },
};

const BREED_VOICES = {
  // Cats (realistic domestic meow with subtle breed pitch)
  mochi: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0, rate: 1.0 },
  tabby: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0, rate: 0.94 },
  british: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0, rate: 0.88 },
  tuxedo: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0, rate: 1.06 },
  indian: { src: './assets/meow_domestic.ogg', volume: 0.85, maxMs: 0, rate: 1.12 },

  // Dogs (5 unique clean barks/howls/pants)
  golden: { src: './assets/sounds/dog_golden.m4a', volume: 0.82, maxMs: 0 },
  corgi: { src: './assets/sounds/dog_corgi.m4a', volume: 0.8, maxMs: 0 },
  husky: { src: './assets/sounds/dog_husky.m4a', volume: 0.82, maxMs: 0 },
  pug: { src: './assets/sounds/dog_pug.m4a', volume: 0.82, maxMs: 0 },
  indian_dog: { src: './assets/sounds/dog_indian.m4a', volume: 0.8, maxMs: 0 },

  // Fish (bubbles + jump splash with subtle size pitch)
  goldfish: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0, rate: 1.0 },
  clownfish: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0, rate: 1.15 },
  betta: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0, rate: 0.92 },
  koi: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0, rate: 0.82 },
  bluetang: { src: './assets/sounds/fish_bubble.mp3', volume: 0.85, maxMs: 0, rate: 1.08 },

  // Birds (5 unique short clean bird calls)
  budgie: { src: './assets/sounds/bird_budgie.ogg', volume: 0.82, maxMs: 1600 },
  cockatiel: { src: './assets/sounds/bird_cockatiel.ogg', volume: 0.82, maxMs: 1600 },
  lovebird: { src: './assets/sounds/bird_lovebird.m4a', volume: 0.82, maxMs: 0 },
  ringneck: { src: './assets/sounds/bird_ringneck.m4a', volume: 0.82, maxMs: 0 },
  sparrow: { src: './assets/sounds/bird_sparrow.m4a', volume: 0.82, maxMs: 0 },

  // Mascots (5 unique real/clean voices)
  panda: { src: './assets/sounds/mascot_panda.ogg', volume: 0.88, maxMs: 1800 },
  dragon: { src: './assets/sounds/mascot_dragon.m4a', volume: 0.8, maxMs: 0 },
  rabbit: { src: './assets/sounds/mascot_rabbit.m4a', volume: 0.88, maxMs: 0 },
  fox: { src: './assets/sounds/mascot_fox.ogg', volume: 0.85, maxMs: 1700 },
  penguin: { src: './assets/sounds/mascot_penguin.ogg', volume: 0.85, maxMs: 1700 },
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

function playClip(src, volume = 0.8, maxDurationMs = 0, playbackRate = 1.0) {
  if (muted) return;
  try {
    const audio = new Audio(src);
    audio.volume = volume;
    if (playbackRate && playbackRate !== 1.0) {
      audio.playbackRate = playbackRate;
    }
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
  if (breedId && BREED_VOICES[breedId]) {
    const v = BREED_VOICES[breedId];
    playClip(v.src, v.volume, v.maxMs || 0, v.rate || 1.0);
    return;
  }
  const cfg = CATEGORY_SOUNDS[category] || CATEGORY_SOUNDS.cat;
  playClip(cfg.src, cfg.volume, cfg.maxMs || 0, 1.0);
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

export function playWakeUpSound(category = 'cat', breedId = '') {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.34);
    });
  } catch {
    // ignore audio context error
  }
  setTimeout(() => playPetSound(category, 'happy', breedId), 220);
}
