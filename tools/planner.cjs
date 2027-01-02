// Bundle only the shared planner, never the web lobby, transport or login code.
const fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'../crew-server/web',name),'utf8');
const dest=process.argv[2];
const html=src('index.html');
function extract(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a);
  if(a<0||b<=a)throw Error('Missing Crew template '+start);
  return html.slice(a,b);
}
const template='<style>'+src('crew.css').replace(':root{',':host{')+src('ops.css')+src('navigation.css')+
  ':host{display:block;color:var(--txt);font:15px/1.45 "Segoe UI",system-ui,sans-serif}nav{width:100%;margin-bottom:4px}nav button{flex:1}nav .icon{flex:0 0 42px}.ops,#market{padding:10px 0}.boardHead{margin-bottom:14px}.boardHead h1{font-size:24px}#toast{position:sticky;bottom:2px;width:fit-content}#shortcuts{display:none}</style>'+
  '<nav>'+extract('<button id="suppliesTab"','</nav>').replaceAll(' hidden','')+
  '<button class="icon" data-icon="close" id="returnPanel" data-label="cancel"></button></nav>'+
  extract('<div id="shortcuts"','<div class="columns">')+
  extract('<section id="supplies"','</main>')+extract('<dialog id="dialog"','</body>');
const announcements=fs.readFileSync(path.join(__dirname,'../windows/crew-announcements.js'),'utf8');
const navVoice=fs.readFileSync(path.join(__dirname,'../windows/navigation-voice.js'),'utf8');
const adapter=fs.readFileSync(path.join(__dirname,'../windows/planner-adapter.js'),'utf8');
fs.mkdirSync(dest,{recursive:true});
fs.writeFileSync(path.join(dest,'planner.js'),"(()=>{\n'use strict';\nconst template="+JSON.stringify(template)+";\n"+
  src('languages.js')+'\n'+src('systems.js')+'\n'+src('navigation.js')+'\n'+src('ops.js')+'\n'+navVoice+'\n'+announcements+'\n'+adapter+'\n})();\n');
