// Local navigation queries and explicit, player-authored position reports.
// Bundled in both app builds. The room server never receives a game frame.
const navLines={
  take:['Принимаю эвакуацию','Accept evacuation','Evakuierung übernehmen','接受撤离'],
  release:['Отменить вылет','Cancel rescue','Einsatz abgeben','取消出动'],
  arrive:['Прибыл на помощь','Arrived for rescue','Am Einsatzort','救援已抵达'],
  multiple:['Несколько вызовов. Повторите команду с позывным или местом.','Several calls. Repeat with a call sign or location.','Mehrere Notrufe. Rufzeichen oder Ort nennen.','有多个求救，请在命令中说明呼号或地点。'],
  noRescue:['Нет подходящего вызова. Проверьте карту.','No matching call. Check the map.','Kein passender Notruf. Karte prüfen.','无匹配的求救，请查看星图。'],
  confirmRescue:['Подтвердите или отмените.','Confirm or cancel.','Bestätigen oder abbrechen.','请确认或取消。'],
  rescueTaken:['Вызов принят.','SOS accepted.','SOS übernommen.','已接受求救。'],
  rescueReleased:['Вылет отменён.','Rescue cancelled.','Einsatz abgegeben.','已取消出动。'],
  rescueChanged:['Вызов изменился. Проверьте карту.','Call changed. Check the map.','Notruf geändert. Karte prüfen.','求救已更新，请查看星图。'],
  where:['Где я?','Where am I?','Wo bin ich?','我在哪里？'],
  target:['Куда мы летим?','Where are we going?','Wohin fliegen wir?','我们飞往哪里？'],
  left:['Сколько осталось?','How much longer?','Wie lange noch?','还要多久？'],
  team:['Где экипаж?','Where is the crew?','Wo ist die Crew?','船员在哪里？'],
  help:['Кому нужна помощь?','Who needs help?','Wer braucht Hilfe?','谁需要帮助？'],
  position:['Доложить позицию','Report position','Position melden','报告位置'],
  say:['Скажите «подтверждаю» и название места.','Say confirm and the place name.','Sagen Sie bestätigen und den Ortsnamen.','请说确认和地点名称。'],
  wrong:['Место не совпало. Повторите подтверждение с названием.','Place did not match. Repeat with the name.','Ort stimmt nicht überein. Mit Namen wiederholen.','地点不符，请再说一次地点名称。'],
  changed:['Локация изменилась или недоступна. Доклад отменён.','Location changed or unavailable. Report cancelled.','Ort geändert oder nicht verfügbar. Meldung abgebrochen.','位置已变或不可用，已取消报告。'],
  cancelled:['Доклад отменён.','Report cancelled.','Meldung abgebrochen.','已取消报告。'],
  timeout:['Время вышло. Доклад не отправлен.','Time expired. Report not sent.','Zeit abgelaufen. Meldung nicht gesendet.','已超时，报告未发送。'],
  failed:['Доклад не отправлен. Повторите запрос.','Report not sent. Try again.','Meldung nicht gesendet. Bitte erneut versuchen.','未能发送报告，请重试。'],
  unknown:['Место не найдено на карте.','Location not on the chart.','Ort nicht auf der Karte.','星图中没有这个地点。'],
  enable:['Для доклада включите режим «Без рук».','Enable hands-free to report.','Zum Melden Freisprechmodus aktivieren.','请开启免提模式以报告位置。'],
  sample:['Демо. Доклад не отправлен.','Demo. Report not sent.','Demo. Meldung nicht gesendet.','演示模式，未发送报告。'],
  noTarget:['Цель прыжка неизвестна.','Jump target unknown.','Sprungziel unbekannt.','跃迁目标未知。'],
  noTrip:['Игра не передала остаток пути или время.','No remaining distance or time available.','Reststrecke und Restzeit unbekannt.','暂无剩余距离或时间。'],
  last:['Последние доклады','Latest reports','Letzte Meldungen','最新报告'],
  none:['От других участников докладов нет.','No reports from other members.','Keine Meldungen von anderen Mitgliedern.','其他成员暂无报告。'],
  clear:['Активных запросов помощи нет.','No active calls for help.','Keine aktiven Hilferufe.','暂无求救。'],
  old:['Устаревший доклад','Stale report','Veraltete Meldung','报告已过时'],
  back:['назад','ago','zuvor','前'],
  code:['Код','Code','Code','代码'],
  units:[['метр','метра','метров'],['meter','meters'],['Meter','Meter'],['米','米']],
  km:[['километр','километра','километров'],['kilometer','kilometers'],['Kilometer','Kilometer'],['公里','公里']],
  hours:[['час','часа','часов'],['hour','hours'],['Stunde','Stunden'],['小时','小时']],
  minutes:[['минута','минуты','минут'],['minute','minutes'],['Minute','Minuten'],['分钟','分钟']],
  seconds:[['секунда','секунды','секунд'],['second','seconds'],['Sekunde','Sekunden'],['秒','秒']]
};
const phraseFor=key=>navLines[key][available.indexOf(lang)];
const ruPlaces={
  sta:'Стэнтон',hur:'Хёрстон',ari:'Ариал',abe:'Абердин',mag:'Магда',ita:'Ита',lor:'Лорвиль',eve:'Эверус Харбор',
  cru:'Крусейдер',cel:'Селлин',day:'Деймар',yel:'Йела',grim:'Грим Хекс',ori:'Орисон',ser:'Серафим',arc:'Арк Корп',
  lyr:'Лирия',wal:'Вала',a18:'Зона восемнадцать',bai:'Байджини Поинт',mic:'Микротек',cal:'Каллиопа',cli:'Клио',
  eut:'Эвтерпа',new:'Нью Бэббидж',tre:'Порт Тресслер',py:'Пайро',py1:'Пайро один',mon:'Монокс',chk:'Чекмейт',
  blo:'Блум',py5:'Пайро пять',ign:'Игнис',vat:'Ватра',adi:'Адир',fai:'Файро',fue:'Фуэго',vuu:'Вуур',
  py4:'Пайро четыре',ter:'Терминус',rui:'Руин',nyx:'Никс',ny1:'Никс один',delsta:'Станция Дельта',
  gla:'Кольцо Гласием',del:'Деламар',lev:'Левски',kee:'Пояс Кигера',psa:'Станция Альфа',psl:'Станция Лямбда',pst:'Станция Тета'
};
const spokenPlace=p=>lang==='ru'&&ruPlaces[p.id]||p.name;
const joinWords=()=>lang==='zh'?'':' ';
const crewLine=line=>crewWords[lang][0]+(lang==='zh'?'，':', ')+line;
function localQuestions(){return ['where','target','left'].map(phraseFor).join(' · ');}
function navExamples(){
  return [crewLine(phraseFor('position')),crewPhrase('confirm')+joinWords()+spokenPlace(crewAtlas.get('day')),
    localQuestions(),phraseFor('team'),phraseFor('help'),crewLine(phraseFor('take')),
    crewLine(phraseFor('take')+joinWords()+spokenPlace(crewAtlas.get('lev'))),crewLine(phraseFor('arrive')),crewLine(phraseFor('release'))];
}
function measure(n,key){
  const words=phraseFor(key),last=n%10;
  const form=lang==='ru'?(n%100>=11&&n%100<=14?2:last===1?0:last>=2&&last<=4?1:2):n===1?0:1;
  return n+joinWords()+words[form];
}
function travelLeft(){
  const parts=[];
  if(Number.isFinite(data.distance)&&data.distance>=0){
    parts.push(data.distance<1000?measure(Math.round(data.distance),'units'):measure(Math.round(data.distance/1000),'km'));
  }
  if(Number.isFinite(data.eta)&&data.eta>=0){
    const sec=Math.round(data.eta),hr=Math.floor(sec/3600),min=Math.floor(sec/60)%60;
    if(hr)parts.push(measure(hr,'hours'));
    if(min)parts.push(measure(min,'minutes'));
    if(sec%60||!sec)parts.push(measure(sec%60,'seconds'));
  }
  return parts.join(', ')||phraseFor('noTrip');
}
function liveFix(){return state==='live'&&performance.now()-lastFrame<1500;}
const position=()=>liveFix()?crewAtlas.locate(data.location):null;
function readLocation(p){
  const region=crewAtlas.path(p).map(spokenPlace).join(', ');
  return region+'. '+phraseFor('code')+' '+p.code+'.';
}
function localAnswer(action){
  const demo=state==='demo';
  if(!demo&&!liveFix())return word('navOffline');
  if(action==='where'){
    if(demo)return word('navDemo')+'. '+readLocation(crewAtlas.get('day'));
    const p=position();
    if(p){
      const last=data.location?.at(-1);
      const detail=last?.name&&!crewAtlas.match(last.name)&&!crewAtlas.match(last.id)?last.name:'';
      return readLocation(p)+(detail?' '+detail:'');
    }
    return data.location?.map(l=>l.name).filter(Boolean).join(', ')||word('navUnknown');
  }
  if(action==='target'){
    const p=demo?crewAtlas.get('grim'):crewAtlas.match(data.dest)||crewAtlas.match(data.destId);
    if(!p&&!data.dest)return phraseFor('noTarget');
    return (demo?word('navDemo')+'. ':'')+word('navTarget')+'. '+(p?spokenPlace(p):data.dest);
  }
  return travelLeft();
}
function connectedMap(){return !!(crew?.online&&crew.cloud&&crewBoard&&bulletin);}
function freshReports(){
  const time=bulletin.clock+Date.now()-bulletin.received;
  return bulletin.reports.filter(r=>r.at<=time+1000&&time-r.at<crewAtlas.ttlMs);
}
function crewSummary(help){
  if(!crew?.online||!crewBoard)return word('navRoom');
  const reports=connectedMap()?freshReports():[];
  if(!help&&!connectedMap())return word('navRoom');
  const lines=[],seen=new Set();
  for(const r of reports){
    const p=crewAtlas.get(r.place),person=crewPerson(r.id);
    if(!p||!person||r.id===crewBoard.me||(help&&r.status!=='sos'))continue;
    const age=Math.max(0,bulletin.clock+Date.now()-bulletin.received-r.at);
    if(r.helper){
      lines.push(dispatchLine(r)+(age>=crewAtlas.freshMs?' '+phraseFor('old'):''));
      seen.add(r.id);continue;
    }
    const status=word(({at:'navAt',bound:'navBound',sos:'navSos'})[r.status]);
    const time=age<60000?word('navNow'):measure(Math.floor(age/60000),'minutes')+' '+phraseFor('back');
    lines.push([person.name,status,spokenPlace(p),time,age>=crewAtlas.freshMs?phraseFor('old'):'',
      person.online?'':word('offline')].filter(Boolean).join(', '));
    seen.add(r.id);
  }
  if(help)for(const o of crewBoard.orders){
    if(o.action!=='assist'||o.author===crewBoard.me||seen.has(o.author)||
      !o.replies.some(r=>r.id===crewBoard.me&&['sent','accepted'].includes(r.state)))continue;
    const person=crewPerson(o.author);
    if(person){lines.push(person.name+', '+tr(taskNames.assist));seen.add(o.author);}
  }
  if(!lines.length)return phraseFor(help?'clear':'none');
  return (help?'':phraseFor('last')+'. ')+lines.join('. ')+'.';
}
function missingVoice(){return tr('Нет локального голоса. Установите голос для языка приложения в настройках устройства.');}
function answer(text){
  notice(text);
  readAnswer(text,ok=>{if(!ok)notice(text+' '+missingVoice());});
  return true;
}
function previousReport(){return freshReports().find(r=>r.id===crewBoard.me)?.at||0;}
function namedValid(p){
  return handsFree&&connectedMap()&&p.session===crew.id&&p.named===position()?.id&&
    p.previous===previousReport()&&performance.now()<p.until;
}
function stopNamed(reason){
  crewDismiss();
  return answer(phraseFor(reason));
}
function checkNamedReport(){
  const p=crewPending;
  if(p?.named&&!namedValid(p))stopNamed(performance.now()>=p.until?'timeout':'changed');
}
function startNamed(continuous){
  if(!connectedMap())return answer(word('navRoom'));
  if(!handsFree||!continuous)return answer(phraseFor('enable'));
  if(state==='demo')return answer(phraseFor('sample'));
  if(!liveFix())return answer(word('navOffline'));
  if(crew.awaiting||crew.spokenReport)return answer(tr(crewErrors.busy));
  const current=position();
  if(!current)return answer(data.location?.length?phraseFor('unknown'):word('navUnknown'));
  // No report packet exists until the second, explicit utterance. This local
  // id can veto a mismatch but cannot supply the place field to the sender.
  const p=crewPending={q:{op:'namePlace'},session:crew.id,named:current.id,previous:previousReport(),until:Infinity};
  const example=crewPhrase('confirm')+joinWords()+spokenPlace(current);
  $('crewQuestion').textContent=crewAtlas.path(current).map(n=>n.name).join(' › ')+'  ·  #'+current.code;
  $('crewYes').hidden=true;
  $('crewConfirmHint').textContent=phraseFor('say')+'\n'+example;
  $('crewPrompt').showModal();
  readAnswer(readLocation(current)+' '+phraseFor('say'),ok=>{
    if(crewPending!==p)return;
    if(!namedValid(p))return stopNamed('changed');
    if(!ok){crewDismiss();notice(missingVoice());return;}
    $('crewConfirmHint').textContent=example+'\n'+crewPhrase('abort')+'  ·  '+tr('Подтвердите в течение 15 секунд.');
    p.until=performance.now()+15000;
    p.timer=setTimeout(()=>{if(crewPending===p)stopNamed('timeout');},15000);
  });
  return true;
}
function finishNamed(phrase,continuous){
  const p=crewPending;
  if(!continuous||!handsFree||p.until===Infinity)return true;
  if(phrase===normalizeSpeech(crewWords[lang][crewActions.indexOf('abort')])||lang==='ru'&&phrase==='отменить')return stopNamed('cancelled');
  if(!namedValid(p))return stopNamed(performance.now()>=p.until?'timeout':'changed');
  const confirm=normalizeSpeech(crewWords[lang][crewActions.indexOf('confirm')]);
  if(phrase!==confirm&&!phrase.startsWith(confirm+joinWords()))return true;
  const spoken=phrase.slice(confirm.length).trim();
  const named=crewAtlas.match(spoken);
  if(!named||named.id!==p.named){
    $('crewConfirmHint').textContent=phraseFor('wrong')+'\n'+crewPhrase('confirm')+joinWords()+spokenPlace(crewAtlas.get(p.named));
    readAnswer(phraseFor('wrong'));
    return true;
  }
  crewDismiss();
  const sent=cloudSend({op:'report',place:named.id,status:'at',previous:p.previous});
  if(!sent)return answer(phraseFor('failed'));
  crew.spokenReport=true;
  return true;
}
// A voice confirmation is bound to the exact SOS and assignment revision shown.
function rescueValid(q){
  if(!connectedMap())return false;
  const list=freshReports(),entry=list.find(r=>r.id===q.to&&r.at===q.at&&(r.rev||0)===q.rev);
  return crewAtlas.canRescue(q.act,entry,crewBoard.me,list);
}
function dispatchLine(entry){
  const sender=crewPerson(entry.id)?.name,helper=crewPerson(entry.helper)?.name;
  const place=spokenPlace(crewAtlas.get(entry.place));
  if(!helper)return sender+'. '+word('navNeed')+'. '+place+'.';
  return helper+'. '+word(entry.arrived?'navArrived':'navFlying')+'. '+sender+'. '+place+'.';
}
function spokenCallSign(name){
  const key=crewAtlas.fold(name);
  if(lang!=='ru')return key;
  // A Russian ASR transcript often renders a Latin call sign in Cyrillic.
  const letters='абвгдежзийклмнопрстуфхцчшщъыьэюя';
  const sounds=['a','b','v','g','d','e','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya'];
  return [...key].map(ch=>sounds[letters.indexOf(ch)]??ch).join('');
}
function rescueVoice(phrase,continuous){
  const take=[phraseFor('take'),...lang==='ru'?['принимает эвакуацию','принимаю запрос на эвакуацию','принять эвакуацию','беру эвакуацию','принял эвакуацию']:[]]
    .map(x=>normalizeSpeech(x)).find(x=>phrase===x||phrase.startsWith(x+joinWords()));
  const act=take?'take':['release','arrive'].find(a=>phrase===normalizeSpeech(phraseFor(a)));
  if(!act)return false;
  if(!connectedMap())return answer(word('navRoom'));
  if(crew.awaiting)return answer(tr(crewErrors.busy));
  const list=freshReports(),me=crewBoard.me;
  let candidates=list.filter(r=>crewAtlas.canRescue(act,r,me,list));
  const suffix=take?phrase.slice(take.length).trim():'';
  if(suffix){
    const where=lang==='ru'?suffix.replace(/^(?:на|с|у|в) /u,''):suffix;
    const prefix={ru:'позиция ',en:'position ',de:'position ',zh:'位置'}[lang];
    const location=crewAtlas.parse(prefix+where,lang)?.place;
    const callSign=spokenCallSign(suffix);
    const named=list.filter(r=>r.status==='sos'&&r.id!==me&&
      (r.place===location||callSign&&spokenCallSign(crewPerson(r.id)?.name)===callSign));
    if(named.length>1)return answer(phraseFor('multiple'));
    candidates=candidates.filter(r=>named.includes(r));
  }
  if(!candidates.length)return answer(phraseFor('noRescue'));
  if(candidates.length!==1)return answer(phraseFor('multiple'));
  const r=candidates[0],name=crewPerson(r.id)?.name,p=crewAtlas.get(r.place);
  const title=word({take:'navTake',release:'navRelease',arrive:'navArrive'}[act]);
  const stale=bulletin.clock+Date.now()-bulletin.received-r.at>=crewAtlas.freshMs;
  const note=(stale?word('navOld')+' · ':'')+name+' · '+crewAtlas.path(p).map(n=>n.name).join(' › ');
  crewAsk(crewAtlas.rescueCommand(act,r),title+' · '+note,true);
  if(continuous&&crewPending?.q.op==='rescue'){
    const pending=crewPending;
    clearTimeout(pending.timer);
    pending.until=Infinity;
    readAnswer(title+'. '+(stale?word('navOld')+'. ':'')+name+'. '+spokenPlace(p)+'. '+phraseFor('confirmRescue'),()=>{
      if(crewPending!==pending)return;
      pending.until=performance.now()+15000;
      pending.timer=setTimeout(()=>{if(crewPending===pending)crewDismiss();},15000);
    });
  }
  return true;
}
function navigationQuery(raw,continuous){
  if(crewPending&&!crewPending.named)return false;
  const text=normalizeSpeech(raw),prefix=normalizeSpeech(crewWords[lang][0])+joinWords();
  const addressed=text.startsWith(prefix),phrase=addressed?text.slice(prefix.length):text;
  if(crewPending?.named)return finishNamed(phrase,continuous);
  if(addressed&&rescueVoice(phrase,continuous))return true;
  if(addressed&&phrase===normalizeSpeech(phraseFor('position')))return startNamed(continuous);
  for(const key of ['where','target','left','team','help']){
    if(phrase!==normalizeSpeech(phraseFor(key)))continue;
    return answer(key==='team'||key==='help'?crewSummary(key==='help'):localAnswer(key));
  }
  return false;
}
