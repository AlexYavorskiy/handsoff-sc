'use strict';
// Accept only known layout fields. Never interpret a peer-supplied action ID or markup.
function profileRecord(x){
  return x!==null && typeof x==='object' && !Array.isArray(x);
}
function profileText(s,limit){
  return typeof s==='string' && s.length<=limit && !/[\u0000-\u001f\u007f]/.test(s);
}
function canonicalSlot(item){
  if(!profileRecord(item) || typeof item.code!=='string' || (item.code!==''&&!Object.hasOwn(controlNames,item.code))
     || !profileText(item.label,14))throw Error('slot');
  const slot={code:item.code,label:item.label};
  if(item.spoken!=null){
    if(!profileRecord(item.spoken))throw Error('speech');
    for(const language of available){
      const words=item.spoken[language];
      if(words==null)continue;
      if(!Array.isArray(words)||words.length>choicesFor(slot.code).length)throw Error('directions');
      const list=Array.from(words,s=>{
        if(s==null)return '';
        if(!profileText(s,54))throw Error('phrase');
        return s.trim();
      });
      while(list.length && !list[list.length-1])list.pop();
      if(list.length)(slot.spoken??={})[language]=list;
    }
  }
  return slot;
}
function distinctActions(row){
  const codes=row.map(slot=>slot.code).filter(Boolean);
  return new Set(codes).size===codes.length;
}
function canonicalProfiles(raw){
  if(!profileRecord(raw))throw Error('book');
  const book={};
  for(const key of Object.keys(raw).sort()){
    if(!/^(?:demo|name|class):.+$/u.test(key)||!profileText(key,256)||!profileRecord(raw[key]))throw Error('model');
    book[key]={};
    for(const k of Object.keys(raw[key])){
      const row=raw[key][k];
      if(!/^[0-5]$/.test(k)||!Array.isArray(row)||row.length!==templates[k].length)throw Error('section');
      const slots=row.map(canonicalSlot);
      if(!distinctActions(slots))throw Error('duplicate');
      book[key][k]=slots;
    }
    if(available.some(l=>conflict(book,key,l)))throw Error('ambiguous');
  }
  if(JSON.stringify(book).length>=524288)throw Error('size');
  return book;
}
function identical(a,b){return JSON.stringify(a)===JSON.stringify(b);}

// Three-way merge against the last common snapshot. No clock ordering or silent winner.
function mergeProfiles(base,mine,remote,preference){
  const result={},conflicts=[];
  const preferRemote=preference==='remote';
  function decide(a,b,c,detail){
    if(identical(b,c)||identical(c,a))return b;
    if(identical(b,a))return c;
    conflicts.push(detail);
    return preferRemote?c:b;
  }
  for(const key of [...new Set([...Object.keys(mine),...Object.keys(remote)])].sort()){
    result[key]={};
    const mark=conflicts.length;
    for(let k=0;k<sections.length;k++){
      if(!mine[key]?.[k]&&!remote[key]?.[k])continue;
      const origin=base[key]?.[k]||defaults(key,k);
      const left=mine[key]?.[k]||defaults(key,k);
      const right=remote[key]?.[k]||defaults(key,k);
      const start=conflicts.length;
      const row=origin.map((a,i)=>{
        const b=left[i],c=right[i];
        const at={key,k,i};
        if(a.code!==b.code||a.code!==c.code){
          if(b.code!==c.code)return decide(a,b,c,at);
          a={code:b.code,label:''};
        }
        const item={code:b.code,label:decide(a.label,b.label,c.label,at)};
        for(const language of available){
          const x=a.spoken?.[language]||[],y=b.spoken?.[language]||[],z=c.spoken?.[language]||[];
          if(!x.length&&!y.length&&!z.length)continue;
          (item.spoken??={})[language]=Array.from({length:Math.max(x.length,y.length,z.length)},(_,j)=>
            decide(x[j]||'',y[j]||'',z[j]||'',{...at,language}));
        }
        return canonicalSlot(item);
      });
      if(!distinctActions(row)){
        conflicts.splice(start);
        conflicts.push({key,k});
        result[key][k]=preferRemote?right:left;
      }else result[key][k]=row;
    }
    // A phrase assigned to two different physical buttons would be ambiguous.
    if(available.some(language=>conflict(result,key,language))){
      conflicts.splice(mark);
      conflicts.push({key});
      result[key]=(preferRemote?remote:mine)[key]||{};
    }
  }
  return {book:canonicalProfiles(result),conflicts};
}
