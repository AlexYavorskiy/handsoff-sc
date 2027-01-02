'use strict';
// Authoritative room reducer. No access to game events, voice data, or user profiles.
const crewRoles=['pilot','copilot','gunner','engineer','medic','cargo','scout','crew'];
const crewOrders=['prepare','ramp','cover','assist','regroup'];
const crewReadiness=['pending','ready','wait','problem'];
const crewAnswers=['sent','accepted','declined','done'];
const crewName=s=>typeof s==='string' && /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} _.-]{0,19}$/u.test(s) && s===s.trim();
const personalKey=s=>typeof s==='string'&&/^[A-F0-9]{32}$/.test(s);
const crewLimit=16;
function createCrew(name,role,secret,clock=()=>performance.now(),persistent=false){
  const members=[], orders=[];
  let serial=0,orderId=0,round=0,locked=false;
  function add(name,role,secret){
    const person={id:++serial,name,role,secret,last:clock(),online:true,ready:'pending',seq:0,error:''};
    members.push(person);
    return person;
  }
  if(!crewName(name)||!crewRoles.includes(role)||!personalKey(secret))throw Error('identity');
  let owner=add(name,role,secret);
  // Cloud snapshots contain only durable fields. Connections and readiness are transient.
  if(persistent && persistent.members){
    ({serial,orderId,round,locked}=persistent);
    members.length=0;
    for(const {id,name,role,secret} of persistent.members)
      members.push({id,name,role,secret,last:0,online:false,ready:'pending',seq:0,error:''});
    owner=members[0];
    orders.push(...persistent.orders);
  }
  function exportState(){
    return {serial,orderId,round,locked,orders,
      members:members.map(({id,name,role,secret})=>({id,name,role,secret}))};
  }
  function disconnect(token){
    const p=members.find(m=>m.secret===token);
    if(p){p.online=false;p.ready='pending';p.seq=0;p.error='';}
  }
  function remove(m){
    members.splice(members.indexOf(m),1);
    for(let i=orders.length-1;i>=0;i--){
      const o=orders[i];
      o.replies=o.replies.filter(r=>r.id!==m.id);
      if(o.author===m.id||!o.replies.length)orders.splice(i,1);
    }
  }
  function expire(){
    if(persistent)return;
    const now=clock();
    for(const m of [...members]){
      if(m===owner)continue;
      if(now-m.last>90000)remove(m);
      else if(now-m.last>10000){
        m.online=false;
        m.ready='pending';
      }
    }
  }
  const done=o=>o.replies.every(r=>['declined','done'].includes(r.state));
  function act(m,q){
    const who=members.find(p=>p.id===q.to);
    const order=orders.find(o=>o.id===q.order);
    switch(q.op){
      case 'lock':
        if(m!==owner||typeof q.locked!=='boolean')return 'denied';
        locked=q.locked;
        break;
      case 'remove':
        if(m!==owner||!who||who===owner)return 'denied';
        remove(who);
        break;
      case 'role':
        if(!who || (m!==owner&&m!==who) || !crewRoles.includes(q.role))return 'denied';
        if(who.role!==q.role){who.role=q.role;who.ready='pending';}
        break;
      case 'check':
        if(m!==owner)return 'denied';
        if(q.round!==round)return 'expired';
        round++;
        for(const p of members)p.ready='pending';
        break;
      case 'ready':
        if(!round || q.round!==round || q.role!==m.role || !crewReadiness.slice(1).includes(q.state))return 'expired';
        m.ready=q.state;
        break;
      case 'order': {
        if(!crewOrders.includes(q.action))return 'denied';
        const recipients=members.filter(p=>p!==m && (p.online||(persistent&&p===who)) && (q.to===0||p===who));
        if(!recipients.length)return 'nobody';
        if(orders.some(o=>o.author===m.id&&o.action===q.action&&o.to===q.to&&!done(o)))return 'duplicate';
        if(orders.filter(o=>o.author===m.id&&!done(o)).length>=4)return 'full';
        if(orders.length>=16){
          const index=orders.findIndex(done);
          if(index<0)return 'full';
          orders.splice(index,1);
        }
        orders.unshift({id:++orderId,author:m.id,action:q.action,to:q.to,
          replies:recipients.map(p=>({id:p.id,state:'sent'}))});
        break;
      }
      case 'reply': {
        const reply=order?.replies.find(r=>r.id===m.id);
        if(!reply || !(reply.state==='sent'&&['accepted','declined'].includes(q.state)
            || reply.state==='accepted'&&q.state==='done'))return 'expired';
        reply.state=q.state;
        break;
      }
      case 'cancel':
        if(!order||order.author!==m.id)return 'expired';
        orders.splice(orders.indexOf(order),1);
        break;
      case 'leave':
        if(m===owner)return 'denied';
        remove(m);
        break;
      default:return 'denied';
    }
    return '';
  }
  function handle(q){
    expire();
    if(!q||!personalKey(q.secret))return {error:'denied'};
    let m=members.find(p=>p.secret===q.secret);
    if(!m){
      if(q.op!=='join')return {error:'gone'};
      if(locked)return {error:'locked'};
      if(members.length>=crewLimit)return {error:'full'};
      if(!crewName(q.name)||!crewRoles.includes(q.role))return {error:'identity'};
      if(members.some(p=>p.name.toLowerCase()===q.name.toLowerCase()))return {error:'taken'};
      m=add(q.name,q.role,q.secret);
    }
    m.last=clock();m.online=true;
    let error='';
    if(!['join','poll'].includes(q.op)){
      if(!Number.isSafeInteger(q.seq)||q.seq<=0||q.seq<m.seq)return {error:'expired'};
      if(q.seq!==m.seq){m.seq=q.seq;m.error=act(m,q);}
      error=m.error;
    }
    if(q.op==='leave')return {error};
    // Only a public roster and relevant task receipts leave the host.
    return {error,board:{me:m.id,round,locked,
      people:members.map(({id,name,role,ready,online})=>({id,name,role,ready,online})),
      orders:orders.filter(o=>o.author===m.id||o.replies.some(r=>r.id===m.id))
        .map(o=>({...o,replies:o.replies.filter(r=>o.author===m.id||r.id===m.id).map(r=>({...r}))}))}};
  }
  return persistent?{handle,exportState,disconnect}:{handle};
}

