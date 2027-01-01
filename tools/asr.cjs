// Offline smoke test. Optional arguments are 16 kHz, mono, signed PCM16 WAV files.
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const root='app/src/main/assets/';
const lang=process.env.ASR_LANG||'ru';
const speechPack={ru:'ru',en:'ru',de:'de','zh-Hans':'zh'}[lang];
if(!speechPack)throw Error('Use ru, en, de or zh-Hans');
const read=name=>fs.readFileSync(root+'tiny/'+name);
let result;
global.self={postMessage:msg=>{result=msg;}};
require('../'+root+'recognizer.js')();
async function run(data){
  const before=performance.now();
  await self.onmessage({data});
  if(result.error)throw Error(result.error);
  console.log(Math.round(performance.now()-before)+' ms',result);
  return result;
}
(async()=>{
  await run({engine:read('engine.wasm'),ru:read(speechPack+'.bin'),lang,vad:read('vad.bin')});
  if((await run({ticket:0,audio:new ArrayBuffer(32000)})).text!=='')throw Error('Silence must be empty');
  let i=0;
  for(const name of process.argv.slice(2)){
    const b=fs.readFileSync(name);
    const start=b.indexOf('data')+8;
    if(start<8||b.readUInt32LE(24)!==16000||b.readUInt16LE(22)!==1||b.readUInt16LE(34)!==16)throw Error('Expected PCM16 mono 16 kHz');
    const audio=Uint8Array.from(b.subarray(start,start+b.readUInt32LE(start-4))).buffer;
    await run({ticket:++i,audio});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
