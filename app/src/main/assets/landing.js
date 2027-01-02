'use strict';
// Display preferences are private to this installation. Never merge them into ship layouts.
let displayRole='combined', callouts=false;
const crewAudioPrefs={sayReports:true,sayHelp:true};
const screenOptions={combined:'combined',instruments:'instrumentsOnly',buttons:'buttonsOnly'};
const screenKey='handsoff.screen';
function saveScreen(){
  const raw=JSON.stringify({role:displayRole,page,job,callouts,...crewAudioPrefs});
  try{
    if(native?.saveDisplay){
      if(!native.saveDisplay(raw))throw Error('preferences');
    }else if(typeof localStorage!=='undefined')localStorage.setItem(screenKey,raw);
  }catch{notify(tr('Не удалось сохранить. Проверьте свободное место и доступ к локальному хранилищу.'));}
}
function setScreen(role){
  if(!Object.prototype.hasOwnProperty.call(screenOptions,role))return;
  displayRole=role;
  saveScreen();
  render();
}

// Track crossings independently of the chart. Never replay a queue after a gap.
const heightGates=[500,200,100,50,30,20,10,5,3,2,1];
function newApproach(){
  return {last:null,passed:new Set(),spoken:-Infinity,history:[]};
}
function sampleHeight(track,meters,vsi,time){
  const before=track.last;
  const dt=before?(time-before.time)/1000:0;
  if(before && dt===0)return null;
  const gap=!before || dt<=0 || dt>1.2 ||
    Math.abs(meters-before.meters)>Math.max(3,dt*(Math.max(Math.abs(vsi||0),Math.abs(before.vsi||0))*2+3));
  if(gap)track.history=[];
  const series=track.history;
  while(series.length && series[0].time<time-15000)series.shift();
  if(!series.length || time-series[series.length-1].time>=100)series.push({time,meters});
  track.last={meters,vsi,time};
  if(gap || !Number.isFinite(vsi))return null;
  if(vsi>0.15 && meters>before.meters){
    for(const gate of track.passed){
      if(meters>=gate+Math.max(2,gate*.08))track.passed.delete(gate);
    }
  }
  if(vsi>=-0.05 || !(before.vsi<0) || meters>=before.meters)return null;
  let hit=null;
  for(const gate of heightGates){
    if(before.meters>gate && meters<=gate && !track.passed.has(gate)){
      track.passed.add(gate);
      hit=gate; // Only the lowest crossed gate is still relevant.
    }
  }
  if(hit===null || time-track.spoken<650 || gateTooFar(hit,meters))return null;
  track.spoken=time;
  return hit;
}
function gateTooFar(gate,meters){return gate-meters>Math.max(.7,gate*.25);}

