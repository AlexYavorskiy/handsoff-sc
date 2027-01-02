'use strict';
// A single plan per persistent room. A change targets one revision of one object.
const kinds=['rally','danger','ore','evac','landing','objective'];
const limits={items:40,pins:32};
const emptyPlan=()=>({serial:0,items:[],pins:[],chart:''});
const within=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
const label=s=>typeof s==='string'&&s.length<=60&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(s)?s.trim().replace(/\s+/g,' '):'';
function update(plan,actor,q,members){
  if(!['items','pins'].includes(q.list))return 'denied';
  const list=plan[q.list],pin=q.list==='pins',lead=actor===1;
  const entry=list.find(x=>x.id===q.id);
  if(q.act!=='add'&&(!entry||entry.rev!==q.rev))return 'changed';
  const edit=lead||entry?.author===actor;
  if(q.act==='remove'){
    if(!edit)return 'denied';
    list.splice(list.indexOf(entry),1);
    return '';
  }
  if(q.act==='claim'||q.act==='release'||q.act==='finish'||q.act==='undo'){
    if(q.act==='claim'){
      if(entry.assignee||entry.done)return 'changed';
      entry.assignee=actor;
    }else{
      if(!lead&&entry.assignee!==actor)return 'denied';
      if(q.act==='release'){
        if(entry.done)return 'denied';
        entry.assignee=0;
      }else{
        entry.done=q.act==='finish';
        if(entry.done&&!entry.assignee)entry.assignee=actor;
      }
    }
    entry.rev++;
    return '';
  }
  if(q.act!=='add'&&q.act!=='edit')return 'denied';
  if(q.act==='edit'&&!edit)return 'denied';
  if(q.act==='add'&&list.length>=limits[q.list])return pin?'pinLimit':'itemLimit';
  const name=label(q.name);
  if(!name)return 'badLabel';
  const current=q.act==='edit'?entry:null;
  const assignee=q.assignee??current?.assignee??0;
  if(assignee!==0&&!members.some(m=>m.id===assignee))return 'changed';
  if(!lead&&assignee!==(current?.assignee||0))return 'denied';
  const patch={name,assignee};
  if(pin){
    if(q.chart!==plan.chart)return 'changed';
    if(!kinds.includes(q.kind)||!within(q.x,1000)||!within(q.y,600))return 'badPoint';
    Object.assign(patch,{kind:q.kind,x:q.x,y:q.y});
  }else{
    if(!within(q.qty,10000)||!q.qty||!['pcs','scu'].includes(q.unit))return 'badQty';
    if(list.some(x=>x!==current&&x.name.toLowerCase()===name.toLowerCase()&&x.unit===q.unit))return 'itemExists';
    Object.assign(patch,{qty:q.qty,unit:q.unit});
  }
  if(current){
    if(assignee!==current.assignee||(!pin&&(current.qty!==q.qty||current.unit!==q.unit||current.name!==name)))current.done=false;
    Object.assign(current,patch);current.rev++;
  }else list.unshift({id:++plan.serial,author:actor,rev:1,created:Date.now(),done:false,...patch});
  return '';
}
function detach(plan,id){
  for(const entry of [...plan.pins,...plan.items]){
    if(entry.author===id){entry.author=0;entry.rev++;}
    if(entry.assignee===id){entry.assignee=0;entry.rev++;}
  }
}
// Only the fixed, single-frame, metadata-free WebP produced by the chart editor.
const maxChart=180*1024;
function validChart(b){
  if(b.length<30||b.length>maxChart||b.toString('latin1',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||
    b.toString('latin1',8,16)!=='WEBPVP8 ')return false;
  const size=b.readUInt32LE(16);
  return size+(size&1)===b.length-20&&!(b[20]&1)&&b.readUIntBE(23,3)===0x9d012a&&
    b.readUInt16LE(26)===1280&&b.readUInt16LE(28)===768;
}
module.exports={emptyPlan,update,detach,maxChart,validChart};
