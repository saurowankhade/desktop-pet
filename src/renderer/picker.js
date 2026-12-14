import { ANIMATION_STATES, getCatalog } from './breeds.js';
import { playPetSound } from './sound.js';

const previewCanvas = document.getElementById('preview-canvas');
const previewCtx = previewCanvas.getContext('2d');
const previewPlaceholder = document.getElementById('preview-placeholder');
const placeholderEmoji = document.getElementById('placeholder-emoji');
const previewShadow = document.getElementById('preview-shadow');
const previewName = document.getElementById('preview-name');
const previewSubtitle = document.getElementById('preview-subtitle');
const previewTraits = document.getElementById('preview-traits');
const previewBadge = document.getElementById('preview-state-badge');
const previewChipsWrap = document.getElementById('preview-chips');
const breedGrid = document.getElementById('breed-grid');
const applyBtn = document.getElementById('apply-btn');
const soundBtn = document.getElementById('sound-btn');
const closeBtn = document.getElementById('close-btn');
const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
const chips = Array.from(document.querySelectorAll('.chip'));

const pickerSlot = new URLSearchParams(window.location.search).get('slot') || 'primary';

const AUTO_SEQUENCE = [
  { state: 'idle', label: 'Idle', duration: 1600 },
  { state: 'walk', label: 'Moving', duration: 1800 },
  { state: 'happy', label: 'Happy', duration: 1400 },
  { state: 'stretch', label: 'Active', duration: 1400 },
  { state: 'jump', label: 'Jumping', duration: 1200 },
  { state: 'roll', label: 'Rolling', duration: 1400 },
];

const atlasCache = new Map();
let catalog = null;
let availableIds = new Set();
let activeBreedId = 'mochi';
let currentTab = 'cat';
let selectedBreedId = 'mochi';
let previewMode = 'auto';
let autoStepIdx = 0;
let autoStepStart = performance.now();
let currentState = 'idle';
let frameIndex = 0;
let lastFrameTime = 0;

async function getBreedAssets(pet) {
  if (!availableIds.has(pet.id)) return null;
  if (atlasCache.has(pet.id)) return atlasCache.get(pet.id);
  const res = await fetch(`./${pet.atlasDir}/atlas.json`);
  const data = await res.json();
  const img = new Image();
  img.src = `./${pet.atlasDir}/atlas.png`;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });
  const entry = { data, img };
  atlasCache.set(pet.id, entry);
  return entry;
}

function getSelectedPet() {
  return catalog.pets.find((p) => p.id === selectedBreedId) || catalog.pets[0];
}

function updatePreviewMeta() {
  const pet = getSelectedPet();
  const catMeta = catalog.categories[pet.category];
  const isReady = availableIds.has(pet.id);

  previewName.textContent = pet.name;
  previewSubtitle.textContent = pet.subtitle;
  previewTraits.textContent = `Behaviors: ${catMeta.actions.map((a) => a.label).join(' • ')}`;
  soundBtn.textContent = `🔊 ${catMeta.soundLabel}`;

  previewPlaceholder.classList.toggle('hidden', isReady);
  previewCanvas.classList.toggle('hidden', !isReady);
  previewChipsWrap.classList.toggle('hidden', !isReady);
  previewShadow.classList.toggle('hidden', !isReady || pet.category === 'fish');
  placeholderEmoji.textContent = catMeta.emoji;

  const moveChip = chips.find((c) => c.dataset.mode === 'walk');
  if (moveChip) {
    const isFlyer = pet.category === 'bird' || pet.id === 'dragon';
    moveChip.textContent = isFlyer ? 'Fly' : pet.category === 'fish' ? 'Swim' : 'Walk';
  }

  if (!isReady) {
    previewBadge.textContent = 'Sprites Pending (Audio Ready)';
    applyBtn.disabled = true;
    applyBtn.textContent = 'Sprites Pending';
  } else {
    applyBtn.disabled = false;
    applyBtn.textContent =
      selectedBreedId === activeBreedId ? 'Active on Desktop ✓' : 'Put on Desktop';
    getBreedAssets(pet);
  }

  tabBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cat === currentTab);
  });

  document.querySelectorAll('.breed-card').forEach((card) => {
    card.classList.toggle('selected', card.dataset.breed === selectedBreedId);
  });
}

