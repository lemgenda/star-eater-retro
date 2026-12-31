# Godot 4 Native Cross-Platform Plan

Single native codebase for **Android**, **iOS**, and **Desktop** (Windows,
macOS, Linux), reusing the existing Cloudflare Worker backend
(`server/leaderboard`), `data/*.json` balance tables, and Futuristic assets.
All store developer accounts are deferred to the final phase of each platform.

## 1. Shared Foundation (All 3 Platforms)

No store developer accounts required for this entire phase.

### 1.1 Forced Updates and Data Sync

- [ ] Add `GET /v1/version` to `server/leaderboard` returning
  `minClientVersion` (global and per platform) and `dataHash`.
- [ ] Enforce `426 Upgrade Required` on authenticated API writes and score
  submissions when a client is below `minClientVersion`.
- [ ] Add a non-dismissible **Update required** screen in Godot that reads
  `GET /v1/version` on startup and app resume, blocking play on stale builds.
- [ ] Serve versioned `data/*.json` balance packs keyed by `dataHash` so
  balance tweaks sync across all devices without a store binary update.

### 1.2 Godot 4 Project Bootstrap

- [ ] Create the Godot 4 project targeting Vulkan/OpenGL ES (mobile) and
  Forward+/Compatibility (desktop).
- [ ] Configure a single data loader reading `data/*.json` (weapons, enemies,
  bosses, mastery, LemNet prices).
- [ ] Reuse Futuristic `1280x768` WebP spritesheets, hangar stills, and videos
  directly.
- [ ] Implement the HTTP client for `server/leaderboard` (auth, sessions,
  cloud saves, leaderboards, inbox, portraits, LemNet).

### 1.3 Gameplay and UI Parity

- [ ] Port core simulation loop, physics, hitboxes, waves, bosses, mini bosses,
  and Survival missions.
- [ ] Port Hangar, Profile (messages inbox, statistics, badges, account),
  Settings, and Staff tools exclusions (admin web only).
- [ ] Implement Retro (pixel-scaled), Modern (vector/clean), and Futuristic
  (WebP sheet) renderers.
- [ ] Implement touch joystick/buttons, keyboard/mouse, and gamepad input
  through one shared action map.
- [ ] Implement audio playback with volume controls, pause attenuation, and
  EN/HR localization.
- [ ] Add offline campaign support and local fallback storage when disconnected.

## 2. Android App

### 2.1 Before Store Account

- [ ] Configure Godot Android export template, Gradle build, adaptive icons,
  and splash screen.
- [ ] Enforce landscape orientation, fullscreen immersive mode, safe-area
  insets, haptics, and Android back-button pause handling.
- [ ] Add Google Play In-App Updates (`IMMEDIATE` mode) interface behind a
  build flag (no-op in local sideloaded builds).
- [ ] Build and test unsigned/debug APKs on real Android hardware: frame rate,
  sound, touch controls, sign-in, saves, and forced-update lock screen.

### 2.2 Last Step: Google Play Account

- [ ] Create Google Play Developer account (`D1`).
- [ ] Complete trader / non-trader declaration by 1 February 2027 (`D2`).
- [ ] Generate release keystore (stored outside the repository) and upload AAB.
- [ ] Run the 12-tester / 14-consecutive-day closed test.
- [ ] Publish EN/HR store listing, screenshots, age rating, and Data Safety
  form matching `legal.html#delete-account` (`D6`).

## 3. iOS App

### 3.1 Before Store Account

- [ ] Configure Godot iOS export template (Metal renderer), landscape lock,
  safe-area insets (Dynamic Island / home indicator), and haptics.
- [ ] Verify audio session handling (silent switch, interruptions) and WebP
  memory footprint on mobile targets.
- [ ] Confirm `426 Upgrade Required` routes players to the App Store link
  (no OTA code execution per App Store guideline 2.5.2).

### 3.2 Last Step: Apple Developer Account

- [ ] Enroll in the Apple Developer Program ($99/year).
- [ ] Set up macOS / Xcode signing (local Mac or GitHub Actions
  `macos-latest`).
- [ ] Distribute via TestFlight and verify on real iPhone and iPad hardware.
- [ ] Submit EN/HR App Store listing and privacy disclosures.

## 4. Desktop App (Windows, macOS, Linux)

### 4.1 Before Store Account

- [ ] Configure Godot desktop export presets for Windows, macOS, and Linux.
- [ ] Add windowed/fullscreen toggle, resolution scaling, and crisp
  keyboard/mouse/gamepad bindings.
- [ ] Design signed auto-updater client integrated with `GET /v1/version`.
- [ ] Build and test local unsigned executables on Windows and Linux.

### 4.2 Last Step: Code Signing and Distribution

- [ ] Obtain Windows/macOS code-signing certificates (or use Steamworks).
- [ ] Publish signed installers / releases and enable forced updates.
