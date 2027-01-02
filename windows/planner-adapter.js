// Packaged into both platform builds. The only transport is the existing room connection.
let screen,ui,root,active='',last,bulletin;
const word=id=>crewText[id][available.indexOf(lang)];
const sections=['supplies','navigation','map','market'];
function localNavigation(){
  checkNamedReport();
  if(!screen?.open||active!=='navigation')return;
  // Build a display-only sample. This object is never an argument to cloudSend.
  const simulation=state==='demo';
  ui.navigation.updateFrame({state,location:simulation?[{name:'Stanton'},{name:'Crusader'},{name:'Daymar'}]:data.location,
    dest:simulation?'Grim HEX':data.dest,destId:data.destId,eta:Math.round(data.eta),distance:Math.round(data.distance/1000)*1000});
}
function notice(text){
  if($('speaker').open)$('voiceInfo').textContent=text;
  else if(screen?.open)ui.flash(text);
  else if($('crewDialog').open)$('crewError').textContent=text;
  else notify(text);
}
function mount(){
  screen=document.createElement('dialog');screen.id='crewWorkspace';
  const content=document.createElement('div');screen.append(content);
  root=content.attachShadow({mode:'open'});
  root.innerHTML=template; // Fixed HTML/CSS bundled at build time.
  document.body.append(screen);
  const local=id=>root.getElementById(id);
  const selectTab=next=>{
    active=next;
    for(const id of sections){
      local(id+'Tab').hidden=id!=='navigation'&&!last;
      local(id).hidden=id!==next;ui.press(local(id+'Tab'),id===next);
    }
    if(next==='market')ui.renderMarket();
    ui.ops.draw();localNavigation();ui.navigation.draw();screen.scrollTop=0;
  };
  ui=plannerUI({root,lang:()=>lang,session:()=>crew,board:()=>crewBoard,tab:()=>active,selectTab,person:crewPerson,
    send:q=>cloudSend(q),read:(_key,d)=>d,save:()=>true});
  ui.localize();
  ui.navigation.mic({examples:navExamples,questions:localQuestions,active:()=>handsFree,start:()=>$('talk').onclick()});
  if(bulletin)ui.navigation.receive({...bulletin,clock:bulletin.clock+(Date.now()-bulletin.received)});
  for(const id of sections)local(id+'Tab').onclick=()=>selectTab(id);
  screen.onclose=()=>{if(screen&&!screen.open){ui.close();active='';}};
  local('returnPanel').onclick=()=>screen.close();
  root.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a)return;
    e.preventDefault();
    if(e.isTrusted&&a.origin==='https://uexcorp.space')native.openUEX(a.href);
  });
  return selectTab;
}
let choose;
window.crewPlan={
  announcements,rescueValid,
  open(id){
    if(id!=='navigation'&&(!crew?.cloud||!last||!crewBoard))return;
    if(!ui)choose=mount();
    if(last)ui.ops.update(last,true);
    if(!screen.open)screen.showModal();
    choose(id);
  },
  frame:localNavigation,
  voiceBadge(){
    if(!screen?.open)return;
    const mic=root.querySelector('.skyMic');
    if(mic)mic.textContent=handsFree?$('crewVoice').textContent:word('navMic');
  },
  questions:localQuestions,
  query:navigationQuery,
  examples(){return [...['navVoice','navVoice2','navVoice3','navCode'].map(word),...navExamples()].join(' · ');},
  voiceReport(phrase){
    if(!crew?.cloud||!bulletin)return false;
    const parsed=crewAtlas.parse(phrase,lang);
    if(!parsed){
      if(phrase)notice(word('navUnreadable'));
      return true;
    }
    const place=crewAtlas.get(parsed.place);
    const previous=bulletin.reports.find(r=>r.id===crewBoard.me)?.at||0;
    const title=word(({at:'navAt',bound:'navBound',sos:'navSos'})[parsed.status]);
    crewAsk({op:'report',...parsed,previous},title+' · '+crewAtlas.path(place).map(p=>p.name).join(' › '),true);
    return true;
  },
  receive(message,first){
    if(message.reports){
      const previous=bulletin;
      bulletin={reports:message.reports,clock:message.clock,received:Date.now()};
      announcements.reports(previous,first);
      if(crewPending?.q?.op==='rescue'&&!rescueValid(crewPending.q)){
        crewDismiss();
        notice(phraseFor('rescueChanged'));
      }
      checkNamedReport();
      if(ui)ui.navigation.receive(bulletin);
    }
    if(message.ack&&crew?.rescue){
      const act=crew.rescue;
      crew.rescue=null;
      const receipt=message.error?phraseFor('rescueChanged'):act==='arrive'?word('navArrived'):
        phraseFor(act==='take'?'rescueTaken':'rescueReleased');
      if(handsFree&&!crewPending&&!spokenTurn)answer(receipt);else notice(receipt);
    }
    if(message.ack&&crew?.reporting){
      crew.reporting=false;
      if(crew.spokenReport){
        crew.spokenReport=false;
        if(handsFree)answer(message.error?phraseFor('failed'):word('navSent'));
      }else if(!message.error)notice(word('navSent'));
    }
    if(message.plan){
      last=message.plan;
      if(ui)ui.ops.update(last,first);
    }
    if(ui&&message.ack)ui.ops.response(message.error);
    if(ui&&screen.open&&message.error)ui.flash(ui.t(message.error));
    if(screen?.open){ui.ops.draw();ui.navigation.draw();}
    $('crewPlanner').hidden=!last;
    if(last){
      $('crewSupplies').textContent=crewText.supply[available.indexOf(lang)]+' · '+last.items.filter(e=>e.done).length+'/'+last.items.length;
      $('crewSystems').textContent=word('navTab')+' · '+(bulletin?.reports.length||0);
      $('crewMap').textContent=crewText.opMap[available.indexOf(lang)]+' · '+last.pins.length;
    }
  },
  image:blob=>ui?.ops.image(blob),
  reconnect(){announcements.reset();if(crew)crew.spokenReport=false;ui?.ops.disconnected();if(screen?.open){ui.ops.draw();ui.navigation.draw();}},
  close(){
    announcements.reset();
    bulletin=last=null;$('crewPlanner').hidden=true;
    if(ui){ui.navigation.clear();ui.ops.clear();ui.close();screen.close();screen.remove();screen=ui=root=choose=null;}
  },
  back(){
    if(!screen?.open)return false;
    if(root.getElementById('dialog').open)ui.close();else screen.close();
    return true;
  }
};
