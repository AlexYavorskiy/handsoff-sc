'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {once}=require('node:events');
const {webcrypto,randomBytes,createHash}=require('node:crypto');
const WS=require('ws');
const {service}=require('./server.cjs');
const artifact=fs.readFileSync('out/Handsoff-Crew-0.14.0.html','utf8');
const code=artifact.split('<script>').pop().split('</script>')[0];
async function until(fn){
  for(let n=0;n<200;n++){
    if(fn())return;
    await new Promise(resolve=>setTimeout(resolve,15));
  }
  throw Error('Timed out waiting for Crew UI');
}
function device(url,lang='en',store=new Map()){
  const elements={};
  const get=id=>{
    if(id==='speaker')return null;
    if(!elements[id]){
      assert.ok(artifact.includes('id="'+id+'"'),'missing HTML element '+id);
      elements[id]={open:id==='crewDialog',classList:{add(){},remove(){},toggle(){}},dataset:{},children:[],childNodes:[],setAttribute(){},value:'',
        showModal(){this.open=true;},close(){this.open=false;}};
    }
    return elements[id];
  };
  const ctx=vm.createContext({
    crypto:webcrypto,performance,navigator:{language:lang},window:{Peer:{},RTCPeerConnection:{}},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    setTimeout,clearTimeout,setInterval,clearInterval,
    WebSocket:class extends WS{constructor(real){
      assert.ok(real.startsWith('wss://')&&artifact.includes(real.split('/v1')[0]));
      super(url,{origin:'null'});
    }},
    document:{body:{dataset:{crewBrowser:'true'},childNodes:[]},documentElement:{},getElementById:get,querySelectorAll:()=>[]}
  });
  ctx.window.addEventListener=()=>{};
  const run=s=>vm.runInContext(s,ctx);
  run(code);
  get('crewCloud').onclick();
  return {run,get,store,submit(mode,name,key){
    get(mode==='create'?'crewCreate':'crewJoin').onclick();
    get('crewCode').value=key;get('crewName').value=name;
    get('crewForm').onsubmit({preventDefault(){}});
  }};
}
test('browser artifact, private room, invitations, explicit disconnect, local return and deletion',async t=>{
  const secret=randomBytes(16).toString('hex').toUpperCase();
  const app=service(path.join(fs.mkdtempSync(path.join(process.cwd(),'.tools','browser-test-')),'app.sqlite'),createHash('sha256').update(secret).digest('hex'));
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const url='ws://127.0.0.1:'+app.server.address().port+'/v1/rooms';
  const devices=[];
  const ui=(...args)=>{const d=device(url,...args);devices.push(d);return d;};
  t.after(()=>{for(const d of devices)d.run('if(crew)crewFinish()');app.close();});
  const a=ui('ru'), b=ui('zh');
  a.submit('create','Captain',secret);
  await until(()=>a.run('crewBoard?.me===1'));
  const invite=a.get('crewSecret').value;
  assert.equal(invite.length,9);
  assert.equal(a.get('crewLinkCopy').hidden,false);
  a.get('crewLinkText').focus=a.get('crewLinkText').select=()=>{};
  await a.get('crewLinkCopy').onclick();
  assert.equal(a.get('crewLinkText').value,'https://rooms-production-b6be8285.up.railway.app/#join='+invite);
  a.get('crewPersonal').onclick();
  assert.equal(a.get('crewLinkCopy').hidden,true);
  assert.equal(a.get('crewLinkText').value,'');
  a.get('crewInvite').onclick();
  assert.equal(a.get('crewCode').value,'');
  assert.equal(a.get('crewCheck').hidden,false);
  b.submit('join','Guest',invite);
  await until(()=>b.run('crewBoard?.me===2'));
  assert.equal(b.get('crewCheck').hidden,true);
  assert.equal(b.get('crewVoice').hidden,true);
  assert.equal(b.store.has('handsoff.crew.personal.v1'),true);
  b.get('crewLeave').onclick();b.get('crewYes').onclick();
  await until(()=>a.run('crewBoard.people[1]?.online===false'));
  a.run("crewOrder('ramp',2);crewConfirm()");
  await until(()=>a.run('crewBoard.orders.length===1'));
  const c=ui('de',b.store);
  assert.equal(c.get('crewSaved').hidden,false);
  c.get('crewReturn').onclick();
  await until(()=>c.run("crewBoard?.orders[0].action==='ramp'"));
  c.run("crewReply(1,'accepted')");
  await until(()=>a.run("crewBoard.orders[0].replies[0].state==='accepted'"));
  a.get('crewRotate').onclick();a.get('crewYes').onclick();
  await until(()=>a.get('crewSecret').value!==invite);
  a.get('crewDelete').onclick();a.get('crewYes').onclick();
  await until(()=>c.run('!crew')&&a.run('!crew'));
  assert.equal(c.store.has('handsoff.crew.personal.v1'),false);
});
