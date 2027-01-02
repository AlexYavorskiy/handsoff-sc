'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {once}=require('node:events');
const {randomBytes,createHash}=require('node:crypto');
const {connect}=require('./rooms.test.cjs');
const {service}=require('./server.cjs');
const atlas=require('./web/systems.js');
const key=()=>randomBytes(16).toString('hex').toUpperCase();
test('chart index is complete, searchable by code, name, and aliases',()=>{
  const codes=new Set();
  for(const p of atlas.locations.values()){
    const root=atlas.path(p)[0];
    assert.ok(atlas.systems.includes(root));
    assert.ok(p.children.length<=7);
    assert.ok(atlas.search(p.name,root.id).includes(p));
    assert.deepEqual(atlas.search('#'+p.code,root.id),[p]);
    assert.ok(!codes.has(p.code));codes.add(p.code);
    assert.equal(atlas.parse('позиция '+p.code,'ru').place,p.id);
    assert.equal(atlas.parse('at '+p.name,'en').place,p.id);
  }
  assert.equal(codes.size,51);
  assert.equal(atlas.search('20','sta')[0].name,'Daymar');
  assert.equal(atlas.search('Грим х','sta')[0].id,'grim');
  assert.equal(atlas.search('Levski','sta').length,0);
});
test('local location keeps the deepest known object, never guesses a destination',()=>{
  assert.equal(atlas.locate([{name:'Stanton'},{id:'Stanton2'},{id:'Stanton2b'},{name:'Unlisted landing zone'}]).id,'day');
  assert.equal(atlas.locate([{name:'Pyro'},{name:'Monox'},{name:'Checkmate Station'}]).id,'chk');
  assert.equal(atlas.locate([{id:'Nyx'},{name:'Delamar'},{name:'Levski'}]).id,'lev');
  assert.equal(atlas.locate([{name:'Stanton'},{name:'Nyx'}]).id,'sta');
  assert.equal(atlas.locate(),null);
  assert.equal(atlas.locate([{name:'Unknown'}]),null);
});
test('only explicit, recognized crew location phrases produce a report draft',()=>{
  for(const [lang,p,status,id] of [
    ['ru','яна деймаре','at','day'],['ru','вылетаю на грим хекс','bound','grim'],
    ['ru','нужна эвакуация на левске','sos','lev'],['ru','позиция 20','at','day'],
    ['ru','позиция пятьдесят шесть','at','lev'],['ru','я на никс 1','at','ny1'],
    ['de','kurs auf grim hex','bound','grim'],['en','need help at levski','sos','lev'],
    ['zh','我在戴玛','at','day'],['zh','前往格里姆赫克斯','bound','grim']
  ])assert.deepEqual(atlas.parse(p,lang),{place:id,status});
  for(const q of ['я здесь','не лети на деймар','я не на деймаре','я на деймаре нет','я на','помощь','позиция 99','летим неизвестно куда'])
    assert.equal(atlas.parse(q,'ru'),null);
});
test('reports are scoped, confirmed by a seat, latest only, expire and never persist',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const access=key(),owner=key(),guest=key(),urlKey=key();
  const file=path.join(fs.mkdtempSync(path.join(process.cwd(),'.tools','nav11-')),'db.sqlite');
  const app=service(file,createHash('sha256').update(access).digest('hex'));
  t.after(()=>app.close());
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const url='ws://127.0.0.1:'+app.server.address().port+'/v1/rooms';
  const create={op:'create',key:owner,access,name:'Pilot',role:'pilot',ops:2,nav:1};
  const a=await connect(url,create),code=a.initial.code;
  const b=await connect(url,{op:'join',key:guest,code,name:'Scout',role:'scout',ops:1,nav:1});
  const mirror=await connect(url,{op:'resume',key:owner,ops:1,nav:1});
  assert.deepEqual(a.initial.reports,[]);
  const report={op:'report',place:'grim',status:'sos',previous:0};
  for(const packet of [{id:1},{telemetry:{}},{place:'456'},{status:'other'},{latitude:1},{audio:'test'}])
    assert.equal((await b.send({...report,...packet})).error,'denied');
  const first=(await b.send(report)).reports[0];
  assert.deepEqual(first,{place:'grim',status:'sos',at:Date.now(),id:2});
  for(const c of [a,mirror])assert.deepEqual((await c.wait(m=>m.reports?.length===1)).reports,[first]);
  assert.equal((await b.send(report)).error,'changed');
  const next=await b.send({...report,previous:first.at,status:'bound',place:'blo'});
  assert.equal(next.reports.length,1);assert.equal(next.reports[0].place,'blo');
  const other=await connect(url,{...create,key:urlKey});
  assert.deepEqual(other.initial.reports,[]);
  const old=await connect(url,{op:'join',code,key:key(),name:'Legacy',role:'pilot',ops:2});
  assert.equal(old.initial.reports,undefined);
  assert.equal((await old.send(report)).error,'denied');
  assert.equal((await a.send({op:'report',status:'clear',previous:next.reports[0].at})).error,'changed');
  await b.stop();
  await a.wait(m=>m.board?.people.length===3&&m.board.people[1].online===false);
  const c=await connect(url,{op:'resume',key:guest,ops:2,nav:1});
  assert.deepEqual(c.initial.reports,next.reports);
  const clear=await c.send({op:'report',status:'clear',previous:next.reports[0].at});
  assert.deepEqual(clear.reports,[]);
  await c.send(report);
  t.mock.timers.tick(atlas.ttlMs+10);
  assert.deepEqual((await a.send({op:'check',round:0})).reports,[]);
  await c.send(report);
  const after=await a.send({op:'remove',to:2});
  assert.deepEqual(after.reports,[]);
  await a.send(report);await a.send({op:'check',round:1});
  const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(file);
  assert.ok(!db.prepare('SELECT body FROM rooms WHERE code=?').get(code).body.includes('grim'));db.close();
});

