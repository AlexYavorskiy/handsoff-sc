const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const java = fs.readFileSync('app/src/main/java/local/vektor/GameLink.java','utf8');
const panel = ['language.js','dictionary.js','layouts.js','voice.js','merge.js','sync.js','landing.js','room.js','internet.js','cloud.js','crew.js','panel.js'].map(f=>fs.readFileSync('app/src/main/assets/'+f,'utf8')).join('\n');
const whitelist = new Set([...java.matchAll(/"(v_[a-z0-9_]+)"/g)].map(m=>m[1]));

function fixture(language="ru") {
  const elements = {}, presses = [];
  let tick;
  const element = () => ({
    classList:{toggle(){},remove(){},add(){}},dataset:{},setAttribute(){},append(){},querySelector:element,
    showModal(){this.open=true;},close(){this.open=false;},value:''
  });
  const get = id=>elements[id]??=element();
  const context = vm.createContext({
    TextEncoder,navigator:{language},Option:class {},crypto:require("node:crypto").webcrypto,clearInterval(){},
    document:{getElementById:get,createElement:element,querySelector:element,querySelectorAll:()=>[]},
    window:{Vektor:{listen(){},cancelVoice(){},connect(){},disconnect(){},press(id){presses.push(id);}}},
    performance:{now:()=>context.time},time:0,
    setTimeout(){},clearTimeout(){},setInterval(cb){tick=cb;}
  });
  const run = script=>vm.runInContext(script,context);
  run(panel);
  const event=(ev,obj)=>context.window.feed(ev,JSON.stringify(obj));
  const frame=run('({...demoFrame,note:""})');
  return {run,event,frame,presses,get,advance:()=>{context.time+=1600;tick();}};
}
test('all UI actions match the native catalog, in both toggle directions',()=>{
  const {run}=fixture();
  const identifiers=run(`(() => {
    const ids=[];
    for (page=0;page<5;page++) for(job=0;job<3;job++) for(const op of [2,6,7,8,11]){
      for (const enabled of [true,false]) {
        data={...demoFrame,op,mode:enabled?1:2,doors:enabled?1:2,locks:enabled?1:2,
          gear:enabled?1:3,vtol:enabled?1:3,lights:enabled,coupled:enabled,limit:enabled,
          gsafe:enabled,prox:enabled,generators:enabled,engines:enabled};
        for(const item of keys()) if(item.id)ids.push(item.id);
      }
    }
    return ids;
  })()`);
  assert.equal(whitelist.size,46);
  assert.deepEqual(new Set(identifiers),whitelist);
});
test('demo stays local, live input requires fresh telemetry and action support',()=>{
  const {run,event,frame,presses,advance}=fixture();
  run("perform(0,'v_atc_request'); state='connecting';");
  event('frame',frame);
  run("perform(0,'v_atc_request')");
  assert.deepEqual(presses,[]);
  event('catalog',['v_atc_request']);
  run("perform(1,'v_retract_landing_system');perform(0,'v_atc_request')");
  assert.deepEqual(presses,['v_atc_request']);
  assert.equal(run("state"),'live');
  advance();
  assert.equal(run("state"),'stale');
  run("perform(0,'v_atc_request')");
  event('frame',{...frame,note:'Открыто меню игры'});
  run("perform(0,'v_atc_request')");
  assert.equal(presses.length,1);
});
test('moving gear and unavailable settings do not allow commands',()=>{
  const {run}=fixture();
  for (const gear of [0,2,4,undefined]) assert.equal(run('data.gear='+gear+';keys()[1].id'),null);
  assert.equal(run('data.coupledEnabled=false;page=1;keys()[4].id'),null);
});
test('confirmation becomes invalid on ship change',()=>{
  const {run,event,frame,get,presses}=fixture();
  run("state='connecting';page=1;");
  event('catalog',['v_power_set_thrusters_off']);
  event('frame',frame);
  get("buttons").onclick({target:{closest:()=>({dataset:{i:0,id:"v_power_set_thrusters_off"}})}});
  assert.equal(get("guard").open,true);
  event('frame',{...frame,ship:"Another ship"});
  assert.equal(get("guard").open,false);
  get("yes").onclick();
  assert.equal(presses.length,0);
});
test('model change restores correct slots, including label and empty slots',()=>{
  const {run,event,frame}=fixture();
  run("state='connecting'");
  const a={...frame,shipKey:'class:A'};
  event('frame',a);
  run(`const r=defaults(shipProfile(),0);replacement(r,0,'gear');r[0].label="Опоры";
    replacement(r,2,'');profiles[shipProfile()]={0:r};`);
  assert.equal(run("keys()[0].title"),'Опоры');
  assert.equal(run("keys()[1].id"),'v_atc_request');
  assert.equal(run("keys()[2].id"),null);
  event('frame',{...a,shipKey:'class:B'});
  assert.equal(run("keys()[0].id"),'v_atc_request');
  event('frame',{...a,ship:'Другое локализованное имя',gear:1});
  assert.equal(run("keys()[0].id"),'v_deploy_landing_system');
  assert.equal(run("keys()[0].title"),'Опоры');
});
test('server metrics are independent of piloting and disappear when debug data stops',()=>{
  const {run,event,get}=fixture();
  run("state='connecting'");
  get('diagnostics').showModal();
  event('frame',{debug:{server:0,fps:72,shard:'<b>test</b>'}});
  assert.equal(get('rate').textContent,'0');
  assert.match(get('metrics').innerHTML,/72/);
  assert.match(get('metrics').innerHTML,/&lt;b&gt;test/);
  event('frame',{});
  assert.equal(get('rate').textContent,'—');
  assert.match(get('metrics').innerHTML,/Game Telemetry Debug Info/);
});
test('hands-free accepts only whole, addressed phrases and never reverses an action',()=>{
  const {run,event,frame,presses}=fixture();
  run("state='connecting'");
  event('frame',frame);event('catalog',['v_lights_on','v_lights_off']);
  run(`for(const s of ['включи фары','Вектор, не включи фары','Вектор, включи фары и выключи фары',
    'Вектор выключи фары'])recognize(s,true);`);
  assert.deepEqual(presses,[]);
  run("recognize('Вектор, включи фары!',true)");
  assert.deepEqual(presses,['v_lights_on']);
  event('frame',{...frame,lights:true});
  run("recognize('Вектор, включи фары!',true)");
  assert.deepEqual(presses,['v_lights_on']);
});
test('voice confirmation follows ship identity, not display name',()=>{
  const {run,event,frame,presses,get}=fixture();
  run("state='connecting'");
  event('frame',frame);event('catalog',['v_open_all_doors','v_retract_landing_system']);
  run("recognize('открой двери',false)");
  assert.equal(get('guard').open,true);
  event('frame',{...frame,shipKey:'class:B'});
  get('yes').onclick();
  assert.deepEqual(presses,[]);
  run("recognize('убери шасси',false)");
  assert.equal(get('guard').open,true);
  get('yes').onclick();
  assert.deepEqual(presses,['v_retract_landing_system']);
});
test('every command in the speech dictionary is known and maps to the native allowlist',()=>{
  const {run}=fixture();
  for(const [code,id,...names] of run('phrases')){
    assert.ok(whitelist.has('v_'+id));
    for (const name of names) {
      const m=run('matchSpeech('+JSON.stringify('Вектор, '+name+'!')+',true)');
      assert.equal(m.code,code);assert.equal(m.id,'v_'+id);
    }
  }
});
test('a late audio result is ignored after leaving the seat',()=>{
  const {run,event,frame,get}=fixture();
  run("state='connecting'");
  event('frame',frame);event('catalog',['v_lights_on']);
  get('speaker').showModal();
  run('recording={ticket:3,ship:shipProfile(),source:state}');
  assert.equal(run('stillCurrent(3)'),true);
  event('frame',{...frame,note:'Займите кресло пилота корабля'});
  assert.ok(!run('stillCurrent(3)'));
  assert.equal(get('speaker').open,false);
});

