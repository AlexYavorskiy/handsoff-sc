'use strict';
let handsFree=false;
function statusBadge(label,live=false){
  const button=$('talk');
  $('voiceBadge').textContent=label;
  $('voiceBadge').hidden=$('mute').hidden=!handsFree;
  button.setAttribute('aria-pressed',String(handsFree));
  $('crewVoice').setAttribute('aria-pressed',String(handsFree));
  $('crewVoice').textContent=handsFree?tr('Остановить')+' · '+label:tr('Голос');
  button.classList.toggle('listening',live);
  button.title=handsFree?label+' · '+tr('Остановить'):tr('Голосовые команды');
  button.setAttribute('aria-label',button.title);
  if(native?.indicator)native.indicator(handsFree,handsFree?button.title:'');
}
function promptVoice(short,full,live=false){
  statusBadge(short,live);
  $('voiceInfo').textContent=full;
}
function voiceBlocked(){
  return crewVoiceOnly?!crew?.online:disabled()&&!crew?.online;
}
function suspended(){
  return ['settings','guard','editor','languages'].some(id=>$(id).open);
}
function pauseVoice(){
  if(!handsFree)return;
  finishCapture();
  if(!asrReady)unload();
  statusBadge(tr('Пауза'));
}
function resumeVoice(){
  if(handsFree&&!recording&&!suspended()&&!voiceBlocked())beginVoice();
}
let engine=null, asrReady=false, recording=null, serial=0, expireVoice, voiceLimit, nextListen;
function unload(){
  engine?.terminate();
  engine=null;asrReady=false;
}
function finishCapture(){
  clearTimeout(nextListen);clearTimeout(voiceLimit);clearTimeout(expireVoice);
  if(recording)native?.cancelVoice?.();
  recording=null;
  $('record').textContent=tr('Сказать команду');
  $('talk').classList.remove('listening');
}
function endVoice(close=false,release=false){
  handsFree=false;
  if(close)crewVoiceOnly=false;
  finishCapture();
  statusBadge('');
  if(close && $('speaker').open)$('speaker').close();
  if(release || !asrReady)unload();
  else expireVoice=setTimeout(unload,90000);
}
function reportMic(message) {
  if(handsFree)notify(message);
  endVoice(false,true);
  $('voiceInfo').textContent=message;
}
function nextPhrase() {
  if(handsFree&&!suspended())nextListen=setTimeout(resumeVoice,120);
}
function recognize(text,continuous){
  if(crewSpeech(text,continuous))return;
  const decoded=matchSpeech(text,continuous);
  if(!decoded){
    if(!continuous)$('voiceInfo').textContent=text?'«'+text+'» · '+tr('Нет такой команды'):tr('Не услышал команду. Попробуйте ещё раз.');
    else if(stripWake(text,true))notify(tr('Нет такой команды'));
    return;
  }
  const action=control(decoded.code);
  if(action.id!==decoded.id || !canPress(action) || (decoded.code==='jump' && decoded.abort!==(data.drive===4))){
    const feedback='«'+text+'» · '+tr('Уже выполнено или сейчас недоступно');
    if(continuous)notify(feedback);else $('voiceInfo').textContent=feedback;
    return;
  }
  if(!continuous)endVoice(true);
  else notify('«'+text+'»');
  requestControl(action,true);
}
function stillCurrent(ticket){
  return recording?.ticket===ticket && (handsFree||$('speaker').open) && !suspended() && (crewVoiceOnly ||
    recording.ship===shipProfile() && recording.source===state) && !voiceBlocked();
}
function watchdog(ms){
  clearTimeout(voiceLimit);
  voiceLimit=setTimeout(()=>reportMic(tr('Время ожидания истекло. Коснитесь кнопки ещё раз.')),ms);
}
function decode64(s){
  const decoded=atob(s);
  const bytes=new Uint8Array(decoded.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=decoded.charCodeAt(i);
  return bytes;
}
async function readFileParts(key,ticket){
  if(key==='ru'&&['de','zh'].includes(lang))key=lang;
  if(native.desktop)return native.asset(key);
  const chunks=[];
  let size=0;
  while(size<42*1024*1024){
    if(!stillCurrent(ticket))throw Error('Cancelled');
    const part=native.voiceBytes(key,size);
    if(part==null)throw Error('Missing asset');
    if(!part)break;
    const bytes=decode64(part);
    chunks.push(bytes);size+=bytes.length;
    if(chunks.length%4===0){
      if(size>2000000){
        const pct=Math.min(100,Math.floor(size/({de:32274593,zh:37248428}[key]||33400935)*100))+'%';
        promptVoice(pct,'TinyASR · '+pct);
      }
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  const result=new Uint8Array(size);
  let offset=0;
  for(const bytes of chunks){result.set(bytes,offset);offset+=bytes.length;}
  return result.buffer;
}
function microphone(ticket){
  if(!stillCurrent(ticket))return;
  promptVoice(tr('Запуск'),tr('Подготовка микрофона…'));
  watchdog(45000);
  native.listen(ticket,handsFree);
}
async function beginVoice(){
  if(!native || recording || voiceBlocked() || suspended() || (!handsFree&&!$('speaker').open))return;
  clearTimeout(expireVoice);
  clearTimeout(nextListen);
  const ticket=++serial;
  recording={ticket,ship:shipProfile(),source:state};
  $('record').textContent=tr('Остановить');
  if(asrReady){microphone(ticket);return;}
  promptVoice('TinyASR',tr('Подготовка TinyASR…'));
  watchdog(30000);
  try{
    const code='('+recognizerWorker.toString()+')()';
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    const worker=new Worker(url);
    URL.revokeObjectURL(url);
    engine=worker;
    worker.onerror=()=>{if(engine===worker)reportMic(tr('Движок не запустился. Обновите Android System WebView.'));};
    worker.onmessage=({data:reply})=>{
      if(engine!==worker)return;
      if(reply.ticket && !stillCurrent(reply.ticket))return;
      if(reply.error){reportMic(tr('Ошибка TinyASR. Проверьте обновления WebView и свободную память.'));return;}
      if(reply.ready){
        asrReady=true;
        microphone(ticket);
      }else if(stillCurrent(reply.ticket)){
        const continuous=handsFree;
        if(continuous)finishCapture();else endVoice();
        recognize(reply.text,continuous);
        if(continuous)nextPhrase();
      }
    };
    const assets={};
    for(const key of ['engine','vad','ru'])assets[key]=await readFileParts(key,ticket);
    if(stillCurrent(ticket))worker.postMessage({...assets,lang:lang==='zh'?'zh-Hans':lang},Object.values(assets));
  }catch{
    if(recording?.ticket===ticket)reportMic(tr('Не удалось прочитать модель из APK. Обновите WebView.'));
  }
}
function audioMessage(event,value){
  const sep=value.indexOf('|'),ticket=Number(value.slice(0,sep)),payload=value.slice(sep+1);
  if(!stillCurrent(ticket))return;
  if(event==='retry'){
    finishCapture();
    statusBadge(tr('Пауза'));
    if(handsFree)nextPhrase();
    return;
  }
  if(event==='micError'){reportMic(tr(payload));return;}
  if(event==='listening'){
    promptVoice(tr('Слушаю'),tr('Слушаю · Скажите одну команду'),true);
    if(handsFree)clearTimeout(voiceLimit);else watchdog(8500);
  } else {
    $('talk').classList.remove('listening');
    promptVoice(tr('Обработка'),tr('Распознавание…'));
    watchdog(8000);
    const audio=decode64(payload).buffer;
    engine.postMessage({ticket,audio},[audio]);
  }
}
function initVoice(){
  $('phraseTest').hidden=!!native;
  $('lifecycle').hidden=$('wakeExample').hidden=!native;
  $('handsFree').hidden=$('record').hidden=!native;
  $('lifecycle').textContent=native?.desktop?tr('В режиме «Без рук» микрофон работает и при свёрнутом окне.'):tr('В режиме «Без рук» микрофон работает, пока приложение на экране.');
  for(const name of ['guard','editor','settings'])$(name).addEventListener?.('close',resumeVoice);
  $('talk').onclick=()=>{
    if(handsFree){endVoice(true);notify(tr('Микрофон отключён'));return;}
    crewVoiceOnly=!!crew?.online&&($('crewDialog').open||!!disabled());
    if(voiceBlocked()){notify(tr('Для голоса нужны кресло пилота и разрешение команд'));return;}
    const commands=crewVoiceOnly?[]:[...customWords(profiles,shipProfile()).map(o=>o.s),...phrases.map(row=>row[2])];
    if(crew?.online)commands.unshift(crewPhrases());
    $('vocabulary').textContent=commands.join(' · ');
    $('wakeExample').hidden=!native;
    $('wakeExample').textContent=crewVoiceOnly?crewPhrase('ready')+' · '+crewPhrase('confirm')+' / '+crewPhrase('abort'):
      tr('Без рук')+' · '+wakeName+', '+choicesFor('lights')[0][2]+'. '+tr('Нажмите микрофон ещё раз, чтобы остановить.');
    $('utterance').placeholder=crewVoiceOnly?crewPhrase('check'):tr('Включи фары');
    $('speaker').showModal();
    $('voiceInfo').textContent=native?tr('Нажмите кнопку, затем говорите после надписи «Слушаю».'):
      tr('Введите фразу для проверки в демо.');
  };
  $('speaker').onclose=()=>{if(!handsFree)endVoice();$('utterance').value='';};
  $('record').onclick=()=>{
    if(recording){
      endVoice();
      $('voiceInfo').textContent=tr('Микрофон отключён');
    }else beginVoice();
  };
  $('handsFree').onclick=()=>{
    if(!native||voiceBlocked())return;
    endVoice();
    handsFree=true;
    $('speaker').close();
    beginVoice();
  };
  $('phraseTest').onsubmit=e=>{
    e.preventDefault();
    if(!native&&(state==='demo'||crew?.online))recognize($('utterance').value,false);
  };
}
