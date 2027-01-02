'use strict';
let crew=null,crewBoard=null,crewPending=null,crewMode='create',crewJob=0,crewPoll,crewDeadline;
const crewBrowser=document.body?.dataset?.crewBrowser==='true';
let preferInternet=crewNetAvailable();
let crewAddressJob=0,crewPulse,crewVoiceOnly=false,crewBanner;
const rosterRoles={pilot:'Пилот',copilot:'Второй пилот',gunner:'Стрелок',engineer:'Инженер',medic:'Медик',cargo:'Грузчик',scout:'Разведчик',crew:'Участник'};
const taskNames={prepare:'Подготовиться к высадке',ramp:'Проверь рампу',cover:'Прикрой заход',assist:'Нужна помощь',regroup:'Общий сбор'};
const answerNames={pending:'Жду ответа',ready:'Готов',wait:'Нужна минута',problem:'Проблема',sent:'Отправлено',accepted:'Принято',declined:'Отклонено',done:'Выполнено'};
const crewErrors={cloudNetwork:'Сервер Crew недоступен. Проверьте подключение.',access:'Неверный ключ создания комнат',missing:'Комната не найдена. Проверьте код.',storage:'Сохраните личный ключ вручную',inUse:'Этот личный ключ уже используется. Отключите другое устройство.',badCode:'Введите 8 символов кода комнаты',noRoom:'Комната не найдена. Проверьте код и связь с ведущим.',signaling:'Не удалось связаться с PeerJS. Проверьте интернет или выберите локальную сеть.',traversal:'Не удалось установить WebRTC-соединение. Попробуйте другую сеть.',closed:'Ведущий закрыл комнату',rotate:'Не удалось сменить код. Прежний код действует.',reconnecting:'Связь прервалась. Переподключение…',ambiguous:'Уточните позывной получателя',identity:'Позывной до 20 символов. Начните с буквы или цифры.',denied:'Недоступно для этой роли',expired:'Запрос устарел',taken:'Позывной занят',full:'Достигнут лимит комнаты или запросов',gone:'Участие завершено',locked:'Вход закрыт',nobody:'Нет получателей на связи',duplicate:'Такой запрос уже активен',network:'Нет ответа. Проверьте приглашение, сеть и TCP 2944.',listen:'Не удалось открыть комнату. Проверьте адрес и порт 2944.',invalid:'Проверьте приглашение Crew',many:'Выберите нужный запрос в комнате',unknown:'Фраза экипажа не распознана',busy:'Дождитесь ответа комнаты'};
function crewError(code){
  const message=code?tr(crewErrors[code]||crewErrors.invalid):'';
  $('crewError').textContent=message;
  if($('speaker')?.open&&message)$('voiceInfo').textContent=message;
  else if(!$('crewDialog').open&&message)notify(message);
}
function crewIP(ip){
  const v=ip.split('.');
  return syncIP(ip)||(v.length===4 && v.every(n=>/^(0|[1-9]\d{0,2})$/.test(n)&&+n<=255) &&
    v[0]==='100'&&+v[1]>=64&&+v[1]<=127);
}
function crewParse(input){
  const p=input.trim().replace(/[\s-]/g,'').toUpperCase().split('/');
  if(p.length===3&&p[0]==='CREW1'&&crewIP(p[1])&&personalKey(p[2]))return {ip:p[1],key:p[2]};
  return null;
}
function crewPost(job){native?.crew?.(JSON.stringify(job));}
const crewPerson=id=>crewBoard?.people.find(p=>p.id===id);
const crewMe=()=>crewPerson(crewBoard?.me);
function concealCrew(){
  $('crewShare').hidden=true;
  $('crewSecret').value='';
  $('crewLinkCopy').hidden=$('crewLinkText').hidden=true;
  $('crewLinkText').value='';
  $('crewCode').value='';
  $('crewCopy').textContent=tr('Копировать');
}
function crewBackground(){
  concealCrew();
  crewDismiss();
  if($('crewDialog').open)$('crewDialog').close();
}
function crewChoose(mode){
  if(crew)return;
  crewMode=mode;
  $('crewName').disabled=$('crewRole').disabled=$('crewAddress').disabled=$('crewCode').disabled=false;
  const cloud=cloudChoice(),host=mode==='create',join=mode==='join',internet=!cloud&&preferInternet&&mode!=='demo';
  $('crewRoute').hidden=mode==='demo'||(!native?.crew&&!crewBrowser);
  $('crewLan').hidden=crewBrowser;
  $('crewInternet').setAttribute('aria-pressed',String(internet));
  $('crewLan').setAttribute('aria-pressed',String(!internet&&!cloud));
  $('crewInternet').disabled=!crewNetAvailable();
  $('crewLan').disabled=false;
  $('crewPrivacy').hidden=!internet;
  $('crewCancelConnect').hidden=true;
  $('crewCodeLabel').textContent=tr(internet?'Код комнаты':'Приглашение Crew');
  $('crewCode').type=internet?'text':'password';
  $('crewCode').placeholder=internet?'K7PM-4DXR':'CREW1/…';
  $('crewCode').maxLength=internet?16:100;
  $('crewCode').value='';
  if(!$('crewRole').dataset.chosen)$('crewRole').value=join?'crew':'pilot';
  for(const [id,m] of [['crewCreate','create'],['crewJoin','join'],['crewDemo','demo']]){
    $(id).setAttribute('aria-pressed',String(m===mode));
    $(id).disabled=m!=='demo'&&!native?.crew&&!(crewBrowser&&(crewNetAvailable()||cloudSupported()));
  }
  $('crewNetwork').hidden=!host||internet||cloud||crewBrowser;
  $('crewInvitation').hidden=!join;
  $('crewCode').required=join;
  $('crewConnect').disabled=host&&!internet&&!cloud;
  $('crewConnect').textContent=tr(host?'Создать комнату':join?'Войти в комнату':'Начать тренировку');
  $('crewHint').textContent=tr(internet?(host?'Комната работает на вашем устройстве. Оставьте приложение открытым и сообщите друзьям короткий код.':'Введите код ведущего. Пробелы, дефис и регистр не важны.'):host?'Выберите адрес локальной сети или VPN. Держите приложение открытым.':join?
    'Попросите у ведущего приглашение Crew. Подключитесь к общей сети или VPN.':
    'Локальная тренировка с двумя виртуальными участниками. Сообщения остаются здесь.');
  cloudSetup();
  if(host&&!internet&&!cloud)crewPost({op:'ips',id:crewAddressJob=++crewJob});
  crewError('');
}
function crewFinish(reason=''){
  if(!crew?.cloud)window.crewPlan?.announcements.reset();
  if(crew?.cloud)cloudStop(crew);
  else if(crew?.net)crew.net.close(crewBoard&&!crew.host?{op:'leave',secret:crew.token,seq:++crew.seq}:null);
  else if(crew?.kind==='create')crewPost({op:'stop'});
  else if(crew?.kind==='join'&&crewBoard){
    const body=JSON.stringify({op:'leave',secret:crew.token,seq:++crew.seq});
    crewPost({op:'call',id:++crewJob,ip:crew.ip,key:crew.key,body});
  }
  clearInterval(crewPulse);
  clearTimeout(crewDeadline);
  clearTimeout(crewBanner);
  crewDismiss();concealCrew();
  crew=crewBoard=crewPoll=null;
  $('crewBoard').hidden=true;
  $('crewSetup').hidden=false;
  $('crewBadge').hidden=$('crewPing').hidden=true;
  $('crewOpen').classList.remove('inRoom');
  $('crewSignal').textContent='';
  if(!crewBrowser&&(crewVoiceOnly||disabled()))endVoice(true);
  crewVoiceOnly=false;
  crewChoose(crewMode);
  if(reason)crewError(reason);
}
function crewStart(name,role,mode,config={}){
  if(crew)return;
  if(!crewName(name)||!crewRoles.includes(role))return crewError('identity');
  const web=mode!=='demo'&&config?.internet===true;
  if(web){
    if((!native?.crew&&!crewBrowser)||!crewNetAvailable())return crewError('signaling');
    if(mode==='join'&&!readRoomCode(config.code))return crewError('badCode');
  }else if(mode!=='demo'&&(!native?.crew||!config||!crewIP(config.ip||'')||!personalKey(config.key)))return crewError('invalid');
  concealCrew();crewError('');
  const token=randomSyncId(), id=++crewJob;
  crew={kind:mode,id,token,seq:0,name,role,ip:config.ip,key:config.key,online:false};
  $('crewConnect').disabled=true;
  $('crewName').disabled=$('crewRole').disabled=$('crewAddress').disabled=$('crewCode').disabled=true;
  $('crewSignal').textContent=tr('Подключение…');
  $('crewCancelConnect').hidden=false;
  for(const id of ['crewInternet','crewLan','crewCreate','crewJoin','crewDemo'])$(id).disabled=true;
  if(web){
    if(mode==='create')crew.host=createCrew(name,role,token);
    startInternetRoom(crew,readRoomCode(config.code));
    return;
  }
  if(mode==='join'){crewSubmit({op:'join',name,role});return;}
  // Simulated members stay present even when the preview tab is suspended.
  crew.host=createCrew(name,role,token,mode==='demo'?()=>0:undefined);
  if(mode==='create'){
    crewPost({op:'listen',id,ip:crew.ip,key:crew.key});
    crewDeadline=setTimeout(()=>{if(crew?.id===id&&!crewBoard)crewFinish('listen');},7000);
    return;
  }
  crew.training=[['Nova','engineer'],['Echo','gunner']].map(([n,r])=>{
    const secret=randomSyncId();
    const res=crew.host.handle({op:'join',name:name.toLowerCase()===n.toLowerCase()?n+' 2':n,role:r,secret});
    return {secret,id:res.board.me,seq:0};
  });
  const nova=crew.training[0];
  crew.host.handle({op:'order',action:'cover',to:1,secret:nova.secret,seq:++nova.seq});
  crewHostView();
}
function trainCrew(q){
  for(const bot of crew.training||[]){
    const send=message=>crew.host.handle({...message,secret:bot.secret,seq:++bot.seq});
    const b=send({op:'poll'}).board;
    if(!b)continue;
    if(q.op==='check')send({op:'ready',round:b.round,role:b.people.find(p=>p.id===bot.id).role,state:bot.id===2?'ready':'wait'});
    if(q.op==='order'){
      const task=b.orders.find(o=>o.author===1&&o.replies.some(r=>r.id===bot.id&&r.state==='sent'));
      if(task)send({op:'reply',order:task.id,state:'accepted'});
    }
  }
}
function crewHostView(){
  if(!crew?.host)return;
  crewUpdate(crew.host.handle({op:'poll',secret:crew.token}).board);
}
function crewSubmit(message){
  if(!crew)return;
  if(crew.cloud)return cloudSend(message);
  if(crewPoll){
    if(crewPoll.op==='poll'&&!crewPoll.next)crewPoll.next=message;
    else crewError('busy');
    return;
  }
  const job={...message,secret:crew.token,seq:++crew.seq};
  if(message.op!=='poll')crewError('');
  if(crew.host){
    const result=crew.host.handle(job);
    if(!result.error&&crew.training)trainCrew(job);
    crewHostView();
    if(result.error)crewError(result.error);
    return;
  }
  const id=++crewJob;
  crewPoll={id,op:message.op};
  if(crew.net){
    if(!crew.net.send(id,job)){
      crewPoll=null;
      crew.net.failChannel?.('traversal');
      return;
    }
  }else crewPost({op:'call',id,ip:crew.ip,key:crew.key,body:JSON.stringify(job)});
  crewDeadline=setTimeout(()=>crewResponse(id,null),7200);
}
function crewResponse(id,value){
  if(!crewPoll||crewPoll.id!==id)return;
  clearTimeout(crewDeadline);
  const {op,next}=crewPoll;
  crewPoll=null;
  try{
    const reply=JSON.parse(value);
    if(!reply.board&&reply.error){crewFinish(reply.error);return;}
    const b=crewSnapshot(reply.board);
    if(crewBoard&&b.me!==crewBoard.me)throw Error('member');
    if(!crew.online||op!=='poll')crewError(reply.error);
    crewUpdate(b);
    if(next)crewSubmit(next);
  }catch{
    if(crew.net){crew.net.failChannel?.('traversal');return;}
    if(!crewBoard){crewFinish('network');return;}
    if(crew.online){
      crew.online=false;
      window.crewPlan?.announcements.reset();
      if(crewVoiceOnly)endVoice(true);
      if(crewPending?.q.op!=='exit')crewDismiss();
      crewError('network');
      crewDraw();
    }
  }
}
function crewEvent(raw){
  const e=JSON.parse(raw);
  if(e.kind==='ips'&&!crew&&!preferInternet&&!preferCloud&&crewMode==='create'&&e.id===crewAddressJob){
    $('crewAddress').innerHTML=e.value.filter(crewIP).map(ip=>'<option>'+ip+'</option>').join('');
    $('crewConnect').disabled=!e.value.length;
    if(!e.value.length)crewError('listen');
    return;
  }
  if(!crew)return;
  if(crew.net||crew.cloud)return;
  if(e.kind==='listening'&&e.id===crew.id&&crew.kind==='create'){
    clearTimeout(crewDeadline);
    if(e.value)crewHostView();else crewFinish('listen');
  }
  if(e.kind==='response'&&crew.kind==='join')crewResponse(e.id,e.value);
  if(e.kind==='request'&&crew.kind==='create'&&crew.id===e.value.owner){
    let result={error:'invalid'};
    try{
      const q=JSON.parse(e.value.body);
      if(q.secret!==crew.token)result=crew.host.handle(q);
    }catch{}
    crewPost({op:'answer',id:e.id,body:JSON.stringify(result)});
    crewHostView();
  }
}
function crewAlert(label){
  if($('crewDialog').open)return;
  clearTimeout(crewBanner);
  $('crewPing').textContent=label;
  $('crewPing').hidden=false;
  crewBanner=setTimeout(()=>$('crewPing').hidden=true,6000);
}
function crewUpdate(b){
  const previous=crewBoard;
  if(crew.online&&previous&&JSON.stringify(previous)===JSON.stringify(b))return;
  const wasOnline=crew.online;
  crewBoard=b;
  crew.online=true;
  window.crewPlan?.announcements.orders(wasOnline?previous:null);
  if(!previous){
    if(!crew.training)concealCrew();
    if(!crew.cloud)crewPulse=setInterval(()=>{
      if(crew?.host)crewHostView();
      else if(crew&&!crewPoll&&(!crew.net||crew.net.channel?.open))crewSubmit({op:'poll'});
    },1500);
  }else if(previous.round!==b.round)crewAlert(tr('Проверка готовности')+' · '+b.round);
  else{
    for(const o of b.orders){
      const old=previous.orders.find(a=>a.id===o.id);
      if(!old&&o.author!==b.me){crewAlert(crewPerson(o.author).name+' · '+tr(taskNames[o.action]));break;}
      const changed=old&&o.author===b.me&&o.replies.find(r=>old.replies.some(a=>a.id===r.id&&a.state!==r.state));
      if(changed){crewAlert(crewPerson(changed.id).name+' · '+tr(answerNames[changed.state]));break;}
    }
  }
  if(crewPending&&crewPending.q.op!=='exit'&&!crewStillValid(crewPending))crewDismiss();
  crewDraw();
  if(!previous)$('crewDialog').scrollTop=0;
}
function crewOptions(list,dict,value){
  return list.map(k=>'<option value="'+k+'" '+(value===k?'selected':'')+'>'+tr(dict[k])+'</option>').join('');
}
function crewDraw(){
  const b=crewBoard, mine=crewMe(), lead=crewLead();
  const online=crew.online;
  $('crewBoard').hidden=false;
  $('crewSetup').hidden=true;
  $('crewBoard').classList.toggle('lost',!online);
  $('crewOpen').classList.add('inRoom');
  $('crewSignal').textContent=!online?tr('Нет связи'):crew.training?tr('Тренировка'):crew.cloud?tr('Постоянная'):crew.invitesPaused?
    tr('Вход временно недоступен'):(crew.net?tr('Интернет'):b.people[0].name)+' · '+tr('Связь');
  $('crewCount').textContent=tr('Экипаж')+' · '+b.people.length;
  const ready=b.people.filter(p=>p.online&&p.ready==='ready').length;
  $('crewScore').textContent=!online?'—':b.round?'#'+b.round+' · '+tr('Готовы')+' '+ready+'/'+b.people.length:tr('Сбор');
  $('crewInvite').hidden=crew.kind!=='create';
  $('crewLock').hidden=crew.kind!=='create';
  $('crewLock').textContent=tr(b.locked?'Открыть вход':'Закрыть вход');
  $('crewLeave').textContent=tr(crew.cloud?'Отключиться':lead?'Закрыть комнату':'Выйти');
  $('crewPersonal').hidden=$('crewDelete').hidden=!crew.cloud;
  $('crewDelete').textContent=tr(lead?'Удалить комнату':'Покинуть состав');
  $('crewVoice').disabled=!online;
  $('crewCheck').hidden=!lead;
  $('crewCheck').textContent=tr(b.round?'Повторить проверку':'Проверка готовности');
  $('crewRespond').hidden=!b.round||!online;
  document.querySelectorAll('#crewRespond button').forEach(button=>button.setAttribute('aria-pressed',String(mine.ready===button.dataset.ready)));
  const roster=b.people.map(p=>{
    const active=p.online&&online, text=escapeText(p.name);
    const note=(p.id===1?'★ ':'')+text+(p.id===b.me?' · '+tr('Вы'):'');
    const status=!active?tr('Нет связи'):b.round?tr(answerNames[p.ready]):tr('Связь');
    const role=online&&(lead||p.id===b.me)?'<select aria-label="'+tr('Роль')+' · '+text+'" data-member="'+p.id+'">'+
      crewOptions(crewRoles,rosterRoles,p.role)+'</select>':'<span>'+tr(rosterRoles[p.role])+'</span>';
    return '<div class="crewMember"><div><strong>'+note+'</strong><small class="'+(active?p.ready:'offline')+'">'+status+'</small></div>'+role+
      (lead&&p.id!==1&&!crew.training?'<button data-remove="'+p.id+'" aria-label="'+tr('Исключить')+' · '+text+'">×</button>':'')+'</div>';
  }).join('');
  if(crew.roster!==roster){$('crewRoster').innerHTML=roster;crew.roster=roster;}
  const targets=b.people.filter(p=>p.id!==b.me&&(p.online||crew.cloud));
  const target=$('crewTarget');
  const to=target.value;
  const options='<option value="0">'+tr('Всем')+'</option>'+targets.map(p=>'<option value="'+p.id+'">'+escapeText(p.name)+(p.online?'':' · '+tr('Нет связи'))+'</option>').join('');
  if(crew.targets!==options){
    target.innerHTML=options;crew.targets=options;
    if(targets.some(p=>String(p.id)===to))target.value=to;
  }
  $('crewSend').disabled=!online||!targets.length;
  $('crewTarget').disabled=$('crewAction').disabled=!online;
  let unread=Number(b.round>0&&mine.ready==='pending');
  const cards=b.orders.map(o=>{
    const own=o.author===b.me;
    const origin=escapeText(crewPerson(own?(o.to||b.me):o.author).name);
    const title=own?'→ '+(o.to?origin:tr('Всем')):'← '+origin;
    const button=(act,label)=>'<button data-order="'+o.id+'" data-reply="'+act+'">'+tr(label)+'</button>';
    const r=o.replies.find(r=>r.id===b.me);
    const replies=o.replies.map(a=>(own?escapeText(crewPerson(a.id).name)+' · ':'')+
      tr(!own&&a.state==='sent'?'Новый запрос':answerNames[a.state])).join(' / ');
    if(r?.state==='sent')unread++;
    const controls=!online?'':own?button('cancel','Убрать'):r?.state==='sent'?button('accepted','Принять')+button('declined','Отклонить'):
      r?.state==='accepted'?button('done','Выполнено'):'';
    return '<div class="crewTask '+(r?.state==='sent'?'incoming':'')+'"><small>'+title+'</small><strong>'+tr(taskNames[o.action])+
      '</strong><small>'+replies+'</small>'+(controls?'<div class="choices">'+controls+'</div>':'')+'</div>';
  }).join('');
  $('crewBadge').hidden=online&&!unread;
  $('crewBadge').textContent=online?String(unread):'!';
  if(crew.cards!==cards){
    $('crewTasks').innerHTML=cards||'<small>'+tr('Здесь появятся запросы и ответы.')+'</small>';
    crew.cards=cards;
  }
}
function crewDismiss(){
  if(crewPending)clearTimeout(crewPending.timer);
  if(crewPending?.q?.op==='rescue'&&spokenTurn){stopReading();nextPhrase();}
  if(crewPending?.named){
    $('crewYes').hidden=false;
    stopReading();
    nextPhrase();
  }
  crewPending=null;
  if($('crewPrompt').open)$('crewPrompt').close();
}
function crewStillValid(p){
  if(!crew?.online||p.session!==crew.id||performance.now()>=p.until)return false;
  const q=p.q;
  if(q.op==='rescue')return window.crewPlan?.rescueValid(q);
  if(q.round!==undefined&&q.round!==crewBoard.round)return false;
  if(q.op==='ready'&&q.role!==crewMe().role)return false;
  if(q.op==='order'&&q.to&&(!crewPerson(q.to)||(!crew.cloud&&!crewPerson(q.to)?.online)))return false;
  if(q.op==='remove'&&!crewPerson(q.to))return false;
  if(q.op==='reply'){
    const o=crewBoard.orders.find(item=>item.id===q.order);
    if(!o?.replies.some(r=>r.id===crewBoard.me&&r.state===(q.state==='done'?'accepted':'sent')))return false;
  }
  return true;
}
function crewConfirm(){
  const p=crewPending;
  if(!p||p.named)return;
  if(p.accept){crewDismiss();p.accept();return;}
  const valid=p.q.op==='exit'||crewStillValid(p);
  crewDismiss();
  if(!valid){crewError('expired');return;}
  if(p.q.op==='exit')crewFinish();
  else if(p.q.op==='rotate'&&crew.net&&crew.host){
    $('crewRotate').disabled=true;
    crew.net.publish();
  }else crewSubmit(p.q);
}
function crewAsk(q,title,voice=false){
  if(!crewBoard||crewPending)return;
  crewError('');
  if(q.op!=='exit'&&!crew.online)return crewError('network');
  if(q.op==='order'&&!crewBoard.people.some(p=>p.id!==crewBoard.me&&(q.to?(p.id===q.to&&(p.online||crew.cloud)):p.online)))return crewError('nobody');
  if($('speaker')?.open)$('speaker').close();
  const byVoice=voice&&handsFree;
  crewPending={q,byVoice,session:crew.id,until:performance.now()+15000,timer:setTimeout(crewDismiss,15000)};
  $('crewQuestion').textContent=title;
  $('crewConfirmHint').textContent=byVoice?crewPhrase('confirm')+' / '+crewPhrase('abort'):tr('Подтвердите в течение 15 секунд.');
  $('crewPrompt').showModal();
}
function crewOrder(action,to,voice=false){
  if(!crewOrders.includes(action))return;
  crewAsk({op:'order',action,to},(to?crewPerson(to)?.name:tr('Всем'))+' · '+tr(taskNames[action]),voice);
}
function crewReady(state,voice=false){
  if(!crewBoard?.round)return crewError('expired');
  const q={op:'ready',round:crewBoard.round,role:crewMe().role,state};
  if(voice)crewAsk(q,'#'+q.round+' · '+tr(answerNames[state]),true);
  else crewSubmit(q);
}
function crewCheck(voice=false){
  if(!crewLead())return crewError('denied');
  const q={op:'check',round:crewBoard.round};
  if(voice||q.round)crewAsk(q,tr(q.round?'Повторить проверку':'Проверка готовности')+' · #'+(q.round+1),voice);
  else crewSubmit(q);
}
function crewReply(order,state,voice=false){
  const o=crewBoard.orders.find(t=>t.id===order);
  if(!o)return crewError('expired');
  const q=state==='cancel'?{op:'cancel',order}:{op:'reply',state,order};
  if(voice)crewAsk(q,crewPerson(o.author).name+' · '+tr(taskNames[o.action])+' · '+tr(answerNames[state]),true);
  else crewSubmit(q);
}
// A separate wake word and exact phrases. Peer messages never invoke this path.
const crewWords={
  ru:['Экипаж','проверка готовности','готов','нужна минута','проблема','подготовиться к высадке','проверь рампу','прикрой заход','нужна помощь','общий сбор','принял','отклоняю','выполнено','подтверждаю','отмена'],
  en:['Crew','ready check','ready','one minute','problem','prepare to disembark','check the ramp','cover approach','need help','regroup','accepted','decline','done','confirm','cancel'],
  de:['Crew','Bereitschaft prüfen','bereit','eine Minute','Problem','Ausstieg vorbereiten','Rampe prüfen','Anflug sichern','brauche Hilfe','sammeln','angenommen','ablehnen','erledigt','bestätigen','abbrechen'],
  zh:['全员','检查准备情况','准备就绪','等一分钟','有问题','准备下船','检查舷梯','掩护进场','需要帮助','集合','收到','拒绝','已完成','确认','取消']
};
const crewActions=['wake','check','ready','wait','problem',...crewOrders,'accepted','declined','done','confirm','abort'];
function crewPhrase(act){
  const words=crewWords[lang];
  return words[0]+(lang==='zh'?'，':', ')+words[crewActions.indexOf(act)];
}
function crewPhrases(){return [window.crewPlan?.examples(),...crewActions.slice(1).map(crewPhrase)].filter(Boolean).join(' · ');}
function crewSpeech(text,continuous){
  const words=crewWords[lang],prefix=normalizeSpeech(words[0])+(lang==='zh'?'':' ');
  let phrase=normalizeSpeech(text);
  if(!crew&&!crewVoiceOnly&&!$('crewDialog').open)return false;
  if(!phrase.startsWith(prefix)){
    if(crewPending||crewVoiceOnly||$('crewDialog').open){
      if(!continuous)$('voiceInfo').textContent=tr('Начните с обращения к экипажу.')+' '+crewPhrase('ready');
      return true;
    }
    return false;
  }
  if(!crew?.online){crewError('network');return true;}
  phrase=phrase.slice(prefix.length);
  const target=Number($('crewTarget').value)||0;
  let to=target;
  const addressed=[];
  for(const p of crewBoard.people){
    if(p.id===crewBoard.me||(!p.online&&!crew.cloud))continue;
    for(const label of [p.name,tr(rosterRoles[p.role])]){
      const name=normalizeSpeech(label)+(lang==='zh'?'':' ');
      if(phrase.startsWith(name)&&crewOrders.some(a=>normalizeSpeech(words[crewActions.indexOf(a)])===phrase.slice(name.length))){
        addressed.push({id:p.id,phrase:phrase.slice(name.length)});
        break;
      }
    }
  }
  if(addressed.length>1){crewError('ambiguous');return true;}
  if(addressed.length){to=addressed[0].id;phrase=addressed[0].phrase;}
  const aliases={'я готов':'ready','готова':'ready','я готова':'ready','принято':'accepted','приняла':'accepted',
    'выполнена':'done','выполнил':'done','выполнила':'done','проверить готовность':'check','отменить':'abort'};
  const act=crewActions[words.findIndex((w,i)=>i>0&&normalizeSpeech(w)===phrase)]||
    (lang==='ru'&&Object.prototype.hasOwnProperty.call(aliases,phrase)?aliases[phrase]:null);
  if(crewPending){
    if(crewPending.byVoice&&continuous&&act==='confirm')crewConfirm();
    else if(act==='abort')crewDismiss();
    return true;
  }
  if(act==='check')crewCheck(true);
  else if(['ready','wait','problem'].includes(act))crewReady(act,true);
  else if(crewOrders.includes(act))crewOrder(act,to,true);
  else if(['accepted','declined','done'].includes(act)){
    const eligible=crewBoard.orders.filter(o=>o.replies.some(r=>r.id===crewBoard.me&&r.state===(act==='done'?'accepted':'sent')));
    if(eligible.length!==1)crewError(eligible.length?'many':'expired');
    else crewReply(eligible[0].id,act,true);
  }else if(!act&&window.crewPlan?.voiceReport(phrase))return true;
  else if(!continuous||phrase)crewError('unknown');
  return true;
}