test('non-modal hands-free survives navigation and diagnostics, stops on manual mute',()=>{
  const {run,get}=fixture();
  run('asrReady=true');
  get('talk').onclick();
  get('handsFree').onclick();
  get('speaker').onclose();
  assert.equal(get('speaker').open,false);
  assert.equal(run('stillCurrent(1)'),true);
  run("perform(4,'v_lights_on'); select(2);");
  assert.equal(run('data.lights'),true);
  get('stats').onclick();
  assert.equal(run('stillCurrent(1)'),true);
  run("window.feed('mute','')");
  assert.equal(run('handsFree'),false);
  assert.equal(run('stillCurrent(1)'),false);
});
test('hands-free discards pending input on stale frames, ship change or Android background',()=>{
  for(const mode of ['stale','change','background']){
    const {run,event,frame,get,advance}=fixture();
    run("state='connecting';asrReady=true");
    event('catalog',['v_lights_on']);
    event('frame',frame);
    get('talk').onclick();get('handsFree').onclick();
    assert.equal(run('stillCurrent(1)'),true);
    if(mode==='stale')advance();
    if(mode==='change')event('frame',{...frame,shipKey:'class:new'});
    if(mode==='background')event('background',{});
    assert.equal(run('handsFree'),false);
    assert.equal(run('stillCurrent(1)'),false);
  }
});
test('custom directions follow slots and are scoped by ship and language',()=>{
  const {run}=fixture();
  run(`const r=defaults(shipProfile(),0);r[4].spoken={ru:['посадочный свет','погаси свет'],en:['light the way']};
      replacement(r,1,'lights'); profiles[shipProfile()]={0:r};`);
  assert.equal(run("conflict(profiles,shipProfile())"),null);
  run("recognize('Вектор, посадочный свет!',true)");
  assert.equal(run('data.lights'),true);
  run("recognize('Вектор, посадочный свет',true)");
  assert.equal(run('data.lights'),true);
  run("recognize('погаси свет',false)");
  assert.equal(run('data.lights'),false);
  assert.equal(run("matchSpeech('light the way')"),null);
  assert.equal(run("data.shipKey='demo:prospector';matchSpeech('погаси свет')"),null);
});
test('cannot shadow built-in phrases or use duplicate and negative phrases',()=>{
  const {run}=fixture();
  run("const r=defaults(shipProfile(),0);profiles[shipProfile()]={0:r};");
  for(const words of [['шасси вниз'],['Вектор, свет','СВЕТ!'],['не открывай'],['...'],['вектор']]){
    assert.ok(run("r[4].spoken={ru:"+JSON.stringify(words)+"};conflict(profiles,shipProfile())"));
  }
});
test('custom aliases still require confirmation for dangerous actions',()=>{
  const {run,get}=fixture();
  run("const r=defaults(shipProfile(),0);r[7].spoken={ru:['распахни','захлопни']};profiles[shipProfile()]={0:r};");
  run("recognize('Вектор, распахни',true)");
  assert.equal(get('guard').open,true);
  assert.equal(run('data.doors'),2);
  get('yes').onclick();
  assert.equal(run('data.doors'),1);
});
for(const [language,phrase] of Object.entries({ru:'Вектор, включи фары',en:'Vector, lights on',de:'Vektor, Licht an!',zh:'向量，开灯。'})){
  test('full dictionary and addressed phrase in '+language,()=>{
    const {run}=fixture(language);
    assert.equal(run('lang'),language);
    assert.equal(run('matchSpeech('+JSON.stringify(phrase)+',true).id'),'v_lights_on');
    assert.ok(run('Object.keys(controlNames).every(code=>choicesFor(code).length>0)'));
    assert.equal(run('new Set(phrases.map(row=>row[1])).size'),46);
    assert.ok(run('phrases.every(([code,id,...names])=>names.every(name=>matchSpeech(name).id==="v_"+id))'));
    assert.equal(run("matchSpeech(choicesFor('jump')[1][2]).abort"),true);
  });
}

