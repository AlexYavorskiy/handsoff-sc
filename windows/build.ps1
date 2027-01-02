# Run in PowerShell 7 from the repository root, JDK 21 and Android Platform 35.
param([switch]$Staged,[switch]$Check)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
Set-Location $root
$deps="$root/.tools/win"
$dist=if($Check){"$root/.tools/win/check"}else{"$root/out/Handsoff-SC"}
foreach($dir in $deps,$dist,"$dist/classes","$dist/lib","$dist/ui","$dist/notices"){New-Item $dir -ItemType Directory -Force | Out-Null}
function Expand-VerifiedPackage($url,$zip,$hash,$destination){
    if(!(Test-Path $zip)){Invoke-WebRequest -Uri $url -OutFile $zip}
    if((Get-FileHash $zip).Hash -ne $hash){throw "Incorrect checksum for $zip"}
    if(!(Test-Path $destination)){[IO.Compression.ZipFile]::ExtractToDirectory($zip,$destination)}
}
Expand-VerifiedPackage 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg' "$deps/webview2.zip" '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA' "$deps/wv"
Expand-VerifiedPackage 'https://cdn.azul.com/zulu/bin/zulu21.54.201-ca-jre21.0.13.1-win_x64.zip' "$deps/jre.zip" '888995f738298e22c34c3e4bf72230573360e4b63a19455ec76c0bf59235a972' "$deps/runtime"
if(!(Test-Path "$dist/runtime")){Copy-Item "$deps/runtime/zulu21.54.201-ca-jre21.0.13.1-win_x64" "$dist/runtime" -Recurse}
if(!$Staged){
    & .\gradlew.bat :app:stageDesktop
    if($LASTEXITCODE){throw 'Gradle failed'}
}
Copy-Item 'app/build/desktop-libs/*.jar' "$dist/lib" -Force
$java=Get-ChildItem app/build/generated/source/proto/debug -Recurse -Filter *.java | ForEach-Object {$_.FullName}
$shared='app/src/main/java/local/vektor'
& "$env:JAVA_HOME/bin/javac.exe" -encoding UTF-8 -cp "$dist/lib/*" -d "$dist/classes" @java "$shared/GameLink.java" "$shared/Instruments.java" "$shared/VoiceClip.java" "$shared/ProfileWire.java" "$shared/CrewLink.java" windows/ProfileHub.java windows/Desktop.java
if($LASTEXITCODE){throw 'javac failed'}
foreach($lib in 'Core','WinForms'){Copy-Item "$deps/wv/lib/net462/Microsoft.Web.WebView2.$lib.dll" "$dist" -Force}
Copy-Item "$deps/wv/runtimes/win-x64/native/WebView2Loader.dll" "$dist" -Force
foreach($file in 'LICENSE','NOTICE'){Copy-Item "$deps/wv/$file.txt" "$dist/notices/WebView2-$file.txt" -Force}
if(Test-Path 'THIRD_PARTY.md'){ Copy-Item 'THIRD_PARTY.md' "$dist/notices" -Force }
if(Test-Path 'notices'){ Copy-Item 'notices/*' "$dist/notices" -Recurse -Force }
Copy-Item 'app/src/main/assets/*' "$dist/ui" -Recurse -Force
& node tools/planner.cjs "$dist/ui"
if($LASTEXITCODE){throw 'Crew planner failed'}
Copy-Item 'windows/windows.js','windows/windows.css' "$dist/ui" -Force
$html=Get-Content 'app/src/main/assets/index.html' -Raw
$html=$html.Replace("connect-src wss://0.peerjs.com wss://rooms-production-b6be8285.up.railway.app;","connect-src 'self' wss://0.peerjs.com wss://rooms-production-b6be8285.up.railway.app;").Replace(' file:','').Replace('<script defer src="language.js">','<script defer src="windows.js"></script><script defer src="language.js">')
$html=$html.Replace('</head>','<link rel="stylesheet" href="windows.css"></head>')
$options=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001',"/out:$dist/Handsoff SC.exe","/r:$dist/Microsoft.Web.WebView2.Core.dll","/r:$dist/Microsoft.Web.WebView2.WinForms.dll",'/r:System.Web.Extensions.dll','/r:System.Security.dll')
$speech = Get-ChildItem "$env:WINDIR/Microsoft.NET/assembly/GAC_MSIL/System.Speech" -Filter System.Speech.dll -Recurse | Select-Object -First 1
if(!$speech){ throw 'System.Speech (.NET Framework) required' }
$options+="/r:$($speech.FullName)"
if(Test-Path 'windows/mark.ico'){$options+="/win32icon:$root\windows\mark.ico"}
if($Check){
    $options+='/define:CHECK'
    Copy-Item 'windows/check.js' "$dist/ui" -Force
    $html=$html.Replace('</body>','<script defer src="check.js"></script></body>')
}
Set-Content "$dist/ui/index.html" $html -Encoding utf8NoBOM
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" @options "$root\windows\Host.cs"
if($LASTEXITCODE){throw 'C# compilation failed'}
Get-Item "$dist/Handsoff SC.exe" | Select-Object Name,Length
