'use strict';
const baseKey='handsoff.sync.base.v1';
let pairing=null, syncBase={}, syncRev='', hostRev='', inFlight=null, syncRace=null;
let syncSeq=0, syncTimer, heartbeat, hosting=false;
function randomSyncId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function syncIP(ip){
  const v=ip.split('.');
  if(v.length!==4 || !v.every(n=>/^(0|[1-9]\d{0,2})$/.test(n)&&Number(n)<=255))return false;
  return v[0]==='10'||(v[0]==='192'&&v[1]==='168')||(v[0]==='172'&&Number(v[1])>=16&&Number(v[1])<=31);
}
function profileCode(config){
  return config.ip+'/'+config.key.match(/.{4}/g).join('-');
}
function parseCode(input){
  const value=input.replace(/[\s-]/g,'').toUpperCase().split('/');
  if(value.length!==2||!syncIP(value[0])||!/^[A-F0-9]{32}$/.test(value[1]))return null;
  return {ip:value[0],key:value[1]};
}
function syncSend(job){native.sync(JSON.stringify(job));}
function statusSync(message,level=''){
  $('syncState').textContent=message+(pairing?' · '+pairing.ip:'');
  if(document.body)document.body.dataset.sync=level;
  $('link').classList.toggle('attention',!!syncRace);
  $('syncRefresh').disabled=!!inFlight;
}
function saveBase(book){
  const raw=book?JSON.stringify({id:pairing.id,book}):'';
  try{
    if(native?.saveSyncBase){if(!native.saveSyncBase(raw))throw Error('save');}
    else if(book)localStorage.setItem(baseKey,raw);
    else localStorage.removeItem(baseKey);
    syncBase=book||{};
    return true;
  }catch{return false;}
}
function readBase(){
  try{
    const record=JSON.parse(native?.readSyncBase?native.readSyncBase():localStorage.getItem(baseKey));
    if(record?.id===pairing?.id)return canonicalProfiles(record.book);
  }catch{}
  return {};
}
function resetSync(){
  clearTimeout(syncTimer);clearInterval(heartbeat);
  if(pairing?.role==='host')syncSend({op:'close'});
  inFlight=null;syncRev='';hostRev='';syncRace=null;syncBase={};hosting=false;
  pairing=null;
}
function syncRole(host){
  $('syncHost').setAttribute('aria-pressed',String(host));
  $('syncClient').setAttribute('aria-pressed',String(!host));
  $('syncOffer').hidden=!host;
  $('syncPair').hidden=host;
}
function hideCode(){
  $('syncCopy').hidden=true;
  $('syncCode').hidden=true;$('syncCode').textContent='';
  $('syncReveal').textContent=tr('Показать код');
  $('syncPaste').value='';
}
function showPairing(){
  hideCode();
  $('syncRoles').hidden=!native?.desktop;
  $('syncSetup').hidden=!!pairing||!native?.sync;
  $('syncActive').hidden=!pairing;
  $('syncShare').hidden=pairing?.role!=='host';
  $('syncRefresh').hidden=pairing?.role!=='client'||!!syncRace;
  $('syncConflict').hidden=!syncRace;
  if(!pairing){
    syncRole(!!native?.desktop);
    if(native?.desktop&&$('syncDialog').open){$('syncBegin').disabled=true;syncSend({op:'ips'});}
  }
}
function configureSync(config,save=false){
  resetSync();
  if(config && (!['client','host'].includes(config.role) || (config.role==='host'&&!native?.desktop)
     || !syncIP(config.ip)||!/^[A-F0-9]{32}$/.test(config.key)||!/^[A-F0-9]{32}$/.test(config.id)))throw Error('pairing');
  pairing=config;
  if(save){
    saveBase(null);
    syncSend({op:'save',value:config?JSON.stringify(config):''});
  }
  showPairing();
  if(!config){statusSync(tr('Синхронизация отключена'));return;}
  statusSync(tr('Подключение устройств…'));
  if(config.role==='host'){
    hostRev=randomSyncId();
    syncSend({op:'listen',key:config.key,ip:config.ip});
  }else{
    syncBase=readBase();
    heartbeat=setInterval(()=>pollProfiles(),5000);
    pollProfiles();
  }
}
function syncCanUpdate(){
  return !$('editor').open&&!$('guard').open&&!$('speaker').open&&
    (!document.body||!document.querySelector('.key:active')) && (!document.hidden || native?.desktop);
}
function installProfiles(book){
  if(identical(canonicalProfiles(profiles),book))return true;
  if(!storeLayouts(book))return false;
  const active=shipProfile(),changed=!identical(profiles[active],book[active]);
  if(changed)pauseVoice();
  profiles=book;
  render();
  if(changed)resumeVoice();
  notify(tr('Обновлены профили'));
  return true;
}
function profilesEdited(){
  if(!pairing)return;
  syncRace=null;
  $('syncConflict').hidden=true;
  if(pairing.role==='host')hostRev=randomSyncId();
  else pollProfiles();
}
// All host commits run in one JS event loop. A stale revision can never overwrite newer work.
function hostResponse(message){
  if(!hosting||pairing?.role!=='host')return {status:'offline'};
  if(message.op==='get'){
    if(message.rev===hostRev)return {status:'same',rev:hostRev};
    return {status:'snapshot',rev:hostRev,book:canonicalProfiles(profiles)};
  }
  if(message.op!=='put'||message.rev!==hostRev)return {status:'retry'};
  if(!syncCanUpdate())return {status:'busy'};
  const book=canonicalProfiles(message.book);
  if(Object.keys(profiles).some(ship=>Object.keys(profiles[ship]).some(k=>!book[ship]?.[k])))return {status:'invalid'};
  if(!installProfiles(book))return {status:'invalid'};
  hostRev=randomSyncId();
  return {status:'saved',rev:hostRev};
}
function syncFail(){
  clearTimeout(syncTimer);inFlight=null;
  statusSync(tr('Включите приложение на основном ПК и проверьте код, сеть и TCP 2943.'),'warn');
}
function callHub(job,choice=null){
  const id=++syncSeq;
  inFlight={id,job,choice};
  $('syncRefresh').disabled=true;
  syncTimer=setTimeout(()=>{if(inFlight?.id===id)syncFail();},10000);
  syncSend({op:'call',id,ip:pairing.ip,key:pairing.key,body:JSON.stringify(job)});
}
function pollProfiles(choice=null){
  if(inFlight||pairing?.role!=='client'||!syncCanUpdate()||(syncRace&&!choice))return;
  callHub({op:'get',rev:syncRev},choice);
}
function diffDescription(book,item){
  const row=book[item.key]?.[item.k]||[];
  if(item.i==null)return row.map(x=>x.label||controlNames[x.code]||'—').join(' · ');
  const slot=row[item.i];
  if(!slot)return '—';
  return [slot.label||controlNames[slot.code]||'—',...Object.values(slot.spoken||{}).flat()].filter(Boolean).join(' · ');
}
function showConflict(rev,mine,remote,items){
  syncRace={rev};
  $('syncConflict').hidden=false;
  $('syncRefresh').hidden=true;
  $('syncDiff').textContent=items.map(o=>{
    const location=[o.key.replace(/^(demo|class|name):/,''),sections[o.k],o.i==null?'':String(o.i+1),o.language].filter(Boolean).join(' · ');
    const detail=o.k==null?'':'\n'+tr('На устройстве')+' — '+diffDescription(mine,o)+'\n'+tr('На основном ПК')+' — '+diffDescription(remote,o);
    return location+detail;
  }).join('\n\n');
  statusSync(tr('Изменения с двух устройств'),'warn');
  notify(tr('Синхронизация профилей')+' · '+tr('Изменения с двух устройств'));
}
function synced(){
  statusSync(tr('Синхронизировано')+' · '+new Date().toLocaleTimeString(locale),'good');
}
function clientResponse(msg){
  if(!inFlight||msg.id!==inFlight.id||pairing?.role!=='client')return;
  const {job,choice}=inFlight;
  inFlight=null;clearTimeout(syncTimer);
  if(!msg.body){syncFail();return;}
  const reply=JSON.parse(msg.body);
  if(reply.status==='retry'||reply.status==='busy'){
    statusSync(reply.status==='busy'?tr('Открыт редактор. Повторим позже.'):tr('Подключение устройств…'));return;
  }
  if(!profileText(reply.rev,32)||!/^[A-F0-9]{32}$/.test(reply.rev))throw Error('response');
  if(job.op==='put' && reply.status==='saved'){
    if(!saveBase(job.book))throw Error('store');
    syncRev=reply.rev;synced();
    if(!identical(job.book,canonicalProfiles(profiles)))pollProfiles();
    return;
  }
  if(job.op!=='get'||!['snapshot','same'].includes(reply.status))throw Error('response');
  if(!syncCanUpdate()){statusSync(tr('Открыт редактор. Повторим позже.'));return;}
  if(reply.status==='same' && syncRev!==reply.rev)throw Error('stale');
  const remote=reply.status==='same'?syncBase:canonicalProfiles(reply.book);
  const mine=canonicalProfiles(profiles);
  const resolution=choice&&syncRace?.rev===reply.rev?choice:null;
  const {book,conflicts}=mergeProfiles(syncBase,mine,remote,resolution);
  if(conflicts.length&&!resolution){showConflict(reply.rev,mine,remote,conflicts);return;}
  if(!installProfiles(book))throw Error('store');
  if(reply.rev!==syncRev&&!saveBase(remote))throw Error('store');
  syncRace=null;
  $('syncConflict').hidden=true;$('syncRefresh').hidden=false;
  syncRev=reply.rev;
  if(!identical(book,remote))callHub({op:'put',rev:reply.rev,book});
  else synced();
}
function syncEvent(event,value){
  try{
    if(event==='syncLoad'){
      configureSync(value?JSON.parse(value):null);
      return;
    }
    if(event==='syncFailed'){
      resetSync();showPairing();statusSync(tr('Не удалось сохранить настройки синхронизации.'),'warn');return;
    }
    const msg=JSON.parse(value);
    if(msg.kind==='ips'&&!pairing){
      $('syncIP').innerHTML='';
      const list=msg.ips.filter(syncIP);
      for(const ip of list)$('syncIP').append(new Option(ip,ip));
      $('syncBegin').disabled=!list.length;
      if(!list.length)statusSync(tr('Нет доступного IPv4 домашней сети'),'warn');
    }
    if(msg.kind==='host'&&pairing?.role==='host'){
      hosting=msg.ok;
      statusSync(hosting?tr('Ожидание устройств'):tr('Не удалось запустить обмен. Проверьте адрес и порт TCP 2943.'),hosting?'good':'warn');
    }
    if(msg.kind==='request'){
      let response={status:'invalid'};
      try{response=hostResponse(JSON.parse(msg.body));}catch{}
      syncSend({op:'reply',id:msg.id,body:JSON.stringify(response)});
      if(['same','snapshot','saved'].includes(response.status))synced();
    }
    if(msg.kind==='reply')clientResponse(msg);
  }catch{
    statusSync(tr('Профиль не прошёл проверку. Сверьте версии приложения и фразы.'),'warn');
  }
}
function initSync(){
  $('syncOpen').onclick=()=>{$('syncDialog').showModal();showPairing();};
  $('syncDialog').onclose=hideCode;
  $('syncHost').onclick=()=>syncRole(true);
  $('syncClient').onclick=()=>syncRole(false);
  $('syncBegin').onclick=()=>{
    if(!native?.desktop||!syncIP($('syncIP').value))return;
    configureSync({role:'host',ip:$('syncIP').value,key:randomSyncId(),id:randomSyncId()},true);
  };
  $('syncPair').onsubmit=e=>{
    e.preventDefault();
    const code=parseCode($('syncPaste').value);
    if(!code){statusSync(tr('Неверный код синхронизации'),'warn');return;}
    configureSync({...code,id:randomSyncId(),role:'client'},true);
  };
  $('syncReveal').onclick=()=>{
    if(!$('syncCode').hidden){hideCode();return;}
    $('syncCode').textContent=profileCode(pairing);
    $('syncCode').hidden=false;
    $('syncCopy').hidden=false;$('syncCopy').textContent=tr('Скопировать код');
    $('syncReveal').textContent=tr('Скрыть код');
  };
  $('syncCopy').onclick=async()=>{
    if(!hosting||$('syncCode').hidden)return;
    try{
      await navigator.clipboard.writeText(profileCode(pairing));
      $('syncCopy').textContent=tr('Код скопирован');
    }catch{
      const selection=getSelection();
      selection.selectAllChildren($('syncCode'));
      $('syncCopy').textContent=tr('Выделите код и нажмите Ctrl+C');
    }
  };
  $('syncRefresh').onclick=()=>pollProfiles();
  $('syncStop').onclick=()=>configureSync(null,true);
  $('keepLocal').onclick=()=>pollProfiles('local');
  $('takeHost').onclick=()=>pollProfiles('remote');
  if(!native?.sync){statusSync(tr('Синхронизация доступна в приложениях Android и Windows.'));return;}
  if(!native.desktop)syncSend({op:'load'});
}
