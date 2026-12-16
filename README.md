# Desktop Pet

A small desktop companion for macOS and Windows. Pick a cat, dog, fish, bird, or mascot. It lives on your desktop, roams around, reacts to you, and comes with a built-in Pomodoro and reminder timer.

[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-blue)](#download)
[![Built with Electron](https://img.shields.io/badge/built%20with-Electron-47848F)](https://www.electronjs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](#license)

## Demo

A quick look at Desktop Pet in action.

https://github.com/saurowankhade/desktop-pet/raw/main/docs/demo.mp4

If the video does not play inline, [watch it here](docs/demo.mp4).

## Features

- 25 pets across 5 categories: cats, dogs, fish, birds, and mascots. Each has its own look and sounds.
- Lives on your desktop. A transparent, frameless, always-on-top buddy that roams, naps, stretches, and plays.
- Interactive. Drag it anywhere, click it for a reaction, and feed or play with it from the right-click menu.
- Chase mode. Your pet follows your cursor around the screen.
- Ghost mode. Make the pet click-through so it stays out of your way.
- Two pets at once. Add a second pet on screen for company.
- Adjustable size. Choose small, medium, or large.
- Pomodoro timer. 25 minutes of focus, then a 5 minute break, right from the tray.
- Reminder timer. Set a countdown and your pet gets your attention when time is up.
- Quiet nap. A do-not-disturb mode where the pet rests and stops reacting for a set time.
- Pet sounds. Breed-specific meows, barks, chirps, and bubbles. You can mute them anytime.
- Typing reaction. The pet reacts when you type. On macOS this needs Accessibility permission.
- Start on login. Your companion is ready when you boot up.

### The pet lineup

| Category | Pets |
| --- | --- |
| Cats | Mochi (Ragdoll), Tabby, British Shorthair, Tuxedo, Indian Billi |
| Dogs | Golden Retriever, Corgi, Siberian Husky, Pug, Indian Desi Dog |
| Fish | Goldfish, Clownfish, Betta, Koi, Blue Tang |
| Birds | Budgie, Cockatiel, Lovebird, Indian Ringneck, House Sparrow |
| Mascots | Bao Panda, Puff Dragon, Bunbun Rabbit, Kitsu Fox, Pip Penguin |

## Download

[![Download for macOS](https://img.shields.io/badge/Download%20for%20macOS-.dmg-000000?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/saurowankhade/desktop-pet/releases/latest/download/Desktop.Pet-1.0.0-arm64.dmg)
&nbsp;
[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-.exe-0078D6?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/saurowankhade/desktop-pet/releases/latest/download/Desktop.Pet.Setup.1.0.0.exe)

Both buttons download the installer directly from the latest release. You can also browse all versions on the [GitHub Releases page](https://github.com/saurowankhade/desktop-pet/releases/latest).

New here? Watch the [demo video](docs/demo.mp4) first to see what Desktop Pet does.

### macOS

Option 1: without the Terminal

1. Download the `.dmg` from Releases.
2. Drag Desktop Pet.app into Applications.
3. Try opening it once, then go to System Settings, Privacy and Security, and click Open Anyway.

Option 2: one-step Terminal install (skips the Gatekeeper prompt)

```bash
# If you downloaded the .dmg to your Downloads folder:
bash scripts/install-mac.sh ~/Downloads/Desktop*.dmg

# Or pull the latest release with GitHub CLI:
gh auth login
bash scripts/install-mac.sh
```

### Windows

1. Download the `.exe` installer from Releases.
2. Run it. If SmartScreen appears, click More info, then Run anyway.

## Usage

- Right-click the pet, or use the menu-bar and system-tray icon, to open the menu.
- From there you can choose a pet, add a second pet, start a Pomodoro or reminder, start a quiet nap, toggle chase, ghost, and mute, change the size, and more.
- Drag the pet to move it. Use Reset Position to send it back to the corner.

On macOS, to enable the typing reaction, allow Desktop Pet under System Settings, Privacy and Security, Accessibility. You can also click Enable Typing Reaction in the menu.

## Development

Requires [Node.js](https://nodejs.org/) 18 or later. CI builds use Node 22.

```bash
# Clone and install
git clone https://github.com/saurowankhade/desktop-pet.git
cd desktop-pet
npm install

# Run in development
npm start

# Build installers
npm run build:mac    # macOS .dmg
npm run build:win    # Windows .exe
npm run build:all    # both
```

### Project structure

```
src/
├── main.js            # Electron main process: windows, tray, roaming, IPC
├── preload.js         # Secure bridge (contextIsolation, sandbox)
├── shared/
│   └── catalog.json   # Pet and category definitions
└── renderer/
    ├── index.html     # The pet window
    ├── cat.js         # Pet behavior, animations, timers
    ├── sound.js       # Sound playback
    ├── picker.html    # Pet picker UI
    └── assets/        # Sprite atlases, sounds, icons
```

Desktop Pet runs with safe defaults: `contextIsolation` and `sandbox` on, `nodeIntegration` off, navigation and new-window handlers locked down, and all permission requests denied.

## License

Released under the [MIT License](https://opensource.org/licenses/MIT).
