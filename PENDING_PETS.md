# Pending Desktop Pet Categories & Sprite Atlas Reference

This document tracks all pending sprite packs for **Dogs**, **Fish**, and **Birds** so they can be generated and compiled cleanly once image-generation quota resets.

> **Platform code, audio files, species-specific menus, roaming styles, and the 4-tab Pet Picker UI are already implemented** in [src/shared/catalog.json](src/shared/catalog.json), [src/main.js](src/main.js), [src/renderer/sound.js](src/renderer/sound.js), [src/renderer/cat.js](src/renderer/cat.js), and [src/renderer/picker.js](src/renderer/picker.js).
> As soon as `atlas.png` and `atlas.json` are placed in each pet's `atlasDir` folder below, the app unlocks that pet automatically.

---

## 1. Status Overview

| Category | Status | Audio Asset (Ready) | Breeds / Species |
| :--- | :--- | :--- | :--- |
| **🐱 Cats** | **5 / 5 Ready** | `src/renderer/assets/meow_domestic.ogg` | `mochi`, `tabby`, `british`, `tuxedo`, `indian` |
| **🐶 Dogs** | **Sprites Pending** | `src/renderer/assets/sounds/dog_bark.mp3` | `golden`, `corgi`, `husky`, `pug`, `indian_dog` |
| **🐠 Fish** | **Sprites Pending** | `src/renderer/assets/sounds/fish_bubble.mp3`, `fish_splash.mp3` | `goldfish`, `clownfish`, `betta`, `koi`, `bluetang` |
| **🐦 Birds** | **Sprites Pending** | `src/renderer/assets/sounds/bird_chirp.mp3` | `budgie`, `cockatiel`, `lovebird`, `ringneck`, `sparrow` |

---

## 2. Target Folders & Atlas Spec (All Breeds)

Every pet uses the same **32-frame** `2048×1024` transparent PNG (`atlas.png` — 8 columns × 4 rows of `256×256` cells) + `atlas.json` matching [src/renderer/breeds.js](src/renderer/breeds.js):

### Required Frame Keys (`atlas.json`)
- **Sheet 1 (16 frames):**
  - Row 1: `idle_0`, `idle_1`, `idle_2`, `idle_3`
  - Row 2: `type_0`, `type_1`, `type_2`, `type_3`
  - Row 3: `groom_0`, `groom_1`, `happy_0`, `happy_1`
  - Row 4: `sleep_0`, `sleep_1`, `roll_0`, `roll_1`
- **Sheet 2 (16 frames):**
  - Row 1: `walk_0`, `walk_1`, `walk_2`, `walk_3`
  - Row 2: `pounce_0`, `pounce_1`, `pounce_2`, `pounce_3`
  - Row 3: `stretch_0`, `stretch_1`, `jump_0`, `jump_1`
  - Row 4: `eat_0`, `eat_1`, `drag_0`, `alert_0`

### Art Style & Green-Screen Guidelines
- **Art style:** 2D digital cel-shaded illustration with clean thin dark outlines and soft fur/scale/feather shading (matching Mochi/Tabby/Indian Billi).
- **Background:** Flat uniform bright chroma-green (`#00FF00`), NO grid lines, NO text, NO labels, NO ground shadows.
- **Post-processing:** Flood-fill `#00FF00` from cell edges, clear lower-half enclosed leg gaps (`y > 0.55 * height`), apply 2px green despill, and scale uniformly into `256×256` cells aligned to baseline `y = 244` (centered vertically for `jump_*` and `drag_0`). *(Guard green/blue irises so green-eyed/green-feathered pets like Indian Ringneck keep solid eye/feather color—for green-feathered birds like `ringneck` or `lovebird`, use a flat `#FF00FF` magenta background instead of `#00FF00`!)*

---

## 3. 🐶 Dogs (5 Pending Breeds)

| ID | Name | Visual Prompt Notes | Target Folder |
| :--- | :--- | :--- | :--- |
| `golden` | Golden Retriever | Warm golden-cream fluffy coat, floppy ears, happy tongue-out smile, brown eyes | `src/renderer/assets/pets/dog/golden/` |
| `corgi` | Corgi | Pembroke Welsh Corgi, ginger-tan & white coat, big upright ears, stubby legs, fluffy white chest | `src/renderer/assets/pets/dog/corgi/` |
| `husky` | Siberian Husky | Plush gray/black & white husky coat, upright pointed ears, bright ice-blue eyes, curled fluffy tail | `src/renderer/assets/pets/dog/husky/` |
| `pug` | Pug | Fawn pug with wrinkled dark muzzle/face mask, floppy dark ears, curly tail, big dark eyes | `src/renderer/assets/pets/dog/pug/` |
| `indian_dog` | Indian Desi Dog | Indian Pariah dog, sleek short tan/fawn coat, white chest/paws, alert upright/semi-tipped ears, curled tail | `src/renderer/assets/pets/dog/indian_dog/` |

