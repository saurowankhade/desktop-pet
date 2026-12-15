#!/usr/bin/env bash
set -euo pipefail

REPO="saurowankhade/desktop-pet"
APP_NAME="Desktop Pet.app"
DEST_APP="/Applications/${APP_NAME}"
TMP_DIR="$(mktemp -d)"
MOUNT_POINT="${TMP_DIR}/mnt"

cleanup() {
  if mount | grep -q "${MOUNT_POINT}" 2>/dev/null; then
    hdiutil detach "${MOUNT_POINT}" -quiet -force || true
  fi
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

DMG_PATH="${1:-}"

if [[ -n "${DMG_PATH}" ]]; then
  if [[ ! -f "${DMG_PATH}" ]]; then
    echo "Error: DMG file not found: ${DMG_PATH}" >&2
    exit 1
  fi
  echo "Using local DMG: ${DMG_PATH}"
else
  DMG_PATH="${TMP_DIR}/DesktopPet.dmg"
  ARCH="$(uname -m)"

  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    echo "Downloading latest Desktop Pet macOS release via GitHub CLI..."
    gh release download --repo "${REPO}" --pattern "*.dmg" --dir "${TMP_DIR}"
    DMG_PATH="$(find "${TMP_DIR}" -maxdepth 1 -name "*.dmg" | head -n 1)"
  elif [[ -n "${GITHUB_TOKEN:-}" ]]; then
    echo "Downloading latest Desktop Pet macOS release using GITHUB_TOKEN..."
    ASSET_API_URL="$(
      curl -fsSL -H "Authorization: Bearer ${GITHUB_TOKEN}" "https://api.github.com/repos/${REPO}/releases/latest" \
      | python3 -c "
import json, sys
data = json.load(sys.stdin)
assets = [a for a in data.get('assets', []) if a['name'].endswith('.dmg')]
if not assets:
    sys.exit(1)
arch = '${ARCH}'
preferred = [a for a in assets if ('arm64' in a['name'].lower()) == (arch == 'arm64')]
print((preferred or assets)[0]['url'])
"
    )"
    curl -fL --progress-bar \
      -H "Authorization: Bearer ${GITHUB_TOKEN}" \
      -H "Accept: application/octet-stream" \
      -o "${DMG_PATH}" "${ASSET_API_URL}"
  else
    echo "This repo is private. Either:" >&2
    echo "  1) Pass a downloaded .dmg:  bash scripts/install-mac.sh ~/Downloads/Desktop*.dmg" >&2
    echo "  2) Log in with GitHub CLI:  gh auth login && bash scripts/install-mac.sh" >&2
    echo "  3) Export GITHUB_TOKEN:     GITHUB_TOKEN=ghp_xxx bash scripts/install-mac.sh" >&2
    exit 1
  fi
fi

if [[ -z "${DMG_PATH}" || ! -f "${DMG_PATH}" ]]; then
  echo "Error: Could not find a .dmg file to install." >&2
  exit 1
fi

echo "Mounting installer..."
mkdir -p "${MOUNT_POINT}"
hdiutil attach "${DMG_PATH}" -mountpoint "${MOUNT_POINT}" -nobrowse -quiet

SRC_APP="${MOUNT_POINT}/${APP_NAME}"
if [[ ! -d "${SRC_APP}" ]]; then
  SRC_APP="$(find "${MOUNT_POINT}" -maxdepth 2 -name "*.app" | head -n 1)"
fi
if [[ -z "${SRC_APP}" || ! -d "${SRC_APP}" ]]; then
  echo "Error: Could not locate ${APP_NAME} inside the DMG." >&2
  exit 1
fi

echo "Installing to /Applications..."
osascript -e 'tell application "Desktop Pet" to quit' >/dev/null 2>&1 || true
sleep 1
rm -rf "${DEST_APP}"
ditto "${SRC_APP}" "${DEST_APP}"
xattr -cr "${DEST_APP}" >/dev/null 2>&1 || true

hdiutil detach "${MOUNT_POINT}" -quiet || true

echo "Launching Desktop Pet..."
open "${DEST_APP}"
echo "Done! Desktop Pet is installed and running."