function syncPeer(role,language='ru',initial='{}'){
  const p=fixture(language);
  p.run(`const sent=[];
    let persisted='${initial}',savedBase='';
    native.sync=value=>{sent.push(JSON.parse(value))};
    native.desktop=true;
    native.saveProfiles=x=>{persisted=x;return true};
    native.readSyncBase=()=>savedBase;
    native.saveSyncBase=x=>{savedBase=x;return true};
    profiles=JSON.parse(persisted);
    const config={ip:'192.168.10.8',role:'${role}',key:randomSyncId(),id:randomSyncId()};
    configureSync(config);
    if(pairing.role==='host')hosting=true;
    const profileKey='demo:titan';
    function edit(index,change){
      const section=layout(profiles,profileKey,0);
      change(section[index]);
      profiles[profileKey]={0:section};
      profilesEdited();
    }`);
  return p;
}
function exchangeProfiles(client,hub,choice=''){
  client.run(choice?'pollProfiles("'+choice+'")':'pollProfiles()');
  for(let i=0;i<5;i++){
    const job=client.run('sent.splice(0).filter(x=>x.op==="call").at(-1)');
    if(!job)return;
    const body=hub.run('JSON.stringify(hostResponse(JSON.parse('+JSON.stringify(job.body)+')))');
    client.event('sync',{kind:'reply',id:job.id,body});
  }
  throw Error('sync loop');
}
test('three devices merge offline labels and multilingual voice changes without changing the app language',()=>{
  const hub=syncPeer('host'),pc=syncPeer('client','en'),phone=syncPeer('client','zh');
  hub.run("edit(0,b=>b.label='Башня')");
  exchangeProfiles(pc,hub);exchangeProfiles(phone,hub);
  pc.run("edit(4,b=>b.spoken={en:['beam up','beam down']})");
  phone.run("edit(4,b=>{b.label='灯';b.spoken={zh:['照亮大地'],ru:['да будет свет']}})");
  exchangeProfiles(pc,hub);exchangeProfiles(phone,hub);exchangeProfiles(pc,hub);
  for(const p of [hub,pc,phone]){
    assert.equal(p.run("keys()[0].title"),'Башня');
    assert.equal(p.run("keys()[4].title"),'灯');
    assert.equal(p.run('profiles[profileKey][0][4].spoken.en[1]'),'beam down');
    assert.equal(p.run("syncRace"),null);
    assert.deepEqual(p.presses,[]);
  }
  assert.equal(pc.run("matchSpeech('vector beam up',true).id"),'v_lights_on');
  assert.equal(phone.run("matchSpeech('向量照亮大地',true).id"),'v_lights_on');
  assert.equal(hub.run("matchSpeech('вектор да будет свет',true).id"),'v_lights_on');
});
test('conflicting edits await a decision and preserve independent changes',()=>{
  const hub=syncPeer('host'),phone=syncPeer('client');
  exchangeProfiles(phone,hub);
  hub.run("edit(0,b=>b.label='Терминал')");
  phone.run("edit(0,b=>b.label='Ангар');edit(2,b=>b.label='Взлёт')");
  exchangeProfiles(phone,hub);
  assert.ok(phone.run('syncRace'));
  assert.equal(hub.run('keys()[0].title'),'Терминал');
  assert.equal(phone.run('keys()[0].title'),'Ангар');
  exchangeProfiles(phone,hub,'remote');
  assert.equal(phone.run('keys()[0].title'),'Терминал');
  assert.equal(hub.run('keys()[2].title'),'Взлёт');
  assert.equal(phone.run('syncRace'),null);
});
test('a concurrent write cannot overwrite another revision, and editor prevents remote commits',()=>{
  const hub=syncPeer('host');
  assert.equal(hub.run("const r=hostRev;edit(1,b=>b.label='Шасси');hostResponse({op:'put',rev:r,book:{}}).status"),'retry');
  hub.get('editor').showModal();
  assert.equal(hub.run("hostResponse({op:'put',rev:hostRev,book:profiles}).status"),'busy');
});
test('no secrets or unknown fields can enter sync data, and no unknown control is accepted',()=>{
  const h=syncPeer('host');
  h.run("edit(1,b=>{b.label='Шасси';b.unknown='secret'})");
  assert.doesNotMatch(h.run("JSON.stringify(hostResponse({op:'get'}))"),/secret|passphrase|playerName|shard|token/);
  assert.throws(()=>h.run("const fake=JSON.parse(JSON.stringify(profiles));fake[profileKey][0][0].code='v_self_destruct';canonicalProfiles(fake)"));
  assert.throws(()=>h.run(`canonicalProfiles(JSON.parse('{"__proto__":{}}'))`));
  assert.throws(()=>h.run("const bad=JSON.parse(JSON.stringify(profiles));bad[profileKey][0][0].spoken={de:['licht an']};canonicalProfiles(bad)"));
  assert.equal(h.run("parseCode('8.8.8.8/'+config.key)"),null);
  assert.equal(h.run("parseCode(profileCode(config)).key===config.key"),true);
});
test('saved baseline survives reopening and recognises an intentional reset',()=>{
  const hub=syncPeer('host'),c=syncPeer('client');
  hub.run("edit(1,b=>b.label='Опоры')");
  exchangeProfiles(c,hub);
  c.run("resetSync();profiles=JSON.parse(persisted);configureSync(config);edit(1,b=>b.label='')");
  exchangeProfiles(c,hub);
  assert.equal(hub.run('profiles[profileKey][0][1].label'),'');
  assert.equal(c.run('syncRace'),null);
});

function approach(language="ru"){
  const p=fixture(language);
  p.run("const outputs=[]; native.altitude=(lang,m)=>outputs.push(m); select(4);state='connecting'");
  const step=(ms,radar,vsi=-2,extra={})=>{
    p.run("time+="+ms);
    p.event('frame',{...p.frame,radar,vsi,...extra});
  };
  return {...p,step,heard:()=>Array.from(p.run('outputs.filter(m=>m>0)'))};
}
test('landing uses the radar, never sea level or a default zero, and alerts are independent of proximity assist',()=>{
  const {step,get,run,heard}=approach();
  for(const height of [0,null,-1,undefined]){
    step(100,height);
    assert.equal(get('agl').textContent,'—');
    assert.notEqual(get('leg').textContent,'На поверхности');
  }
  step(100,.03,-.4,{proximity:5,prox:false});
  assert.equal(get('agl').textContent,'<0,1');
  assert.equal(get('leg').textContent,'Препятствие');
  step(100,1,-1,{landed:true});
  assert.equal(get('leg').textContent,'На поверхности');
  assert.equal(get('agl').textContent,'—');
  assert.equal(run('callouts'),false);
  assert.deepEqual(heard(),[]);
});
test('descent gates require consecutive samples, no repeated calls at hover, re-arm after a climb',()=>{
  const {step,get,heard,presses}=approach();
  get('announce').onclick();
  step(200,10.4);
  step(200,10);
  step(200,9.7);
  step(600,10.4,1);
  step(150,10.2);
  step(200,9.8);
  assert.deepEqual(heard(),[10]);
  step(900,12.4,3);
  step(600,10.6,-3);
  step(300,9.8,-3);
  assert.deepEqual(heard(),[10,10]);
  assert.deepEqual(presses,[]);
});
test('loss, seat change, game menu, ship switch, landing and jumps never replay old altitude',()=>{
  const {step,get,heard,advance,run}=approach();
  get('announce').onclick();
  step(100,51);
  advance();
  assert.equal(get('agl').textContent,'—');
  assert.equal(run('outputs.at(-1)'),-1);
  step(100,49);
  step(100,31,-1,{note:'Открыто меню игры'});
  step(100,29);
  step(100,21);
  step(100,19,-2,{shipKey:'other'});
  step(100,11);
  step(100,9,-2,{landed:true});
  step(100,8);
  step(100,0);
  step(100,4);
  step(200,3.8,1);
  step(500,2.9,1);
  step(100,101,-1);
  step(100,1,-1);
  assert.deepEqual(heard(),[]);
  run("select(1)");
  step(100,2.1);step(200,1.9);
  assert.deepEqual(heard(),[]);
});
test('rapid descent gives only the lowest current gate and skips stale callouts',()=>{
  const {get,heard,step,run}=approach();
  get('announce').onclick();
  step(200,5.4,-12);step(200,2.95,-12);
  step(100,1.95,-10);step(100,.97,-10);
  assert.deepEqual(heard(),[3]);
  get('announce').onclick();
  assert.equal(run('outputs.at(-1)'),-1);
  step(800,13,16);step(400,10.5,-6);step(200,9.8,-4);
  assert.deepEqual(heard(),[3]);
});
test('simulated approach has bounded history, no game inputs, one call per crossing and stops at touchdown',()=>{
  const {get,run,presses}=fixture();
  run("const heights=[];native.altitude=(l,h)=>{if(h>0)heights.push(h)};select(4)");
  get('announce').onclick();get('trial').onclick();
  run('for(time=100;time<30000;time+=100)render()');
  assert.deepEqual(Array.from(run('heights')),[100,50,30,20,10,5,3,2,1]);
  assert.equal(run('track.history.length'),151);
  run('render()');
  assert.equal(get('leg').textContent,'На поверхности');
  assert.equal(run('voiceActive'),false);
  assert.deepEqual(presses,[]);
});
test('screen preferences survive reopening without leaking to another device during profile sync',()=>{
  const laptop=syncPeer('host'),phone=syncPeer('client');
  for(const p of [laptop,phone])p.run("let screenJson='';native.saveDisplay=x=>{screenJson=x;return true};native.readDisplay=()=>screenJson");
  laptop.get('instrumentsOnly').onclick();
  laptop.run("native.altitude=()=>{};select(4);edit(1,b=>b.label='Опоры')");
  laptop.get('announce').onclick();
  phone.get('buttonsOnly').onclick();
  exchangeProfiles(phone,laptop);
  assert.equal(phone.run("keys()[1].title"),'Опоры');
  assert.equal(laptop.run("keys()[1].title"),'Опоры');
  for(const p of [laptop,phone])p.run("page=2;displayRole='combined';callouts=false;initLanding();render()");
  assert.equal(laptop.run("displayRole+' '+page+' '+callouts"),'instruments 4 true');
  assert.equal(phone.run("displayRole+' '+page+' '+callouts"),'buttons 0 false');
  assert.ok(laptop.get('actions').hidden);
  assert.ok(phone.get('instruments').hidden);
  assert.doesNotMatch(laptop.run("JSON.stringify(hostResponse({op:'get'}))"),/callouts|instruments|screenJson/);
});
test('no local voice disables announcements and preserves telemetry on all four languages',()=>{
  for(const language of ['ru','en','de','zh']){
    const {step,get,run,event}=approach(language);
    get('announce').onclick();step(100,21);
    event('altitudeError','');
    assert.equal(run('callouts'),false);
    assert.equal(get('agl').textContent,'21');
    assert.ok(get('toast').textContent.length>10);
    if(language!=='ru')assert.doesNotMatch(get('toast').textContent,/[а-яА-Я]/);
  }
});

