'use strict';
const $ = id => document.getElementById(id);
const glyphs = {
  landing:'M12 2v12m-5-5 5 5 5-5 M3 15v5h18v-5',
  pilot:'M12 2 3 21l9-5 9 5Z M12 11v5',
  system:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10 M7 4h4v4H7z M13 10h4v4h-4z M7 16h4v4H7z',
  orbit:'M17 7a7 7 0 1 1-10 10A7 7 0 1 1 17 7ZM5 11Q-4 23 10 16T22 6Q21 5 18 6',
  tools:'M15 3a5 5 0 0 0-6 6l-6 9 3 3 9-7a6 6 0 0 0 6-7l-4 4-4-4Z',
  power:'M12 2v10 M6.8 5a9 9 0 1 0 10.4 0',
  atc:'M12 10l-4 11m4-11 4 11m-7-3h6 M8 6q-4 4 0 8m8-8q4 4 0 8 M5 3q-7 7 0 14M19 3q7 7 0 14 M11 10a1 1 0 1 1 2 0 1 1 0 1 1-2 0',
  gear:'M4 3h16M8 3l4 10 4-10M12 13v3m-6 0h12 M4 15h4v6H4z M16 15h4v6h-4z',
  vtol:'M3 20h18M4 12l8-5 8 5-8-2z M12 7V2m-5 12v3m5-4v4m5-3v3',
  lamp:'M13 5Q2 5 2 12t11 7q3-7 0-14M17 6l5-1m-5 6 5-1m-5 6 5-1',
  ping:'M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0M16 8a6 6 0 1 1-8 0M19 5A10 10 0 1 1 5 5M12 12 16 2',
  cargo:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10m-5-17 9 5',
  doors:'M3 21V4h18v17M12 4v17M8 11v3m8-3v3M1 21h22',
  mode:'M3 8h17l-5-5m6 13H4l5 5',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  engine:'M8 3h8l2 11H6z M5 14h14M8 17v2m4-2v5m4-5v2',
  shield:'M12 2l9 4v5q0 7-9 11-9-4-9-11V6Z M8 12l3 3 5-6',
  limit:'M3 19a10 10 0 1 1 18 0H3Z M12 15l4-7 M5 13h2m5-7V4m5 9h2',
  safe:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M16 9a5 5 0 1 0 0 6v-3h-4',
  map:'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17',
  jump:'M3 5l7 7-7 7M12 5l7 7-7 7',
  scan:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M2 12h20',
  mine:'M3 15 8 5l6-3 7 8-3 9-9 3Z M8 5l3 9 10-4m-10 4-2 8',
  plus:'M4 12h16m-8-8v16', minus:'M4 12h16', left:'M20 12H4l6-6m-6 6 6 6',
  right:'M4 12h16l-6-6m6 6-6 6'
};
const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
const pages=[['pilot',tr('Полёт')],['system',tr('Системы')],['orbit',tr('Квант')],['tools',tr('Работы')],['landing',tr('Посадка')]];
const professions = [[tr('Сканер'),6,'scan'],[tr('Добыча'),7,'mining'],[tr('Сальваж'),11,'salvage']];
const demoFrame = {
  ship:'Aegis Avenger Titan', shipKey:'demo:titan',debug:demoStats, mode:2, ready:true, op:2, landed:false, lights:false, gear:3, vtol:1,
  shield:.86, hull:.98, h2:.73, qt:.58, faces:[.92,.8], speed:124, alt:1850, radar:68, vsi:-12,
  heading:318, boost:.95, power:true, generators:true, engines:true, locks:2, doors:2,
  coupled:true, limit:true, gsafe:true, prox:true, drive:2, spool:0, cal:0
};
let state='demo', data={...demoFrame}, page=0, job=0, viaUsb=false, catalog=null;
let lastFrame=0, timer, toastTimer, pending, lastRender='', demoFocus=2;
const native=window.Vektor;
const disabled = () => state!=='demo' && (state!=='live' || data.note || !catalog?.size);
const pct=x=>x==null?'—':Math.round(Math.max(0,Math.min(x,1))*100)+'%';
const number=x=>x==null?'—':Math.round(x).toLocaleString(locale);
const distance=m=>m==null?['—','']:m<1000?[number(m),tr('м')]:
  m<100000000?[number(m/1000),tr('км')]:[(m/1e9).toLocaleString(locale,{maximumFractionDigits:2}),tr('Гм')];
