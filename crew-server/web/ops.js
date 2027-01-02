'use strict';
// Common UI for the site and the packaged, local cockpit view.
function plannerUI({root,lang,board,session,tab,selectTab,person,send,read,save}){
const $=id=>root.getElementById(id);
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const t=k=>crewText[k]?.[['ru','en','de','zh'].indexOf(lang())]||k;
const icons={
 manifest:'M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 12h1m3 0h4m-8 5h1m3 0h4',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17M15 5v17',
 photo:'M2 4h20v16H2ZM2 17l6-6 6 6 3-3 5 5M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 pencil:'M3 21l5-1 13-13-4-4L4 16ZM14 6l4 4',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 rally:'M4 22V3M4 4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
 danger:'M12 3 1 21h22ZM12 10v4m0 3v.2',
 ore:'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z',
 evac:'M12 19V5M5 12l7-7 7 7M3 17v4h18v-4',
 landing:'M12 3v13M6 10l6 6 6-6M3 20h18',
 objective:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 users:'M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0 M17 4q6 3 0 6 M18 14q4 1 4 6',
 pilot:'M2 14l8-5 1-6q1-2 2 0l1 6 8 5v2l-8-2v4l2 3-4-1-4 1 2-3v-4l-8 2Z',
 copilot:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 8l-3 5-5 3 3-5Z',
 gunner:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5M12 11v2',
 engineer:'M14 4a5 5 0 0 0-5 6l-6 7a3 3 0 0 0 4 4l7-7a6 6 0 0 0 7-7l-4 4-4-4 3-4Z',
 medic:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
 box:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M8 5l8 5',
 scout:'M21 12a9 9 0 1 1-9-9M12 7a5 5 0 1 0 5 5m-5 0 8-8M12 12v.1',
 crew:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2q0-5 8-5t8 5v2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
 key:'M21 8a5 5 0 0 1-7 5L6 21H3v-4l8-8a5 5 0 1 1 10-1M16 7h1',
 lock:'M6 10h12v11H6ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 link:'M10 14l4-4M7 11 4 14a4 4 0 1 0 6 6l3-3M11 7l3-3a4 4 0 1 1 6 6l-3 3',
 exit:'M10 3H4v18h6m-2-9h13m-5-5 5 5-5 5',
 arrow:'M4 12h16m-6-6 6 6-6 6',send:'M21 3 3 10l8 3 3 8ZM11 13 21 3',
 external:'M14 4h6v6M20 4 10 14M10 5H4v15h15v-6',close:'M6 6l12 12M6 18 18 6',
 star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 check:'M4 12l5 5L20 6'
};
function icon(name){
  const n=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const p=document.createElementNS(n.namespaceURI,'path');
  n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true');
  p.setAttribute('d',icons[name==='cargo'?'box':name]||icons.crew);
  n.append(p);return n;
}
const button=(text,action,cls='',symbol)=>{
  const b=el('button',cls,text);b.type='button';b.onclick=action;
  if(symbol)b.prepend(icon(symbol));return b;
};
const press=(b,v)=>b.setAttribute('aria-pressed',String(!!v));
const option=(v,text)=>new Option(text,String(v));
function options(n,list,value){
  n.replaceChildren(...list.map(([id,text])=>option(id,text)));
  if([...n.options].some(o=>o.value===String(value)))n.value=value;
}
let toastTimer;
function flash(message){
  ($('dialog').open?$('dialog'):(root.body||root)).append($('toast'));
  clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=message;
  toastTimer=setTimeout(()=>$('toast').hidden=true,4200);
}
function modal(title,...body){
  $('modalHeading').textContent=title;$('modalBody').replaceChildren(...body);
  if(!$('dialog').open)$('dialog').showModal();
}
const close=()=>$('dialog').close();
$('close').onclick=close;
$('dialog').onclose=()=>{if(!$('dialog').open)$('modalBody').replaceChildren();};
function ask(title,note,fn,danger=false){
  const row=el('div','row');
  row.append(button(t('cancel'),close),button(t('accept'),()=>{close();fn();},danger?'danger':'primary'));
  modal(title,el('p','',note),row);
}

const catalog=[
 ['goods','Gold','gold','золото 金'],
 ['goods','Gold (Ore)','gold-ore','золотая руда Golderz 金矿'],
 ['goods','Titanium','titanium','титан Titan 钛'],
 ['goods','Laranite','laranite','ларанит ларанайт'],
 ['goods','Quantainium','quantainium','квантиний квантаниум quantanium'],
 ['goods','Agricium','agricium','агрициум агриций'],
 ['goods','Diamond','diamond','алмаз Diamant 钻石'],
 ['goods','Beryl','beryl','берилл Beryll 绿柱石'],
 ['goods','Medical Supplies','medical-supplies','медикаменты лекарства Medizin 医疗用品'],
 ['goods','Aluminum','aluminum','алюминий aluminium 铝'],
 ['goods','Waste','waste','отходы мусор Abfall 废料'],
 ['weapons','P4-AR Rifle','p4-ar-rifle','винтовка Behring Gewehr 步枪'],
 ['weapons','FS-9 LMG','fs-9-lmg','пулемёт Behring 机枪'],
 ['weapons','C54 SMG','c54-smg','пистолет-пулемёт 冲锋枪'],
 ['weapons','P8-SC','p8-sc-smg','пистолет-пулемёт SMG 冲锋枪'],
 ['weapons','Arclight Pistol','arclight-pistol','пистолет 手枪'],
 ['ships','CF-337 Panther','cf-337-panther-repeater','пантера лазер repeater'],
 ['ships','CF-447 Rhino','cf-447-rhino-repeater','носорог лазер repeater'],
 ['tools','Pyro RYT Multi-Tool','pyro-ryt-multi-tool','мультитул Greycat 多功能工具'],
 ['tools','ParaMed Medical Device','paramed-medical-device','медицина медик парамед 医疗']
];
const ops=createOperations({$,el,t,button,press,icon,options,modal,close,ask,flash,send,person,selectTab,catalog,
  session,board,tab,root});
const favs=new Set(read('favorites',[]));
const fold=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function renderMarket(){
  const q=$('search').value.trim(),v=$('category').value;
  const rows=catalog.filter(([type,name,slug,aliases])=>(v==='all'||type===v||v==='favorites'&&favs.has(slug))&&fold(name+slug+aliases).includes(fold(q)));
  $('goods').replaceChildren(...rows.map(([type,name,slug])=>{
    const tile=el('article','tile');
    const label=el('div','stacked');
    const a=el('a','',name);
    a.href='https://uexcorp.space/'+(type==='goods'?'commodities':'items')+'/info/name/'+slug+'/';
    a.target='_blank';a.rel='noopener noreferrer';
    a.append(icon('external'));label.append(el('small','',t(type)),a);
    const badge=el('div','avatar');badge.append(icon(({goods:'box',weapons:'gunner',ships:'pilot',tools:'engineer'})[type]));
    const star=button('',()=>{
      if(favs.has(slug))favs.delete(slug);else favs.add(slug);
      save('favorites',[...favs]);renderMarket();
    },'icon','star');
    press(star,favs.has(slug));star.setAttribute('aria-label',t(favs.has(slug)?'unstar':'star')+' · '+name);
    tile.append(badge,label,star);
    if(board()){
      const add=button('',()=>ops.add(name),'icon toList','plus');
      add.setAttribute('aria-label',t('addItem')+' · '+name);add.title=t('addItem');
      tile.append(add);
    }
    return tile;
  }));
  if(!rows.length)$('goods').append(el('p','muted',t('empty')));
  $('more').href=q?'https://uexcorp.space/search?q='+encodeURIComponent(q):'https://uexcorp.space/commodities/';
}
$('search').oninput=$('category').onchange=renderMarket;

function localize(){
  for(const n of root.querySelectorAll('[data-t]'))n.textContent=t(n.dataset.t);
  for(const n of root.querySelectorAll('[data-label]')){
    n.setAttribute('aria-label',t(n.dataset.label));n.title=t(n.dataset.label);
  }
  for(const n of root.querySelectorAll('[data-icon]')){
    n.querySelector('svg')?.remove();n.prepend(icon(n.dataset.icon));
  }
  $('search').placeholder=t('search');
  options($('category'),['all','favorites','goods','weapons','ships','tools'].map(k=>[k,t(k)]),$('category').value);

}
const navigation=mountNavigation({$,el,t,button,press,icon,modal,close,ask,flash,board,session,tab,send});
return {el,t,button,press,icon,options,modal,close,ask,flash,ops,navigation,renderMarket,localize};
}

