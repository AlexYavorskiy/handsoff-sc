// A standalone, manual Crew client for friends. No app bridge, game, or microphone.
const fs=require('node:fs');
const read=f=>fs.readFileSync('app/src/main/assets/'+f,'utf8');
const src=read('index.html');
const panel=src.slice(src.indexOf('<button id="crewPing"'),src.indexOf('<dialog id="settings">'))
  .replace('<dialog id="crewDialog"', '<dialog open id="crewDialog"')
  .replace('<button class="x" aria-label="Закрыть">×</button>','');
const languages=src.slice(src.indexOf('<dialog id="languages">'),src.indexOf('</body>'));
const sync=read('sync.js');
const common=sync.slice(sync.indexOf('function randomSyncId'),sync.indexOf('function parseCode'));
const language=read('language.js').replace("window.Vektor?.language?.()||",'');
const script=[
  'const native=null,$=id=>document.getElementById(id);',
  "const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');",
  language,common,read('room.js'),read('internet.js'),read('cloud.js'),read('crew.js'),
  "initLanguage();initCrew();crewChoose(crewNetAvailable()?'join':'demo');",
  "window.addEventListener('pagehide',()=>{if(crew)crewFinish()});"
].join('\n');
const html=`<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src wss://0.peerjs.com wss://rooms-production-b6be8285.up.railway.app; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">
<title>Handsoff Crew · 0.9</title>
<style>${read('panel.css')}
body{min-height:100vh;padding:6vh 0 24px;background:radial-gradient(ellipse at 50% 15%,#132a3c,#070f19 74%)}
#crewDialog{position:relative;max-height:none;inset:auto;margin:0 auto;border-radius:20px;box-shadow:0 12px 65px #0006}
#crewDialog .crewHead{padding-right:20px}
#crewDialog:has(#crewBoard[hidden]){width:min(514px,94vw)}
#crewDialog .crewHead h2{font-size:1.28rem}
footer{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--dim);font-size:.82rem;margin-top:12px}
footer button{color:var(--ice)}
@media(max-width:600px){body{padding:10px 0}}
</style></head>
<body data-crew-browser="true">
<button id="crewOpen" hidden><i id="crewBadge"></i></button>
${panel}
<footer>Handsoff SC · 0.14.0 <button id="languageSettings">Language · Язык · Sprache · 语言</button></footer>
${languages}
<script>${read('peerjs.js').replace(/\/\/# sourceMappingURL=.*/,'')}</script>
<script>${script}</script>
<!-- Third party notices
${['PeerJS-LICENSE','PeerJS-dependencies.txt'].map(f=>read('thirdparty/'+f).replaceAll('--','- -')).join('\n')}
-->
</body></html>`;
fs.mkdirSync('out',{recursive:true});
fs.writeFileSync('out/Handsoff-Crew-0.14.0.html',html);