const enabled=x=>x==null?'—':x?tr('Вкл'):tr('Выкл');
const modes=['—','NAV','SCM','STL'];
const operations={1:tr('Ожидание'),2:tr('Полёт'),3:tr('Оружие'),4:tr('Турель'),5:tr('Ракеты'),6:tr('Сканер'),7:tr('Добыча'),8:tr('Квант'),9:tr('Заправка'),11:tr('Сальваж')};
const stages=['—',tr('Отключён'),tr('Ожидание'),tr('Калибровка'),tr('В пути'),tr('Остывание')];

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,2200);
}
function metric(label,x,blue=false) {
  return '<div class="stat '+(x!=null&&x<.2?'low':blue?'blue':'')+'"><label>'+label+
    '</label><b>'+pct(x)+'</b><div class="bar"><i style="width:'+(x==null?'0':pct(x))+'"></i></div></div>';
}
function reading([name,value,unit='']) {
  return '<div><label>'+name+'</label><b>'+value+'<em>'+unit+'</em></b></div>';
}
function instruments() {
  const d=data;
  $('ship').textContent=d.ship||tr('Нет корабля');
  const warning=d.alerts?.join(' · ');
  $('situation').textContent=warning || (page===2?stages[d.drive]||tr('Квантовый привод'):
    page===1?tr('Состояние систем'):page===3?operations[d.op]||tr('Режим работы'):
    d.landed==null?tr('Телеметрия'):d.landed?tr('На поверхности'):tr('В полёте'));
  $('situation').classList.toggle('alarm',!!warning);
  $('mode').textContent=(modes[d.mode]||'—')+(d.ready===false?' …':'');
  let left=metric(tr('Щиты'),d.shield,true)+metric(tr('Корпус'),d.hull);
  let right=metric(tr('Водород'),d.h2,true)+metric(tr('Квант'),d.qt);
  let center='<div class="craft '+(d.ship?'':'inactive')+'"><img alt="" src="craft.svg"></div>';
  let values=[[tr('Скорость'),number(d.speed),tr('м/с')],[tr('Высота'),...(d.alt>99999?distance(d.alt):[number(d.alt),tr('м')])],[tr('По вертикали'),number(d.vsi),tr('м/с')]];
  if(page===1) {
    const f=d.faces||[];
    if(f.length>=2) {
      left=metric(tr('Нос'),f[0],true)+metric(tr('Корма'),f[1],true);
      right=f.length===4?metric(tr('Левый'),f[2],true)+metric(tr('Правый'),f[3],true):metric(tr('Щиты'),d.shield,true)+metric(tr('Корпус'),d.hull);
    }
    values=[[tr('Питание'),enabled(d.power)],[tr('Двигатели'),enabled(d.engines)],[tr('Ускорение'),pct(d.boost)]];
  } else if(page===2) {
    left=metric(tr('Разгон'),d.spool,true)+metric(tr('Настройка'),d.cal);
    center='<div class="target">'+icon('orbit')+'<label>'+tr('Назначение')+'</label><b id="destination"></b></div>';
    const eta=Math.max(0,Math.ceil(d.eta));
    values=[[tr('До цели'),...distance(d.distance)],[tr('Осталось'),d.eta==null?'—':Math.floor(eta/60)+'∶'+String(eta%60).padStart(2,'0')],[tr('Курс'),number(d.heading),'°']];
  } else if(page===3) {
    values=[[tr('Скорость'),number(d.speed),tr('м/с')],[tr('Курс'),number(d.heading),'°'],[tr('Ускорение'),pct(d.boost)]];
  }
  const output='<div class="side">'+left+'</div>'+center+'<div class="side">'+right+'</div>';
  if(lastRender!==output) { $('display').innerHTML=output; lastRender=output; }
  if(page===2) $('destination').textContent=d.dest||'—';
  const readings=values.map(reading).join('');
  if(readings!==lastReadings) { $('readings').innerHTML=readings;lastReadings=readings; }
}
function fixedKeys(page,job) {
  const d=data;
  // Each key resolves to at most one action. Unknown and transitional states don't toggle.
  const key=(icon,title,sub,id,kind='',guard='')=>({icon,title,sub,id:id?'v_'+id:null,kind,guard});
  function mechanical(which,title,on,off,up,down) {
    const value=d[which];
    return key(which,title,['—',up,tr('Выпуск…'),down,tr('Уборка…')][value]||'—',
      value===1?on:value===3?off:null,value===3?'on':'');
  }
  function toggle(icon,title,field,base,warning='',invert=false) {
    const val=d[field], next=val===invert?'on':'off';
    return key(icon,title,enabled(val),val==null||d[field+'Enabled']===false?null:base+next,
      val?'on':'',val?warning:'');
  }
  const atc=key('atc',tr('Диспетчер'),tr('Вызов ATC'),'atc_request','primary');
  const ping=key('ping',tr('Импульс'),'Ping','invoke_ping');
  const cargo=key('cargo',tr('Погрузка'),tr('Запрос зоны'),'atc_loading_area_request');
  const flight=key('pilot',tr('К полёту'),tr('Режим пилота'),'set_flight_mode');
  const mode=key('mode',tr('Режим'),d.mode===2?tr('В NAV'):d.mode===1?tr('В SCM'):'—',
    d.ready===false?null:d.mode===2?'master_mode_set_nav':d.mode===1?'master_mode_set_scm':null);
  if(page===0) return [
    atc, mechanical('gear',tr('Шасси'),'deploy_landing_system','retract_landing_system',tr('Убраны'),tr('Выпущены')),
    mechanical('vtol','VTOL','vtol_on','vtol_off',tr('Выкл'),tr('Вкл')),
    key('power',tr('Запуск'),'Flight Ready','flightready'),toggle('lamp',tr('Фары'),'lights','lights_'),ping,
    cargo, key('doors',tr('Все двери'),d.doors===2?tr('Закрыты'):d.doors===1?tr('Открыты'):'—',
      d.doors===1?'close_all_doors':d.doors===2?'open_all_doors':null,d.doors===1?'warn':'',
      d.doors===2?tr('Откроются все двери корабля.'):''),mode];
  if(page===1) return [
    toggle('engine',tr('Двигатели'),'engines','power_set_thrusters_',tr('Отключение тяги может привести к падению корабля.')),
    toggle('shield',tr('Ген. щитов'),'generators','power_set_shields_',tr('Корабль останется без защиты.')),
    toggle('limit',tr('Лимитер'),'limit','ifcs_speed_limiter_'),
    toggle('safe','G-Safe','gsafe','ifcs_gsafe_'),
    toggle('pilot','Coupled','coupled','ifcs_vector_decoupling_',tr('Изменится управление инерцией.'),true),
    toggle('ping',tr('Сближение'),'prox','ifcs_proximity_assist_'),
    key('doors',tr('Открыть'),tr('Все двери'),d.doors===2?'open_all_doors':null,'warn',tr('Откроются все двери корабля.')),
    key('doors',tr('Закрыть'),tr('Все двери'),d.doors===1?'close_all_doors':null),
    key('lock',tr('Замки'),d.locks===2?tr('Заперты'):d.locks===1?tr('Открыты'):'—',d.locks===2?'unlock_all_doors':d.locks===1?'lock_all_doors':null,
      d.locks===2?'on':'',d.locks===2?tr('Все двери будут разблокированы.'):'')];
  if(page===2) return [
    key('map',tr('Карта'),tr('Открыть в игре'),'starmap'),mode,key('orbit',tr('Наведение'),tr('Режим QT'),d.drive?'set_quantum_mode':null,d.op===8?'on':''),
    flight,ping,key('jump',d.drive===4?tr('Прервать'):tr('Прыжок'),tr('Квантовый'), [2,3,4].includes(d.drive)?'toggle_qdrive_engagement':null,'primary',
      d.drive===4?tr('Прервать текущий перелёт?'):tr('Игра получит команду квантового привода. Проверьте цель в кабине.'))];
  const [name,op,id]=professions[job], inMode=op===d.op;
  const enter=key(['scan','mine','tools'][job],name,inMode?tr('Активен'):tr('Выбрать'),inMode?null:'set_'+id+'_mode',inMode?'on':'primary');
  const jobKey=(glyph,label,sub,action,warn)=>key(glyph,label,sub,inMode?action:null,'',warn);
  const focus=state==='demo'?tr('Фокус ')+demoFocus:tr('Фокус');
  if(job===0)return [enter,ping,flight,jobKey('minus',tr('Уменьшить'),focus,'dec_scan_focus_level'),
    jobKey('scan',tr('Сканировать'),tr('Цель'),'scanning_trigger_scan'),jobKey('plus',tr('Увеличить'),focus,'inc_scan_focus_level')];
  if(job===1)return [enter,jobKey('mode',tr('Тип лазера'),tr('Переключить'),'toggle_mining_laser_type'),flight,
    ...[1,2,3].map(n=>jobKey('mine',tr('Модуль ')+n,tr('Применить'),'mining_use_consumable'+n,tr('Может быть потрачен расходный модуль ')+n+'.'))];
  return [enter,jobKey('scan',tr('Подвес'),tr('Сбросить'),'salvage_reset_gimbal'),flight,
    jobKey('left',tr('Левая'),tr('Головка'),'salvage_focus_left'),jobKey('tools',tr('Обе'),tr('Головки'),'salvage_focus_all_heads'),
    jobKey('right',tr('Правая'),tr('Головка'),'salvage_focus_right')];
}

