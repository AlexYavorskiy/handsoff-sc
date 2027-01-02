'use strict';
(()=>{
const $=id=>document.getElementById(id);
const read=(key,d)=>{try{return JSON.parse(localStorage.getItem('crew.web.'+key)??'null')??d;}catch{return d;}};
const save=(key,value)=>{try{localStorage.setItem('crew.web.'+key,JSON.stringify(value));return true;}catch{return false;}};
const locales=['ru','en','de','zh'];
let lang=read('lang',navigator.language.slice(0,2));
if(!locales.includes(lang))lang='en';
const normalized=s=>s.trim().replace(/[\s-]/g,'').toUpperCase();
const validCode=s=>/^[A-HJ-NP-Z2-9]{8}$/.test(s);
const formatted=s=>s.slice(0,4)+'-'+s.slice(4);
const inviteURL=code=>location.origin+'/#join='+formatted(code);
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
let mode='join',role='crew',invitation='',session=null,board=null,tab='room';
let saved=read('keys',[]);
if(!Array.isArray(saved))saved=[];
saved=saved.filter(e=>e&&personalKey(e.key)&&crewName(e.name)&&crewRoles.includes(e.role));
const {el,t,button,press,icon,options,modal,close,ask,flash,ops,navigation,renderMarket,localize}=plannerUI({
  root:document,lang:()=>lang,session:()=>session,board:()=>board,tab:()=>tab,selectTab,
  person:id=>board.people.find(p=>p.id===id),send,read,save
});
async function copy(value){
  try{await navigator.clipboard.writeText(value);flash(t('copied'));}
  catch{
    const field=el('input');field.value=value;field.readOnly=true;
    modal(t('manual'),field);field.select();
  }
}
function invite(){
  if(!session?.code||!validCode(session.code))return;
  const code=session.code, url=inviteURL(code);
  const local=el('div','row between inset');
  local.append(el('strong','mono',formatted(code)),button(t('copy'),()=>copy(formatted(code))));
  const field=el('input');field.readOnly=true;field.value=url;field.onclick=()=>field.select();
  const management=el('div','row');
  management.append(button(t(board.locked?'unlock':'lock'),()=>{close();send({op:'lock',locked:!board.locked});}),
    button(t('rotate'),()=>ask(t('rotate'),t('rotateInfo'),()=>send({op:'rotate'}))));
  modal(t('invite'),el('p','',board.locked?t('locked'):t('inviteInfo')),field,
    button(t('copyInvite'),()=>copy(url),'primary wide','link'),local,management);
}
$('invite').onclick=invite;
$('personal').onclick=()=>{
  const field=el('input');field.readOnly=true;field.value=session.key;field.onclick=()=>field.select();
  modal(t('key'),el('p','',t('keyInfo')),field,button(t('copy'),()=>copy(session.key),'primary wide'));
};
$('help').onclick=$('notice').onclick=()=>modal(t('help'),el('p','',t('how')),el('p','',t('cockpit')),el('p','',t('planInfo')),el('p','',t('privacy')),el('p','muted','Handsoff Crew · Independent project. Not endorsed or supported by RSI or Cloud Imperium Games.'));
function selectTab(next){
  if(['supplies','navigation','map'].includes(next)&&!board)return;
  tab=next;
  for(const name of ['supplies','navigation','map']){
    $(name).hidden=name!==next;
    $(name+'Tab').hidden=!board;
    press($(name+'Tab'),name===next);
  }
  if(board){ops.draw();navigation.draw();}
  $('market').hidden=next!=='market';
  $('board').hidden=next!=='room'||!board;$('lobby').hidden=next!=='room'||!!board;
  press($('roomTab'),next==='room');press($('marketTab'),next==='market');
  if(next==='market')renderMarket();
  window.scrollTo(0,0);
}
for(const name of ['supplies','navigation','map'])$(name+'Tab').onclick=()=>selectTab(name);
$('roomTab').onclick=()=>selectTab('room');
$('marketTab').onclick=()=>selectTab('market');
function drawRoles(){
  $('roles').replaceChildren(...crewRoles.map(id=>{
    const b=button(t(id),()=>{role=id;for(const x of $('roles').children)press(x,x===b);},'',id);
    press(b,id===role);return b;
  }));
}
function forget(key){
  saved=saved.filter(x=>x.key!==key);save('keys',saved);
}
function drawSaved(){
  $('saved').replaceChildren();
  const current=normalized($('code').value);
  for(const s of saved){
    if(mode!=='resume'&&!(mode==='join'&&s.invite===current&&validCode(current)))continue;
    const row=el('div','row saved');
    const go=button(s.name+' · '+t(s.role),()=>start({op:'resume',key:s.key}),'','arrow');
    go.setAttribute('aria-label',t('resume')+' · '+s.name);
    row.append(go);
    if(mode==='resume')row.append(button(t('forget'),()=>ask(t('forget'),t('forgetInfo'),()=>{forget(s.key);drawSaved();},true),'textlink'));
    $('saved').append(row);
  }
}
function updateCode(){
  $('codeLink').hidden=mode!=='join'||!validCode(normalized($('code').value));
  drawSaved();
}
$('code').oninput=updateCode;
$('codeLink').onclick=()=>{const v=normalized($('code').value);if(validCode(v))copy(inviteURL(v));};
function setup(next,keep=false){
  mode=next;
  for(const b of $('tabs').children)press(b,b.dataset.mode===mode);
  $('identity').hidden=mode==='resume';$('name').required=mode!=='resume';
  $('code').type=mode==='join'?'text':'password';
  $('code').placeholder=mode==='join'?'K7PM-4DXR':'•••• •••• •••• ••••';
  if(!keep){
    $('code').value=mode==='join'&&invitation?formatted(invitation):'';
    $('entryError').textContent='';role=mode==='create'?'pilot':'crew';
  }
  $('welcome').textContent=t(mode==='create'?'host':mode==='resume'?'back':invitation?'invited':'opening');
  $('accessLabel').textContent=t(mode==='join'?'code':mode==='create'?'createKey':'key');
  $('submit').replaceChildren(t(mode==='create'?'createRoom':mode==='join'?'enter':'resume'),icon('arrow'));
  updateCode();drawRoles();
}
for(const b of $('tabs').children)b.onclick=()=>{if(!session)setup(b.dataset.mode);};
function parseInvite(){
  if(!location.hash||session)return;
  const match=location.hash.match(/^#join=([A-Za-z0-9-]{8,9})$/);
  const code=match?normalized(match[1]):'';
  history.replaceState(null,'','/');
  invitation=validCode(code)?code:'';
  selectTab('room');setup('join');
  if(!invitation)$('entryError').textContent=t('invalid');
}
addEventListener('hashchange',parseInvite);
function busy(val){
  for(const n of document.querySelectorAll('#lobby button:not(#cancel),#lobby input'))n.disabled=val;
  $('cancel').hidden=!val;
  if(val)$('submit').textContent=t('connecting');
}
$('enter').onsubmit=e=>{
  e.preventDefault();if(session)return;
  const v=normalized($('code').value),name=$('name').value.trim();
  const fail=k=>$('entryError').textContent=t(k);
  if(mode==='join'&&!validCode(v))return fail('invalid');
  if(mode!=='join'&&!personalKey(v))return fail(mode==='create'?'access':'gone');
  if(mode!=='resume'&&!crewName(name))return fail('identity');
  if(mode==='resume')return start({op:'resume',key:v});
  start({op:mode,name,role,key:randomKey(),...(mode==='create'?{access:v}:{code:v})});
};
function start(hello){
  if(session)return;
  busy(true);$('entryError').textContent='';
  if(hello.op!=='join')$('code').value='';
  const c=session={key:hello.key,invite:hello.code,created:hello.op==='create',online:false,tries:0};
  connect(c,hello);
}
function end(reason=''){
  const c=session;if(!c)return;
  close();clearTimeout(c.timer);clearTimeout(c.ack);clearTimeout(c.deadline);
  if(['gone','closed'].includes(reason)){
    if(reason==='closed'&&c.code)saved=saved.filter(e=>e.invite!==c.code);
    forget(c.key);
  }
  const hadSeat=!!board;
  session=board=null;c.ws?.close();busy(false);ops.clear();navigation.clear();
  $('orders').replaceChildren();$('members').replaceChildren();$('target').replaceChildren();
  if(hadSeat)invitation='';
  setup(hadSeat?(saved.length?'resume':'join'):mode,!hadSeat);
  selectTab('room');
  if(reason)$('entryError').textContent=t(reason);
}
$('cancel').onclick=$('disconnect').onclick=()=>end();
window.addEventListener('storage',e=>{
  if(e.key==='crew.web.keys'){
    const list=read('keys',[]);
    if(Array.isArray(list))saved=list.filter(s=>s&&personalKey(s.key)&&crewName(s.name)&&crewRoles.includes(s.role));
    if(!session)drawSaved();
  }
});
window.addEventListener('pagehide',()=>{if(session)end();});
function connect(c,hello){
  if(c!==session)return;
  const url=(location.protocol==='https:'?'wss://':'ws://')+location.host+'/v1/rooms';
  let ws;
  try{ws=c.ws=new WebSocket(url);}catch{return end('network');}
  const current=()=>session===c&&ws===c.ws;
  c.deadline=setTimeout(()=>ws.close(),12000);
  ws.onopen=()=>{if(current()){ws.send(JSON.stringify({...hello,ops:1,nav:1}));hello=null;}};
  ws.onmessage=e=>{
    if(!current())return;
    try{
      if(typeof e.data!=='string')return ops.image(e.data);
      const data=JSON.parse(e.data);
      if(!data.board){
        if(board&&data.error==='inUse'&&c.tries<5){ws.close();return;}
        return end(data.error||'invalid');
      }
      const next=crewSnapshot(data.board),first=!board;
      if((!first&&board.me!==next.me)||(next.me===1&&!validCode(data.code||'')))return end('invalid');
      clearTimeout(c.deadline);
      if(data.ack){clearTimeout(c.ack);c.ack=null;}
      const rotated=c.code&&c.code!==data.code;
      const prev=board;
      board=next;c.code=data.code;c.online=true;c.tries=0;
      const self=board.people.find(x=>x.id===board.me);
      if(first||rotated||saved.find(x=>x.key===c.key)?.role!==self.role){
        const old=saved.find(x=>x.key===c.key);
        const item={key:c.key,invite:c.code||c.invite||old?.invite,name:self.name,role:self.role};
        saved=[item,...saved.filter(x=>x.key!==c.key)];
        if(!save('keys',saved))flash(t('storage'));
      }
      if(data.reports)navigation.receive(data);
      if(data.plan)ops.update(data.plan,first);
      if(data.ack)ops.response(data.error);
      if(first)selectTab('room');
      renderBoard();
      if((c.created&&first)||rotated)invite();
      if(data.error)flash(t(data.error));
      else if(prev&&prev.round!==next.round)flash(t('readycheck')+' #'+board.round);
      else if(prev&&board.orders[0]?.author!==board.me&&board.orders[0]?.id>0&&board.orders[0].id!==(prev.orders[0]?.id||0))flash(t(board.orders[0].action));
    }catch{end('invalid');}
  };
  ws.onclose=()=>{
    if(!current())return;
    if(!board)return end('network');
    clearTimeout(c.ack);clearTimeout(c.deadline);c.ack=null;
    close();ops.disconnected();c.online=false;renderBoard();
    c.timer=setTimeout(()=>connect(c,{op:'resume',key:c.key}),Math.min(30000,1200*2**c.tries++));
  };
}
function send(q){
  const c=session;
  if(!c?.online||c.ws.readyState!==1)return flash(t('network'));
  if(c.ack)return flash(t('busy'));
  c.ws.send(q instanceof Blob?q:JSON.stringify(q));c.ack=setTimeout(()=>c.ws.close(),10000);return true;
}
const person=id=>board.people.find(p=>p.id===id);
function renderBoard(){
  ops.draw();navigation.draw();
  const lead=board.me===1,round=board.round;
  const online=board.people.filter(p=>p.online),ready=online.filter(p=>p.ready==='ready').length;
  $('status').textContent=t(!session.online?'reconnecting':'online')+'  /  '+person(board.me).name;
  $('count').textContent=online.length+' / '+board.people.length+' · '+t('online');
  $('invite').hidden=!lead;$('leave').textContent=t(lead?'delete':'leave');
  $('members').replaceChildren(...board.people.map(p=>{
    const row=el('div','member'+(p.online?'':' off'));
    const avatar=el('div','avatar');avatar.append(icon(p.role));
    const who=el('div','who');
    who.append(el('strong','',(p.id===1?'★ ':'')+p.name+(p.id===board.me?' · '+t('me'):'')),
      el('small',p.online?p.ready:'',t(!p.online?'offline':round?p.ready:'online')));
    row.append(avatar,who);
    if(lead||p.id===board.me){
      const select=el('select');select.setAttribute('aria-label',p.name+' · '+t('role'));
      options(select,crewRoles.map(r=>[r,t(r)]),p.role);
      select.onchange=()=>{send({op:'role',to:p.id,role:select.value});select.value=p.role;};
      row.append(select);
    }else row.append(el('span','muted',t(p.role)));
    if(lead&&p.id!==1){
      const kick=button('',()=>ask(t('kick'),p.name,()=>send({op:'remove',to:p.id}),true),'icon danger','close');
      kick.setAttribute('aria-label',t('kick')+' · '+p.name);row.append(kick);
    }
    return row;
  }));
  $('readyCount').textContent=(round?'#'+round+' · ':'')+ready+' / '+board.people.length;
  $('progress').firstElementChild.style.width=(100*ready/board.people.length)+'%';
  $('check').hidden=!lead;$('check').textContent=t(round?'repeat':'start');
  $('responses').replaceChildren();
  if(round){
    for(const state of crewReadiness.slice(1)){
      const b=button(t(state),()=>send({op:'ready',round,state,role:person(board.me).role}));
      press(b,person(board.me).ready===state);$('responses').append(b);
    }
  }else if(!lead)$('responses').append(el('p','muted',t('standby')));
  const targets=board.people.filter(p=>p.id!==board.me);
  options($('target'),[[0,t('everyone')],...targets.map(p=>[p.id,p.name+(p.online?'':' · '+t('offline'))])],$('target').value);
  options($('action'),crewOrders.map(o=>[o,t(o)]),$('action').value);
  $('orders').replaceChildren(...board.orders.map(o=>{
    const own=o.author===board.me;
    const card=el('article','task');
    const recipient=o.to?person(o.to).name:t('everyone');
    card.append(el('small','',own?'→ '+recipient:'← '+person(o.author).name),el('h3','',t(o.action)));
    const replies=el('p','muted',o.replies.map(r=>(own?person(r.id).name+' · ':'')+t(r.state)).join(' / '));
    card.append(replies);
    const buttons=el('div','row');
    const answer=(label,state)=>button(t(label),()=>send({op:'reply',order:o.id,state}),state==='accepted'?'primary':'');
    const status=o.replies.find(r=>r.id===board.me)?.state;
    if(own)buttons.append(button(t('remove'),()=>send({op:'cancel',order:o.id}),'textlink'));
    else if(status==='sent')buttons.append(answer('take','accepted'),answer('decline','declined'));
    else if(status==='accepted')buttons.append(answer('done','done'));
    card.append(buttons);return card;
  }));
  if(!board.orders.length)$('orders').append(el('p','muted',t('noRequests')));
  for(const node of document.querySelectorAll('#board button,#board select'))node.disabled=!session.online;
  $('send').disabled=!session.online||!targets.length;
  $('disconnect').disabled=$('personal').disabled=false;
}
$('leave').onclick=()=>{
  const op=board.me===1?'delete':'leave';
  ask(t(op),t(op+'Info'),()=>send({op}),true);
};
$('check').onclick=()=>{
  const round=board.round,check=()=>send({op:'check',round});
  if(round)ask(t('repeat'),'#'+(round+1),check);else check();
};
$('request').onsubmit=e=>{
  e.preventDefault();
  const to=Number($('target').value),action=$('action').value;
  ask(t(action),to?person(to).name:t('everyone'),()=>send({op:'order',action,to}));
};
function translate(){
  document.documentElement.lang=lang==='zh'?'zh-Hans':lang;$('lang').value=lang;
  localize();
  if(!session)setup(mode,true);else if(board)renderBoard();
  if(tab==='market')renderMarket();
}
$('lang').onchange=()=>{lang=$('lang').value;save('lang',lang);translate();};
translate();parseInvite();
})();