function squad(){
  const p=fixture();
  p.run(`
    const leader='A'.repeat(32),eng='B'.repeat(32),med='C'.repeat(32);
    const group=createCrew('Вега','pilot',leader);
    let seq=0;
    const cmd=(secret,op,q={})=>group.handle({secret,op,seq:++seq,...q});
    cmd(eng,'join',{name:'Ира',role:'engineer'});
    cmd(med,'join',{name:'Echo',role:'medic'});
  `);
  return p.run;
}
test('leader controls assignments, lock, checks and removal, names are unique',()=>{
  const r=squad();
  assert.equal(r("cmd('D'.repeat(32),'join',{name:'echo',role:'crew'}).error"),'taken');
  assert.equal(r("cmd('D'.repeat(32),'join',{name:'<svg>',role:'crew'}).error"),'identity');
  assert.equal(r("cmd(eng,'role',{to:3,role:'pilot'}).error"),'denied');
  assert.equal(r("cmd(med,'check',{round:0}).error"),'denied');
  assert.equal(r("cmd(med,'remove',{to:1}).error"),'denied');
  assert.equal(r("cmd(leader,'role',{to:3,role:'scout'}).board.people[2].role"),'scout');
  assert.equal(r("cmd(eng,'role',{to:2,role:'crew'}).board.people[1].role"),'crew');
  assert.ok(r("cmd(leader,'lock',{locked:true}).board.locked"));
  assert.equal(r("cmd(leader,'remove',{to:3}).board.people.length"),2);
  assert.equal(r("cmd(med,'poll').error"),'gone');
  assert.equal(r("cmd(med,'join',{name:'Echo',role:'medic'}).error"),'locked');
});
test('new round, role reassignment and disconnect invalidate readiness',()=>{
  const r=squad();
  assert.equal(r("cmd(leader,'check',{round:0}).board.round"),1);
  assert.equal(r("cmd(eng,'ready',{round:1,state:'ready',role:'engineer'}).board.people[1].ready"),'ready');
  assert.equal(r("cmd(leader,'role',{to:2,role:'gunner'}).board.people[1].ready"),'pending');
  assert.equal(r("cmd(eng,'ready',{round:1,state:'ready',role:'engineer'}).error"),'expired');
  r("cmd(leader,'check',{round:1})");
  assert.equal(r("cmd(eng,'ready',{round:1,state:'ready',role:'gunner'}).error"),'expired');
  r("cmd(eng,'ready',{round:2,state:'ready',role:'gunner'});time+=10001");
  assert.equal(r("cmd(leader,'poll').board.people[1].online"),false);
  assert.equal(r("cmd(eng,'poll').board.people[1].ready"),'pending');
  assert.equal(r("time+=90001;cmd(leader,'poll').board.people.length"),1);
});
test('direct task, per-member receipt, completion, idempotency, cancellation and scoped fields',()=>{
  const r=squad();
  const task=r("cmd(leader,'order',{action:'cover',to:2,seq:8,game:'private'}).board.orders[0]");
  assert.equal(task.author,1);
  assert.equal(r("cmd(leader,'order',{action:'cover',to:2,seq:8}).board.orders.length"),1);
  assert.equal(r("cmd(med,'poll').board.orders.length"),0);
  assert.equal(r("cmd(med,'reply',{order:1,state:'accepted'}).error"),'expired');
  assert.equal(r("cmd(eng,'reply',{order:1,state:'done'}).error"),'expired');
  assert.equal(r("cmd(eng,'reply',{order:1,state:'accepted'}).board.orders[0].replies[0].state"),'accepted');
  assert.equal(r("cmd(eng,'reply',{order:1,state:'done'}).board.orders[0].replies[0].state"),'done');
  assert.doesNotMatch(r("JSON.stringify(cmd(leader,'poll'))"),/secret|game|private|AAAAAA|BBBBBB|CCCCCC/);
  assert.equal(r("cmd(leader,'cancel',{order:1}).board.orders.length"),0);
  assert.equal(r("cmd(eng,'order',{action:'v_lights_on',to:0}).error"),'denied');
  assert.equal(r("cmd(eng,'order',{action:'ramp',to:0}).board.orders[0].replies.length"),2);
  assert.equal(r("cmd(med,'reply',{order:2,state:'declined'}).board.orders[0].replies[0].state"),'declined');
});
test('crew invitations cannot be interchanged with personal pairing codes; no public IPs',()=>{
  const {run}=fixture();
  run("const invitation='CREW1/100.100.1.5/'+'A'.repeat(32)");
  assert.equal(run("crewParse(invitation).ip"),'100.100.1.5');
  assert.equal(run("parseCode(invitation)"),null);
  assert.equal(run("crewParse('192.168.0.5/'+'A'.repeat(32))"),null);
  for(const ip of ['100.128.1.5','8.8.8.8','192.168.2.999','127.0.0.1','host.invalid'])
    assert.equal(run("crewParse(invitation.replace('100.100.1.5','"+ip+"'))"),null);
});
test('local training needs no game and only a second positive confirmation sends a voice request',()=>{
  const {run,get,presses}=fixture();
  run("state='offline';crewStart('Vega','pilot','demo');handsFree=true");
  run("recognize('Экипаж, проверка готовности.',true)");
  assert.ok(get('crewPrompt').open);
  assert.equal(run("crewBoard.round"),0);
  run("recognize('Экипаж, отмена.',true)");
  assert.equal(run("crewBoard.round"),0);
  run("recognize('Экипаж, проверка готовности.',true);recognize('Экипаж подтверждаю.',true)");
  assert.equal(run("crewBoard.round"),1);
  run("recognize('Экипаж, я готов.',true);recognize('Экипаж, подтверждаю',true)");
  assert.equal(run("crewMe().ready"),'ready');
  run("recognize('Экипаж, инженер, проверь рампу',true)");
  assert.equal(run('crewPending.q.to'),2);
  run('time+=15001;crewConfirm()');
  assert.equal(run('crewBoard.orders.length'),1);
  run("recognize('Экипаж, Nova, проверь рампу.',true);crewConfirm()");
  assert.equal(run('crewBoard.orders[0].replies[0].id'),2);
  run("recognize('Экипаж принял.',true);crewConfirm();recognize('Экипаж выполнена.',true);crewConfirm()");
  assert.equal(run("crewBoard.orders[1].replies[0].state"),'done');
  assert.deepEqual(presses,[]);
});
test('crew-only microphone is available outside pilot seat and cannot execute controls',()=>{
  const {run,get,presses}=fixture();
  run("crewStart('Pilot','pilot','demo');state='offline';$('crewDialog').showModal()");
  get('crewVoice').onclick();
  assert.equal(run("crewVoiceOnly&&!voiceBlocked()"),true);
  run("state='live';catalog=new Set(['v_lights_on']);recognize('Вектор, включи фары',true)");
  assert.deepEqual(presses,[]);
  run("crewCheck();handsFree=true;recognize('Экипаж, готов',true);crewSubmit({op:'check',round:1})");
  assert.equal(run('crewPending'),null);
  assert.equal(run("crewMe().ready"),'pending');
});
test('ambiguous roles or multiple open tasks require a manual choice',()=>{
  const {run}=fixture();
  run("crewStart('Pilot','pilot','demo');handsFree=true;crewSubmit({op:'role',to:3,role:'engineer'})");
  run("recognize('Экипаж, инженер, проверь рампу',true)");
  assert.equal(run('crewPending'),null);
  run("crew.host.handle({op:'order',secret:crew.training[1].secret,seq:200,to:1,action:'assist'});crewHostView();recognize('Экипаж, принял',true)");
  assert.equal(run('crewBoard.orders.length'),2);
  assert.equal(run('crewPending'),null);
});
for(const language of ['ru','en','de','zh']){
  test('crew confirmations and aborts in '+language,()=>{
    const {run}=fixture(language);
    run("crewStart('Vega','pilot','demo');handsFree=true;recognize(crewPhrase('check'),true);recognize(crewPhrase('confirm'),true)");
    assert.equal(run('crewBoard.round'),1);
    run("recognize(crewPhrase('ramp'),true);recognize(crewPhrase('abort'),true)");
    assert.equal(run('crewBoard.orders.length'),1);
    run("recognize(crewPhrase('wait'),true);recognize(crewPhrase('confirm'),true)");
    assert.equal(run("crewMe().ready"),'wait');
  });
}

