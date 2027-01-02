// Standalone, offline browser preview. No Android bridge or network access.
const fs = require('node:fs');
const source = name=>fs.readFileSync('app/src/main/assets/'+name,'utf8');
const img = 'data:image/svg+xml;base64,'+Buffer.from(source('craft.svg')).toString('base64');
const js = ['language.js','dictionary.js','layouts.js','voice.js','merge.js','sync.js','landing.js','room.js','internet.js','cloud.js','crew.js','panel.js'].map(source).join('\n').replace('const native=window.Vektor;', 'const native=null;')
  .replaceAll('window.Vektor','undefined').replace('src="craft.svg"', 'src="'+img+'"');
const html = source('index.html').replace("script-src 'self' file:", "script-src 'unsafe-inline'")
  .replace("connect-src wss://0.peerjs.com wss://rooms-production-b6be8285.up.railway.app;", "connect-src 'none';")
  .replace('<link rel="stylesheet" href="panel.css">',()=>'<style>'+source('panel.css')+'</style>')
  .replace(/<script defer src="[a-z]+\.js"><\/script>/g,'')
  .replace('</body>',()=>'<script>'+js+'</script></body>');
fs.mkdirSync('out',{recursive:true});
fs.writeFileSync('out/Handsoff-SC-demo.html',html);