### Dog Pose Mapping (4×4 Sheets)
- **Sheet 1:** Row 1 sitting idle (4f); Row 2 sitting front paws lifting/tapping for shake-paw/typing (4f); Row 3 panting happily (2f) + joyful `^ ^` happy smile (2f); Row 4 curled sleeping (2f) + belly-rub roll on back (2f).
- **Sheet 2:** Row 1 side-profile right-facing 4-leg walk (4f); Row 2 playful zoomies/run (4f); Row 3 play-bow stretch (2f) + joyful jump (2f); Row 4 eating a dog bone (2f) + front dangling drag pose (1f) + excited waving paw (1f).

---

## 4. 🐠 Fish (5 Pending Species)

> **Note:** Fish reuse the same 32 frame keys so the animation engine works identically, but every pose depicts **natural aquatic swimming/floating** (no legs, no walking on ground).

| ID | Name | Visual Prompt Notes | Target Folder |
| :--- | :--- | :--- | :--- |
| `goldfish` | Goldfish | Classic orange-gold fantail goldfish with flowing translucent tail & fins | `src/renderer/assets/pets/fish/goldfish/` |
| `clownfish` | Clownfish | Bright orange reef clownfish with crisp white & black vertical bands | `src/renderer/assets/pets/fish/clownfish/` |
| `betta` | Betta Fish | Royal sapphire-blue & crimson flowing long-finned Betta fighting fish | `src/renderer/assets/pets/fish/betta/` |
| `koi` | Koi | Graceful white & red-orange Kohaku Koi fish with delicate barbels | `src/renderer/assets/pets/fish/koi/` |
| `bluetang` | Blue Tang | Vibrant royal-blue reef fish with black palette markings and bright yellow tail | `src/renderer/assets/pets/fish/bluetang/` |

### Fish Pose Mapping (4×4 Sheets)
- **Sheet 1:** Row 1 gentle hover/idle facing forward-3/4 (4f fin flutter); Row 2 excited fin-flap reacting to typing (4f); Row 3 calm glide (2f) + blowing cute water bubbles happy pose (2f); Row 4 peaceful floating sleep with eyes closed (2f) + playful barrel-spin/loop (2f).
- **Sheet 2:** Row 1 side-profile right-facing smooth swim cycle (4f tail/fin wave); Row 2 fast dart/swim (4f); Row 3 curved glide (2f) + water-splash upward leap (2f); Row 4 nibbling fish flakes (2f) + front surprised dangle (1f) + happy bubble-alert pose (1f).

---

## 5. 🐦 Birds (5 Pending Species)

> **Important:** For green-feathered birds (`ringneck`, `lovebird`), generate on flat **magenta (`#FF00FF`)** instead of `#00FF00` so green feathers aren't keyed out!

| ID | Name | Visual Prompt Notes | Target Folder |
| :--- | :--- | :--- | :--- |
| `budgie` | Budgie | Sky-blue & white parakeet with wavy black wing bars, cute cere & cheerful round eyes | `src/renderer/assets/pets/bird/budgie/` |
| `cockatiel` | Cockatiel | Soft gray & creamy-yellow cockatiel with tall yellow crest and bright orange cheek patches | `src/renderer/assets/pets/bird/cockatiel/` |
| `lovebird` | Lovebird | Emerald-green body with peach-pink face/head and warm coral beak *(use `#FF00FF` bg)* | `src/renderer/assets/pets/bird/lovebird/` |
| `ringneck` | Indian Ringneck | Vibrant emerald-green Indian Ringneck parakeet with red beak and rose-black neck ring *(use `#FF00FF` bg)* | `src/renderer/assets/pets/bird/ringneck/` |
| `sparrow` | House Sparrow | Warm brown & chestnut-striped tiny house sparrow with plump round belly | `src/renderer/assets/pets/bird/sparrow/` |

### Bird Pose Mapping (4×4 Sheets)
- **Sheet 1:** Row 1 perched calm idle facing 3/4 front (4f head tilt/blink); Row 2 cheerful wing-flap / beak-tap typing pose (4f); Row 3 preening chest/wing feathers (2f) + happy singing with musical chirp expression `^ ^` (2f); Row 4 sleeping tucked head under wing (2f) + playful tilted/rolling puff pose (2f).
- **Sheet 2:** Row 1 side-profile right-facing hop/flap movement (4f); Row 2 mid-air flying wingbeat cycle (4f); Row 3 wing stretch (2f) + joyful flutter jump (2f); Row 4 pecking sunflower seeds (2f) + gentle hovered drag pose (1f) + excited singing alert pose (1f).