test('short invitation codes are case insensitive and distinct from LAN and profile codes',async()=>{
  const {run}=fixture();
  assert.equal(run("readRoomCode('k7pm-4d xr')"),'K7PM4DXR');
  assert.equal(run("readRoomCode('K7PMO0IR')"),'');
  assert.equal(run("readRoomCode('https://host.example/K7PM4DXR')"),'');
  assert.equal(run("readRoomCode('CREW1/192.168.1.1/'+'A'.repeat(32))"),'');
  assert.equal(run("crewParse('K7PM-4DXR')"),null);
  assert.equal(run("parseCode('K7PM-4DXR')"),null);
  assert.equal(run("Array.from({length:60},newRoomCode).every(code=>readRoomCode(displayRoomCode(code))===code&&code.length===8)"),true);
  const a=await run("roomAddress('K7PM4DXR')");
  assert.equal(a,await run("roomAddress(readRoomCode('k7pm-4dxr'))"));
  assert.match(a,/^hsc1-[a-f0-9]{64}$/);
});
function mockChannel(){
  const p=fixture();
  p.run(`
    const secret='C'.repeat(32), owner='B'.repeat(32), authority=createCrew('Pilot','pilot',owner);
    const relay=new CrewInternet(true,{request:q=>authority.handle(q)});
    relay.current={};relay.code='K7PM4DXR';
    function mock(){
      const callbacks={};
      const sock={serialization:'raw',out:[],on(k,f){callbacks[k]=f},
        send(body){this.out.push(JSON.parse(body))},
        post(q,code='K7PM4DXR'){callbacks.data(JSON.stringify({id:1,code,q}))},
        close(){this.closed=true;callbacks.close?.();}};
      relay.accept(sock,relay.current);
      return sock;
    }
    const join={op:'join',name:'Scout',role:'scout',secret};
  `);
  return p;
}
test('only the correct code and an authorized first message reach the room',()=>{
  const {run,presses}=mockChannel();
  run("const a=mock(), b=mock();a.post(join,'AAAA7777');b.post({op:'order',action:'cover',to:0,secret})");
  assert.ok(run("a.closed&&b.closed&&!a.out.length&&!b.out.length"));
  assert.equal(run("authority.handle({op:'poll',secret:owner}).board.people.length"),1);
  assert.deepEqual(presses,[]);
});
test('WebRTC channel stays bound to its first member and never forwards arbitrary commands to the game',()=>{
  const {run,presses}=mockChannel();
  run("const a=mock();a.post(join);a.post({op:'press',id:'v_lights_on',seq:1,secret});");
  assert.equal(run("a.out[0].result.board.me"),2);
  assert.equal(run("a.out[1].result.error"),'denied');
  run("a.post({op:'check',seq:1,secret:owner,round:0})");
  assert.equal(run("a.closed"),true);
  assert.equal(run("authority.handle({op:'poll',secret:owner}).board.round"),0);
  assert.doesNotMatch(run("JSON.stringify(a.out)"),/secret|v_lights|BBBBBBBB|CCCCCCCC|crewKey|profiles/);
  assert.deepEqual(presses,[]);
});
test('rotation keeps connected members and refuses guests carrying an old code',()=>{
  const {run}=mockChannel();
  run("const a=mock();a.post(join);relay.current={};relay.code='BH2D5MPC';a.post({op:'poll',secret});const old=mock();old.post(join)");
  assert.equal(run('a.out[1].result.board.me'),2);
  assert.equal(run('a.out[1].resume'),'BH2D5MPC');
  assert.equal(run('old.closed'),true);
});
test('network selection is explicit and local room creation does not contact the signaling service',()=>{
  const {run,get}=fixture();
  run("let calls=0;native.crew=msg=>{calls++};window.Peer=class {constructor(){throw Error('unexpected network')}};window.RTCPeerConnection=class{};preferInternet=true;crewChoose('join')");
  assert.equal(get('crewCode').type,'text');
  run("crewStart('Player','pilot','join',{internet:true,code:'bad'})");
  assert.equal(run("crew"),null);
  assert.equal(run("calls"),0);
  get('crewLan').onclick();
  assert.equal(get('crewCode').type,'password');
  get('crewCreate').onclick();
  assert.equal(run("calls"),1);
  run("crewStart('Player','pilot','create',{ip:'10.0.1.2',key:'A'.repeat(32)})");
  assert.equal(run("!!crew.net"),false);
  assert.equal(run("calls"),2);
});