async function buildBreedCards() {
  breedGrid.innerHTML = '';
  const pets = catalog.pets.filter((p) => p.category === currentTab);
  const catMeta = catalog.categories[currentTab];

  for (const pet of pets) {
    const isReady = availableIds.has(pet.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'breed-card';
    card.dataset.breed = pet.id;

    if (isReady) {
      const thumb = document.createElement('canvas');
      thumb.width = 124;
      thumb.height = 124;
      card.appendChild(thumb);

      getBreedAssets(pet).then((entry) => {
        if (!entry) return;
        const rect = entry.data.frames.idle_0;
        const tCtx = thumb.getContext('2d');
        tCtx.clearRect(0, 0, thumb.width, thumb.height);
        if (rect) {
          tCtx.drawImage(entry.img, rect.x, rect.y, rect.w, rect.h, 0, 0, thumb.width, thumb.height);
        }
      });
    } else {
      const emojiBox = document.createElement('div');
      emojiBox.className = 'breed-card-emoji';
      emojiBox.textContent = catMeta.emoji;
      card.appendChild(emojiBox);
    }

    const nameEl = document.createElement('span');
    nameEl.className = 'breed-card-name';
    nameEl.textContent = pet.name;

    const tagEl = document.createElement('span');
    tagEl.className = 'breed-card-tag';
    tagEl.textContent = !isReady ? 'Pending' : pet.id === activeBreedId ? 'Current' : 'Preview';

    card.append(nameEl, tagEl);
    card.addEventListener('click', () => {
      selectedBreedId = pet.id;
      autoStepIdx = 0;
      autoStepStart = performance.now();
      frameIndex = 0;
      updatePreviewMeta();
    });
    card.addEventListener('dblclick', () => {
      if (!isReady) return;
      selectedBreedId = pet.id;
      applySelection();
    });

    breedGrid.appendChild(card);
  }
  updatePreviewMeta();
}

function applySelection() {
  if (!availableIds.has(selectedBreedId)) return;
  activeBreedId = selectedBreedId;
  const pet = getSelectedPet();
  window.electronAPI?.selectBreed(selectedBreedId, pickerSlot);
  playPetSound(pet.category, 'happy', pet.id);
  document.querySelectorAll('.breed-card').forEach((card) => {
    const tag = card.querySelector('.breed-card-tag');
    if (tag && availableIds.has(card.dataset.breed)) {
      tag.textContent = card.dataset.breed === activeBreedId ? 'Current' : 'Preview';
    }
  });
  updatePreviewMeta();
}

tabBtns.forEach((btn) => {
  btn.addEventListener('click', async () => {
    currentTab = btn.dataset.cat;
    const firstInTab = catalog.pets.find((p) => p.category === currentTab);
    if (firstInTab) selectedBreedId = firstInTab.id;
    autoStepIdx = 0;
    autoStepStart = performance.now();
    frameIndex = 0;
    await buildBreedCards();
  });
});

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

soundBtn.addEventListener('click', () => {
  const pet = getSelectedPet();
  playPetSound(pet.category, 'happy', pet.id);
  currentState = 'happy';
  frameIndex = 0;
  if (availableIds.has(pet.id)) {
    previewBadge.textContent = `${catalog.categories[pet.category].soundLabel}!`;
  }
  if (previewMode === 'auto') {
    autoStepStart = performance.now();
  }
});

applyBtn.addEventListener('click', applySelection);
closeBtn.addEventListener('click', () => window.close());

function renderPreview(timestamp) {
  const pet = getSelectedPet();
  const entry = atlasCache.get(selectedBreedId);

  if (availableIds.has(pet.id) && entry) {
    if (previewMode === 'auto') {
      const step = AUTO_SEQUENCE[autoStepIdx];
      if (timestamp - autoStepStart >= step.duration) {
        autoStepIdx = (autoStepIdx + 1) % AUTO_SEQUENCE.length;
        autoStepStart = timestamp;
        frameIndex = 0;
      }
      const nextStep = AUTO_SEQUENCE[autoStepIdx];
      const isFlyer = pet.category === 'bird' || pet.id === 'dragon';
      currentState = nextStep.state === 'walk' && isFlyer ? 'pounce' : nextStep.state;
      previewBadge.textContent = `Preview: ${nextStep.state === 'walk' && isFlyer ? 'Flying' : nextStep.label}`;
    } else if (previewMode === 'walk' && (pet.category === 'bird' || pet.id === 'dragon')) {
      currentState = 'pounce';
    }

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
  } else {
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
  }

  requestAnimationFrame(renderPreview);
}

async function init() {
  catalog = await getCatalog();
  const [current, avail] = await Promise.all([
    window.electronAPI?.getSelectedBreed(pickerSlot),
    window.electronAPI?.getAvailablePets(),
  ]);
  availableIds = new Set(avail || []);
  if (current) {
    activeBreedId = current;
    selectedBreedId = current;
    const pet = catalog.pets.find((p) => p.id === current);
    if (pet) currentTab = pet.category;
  }
  await buildBreedCards();
  requestAnimationFrame(renderPreview);
}

init();
