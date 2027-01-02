'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {once}=require('node:events');
const {createHash,randomBytes}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {service}=require('./server.cjs');
const {connect}=require('./rooms.test.cjs');
const {emptyPlan,update,validChart}=require('./plans.cjs');
const key=()=>randomBytes(16).toString('hex').toUpperCase();
const add={op:'plan',act:'add',list:'items',name:'Gold',qty:4,unit:'scu'};
const mark={op:'plan',act:'add',list:'pins',name:'Ridge',kind:'danger',x:999,y:0,chart:''};
async function setup(t){
  const access=key(),owner=key(),member=key();
  const dir=fs.mkdtempSync(path.join(process.cwd(),'.tools','plan10-'));
  const file=path.join(dir,'test.sqlite');
  let app,url;
  async function start(){
    app=service(file,createHash('sha256').update(access).digest('hex'));
    app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
    url='ws://127.0.0.1:'+app.server.address().port+'/v1/rooms';
  }
  await start();
  t.after(()=>app?.close());
  const a=await connect(url,{op:'create',access,key:owner,name:'Vega',role:'pilot',ops:2});
  const code=a.initial.code;
  const b=await connect(url,{op:'join',key:member,name:'Nova',role:'scout',code,ops:1});
  return {a,b,code,file,owner,member,resume:(k,ops=2)=>connect(url,{op:'resume',key:k,ops}),
    other:()=>connect(url,{op:'create',access,key:key(),name:'Other',role:'pilot',ops:1}),
    join:(ops)=>connect(url,{op:'join',key:key(),name:'Legacy',role:'crew',code,ops}),
    restart:async()=>{app.close();app=null;await start();}};
}
test('supplies and markers sync on every client, stay inside a room and survive restarts',async t=>{
  const c=await setup(t),{a,b}=c;
  assert.deepEqual(a.initial.plan,emptyPlan());
  const item=(await b.send(add)).plan.items[0];
  assert.equal(item.author,2);
  assert.deepEqual((await a.wait(p=>p.plan?.items.length)).plan.items[0],item);
  const old=await c.join(0);
  assert.equal(old.initial.plan,undefined);
  assert.deepEqual((await c.other()).initial.plan,emptyPlan());
  const claim={...add,id:item.id,rev:1,act:'claim'};
  const res=await Promise.all([a.send(claim),b.send(claim)]);
  assert.deepEqual(res.map(x=>x.error).sort(),['','changed']);
  const actor=res[0].error?b:a,other=actor===a?b:a;
  assert.equal((await actor.send({...claim,rev:2,act:'finish'})).plan.items[0].done,true);
  await other.wait(p=>p.plan?.items[0].done);
  const point=(await b.send(mark)).plan.pins[0];
  const msg=await a.wait(p=>p.plan?.pins.length);
  assert.deepEqual(msg.plan.pins[0],point);
  assert.ok(!JSON.stringify(msg.plan).includes(c.member));
  const leadPin=(await a.send({...mark,x:10})).plan.pins[0];
  assert.equal((await b.send({...mark,act:'remove',id:leadPin.id,rev:1})).error,'denied');
  assert.equal((await b.send({...mark,act:'edit',id:point.id,rev:1,x:52})).plan.pins[1].x,52);
  await a.stop();await b.stop();await old.stop();
  await c.restart();
  const host=await c.resume(c.owner);
  assert.equal(host.initial.plan.pins[1].x,52);
  assert.equal(host.initial.plan.items[0].done,true);
  const after=await host.send({op:'remove',to:2});
  assert.equal(after.plan.pins[1].author,0);
  assert.notEqual(after.plan.items[0].assignee,2);
  assert.equal((await c.resume(c.member)).initial.error,'gone');
});
test('cockpit and web share one seat and retain a consistent ready check',async t=>{
  const c=await setup(t),web=await c.resume(c.owner,1);
  assert.equal(web.initial.board.me,1);
  assert.equal(web.initial.board.people.length,2);
  assert.equal((await c.resume(c.owner)).initial.error,'inUse');
  assert.equal((await c.resume(c.owner,1)).initial.error,'inUse');
  await web.send({op:'check',round:0});
  assert.equal((await c.a.send({op:'ready',role:'pilot',round:1,state:'ready'})).board.people[0].ready,'ready');
  await web.wait(p=>p.board?.people[0].ready==='ready');
  await web.stop();
  const q=await c.b.send(add);
  assert.ok(q.board.people[0].online);
  assert.equal(q.board.people[0].ready,'ready');
  await c.a.stop();
  await c.b.wait(p=>!p.board?.people[0].online);
});
test('chart transport is scoped to the current room and persists across rotation',async t=>{
  const c=await setup(t),{a,b}=c;
  // Minimal fixture for transport and dimension checks. Browsers encode the actual pixel data.
  const data=Buffer.from('524946461600000057454250565038200a0000001000009d012a00050003','hex');
  assert.ok(validChart(data));
  const upload=Buffer.concat([Buffer.alloc(24,32),data]);
  assert.equal((await a.send(upload.subarray(0,40))).error,'badImage');
  const id=(await a.send(upload)).plan.chart;
  assert.equal(id.length,24);
  await b.wait(p=>p.plan?.chart===id);
  assert.equal((await b.send(mark)).error,'changed');
  assert.equal((await b.send({...mark,chart:id})).error,'');
  const response=await b.send({op:'chart',chart:id});
  assert.deepEqual(response,Buffer.concat([Buffer.from(id),data]));
  const next=(await a.send({op:'rotate'})).code;
  await a.stop();await b.stop();await c.restart();
  const d=await c.resume(c.owner);
  assert.equal(d.initial.code,next);
  assert.deepEqual(await d.send({op:'chart',chart:id}),response);
  assert.equal((await d.send({op:'clearChart',chart:id})).plan.chart,'');
  await d.send(upload);
  await d.send({op:'delete'});
  const db=new DatabaseSync(c.file);
  assert.equal(db.prepare('SELECT count(*) n FROM charts').get().n,0);db.close();
});
test('plan validation, permissions, limits and duplicate prevention',()=>{
  const plan=emptyPlan(),change=q=>update(plan,2,q,[{id:1},{id:2}]);
  for(const qty of [-1,0,1.2,10000,'1'])assert.equal(change({...add,qty}),'badQty');
  for(const x of [-1,2.4,1000,undefined])assert.equal(change({...mark,x}),'badPoint');
  assert.equal(change({...mark,kind:'url'}),'badPoint');
  assert.equal(change({...add,assignee:1}),'denied');
  assert.equal(change({...mark,name:'   '}),'badLabel');
  assert.equal(change({...mark,name:'x'.repeat(61)}),'badLabel');
  assert.equal(change(add),'');
  assert.equal(change({...add,name:' gold '}),'itemExists');
  for(let i=1;i<40;i++)assert.equal(change({...add,name:'Item '+i}),'');
  assert.equal(change(add),'itemLimit');
  for(let i=0;i<32;i++)assert.equal(change(mark),'');
  assert.equal(change(mark),'pinLimit');
});
