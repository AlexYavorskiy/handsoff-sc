'use strict';
Object.assign(crewText,{
  navTake:["Принять вызов","Accept SOS","SOS übernehmen","接受求救"],
  navRelease:["Отменить вылет","Stand down","Einsatz abgeben","取消出动"],
  navArrive:["Я на месте","Mark arrival","Ankunft melden","报告抵达"],
  navArrived:["Спасатель на месте","Rescuer on site","Retter vor Ort","救援已抵达"],
  navFlying:["Помощь в пути","Rescue en route","Hilfe unterwegs","救援在途"],
  navNeed:["Ожидает помощи","Awaiting rescue","Wartet auf Hilfe","等待救援"],
  navRoute:["Спасатель → получатель","Rescuer → caller","Retter → Hilferuf","救援者 → 求救者"],
  navLines:["Линии соединяют места из недавних докладов.","Lines connect recently reported locations.","Linien verbinden kürzlich gemeldete Orte.","连线表示最近报告的地点。"],
  navTab:["Системы","Systems","Systeme","星系"],
  navHeading:["Навигация","Navigation","Navigation","导航"],
  navLocal:["Только у вас","Private","Nur lokal","仅本机"],
  navDemo:["Демо","Demo","Demo","演示"],
  navUnknown:["Игра не передала локацию","Location unavailable","Kein Standort vom Spiel","游戏未提供位置"],
  navOffline:["Нет связи с игрой","Game disconnected","Spiel getrennt","未连接游戏"],
  navFollow:["За мной","Follow me","Folgen","跟随"],
  navChart:["Схема региона · без масштаба","Regional view · not to scale","Region · schematisch","区域示意图 · 非实际比例"],
  navBrowse:["Найти локацию","Find a location","Ort suchen","查找位置"],
  navFocus:["Обзор","Overview","Übersicht","概览"],
  navReport:["Доложить","Report","Melden","报告"],
  navList:["Доклады экипажа","Crew reports","Crew-Meldungen","船员报告"],
  navEmpty:["Здесь появятся подтверждённые доклады.","Confirmed reports will appear here.","Bestätigte Meldungen erscheinen hier.","确认的报告会显示在这里。"],
  navRoom:["Для докладов войдите в постоянную комнату Crew.","Join a persistent Crew room to report.","Für Meldungen einem dauerhaften Crew-Raum beitreten.","请加入 Crew 常驻房间进行报告。"],
  navHint:["Экипаж видит только ваши доклады. Автоматическая позиция остаётся на устройстве.","Only your reports reach the crew. Automatic location stays on this device.","Nur Meldungen werden geteilt. Die automatische Position bleibt lokal.","仅分享手动确认的报告，自动定位信息保留在本机。"],
  navLife:["Через 5 мин доклад устаревает, через 30 мин исчезает.","Reports go stale after 5 min and expire after 30 min.","Nach 5 Min. veraltet, nach 30 Min. entfernt.","5分钟后标为过时，30分钟后清除。"],
  navOld:["Устарело","Stale","Veraltet","已过时"],
  navNow:["Только что","Just now","Gerade eben","刚刚"],
  navMin:["мин назад","min ago","Min. her","分钟前"],
  navDrop:["Снять мой доклад","Clear my report","Meldung entfernen","撤回我的报告"],
  navSend:["Отправить доклад?","Send report?","Meldung senden?","发送报告？"],
  navAt:["На месте","On site","Vor Ort","已抵达"],
  navBound:["В пути","En route to","Unterwegs nach","正在前往"],
  navSos:["Нужна эвакуация","Need evacuation","Evakuierung nötig","需要撤离"],
  navMic:["Голос","Voice","Sprache","语音"],
  navMute:["Остановить","Stop","Stopp","停止"],
  navTarget:["Цель прыжка","Jump target","Sprungziel","跃迁目标"],
  navChip:["Моя локация","My location","Mein Standort","我的位置"],
  navChoice:["Выберите место доклада вручную","Choose a location to report","Ort für die Meldung wählen","手动选择报告地点"],
  navCode:["Экипаж, позиция 20","Crew, position 20","Crew, Position 20","全员，位置20"],
  navVoice:["Экипаж, я на Деймаре","Crew, at Daymar","Crew, bei Daymar","全员，我在戴玛"],
  navVoice2:["Экипаж, вылетаю на Грим Хекс","Crew, heading to Grim Hex","Crew, Kurs auf Grim Hex","全员，前往格里姆赫克斯"],
  navVoice3:["Экипаж, нужна эвакуация на Левски","Crew, need help at Levski","Crew, Hilfe bei Levski","全员，需要救援列夫斯基"],
  navConfirm:["Экипаж, подтверждаю","Crew, confirm","Crew, bestätigen","全员，确认"],
  navCancel:["Экипаж, отмена","Crew, cancel","Crew, abbrechen","全员，取消"],
  navUnreadable:["Не узнал место. Повторите доклад или выберите его на карте.","Location unknown. Try again or choose it on the map.","Ort nicht erkannt. Wiederholen oder auf der Karte wählen.","未识别地点，请重试或从地图中选择。"],
  navSent:["Доклад отправлен","Report sent","Meldung gesendet","报告已发送"],
  navClick:["Выберите объект, чтобы открыть его окрестности.","Select a body to explore its surroundings.","Objekt wählen, um die Umgebung zu öffnen.","选择天体查看周围地点。"]
});