function canPress(item) {
  return item?.id && !disabled() && (state==='demo' || (catalog.has(item.id)&&performance.now()-lastFrame<1500));
}
let renderedKeys='',lastReadings='';
function render() {
  window.crewPlan?.frame();
  profileChanged();
  drawStats();
  if(voiceBlocked() && (handsFree || $('speaker').open))endVoice(true);
  const link=$('link');
  link.dataset.state=state;
  link.querySelector('span').textContent=({demo:tr('Демо'),connecting:tr('Поиск'),offline:tr('Нет связи'),stale:tr('Пауза'),live:tr('Связь')})[state];
  const note=state==='demo'?'':state==='connecting'?tr('Ожидание данных…'):state==='stale'?tr('Поток остановлен'):
      state==='offline'?tr('Нет связи с игрой'):data.note||(catalog===null?tr('Получаю команды…'):
        !catalog.size?tr('Только показания'):'');
  $('notice').textContent=note;
  $('notice').hidden=!note;
  document.querySelectorAll('nav button').forEach((el,i)=>i===page?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current'));
  $('tools').hidden=page!==3;
  document.querySelectorAll('#tools button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===job)));
  instruments();
  drawLanding(note);
  const items=keys();
  const html=items.map((k,i)=>'<button class="key '+k.kind+'" '+(canPress(k)?'':'disabled')+
    ' data-i="'+i+'" data-id="'+(k.id||'')+'">'+(k.icon?icon(k.icon):'')+'<strong>'+escapeText(k.title)+'</strong><small>'+k.sub+'</small></button>').join('');
  if(html!==renderedKeys) { $('buttons').innerHTML=html; renderedKeys=html; }
  if($('guard').open && !validRequest(pending))
    $('guard').close();
}

function simulate(id) {
  const d=data;
  const switches={lights:'lights',power_set_thrusters:'engines',power_set_shields:'generators',
    ifcs_gsafe:'gsafe',ifcs_proximity_assist:'prox',ifcs_speed_limiter:'limit'};
  const change=id.match(/^v_(.+)_(on|off)$/);
  if(change&&switches[change[1]]) d[switches[change[1]]]=change[2]==='on';
  const actions={
    deploy_landing_system:{gear:3},retract_landing_system:{gear:1},vtol_on:{vtol:3},vtol_off:{vtol:1},
    flightready:{engines:true,power:true,generators:true},master_mode_set_nav:{mode:1},master_mode_set_scm:{mode:2},
    open_all_doors:{doors:1},close_all_doors:{doors:2},lock_all_doors:{locks:2},unlock_all_doors:{locks:1},
    ifcs_vector_decoupling_on:{coupled:false},ifcs_vector_decoupling_off:{coupled:true},
    set_flight_mode:{op:2},set_mining_mode:{op:7},set_salvage_mode:{op:11},set_scan_mode:{op:6},
    set_quantum_mode:{op:8,mode:1,drive:3,spool:1,cal:.92,dest:'ArcCorp'},
    toggle_qdrive_engagement:d.drive===4?{drive:2,eta:null,distance:null,dest:null,cal:0,spool:0}:
      {drive:4,op:8,mode:1,spool:1,cal:1,dest:'ArcCorp',eta:128,distance:208400000}
  };
  Object.assign(d, actions[id.slice(2)]);
  if(id==='v_inc_scan_focus_level') demoFocus++;
  if(id==='v_dec_scan_focus_level') demoFocus=Math.max(1,demoFocus-1);
  render();
}
function validRequest(req){
  if(!req || req.ship!==data.ship || req.scope!==shipProfile())return false;
  const item=control(req.code);
  return !!canPress(item) && item.id===req.id && (req.code!=='jump'||req.travelling===(data.drive===4));
}
function executeRequest(req) {
  if(!validRequest(req))return;
  const item=control(req.code);
  if(state==='demo') {
    simulate(item.id);
    const updated=control(req.code);
    notify(tr('Демо · ')+(updated.title===item.title?item.title+' · '+updated.sub:item.title));
  } else native.press(item.id,data.shipKey||'');
}
function perform(index,id) {
  const item=keys()[index];
  if(item?.id===id)requestControl(item);
}
$('buttons').onclick=e=>{
  if(displayRole==='instruments')return;
  const button=e.target.closest('button');
  if(!button)return;
  const index=Number(button.dataset.i), item=keys()[index];
  if(!canPress(item)||item.id!==button.dataset.id)return;
  requestControl(item);
};
function requestControl(item,voice=false){
  if(!canPress(item))return;
  const req={code:item.code,id:item.id,ship:data.ship,scope:shipProfile(),travelling:data.drive===4};
  if(item.guard || (voice && item.id==='v_retract_landing_system')) {
    pending=req;
    if(handsFree)pauseVoice();else endVoice(true);
    const prompts={
      v_power_set_thrusters_off:tr('Отключить двигатели?'),
      v_power_set_shields_off:tr('Отключить щиты?'),
      v_ifcs_vector_decoupling_on:tr('Перейти в Decoupled?'),
      v_open_all_doors:tr('Открыть все двери?'),
      v_unlock_all_doors:tr('Снять блокировку дверей?'),
      v_retract_landing_system:tr('Убрать шасси?'),
      v_toggle_qdrive_engagement:data.drive===4?tr('Прервать прыжок?'):tr('Начать прыжок?')
    };
    $('question').textContent=prompts[item.id]||tr('Активировать ')+controlNames[item.code].toLowerCase()+'?';
    $('warning').textContent=item.id==='v_open_all_doors'?tr('Проверьте, что открывать корабль безопасно. Команда действует сразу на все двери.'):item.guard||tr('Проверьте, что корабль уже в воздухе.');
    $('guard').showModal();
  } else executeRequest(req);
}
$('yes').onclick=()=>{
  $('guard').close();
  if(pending)executeRequest(pending);
  pending=null;
};
document.querySelectorAll('.x').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function select(i) {
  $('toast').hidden=true;
  page=i;
  if(page===3){
    const active=professions.findIndex(p=>p[1]===data.op);
    if(active>=0)job=active;
  }
  saveScreen();
  document.querySelector('main').scrollTop=0;
  render();
}
pages.forEach(([glyph,label],i)=>{
  let b=document.createElement('button');
  b.innerHTML=icon(glyph)+label;
  b.onclick=()=>select(i);
  document.querySelector('nav').append(b);
});
professions.forEach(([name],i)=>{
  let b=document.createElement('button');
  b.textContent=name;
  b.onclick=()=>{job=i;saveScreen();render();};
  $('tools').append(b);
});

function connectionSettings(){
  pauseVoice();
  const connected=['live','stale','connecting'].includes(state);
  $('live').hidden=!connected;
  $('liveText').textContent=(native?.desktop?native.connectionName():viaUsb?'USB':'Wi-Fi · '+$('ip').value)+' · '+
    (state==='connecting'?tr('Подключение…'):catalog?.size?tr('Доступно команд: ')+catalog.size:tr('Только показания'));
  $('pair').hidden=connected;
  $('demo').textContent=state==='demo'?tr('Начать демо заново'):tr('Перейти в демо');
  $('web').hidden=!!native;
  $('phrase').disabled=!native;
  $('web').textContent=tr('Браузер показывает демо. Подключение доступно в приложениях Android и Windows.');
  $('start').disabled=!native;
  if(!$('settings').open)$('settings').showModal();
}
$('link').onclick=connectionSettings;
$('settings').onclose=()=>{$('phrase').value='';};
$('writable').onchange=()=>{
  $('hint').textContent=$('writable').checked?tr('Включите Game Telemetry Actions на ПК. Одно действие на команду.'):
    tr('Только показания. Код хранится в памяти до отключения.');
};
function method(usb){
  viaUsb=usb;
  $('wifi').setAttribute('aria-pressed',String(!usb));
  $('usb').setAttribute('aria-pressed',String(usb));
  $('lanInfo').hidden=usb;
  $('ip').disabled=usb;
  $('usbInfo').hidden=!usb;
}
$('usb').onclick=()=>method(true);
$('wifi').onclick=()=>method(false);
function stop(reason=''){
  native?.disconnect();
  clearTimeout(timer);
  catalog=null; data={}; state='offline';
  $('phrase').value='';
  $('writable').checked=false;
  $('writable').onchange();
  $('error').textContent=reason;
  render();
}
$('disconnect').onclick=()=>{stop();connectionSettings();};
$('demo').onclick=()=>{
  stop();
  $('settings').close();
  state='demo'; data={...demoFrame}; job=0; demoFocus=2;
  select(page);
};
$('pair').onsubmit=e=>{
  e.preventDefault();
  if(!native)return;
  state='connecting'; data={}; catalog=null; $('error').textContent='';
  native.connect(viaUsb?'127.0.0.1':$('ip').value.trim(),$('phrase').value.trim(),$('writable').checked);
  $('phrase').value='';
  $('settings').close();render();
  timer=setTimeout(()=>{stop(tr('Нет кадров от игры. Проверьте соединение и настройки.'));connectionSettings();},9000);
};
window.feed=(event,value)=>{
  if(event==='cloudKey'){cloudSavedChanged(value);return;}
  if(event==='cloudFailed'){crewError('storage');return;}
  if(event==='crew'){crewEvent(value);return;}
  if(event==='uttered'){uttered(value);return;}
  if(event==='altitudeError'){voiceUnavailable();return;}
  if(event==='ready'&&native?.desktop){syncSend({op:'load'});return;}
  if(['syncLoad','syncFailed','sync'].includes(event)){syncEvent(event,value);return;}
  if(event==='result'||event==='error')value=tr(value);
  if(['micError','pcm','listening','voiceStart','retry'].includes(event)){audioMessage(event,value);return;}
  if(event==='mute'){endVoice(true,true);return;}
  if(event==='foreground'){window.crewPlan?.announcements.foreground(true);return;}
  if(event==='background'){
    window.crewPlan?.announcements.foreground(false);
    crewBackground();
    suspendLanding();
    endVoice(true,true);
    hideCode();
    if($('guard').open)$('guard').close();
    pending=null;
    $('phrase').value='';
    if(state!=='demo'){
      stop(tr('Подключитесь повторно после сворачивания'));
      if($('settings').open)connectionSettings();
    }
    return;
  }
  if(state==='demo'||state==='offline')return;
  if(event==='error') {stop(value);connectionSettings();return;}
  if(event==='result'){notify(value);if($('speaker').open)$('voiceInfo').textContent=value;return;}
  if(event==='catalog') {catalog=new Set(JSON.parse(value));}
  if(event==='frame'){
    clearTimeout(timer);
    lastFrame=performance.now();
    data=JSON.parse(value);
    data.note=tr(data.note);
    if(data.alerts)data.alerts=data.alerts.map(tr);
    state='live';
  }
  render();
  if($('settings').open)connectionSettings();
};
setInterval(()=>{
  if(state==='live' && performance.now()-lastFrame>=1500){
    state='stale';data={};render();
  }
},250);
window.back=()=>{
  if($('crewPrompt').open){crewDismiss();return true;}
  if($('speaker').open){$('speaker').close();return true;}
  if(window.crewPlan?.back())return true;
  if($('languages').open){if(savedLang)$('languages').close();return true;}
  for(const name of ['crewPrompt','syncDialog','guard','speaker','crewDialog','editor','diagnostics','settings']){
    if($(name).open){$(name).close();return true;}
  }
  if(handsFree){endVoice(true);return true;}
  if(page!==0){select(0);return true;}
  return false;
};
initLanguage();
initLayout();
initVoice();
initSync();
initLanding();
initCrew();
render();
