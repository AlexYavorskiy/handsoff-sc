# Building Handsoff SC

Use JDK 21, Android SDK Platform 35, Build Tools 35.0.0, Node.js 20+ and PowerShell 7 on Windows. Set JAVA_HOME and ANDROID_HOME before running commands from the repository root. Read the [CIG terms](app/src/main/assets/cig/LICENSE) before working on game integration.

## Android and tests

```powershell
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest :app:lintRelease
node --test tools/panel.test.cjs
node tools/asr.cjs
node tools/demo.cjs
node tools/crew-browser.cjs
```

The debug APK is written to `app/build/outputs/apk/debug/`. The demo at `out/Handsoff-SC-demo.html` accepts typed commands and has no game bridge. Open it in a current Chromium browser or use `node tools/preview.cjs` and visit http://127.0.0.1:4557/.

The Crew command builds `out/Handsoff-Crew-0.7.0.html` from the same room interface and bundled PeerJS as the apps. Open it in a current browser with WebRTC support. Creating or joining an Internet room uses external signaling. Use practice mode for an offline test. The browser client has no game or microphone bridge.

The speech smoke test accepts an optional list of 16 kHz mono PCM16 WAV files, up to 5 seconds each. ASR_LANG accepts `ru`, `en`, `de` or `zh-Hans`. It loads the packaged engine and weights locally.

For a signed release, supply HANDSOFF_STORE pointing to your private keystore and HANDSOFF_PASSWORD through a protected environment. The expected alias is `handsoff`. Run `.\gradlew.bat :app:assembleRelease`. Without signing variables the output is unsigned. Keep keys, passwords and local recordings out of Git. The public release package is separate from previous Vektor debug builds.

## Windows

```powershell
.\windows\build.ps1
.\windows\build.ps1 -Staged -Check
```

The first command stages dependencies via Gradle, verifies the downloaded WebView2 SDK and portable Azul JRE by SHA-256, compiles the Java adapter and the .NET Framework WinForms host, then writes the portable folder to `out/Handsoff-SC`. Package the whole folder, including its notices. The compiler is the x64 .NET Framework compiler included with Windows. Install Microsoft Edge WebView2 Runtime if needed.

The second command builds a separate self-test under `.tools/win/check`. Launch its EXE to exercise WebView2, model loading, telemetry display, buttons and non-modal commands with simulated input. The test writes `qa.result` and closes. It never needs a real game or microphone. The release host does not include that test script or command handler.
