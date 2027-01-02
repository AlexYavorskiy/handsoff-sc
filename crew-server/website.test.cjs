'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {once}=require('node:events');
const WS=require('ws');
const {randomBytes,createHash}=require('node:crypto');
const {service}=require('./server.cjs');
const token=()=>randomBytes(16).toString('hex').toUpperCase();
test('Crew website ships only public assets, supports invitations and existing clients',async t=>{
  const access=token(),digest=createHash('sha256').update(access).digest('hex');
  const db=path.join(fs.mkdtempSync(path.join(process.cwd(),'.tools','website-test-')),'app.sqlite');
  const app=service(db,digest);
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.server.address().port;
  const home=await fetch(base+'/#join=ABCD-2345');
  assert.equal(home.status,200);
  assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.equal(home.headers.get('referrer-policy'),'no-referrer');
  const html=await home.text();
  assert.ok(html.includes('Handsoff Crew'));
  const files=Array.from(html.matchAll(/(?:src|href)="(\/[^"]+)"/g),m=>m[1]);
  assert.equal(new Set(files).size,11);
  for(const name of new Set(files)){
    const res=await fetch(base+name);
    assert.equal(res.status,200);
    const text=await res.text();
    assert.ok(!text.includes(access)&&!text.includes(digest));
    const cached=await fetch(base+name,{headers:{'if-none-match':res.headers.get('etag')}});
    assert.equal(cached.status,304);
  }
  for(const name of ['/server.cjs','/package.json','/rooms.sqlite','/web/','/crew-create-key.txt'])
    assert.equal((await fetch(base+name)).status,404);
  const connect=async origin=>{
    const ws=new WS(base.replace('http','ws')+'/v1/rooms',{origin});
    await once(ws,'open');return ws;
  };
  const msg=ws=>once(ws,'message').then(([d])=>JSON.parse(d.toString()));
  const owner=await connect('https://handsoff.invalid');
  const guest=await connect(base);
  owner.send(JSON.stringify({op:'create',name:'Captain',role:'pilot',access,key:token()}));
  const {code}=await msg(owner);
  assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
  guest.send(JSON.stringify({op:'join',name:'Visitor',role:'crew',code,key:token()}));
  const joined=await msg(guest);
  assert.equal(joined.code,undefined);
  assert.equal(joined.board.people.length,2);
  assert.equal(joined.board.me,2);
  guest.close();owner.close();
});
