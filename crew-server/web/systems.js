'use strict';
// A schematic index of named locations. The graph encodes regions, never physical coordinates.
// Reference: starcitizen.tools/{Stanton,Pyro,Nyx}_system and RSI Galactapedia.
const crewAtlas=(()=>{
  const locations=new Map(),index=new Map(),speech=new Map();
  const fold=s=>String(s||'').normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[\s_'’.,\-:，。！？!?]+/gu,'');
  function add(id,region,name,aliases,color='#9cd9f1',type='planet',records=''){
    const parent=locations.get(region);
    const loc={id,region,name,color,type,system:parent?.system||id,children:[]};
    locations.set(id,loc);
    if(parent)parent.children.push(loc);
    for(const term of [name,...aliases.split('|')].filter(Boolean)){
      const key=fold(term);
      if(speech.has(key)&&speech.get(key)!==loc)throw Error('Ambiguous location '+term);
      speech.set(key,loc);index.set(key,loc);
    }
    for(const term of records.split('|').filter(Boolean))index.set(fold(term),loc);
  }
  const station=(id,p,name,aliases,records)=>add(id,p,name,aliases,'#8bd6ef','station',records);
  const moon=(id,p,name,aliases,records)=>add(id,p,name,aliases,'#bbc3cf','moon',records);
  add('sta','','Stanton','стантон|стэнтон|стантоне|стэнтоне|斯坦顿','#ffd988','star','Stanton system|star system stanton|system stanton');
  add('hur','sta','Hurston','стантон один|стантон 1|херстон|хёрстоне|харстон|харстоне|赫斯顿','#c59058','planet','Stanton1|Stanton I');
  moon('ari','hur','Arial','ариал|ариале|эриал|эриале','Stanton1a');
  moon('abe','hur','Aberdeen','абердин|абердине','Stanton1b');
  moon('mag','hur','Magda','магда|магде|магду','Stanton1c');
  moon('ita','hur','Ita','ита|ите|иту','Stanton1d');
  station('lor','hur','Lorville','лорвиль|лорвилле|лорвилль|лорвилле|洛威尔');
  station('eve','hur','Everus Harbor','Everus|Everus Harbour|эверус|эверус харбор|эверусе');
  add('cru','sta','Crusader','стантон два|стантон 2|крусейдер|крусейдере|крузейдер|крузейдере|十字军','#e2bfa5','planet','Stanton2|Stanton II');
  moon('cel','cru','Cellin','селин|селине|селлин|селлине','Stanton2a');
  moon('day','cru','Daymar','деймар|деймаре|деймор|дэймар|дэймаре|даймар|даймаре|дей мар|戴玛','Stanton2b');
  moon('yel','cru','Yela','йела|йеле|йелу|ела|еле|елу|耶拉','Stanton2c');
  station('grim','yel','Grim HEX','GrimHex|грим хекс|грим хексе|грим хэкс|грим хэксе|格里姆赫克斯','Green Imperial Housing Exchange');
  station('ori','cru','Orison','орисон|орисоне|оризон|оризоне|奥里森');
  station('ser','cru','Seraphim Station','seraphim|серафим|серафиме');
  add('arc','sta','ArcCorp','стантон три|стантон 3|арк корп|арк корпе|арккорп|арккорпе|弧光星','#bb7968','planet','Stanton3|Stanton III');
  moon('lyr','arc','Lyria','лирия|лирии|лирию','Stanton3a');
  moon('wal','arc','Wala','вала|вале|валу|уала|уале','Stanton3b');
  station('a18','arc','Area18','Area eighteen|зона 18|зона восемнадцать|зоне восемнадцать|зону восемнадцать|эриа восемнадцать|18区');
  station('bai','arc','Baijini Point','baijini|байджини|байджини поинт');
  add('mic','sta','microTech','стантон четыре|стантон 4|майкротек|майкротеке|микротек|микротеке|микротаке|микротех|микротехе|微科星','#8bcedd','planet','Stanton4|Stanton IV');
  moon('cal','mic','Calliope','каллиопа|каллиопе|каллиопу','Stanton4a');
  moon('cli','mic','Clio','клио','Stanton4b');
  moon('eut','mic','Euterpe','эутерпа|эутерпе|эвтерпа|эвтерпе','Stanton4c');
  station('new','mic','New Babbage','нью бэббидж|нью бэбидж|нью бебидж|нью бэббидже|新巴贝奇');
  station('tre','mic','Port Tressler','Tressler|порт тресслер|тресслер|тресслере');
  add('py','','Pyro','пайро|пиро|派罗','#ff9664','star','Pyro system|star system pyro|system pyro');
  add('py1','py','Pyro I','Pyro 1|pyro one|пайро один|пайро 1|пиро один|派罗一号','#d5784c');
  add('mon','py','Monox','монокс|моноксе|pyro 2|pyro II|пайро два|пайро 2','#c18e62');
  station('chk','mon','Checkmate Station','checkmate|чекмейт|чекмейте|чекмэйт');
  add('blo','py','Bloom','блум|блуме|pyro 3|pyro III|пайро три|пайро 3','#6ab2a6');
  add('py5','py','Pyro V','pyro 5|pyro five|пайро пять|пайро 5|пиро пять|派罗五号','#c49dcc');
  moon('ign','py5','Ignis','игнис|игнисе','Pyro5a');
  moon('vat','py5','Vatra','ватра|ватре|ватру','Pyro5b');
  moon('adi','py5','Adir','адир|адире','Pyro5c');
  moon('fai','py5','Fairo','файро|фейро','Pyro5d');
  moon('fue','py5','Fuego','фуэго','Pyro5e');
  moon('vuu','py5','Vuur','вуур|вур|вуре','Pyro5f');
  add('py4','py5','Pyro IV','pyro 4|pyro four|пайро четыре|пайро 4|пиро четыре','#ce9e70');
  add('ter','py','Terminus','терминус|терминусе|pyro 6|pyro VI|пайро шесть|пайро 6','#9bbccf');
  station('rui','ter','Ruin Station','ruin|руин|руин стейшн|руин стейшен|руин стэйшн');
  add('nyx','','Nyx','никс|никсе|尼克斯','#b0c1ff','star','Nyx system|star system nyx|system nyx');
  add('ny1','nyx','Nyx I','nyx 1|nyx one|никс один|никс 1|никс первая|尼克斯一号','#bf977f');
  station('delsta','ny1','PSS Delta','Peoples Service Station Delta|станция дельта|станции дельта|дельта|псс дельта');
  add('gla','nyx','Glaciem Ring','кольцо гласием|гласием|Nyx belt alpha','#92b5c5','belt');
  add('del','gla','Delamar','деламар|деламаре|德拉马','#a38370','moon');
  station('lev','del','Levski','левски|левске|левский|列夫斯基');
  add('kee','nyx','Keeger Belt','кигер|пояс кигера|Nyx belt beta','#7295ad','belt');
  station('psa','kee','PSS Alpha','Peoples Service Station Alpha|псс альфа|станция альфа|станции альфа');
  station('psl','kee','PSS Lambda','Peoples Service Station Lambda|псс лямбда|станция лямбда|станции лямбда');
  station('pst','kee','PSS Theta','Peoples Service Station Theta|псс тета|станция тета|станции тета');
  // Permanent spoken codes. Append new codes, never renumber when editing the graph.
  const numbers=('sta hur ari abe mag ita lor eve cru cel day yel grim ori ser arc lyr wal a18 bai '+
    'mic cal cli eut new tre py py1 mon chk blo py5 ign vat adi fai fue vuu py4 ter rui nyx ny1 delsta gla del lev kee psa psl pst').split(' ');
  const teens='десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' ');
  const tens='  двадцать тридцать сорок пятьдесят шестьдесят'.split(' ');
  const units=' один два три четыре пять шесть семь восемь девять'.split(' ');
  numbers.forEach((id,i)=>{
    const place=locations.get(id),code=i+10;
    place.code=String(code);
    speech.set(place.code,place);
    speech.set(code<20?teens[code-10]:tens[Math.floor(code/10)]+units[code%10],place);
  });
  const get=id=>locations.get(id);
  const systems=[get('sta'),get('py'),get('nyx')];
  const path=loc=>{const out=[];for(let p=loc;p;p=get(p.region))out.unshift(p);return out;};
  const match=value=>index.get(fold(value));
  function search(query,system){
    const text=fold(query).replace(/^#/,'');
    if(/^\d{2}$/.test(text))return [...locations.values()].filter(p=>p.system===system&&p.code===text);
    const hits=new Set();
    for(const [key,p] of index)if(key.includes(text))hits.add(p);
    return [...locations.values()].filter(p=>p.system===system&&(hits.has(p)||p.code.startsWith(text)));
  }
  function locate(chain){
    let result=null,system;
    for(const item of chain||[]){
      const id=match(item.id),name=match(item.name);
      const loc=name||id;
      if(!loc||(system&&loc.system!==system))continue;
      system=loc.system;result=loc;
    }
    return result;
  }
  const patterns={
    ru:[['sos',/^(?:нужна эвакуация|эвакуация|нужна помощь|сос) (?:на |у |в |с )?/u],
        ['bound',/^(?:я )?(?:лечу|вылетаю|иду|направляюсь|курс) (?:на |к |в )?/u],
        ['at',/^(?:я (?:на|в|у)|яна|я около|нахожусь на|нахожусь в|позиция|доклад) /u]],
    en:[['sos',/^(?:sos|need help|evacuation)(?: at| on)? /],['bound',/^(?:heading to|bound for|flying to|en route to) /],['at',/^(?:(?:i am |i m )?(?:at|on)|position|report) /]],
    de:[['sos',/^(?:sos|hilfe|evakuierung)(?: bei| auf)? /],['bound',/^(?:kurs auf|fliege nach|unterwegs nach) /],['at',/^(?:(?:ich bin )?(?:auf|bei|in)|position) /]],
    zh:[['sos',/^(?:需要救援|请求撤离|求救)/],['bound',/^(?:飞往|前往|航向)/],['at',/^(?:我在|位置|到达)/]]
  };
  // Input is ONLY the phrase after the crew wake word. Never infer a place from a game frame.
  function parse(phrase,lang){
    if(lang==='ru')phrase=phrase.replace(/^яна(?=левск)/u,'я на ');
    for(const [status,re] of patterns[lang]||[]){
      const prefix=phrase.match(re);
      if(!prefix)continue;
      const place=speech.get(fold(phrase.slice(prefix[0].length)));
      if(place)return {status,place:place.id};
    }
    return null;
  }
  function rescueCommand(act,entry){
    return {op:'rescue',act,to:entry.id,at:entry.at,rev:entry.rev||0};
  }
  function canRescue(act,entry,me,reports){
    if(!entry||!me||entry.status!=='sos'||entry.id===me)return false;
    if(act==='take')return !entry.helper&&!reports.some(r=>r.helper===me||r.id===me&&r.status==='sos');
    return entry.helper===me&&(act==='release'||act==='arrive'&&!entry.arrived);
  }
  const freshMs=5*60000,ttlMs=30*60000;
  return {get,match,locate,parse,search,path,rescueCommand,canRescue,systems,locations,fold,freshMs,ttlMs,statuses:['at','bound','sos']};
})();
if(typeof module!=='undefined')module.exports=crewAtlas;