// Use the same private scope and modules as the native planner, without the DOM mount.
const navModules=['crew-server/web/languages.js','crew-server/web/systems.js','crew-server/web/navigation.js',
  'windows/navigation-voice.js','windows/crew-announcements.js','windows/planner-adapter.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');
function navigatorFixture(locale='ru',solo=false){
  const f=fixture(locale),{run,event,frame,get}=f;
  run('(()=>{'+navModules+'})()');
  run(`
    const spoken=[],packets=[],mic=[];
    native.narrate=(l,line,id)=>{if(id)spoken.push(line);};
    native.listen=t=>mic.push(t);
    setTimeout=(fn,ms)=>({fn,ms});
    const speak=(line)=>recognize(line,true);
    const complete=(success=true)=>{
      const id=spokenTurn.id;
      window.feed('uttered',String(success?id:-id));
      spokenTurn.timer.fn();
    };
    state='connecting';
    asrReady=true;
  `);
  event('frame',{...frame,shipKey:'',location:[{name:'Stanton'},{id:'Stanton2b'}],dest:'Levski',distance:5123000,eta:95,note:'Пешком'});
  if(!solo)run(`
    crew={cloud:true,id:31,online:true,socket:{readyState:1,send:v=>packets.push(JSON.parse(v))}};
    crewBoard={me:1,people:[{id:1,name:'Me',online:true},{id:2,name:'Alfa',online:true},{id:3,name:'Beta',online:false},
      {id:4,name:'Gamma',online:true}],orders:[]};
    for(const member of crewBoard.people)member.role='crew';
    const board=(reports,extra={})=>window.crewPlan.receive({reports,clock:Date.now(),...extra});
    board([]);
  `);
  get('talk').onclick();
  get('handsFree').onclick();
  get('speaker').onclose();
  assert.equal(run('handsFree'),true);
  return f;
}
test('read-only, on-foot queries are local and keep the microphone muted during playback',()=>{
  const {run,get,presses}=navigatorFixture('ru',true);
  assert.match(get('vocabulary').textContent,/Куда мы летим/);
  assert.equal(run('navigationOnly'),true);
  for(const [text,expected] of [['Где я?',/Деймар/],['Куда мы летим?',/Левски/],['Сколько осталось?',/5123 километра, 1 минута, 35 секунд/]]){
    const count=run('mic.length');
    run('speak('+JSON.stringify(text)+')');
    assert.match(run('spoken.at(-1)'),expected);
    assert.equal(run('recording'),null);
    run("speak('Вектор включить фары');window.feed('uttered','-900');resumeVoice()");
    assert.equal(run('mic.length'),count);
    run('complete()');
    assert.equal(run('mic.length'),count+1);
  }
  run("data={location:[],dest:'Levski'};speak('Где я?')");
  assert.match(run('spoken.at(-1)'),/не передала локацию/);
  run("complete();speak('Сколько осталось?')");
  assert.match(run('spoken.at(-1)'),/не передала/);
  run("complete();data={eta:0};speak('Сколько осталось?')");
  assert.match(run('spoken.at(-1)'),/0 секунд/);
  assert.deepEqual(presses,[]);
});
test('a report requires a separate named voice confirmation, never a button, echo, numeric code or generic yes',()=>{
  const {run,get}=navigatorFixture();
  run("speak('Экипаж, доложить позицию')");
  assert.match(run('spoken[0]'),/Деймар/);
  assert.equal(get('crewYes').hidden,true);
  assert.equal(run('crewPending.q.place'),undefined);
  run("speak('Экипаж, подтверждаю Деймар'); crewConfirm();");
  assert.equal(run('packets.length'),0);
  run('complete()');
  assert.equal(run('crewPending.timer.ms'),15000);
  for(const s of ['Экипаж, подтверждаю','Экипаж, подтверждаю Левски','Экипаж, подтверждаю 20']){
    run('speak('+JSON.stringify(s)+');complete()');
    assert.equal(run('packets.length'),0);
  }
  run("speak('Экипаж подтверждаю Деймор.');speak('Экипаж подтверждаю Деймар')");
  assert.equal(run('JSON.stringify(packets)'),JSON.stringify([{op:'report',place:'day',status:'at',previous:0}]));
  assert.equal(run('crewPending'),null);
  assert.equal(get('crewYes').hidden,false);
  assert.doesNotMatch(run('spoken.at(-1)'),/отправлен/);
  run("board([{id:1,place:'day',status:'at',at:Date.now()}],{ack:true})");
  assert.equal(run('spoken.at(-1)'),'Доклад отправлен');
});
test('navigation cancels on timeout, a changed fix, stale frame, session change, mute, no voice, and voice abort',()=>{
  for(const change of [
    'time=17000;crewPending.timer.fn()',
    "data.location=[{name:'Bloom'}];window.crewPlan.frame()",
    'time=1501;window.crewPlan.frame()',
    'crew.id++;window.crewPlan.frame()',
    "board([{id:1,place:'lev',status:'at',at:Date.now()}])",
    "window.feed('mute','')","speak('Экипаж, отмена')","window.feed('background','')","failure"
  ]){
    const {run}=navigatorFixture();
    run("speak('Экипаж доложить позицию')");
    run(change==='failure'?'complete(false)':'complete();'+change);
    run("if(spokenTurn)complete();speak('Экипаж подтверждаю Деймар')");
    assert.equal(run('packets.length'),0,change);
    assert.equal(run('crewPending'),null,change);
  }
});
test('no report is started for demo, empty, unsupported or disconnected navigation',()=>{
  for(const change of ["state='demo'","data={}","data.location=[{name:'UNKNOWN'}]","crew.online=false","state='offline'"]){
    const {run}=navigatorFixture();
    run(change+";speak('Экипаж доложить позицию');complete();speak('Экипаж подтверждаю Деймар')");
    assert.equal(run('packets.length'),0);
    assert.equal(run('crewPending'),null);
  }
});
test('crew summaries mark old reports, omit expired entries and deduplicate SOS and open help requests',()=>{
  const {run}=navigatorFixture();
  run(`board([{id:1,place:'sta',status:'sos',at:Date.now()},{id:2,place:'lev',status:'sos',at:Date.now()},
     {id:3,place:'grim',status:'bound',at:Date.now()-400000},{id:4,place:'day',status:'at',at:Date.now()-1800100}]);
     crewBoard.orders=[2,4].map(author=>({author,action:'assist',replies:[{id:1,state:'sent'}]}));
     speak('Где экипаж?')`);
  const summary=run('spoken.at(-1)');
  assert.match(summary,/Alfa.*эвакуация.*Левски.*Beta.*В пути.*Грим Хекс.*Устаревший.*Не в сети/);
  assert.doesNotMatch(summary,/Gamma|Деймар|Me,/);
  run("complete();speak('Кому нужна помощь?')");
  const help=run('spoken.at(-1)');
  assert.equal(help.match(/Alfa/g).length,1);
  assert.match(help,/Gamma/);
  assert.doesNotMatch(help,/Beta/);
  run("complete();board([]);crewBoard.orders[0].replies[0].state='done';crewBoard.orders[1].replies[0].state='declined';speak('Кому нужна помощь?')");
  assert.match(run('spoken.at(-1)'),/запросов помощи нет/);
  assert.equal(run('packets.length'),0);
});
test('all four languages support the spoken report and reject a conflicting server acknowledgement',()=>{
  for(const lang of ['ru','en','de','zh']){
    const {run}=navigatorFixture(lang);
    run("const examples=window.crewPlan.examples().split(' · ');speak(examples[4]);complete();speak(examples[5]);");
    assert.equal(run('packets[0].place'),'day');
    run("board([],{ack:true,error:'changed'})");
    assert.match(run('spoken.at(-1)'),/не отправлен|not sent|nicht gesendet|未能发送/);
  }
});
test('all 51 spoken Russian names round trip and a more detailed local name stays private',()=>{
  const {run,get}=navigatorFixture();
  const atlas=require('../crew-server/web/systems.js');
  for(const p of atlas.locations.values()){
    const command="data.location=[{name:"+JSON.stringify(p.name)+"}];speak('Экипаж, доложить позицию')";
    run(command);
    const example=get('crewConfirmHint').textContent.split('\n')[1];
    assert.ok(example.startsWith('Экипаж, подтверждаю '));
    run('complete();speak('+JSON.stringify(example)+')');
    assert.equal(run('packets.at(-1).place'),p.id,p.name);
    run("crew.awaiting=null;board([],{ack:true});complete()");
  }
  run("data.location=[{id:'Stanton2b'},{name:'Private Detail'}];speak('Где я?')");
  assert.match(run('spoken.at(-1)'),/Деймар.*Private Detail/);
  run("complete();speak('Экипаж доложить позицию');complete();speak('Подтверждаю Деймар')");
  assert.equal(run('packets.length'),52);
  assert.doesNotMatch(run('JSON.stringify(packets)'),/Private Detail|Stanton2b/);
});
test('a late speech acknowledgement cannot revive a cancelled confirmation or a muted microphone',()=>{
  const {run}=navigatorFixture();
  run("speak('Экипаж доложить позицию');const oldId=spokenTurn.id;window.feed('mute','');window.feed('uttered',String(oldId));");
  assert.equal(run('crewPending||recording||spokenTurn'),null);
  assert.equal(run('handsFree'),false);
  assert.equal(run('packets.length'),0);
});