function createOperations({$,el,t,button,press,icon,options,modal,close,ask,flash,send,person,selectTab,catalog,session,board,tab,root}){
  let plan=null,filter='all',selected=0,zoom=1,pending=false;
  let chart=null,requested='',timer,drawn;
  const kinds=['rally','danger','ore','evac','landing','objective'];
  const letters='ABCDEFGHIJ';
  const myId=()=>board().me;
  const lead=()=>myId()===1;
  const sector=p=>letters[Math.floor(p.x/100)]+(1+Math.floor(p.y/100));
  const coords=p=>sector(p)+' · '+[p.x%100,p.y%100].map(n=>String(n).padStart(2,'0')).join(' / ');
  const ratio=(n,total)=>n+' / '+total;
  const named=(name,action,symbol,cls='')=>{
    const b=button('',action,'icon '+cls,symbol);
    b.title=name;b.setAttribute('aria-label',name);return b;
  };
  function field(key,input){
    const l=el('label');l.append(el('span','',t(key)),input);return l;
  }
  function num(v,max,min=0){
    const i=el('input');i.type='number';i.inputMode='numeric';i.min=min;i.max=max;i.required=true;i.value=v;return i;
  }
  function choose(list,value){
    const s=el('select');options(s,list,value);return s;
  }
  const exact=name=>catalog.find(a=>a[1].toLowerCase()===name.trim().toLowerCase());
  function uex(name){
    const item=exact(name),link=el('a','priceLink',item?'UEX':t('more'));
    link.href='https://uexcorp.space/'+(item?(item[0]==='goods'?'commodities':'items')+'/info/name/'+item[2]+'/':'search?q='+encodeURIComponent(name));
    link.rel='noopener noreferrer';link.target='_blank';link.append(icon('external'));return link;
  }
  function commit(data,destination=true){
    if(pending)return flash(t('busy'));
    if(send(data)){pending=destination;$('dialog').querySelectorAll('button[type="submit"]').forEach(b=>b.disabled=true);}
  }
  function response(error){
    if(!pending)return;
    const dest=pending;pending=false;
    const open=$('dialog').open;
    $('dialog').querySelectorAll('button[type="submit"]').forEach(b=>b.disabled=false);
    if(error&&error!=='changed')return;
    if(open)close();
    if(!error&&dest==='supplies'&&open){filter='all';selectTab('supplies');}
  }
  function editor(list,entry,seed={}){
    const pin=list==='pins',chartId=plan.chart,point=entry||seed;
    const title=t(entry?(pin?'editPin':'edit'):(pin?'addPin':'addItem'));
    const form=el('form','opForm'),name=el('input'),pair=el('div','editPair');
    name.maxLength=60;name.required=!pin;name.value=point.name||'';
    const kind=choose(kinds.map(k=>[k,t(k)]),point.kind||'rally');
    const qty=num(point.qty||1,9999,1),unit=choose([['pcs',t('pcs')],['scu','SCU']],point.unit||(exact(name.value)?.[0]==='goods'?'scu':'pcs'));
    const x=point.x??450,y=point.y??250;
    const col=choose([...letters].map((k,i)=>[i,k]),Math.floor(x/100));
    const row=choose([1,2,3,4,5,6].map(k=>[k-1,k]),Math.floor(y/100));
    const dx=num(x%100,99),dy=num(y%100,99);
    const assigned=choose([[0,t('free')],...board().people.map(p=>[p.id,p.name])],point.assignee||0);
    if(pin){
      kind.onchange=()=>name.placeholder=t(kind.value);kind.onchange();
      form.append(field('pointKind',kind),field('pointName',name));
      const axes=el('div','editPair'),sub=el('div','editPair');
      axes.append(col,row);sub.append(dx,dy);
      for(const [i,n] of [col,row,dx,dy].entries())n.setAttribute('aria-label',t(i<2?'sector':'subcell')+' '+(i%2?'Y':'X'));
      pair.append(field('sector',axes),field('subcell',sub));
    }else{
      name.setAttribute('list','catalogNames');name.placeholder='ParaMed Medical Device';
      name.oninput=()=>{const hit=exact(name.value);if(hit)unit.value=hit[0]==='goods'?'scu':'pcs';};
      form.append(field('item',name));pair.append(field('quantity',qty),field('unit',unit));
    }
    form.append(pair);
    if(lead())form.append(field('assignee',assigned));
    const submit=el('button','primary wide',entry?t('confirmEdit'):title);
    submit.type='submit';form.append(submit);
    form.onsubmit=e=>{
      e.preventDefault();
      const label=name.value.trim()||(pin?t(kind.value):'');
      if(!label)return flash(t('badLabel'));
      const q={op:'plan',list,act:entry?'edit':'add',name:label};
      if(entry)Object.assign(q,{id:entry.id,rev:entry.rev});
      if(lead())q.assignee=Number(assigned.value);
      if(pin)Object.assign(q,{kind:kind.value,x:100*Number(col.value)+dx.valueAsNumber,y:100*Number(row.value)+dy.valueAsNumber,chart:chartId});
      else Object.assign(q,{qty:qty.valueAsNumber,unit:unit.value});
      commit(q,pin?'map':'supplies');
    };
    modal(title,form);
  }
  function actions(list,e){
    const pin=list==='pins',row=el('div','row actions');
    const run=act=>send({op:'plan',list,act,id:e.id,rev:e.rev});
    if(!e.assignee&&!e.done)row.append(button(t('claim'),()=>run('claim'),'take'));
    if(lead()||e.assignee===myId()){
      if(e.done)row.append(button(t('undo'),()=>run('undo')));
      else{
        if(e.assignee)row.append(button(t('release'),()=>run('release'),'textlink'));
        row.append(button(t(pin?'done':'loaded'),()=>run('finish'),'pack','check'));
      }
    }
    if(lead()||e.author===myId()){
      row.append(named(t('edit')+' · '+e.name,()=>editor(list,e),'pencil'),
        named(t('remove')+' · '+e.name,()=>ask(t('remove'),e.name,()=>run('remove'),true),'trash','danger'));
    }
    return row;
  }
  function assignedTo(e){
    return (e.done?'✓ '+t(e.kind?'done':'loaded')+(e.assignee?' · ':''):'')+
      (e.assignee?person(e.assignee)?.name||'':e.done?'':t('free'));
  }
  function renderItems(){
    const items=plan.items,loaded=items.filter(i=>i.done).length;
    $('loadCount').textContent=ratio(loaded,items.length);
    $('loadBar').max=Math.max(1,items.length);$('loadBar').value=loaded;
    $('capacity').textContent=ratio(items.length,40);
    for(const f of $('loadFilters').children)press(f,f.dataset.filter===filter);
    const rows=items.filter(i=>filter==='all'||(filter==='mine'?i.assignee===myId():!i.done));
    $('packing').replaceChildren(...rows.map(i=>{
      const row=el('article','supplyRow'+(i.done?' complete':''));
      const item=el('div','supplyName'),badge=el('div','avatar'),title=el('div','stacked');
      const match=exact(i.name);
      badge.append(icon(i.done?'check':({weapons:'gunner',tools:'engineer',ships:'pilot'})[match?.[0]]||'box'));
      title.append(el('h3','',i.name),uex(i.name));
      item.append(badge,title);
      row.append(item,el('strong','quantity',i.qty+' '+(i.unit==='pcs'?t('pcs'):'SCU')),
        el('span',i.done?'mono':'muted',assignedTo(i)),actions('items',i));return row;
    }));
    if(!rows.length)$('packing').append(el('p','empty',t(items.length?'empty':'emptyList')));
  }
  function drawGrid(){
    if(drawn===chart)return;
    drawn=chart;
    const g=$('grid').getContext('2d');
    const bg=g.createRadialGradient(800,480,0,800,480,950);
    bg.addColorStop(0,'#133343');bg.addColorStop(1,'#06101c');
    g.fillStyle=bg;g.fillRect(0,0,1600,960);
    if(chart){
      g.drawImage(chart,0,0,1600,960);g.fillStyle='#06132225';g.fillRect(0,0,1600,960);
    }else{
      for(let i=1;i<=820;i++){
        g.fillStyle='rgba(173,221,243,'+(.12+(i%7)*.055)+')';
        g.fillRect(800+797*Math.sin(74*i*i),480+479*Math.sin(i*12.01),1+i%3,1+i%3);
      }
      g.strokeStyle='#5eabbd4a';g.lineWidth=2;
      for(let d=80;d<700;d+=160){
        g.beginPath();g.arc(800,480,d,0,Math.PI*2);g.stroke();
      }
      for(let i=0;i<120;i++){
        const a=i*Math.PI/60,d=i%5?388:374;
        g.beginPath();g.moveTo(800+Math.cos(a)*d,480+Math.sin(a)*d);g.lineTo(800+Math.cos(a)*400,480+Math.sin(a)*400);g.stroke();
      }
    }
    g.lineWidth=2;g.strokeStyle=chart?'#d6ecf88a':'#93ced740';g.beginPath();
    for(let i=1;i<10;i++){g.moveTo(i*160,0);g.lineTo(i*160,960);}
    for(let i=1;i<6;i++){g.moveTo(0,i*160);g.lineTo(1600,i*160);}
    g.stroke();
    g.fillStyle=chart?'#ffffff':'#abd3e0';g.font='600 29px monospace';g.textAlign='center';g.textBaseline='middle';
    g.shadowColor='#030916';g.shadowBlur=6;
    for(let i=0;i<10;i++)g.fillText(letters[i],i*160+80,26);
    for(let i=0;i<6;i++)g.fillText(String(i+1),24,i*160+80);
    g.shadowBlur=0;
  }
  function focus(p){
    selected=p.id;
    renderPins();
    const box=$('scrollMap'),area=$('chartArea');
    box.scrollTo(area.clientWidth*p.x/1000-box.clientWidth/2,area.clientHeight*p.y/600-box.clientHeight/2);
    if(box.getBoundingClientRect().bottom<60)box.scrollIntoView({block:'center'});
  }
  function renderPins(){
    if(!plan.pins.some(p=>p.id===selected))selected=0;
    $('markers').replaceChildren();$('pointList').replaceChildren();
    $('pinCount').textContent=ratio(plan.pins.length,32);
    $('gridStatus').textContent=t('grid')+'  /  '+(selected?coords(plan.pins.find(p=>p.id===selected)):'A1 – J6');
    for(const p of plan.pins){
      const on=selected===p.id;
      const marker=named(sector(p)+' · '+p.name,()=>{
        selected=p.id;renderPins();
        $('pointList').querySelector('.selected')?.scrollIntoView({block:'nearest'});
      },p.done?'check':p.kind,'pin '+p.kind+(on?' selected':'')+(p.done?' complete':''));
      marker.style.left=p.x/10+'%';marker.style.top=p.y/6+'%';
      const text=el('span','pinText',p.name);
      if(p.x>540)text.classList.add('reverse');
      if(p.y<50)text.classList.add('low');
      if(p.y>550)text.classList.add('high');
      marker.append(text);$('markers').append(marker);
      const entry=el('article','point '+p.kind+(on?' selected':'')+(p.done?' complete':''));
      const btn=button('',()=>focus(p),'pointBtn',p.kind);
      const tag=el('span','stacked');
      tag.append(el('small','',coords(p)),el('strong','',p.name));btn.append(tag);
      const author=person(p.author)?.name;
      entry.append(btn,el('p','muted',[author,new Date(p.created).toISOString().slice(11,16)+' UTC',assignedTo(p)].filter(Boolean).join(' · ')));
      entry.append(actions('pins',p));$('pointList').append(entry);
    }
    if(!plan.pins.length)$('pointList').append(el('p','empty',t('emptyPins')));
  }

  function loadChart(){
    if(!plan.chart||requested||chart||!session()?.online)return;
    const ws=session().ws||session().socket;
    if(ws?.readyState!==1)return;
    requested=plan.chart;$('retryImage').hidden=true;
    ws.send(JSON.stringify({op:'chart',chart:requested}));
    clearTimeout(timer);
    timer=setTimeout(()=>{$('retryImage').hidden=false;requested='';},8000);
  }
  async function image(blob){
    const current=requested;
    if(!current)return;
    try{
      if(await blob.slice(0,24).text()!==current)return;
      const bitmap=await createImageBitmap(blob.slice(24,blob.size,'image/webp'));
      if(current!==requested||plan?.chart!==current){bitmap.close();return;}
      chart=bitmap;clearTimeout(timer);drawGrid();$('retryImage').hidden=true;
    }catch{if(current===requested){requested='';$('retryImage').hidden=false;}}
  }
  // Chromium may wrap the VP8 frame in VP8X with an ICC profile. Send pixels only.
  async function chartFrame(blob){
    if(blob?.type!=='image/webp')throw Error('format');
    const buf=await blob.arrayBuffer(),bytes=new DataView(buf);
    for(let i=12;i+8<=buf.byteLength;){
      const size=bytes.getUint32(i+4,true);
      const next=i+8+size+(size&1);
      if(next>buf.byteLength)break;
      if(bytes.getUint32(i)===0x56503820){
        bytes.setUint32(4,next-i+4,true);
        return new Blob([buf.slice(0,12),buf.slice(i,next)],{type:'image/webp'});
      }
      i=next;
    }
    throw Error('frame');
  }
  function chartPicker(){
    const token=plan.chart;
    const field=el('input');field.type='file';field.accept='image/png,image/jpeg,image/webp';
    const preview=el('canvas','preview');preview.width=1280;preview.height=768;preview.hidden=true;
    const save=button(t('confirmEdit'),()=>commit(new Blob([token.padEnd(24),encoded])),'primary');
    let encoded;
    save.disabled=true;
    field.onchange=async()=>{
      const f=field.files[0];save.disabled=true;preview.hidden=true;
      if(!f)return;
      try{
        if(f.size>12*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error();
        const img=await createImageBitmap(f);
        const ratio=Math.min(1280/img.width,768/img.height),w=img.width*ratio,h=img.height*ratio;
        const g=preview.getContext('2d',{alpha:false});
        g.fillStyle='#061322';g.fillRect(0,0,1280,768);g.drawImage(img,(1280-w)/2,(768-h)/2,w,h);img.close();
        for(const quality of [.84,.65,.42,.25]){
          const data=await chartFrame(await new Promise(r=>preview.toBlob(r,'image/webp',quality)));
          if(data.size<=180*1024){
            if(f!==field.files[0])return;
            encoded=data;preview.hidden=false;save.disabled=false;return;
          }
        }
        throw Error();
      }catch{flash(t('badImage'));}
    };
    const bar=el('div','row');
    if(token)bar.append(button(t('clearChart'),()=>ask(t('clearChart'),t('chartInfo'),()=>send({op:'clearChart',chart:token}),true),'danger'));
    bar.append(save);modal(t('background'),el('p','',t('chartInfo')),field,preview,bar);
  }
  function scale(next){
    const box=$('scrollMap');
    const x=(box.scrollLeft+box.clientWidth/2)/box.scrollWidth||.5,y=(box.scrollTop+box.clientHeight/2)/box.scrollHeight||.5;
    zoom=next;$('chartArea').style.width=100*zoom+'%';$('zoomReset').textContent=100*zoom+'%';
    $('minus').disabled=zoom<=1;$('plus').disabled=zoom>=4;
    box.scrollTo(box.scrollWidth*x-box.clientWidth/2,box.scrollHeight*y-box.clientHeight/2);
  }
  function draw(){
    if(!plan||!board())return;
    const active=session().online;
    for(const node of root.querySelectorAll('.opStatus'))node.textContent=t(active?'online':'reconnecting')+'  /  '+person(myId()).name;
    $('shortPack').textContent=ratio(plan.items.filter(i=>i.done).length,plan.items.length);
    $('shortMap').textContent=String(plan.pins.length);
    if(tab()==='supplies')renderItems();
    if(tab()==='map'){
      $('legend').replaceChildren(...kinds.map(k=>{const n=el('span',k,t(k));n.prepend(icon(k));return n;}));
      $('changeChart').hidden=!lead();
      drawGrid();loadChart();renderPins();
    }
  }
  function resetChart(){
    clearTimeout(timer);requested='';chart?.close();chart=null;drawn=undefined;$('retryImage').hidden=true;
  }
  function update(data,first){
    if(plan?.chart!==data.chart)resetChart();
    if(!first&&plan&&board()){
      const added=data.pins[0];
      if(added&&added.id>plan.serial&&added.author!==myId()){
        selected=added.id;flash(t(added.kind)+' · '+sector(added)+' · '+added.name);
      }
    }
    plan=data;
  }
  function disconnected(){
    pending=false;
    if(!chart)resetChart();
    if($('dialog').open)close();
  }
  function clear(){
    plan=null;selected=0;filter='all';pending=false;resetChart();scale(1);
    for(const id of ['markers','pointList','packing'])$(id).replaceChildren();
    $('grid').getContext('2d').clearRect(0,0,1600,960);
  }
  $('supplyShortcut').onclick=()=>selectTab('supplies');
  $('mapShortcut').onclick=()=>selectTab('map');
  $('picker').onclick=()=>selectTab('market');
  $('catalogNames').replaceChildren(...catalog.map(a=>new Option(a[1],a[1])));
  $('addItem').onclick=()=>editor('items');
  $('addPin').onclick=()=>editor('pins');
  $('changeChart').onclick=chartPicker;
  $('retryImage').onclick=loadChart;
  $('minus').onclick=()=>scale(zoom/2);$('plus').onclick=()=>scale(zoom*2);
  $('zoomReset').onclick=()=>scale(1);$('minus').disabled=true;
  $('grid').onclick=e=>{
    const rect=$('grid').getBoundingClientRect();
    const x=Math.min(999,Math.max(0,Math.floor(1000*(e.clientX-rect.left)/rect.width)));
    const y=Math.min(599,Math.max(0,Math.floor(600*(e.clientY-rect.top)/rect.height)));
    editor('pins',null,{x,y});
  };
  for(const f of $('loadFilters').children)f.onclick=()=>{filter=f.dataset.filter;renderItems();};
  return {draw,update,response,clear,disconnected,image,add:name=>editor('items',null,{name})};
}
