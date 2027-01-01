'use strict';
(()=>{
  const host=window.chrome.webview;
  const post=(...args)=>host.postMessage(JSON.stringify(args));
  window.Vektor={
    desktop:true,
    connect(_ip,pass,allow){post('connect',pass,allow);},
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
    document.querySelector('#pair .choices').hidden=true;
    document.getElementById('lanInfo').hidden=true;
    document.getElementById('ip').disabled=true;
    const hint=document.getElementById('usbInfo');
    hint.hidden=false;
    hint.textContent='Local Services Access → Local Only · 127.0.0.1';
    post('ready');
  });
})();