// Render a schematic overview and a second level for satellites and stations.
// Locations are grouped by their named ancestors. No physical ranges are inferred.
function mountNavigation({$,el,t,button,press,icon,modal,close,ask,flash,board,session,tab,send}){
  const atlas=crewAtlas, section=$('navigation');
  section.innerHTML='<div class="skyTools row between"><div class="tabs skySystems"></div><div class="row skyActions"></div></div>'+
    '<div class="skyLayout"><section class="pane skyChart"><div class="skyTrail row"></div>'+
    '<div class="skyView"><canvas width="1200" height="800" aria-hidden="true"></canvas><div class="skyBodies"></div></div>'+
    '<div class="skyRoutes" aria-live="polite"></div>'+
    '<div class="skyFoot"><p class="mono"></p><p class="muted"></p></div></section>'+
    '<aside class="skySide"><section class="pane skyFix"></section><section class="pane skyCrew">'+
    '<div class="row between"><h2></h2><span class="mono"></span></div><div class="skyReports" aria-live="polite"></div>'+
    '<div class="skyManual"></div></section></aside></div>';
  const find=s=>section.querySelector(s), chart=find('.skyView canvas');
  const statusText=k=>t(({at:'navAt',bound:'navBound',sos:'navSos'})[k]);
  const namePath=p=>atlas.path(p).map(n=>n.name).join(' › ');
  let source=null,local=null,target=null,follow=true,selected=atlas.systems[0],focus=selected;
  let reports=[],tick=null,timeOffset=0,stamp='',mic=null,canReport=false;
  const now=()=>Date.now()+timeOffset;
  const mine=()=>reports.find(r=>r.id===board()?.me);
  const online=()=>!!session()?.online&&canReport;
  const age=r=>Math.max(0,now()-r.at);
  const byId=id=>board()?.people.find(p=>p.id===id);
  function trail(node){
    focus=node.children.length?node:(atlas.get(node.region)||node);
    selected=node;
  }
  function visit(node){
    follow=false;trail(node);draw();
  }
  function updateFrame(frame){
    if(!frame)return;
    const key=JSON.stringify(frame);
    if(key===stamp)return;
    stamp=key;source=frame;
    const old=local;
    local=atlas.locate(frame.location);
    target=atlas.match(frame.dest)||atlas.match(frame.destId);
    if(follow&&local&&old!==local)trail(local);
    if(tab()!=='navigation')return;
    if(local!==old)draw();
    else drawFix();
  }
  function drawFix(){
    const node=find('.skyFix');
    node.hidden=!source;
    if(!source)return;
    const {state,location,dest,eta,distance}=source;
    const labels=(location||[]).map(l=>l.name||atlas.match(l.id)?.name||l.id).filter(Boolean);
    const field=el('strong','skyPlace',labels.join(' › ')||t(state==='live'?'navUnknown':'navOffline'));
    const auto=button(t('navFollow'),()=>{follow=!follow;if(follow&&local)trail(local);draw();},'skyFollow','copilot');
    press(auto,follow);
    const head=el('div','row between');
    head.append(el('small','',t('navChip')+' · '+t(state==='demo'?'navDemo':'navLocal')),auto);
    node.replaceChildren(head,field);
    if(dest||target){
      const info=[t('navTarget'),dest||target.name];
      if(Number.isFinite(distance))info.push(Math.round(distance/1000).toLocaleString()+' km');
      if(Number.isFinite(eta))info.push(Math.floor(eta/60)+':'+String(Math.floor(eta%60)).padStart(2,'0'));
      const label=info.join(' · ');
      node.append(target?button(label,()=>visit(target),'skyDestination','arrow'):el('p','skyDestination',label));
    }
    node.append(el('p','muted',t('navHint')));
  }
  // Procedural globe thumbnails. Surface patterns are purely illustrative.
  const surfaces=new Map();
  function globe(place){
    const c=el('canvas','skyGlobe');c.width=c.height=124;c.setAttribute('aria-hidden','true');
    const g=c.getContext('2d');
    if(surfaces.has(place.id)){g.drawImage(surfaces.get(place.id),0,0);return c;}
    const star=place.type==='star',gas=['cru','py5'].includes(place.id);
    const color=place.color.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16));
    const pixels=g.createImageData(124,124);
    const phase=place.name.charCodeAt(0);
    for(let i=0;i<124*124;i++){
      const x=((i%124)-61.5)/60,y=(Math.floor(i/124)-61.5)/60,z2=1-x*x-y*y;
      if(z2<0)continue;
      const z=Math.sqrt(z2),v=y+.28*x+.08*z,u=Math.atan2(x,z);
      const n=Math.sin(11*u+phase+Math.cos(19*v))+Math.sin(27*v+5*Math.sin(5*u))+.48*Math.sin(51*v+29*u);
      const tone=gas ? .89+.14*Math.sin(34*v+.5*n)+.09*Math.sin(70*v) : .94+.08*n+.12*Math.sin(i*i);
      const sun=star?1.27+z*.12:.11+1.12*Math.max(0,.64*z-.65*x-.38*y);
      const rim=star?0:Math.pow(1-z,3)*.65;
      for(let j=0;j<3;j++)pixels.data[4*i+j]=color[j]*tone*sun+rim*(120+j*54);
      pixels.data[4*i+3]=255;
    }
    g.putImageData(pixels,0,0);surfaces.set(place.id,c);return c;
  }
  const slots={
    0:[],1:[[75,24]],2:[[26,26],[77,65]],
    3:[[24,26],[78,37],[34,78]],
    4:[[27,24],[76,30],[22,68],[72,75]],
    5:[[27,24],[72,17],[83,55],[55,78],[16,63]],
    6:[[29,18],[69,18],[85,46],[70,76],[29,76],[15,46]],
    7:[[26,17],[66,15],[86,42],[78,72],[49,79],[19,70],[13,42]]
  };
  function space(nodes){
    const g=chart.getContext('2d'),tint=({sta:'#153440',py:'#3f2224',nyx:'#242746'})[focus.system];
    const c=g.createRadialGradient(530,339,0,600,370,740);
    c.addColorStop(0,tint);c.addColorStop(1,'#040b14');g.fillStyle=c;g.fillRect(0,0,1200,800);
    for(let i=1;i<=1800;i++){
      g.fillStyle='rgba(212,236,255,'+(.18+(i%13)*.045)+')';
      const size=i%67===0?3:i%3===0?2:1;
      g.fillRect(600+600*Math.sin(88*i*i),400+400*Math.cos(21.3*i),size,size);
    }
    const radii=[];
    for(const [,x,y] of nodes.slice(1)){
      const radius=Math.hypot((x-50)*12,(y-46)*11);
      if(radii.some(r=>Math.abs(radius-r)<22))continue;
      radii.push(radius);
      g.beginPath();g.ellipse(600,368,radius,radius*8/11,0,0,2*Math.PI);
      g.strokeStyle='#93c7df36';g.lineWidth=1.6;g.stroke();
    }
    g.fillStyle='#b9e8ff40';
    for(let i=1;i<=180;i++){
      const angle=i*2.4,radius=504+25*Math.sin(i*37);
      g.fillRect(600+radius*Math.cos(angle),368+radius*.73*Math.sin(angle),i%4,2);
    }
  }
  function pair(r){return byId(r.helper)?.name+' → '+byId(r.id)?.name;}
  function rescueLabel(r){return t(!r.helper?'navNeed':r.arrived?'navArrived':'navFlying');}
  function routes(nodes,inNode){
    const bar=find('.skyRoutes');bar.replaceChildren();
    const assigned=reports.filter(r=>r.status==='sos'&&byId(r.helper)&&byId(r.id));
    bar.hidden=!assigned.length;
    if(!assigned.length)return;
    bar.append(el('small','muted',t('navRoute')));
    const g=chart.getContext('2d');
    const point=id=>nodes.find(([p])=>inNode(atlas.get(id),p));
    let lines=0;
    for(const entry of assigned){
      const place=atlas.get(entry.place);
      const route=button('',()=>visit(place),'skyRoute','medic');
      const body=el('span');
      body.append(el('strong','',pair(entry)),el('small','',rescueLabel(entry)+' · '+place.name+' / '+atlas.get(place.system).name));
      route.append(body,icon('arrow'));bar.append(route);
      // The private game fix and a jump destination are never a rescue origin.
      const start=reports.find(r=>r.id===entry.helper&&r.status==='at'&&age(r)<atlas.freshMs);
      if(!start||entry.arrived||age(entry)>=atlas.freshMs)continue;
      const a=point(start.place),b=point(entry.place);
      if(!a||!b||a===b)continue;
      const dx=(b[1]-a[1])*12,dy=(b[2]-a[2])*8,len=Math.hypot(dx,dy);
      g.save();g.translate(a[1]*12,a[2]*8);g.rotate(Math.atan2(dy,dx));
      g.strokeStyle='#72f8d3';g.lineWidth=5;g.setLineDash([12,10]);
      g.beginPath();g.moveTo(50,0);g.lineTo(len-56,0);g.stroke();
      g.setLineDash([]);g.beginPath();g.moveTo(len-79,-15);g.lineTo(len-57,0);g.lineTo(len-79,15);g.stroke();
      g.restore();lines++;
    }
    if(lines)bar.append(el('small','muted',t('navLines')));
  }
  function drawMap(){
    const line=find('.skyTrail');line.replaceChildren();
    for(const p of atlas.path(selected)){
      if(line.childElementCount)line.append(el('span','muted','›'));
      line.append(button(p.name,()=>visit(p),'textlink'));
    }
    const nodes=[[focus,50,46],...focus.children.map((p,i)=>[p,...slots[focus.children.length][i]])];
    space(nodes);
    const bodies=find('.skyBodies');bodies.replaceChildren();
    const inNode=(obj,p)=>obj&&(obj===p||p!==focus&&atlas.path(obj).includes(p));
    routes(nodes,inNode);
    for(const [p,x,y] of nodes){
      const list=reports.filter(r=>inNode(atlas.get(r.place),p));
      const self=inNode(local,p);
      const b=button('',()=>visit(p),'skyBody '+p.type+(focus===p?' center':'')+(self?' here':''));
      b.style.left=x+'%';b.style.top=y+'%';b.style.setProperty('--glow',p.color);
      press(b,selected===p);
      const marker=el('span','world');
      marker.append(p.type==='station'?icon('box'):globe(p));
      b.append(marker,el('span','worldName',p.name));
      if(self)marker.append(el('i','skySelf'));
      if(list.length){
        const fresh=list.filter(r=>age(r)<atlas.freshMs);
        const kind=!fresh.length?'stale':fresh.some(r=>r.status==='sos'&&!r.helper)?'sos':fresh.some(r=>r.helper)?'rescue':fresh.every(r=>r.status==='bound')?'bound':'';
        const count=el('span','skyCount '+kind,(kind==='bound'?'↗ ':kind==='rescue'?'+ ':'')+list.length);
        marker.append(count);
      }
      const title=[p.name,self?t('navChip'):'',...list.map(r=>(r.helper?pair(r)+' · '+rescueLabel(r):byId(r.id)?.name+' · '+statusText(r.status))+' · '+atlas.get(r.place).name)].filter(Boolean).join(' / ');
      b.title=title;b.setAttribute('aria-label',title);bodies.append(b);
    }
    find('.skyFoot .mono').textContent='#'+selected.code+' · '+selected.name+'  /  '+t('navChart');
    find('.skyFoot .muted').textContent=t('navClick');
  }
  function picker(report){
    const q=el('input');q.type='search';q.placeholder=t('navBrowse');q.setAttribute('aria-label',q.placeholder);
    const items=el('div','skyLookup');
    const refresh=()=>{
      items.replaceChildren();
      for(const sys of atlas.systems){
        const matches=atlas.search(q.value,sys.id);
        if(!matches.length)continue;
        items.append(el('small','',sys.name));
        for(const p of matches){
          const b=button('#'+p.code+'  ·  '+p.name,()=>{
            if(report)chooseStatus(p);
            else{close();visit(p);}
          },'skyLookupItem');
          if(p.region)b.append(el('span','muted',atlas.get(p.region).name));
          items.append(b);
        }
      }
      if(!items.childElementCount)items.append(el('p','muted',t('empty')));
    };
    q.oninput=refresh;refresh();
    modal(t(report?'navChoice':'navBrowse'),q,items);
  }
  function chooseStatus(p){
    const prev=mine()?.at||0;
    const box=el('div','stack');
    for(const status of atlas.statuses){
      box.append(button(statusText(status),()=>ask(t('navSend'),statusText(status)+' · '+namePath(p),
        ()=>send({op:'report',place:p.id,status,previous:prev})),status==='sos'?'danger':''));
    }
    modal(p.name,el('p','muted',namePath(p)),box);
  }

  function rescueControls(entry,area){
    const controls=el('div','skyRescueActions');
    for(const [act,key] of [['take','navTake'],['arrive','navArrive'],['release','navRelease']]){
      if(!atlas.canRescue(act,entry,board().me,reports))continue;
      const command=atlas.rescueCommand(act,entry);
      const action=button(t(key),()=>ask(t(key),byId(entry.id)?.name+' · '+namePath(atlas.get(entry.place)),
        ()=>send(command),act==='release'),act==='release'?'danger':'',act==='release'?'close':'medic');
      action.disabled=!online();controls.append(action);
    }
    if(controls.childElementCount)area.append(controls);
  }
  function drawReports(){
    const area=find('.skyReports'),actions=find('.skyManual');
    area.replaceChildren();actions.replaceChildren();
    find('.skyCrew h2').textContent=t('navList');
    find('.skyCrew .mono').textContent=canReport?(online()?String(reports.length):t('reconnecting')):'';
    if(!canReport){
      area.append(el('p','muted',t('navRoom')));
      if(mic)actions.append(el('p','muted',mic.questions()));
      return;
    }
    for(const entry of [...reports].sort((a,b)=>Number(b.status==='sos')-Number(a.status==='sos'))){
      const person=byId(entry.id),place=atlas.get(entry.place);
      if(!place||!person)continue;
      const delay=age(entry),old=delay>=atlas.freshMs;
      const row=button('',()=>{visit(place);find('.skyTrail').scrollIntoView({block:'nearest'});},'skyCall '+entry.status+(old?' stale':''));
      const stamp=delay<60000?t('navNow'):Math.floor(delay/60000)+' '+t('navMin');
      const detail=[stamp,old?t('navOld'):'',person.online?'':t('offline')].filter(Boolean).join(' · ');
      row.append(el('strong','',entry.helper?pair(entry):person.name),el('span','',(entry.status==='sos'?rescueLabel(entry):statusText(entry.status))+' · '+place.name),
        el('span','muted',atlas.get(place.system).name+' / '+detail));area.append(row);
      if(entry.status==='sos')rescueControls(entry,area);
    }
    if(!reports.length)area.append(el('p','muted',t('navEmpty')));
    const previous=mine();
    if(previous){
      const clear=button(t('navDrop'),()=>ask(t('navDrop'),namePath(atlas.get(previous.place)),
        ()=>send({op:'report',status:'clear',previous:previous.at}),true),'textlink');
      clear.disabled=!online();actions.append(clear);
    }
    actions.append(el('p','muted',t('navLife')));
    if(mic){
      const hints=el('details','skyHelp');
      hints.append(el('summary','',t('navMic')+' · '+t('navReport')));
      for(const line of mic.examples())hints.append(el('p','muted',line));
      for(const k of ['navVoice','navVoice2','navVoice3','navCode','navConfirm','navCancel'])hints.append(el('p','muted',t(k)));
      hints.open=helpOpen;hints.ontoggle=()=>{helpOpen=hints.open;};actions.append(hints);
    }
  }
  let helpOpen=false;
  function refreshAge(){
    const n=reports.length,old=reports.filter(r=>age(r)>=atlas.freshMs).length;
    reports=reports.filter(r=>age(r)<atlas.ttlMs);
    if(tab()==='navigation'&&board()){
      if(n!==reports.length||old)drawMap();
      drawReports();
    }
  }
  function draw(){
    if(tab()!=='navigation')return;
    const tabs=find('.skySystems'),bar=find('.skyActions');
    tabs.replaceChildren();bar.replaceChildren();
    for(const p of atlas.systems){
      const b=button(p.name,()=>visit(p));
      press(b,focus.system===p.id);tabs.append(b);
    }
    const lookup=button(t('navBrowse'),()=>picker(false),'','scout');
    bar.append(lookup);
    if(mic)bar.append(button(t(mic.active()?'navMute':'navMic'),mic.start,'skyMic'));
    if(canReport){
      const speak=button(t('navReport'),()=>picker(true),'primary','send');
      speak.disabled=!online();bar.append(speak);
    }
    drawMap();drawFix();drawReports();
  }
  function receive(data){
    const was=reports;
    timeOffset=data.clock-Date.now();
    canReport=true;
    reports=data.reports.filter(r=>atlas.get(r.place)&&atlas.statuses.includes(r.status)&&age(r)<atlas.ttlMs);
    if(!tick)tick=setInterval(refreshAge,15000);
    const latest=reports[0];
    if(latest&&latest.id!==board()?.me&&age(latest)<15000&&!was.some(r=>r.id===latest.id&&r.at===latest.at)&&tab()==='navigation'){
      flash([byId(latest.id)?.name,statusText(latest.status),atlas.get(latest.place).name].join(' · '));
    }
  }
  function clear(){
    clearInterval(tick);tick=null;reports=[];canReport=false;
    source=local=target=null;stamp='';follow=true;selected=focus=atlas.systems[0];
    find('.skyReports').replaceChildren();find('.skyRoutes').replaceChildren();find('.skyBodies').replaceChildren();find('.skyFix').replaceChildren();
  }
  return {draw,updateFrame,receive,clear,mic:value=>mic=value};
}
