# Handsoff SC privacy and support

Read this before installation. Handsoff SC is an independent, free Star Citizen companion. The app displays your own telemetry and sends individual controls that you select. A misheard command may affect your ship. Start in demo, then connect read-only. You can play with the panel without microphone permission.

| Data | Purpose and recipients | Retention and deletion |
| --- | --- | --- |
| Game telemetry, including ship class and optional performance data | Processed by the app on your PC or connected Android device to display instruments, select a layout and validate actions. | Current state in memory. Disconnect or quit to clear the session. No telemetry history. |
| Telemetry passphrase and local PC address | Used for the connection to the local game client. No RSI password, Telegram login, cloud account or third-party relay. | The app does not save the passphrase to disk. Disconnect to end use, quit to discard temporary buffers, and use Regenerate in the game to revoke the code. |
| Audio and recognised text | Optional microphone command matching with TinyASR. The game receives an action identifier, never raw audio or text. | Short buffers in memory. No recordings or transcripts written by the app. Stop listening with the microphone button. On Windows the active tray icon also stops capture. Quit to release memory. |
| Language, layout per model, button names and custom phrases | Local preferences on the device. No account sync, advertising or analytics. | Kept until changed or cleared. Reset each section and save, clear Android app data, or quit and delete the dedicated Windows folder `%LOCALAPPDATA%\HandsoffSC`. |

Windows uses the default input and can continue listening when minimised. Android stops recording and disconnects when the activity stops. The apps do not start listening on launch. Your operating system, WebView2 runtime, GitHub downloads and game services have their own settings and policies.

Prefer Windows Local Only or USB. For a second Windows PC or an Android LAN connection, External exposes the game service on the PC network interfaces. [CIG describes this local transport](https://github.com/cig-oss/starcitizen-sdk/blob/main/docs/telemetry-service.md). The passphrase and telemetry are unencrypted. Use a private, trusted network, avoid port forwarding, limit firewall access and restore Local Only after use. Anyone who obtains the code and network access may be able to issue actions if enabled.

Contact the project maintainer through [GitHub Issues](https://github.com/AlexYavorskiy/handsoff-sc/issues/new) for support, general privacy questions or help deleting local data. Issues are public. Do not include personal data, codes, raw frames, audio or private screenshots. For security concerns use [private reporting](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new).
