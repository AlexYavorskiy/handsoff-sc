'use strict';
// A slot points to a control, never a concrete on/off command. Its direction is resolved on each frame.
const templates = [
  ['atc','gear','vtol','startup','lights','ping','cargo','doors','mode'],
  ['engines','shields','limit','gsafe','coupled','prox','open','close','locks'],
  ['map','mode','alignment','flight','ping','jump'],
  ['scanner','ping','flight','focusLess','scan','focusMore'],
  ['mining','laser','flight','module1','module2','module3'],
  ['salvage','gimbal','flight','leftHead','bothHeads','rightHead']
];
const controlNames={
  atc:tr('Диспетчер'),gear:tr('Шасси'),vtol:'VTOL',startup:tr('Запуск'),lights:tr('Фары'),ping:tr('Импульс'),
  cargo:tr('Погрузка'),doors:tr('Все двери'),mode:tr('Режим NAV / SCM'),engines:tr('Двигатели'),shields:tr('Генераторы щитов'),
  limit:tr('Лимитер'),gsafe:'G-Safe',coupled:'Coupled',prox:tr('Сближение'),open:tr('Открыть двери'),close:tr('Закрыть двери'),
  locks:tr('Замки'),map:tr('Звёздная карта'),alignment:tr('Наведение'),flight:tr('Режим полёта'),jump:tr('Квантовый прыжок'),
  scanner:tr('Сканер'),focusLess:tr('Уменьшить фокус'),scan:tr('Сканировать'),focusMore:tr('Увеличить фокус'),
  mining:tr('Добыча'),laser:tr('Тип лазера'),module1:tr('Модуль 1'),module2:tr('Модуль 2'),module3:tr('Модуль 3'),
  salvage:tr('Сальваж'),gimbal:tr('Сброс подвеса'),leftHead:tr('Левая головка'),bothHeads:tr('Обе головки'),rightHead:tr('Правая головка')
};
const sections=[tr('Полёт'),tr('Системы'),tr('Квант'),tr('Сканер'),tr('Добыча'),tr('Сальваж')];
const demoShips={'demo:titan':'Aegis Avenger Titan','demo:prospector':'MISC Prospector','demo:vulture':'Drake Vulture'};
const demoStats={server:23.6,ping:57,loss:0.2,hitches:3,min:31.2,max:66.5,shard:tr('EU · Демо'),fps:84,frame:11.9,main:7.8,render:6.1,gpu:9.4,vram:7380,budget:10240,incoming:780000,outgoing:84000};
const escapeText=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const storageKey='vektor.controls.2';
let profiles={}, activeScope='', draft, slot=0;
function shipProfile(){
  return data.shipKey || (data.ship?'name:'+data.ship:'');
}
function savedLayouts(){
  try{
    const value=JSON.parse(native?.readProfiles ? native.readProfiles() : localStorage.getItem(storageKey)||'{}');
    return value && typeof value==='object' && !Array.isArray(value)?value:{};
  }catch{return {};}
}
function defaults(ship,section){
  const row=templates[section].slice();
  if(section===0) {
    if(/prospector|mole|golem/i.test(ship))row[6]='mining';
    else if(/vulture|reclaimer/i.test(ship))row[6]='salvage';
  }
  return row.map(code=>({code,label:''}));
}
function layout(book,ship,section) {
  const saved=book[ship]?.[section];
  if(!Array.isArray(saved)||saved.length!==templates[section].length||
    !saved.every(x=>x && (x.code===''||Object.hasOwn(controlNames,x.code))&&typeof x.label==='string'))
    return defaults(ship,section);
  return saved;
}
function control(code,cache={}) {
  if(!code)return {id:null,icon:null,title:'',sub:'',kind:'empty',code:''};
  const group=templates.findIndex(list=>list.includes(code));
  if(group===-1)return control('');
  const list=cache[group] ||= fixedKeys(Math.min(group,3),group-3);
  return {...list[templates[group].indexOf(code)],code};
}
function currentSection(){return page===4?0:page===3?3+job:page;}
function keys(){
  const cache={};
  return layout(profiles,shipProfile(),currentSection()).map(({code,label})=>{
    const item=control(code,cache);
    if(label)item.title=label;
    return item;
  });
}
function storeLayouts(book){
  const json=JSON.stringify(book);
  try{
    if(native?.saveProfiles)return native.saveProfiles(json);
    localStorage.setItem(storageKey,json);
    return true;
  }catch{return false;}
}
function replacement(row,index,code){
  const other=row.findIndex(x=>x.code===code);
  if(other===index)return;
  if(code && other>=0)[row[index],row[other]]=[row[other],row[index]];
  else row[index]={code,label:''};
}
function editorRow(){
  const key=$('scope').value, section=Number($('section').value);
  if(!draft[key])draft[key]={};
  const row=layout(draft,key,section);
  draft[key][section]=row;
  return row;
}
let editingVoice=false;
function editorMode(voice){
  editingVoice=voice;
  $('editKey').setAttribute('aria-pressed',String(!voice));
  $('editVoice').setAttribute('aria-pressed',String(voice));
  $('keyFields').hidden=voice;
  $('voiceFields').hidden=!voice;
  drawEditor();
}
function editSpeech(entry){
  const area=$('voiceFields');
  area.innerHTML='';
  const title=document.createElement('b');
  title.textContent=entry.label||controlNames[entry.code]||tr('Пусто');
  area.append(title);
  const variants=choicesFor(entry.code);
  variants.forEach((row,i)=>{
    const label=document.createElement('label');
    label.textContent=row[2];
    const input=document.createElement('input');
    input.type='text';input.autocomplete='off';input.maxLength=54;
    input.placeholder=tr('Своя фраза');
    input.value=aliases(entry)[i]||'';
    input.oninput=()=>{
      entry.spoken??={};
      entry.spoken[lang]??=[];
      entry.spoken[lang][i]=input.value.trim();
      updateHint(entry);
    };
    label.append(input);area.append(label);
  });
}
function updateHint(entry){
  const hint=$('editorHint');
  hint.classList.remove('error');
  hint.textContent=!editingVoice?tr('Выберите ячейку и действие. Занятые кнопки меняются местами.'):
    !entry.code?tr('Сначала назначьте действие.'):tr('Одна фраза на действие, без обращения. Пример')+' · '+wakeName+', '+(aliases(entry)[0]||choicesFor(entry.code)[0][2]);
}
function drawEditor(){
  const row=editorRow();
  if(slot>=row.length)slot=0;
  $('slots').innerHTML=row.map((item,i)=>{
    const glyph=control(item.code).icon;
    return '<button class="'+(aliases(item).some(Boolean)?'custom':'')+'" data-slot="'+i+'" aria-pressed="'+(i===slot)+'">'+
      (glyph?icon(glyph):'+')+'<span>'+escapeText(item.label||controlNames[item.code]||tr('Пусто'))+'</span></button>';
  }).join('');
  editSpeech(row[slot]);
  updateHint(row[slot]);
  $('assignment').value=row[slot].code;
  $('slotLabel').textContent=tr('Ячейка ')+(slot+1)+tr(' · Действие');
  $('caption').value=row[slot].label;
  $('caption').disabled=!row[slot].code;
  $('caption').placeholder=controlNames[row[slot].code]||tr('Пусто');
}
function openEditor(){
  if(!shipProfile()){notify(tr('Выберите демо или сядьте в корабль'));return;}
  pauseVoice();
  draft=JSON.parse(JSON.stringify(profiles));slot=0;
  $('scope').innerHTML='';
  if(state==='demo'){
    for(const [id,title] of Object.entries(demoShips))$('scope').append(new Option(title,id));
  } else {
    $('scope').append(new Option(data.ship||shipProfile(),shipProfile()));
    for(const key of Object.keys(profiles)){
      if(!key.startsWith('demo:') && key!==shipProfile())$('scope').append(new Option(key.replace(/^(class|name):/,''),key));
    }
  }
  $('scopeLabel').textContent=state==='demo'?tr('Корабль в демо'):tr('Профиль корабля');
  $('scope').value=shipProfile();
  $('section').value=String(currentSection());
  editorMode(false);
  $('editor').showModal();
}
function profileChanged(){
  const id=shipProfile();
  if(id===activeScope)return;
  activeScope=id;
  if($('editor').open)$('editor').close();
  if($('guard').open)$('guard').close();
  pending=null;
  if(!crewVoiceOnly||!crew?.online)endVoice(true);
  if(state==='live' && id)notify(profiles[id]?tr('Загружен профиль · ')+data.ship:tr('Базовая раскладка · ')+data.ship);
}
function initLayout(){
  profiles=savedLayouts();
  activeScope=shipProfile();
  $('edit').onclick=openEditor;
  $('editKey').onclick=()=>editorMode(false);
  $('editVoice').onclick=()=>editorMode(true);
  sections.forEach((s,i)=>$('section').append(new Option(s,i)));
  $('assignment').append(new Option(tr('Пустая ячейка'),''));
  const seen=new Set();
  templates.forEach((list,k)=>{
    const group=document.createElement('optgroup');
    group.label=sections[k];
    for(const code of list)if(!seen.has(code)){
      group.append(new Option(controlNames[code],code));seen.add(code);
    }
    $('assignment').append(group);
  });
  $('slots').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    slot=Number(b.dataset.slot);drawEditor();
  };
  $('assignment').onchange=()=>{
    replacement(editorRow(),slot,$('assignment').value);drawEditor();
  };
  $('caption').oninput=()=>{
    const entry=editorRow()[slot];
    entry.label=$('caption').value.trim().slice(0,14);
    $('slots').children[slot].querySelector('span').textContent=entry.label||controlNames[entry.code];
  };
  $('scope').onchange=$('section').onchange=()=>{slot=0;drawEditor();};
  $('resetPage').onclick=()=>{
    const key=$('scope').value,section=Number($('section').value);
    draft[key][section]=defaults(key,section);slot=0;drawEditor();
  };
  $('savePage').onclick=()=>{
    for(const id of Object.keys(draft)){
      const problem=conflict(draft,id);
      if(!problem)continue;
      $('scope').value=id;
      $('section').value=String(sections.indexOf(problem.section));
      slot=problem.index;
      editorMode(true);
      $('editorHint').classList.add('error');
      $('editorHint').textContent=tr('Фраза занята или недопустима')+' · '+problem.s;
      $('voiceFields').scrollIntoView?.({block:'center'});
      return;
    }
    if(!storeLayouts(draft)){
      $('editorHint').textContent=tr('Не удалось сохранить. Проверьте свободное место и доступ к локальному хранилищу.');
      return;
    }
    const key=$('scope').value;
    profiles=draft;
    $('editor').close();
    if(state==='demo') {
      if(key!==shipProfile())data={...demoFrame,ship:demoShips[key],shipKey:key};
      const index=Number($('section').value);
      page=page===4&&index===0?4:Math.min(index,3);job=Math.max(0,index-3);
      saveScreen();
    }
    render();profilesEdited();notify(tr('Раскладка сохранена'));
  };
  $('stats').onclick=()=>{ $('diagnostics').showModal();drawStats(); };
}

