<div align="center">

<img src=".github/readme-images/riwayati-banner.jpg" alt="Riwayati (رواياتي) — Light Novels • Arabic TTS • iOS" width="100%" />

<br />

[![Build Riwayati iOS IPA](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml/badge.svg)](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)
![Platform](https://img.shields.io/badge/platform-iOS%20%7C%20iPadOS-0A84FF?style=flat-square&logo=apple&logoColor=white)
![Build](https://img.shields.io/badge/build-unsigned%20IPA%20(no%20Mac)-111827?style=flat-square&logo=githubactions&logoColor=white)
[![License: MIT](https://img.shields.io/badge/license-MIT-34D399?style=flat-square)](LICENSE)

**Riwayati (`رواياتي`) — a dedicated iOS light novel reader with Arabic TTS, custom open-book identity, and automated unsigned `.ipa` builds on GitHub Actions.**<br />
Maintained by **[ITzAkai](https://github.com/ITzAkai)** — no Mac, no Xcode, and no paid Apple Developer account required.

[Download Latest IPA](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml) · [Features](#-whats-inside) · [Install on iPhone](#-install-on-iphone) · [العربية](#-النسخة-العربية)

</div>

---

## ✨ What's Inside

| Feature | Details |
| :--- | :--- |
| **Custom Riwayati Identity** | New **`Riwayati`** home-screen name, custom 1024×1024 open-book & soundwave iOS app icon, and matching `#0B0F1A` dark splash screen. |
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
2. Click the latest green **`Build Riwayati iOS IPA`** run.
3. Scroll to **Artifacts** and download **`Riwayati-iOS-unsigned-ipa`**.
4. Unzip it to extract **`Riwayati-...-unsigned.ipa`**.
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
- Open **Actions → Build Riwayati iOS IPA → Run workflow**.

---

<div dir="rtl">

## 🇸🇦 النسخة العربية

**Riwayati (رواياتي)** هو قارئ روايات خفيفة مخصص لنظام **iOS و iPadOS**، بإشراف **[ITzAkai](https://github.com/ITzAkai)**. يأتي بهوية بصرية جديدة (أيقونة كتاب مفتوح يتحول إلى موجات صوتية + شاشة بداية داكنة)، ودعم كامل لقراءة الفصول العربية بالصوت، وإصلاحات خاصة بالآيفون، وبناء ملفات **`.ipa` غير موقّعة** تلقائياً عبر **GitHub Actions** — **بدون ماك، بدون Xcode، وبدون حساب مطوّر أبل مدفوع.**

### ✨ أبرز المميزات
- **هوية جديدة باسم Riwayati:** اسم التطبيق على الشاشة الرئيسية، أيقونة كتاب مفتوح احترافية بدقة 1024×1024، وشاشة بداية داكنة متناسقة (`#0B0F1A`).
- **قراءة صوتية عربية (3 خيارات):**
  - **صوت iOS العربي التلقائي:** يعمل أوفلاين ويتم اختياره تلقائياً للفصول العربية حتى لو لغة جهازك إنجليزية.
  - **أصوات Google WaveNet:** ضع مفتاح Google API الخاص بك لقراءة عربية طبيعية مع حد أمان للباقة المجانية ورجوع تلقائي لصوت الآيفون عند أي خطأ.
  - **SILMA على جهازك:** اربط التطبيق بخادم SILMA يعمل على كمبيوترك الشخصي لقراءة الفصول العربية محلياً.
- **خصوصية كاملة:** مفتاح `GOOGLE_TTS_KEY` وعنوان `SILMA_TTS_URL` يُحفظان محلياً على هاتفك فقط ويُستثنيان من النسخ الاحتياطي.
- **إصلاحات خاصة بـ iOS:** إصلاح مسار قاعدة بيانات SQLite عند التشغيل، دعم تسجيل الدخول بـ **Google Drive**، وحفظ الصور عبر منتقي الملفات الرسمي في iOS.
- **بناء سحابي سريع:** سير عمل مستقل مع حفظ ذاكرة Xcode المؤقتة بين البناءات لتسريع التجميع.

### 📲 طريقة التثبيت على الآيفون
1. افتح تبويب **[Actions](https://github.com/ITzAkai/lnreader-ios/actions/workflows/build-my-ios-ipa.yml)**.
2. ادخل على آخر بناء ناجح **`Build Riwayati iOS IPA`**.
3. من قسم **Artifacts** حمّل **`Riwayati-iOS-unsigned-ipa`** وفك الضغط عنه للحصول على ملف **`.ipa`**.
4. ثبّته على آيفونك باستخدام **Sideloadly** أو **AltStore** (بحساب Apple ID مجاني).
5. من إعدادات الآيفون: فعّل الوثوق بالتطبيق من **الإعدادات ← عام ← VPN وإدارة الجهاز** (وفعّل **Developer Mode** إذا طُلب منك).

</div>

---

## 📄 Credits & License

- Built on top of **[lnreader/lnreader](https://github.com/lnreader/lnreader)** by Rajarshee Chatterjee and contributors.
- Released under the **[MIT License](LICENSE)**.
