// Per-device playback of incoming Crew events. This module has no game or network actions.
const announcements=(()=>{
  let queue=[],timer=null,away=false,skipReports=false,quietUntil=0,unavailableUntil=0;
  const recentEvacuations=new Map();
  const enabled=item=>crewAudioPrefs[item.urgent?'sayHelp':'sayReports'];
  const needsHelp=o=>o.action==='assist'&&o.author!==crewBoard.me&&
    o.replies.some(r=>r.id===crewBoard.me&&r.state==='sent');
  const muted=()=>away||(!native?.desktop&&document.hidden)||!native?.narrate||!crew?.online||!crewBoard;
  function current(item){
    if(muted()||item.session!==crew.id||!enabled(item)||!crewPerson(item.id))return false;
    if(item.dispatch)return connectedMap()&&bulletin.reports.some(r=>r.id===item.id&&r.at===item.at&&r.rev===item.rev);
    if(item.order)return crewBoard.orders.some(o=>o.id===item.order&&o.author===item.id&&needsHelp(o));
    return connectedMap()&&bulletin.reports.some(r=>r.id===item.id&&r.at===item.at&&
      r.place===item.place&&r.status===item.status);
  }
  function line(item){
    if(item.dispatch)return dispatchLine(item);
    const who=crewPerson(item.id).name;
    if(item.order)return who+'. '+tr(taskNames.assist)+'.';
    const place=crewAtlas.get(item.place);
    const status=word(({at:'navAt',bound:'navBound',sos:'navSos'})[item.status]);
    const system=crewAtlas.get(place.system);
    return who+'. '+status+'. '+spokenPlace(place)+(place===system?'':', '+spokenPlace(system))+'.';
  }
  function schedule(){
    // Briefly coalesce a burst of reports. No polling when there is nothing to say.
    if(queue.length&&timer===null)timer=setTimeout(play,240);
  }
  function stopAuto(){
    if(!spokenTurn?.announcement)return;
    stopReading();
    nextPhrase();
  }
  function prune(){
    const now=performance.now();
    queue=queue.filter(item=>item.expires>now&&current(item));
    if(spokenTurn?.announcement&&!current(spokenTurn.announcement))stopAuto();
    for(const [id,until] of recentEvacuations)if(until<=now)recentEvacuations.delete(id);
  }
  function play(){
    timer=null;
    prune();
    if(!queue.length)return;
    // Leave manual capture, voice confirmations, landing callouts and answers alone.
    if(suspended()||crewPending||crew.spokenReport||crew.rescue||$('speaker').open||
      (recording&&(!handsFree||!recording.idle))||performance.now()<quietUntil){
      schedule();return;
    }
    const index=queue.findIndex(e=>e.urgent);
    const [item]=queue.splice(index<0?0:index,1);
    if(item.status==='sos')recentEvacuations.set(item.id,performance.now()+8000);
    readAnswer(line(item),ok=>{
      if(!ok){
        queue=[];
        unavailableUntil=performance.now()+60000;
        notice(missingVoice());
      }
    },item);
    schedule();
  }
  function add(item){
    if(!enabled(item)||muted()||performance.now()<unavailableUntil)return;
    if(item.order){
      if(recentEvacuations.has(item.id)||queue.some(e=>e.id===item.id&&e.status==='sos'))return;
      queue=queue.filter(e=>!e.order||e.id!==item.id);
    }else if(item.status==='sos'){
      queue=queue.filter(e=>!e.order||e.id!==item.id);
    }
    queue.push({...item,session:crew.id,expires:performance.now()+(item.urgent?60000:30000)});
    schedule();
  }
  function reports(previous,initial){
    prune();
    const baseline=skipReports||initial||!previous;
    skipReports=false;
    if(baseline||muted())return;
    for(const r of bulletin.reports){
      if(!crewPerson(r.id)||!crewAtlas.get(r.place)||!crewAtlas.statuses.includes(r.status))continue;
      const old=previous.reports.find(o=>o.id===r.id&&o.at===r.at);
      if(old&&r.status==='sos'&&r.rev>(old.rev||0)){
        queue=queue.filter(item=>item.id!==r.id||item.order);
        if(r.helper!==crewBoard.me&&!(old.helper===crewBoard.me&&!r.helper))
          add({...r,dispatch:true,urgent:true});
        continue;
      }
      if(r.id===crewBoard.me)continue;
      if(!Number.isFinite(r.at)||!Number.isFinite(bulletin.clock)||r.at>bulletin.clock+1000||bulletin.clock-r.at>=30000)continue;
      if(previous.reports.some(old=>old.id===r.id&&old.at>=r.at))continue;
      add({id:r.id,at:r.at,place:r.place,status:r.status,urgent:r.status==='sos'});
    }
  }
  function orders(previous){
    prune();
    if(!previous||muted())return;
    for(const o of crewBoard.orders){
      if(!needsHelp(o)||previous.orders.some(old=>old.id===o.id))continue;
      add({id:o.author,order:o.id,urgent:true});
    }
  }
  function clear(){
    clearTimeout(timer);
    timer=null;queue=[];recentEvacuations.clear();
    stopAuto();
  }
  return {
    reports,orders,
    reset(){skipReports=true;clear();},
    settings(){unavailableUntil=0;prune();},
    foreground(active){away=!active;if(away)clear();},
    landing(){
      quietUntil=performance.now()+1700;
      const item=spokenTurn?.announcement;
      if(!item)return;
      stopAuto();
      if(item.expires>quietUntil){queue.unshift(item);schedule();}
    }
  };
})();
