const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const java = fs.readFileSync('app/src/main/java/local/vektor/GameLink.java','utf8');
const panel = ['language.js','dictionary.js','layouts.js','voice.js','panel.js'].map(f=>fs.readFileSync('app/src/main/assets/'+f,'utf8')).join('\n');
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
    navigator:{language},Option:class {},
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
    for (page=0;page<4;page++) for(job=0;job<3;job++) for(const op of [2,6,7,8,11]){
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