function announcementFixture(language='ru'){
  const f=navigatorFixture(language);
  f.run(`
    let settingsJson='{}';
    native.saveDisplay=value=>{settingsJson=value;return true};
    native.readDisplay=()=>settingsJson;
    initLanding();
    const timers=new Set();
    setTimeout=(fn,ms)=>{const entry={fn,ms};timers.add(entry);return entry};
    clearTimeout=t=>timers.delete(t);
    const play=()=>{for(const t of [...timers])if(t.ms===240){timers.delete(t);t.fn()}};
    const base=Date.now()-400;
    const pos=(id=2,place='day',status='at',n=0)=>({id,place,status,at:base+n});
    const help=(author=2,id=1,state='sent',to=1)=>({author,id,action:'assist',to,replies:[{id:to,state}]});
    const orders=(...orders)=>crewUpdate({...crewBoard,orders});
    const toggle=(id,value)=>{$(id).checked=value;$(id).onchange()};
    native.listen=t=>{mic.push(t);window.feed('listening',t+'|')};
    window.feed('listening',recording.ticket+'|');
  `);
  return f;
}
test('only new peer reports are spoken even with no mic, game or map open',()=>{
  const {run,get,presses}=announcementFixture();
  assert.equal(get('crewAudio').hidden,false);
  run(`endVoice(true);state='offline';data={};
    const old=pos(3,'grim','bound');
    window.crewPlan.receive({reports:[old],clock:Date.now()},true);
    board([old,pos(1),pos(4,'lev','sos',-120000)]);play()`);
  assert.equal(run('spoken.length'),0);
  run("board([old,pos()]);play()");
  assert.match(run('spoken[0]'),/Alfa.*На месте.*Деймар.*Стэнтон/);
  run("complete();board([pos(),old]);play();board([pos(2,'blo','bound',1),old]);play()");
  assert.match(run('spoken[1]'),/Alfa.*В пути.*Блум.*Пайро/);
  run("complete();board([]);play()");
  assert.equal(run('spoken.length'),2);
  assert.equal(run('mic.length'),1);
  assert.equal(run('packets.length'),0);
  assert.deepEqual(presses,[]);
});
test('assist and evacuation requests have priority, no echo, no duplicate, no closed or other tasks',()=>{
  const {run}=announcementFixture();
  run(`orders(help(2),help(3,2,'done'),help(1,3,'sent',2),help(4,4,'sent',3),
    {...help(4,5),action:'cover'});board([pos(4),pos(2,'lev','sos')]);play()`);
  assert.match(run('spoken[0]'),/Alfa.*эвакуация.*Левски/);
  run('complete();play();complete();play()');
  assert.match(run('spoken[1]'),/Gamma.*Деймар/);
  assert.equal(run('spoken.length'),2);
  run("orders(help(2,7),help(3,8));play();complete();orders(help(2,7),help(3,8,'accepted'));play()");
  assert.equal(run('spoken.length'),3);
  assert.match(run('spoken[2]'),/Beta.*Нужна помощь/);
  assert.equal(run('packets.length'),0);
});
test('settings persist separately, immediately silence current and queued audio, manual questions still work',()=>{
  const {run,get}=announcementFixture();
  assert.equal(get('sayReports').checked,true);
  assert.equal(get('sayHelp').checked,true);
  run("board([pos()]);play();toggle('sayReports',false);play()");
  assert.equal(run('spokenTurn'),null);
  run("board([pos(3),pos(2,'lev','sos',1)]);play()");
  assert.match(run('spoken[1]'),/эвакуация/);
  run("orders(help(4));toggle('sayHelp',false);initLanding();play();board([pos(4,'lev','sos',2)]);play()");
  assert.equal(get('sayReports').checked,false);
  assert.equal(get('sayHelp').checked,false);
  assert.equal(run('spoken.length'),2);
  run("speak('Кому нужна помощь?');complete();toggle('sayReports',true);play()");
  assert.equal(run('spoken.length'),3);
  assert.match(run('spoken.at(-1)'),/Gamma/);
  run("board([pos(2,'day','at',3)]);play();initLanding()");
  assert.equal(run('spoken.length'),4);
  assert.equal(get('sayReports').checked,true);
  assert.equal(get('sayHelp').checked,false);
});
test('reconnect, room exit and Android background do not replay announcements',()=>{
  const {run}=announcementFixture();
  run(`board([pos()]);crew.online=false;window.crewPlan.reconnect();play();
    orders(help());board([pos(2,'grim','sos',1)]);play();`);
  assert.equal(run('spoken.length'),0);
  run(`orders(help(),help(3,2));play();window.feed('background','');
    board([pos(2,'day','at',2)]);window.feed('foreground','');play();`);
  assert.equal(run('spoken.length'),1);
  assert.equal(run('spokenTurn'),null);
  run(`board([pos(2,'blo','at',3)]);play();board([pos(2,'blo','at',3),pos(3)]);
    window.crewPlan.close();play()`);
  assert.equal(run('spoken.length'),2);
  assert.equal(run('spokenTurn'),null);
  assert.equal(run('handsFree'),false);
});
test('speech input and named confirmation run before a queued alert, then capture resumes without echo',()=>{
  const {run,presses}=announcementFixture();
  run(`window.feed('voiceStart',recording.ticket+'|');board([pos()]);play()`);
  assert.equal(run('spoken.length'),0);
  run(`speak('Экипаж доложить позицию');play();complete();play();`);
  assert.equal(run('spoken.length'),1);
  assert.equal(run('crewPending.named'),'day');
  run(`speak('Подтверждаю Деймар');play();board([pos(),pos(1)],{ack:true});play();complete();play()`);
  assert.equal(run('spoken[1]'),'Доклад отправлен');
  assert.match(run('spoken[2]'),/Alfa.*Деймар/);
  assert.equal(run('recording'),null);
  run(`speak('Экипаж, нужна помощь');complete()`);
  assert.equal(run('packets.length'),1);
  assert.equal(run('crewPending'),null);
  assert.ok(run('recording.idle'));
  assert.deepEqual(presses,[]);
});
test('withdrawn, expired and superseded updates are dropped, landing has priority',()=>{
  const {run}=announcementFixture();
  run(`board([pos()]);orders(help());orders();board([pos(2,'blo','at',2)]);
    window.crewPlan.announcements.landing();play()`);
  assert.equal(run('spoken.length'),0);
  run('time+=2000;play()');
  assert.match(run('spoken[0]'),/Блум/);
  run("complete();board([pos(3)]);board([]);play();orders(help(2,4));time+=61000;play()");
  assert.equal(run('spoken.length'),1);
});
test('help requests in non-cloud rooms, local languages and missing offline voice',()=>{
  for(const lang of ['ru','en','de','zh']){
    const {run}=announcementFixture(lang);
    run("crew.cloud=false;orders(help(2));play()");
    assert.equal(run('spoken[0]'),run("crewPerson(2).name+'. '+tr(taskNames.assist)+'.'"));
    run("complete(false);orders(help(3,2));play()");
    assert.equal(run('spoken.length'),1);
    assert.ok(run('recording.idle'));
  }
});

