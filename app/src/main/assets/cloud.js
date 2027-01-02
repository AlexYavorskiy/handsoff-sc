'use strict';
// A separate, opt-in Crew transport. Never accept addresses from invitations.
const crewCloudAddress='wss://rooms-production-b6be8285.up.railway.app/v1/rooms';
let preferCloud=false,cloudSaved='';
const cloudStorageKey='handsoff.crew.personal.v1';
const cloudSupported=()=>!!(native?.crew||crewBrowser)&&typeof WebSocket!=='undefined';
const cloudChoice=()=>preferCloud&&crewMode!=='demo';
const crewLead=()=>!!crew?.host||!!(crew?.cloud&&crewBoard?.me===1);
const cleanPersonal=s=>String(s||'').trim().replace(/[\s-]/g,'').toUpperCase();
function cloudSavedChanged(value){
  cloudSaved=personalKey(value)?value:'';
  $('crewSaved').hidden=!cloudSaved||!cloudChoice();
}
function cloudStore(value){
  cloudSavedChanged(value);
  try{
    if(native?.cloudKey)native.cloudKey(value);
    else if(crewBrowser){
      if(value)localStorage.setItem(cloudStorageKey,value);
      else localStorage.removeItem(cloudStorageKey);
    }
  }catch{crewError('storage');}
}
function cloudConfirm(label,accept){
  if(crewPending||crew)return;
  crewPending={accept,timer:setTimeout(crewDismiss,15000)};
  $('crewQuestion').textContent=tr(label);
  $('crewConfirmHint').textContent=tr('Подтвердите в течение 15 секунд.');
  $('crewPrompt').showModal();
}
function cloudInit(){
  if(window.crewPlan){
    $('crewSupplies').onclick=()=>window.crewPlan.open('supplies');
    $('skyOpen').hidden=false;
    $('skyOpen').onclick=$('crewSystems').onclick=()=>window.crewPlan.open('navigation');
    $('crewMap').onclick=()=>window.crewPlan.open('map');
  }
  try{
    if(native?.cloudKey)native.cloudKey(null);
    else if(crewBrowser)cloudSavedChanged(localStorage.getItem(cloudStorageKey));
  }catch{}
  $('crewCloud').onclick=()=>{preferCloud=true;preferInternet=false;crewChoose(crewMode);};
  $('crewReturn').onclick=()=>{if(!crew&&cloudSaved)cloudStart('resume',cloudSaved);};
  $('crewForget').onclick=()=>{if(!crew&&cloudSaved)cloudConfirm('Забыть личный ключ на этом устройстве?',()=>cloudStore(''));};
  $('crewPersonal').onclick=()=>{
    if(!crew?.cloud||!crewBoard)return;
    if(!$('crewShare').hidden&&$('crewSecret').value===crew.token){concealCrew();return;}
    $('crewShare').classList.remove('shortCode');
    $('crewRotate').hidden=$('crewLinkCopy').hidden=$('crewLinkText').hidden=true;
    $('crewLinkText').value='';
    $('crewShareNote').textContent=tr('Личный ключ для возврата. Сохраните его приватно. Никому не передавайте.');
    $('crewSecret').value=crew.token;
    $('crewShare').hidden=false;
  };
  $('crewDelete').onclick=()=>{
    if(!crew?.cloud||!crewBoard)return;
    crewAsk({op:crewLead()?'delete':'leave'},tr(crewLead()?'Удалить комнату и все запросы для всех участников?':'Покинуть состав и удалить свои запросы?'));
  };
}
function cloudSetup(){
  const enabled=cloudChoice(),host=crewMode==='create';
  $('crewCloud').disabled=!cloudSupported();
  $('crewCloud').setAttribute('aria-pressed',String(enabled));
  $('crewSaved').hidden=!enabled||!cloudSaved;
  $('crewTerms').hidden=!enabled;
  $('crewPersonal').hidden=$('crewDelete').hidden=true;
  $('crewName').required=!(enabled&&!host);
  if(!enabled)return;
  $('crewCodeLabel').textContent=tr(host?'Ключ создания комнат':'Код комнаты или личный ключ');
  $('crewInvitation').hidden=false;
  $('crewCode').type='password';
  $('crewCode').maxLength=48;
  $('crewCode').required=true;
  $('crewCode').placeholder=host?'••••••••':'K7PM-4DXR / …';
  $('crewHint').textContent=tr(host?'Ведущий использует отдельный ключ создания. Друзьям передайте только короткий код.':'Для первого входа укажите позывной и короткий код. Для возврата достаточно личного ключа.');
}
function cloudStart(mode,input,replace=false){
  if(crew||!cloudSupported())return;
  const value=cleanPersonal(input),name=$('crewName').value.trim(),role=$('crewRole').value;
  if(mode==='join'&&personalKey(value))mode='resume';
  if(mode==='create'&&!personalKey(value))return crewError('access');
  if(mode==='join'&&!readRoomCode(value))return crewError('badCode');
  if(mode!=='resume'&&(!crewName(name)||!crewRoles.includes(role)))return crewError('identity');
  if(mode==='resume'&&!personalKey(value))return crewError('gone');
  const token=mode==='resume'?value:randomSyncId();
  if(!replace&&cloudSaved&&token!==cloudSaved)return cloudConfirm('Заменить сохранённый вход? Для возврата в прежнюю комнату понадобится личный ключ.',()=>cloudStart(mode,input,true));
  const c=crew={cloud:true,id:++crewJob,kind:mode,created:mode==='create',token,online:false,retry:0};
  concealCrew();crewError('');
  for(const id of ['crewInternet','crewLan','crewCloud','crewCreate','crewJoin','crewDemo','crewName','crewRole','crewCode','crewConnect'])$(id).disabled=true;
  $('crewSaved').hidden=true;
  $('crewSignal').textContent=tr('Подключение…');
  $('crewCancelConnect').hidden=false;
  const auth=mode==='resume'?{op:mode,key:token}:{op:mode,key:token,name,role,...(mode==='create'?{access:value}:{code:value})};
  cloudConnect(c,auth);
}
function cloudStop(c){
  window.crewPlan?.close();
  clearTimeout(c.timer);clearTimeout(c.awaiting);clearTimeout(c.deadline);
  c.socket?.close();
}
function cloudSend(message){
  const c=crew;
  if(!c?.online||c.socket?.readyState!==1)return crewError('cloudNetwork');
  if(c.awaiting)return crewError('busy');
  crewError('');
  c.reporting=message.op==='report';
  c.rescue=message.op==='rescue'?message.act:null;
  c.socket.send(typeof Blob!=='undefined'&&message instanceof Blob?message:JSON.stringify(message));
  c.awaiting=setTimeout(()=>c.socket.close(),10000);
  return true;
}
function cloudConnect(c,auth){
  if(c!==crew)return;
  let socket;
  try{socket=c.socket=new WebSocket(crewCloudAddress);}catch{return crewFinish('cloudNetwork');}
  const current=()=>crew===c&&socket===c.socket;
  c.deadline=setTimeout(()=>socket.close(),14000);
  socket.onopen=()=>{if(current()){socket.send(JSON.stringify(window.crewPlan?{...auth,ops:2,nav:1}:auth));auth=null;}};
  socket.onmessage=event=>{
    if(!current())return;
    try{
      if(typeof event.data!=='string')return window.crewPlan?.image(event.data);
      const data=JSON.parse(event.data);
      if(!data.board){
        if(['closed','gone'].includes(data.error)&&c.token===cloudSaved)cloudStore('');
        crewFinish(data.error||'invalid');
        return;
      }
      const b=crewSnapshot(data.board);
      if((crewBoard&&crewBoard.me!==b.me)||(b.me===1&&!readRoomCode(data.code)))throw Error('invalid');
      clearTimeout(c.deadline);
      if(data.ack){clearTimeout(c.awaiting);c.awaiting=null;}
      c.kind=b.me===1?'create':'join';
      const changed=c.code&&c.code!==data.code;
      c.code=data.code;
      c.retry=0;
      if(!c.online||data.ack)crewError(data.error||'');
      const first=!crewBoard;
      crewUpdate(b);
      window.crewPlan?.receive(data,first);
      if(first)cloudStore(c.token);
      if((first&&b.me===1&&c.created)||changed)revealRoomCode();
    }catch{crewFinish('invalid');}
  };
  socket.onclose=()=>{
    if(!current())return;
    if(!crewBoard){crewFinish('cloudNetwork');return;}
    clearTimeout(c.deadline);clearTimeout(c.awaiting);c.awaiting=null;
    c.online=false;c.reporting=false;c.rescue=null;
    if(crewVoiceOnly)endVoice(true);
    crewDismiss();crewDraw();window.crewPlan?.reconnect();crewError('reconnecting');
    c.timer=setTimeout(()=>cloudConnect(c,{op:'resume',key:c.token}),Math.min(30000,1500*2**c.retry++));
  };
}
