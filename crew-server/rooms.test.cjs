'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const {createHash,randomBytes}=require('node:crypto');
const {once}=require('node:events');
const WS=require('ws');
const {service}=require('./server.cjs');
const key=()=>randomBytes(16).toString('hex').toUpperCase();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function connect(url,hello){
  const ws=new WS(url,{origin:'null',handshakeTimeout:10000});
  const replies=[];
  ws.on('message',(raw,binary)=>replies.push(binary?raw:JSON.parse(raw.toString())));
  async function wait(ok=msg=>msg.ack||!msg.board){
    for(let i=0;i<500;i++){
      const n=replies.findIndex(ok);
      if(n!==-1)return replies.splice(n,1)[0];
      await sleep(20);
    }
    throw Error('Timed out waiting for Crew');
  }
  await once(ws,'open');
  async function send(q){ws.send(Buffer.isBuffer(q)?q:JSON.stringify(q));return wait();}
  const initial=await send(hello);
  return {initial,send,wait,stop:async()=>{if(ws.readyState===WS.CLOSED)return;const done=once(ws,'close');ws.close();await done;}};
}
module.exports={connect};
if(require.main===module)test('private persistent room, offline delivery, restart, kick, recovery and deletion',async t=>{
  const dir=fs.mkdtempSync(path.join(process.cwd(),'.tools','rooms-test-'));
  const file=path.join(dir,'test.sqlite'),access=key(),owner=key(),guest=key(),third=key();
  let app,url;
  async function open(){
    app=service(file,createHash('sha256').update(access).digest('hex'));
    app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
    url='ws://127.0.0.1:'+app.server.address().port+'/v1/rooms';
  }
  t.after(()=>app.close());
  await open();
  const host={op:'create',access,key:owner,name:'Test captain',role:'pilot'};
  assert.equal((await connect(url,{...host,access:key()})).initial.error,'access');
  let a=await connect(url,host),code=a.initial.code;
  assert.equal(code.length,8);
  const join={op:'join',key:guest,name:'Test engineer',role:'engineer',code};
  let b=await connect(url,join);
  assert.equal(b.initial.code,undefined);
  assert.equal((await b.send({op:'delete'})).error,'denied');
  assert.equal((await b.send({op:'rotate'})).error,'denied');
  assert.equal((await connect(url,{op:'resume',key:owner})).initial.error,'inUse');
  assert.equal((await a.send({op:'lock',locked:true})).board.locked,true);
  assert.equal((await connect(url,{...join,key:third,name:'Scout'})).initial.error,'locked');
  const next=(await a.send({op:'rotate'})).code;
  assert.notEqual(next,code);
  await a.send({op:'lock',locked:false});
  assert.equal((await connect(url,{...join,key:third,name:'Scout'})).initial.error,'missing');
  const c=await connect(url,{...join,key:third,name:'Scout',code:next});
  await a.send({op:'check',round:0});
  assert.equal((await b.send({op:'ready',state:'ready',round:1,role:'engineer'})).board.people[1].ready,'ready');
  await b.stop();
  const offline=await a.wait(m=>m.board?.people.length===3&&!m.board.people[1].online);
  assert.equal(offline.board.people[1].ready,'pending');
  assert.equal((await a.send({op:'order',action:'ramp',to:2})).board.orders.length,1);
  assert.equal((await c.send({op:'role',role:'scout',to:3})).board.orders.length,0);
  await a.stop();await c.stop();
  app.maintain();
  assert.ok(fs.readdirSync(dir).some(f=>f.startsWith('daily-')));
  app.close();
  for(const name of fs.readdirSync(dir)){
    const bytes=fs.readFileSync(path.join(dir,name));
    for(const k of [access,owner,guest])assert.ok(!bytes.includes(k));
  }
  await open();
  b=await connect(url,{op:'resume',key:guest});
  assert.equal(b.initial.board.orders[0].action,'ramp');
  assert.equal(b.initial.board.people[0].online,false);
  assert.equal(b.initial.board.people[2].role,'scout');
  assert.equal((await b.send({op:'reply',state:'accepted',order:1})).error,'');
  a=await connect(url,{op:'resume',key:owner});
  assert.equal(a.initial.code,next);
  assert.equal(a.initial.board.orders[0].replies[0].state,'accepted');
  await a.send({op:'remove',to:3});
  assert.equal((await connect(url,{op:'resume',key:third})).initial.error,'gone');
  await a.send({op:'delete'});
  assert.equal((await b.wait(m=>m.error==='closed')).error,'closed');
  assert.equal((await connect(url,{op:'resume',key:guest})).initial.error,'gone');
  assert.equal((await connect(url,{...join,key:key(),code:next})).initial.error,'missing');
});
