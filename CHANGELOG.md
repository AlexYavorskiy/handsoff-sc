# Handsoff SC · Changelog

## Handsoff SC 0.14.0 · Crew rescue dispatch

[Android APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Android.apk) · [Windows x64 ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Windows-x64.zip) · [Crew web app](https://rooms-production-b6be8285.up.railway.app/) · [Standalone Crew HTML](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) · [SHA-256](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/SHA256SUMS-0.14.0.txt)

In **Crew → Persistent → Systems**, a pilot can accept a location-specific evacuation call by voice on Android and Windows or by tapping **Accept SOS** on the map. The hosted web app supports the same manual controls. Persistent room creation requires a private creation key. Invited crew members can join with the link or room code.

- Say **“Crew, accept evacuation”**, listen to the call sign and location, then say **“Crew, confirm”**. If several calls are open, add the location or call sign. One pilot can take one SOS at a time. The server resolves simultaneous confirmations.
- The map shows **rescuer → caller**, the destination and current status. A line connects recent reports in the same chart view when the rescuer has reported an origin. Reports are voluntary. Live game positions stay local.
- Say **“Crew, arrived for rescue”** or **“Crew, cancel rescue”** and confirm. The caller clears the SOS. If the last rescuer screen disconnects, the call reopens. Reports expire after 30 minutes and clear on a service restart.

### Changes since the previous public release

Versions 0.8.0–0.13.0 were development builds. This release includes their changes.

| Version | Changes |
| --- | --- |
| 0.13.0 | Local voice announcements for incoming reports, help and evacuation. Separate switches per device and priority for urgent requests. |
| 0.12.0 | Spoken navigation queries and two-step position reports. Say the place name yourself to confirm. |
| 0.11.0 | Maps of Stanton, Pyro and Nyx, 51 named locations, private local position and shared crew reports. |
| 0.10.0 | Shared supplies, UEX links, operation maps, live pins and a custom background for the room. |
| 0.9.0 | Hosted Crew web app and invitation links. Friends can join from a browser. |
| 0.8.0 | Persistent rooms with individual return keys, roles, membership and reconnection. |

Windows ships as an unsigned portable application. The Android package uses the existing release signing key. Testing used simulated telemetry, synthetic speech and test rooms. Physical Android hardware, live microphone recognition and an in-game rescue still need field testing.

## Handsoff SC 0.7.0 · Crew, landing assistant and profile sync

[Android APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.7.0/Handsoff-SC-0.7.0-Android.apk) · [Windows x64 ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.7.0/Handsoff-SC-0.7.0-Windows-x64.zip) · [Crew HTML](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.7.0/Handsoff-Crew-0.7.0.html) · [SHA-256](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.7.0/SHA256SUMS-0.7.0.txt)

This release includes all changes since the public 0.3.0 build. Versions 0.4.0–0.6.0 were development builds.

### 0.7.0 · Internet rooms

- Host a room on your device. Friends enter an eight-character code without a VPN. The host keeps the app or tab open for the session.
- Rotate an invitation without disconnecting the crew, lock the room, remove a participant or reconnect after an interruption.
- Share the standalone HTML client with friends. Open the downloaded file locally in a WebRTC browser to host or join, pick roles, run a ready check and answer requests. Microphone and ship controls require the full app.

### 0.6.0 · Handsoff Crew

- Set up a LAN room with up to 16 participants including the host. Pick from eight roles, check readiness and send a request to one player or everyone. Recipients can accept, decline or report completion.
- Try a practice room with two simulated players. In the full app, say “Crew, ready check” as host, then “Crew, confirm”. Voice requests expire after 15 seconds without confirmation. Crew messages never trigger ship actions.

### 0.5.0 · Landing and display modes

- Open **Landing** with F5 to see radar height, vertical speed, a 15-second altitude chart and gear status. Try **Test descent** in demo mode. Optional voice callouts cover 500 m down to 1 m and stop on missing or stale readings. Radar height above terrain can differ from wheel clearance.
- Keep instruments on a laptop and buttons on a phone. Each device remembers its own display mode and callout settings.

### 0.4.0 · Profile sync

- Pair your own devices with a Windows host on a trusted LAN. Encrypted sync shares per-ship layouts, button names and voice phrases by language. Review conflicting edits before applying them.
- Use a separate pairing key. Game credentials, live telemetry and audio stay out of profile sync and Crew.

### Installation and limitations

The signed Android APK updates 0.3.0. On Windows close the old app, extract the entire ZIP into a new folder and run `Handsoff SC.exe`. The EXE has no Authenticode signature. Check the SHA-256 file before installing. [Setup](https://github.com/AlexYavorskiy/handsoff-sc/blob/v0.7.0/README.md) · [Privacy](https://github.com/AlexYavorskiy/handsoff-sc/blob/v0.7.0/PRIVACY.md)

Only Internet Crew uses PeerJS signaling and WebRTC. Peers may see network addresses and traffic may use a relay. Keep ports 2942–2944 private. Share only the room code. The connection depends on network conditions and service availability.

65 automated tests passed. WebRTC was tested between clients on the same PC. Separate home networks, a physical Android device, a live microphone and a live game session remain unverified.

Free independent community project. Neither endorsed nor supported by RSI or Cloud Imperium Games.

## Handsoff SC 0.3.0 · Public preview

[English](README.md) · [Русский](docs/ru.md) · [Deutsch](docs/de.md) · [简体中文](docs/zh.md)

- **Android** — signed APK for Android 9+ with current Android System WebView. This installs separately from the Vektor test app.
- **Windows x64** — extract the complete ZIP and launch `Handsoff SC.exe`. Requires .NET Framework 4.8 and WebView2 Runtime. Java is included. The EXE has no Authenticode signature.
- **SHA256SUMS** — compare the matching line with the SHA-256 of your download.

Use Windows on the gaming PC with **This PC** or on a second computer with **Gaming PC on LAN**. The second PC can use a touch screen, mouse, keyboard (1–9, F1–F4, M) and its own microphone.

Choose a language on first launch. Try the microphone in demo mode. Hands-free leaves the cockpit visible. Add a custom phrase to each action with the pencil → Voice. Profiles load by ship model. Tap FPS for server and client diagnostics.

### Before installing

Read the [setup guide](README.md) and [privacy information](PRIVACY.md). Audio and telemetry stay on your devices. Custom phrases, language and layouts are stored locally. In External mode the local telemetry service is unencrypted, including on wired networks. Prefer Local Only on Windows or USB. In hands-free mode the Windows microphone can remain active while minimised. Click the tray icon to stop it.

This preview was tested with a mock gRPC service, simulated controls and synthetic speech. Real microphone, physical Android hardware and live Star Citizen sessions are unverified. Voice recognition can mishear you. Check the ship before relying on an action.

[Support and privacy questions](https://github.com/AlexYavorskiy/handsoff-sc/issues) · [Private vulnerability reports](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new)

Free independent community project. Neither endorsed nor supported by RSI or Cloud Imperium Games.