function revealRoomCode(){
  if(crew?.kind!=='create'||!crewBoard)return;
  $('crewShare').classList.toggle('shortCode',!!(crew.net||crew.cloud));
  $('crewRotate').hidden=!(crew.net||crew.cloud);
  $('crewLinkCopy').hidden=!crew.cloud;
  $('crewLinkCopy').textContent=tr('Копировать ссылку');
  $('crewLinkText').hidden=true;
  $('crewLinkText').value='';
  $('crewRotate').disabled=false;
  $('crewCopy').textContent=tr('Копировать');
  $('crewShareNote').textContent=tr(crew.net||crew.cloud?'Код комнаты · передайте только друзьям':'Код действует до закрытия комнаты. Передавайте его только своим.');
  $('crewSecret').value=crew.net||crew.cloud?displayRoomCode(crew.code):'CREW1/'+profileCode(crew);
  $('crewShare').hidden=false;
}
function initCrew(){
  cloudInit();
  if(crewBrowser){
    $('crewVoice').hidden=$('crewCommands').hidden=true;
    $('crewShareNote').hidden=false;
  }
  $('crewRole').innerHTML=crewOptions(crewRoles,rosterRoles,'pilot');
  $('crewAction').innerHTML=crewOptions(crewOrders,taskNames,'prepare');
  $('crewExamples').textContent=crewPhrases();
  $('crewPing').onclick=$('crewOpen').onclick=()=>{
    $('crewPing').hidden=true;
    if(!crew)crewChoose(native?.crew||crewBrowser?crewMode:'demo');
    $('crewDialog').showModal();
  };
  $('crewDialog').onclose=()=>{concealCrew();};
  $('crewRole').onchange=()=>{$('crewRole').dataset.chosen='1';};
  $('crewInternet').onclick=()=>{preferCloud=false;preferInternet=true;crewChoose(crewMode);};
  $('crewLan').onclick=()=>{preferCloud=false;preferInternet=false;crewChoose(crewMode);};
  $('crewCancelConnect').onclick=()=>{if(crew&&!crewBoard)crewFinish();};
  $('crewRotate').onclick=()=>crewAsk({op:'rotate'},tr('Сменить код? Подключённые игроки останутся в комнате.'));
  $('crewCreate').onclick=()=>crewChoose('create');
  $('crewJoin').onclick=()=>crewChoose('join');
  $('crewDemo').onclick=()=>crewChoose('demo');
  $('crewForm').onsubmit=e=>{
    e.preventDefault();
    if(cloudChoice())return cloudStart(crewMode,$('crewCode').value);
    const config=preferInternet&&crewMode!=='demo'?{internet:true,code:$('crewCode').value}:crewMode==='create'?{ip:$('crewAddress').value,key:randomSyncId()}:
      crewMode==='join'?crewParse($('crewCode').value):{};
    crewStart($('crewName').value.trim(),$('crewRole').value,crewMode,config);
  };
  $('crewInvite').onclick=()=>{
    if(!$('crewShare').hidden&&(!crew.cloud||$('crewSecret').value!==crew.token)){concealCrew();return;}
    revealRoomCode();
  };
  $('crewLinkCopy').onclick=async()=>{
    if(!crew?.cloud||!crewLead()||!readRoomCode(crew.code)||$('crewShare').hidden||$('crewLinkCopy').hidden)return;
    const field=$('crewLinkText'),url='https://rooms-production-b6be8285.up.railway.app/#join='+displayRoomCode(crew.code);
    field.value=url;field.hidden=false;field.focus();field.select();
    try{
      if(!document.execCommand?.('copy'))await navigator.clipboard.writeText(url);
      if(field.value===url){field.hidden=true;$('crewLinkCopy').textContent=tr('Ссылка скопирована');}
    }catch{if(field.value===url){field.focus();field.select();}}
  };
  $('crewCopy').onclick=async()=>{
    const field=$('crewSecret');
    if($('crewShare').hidden||!field.value)return;
    try{
      field.focus();field.select();
      if(!document.execCommand?.('copy'))await navigator.clipboard.writeText(field.value);
      $('crewCopy').textContent=tr('Код скопирован');
    }catch{field.focus();field.select();$('crewCopy').textContent=tr('Выделите код и нажмите Ctrl+C');}
  };
  $('crewLock').onclick=()=>crewSubmit({op:'lock',locked:!crewBoard.locked});
  $('crewRoster').onchange=e=>{
    const to=Number(e.target.dataset.member);
    if(to){
      const chosen=e.target.value;
      e.target.value=crewPerson(to).role;
      crewSubmit({op:'role',to,role:chosen});
    }
  };
  $('crewRoster').onclick=e=>{
    const to=Number(e.target.dataset.remove);
    if(to)crewAsk({op:'remove',to},tr('Исключить')+' · '+crewPerson(to).name);
  };
  $('crewCheck').onclick=()=>crewCheck();
  $('crewRespond').onclick=e=>{if(e.target.dataset.ready)crewReady(e.target.dataset.ready);};
  $('crewSend').onclick=()=>crewOrder($('crewAction').value,Number($('crewTarget').value));
  $('crewTasks').onclick=e=>{if(e.target.dataset.reply)crewReply(Number(e.target.dataset.order),e.target.dataset.reply);};
  $('crewLeave').onclick=()=>crewAsk({op:'exit'},$('crewLeave').textContent+'?');
  $('crewNo').onclick=crewDismiss;
  $('crewYes').onclick=crewConfirm;
  $('crewPrompt').onclose=()=>{if(!$('crewPrompt').open)crewDismiss();};
  $('crewVoice').onclick=()=>$('talk').onclick();
}
