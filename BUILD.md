# Building Handsoff SC

Use JDK 21, Android SDK Platform 35, Build Tools 35.0.0, Node.js 24 and PowerShell 7 on Windows. Set JAVA_HOME and ANDROID_HOME before running commands from the repository root. Read the [CIG terms](app/src/main/assets/cig/LICENSE) before working on game integration.

## Android and tests

```powershell
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest :app:lintRelease
node --test tools/panel.test.cjs
node tools/asr.cjs
node tools/demo.cjs
node tools/crew-browser.cjs
```

The debug APK is written to `app/build/outputs/apk/debug/`. The demo at `out/Handsoff-SC-demo.html` accepts typed commands and has no game bridge. Open it in a current Chromium browser or use `node tools/preview.cjs` and visit http://127.0.0.1:4557/.

The Crew command builds `out/Handsoff-Crew-0.14.0.html` from the same room interface and bundled PeerJS as the apps. Open it in a current browser with WebRTC support. Creating or joining an Internet room uses external signaling. Use practice mode for an offline test. The browser client has no game or microphone bridge.

The speech smoke test accepts an optional list of 16 kHz mono PCM16 WAV files, up to 5 seconds each. ASR_LANG accepts `ru`, `en`, `de` or `zh-Hans`. It loads the packaged engine and weights locally.

For a signed release, supply HANDSOFF_STORE pointing to your private keystore and HANDSOFF_PASSWORD through a protected environment. The expected alias is `handsoff`. Run `.\gradlew.bat :app:assembleRelease`. Without signing variables the output is unsigned. Keep keys, passwords and local recordings out of Git. The public release package is separate from previous Vektor debug builds.

## Crew room service

The Gradle and Windows builds run `tools/planner.cjs` to bundle the map from `crew-server/web` and the local voice and UI adapters from `windows`. To run all room tests from the project root, use Node.js 24. Tests build temporary rooms with dummy credentials.

```powershell
New-Item -ItemType Directory -Force -Path .tools
npm ci --prefix crew-server --ignore-scripts
node tools/crew-browser.cjs
node --test crew-server/*.test.cjs tools/panel.test.cjs
```

For a separate room service, copy the Dockerfile, railway.json, package files, server.cjs, plans.cjs and web directory from `crew-server` into a clean build directory. Copy `app/src/main/assets/room.js` alongside server.cjs. Use one process and a dedicated private volume. Set `CREW_DB` to the absolute path of the SQLite file on that volume and `CREW_CREATE_DIGEST` to the SHA-256 digest in hex of a new private 32-character uppercase hex room creation key. The server maintains daily backups in the same directory. Keep the key and volume outside the build. Configure a public HTTPS domain with WebSocket support and update the host and CSP in the clients for a different endpoint.

## Windows

```powershell
.\windows\build.ps1
.\windows\build.ps1 -Staged -Check
```

The first command stages dependencies via Gradle, verifies the downloaded WebView2 SDK and portable Azul JRE by SHA-256, compiles the Java adapter and the .NET Framework WinForms host, then writes the portable folder to `out/Handsoff-SC`. Package the whole folder, including its notices. The compiler is the x64 .NET Framework compiler included with Windows. Install Microsoft Edge WebView2 Runtime if needed.

The second command builds a separate self-test under `.tools/win/check`. Launch its EXE to exercise WebView2, model loading, telemetry display, buttons and non-modal commands with simulated input. The test writes `qa.result` and closes. It never needs a real game or microphone. The release host does not include that test script or command handler.