test('voice rescue asks for disambiguation, supports call sign, place and code, and always confirms',()=>{
  const {run,get,presses}=announcementFixture();
  run("board([pos(2,'day','sos'),pos(3,'lev','sos')]);speak('Экипаж, принимаю эвакуацию');complete()");
  assert.match(run('spoken.at(-1)'),/Несколько/);
  assert.equal(run('crewPending'),null);
  for(const name of ['Экипаж, принимает эвакуацию на Левске','Экипаж, беру эвакуацию Beta','Экипаж, принимаю эвакуацию Бета','Экипаж, принимаю эвакуацию 56']){
    run('speak('+JSON.stringify(name)+')');
    assert.match(get('crewQuestion').textContent,/Beta.*Levski/);
    run("speak('Экипаж подтверждаю');complete();speak('Экипаж отмена')");
    assert.equal(run('packets.length'),0);
  }
  run("speak('Экипаж, принимаю запрос на эвакуацию двадцать');complete();speak('Экипаж подтверждаю')");
  assert.equal(run("JSON.stringify(packets)"),run("JSON.stringify([{op:'rescue',act:'take',to:2,at:base,rev:0}])"));
  assert.deepEqual(presses,[]);
  run("crew.awaiting=null;board([{...pos(2,'day','sos'),rev:1,helper:1}],{ack:true});complete();speak('Экипаж прибыл на помощь');complete();speak('Экипаж подтверждаю')");
  assert.equal(run('packets[1].act'),'arrive');
  run("crew.awaiting=null;board([{...pos(2,'day','sos'),rev:2,helper:1,arrived:true}],{ack:true});complete();speak('Экипаж отменить вылет');complete();speak('Экипаж подтверждаю')");
  assert.equal(run('packets[2].act'),'release');
});
test('new assignment, cancellation, timeout or mute invalidates a voice rescue preview',()=>{
  for(const change of ["complete();board([])","board([{...pos(2,'day','sos'),helper:3,rev:1}])","window.feed('mute','')","complete();time+=16000"]){
    const {run}=announcementFixture();
    run("board([pos(2,'day','sos')]);speak('Экипаж беру эвакуацию');"+change+";speak('Экипаж подтверждаю')");
    assert.equal(run('packets.length'),0,change);
    assert.equal(run('crewPending'),null,change);
  }
});
test('a caller hears who is en route, no repeated SOS on arrival, all locales accept',()=>{
  for(const [language,command] of [['ru','Экипаж принимаю эвакуацию'],['en','Crew accept evacuation'],['de','Crew Evakuierung übernehmen'],['zh','全员接受撤离']]){
    const {run}=announcementFixture(language);
    run("board([pos(1,'lev','sos')]);board([{...pos(1,'lev','sos'),helper:2,rev:1}]);play();complete()");
    assert.match(run("spoken[0]"),/Alfa.*Me/);
    run("board([{...pos(1,'lev','sos'),helper:2,rev:2,arrived:true}]);play();complete()");
    assert.equal(run('spoken.length'),2);
    run("board([pos(2,'lev','sos')]);speak("+JSON.stringify(command)+");complete();speak(crewPhrase('confirm'))");
    assert.equal(run('packets.at(-1).act'),'take');
  }
});