let track=newApproach(), approachId='', voiceActive=false, speech=null;
let trialStart=null, trialTimer=null, trialDone=false;
function silenceAltitude(){
  if(!voiceActive)return;
  voiceActive=false;
  if(native?.altitude)native.altitude(lang,-1);
  else if(window.speechSynthesis){
    speech=null;
    window.speechSynthesis.cancel();
  }
}
function voiceUnavailable(){
  if(!voiceActive)return;
  silenceAltitude();
  callouts=false;
  saveScreen();
  $('announce').setAttribute('aria-pressed','false');
  notify(tr('Нет локального голоса. Установите голос для языка приложения в настройках устройства.'));
}
function altitudeOutput(meters){
  if(meters>0)window.crewPlan?.announcements.landing();
  voiceActive=true;
  if(native?.altitude){native.altitude(lang,meters);return;}
  // Standalone demo: do not use cloud voices.
  const synth=window.speechSynthesis;
  if(!synth){voiceUnavailable();return;}
  if(!meters){synth.getVoices();return;}
  const voice=synth.getVoices().find(v=>v.localService && v.lang.toLowerCase().split(/[-_]/)[0]===lang);
  if(!voice){voiceUnavailable();return;}
  speech=null;
  synth.cancel();
  const next=new SpeechSynthesisUtterance(String(meters));
  next.voice=voice;next.lang=voice.lang;next.rate=1.15;
  next.onerror=()=>{if(speech===next)voiceUnavailable();};
  speech=next;
  synth.speak(next);
}
function clearApproach(){
  if(approachId || track.last){track=newApproach();approachId='';}
  silenceAltitude();
}
function suspendLanding(){
  if(trialTimer!=null)clearInterval(trialTimer);
  trialStart=trialTimer=null;trialDone=false;
  clearApproach();
}
function testDescent(now){
  const t=Math.max(0,1-(now-trialStart)/30000);
  if(!t){
    clearInterval(trialTimer);trialTimer=null;trialDone=true;
  }
  return {...data,radar:t?120*t*t:null,vsi:-8*t,speed:Math.hypot(8*t,15*t*t),landed:!t};
}
function chart(time,valid){
  const series=track.history;
  const visible=valid && series.length>0;
  $('tip').hidden=!visible;
  if(!visible){
    $('trace').setAttribute('d','');$('shade').setAttribute('d','');
    $('rangeHi').textContent=$('rangeLo').textContent='';
    return;
  }
  const heights=series.map(x=>x.meters);
  const peak=Math.max(...heights),base=Math.min(...heights);
  const padding=Math.max(1,(peak-base)*.12);
  const low=Math.max(0,Math.floor(base-padding)),high=Math.ceil(peak+padding);
  $('rangeHi').textContent=number(high);
  $('rangeLo').textContent=number(low);
  const x=p=>Math.max(0,400-(time-p.time)/37.5).toFixed(1);
  const y=p=>(100*(high-p.meters)/(high-low)).toFixed(2);
  const line=series.map((p,i)=>(i?'L':'M')+x(p)+' '+y(p)).join('');
  $('trace').setAttribute('d',line);
  $('shade').setAttribute('d',line+' V100 H'+x(series[0])+' Z');
  if($('tip').style)$('tip').style.top=y(series[series.length-1])+'%';
}
function drawLanding(note){
  const on=page===4, demo=state==='demo';
  const deck=$('deck');
  deck.dataset.role=displayRole;
  deck.dataset.landing=String(on);
  for(const [role,id] of Object.entries(screenOptions))$(id).setAttribute('aria-pressed',String(displayRole===role));
  $('instruments').hidden=on||displayRole==='buttons';
  $('actions').hidden=displayRole==='instruments';
  $('landing').hidden=!on;
  if(displayRole==='instruments' && note && (state!=='live'||data.note))$('situation').textContent=note;
  if(!on || (!demo && trialStart!=null))suspendLanding();
  if(!on)return;
  const now=performance.now(), testing=demo && trialStart!=null;
  const d=testing?testDescent(now):data;
  const time=demo?now:lastFrame;
  const usable=(demo||state==='live' && now-time<1500 && !data.note) && !document.hidden;
  const valid=usable && !d.landed && Number.isFinite(d.radar) && d.radar>0;
  const source=state+'|'+(d.shipKey||d.ship||'')+'|'+testing;
  if(!valid || source!==approachId)clearApproach();
  if(valid){
    approachId=source;
    const crossing=sampleHeight(track,d.radar,d.vsi,time);
    if(callouts && !voiceActive)altitudeOutput(0);
    if(callouts && crossing!==null && !$('speaker').open && !$('languages').open)altitudeOutput(crossing);
  }
  $('announce').setAttribute('aria-pressed',String(callouts));
  $('trial').hidden=!demo;
  $('trial').textContent=testing&&!trialDone?tr('Стоп'):tr('Тест снижения');
  const alert=usable && ((d.proximity>=3 && d.proximity<=6)?tr('Препятствие'):d.alerts?.[0]);
  const down=usable && Number.isFinite(d.vsi) && d.vsi<-.05;
  const leg=$('leg');
  leg.textContent=!usable?note||tr('Пауза'):d.landed?tr('На поверхности'):alert?alert:
    !valid?tr('Нет сигнала'):down?tr('Снижение'):d.vsi>.05?tr('Набор'):tr('В полёте');
  leg.classList.toggle('caution',!!alert||!usable||!valid&&!d.landed);
  const fmt=(n,digits)=>n.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  $('agl').textContent=valid?(d.radar<.1?'<'+fmt(.1,1):fmt(d.radar,d.radar<10?1:0)):'—';
  $('sink').textContent=usable&&Number.isFinite(d.vsi)?(down?'−':d.vsi>.05?'+':'')+fmt(Math.abs(d.vsi),1):'—';
  for(const id of ['agl','sink'])$(id).classList.toggle('wideNumber',$(id).textContent.length>5);
  $('radarNote').hidden=valid;
  $('radarNote').textContent=usable&&d.landed?tr('На поверхности'):tr('Нет радиовысоты');
  chart(time,valid);
  $('groundSpeed').textContent=usable&&Number.isFinite(d.speed)?number(d.speed)+' '+tr('м/с'):'—';
  $('bearing').textContent=usable&&Number.isFinite(d.heading)?String((Math.round(d.heading)%360+360)%360).padStart(3,'0')+'°':'—';
  for(const [id,code,active] of [['legGear','gear',d.gear===3],['legVtol','vtol',d.vtol===3],['legLights','lights',d.lights]]){
    const flag=$(id);
    flag.textContent=usable?control(code).sub:'—';
    flag.classList.toggle('lit',!!(usable&&active));
    flag.classList.toggle('caution',usable&&code==='gear'&&d.gear===1);
  }
}

function initLanding(){
  try{
    const saved=JSON.parse(native?.readDisplay?.()||localStorage.getItem(screenKey)||'{}');
    if(Object.prototype.hasOwnProperty.call(screenOptions,saved.role))displayRole=saved.role;
    if(Number.isInteger(saved.page)&&pages[saved.page])page=saved.page;
    if(Number.isInteger(saved.job)&&professions[saved.job])job=saved.job;
    callouts=saved.callouts===true;
    for(const id of Object.keys(crewAudioPrefs))crewAudioPrefs[id]=saved[id]!==false;
  }catch{}
  $('crewAudio').hidden=!(native?.narrate&&window.crewPlan);
  for(const id of Object.keys(crewAudioPrefs)){
    const toggle=$(id);
    toggle.checked=crewAudioPrefs[id];
    toggle.onchange=()=>{
      crewAudioPrefs[id]=toggle.checked;
      window.crewPlan?.announcements.settings();
      saveScreen();
    };
  }
  for(const [role,id] of Object.entries(screenOptions))$(id).onclick=()=>setScreen(role);
  $('announce').onclick=()=>{
    callouts=!callouts;
    if(!callouts)silenceAltitude();
    notify(callouts?tr('Отсчёт включён · метры над рельефом'):tr('Отсчёт выключен'));
    saveScreen();render();
  };
  $('trial').onclick=()=>{
    if(state!=='demo'||page!==4)return;
    const start=trialStart==null||trialDone;
    suspendLanding();
    if(start){
      trialStart=performance.now();
      trialTimer=setInterval(render,100);
    }
    render();
  };
  document.addEventListener?.('visibilitychange',()=>{
    if(document.hidden)suspendLanding();
    if(page===4)render();
  });
  window.addEventListener?.('pagehide',suspendLanding);
}
