import { CAT_BREEDS, ANIMATION_STATES } from './breeds.js';
import { playHappyMeow } from './sound.js';

const previewCanvas = document.getElementById('preview-canvas');
const previewCtx = previewCanvas.getContext('2d');
const previewName = document.getElementById('preview-name');
const previewSubtitle = document.getElementById('preview-subtitle');
const previewBadge = document.getElementById('preview-state-badge');
const breedGrid = document.getElementById('breed-grid');
const applyBtn = document.getElementById('apply-btn');
const meowBtn = document.getElementById('meow-btn');
const closeBtn = document.getElementById('close-btn');
const chips = Array.from(document.querySelectorAll('.chip'));

const AUTO_SEQUENCE = [
  { state: 'idle', label: 'Idle', duration: 1600 },
  { state: 'walk', label: 'Walking', duration: 1800 },
  { state: 'happy', label: 'Happy', duration: 1400 },
  { state: 'stretch', label: 'Stretching', duration: 1400 },
  { state: 'jump', label: 'Jumping', duration: 1200 },
  { state: 'roll', label: 'Rolling', duration: 1400 },
];

const atlasCache = new Map();
let activeBreedId = 'mochi';
let selectedBreedId = 'mochi';
let previewMode = 'auto';
let autoStepIdx = 0;
let autoStepStart = performance.now();
let currentState = 'idle';
let frameIndex = 0;
let lastFrameTime = 0;

async function getBreedAssets(breedId) {
  if (atlasCache.has(breedId)) return atlasCache.get(breedId);
  const res = await fetch(`./assets/cats/${breedId}/atlas.json`);
  const data = await res.json();
  const img = new Image();
  img.src = `./assets/cats/${breedId}/atlas.png`;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });
  const entry = { data, img };
  atlasCache.set(breedId, entry);
  return entry;
}

function updatePreviewMeta() {
  const breed = CAT_BREEDS.find((b) => b.id === selectedBreedId) || CAT_BREEDS[0];
  previewName.textContent = breed.name;
  previewSubtitle.textContent = breed.subtitle;
  applyBtn.textContent =
    selectedBreedId === activeBreedId ? 'Active on Desktop ✓' : 'Put on Desktop';

  document.querySelectorAll('.breed-card').forEach((card) => {
    card.classList.toggle('selected', card.dataset.breed === selectedBreedId);
  });
}

async function buildBreedCards() {
  breedGrid.innerHTML = '';
  for (const breed of CAT_BREEDS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'breed-card';
    card.dataset.breed = breed.id;

    const thumb = document.createElement('canvas');
    thumb.width = 132;
    thumb.height = 132;

    const nameEl = document.createElement('span');
    nameEl.className = 'breed-card-name';
    nameEl.textContent = breed.name;

    const tagEl = document.createElement('span');
    tagEl.className = 'breed-card-tag';
    tagEl.textContent = breed.id === activeBreedId ? 'Current' : 'Preview';

    card.append(thumb, nameEl, tagEl);
    card.addEventListener('click', () => {
      selectedBreedId = breed.id;
      autoStepIdx = 0;
      autoStepStart = performance.now();
      frameIndex = 0;
      updatePreviewMeta();
    });
    card.addEventListener('dblclick', () => {
      selectedBreedId = breed.id;
      applySelection();
    });

    breedGrid.appendChild(card);

    // Draw sitting avatar onto card thumbnail
    getBreedAssets(breed.id).then(({ data, img }) => {
      const rect = data.frames.idle_0;
      const tCtx = thumb.getContext('2d');
      tCtx.clearRect(0, 0, thumb.width, thumb.height);
      if (rect) {
        tCtx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, thumb.width, thumb.height);
      }
    });
  }
  updatePreviewMeta();
}

function applySelection() {
  activeBreedId = selectedBreedId;
  window.electronAPI?.selectBreed(selectedBreedId);
  playHappyMeow();
  document.querySelectorAll('.breed-card').forEach((card) => {
    const tag = card.querySelector('.breed-card-tag');
    if (tag) tag.textContent = card.dataset.breed === activeBreedId ? 'Current' : 'Preview';
  });
  updatePreviewMeta();
}

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    previewMode = chip.dataset.mode;
    chips.forEach((c) => c.classList.toggle('active', c === chip));
    frameIndex = 0;
    lastFrameTime = performance.now();
    if (previewMode === 'auto') {
      autoStepIdx = 0;
      autoStepStart = performance.now();
    } else {
      currentState = previewMode;
      previewBadge.textContent = chip.textContent;
    }
  });
});

meowBtn.addEventListener('click', () => {
  playHappyMeow();
  currentState = 'happy';
  frameIndex = 0;
  previewBadge.textContent = 'Meow!';
  if (previewMode === 'auto') {
    autoStepStart = performance.now();
  }
});

applyBtn.addEventListener('click', applySelection);
closeBtn.addEventListener('click', () => window.close());

async function renderPreview(timestamp) {
  if (previewMode === 'auto') {
    const step = AUTO_SEQUENCE[autoStepIdx];
    if (timestamp - autoStepStart >= step.duration) {
      autoStepIdx = (autoStepIdx + 1) % AUTO_SEQUENCE.length;
      autoStepStart = timestamp;
      frameIndex = 0;
    }
    const nextStep = AUTO_SEQUENCE[autoStepIdx];
    currentState = nextStep.state;
    previewBadge.textContent = `Preview: ${nextStep.label}`;
  }

  const entry = atlasCache.get(selectedBreedId);
  if (entry) {
    const def = ANIMATION_STATES[currentState] || ANIMATION_STATES.idle;
    if (timestamp - lastFrameTime >= 1000 / def.fps) {
      lastFrameTime = timestamp;
      frameIndex = (frameIndex + 1) % def.frames.length;
    }
    const frameName = def.frames[frameIndex % def.frames.length];
    const rect = entry.data.frames[frameName];
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    if (rect) {
      previewCtx.drawImage(
        entry.img,
        rect.x,
        rect.y,
        rect.w,
        rect.h,
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
      );
    }
  }

  requestAnimationFrame(renderPreview);
}

async function init() {
  const current = await window.electronAPI?.getSelectedBreed();
  if (current) {
    activeBreedId = current;
    selectedBreedId = current;
  }
  await buildBreedCards();
  requestAnimationFrame(renderPreview);
}

init();
