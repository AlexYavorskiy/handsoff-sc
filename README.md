# Handsoff SC

[Русский](docs/ru.md) · **English** · [Deutsch](docs/de.md) · [简体中文](docs/zh.md)

An independent, free cockpit panel for **Star Citizen Alpha 5.0**. Put an Android phone next to your controls or use a microphone on the gaming PC. The Windows app runs on the gaming PC or on a second PC on the same trusted network. Host a temporary Crew room on your device or join a persistent room with shared maps and rescue calls. Both apps use CIG’s local game telemetry API and process speech on your device.

This community project is neither endorsed nor supported by RSI or Cloud Imperium Games.

![Flight panel with server FPS and flight controls, using simulated data](docs/handsoff-en.jpg)

## Download v0.14.0

| Platform | Download | Requirements |
| --- | --- | --- |
| Android | [Signed APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Android.apk) | Android 9+ with current Android System WebView |
| Windows | [Portable ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Windows-x64.zip) | Windows 10/11 x64, .NET Framework 4.8 and [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) |
| Crew for browsers | [Standalone HTML](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) | Save the file and open it in a current browser with WebRTC |

[SHA-256 checksums](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/SHA256SUMS-0.14.0.txt) · [Release notes](https://github.com/AlexYavorskiy/handsoff-sc/releases/tag/v0.14.0) · [Privacy and support](PRIVACY.md) · [Build from source](BUILD.md)

**Before installing**, read [what stays on your device](PRIVACY.md). This is a preview release. Tested with synthetic speech, simulated instruments and a local test gRPC service. A physical phone, live microphone and live game session still need testing. Recognition may miss or mishear words, including negation. Keep the primary flight controls within reach and check the cockpit after each command.

## First flight

1. **Install.** Open the APK on your phone, or extract the entire Windows ZIP and run `Handsoff SC.exe`. The Windows program has no Authenticode signature. Check its archive hash before running it. Java is bundled. When the app first opens, choose Russian, English, German or Simplified Chinese. To switch later, open connection settings → **Language**. Changing the language restarts the panel.
2. **Try the demo.** Tap the microphone → **Hands-free**. Wait for the mic to turn green. Say **“Vector, lights on”**. Try the gear button or open the FPS display while listening. Tap the active microphone to stop. On Windows you can also click the notification area icon. Demo data and layouts are separate from live profiles.
3. **Enable telemetry.** In the game open **Options → Comms, FOIP, VR & Head Tracking**. Turn on **Game Telemetry**. Enable **Game Telemetry Debug Info** for server FPS, client FPS, shard, frame times, ping and packet loss. Use only the Game Telemetry Passphrase. The app never asks for an RSI account password.
4. **Connect read-only** from the top-right status button. Use the connection method below. Check the ship name and lights against the cockpit.
5. **Enable controls.** Disconnect. Turn on **Game Telemetry Actions** in the game and **Allow actions** in the app, then reconnect. Sit in the pilot seat and close the game menu. Test with the lights first. Controls are limited to actions exposed by the current game client and ship.

| Connection | Setup |
| --- | --- |
| Windows laptop or second PC | Select **Gaming PC on LAN**. Use **External** and the gaming PC’s private IPv4. Use a trusted network only. |
| Windows on the gaming PC | Select **This PC**. Leave **Local Services Access → Local Only**. Enter the passphrase. The app connects to loopback on TCP 2942. |
| Android over USB | Leave **Local Only**. On a trusted PC with [ADB](https://developer.android.com/tools/releases/platform-tools) and an authorised phone run `adb reverse tcp:2942 tcp:2942`. Select **USB**. When done, run `adb reverse --remove tcp:2942` and disable USB debugging. |
| Android over home Wi-Fi | Use **External** only on a trusted private LAN. Enter the PC's private IPv4 address and the passphrase. CIG's service transmits the code and data unencrypted. Never forward the port to the internet. Restore **Local Only** after use. |

## Laptop as a second cockpit

1. Connect the gaming PC and the laptop to the same trusted router. Ethernet, Wi-Fi or a combination works. No app needs to run alongside the game on the first PC.
2. On the gaming PC enable **Game Telemetry**, set **Local Services Access → External**, and run `ipconfig`. Take the IPv4 from the active adapter. The local CIG service is unencrypted. Keep it off public networks. Never forward port 2942 to the internet.
3. On the laptop open Handsoff SC → **Demo → Gaming PC on LAN**. Enter the gaming PC's IPv4 and the telemetry passphrase. For input allow **Game Telemetry Actions** on the gaming PC and **Allow actions** on the laptop.
4. Use the laptop's touch screen, mouse or default microphone. With the panel focused, use **1–9** in grid order, **F1–F5** for tabs and **M** to open voice control or stop listening. Key repeat and shortcuts inside dialogs are disabled. The shortcuts follow your layout. This is a button panel. Continuous steering and aiming stay on the gaming PC.
5. If connection fails, check that the router allows communication between clients and TCP 2942 is reachable from the laptop on the private network. Avoid broad firewall exceptions. Disconnect and restore **Local Only** after use.

## Rescue a crew member

Join **Crew → Persistent → Systems** on Android or Windows, or [open the hosted map](https://rooms-production-b6be8285.up.railway.app/) to use the buttons. Creating a persistent room requires a private creation key. Invited friends need only the room code or link. The downloadable HTML client supports the lobby and tasks. Use the hosted web app for the shared map.

1. In **Voice → Hands-free**, say **“Crew, need help at Levski”** followed by **“Crew, confirm”** to post an evacuation request.
2. Another player says **“Crew, accept evacuation”** or **“Crew, accept evacuation Levski”**. Verify the call sign and location before saying **“Crew, confirm”**. Use **“Crew, cancel”** to discard the preview.
3. The map shows **rescuer → caller** and their destination. A dashed arrow links distinct points in view when the rescuer has shared a recent on-site report. Game telemetry stays local. These are schematic charts based on reports.
4. Say **“Crew, arrived for rescue”** or **“Crew, cancel rescue”** and confirm. The caller can clear their report. Only one pilot can claim an SOS. Disconnecting the rescuer's last screen releases it. Reports expire after 30 minutes or on a service restart.

Incoming calls and assignments use the device's offline voice. Adjust **Crew announcements** in settings independently on each screen. See the [version history](CHANGELOG.md) for voice prompts, navigation, shared supplies, UEX links and the operation map.

## Temporary rooms with friends

1. Open **Crew** beside the ship name. Choose **Host → Internet**, enter your call sign and role, then select **Create room**. The host keeps the app or browser tab open.
2. Share only the eight-character room code with your crew. Friends choose **Join → Internet** or open the [standalone Crew file](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) in a WebRTC browser. They can host, join, choose roles and respond to tasks. Voice and ship instruments require the full app.
3. When everyone arrives, select **Lock room** and start a **Ready check**. The host also responds. Rotating the code keeps current members connected. Remove unwanted members separately.
4. In the full app, open **Crew → Voice** and enable hands-free. Try “Crew, ready check” as host, then “Crew, confirm”. Check the recipient and confirm within 15 seconds. Crew requests are messages for players and never operate the ship.

Up to 16 devices can join a temporary room, including the host. The host keeps the room running. Internet mode uses PeerJS signaling and WebRTC, which can relay traffic and expose network addresses to peers. Network restrictions may prevent a connection. Use practice or LAN for an offline session. Keep ports 2942–2944 private. Never send anyone your game passphrase or profile pairing key.

## Set up a second display

- **Sync profiles.** On one Windows PC open connection settings → **Profile sync → Host here**. Choose your home network address, start hosting, then reveal the pairing code. Use it on your own laptop or phone on the same trusted LAN. Sync shares layouts, button labels and phrases by language. Review conflicts before choosing which edits to keep.
- **Split the panel.** Choose **Instruments** on the laptop, **Buttons** on the phone or **Both** on either device. Each device keeps its own display mode and callout settings. Use one hands-free microphone at a time to avoid duplicate commands.
- **Try a landing.** Open **Landing** (F5 on Windows) and select **Test descent** in demo mode. The panel shows vertical speed, plots 15 seconds of radar altitude and offers spoken altitude callouts. Radar height measures distance above terrain. It does not indicate wheel clearance above a pad. Callouts stop when radar data is missing or stale. The pilot controls the descent.

## Make it yours

Select the pencil next to the ship name, then choose a section and a button. Assign actions, swap positions, clear slots or rename buttons. **Voice** lets you add one phrase for each direction without the wake word. Save the profile. For example, enter *light the way* for lights on and *go dark* for lights off. Then say “Vector, light the way”.

![Two independent voice phrases for a single button](docs/handsoff-voice.jpg)

- Profiles load automatically by ship class, with display name as a fallback. Two copies of the same model share one profile on the same device. Custom phrases belong to the button, model and language. Renaming a button preserves its phrases. Replacing it removes its custom phrases. Built-in commands remain available.
- Single commands need no wake word. Hands-free expects **Vector** in English, **Вектор** in Russian, **Vektor** in German and **向量** in Mandarin. Allow up to five seconds per phrase. Wait for listening to resume after recognition. Use headphones to limit false triggers.
- Hands-free frees the screen for buttons and telemetry. Opening the editor, settings or a confirmation pauses listening. Changing ships, leaving the pilot seat, opening the game menu or losing fresh data stops it. Android stops listening and disconnects when the app leaves the screen. Windows uses the default input and can listen while minimised. Closing the app stops capture.
- Risky operations such as opening all doors, powering down engines or retracting gear by voice require on-screen approval. A spoken instruction maps to at most one action. No macros, automated gameplay, game memory access, injection or game-file modifications.

## Project

Built with [Star Citizen SDK sc-5.0.5](https://github.com/cig-oss/starcitizen-sdk/releases/tag/sc-5.0.5), the [5.0.0 telemetry API](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/), [Telegram TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) and [PeerJS](https://peerjs.com/). See [third-party credits and terms](THIRD_PARTY.md) and [CIG’s licence](app/src/main/assets/cig/LICENSE). All features are free. The repository publishes the project source for inspection and building. No separate open-source licence has been granted for the original application code.

Use [Issues](https://github.com/AlexYavorskiy/handsoff-sc/issues) for support and general privacy questions. Never post credentials or raw telemetry. Follow [SECURITY.md](SECURITY.md) for private vulnerability reports.