async function rescueRoom(t){
  const access=key(),owner=key(),k2=key(),k3=key();
  const file=path.join(fs.mkdtempSync(path.join(process.cwd(),'.tools','evac-')),'db.sqlite');
  const app=service(file,createHash('sha256').update(access).digest('hex'));
  t.after(()=>app.close());
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  const url='ws://127.0.0.1:'+app.server.address().port+'/v1/rooms';
  const a=await connect(url,{op:'create',access,key:owner,name:'SOS',role:'pilot',nav:1,ops:2});
  const join={op:'join',nav:1,ops:2,code:a.initial.code,role:'medic'};
  const b=await connect(url,{...join,key:k2,name:'Pilot2'});
  const c=await connect(url,{...join,key:k3,name:'Pilot3'});
  const entry=(await a.send({op:'report',place:'day',status:'sos',previous:0})).reports[0];
  return {a,b,c,entry,url,k2,join};
}
test('only one rescuer can take a call and stale, spoofed or unauthorized commands cannot change it',async t=>{
  const {a,b,c,entry}=await rescueRoom(t);
  const take=atlas.rescueCommand('take',entry);
  assert.equal((await a.send(take)).error,'denied');
  assert.equal((await b.send({...take,helper:3})).error,'denied');
  assert.equal((await b.send({...take,at:0})).error,'changed');
  const results=await Promise.all([b.send(take),c.send(take)]);
  assert.deepEqual(results.map(x=>x.error).sort(),['','changed']);
  const win=results.findIndex(r=>!r.error),winner=[b,c][win],other=[c,b][win];
  const assigned=results[win].reports[0];
  assert.equal(assigned.helper,win+2);
  assert.deepEqual((await a.wait(m=>m.reports?.[0]?.helper)).reports,[assigned]);
  const release=atlas.rescueCommand('release',assigned);
  assert.equal((await other.send(release)).error,'denied');
  const arrived=(await winner.send(atlas.rescueCommand('arrive',assigned))).reports[0];
  assert.equal(arrived.arrived,true);
  assert.equal((await winner.send(release)).error,'changed');
  const cleared=(await winner.send(atlas.rescueCommand('release',arrived))).reports[0];
  assert.equal(cleared.helper,undefined);
  assert.equal(cleared.arrived,undefined);
  assert.equal((await other.send(take)).error,'changed');
  assert.equal((await other.send(atlas.rescueCommand('take',cleared))).error,'');
  assert.deepEqual((await a.send({op:'report',status:'clear',previous:entry.at})).reports,[]);
});
test('a pilot has one active rescue across screens and keeps a separate manual position',async t=>{
  const {a,b,c,entry,k2,url}=await rescueRoom(t);
  const mirror=await connect(url,{op:'resume',ops:1,nav:1,key:k2});
  const other=(await c.send({op:'report',place:'lev',status:'sos',previous:0})).reports[0];
  await b.send({op:'report',place:'blo',status:'at',previous:0});
  const out=await b.send(atlas.rescueCommand('take',entry));
  assert.equal(out.reports.find(r=>r.id===2).place,'blo');
  assert.equal((await mirror.send(atlas.rescueCommand('take',other))).error,'changed');
  await b.stop();
  const stillAssigned=await mirror.wait(m=>m.reports?.some(r=>r.helper===2));
  assert.equal(stillAssigned.reports.find(r=>r.id===1).helper,2);
  await mirror.stop();
  const released=await a.wait(m=>m.reports?.some(r=>r.id===1&&r.rev===2&&!r.helper));
  assert.equal(released.reports.some(r=>r.helper===2),false);
});
test('withdrawal, expiry, new distress and removal release the assignment',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const {a,b,c,entry}=await rescueRoom(t);
  const assigned=(await b.send(atlas.rescueCommand('take',entry))).reports[0];
  const caller=(await b.send({op:'report',status:'sos',place:'lev',previous:0})).reports;
  assert.ok(caller.every(r=>!r.helper));
  assert.equal((await b.send(atlas.rescueCommand('take',caller[1]))).error,'changed');
  await c.send(atlas.rescueCommand('take',caller[1]));
  assert.ok((await a.send({op:'remove',to:3})).reports.every(r=>!r.helper));
  const next=await a.send({op:'report',place:'day',status:'sos',previous:entry.at});
  assert.notEqual(next.reports[0].at,entry.at);
  assert.equal((await b.send(atlas.rescueCommand('arrive',assigned))).error,'changed');
  t.mock.timers.tick(atlas.ttlMs+100);
  assert.equal((await b.send(atlas.rescueCommand('take',next.reports[0]))).error,'changed');
});
