<div align="center">

<img src=".github/readme-images/lnreader-ios-banner.jpg" alt="LNReader iOS — Light Novels • Arabic TTS • Cloud-Built IPA" width="100%" />

<br />

[![Build iOS IPA](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml/badge.svg)](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)
![Platform](https://img.shields.io/badge/platform-iOS%20%7C%20iPadOS-0A84FF?style=flat-square&logo=apple&logoColor=white)
![Build](https://img.shields.io/badge/build-unsigned%20IPA%20(no%20Mac)-111827?style=flat-square&logo=githubactions&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-34D399?style=flat-square)](LICENSE)

**A dedicated iOS edition of LNReader with Arabic TTS, iOS-specific fixes, and automated unsigned `.ipa` builds on GitHub Actions.**<br />
Maintained by **[ITzAkai](https://github.com/ITzAkai)** — no Mac, no Xcode, and no paid Apple Developer account required.

[Download Latest IPA](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml) · [Features](#-whats-inside) · [Install on iPhone](#-install-on-iphone) · [Build Your Own](#-trigger-a-new-build)

</div>

---

## ✨ What's Inside

| Feature | Details |
| :--- | :--- |
| **Arabic Voice Reading (3 Modes)** | Read Arabic chapters with **automatic Arabic iOS voice**, **Google WaveNet**, or **self-hosted SILMA** running on your own computer. |
| **Privacy-First TTS Storage** | Your `GOOGLE_TTS_KEY` and `SILMA_TTS_URL` stay locally on your phone (MMKV) and are **excluded from backups**. |
| **Smart Fallback & Cap** | Google WaveNet stops short of the free monthly allowance and falls back cleanly to the iPhone's built-in voice on any error. |
| **iOS SQLite Startup Fix** | Uses the native iOS SQLite directory (`db.ts`) instead of Android's `../files/SQLite`, with proper async error handling on launch. |
| **Google Drive Sign-In** | Supports `GOOGLE_IOS_CLIENT_ID` via `plugins/withGoogleIosSignIn.js` with proper URL scheme registration. |
| **iOS Image Saving** | Saves images through the native iOS folder picker instead of Android's Storage Access Framework. |
| **Fast Cached Cloud Builds** | Standalone `build-my-ios-ipa.yml` workflow keeps Xcode's compilation cache between GitHub Actions runs. |

---

## 📲 Install on iPhone

1. Open the **[Actions](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)** tab.
2. Click the latest green **`Build My LNReader iOS IPA`** run.
3. Scroll to **Artifacts** and download **`LNReader-my-unsigned-ipa`**.
4. Unzip it to extract **`LNReader-...-unsigned.ipa`**.
5. Sideload it onto your iPhone using **Sideloadly** or **AltStore** with a free Apple ID.
6. On your iPhone, trust the developer profile under **Settings → General → VPN & Device Management** (and enable **Developer Mode** if prompted).

---

## 🔊 Arabic TTS Setup

Open the reader bottom sheet → **TTS tab** and choose your voice:
- **iOS Arabic Voice** — works offline right away (automatically selected for Arabic chapters even if your phone is set to English).
- **Google WaveNet** — paste your own Google API key (stays on device, excluded from backups).
- **SILMA (Your Computer)** — enter the local URL of your SILMA server (e.g., `http://192.168.1.5:8765/...`).

---

## 🛠 Trigger a New Build

- Push any commit to `main`, **or**
- Open **Actions → Build My LNReader iOS IPA → Run workflow**.

---

## 📄 Credits & License

- Built on top of **[lnreader/lnreader](https://github.com/lnreader/lnreader)** by Rajarshee Chatterjee and contributors.
- Released under the **[MIT License](LICENSE)**.
