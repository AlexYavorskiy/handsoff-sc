'use strict';
(()=>{
  const host=window.chrome.webview;
  const post=(...args)=>host.postMessage(JSON.stringify(args));
  const copy={
    ru:['На этом ПК','Игровой ПК в сети','В одной домашней сети можно использовать кабель, Wi-Fi или оба варианта. На игровом ПК выполните ipconfig и введите его IPv4.','Клавиши 1–9 по сетке, F1–F5 для вкладок. M открывает голос или останавливает микрофон.'],
    en:['This PC','Gaming PC on LAN','Use Ethernet or Wi-Fi on the same trusted network. Run ipconfig on the gaming PC and enter its IPv4 address.','Keys 1–9 follow the grid. F1–F5 select tabs. M opens voice or mutes the mic.'],
    de:['Dieser PC','Spiel-PC im LAN','Beide Geräte im selben Heimnetz über LAN oder WLAN verbinden. Mit ipconfig auf dem Spiel-PC dessen IPv4 ermitteln und hier eingeben.','1–9 für die Tasten, F1–F5 für die Bereiche. M öffnet Spracheingabe oder stoppt das Mikrofon.'],
    zh:['本机','局域网游戏电脑','两台电脑可通过网线或 Wi-Fi 连接同一可信网络。在游戏电脑运行 ipconfig，输入其 IPv4 地址。','数字键 1–9 对应面板按钮，F1–F5 切换分区，M 打开语音或停止录音。']
  };
  window.Vektor={
    desktop:true,
    openUEX(url){post('openUEX',url);},
    narrate(language,line,ticket){post('narrate',language,line,ticket);},
    altitude(language,meters){post('altitude',language,meters);},
    cloudKey(value){post('cloudKey',value);},
    crew(payload){post('crew',payload);},
    sync(payload){
      const job=JSON.parse(payload);
      if(job.op==='load'||job.op==='save')post('profilePrefs',job.op==='load'?null:job.value);
      else post('sync',payload);
    },
    connectionName(){return viaUsb?copy[lang][0]:'LAN · '+$('ip').value.trim();},
    connect(ip,pass,allow){post('connect',ip,pass,allow);},
    disconnect(){post('disconnect');},
    press(id,ship){post('press',id,ship);},
    listen(ticket,continuous){post('listen',ticket,continuous);},
    cancelVoice(){post('cancel');},
    indicator(active,label){post('indicator',active,label);},
    async asset(key){
      const path={ru:'ru.bin',de:'de.bin',zh:'zh.bin',engine:'engine.wasm',vad:'vad.bin'}[key];
      const result=await fetch('tiny/'+path,{cache:'no-store'});
      if(!result.ok)throw Error('Missing model');
      return result.arrayBuffer();
    }
  };
  host.addEventListener('message',e=>{
    if(window.feed)window.feed(...e.data);
  });
  document.addEventListener('DOMContentLoaded',()=>{
    const [local,lan,help,keys]=copy[lang];
    $('usb').textContent=local;
    $('wifi').textContent=lan;
    $('wifi').before($('usb'));
    $('usbInfo').textContent='Local Services Access → Local Only · 127.0.0.1';
    const explainer=document.createElement('small');
    explainer.textContent=help;
    $('lanInfo').querySelector('label').before(explainer);
    $('ip').inputMode='text';
    $('ip').pattern='(?:10|192[.]168|172[.](?:1[6-9]|2[0-9]|3[01]))[.][0-9.]+';
    const shortcuts=document.createElement('small');
    shortcuts.textContent=keys;
    $('languageSettings').before(shortcuts);
    method(true);
    document.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
      if(document.querySelector('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable]'))return;
      const digit=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if(digit && e.code.startsWith('Numpad') && !e.getModifierState('NumLock'))return;
      const tab=/^F([1-5])$/.exec(e.code);
      if(!tab&&!digit&&e.code!=='KeyM')return;
      e.preventDefault();
      if(e.repeat)return;
      if(tab)select(Number(tab[1])-1);
      else if(digit){
        if(displayRole==='instruments')return;
        const button=$('buttons').children[Number(digit[1])-1];
        if(button&&!button.disabled)button.click();
      }else $('talk').click();
    });
    post('ready');
  });
})();