// Validate peer-supplied snapshots and rebuild them from an explicit list of fields.
function crewSnapshot(b){
  const validId=n=>Number.isSafeInteger(n)&&n>0;
  if(!b||!Number.isSafeInteger(b.round)||b.round<0||typeof b.locked!=='boolean'||
    !Array.isArray(b.people)||b.people.length>crewLimit||!Array.isArray(b.orders)||b.orders.length>16)throw Error('board');
  const ids=new Set();
  const people=b.people.map(({id,name,role,ready,online})=>{
    if(!validId(id)||ids.has(id)||!crewName(name)||!crewRoles.includes(role)||
      !crewReadiness.includes(ready)||typeof online!=='boolean')throw Error('person');
    ids.add(id);
    return {id,name,role,ready,online};
  });
  if(!ids.has(1)||!ids.has(b.me))throw Error('missing');
  const seen=new Set();
  const orders=b.orders.map(({id,author,action,to,replies})=>{
    if(!validId(id)||seen.has(id)||!ids.has(author)||!crewOrders.includes(action)||
      !(to===0||ids.has(to))||!Array.isArray(replies)||!replies.length||replies.length>=crewLimit)throw Error('order');
    seen.add(id);
    return {id,author,action,to,replies:replies.map(({id,state})=>{
      if(!ids.has(id)||!crewAnswers.includes(state)||id===author)throw Error('reply');
      return {id,state};
    })};
  });
  return {me:b.me,round:b.round,locked:b.locked,people,orders};
}

if(typeof module!=='undefined'&&module.exports)module.exports={createCrew,crewRoles,crewName,personalKey};
