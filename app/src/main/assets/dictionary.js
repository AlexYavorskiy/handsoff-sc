'use strict';
// code, directed game action, accepted phrases for ru / en / de / zh-Hans.
const speechTable=[
  ["atc","atc_request",["вызови диспетчера","запроси посадку","запроси взлёт","диспетчер"],["call tower","request landing","request takeoff","call atc"],["tower rufen","landung anfragen","start anfragen"],["呼叫塔台","请求降落","请求起飞"]],
  ["cargo","atc_loading_area_request",["запроси погрузку","запроси зону погрузки"],["request loading area"],["ladezone anfragen"],["请求装货区"]],
  ["startup","flightready",["подготовь к полёту","запусти корабль"],["flight ready","start ship"],["flugbereit","schiff starten"],["准备起飞","启动飞船"]],
  ["gear","deploy_landing_system",["выпусти шасси","выпустить шасси","шасси вниз"],["gear down","lower landing gear"],["fahrwerk ausfahren"],["放下起落架"]],
  ["gear","retract_landing_system",["убери шасси","убрать шасси","шасси вверх"],["gear up","retract landing gear"],["fahrwerk einfahren"],["收起起落架"]],
  ["lights","lights_on",["включи фары","включить фары","включи свет"],["lights on","turn on lights","turn on the lights"],["licht an","licht einschalten"],["开灯","打开灯光"]],
  ["lights","lights_off",["выключи фары","выключить фары","выключи свет"],["lights off","turn off lights","turn off the lights"],["licht aus","licht ausschalten"],["关灯","关闭灯光"]],
  ["vtol","vtol_on",["включи вертикальную тягу"],["vertical thrust on"],["vertikalschub an"],["开启垂直推力"]],
  ["vtol","vtol_off",["выключи вертикальную тягу"],["vertical thrust off"],["vertikalschub aus"],["关闭垂直推力"]],
  ["ping","invoke_ping",["дай импульс","импульс","пинг"],["ping","send ping"],["impuls senden","ping"],["发送脉冲"]],
  ["open","open_all_doors",["открой двери","открой все двери"],["open doors","open all doors"],["türen öffnen","alle türen öffnen"],["打开舱门","打开所有舱门"]],
  ["close","close_all_doors",["закрой двери","закрой все двери"],["close doors","close all doors"],["türen schließen","alle türen schließen"],["关闭舱门","关闭所有舱门"]],
  ["locks","lock_all_doors",["запри двери","заблокируй двери"],["lock doors"],["türen verriegeln"],["锁定舱门"]],
  ["locks","unlock_all_doors",["отопри двери","разблокируй двери"],["unlock doors"],["türen entriegeln"],["解锁舱门"]],
  ["map","starmap",["открой карту","звёздная карта"],["open map","open star map"],["karte öffnen"],["打开星图"]],
  ["mode","master_mode_set_nav",["режим навигации"],["navigation mode"],["navigationsmodus"],["导航模式"]],
  ["mode","master_mode_set_scm",["боевой режим"],["combat mode"],["kampfmodus"],["战斗模式"]],
  ["alignment","set_quantum_mode",["квантовое наведение"],["quantum alignment"],["quantenausrichtung"],["量子对准"]],
  ["jump","toggle_qdrive_engagement",["начать прыжок","квантовый прыжок"],["start jump","quantum jump"],["sprung starten"],["开始跃迁"]],
  ["jump","toggle_qdrive_engagement",["прервать прыжок"],["abort jump","cancel jump"],["sprung abbrechen"],["取消跃迁"]],
  ["engines","power_set_thrusters_on",["включи двигатели"],["engines on"],["triebwerke an"],["开启引擎"]],
  ["engines","power_set_thrusters_off",["выключи двигатели"],["engines off"],["triebwerke aus"],["关闭引擎"]],
  ["shields","power_set_shields_on",["включи щиты"],["shields on"],["schilde an"],["开启护盾"]],
  ["shields","power_set_shields_off",["выключи щиты"],["shields off"],["schilde aus"],["关闭护盾"]],
  ["scanner","set_scan_mode",["режим сканирования"],["scan mode"],["scanmodus"],["扫描模式"]],
  ["scan","scanning_trigger_scan",["сканируй цель"],["scan target"],["ziel scannen"],["扫描目标"]],
  ["mining","set_mining_mode",["режим добычи"],["mining mode"],["bergbaumodus"],["采矿模式"]],
  ["salvage","set_salvage_mode",["режим утилизации"],["salvage mode"],["bergungsmodus"],["回收模式"]],
  ["flight","set_flight_mode",["режим полёта","вернись к полёту"],["flight mode"],["flugmodus"],["飞行模式"]],
  ["limit","ifcs_speed_limiter_on",["включи ограничитель"],["limiter on"],["begrenzer an"],["开启限速"]],
  ["limit","ifcs_speed_limiter_off",["выключи ограничитель"],["limiter off"],["begrenzer aus"],["关闭限速"]],
  ["gsafe","ifcs_gsafe_on",["включи защиту от перегрузок"],["gravity protection on"],["überlastschutz an"],["开启过载保护"]],
  ["gsafe","ifcs_gsafe_off",["выключи защиту от перегрузок"],["gravity protection off"],["überlastschutz aus"],["关闭过载保护"]],
  ["coupled","ifcs_vector_decoupling_off",["включи связанный режим"],["coupled mode"],["gekoppelter flug"],["耦合模式"]],
  ["coupled","ifcs_vector_decoupling_on",["включи свободный полёт"],["decoupled mode"],["freier flug"],["解耦模式"]],
  ["prox","ifcs_proximity_assist_on",["включи помощь при сближении"],["proximity assist on"],["näherungshilfe an"],["开启接近辅助"]],
  ["prox","ifcs_proximity_assist_off",["выключи помощь при сближении"],["proximity assist off"],["näherungshilfe aus"],["关闭接近辅助"]],
  ["focusLess","dec_scan_focus_level",["уменьши фокус"],["decrease focus"],["fokus verkleinern"],["减小焦距"]],
  ["focusMore","inc_scan_focus_level",["увеличь фокус"],["increase focus"],["fokus vergrößern"],["增大焦距"]],
  ["laser","toggle_mining_laser_type",["смени лазер"],["switch laser"],["laser wechseln"],["切换激光"]],
  ["module1","mining_use_consumable1",["модуль один"],["module one","module 1"],["modul eins","modul 1"],["模块一","模块1"]],
  ["module2","mining_use_consumable2",["модуль два"],["module two","module 2"],["modul zwei","modul 2"],["模块二","模块2"]],
  ["module3","mining_use_consumable3",["модуль три"],["module three","module 3"],["modul drei","modul 3"],["模块三","模块3"]],
  ["gimbal","salvage_reset_gimbal",["сбрось подвес"],["reset gimbal"],["aufhängung zurücksetzen"],["重置云台"]],
  ["leftHead","salvage_focus_left",["левая головка"],["left head"],["linker kopf"],["左侧回收头"]],
  ["bothHeads","salvage_focus_all_heads",["обе головки"],["both heads"],["beide köpfe"],["两个回收头"]],
  ["rightHead","salvage_focus_right",["правая головка"],["right head"],["rechter kopf"],["右侧回收头"]]
];
const wakeNames={ru:'Вектор',en:'Vector',de:'Vektor',zh:'向量'};
const wakeName=wakeNames[lang];
const commandsIn=language=>speechTable.map(([code,id,...names])=>[code,id,...names[['ru','en','de','zh'].indexOf(language)]]);
const phrases=commandsIn(lang);
function choicesFor(code){
  return phrases.filter(row=>code==='doors'?['open','close'].includes(row[0]):row[0]===code);
}
function aliases(entry){return entry?.spoken?.[lang] || [];}
function normalizeSpeech(text,language=lang){
  const words=text.normalize('NFKC').toLowerCase().replaceAll('ё','е')
    .replace(/[.,!?…:;«»"“”'—–，。！？、：；-]/gu,' ').replace(/\s+/gu,' ').trim();
  return language==='zh'?words.replaceAll(' ',''):words;
}
function stripWake(text,required,language=lang){
  const phrase=normalizeSpeech(text,language), prefix=normalizeSpeech(wakeNames[language],language)+(language==='zh'?'':' ');
  return phrase.startsWith(prefix)?phrase.slice(prefix.length).trim():required?'':phrase;
}
function customWords(book,key,language=lang){
  const list=[];
  sections.forEach((section,k)=>layout(book,key,k).forEach((item,index)=>{
    const rows=choicesFor(item.code);
    rows.forEach((row,i)=>{
      const s=item.spoken?.[language]?.[i];
      if(typeof s==='string' && s.trim())list.push({s,row,section,index});
    });
  }));
  return list;
}
function conflict(book,key,language=lang){
  const seen=new Set(commandsIn(language).flatMap(r=>r.slice(2).map(s=>normalizeSpeech(s,language))));
  for(const entry of customWords(book,key,language)){
    const phrase=stripWake(entry.s,false,language);
    if(!phrase || phrase===normalizeSpeech(wakeNames[language],language) || seen.has(phrase) ||
       !/^[\p{L}\p{M}\p{N} ]+$/u.test(phrase) || /(^| )(не|нет|don t|not|no|nicht|kein)( |$)|^(不要|别)/u.test(phrase))return entry;
    seen.add(phrase);
  }
  return null;
}
function matchSpeech(s,requireName=false){
  const word=stripWake(s,requireName);
  if(!word)return null;
  let row=phrases.find(r=>r.slice(2).some(v=>normalizeSpeech(v)===word));
  if(!row)row=customWords(profiles,shipProfile()).find(o=>stripWake(o.s,false)===word)?.row;
  return row?{code:row[0],id:'v_'+row[1],abort:row[0]==='jump' && row===choicesFor('jump')[1]}:null;
}
