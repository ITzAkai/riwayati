<div align="center">

# LNReader iOS

**Light novel reader for iOS with Arabic TTS (System, Google WaveNet, & self-hosted SILMA) â€” built automatically as an unsigned `.ipa` via GitHub Actions. No Mac required.**

[![Build iOS IPA](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml/badge.svg)](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platform: iOS](https://img.shields.io/badge/platform-iOS-lightgrey.svg)](#install-on-iphone)

</div>

---

## Overview

**LNReader iOS** is maintained by **[ITzAkai](https://github.com/ITzAkai)** and focused on bringing a full, reliable **LNReader** experience to **iPhone and iPad** â€” with dedicated iOS fixes, Arabic text-to-speech engines, and automated cloud `.ipa` builds via GitHub Actions (`macos-26`).

### What's New & Changed for iOS
- **Arabic TTS (3 options):**
  - **Self-hosted SILMA** â€” read Arabic chapters using SILMA running on your own computer.
  - **Google WaveNet voices** â€” natural Arabic chapter narration via WaveNet.
  - **Automatic Arabic voice selection** â€” reads Arabic chapters using an Arabic iOS voice.
- **iOS Fixes:**
  - **Native iOS SQLite path** (`src/database/db.ts`) â€” uses the default iOS SQLite directory instead of the Android-only `../files/SQLite` path, with proper async error handling during startup.
  - **Google Drive sign-in on iOS** (`plugins/withGoogleIosSignIn.js`).
  - **Image saving & blank startup screen fixes** (`src/utils/saveImage.ts`, `src/utils/splashScreen.ts`).
- **Faster Cloud `.ipa` Builds:**
  - Standalone workflow (`.github/workflows/build-my-ios-ipa.yml`) with **Xcode compilation caching** between builds.

---

## Install on iPhone

1. Open the **[Actions](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)** tab.
2. Open the latest green **`Build My LNReader iOS IPA`** run.
3. Scroll down to **Artifacts** and download **`LNReader-my-unsigned-ipa`**.
4. Unzip the file to get **`LNReader-...-unsigned.ipa`**.
5. Install it onto your iPhone using **Sideloadly** or **AltStore** (free Apple ID â€” no paid Developer account needed).
6. On your iPhone, trust the developer profile under **Settings â†’ General â†’ VPN & Device Management** and enable **Developer Mode** if prompted.

---

## Trigger a New Build

- Push any commit to `main`, **or**
- Go to **Actions â†’ Build My LNReader iOS IPA â†’ Run workflow**.

---

## Credits & License

- Built on top of **[lnreader/lnreader](https://github.com/lnreader/lnreader)** by Rajarshee Chatterjee and contributors.
- Released under the **[MIT License](LICENSE)**.