let lastStats='';
function drawStats(){
  const d=data.debug;
  const n=(v,digits=1)=>Number.isFinite(v)?v.toLocaleString(locale,{maximumFractionDigits:digits}):'—';
  $('rate').textContent=n(d?.server);
  if(!$('diagnostics').open)return;
  const signature=JSON.stringify([state,d]);
  if(signature===lastStats)return;
  lastStats=signature;
  if(!d){
    $('metrics').innerHTML='<p>'+(state!=='live'?tr('Подключитесь к игре для получения данных.'):
      tr('В игре откройте Options → Comms, FOIP, VR &amp; Head Tracking. Включите Game Telemetry Debug Info.'))+'</p>';
    return;
  }
  const stat=(label,value,unit='')=>'<div><small>'+label+'</small><b>'+value+'</b> '+unit+'</div>';
  const list=(name,rows)=>'<section><h3>'+name+'</h3>'+rows.map(([t,v,s])=>
    '<div class="row"><span>'+t+'</span><b>'+n(v,2)+(v==null?'':' '+s)+'</b></div>').join('')+'</section>';
  const shard=[d.shard,d.shardId].filter(Boolean).map(escapeText).join(' · ');
  $('metrics').innerHTML='<div class="metricTop">'+stat(tr('Сервер'),n(d.server),'FPS')+stat(tr('Клиент'),n(d.fps),'FPS')+
    stat(tr('Пинг'),n(d.ping),tr('мс'))+stat(tr('Потери'),n(d.loss,2),'%')+'</div>'+
    '<small class="shard">'+(shard||tr('Шард неизвестен'))+(d.server==null?tr(' · Сервер ещё не прислал показатели'):'')+'</small>'+
    '<div class="metricGrid">'+list(tr('Сервер и сеть'),[
      [tr('Мин. кадр'),d.min,tr('мс')],[tr('Макс. кадр'),d.max,tr('мс')],[tr('Долгие кадры'),d.hitches,''],
      [tr('Входящий'),d.incoming==null?null:d.incoming/1000,tr('кбит/с')],[tr('Исходящий'),d.outgoing==null?null:d.outgoing/1000,tr('кбит/с')]])+
    list(tr('Игровой ПК'),[[tr('Кадр'),d.frame,tr('мс')],[tr('Главный поток'),d.main,tr('мс')],[tr('Рендер'),d.render,tr('мс')],['GPU',d.gpu,tr('мс')],
      [tr('Видеопамять'),d.vram,tr('МиБ')],[tr('Бюджет VRAM'),d.budget,tr('МиБ')]])+'</div>'+
    '<small>'+(state==='demo'?tr('Демонстрационные значения'):tr('Обновление примерно раз в секунду. Пинг от игрового ПК до сервера.'))+'</small>';
}
