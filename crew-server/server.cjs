'use strict';
// A single process and a single SQLite volume. No game bridge, telemetry or voice data.
const plans=require('./plans.cjs');
const atlas=require('./web/systems.js');
const http=require('node:http');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {WebSocketServer,WebSocket}=require('ws');
const {createCrew,crewRoles,crewName,personalKey}=require(require('node:fs').existsSync(__dirname+'/room.js')?'./room.js':'../app/src/main/assets/room.js');
const digest=text=>createHash('sha256').update(text).digest();
const tokenHash=s=>digest('crew-member-v1/'+s).toString('hex').slice(0,32).toUpperCase();
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const day=86400000;
function service(file,createDigest){
  if(!file||!(/^[a-f0-9]{64}$/i).test(createDigest))throw Error('Missing Crew configuration');
  const db=new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, body TEXT NOT NULL, updated INTEGER NOT NULL);');
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS charts(code TEXT PRIMARY KEY REFERENCES rooms(code) ON UPDATE CASCADE ON DELETE CASCADE, image BLOB NOT NULL);');
  const save=db.prepare('INSERT INTO rooms(code,body,updated) VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET body=excluded.body,updated=excluded.updated');
  const saveChart=db.prepare('INSERT OR REPLACE INTO charts(code,image) VALUES(?,?)');
  const readChart=db.prepare('SELECT image FROM charts WHERE code=?');
  const clearChart=db.prepare('DELETE FROM charts WHERE code=?');
  const remove=db.prepare('DELETE FROM rooms WHERE code=?');
  const move=db.prepare('UPDATE rooms SET code=?,updated=? WHERE code=?');
  const rooms=new Map(), people=new Map(), limits=new Map();
  function write(r){
    r.updated=Date.now();
    save.run(r.code,JSON.stringify({...r.engine.exportState(),plan:r.plan}),r.updated);
  }
  function restore(){
    for(const row of db.prepare('SELECT * FROM rooms').all()){
      const state=JSON.parse(row.body),lead=state.members[0];
      const engine=createCrew(lead.name,lead.role,lead.secret,Date.now,state);
      const r={engine,code:row.code,updated:row.updated,sockets:new Set(),owner:lead.secret,plan:state.plan||plans.emptyPlan(),version:0};
      rooms.set(row.code,r);
      for(const m of state.members)people.set(m.secret,r);
    }
  }
  restore();
  function newCode(){
    let c;
    do{c=Array.from(randomBytes(8),b=>alphabet[b&31]).join('');}while(rooms.has(c));
    return c;
  }
  function transmit(ws,body){
    if(ws.readyState!==WebSocket.OPEN)return;
    if(ws.bufferedAmount>plans.maxChart+65536)return ws.terminate();
    ws.send(JSON.stringify(body));
  }
  function reject(ws,error){
    transmit(ws,{error});
    ws.close(1008);
  }
  function drop(r){
    remove.run(r.code);
    rooms.delete(r.code);
    for(const m of r.engine.exportState().members)people.delete(m.secret);
    for(const peer of r.sockets.values())reject(peer,'closed');
    r.sockets.clear();
  }
  // One short-lived, explicitly authored report per seat. No history or SQLite storage.
  function expireReports(r,now){
    if(!r.reports)return false;
    const before=r.reports.length;
    r.reports=r.reports.filter(entry=>now-entry.at<atlas.ttlMs);
    if(before===r.reports.length)return false;
    r.reportRevision++;return true;
  }
  // Assignment belongs to this specific SOS. It never replaces a pilot's own report.
  function unassign(r,id){
    for(const entry of r.reports)if(entry.helper===id){
      delete entry.helper;delete entry.arrived;
      entry.rev=(entry.rev||0)+1;
      r.reportRevision++;
    }
  }
  function rescue(r,ws,q){
    const actor=r.engine.exportState().members.find(p=>p.secret===ws.member);
    if(!actor||!ws.navigation||!['take','release','arrive'].includes(q.act)||
       q.to===actor.id||Object.keys(q).some(k=>!['op','act','to','at','rev'].includes(k)))
      return publish(r,ws,'denied');
    expireReports(r,Date.now());
    const entry=r.reports.find(p=>p.id===q.to&&p.status==='sos');
    if(!entry||entry.at!==q.at||(entry.rev||0)!==q.rev)return publish(r,ws,'changed');
    if(q.act==='take'){
      if(entry.helper||r.reports.some(p=>p.helper===actor.id||(p.id===actor.id&&p.status==='sos')))
        return publish(r,ws,'changed');
      entry.helper=actor.id;
    }else{
      if(entry.helper!==actor.id)return publish(r,ws,'denied');
      if(q.act==='release')delete entry.helper;
      else if(entry.arrived)return publish(r,ws,'changed');
      if(q.act==='arrive')entry.arrived=true;
      else delete entry.arrived;
    }
    entry.rev=q.rev+1;
    r.reportRevision++;
    publish(r,ws);
  }
  function report(r,ws,q){
    const actor=r.engine.exportState().members.find(p=>p.secret===ws.member);
    if(!actor||!ws.navigation)return publish(r,ws,'denied');
    const now=Date.now();
    expireReports(r,now);
    const previous=r.reports.find(p=>p.id===actor.id);
    if(q.previous!==(previous?.at||0))return publish(r,ws,'changed');
    if(Object.keys(q).some(k=>!['op','previous','status','place'].includes(k)))return publish(r,ws,'denied');
    const clear=q.status==='clear';
    if(clear?(!previous||q.place!==undefined):(!atlas.statuses.includes(q.status)||!atlas.get(q.place)))
      return publish(r,ws,'denied');
    r.reports=r.reports.filter(p=>p.id!==actor.id);
    if(q.status==='sos')unassign(r,actor.id);
    if(!clear){
      r.lastStamp=Math.max(now,(r.lastStamp||0)+1);
      r.reports.unshift({id:actor.id,status:q.status,place:q.place,at:r.lastStamp});
    }
    r.reportRevision++;
    publish(r,ws);
  }
  function publish(r,actor,error=''){
    expireReports(r,Date.now());
    const state=r.engine.exportState();
    for(const peer of r.sockets){
      const secret=peer.member;
      if(!state.members.some(m=>m.secret===secret)){
        people.delete(secret);r.sockets.delete(peer);reject(peer,'gone');continue;
      }
      const result=r.engine.handle({secret,op:'poll'});
      const out={board:result.board};
      if(secret===r.owner)out.code=r.code;
      if(peer===actor){out.ack=true;out.error=error;}
      const text=JSON.stringify(result.board);
      if(peer.planner&&peer.planVersion!==r.version){
        out.plan=r.plan;
        peer.planVersion=r.version;
      }
      if(peer.navigation&&peer.reportRevision!==r.reportRevision){
        out.reports=r.reports;out.clock=Date.now();peer.reportRevision=r.reportRevision;
      }
      if(out.reports||out.plan||text!==peer.lastBoard||peer===actor||peer.lastCode!==out.code)transmit(peer,out);
      peer.lastBoard=text;peer.lastCode=out.code;
    }
  }
  function join(ws,q){
    if(!personalKey(q.key))return reject(ws,'invalid');
    const secret=tokenHash(q.key);
    let r=people.get(secret);
    if(q.op==='resume'){
      if(!r)return reject(ws,'gone');
    }else if(q.op==='create'||q.op==='join'){
      if(r||!crewName(q.name)||!crewRoles.includes(q.role))return reject(ws,'identity');
      if(q.op==='create'){
        if(!personalKey(q.access)||!timingSafeEqual(digest(q.access),Buffer.from(createDigest,'hex')))return reject(ws,'access');
        if(rooms.size>=100)return reject(ws,'full');
        r={code:newCode(),engine:createCrew(q.name,q.role,secret,Date.now,true),
          owner:secret,sockets:new Set(),plan:plans.emptyPlan(),version:0};
        rooms.set(r.code,r);
      }else{
        r=rooms.get(q.code);
        if(!r)return reject(ws,'missing');
        const result=r.engine.handle({op:'join',name:q.name,role:q.role,secret});
        if(result.error)return reject(ws,result.error);
      }
      people.set(secret,r);
    }else return reject(ws,'invalid');
    // One cockpit and one web display may share a seat. Both use the same role and readiness.
    ws.web=q.ops===1;
    if([...r.sockets].some(p=>p.member===secret&&p.web===ws.web))return reject(ws,'inUse');
    ws.planner=ws.web||q.ops===2;
    ws.navigation=ws.planner&&q.nav===1;
    if(!r.reports){r.reports=[];r.reportRevision=0;}
    r.sockets.add(ws);ws.room=r;ws.member=secret;
    r.engine.handle({op:'poll',secret});
    write(r);
    publish(r,ws);
  }
  function action(ws,q){
    const r=ws.room,secret=ws.member;
    if(!r.sockets.has(ws))return;
    if(q.op==='rescue')return rescue(r,ws,q);
    if(q.op==='report')return report(r,ws,q);
    if(q.op==='chart'){
      if(!ws.planner||!r.plan.chart||q.chart!==r.plan.chart)return;
      if(ws.lastDownload>Date.now()-900&&ws.downloaded===q.chart)return;
      const data=readChart.get(r.code)?.image;
      if(!data)return;
      ws.lastDownload=Date.now();ws.downloaded=q.chart;
      ws.send(Buffer.concat([Buffer.from(q.chart),data]));
      return;
    }
    if(q.op==='clearChart')return chartChange(ws,q.chart,null);
    if(q.op==='plan'){
      if(!ws.planner)return publish(r,ws,'denied');
      const members=r.engine.exportState().members;
      const actor=members.find(m=>m.secret===secret);
      if(!actor)return reject(ws,'gone');
      const error=plans.update(r.plan,actor.id,q,members);
      if(!error){r.version++;write(r);}
      return publish(r,ws,error);
    }
    if(q.op==='delete'||q.op==='rotate'){
      if(secret!==r.owner)return publish(r,ws,'denied');
      if(q.op==='delete')return drop(r);
      const code=newCode();
      move.run(code,Date.now(),r.code);
      rooms.delete(r.code);r.code=code;rooms.set(code,r);
    }else{
      if(!['remove','role','check','lock','ready','reply','order','cancel','leave'].includes(q.op))return reject(ws,'invalid');
      const old=r.engine.exportState().members;
      const result=r.engine.handle({op:q.op,to:q.to,order:q.order,action:q.action,state:q.state,
        round:q.round,role:q.role,locked:q.locked,secret,seq:(r.seq=(r.seq||0)+1)});
      if(result.error)return publish(r,ws,result.error);
      if(q.op==='remove'||q.op==='leave'){
        const current=r.engine.exportState().members;
        for(const m of old)if(!current.some(n=>n.secret===m.secret)){
          people.delete(m.secret);plans.detach(r.plan,m.id);r.version++;
          unassign(r,m.id);
          r.reports=r.reports.filter(p=>p.id!==m.id);r.reportRevision++;
        }
      }
      write(r);
    }
    publish(r,ws);
  }
  function maintain(){
    const now=Date.now();
    for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
    for(const r of rooms.values()){
      if(!r.sockets.size&&now-r.updated>90*day)drop(r);
      else if(r.sockets.size&&now-r.updated>day)write(r);
    }
    const dir=path.dirname(file),date=new Date().toISOString().slice(0,10);
    const dest=path.join(dir,'daily-'+date+'.sqlite');
    for(const f of fs.readdirSync(dir)){
      if(/^daily-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f)&&f.slice(6,16)<new Date(now-6*day).toISOString().slice(0,10))
        fs.unlinkSync(path.join(dir,f));
    }
    if(rooms.size&&!fs.existsSync(dest)){
      fs.rmSync(dest+'.tmp',{force:true});
      db.prepare('VACUUM INTO ?').run(dest+'.tmp');
      fs.renameSync(dest+'.tmp',dest);
    }
  }
  maintain();
  const scheduler=setInterval(maintain,3600000);
  // Explicit public routes only. Keep the DB, deployment files and credentials private.
  const domain=process.env.RAILWAY_PUBLIC_DOMAIN||'rooms-production-b6be8285.up.railway.app';
  const clientOrigin='https://'+domain;
  const publicFiles=new Map();
  const shared=fs.existsSync(path.join(__dirname,'room.js'))?'room.js':'../app/src/main/assets/room.js';
  for(const name of ['index.html','crew.css','mark.svg','languages.js','orbit.js','ops.js','ops.css','systems.js','navigation.js','navigation.css','web.js','room.js']){
    const bytes=fs.readFileSync(path.join(__dirname,name==='room.js'?shared:'web/'+name));
    const mime={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}[name.split('.').pop()];
    publicFiles.set(name==='index.html'?'/':'/'+name,{bytes,mime,
      compressed:require('node:zlib').gzipSync(bytes),tag:'W/"'+digest(bytes).toString('hex').slice(0,20)+'"'});
  }
  // Binary transfers share the authenticated connection and never enter the room broadcast.
  function chartChange(ws,previous,data){
    const r=ws.room;
    if(!r?.sockets.has(ws)||!ws.planner||ws.member!==r.owner)return reject(ws,'denied');
    if(r.plan.chart!==previous)return publish(r,ws,'changed');
    if(data&&!plans.validChart(data))return publish(r,ws,'badImage');
    if(data&&r.lastUpload>Date.now()-5000)return publish(r,ws,'waitUpload');
    db.exec('BEGIN IMMEDIATE');
    try{
      if(data)saveChart.run(r.code,data);else clearChart.run(r.code);
      r.plan.chart=data?randomBytes(12).toString('hex'):'';
      write(r);
      db.exec('COMMIT');
    }catch{
      db.exec('ROLLBACK');r.plan.chart=previous;return publish(r,ws,'badImage');
    }
    if(data)r.lastUpload=Date.now();
    r.version++;publish(r,ws);
  }
  const server=http.createServer((req,res)=>{
    const target=req.url.split('?')[0];
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self' wss://"+domain+
        (process.env.RAILWAY_ENVIRONMENT_ID?'':' ws://127.0.0.1:* ws://localhost:*')+"; frame-ancestors 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"};
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,headers);return res.end();}
    if(target==='/health'){res.writeHead(200,{...headers,'Content-Type':'text/plain'});return res.end('Crew v1 ready');}
    const asset=publicFiles.get(target);
    if(!asset){res.writeHead(404,headers);return res.end();}
    headers['Content-Type']=asset.mime+'; charset=utf-8';
    headers['Cache-Control']='no-cache';
    headers.Vary='Accept-Encoding';headers.ETag=asset.tag;
    if(req.headers['if-none-match']===asset.tag){res.writeHead(304,headers);return res.end();}
    const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
    const body=gzip?asset.compressed:asset.bytes;
    if(gzip)headers['Content-Encoding']='gzip';
    headers['Content-Length']=body.length;
    res.writeHead(200,headers);res.end(req.method==='HEAD'?undefined:body);
  });
  const wss=new WebSocketServer({noServer:true,maxPayload:plans.maxChart+24,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',').pop().trim();
    const origin=req.headers.origin;
    const local=!process.env.RAILWAY_ENVIRONMENT_ID&&/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(origin)&&origin==='http://'+req.headers.host;
    if(req.url!=='/v1/rooms'||wss.clients.size>=256||
      (origin&&!local&&!['null','file://','https://handsoff.invalid',clientOrigin].includes(origin)))return socket.destroy();
    const now=Date.now();
    let bucket=limits.get(ip);
    if(!bucket||bucket.until<now){
      if(limits.size>=4096&&!bucket)return socket.destroy();
      bucket={count:0,until:now+60000};limits.set(ip,bucket);
    }
    if(++bucket.count>60)return socket.destroy();
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws));
  });
  wss.on('connection',ws=>{
    ws.live=true;
    let count=0,last=Date.now();
    const deadline=setTimeout(()=>{if(!ws.room)ws.terminate();},8000);
    ws.on('error',()=>ws.terminate());
    ws.on('pong',()=>{ws.live=true;});
    ws.on('message',(data,binary)=>{
      if(ws.readyState!==WebSocket.OPEN)return;
      if(Date.now()-last>10000){last=Date.now();count=0;}
      if(++count>24)return reject(ws,'busy');
      if(binary)return chartChange(ws,data.toString('latin1',0,24).trim(),data.subarray(24));
      if(data.length>1024)return reject(ws,'invalid');
      let q;
      try{q=JSON.parse(data.toString());}catch{return reject(ws,'invalid');}
      if(!q||typeof q.op!=='string')return reject(ws,'invalid');
      if(!ws.room)join(ws,q);else action(ws,q);
    });
    ws.on('close',()=>{
      clearTimeout(deadline);
      const r=ws.room;
      if(!r?.sockets.delete(ws))return;
      if(![...r.sockets].some(p=>p.member===ws.member)){
        const member=r.engine.exportState().members.find(m=>m.secret===ws.member);
        if(member)unassign(r,member.id);
        r.engine.disconnect(ws.member);
      }
      publish(r,null);
    });
  });
  const heartbeat=setInterval(()=>{
    for(const r of rooms.values())if(expireReports(r,Date.now()))publish(r,null);
    for(const ws of wss.clients){
      if(!ws.live){ws.terminate();continue;}
      ws.live=false;ws.ping();
    }
  },25000);
  function close(){
    clearInterval(scheduler);clearInterval(heartbeat);
    for(const ws of wss.clients)ws.terminate();
    wss.close();server.close();db.close();
  }
  return {server,close,maintain};
}
module.exports={service};
if(require.main===module){
  process.umask(0o077);
  const file=process.env.CREW_DB;
  if(process.env.RAILWAY_ENVIRONMENT_ID && path.dirname(file)!==process.env.RAILWAY_VOLUME_MOUNT_PATH)
    throw Error('Persistent volume required');
  if(process.getuid?.()===0){
    fs.chownSync(path.dirname(file),1000,1000);
    process.setgroups([]);process.setgid(1000);process.setuid(1000);
  }
  const app=service(file,(process.env.CREW_CREATE_DIGEST||'').trim());
  app.server.listen(Number(process.env.PORT)||8080,'0.0.0.0');
  process.once('SIGTERM',()=>app.close());
}
