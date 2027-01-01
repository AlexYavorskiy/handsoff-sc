# Handsoff SC privacy and support

Read this before installation. Handsoff SC is an independent, free Star Citizen companion. The app displays your own telemetry and sends individual controls that you select. A misheard command may affect your ship. Start in demo, then connect read-only. You can play with the panel without microphone permission.

| Data | Purpose and recipients | Retention and deletion |
| --- | --- | --- |
| Game telemetry, including ship class and optional performance data | Processed by the app on your PC or connected Android device to display instruments, select a layout and validate actions. | Current state in memory. Disconnect or quit to clear the session. The landing chart retains a rolling 15 seconds of readings in memory. |
| Telemetry passphrase and local PC address | Used for the connection to the local game client. No RSI password, Telegram login, cloud account or third-party relay. | The app does not save the passphrase to disk. Disconnect to end use, quit to discard temporary buffers, and use Regenerate in the game to revoke the code. |
| Audio and recognised text | Optional microphone command matching with TinyASR. The game receives an action identifier, never raw audio or text. | Short buffers in memory. No recordings or transcripts written by the app. Stop listening with the microphone button. On Windows the active tray icon also stops capture. Quit to release memory. |
| Language, layout per model, button names and custom phrases | Stored on your device. If enabled separately, profile sync exchanges layouts and phrases between your paired personal devices. Language, display role and callouts stay local. | Kept until changed or cleared. Reset each section and save, clear Android app data, or quit and delete the dedicated Windows folder `%LOCALAPPDATA%\HandsoffSC`. |

## Optional Crew sessions

The host's device runs the room and holds its roster, call signs, roles, readiness and task replies in memory. Every member sees the roster. A directed request goes through the host to the recipient. The app does not give the room your game telemetry, microphone audio, speech transcripts, game passphrase, layout or profile keys. Use a call sign you are comfortable sharing. Closing the room clears its active state. A participant can still keep copies, including invitations you shared or copied.

Internet mode starts on an explicit Create or Join. [PeerServer Cloud](https://peerjs.com/server/cloud) brokers WebRTC signaling with connection identifiers, network addresses and session metadata. PeerJS uses STUN for network discovery and may use TURN to relay encrypted WebRTC traffic. Participants may learn one another's network addresses. These external services operate under their own policies. Use local network mode or practice to avoid external signaling. Only share the room code with trusted people. Changing the code preserves connected members. Lock entry and remove unwanted players separately.

The standalone Crew HTML file uses the same optional Internet connection. It has no game or microphone bridge. It stores a language preference in browser storage, removable by clearing the file's site data.

Windows uses the default input and can continue listening when minimised. Android stops recording and disconnects from the game when the activity stops. A Crew room can lose connectivity when Android suspends the app. The apps do not start listening on launch. Your operating system, WebView2 runtime, GitHub downloads and game services have their own settings and policies.

Prefer Windows Local Only or USB. For a second Windows PC or an Android LAN connection, External exposes the game service on the PC network interfaces. [CIG describes this local transport](https://github.com/cig-oss/starcitizen-sdk/blob/main/docs/telemetry-service.md). The passphrase and telemetry are unencrypted. Use a private, trusted network, avoid port forwarding, limit firewall access and restore Local Only after use. Anyone who obtains the code and network access may be able to issue actions if enabled.

Contact the project maintainer through [GitHub Issues](https://github.com/AlexYavorskiy/handsoff-sc/issues/new) for support, general privacy questions or help deleting local data. Issues are public. Do not include personal data, codes, raw frames, audio or private screenshots. For security concerns use [private reporting](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new).
