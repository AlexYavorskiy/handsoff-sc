'use strict';
// Compiled into a separate test folder only. No microphone, credentials or game.
(()=>{
  const report=result=>chrome.webview.postMessage(JSON.stringify(['qa',result]));
  const timeout=setTimeout(()=>report('timeout '+$('voiceInfo').textContent),25000);
  const finish=status=>{clearTimeout(timeout);report(status);};
  const key=(code,repeat=false)=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true,repeat}));
  try{
    native.listen=(ticket,continuous)=>{
      if(!continuous || $('speaker').open || !handsFree)return finish('unexpected modal');
      window.feed('listening',ticket+'|');
      if(!stillCurrent(ticket)||!asrReady)return finish('voice not ready');
      const old=data.gear;
      $('buttons').children[1].click();
      if(data.gear===old)return finish('button blocked');
      key('Digit2',true);
      if(data.gear===old)return finish('held key triggered');
      key('Digit2');
      if(data.gear!==old)return finish('hotkey blocked');
      key('F2');
      if(page!==1)return finish('hotkey tab');
      key('F1');
      $('stats').click();
      key('Digit2');
      if(data.gear!==old)return finish('modal hotkey');
      if(!$('diagnostics').open||!stillCurrent(ticket))return finish('metrics blocked');
      $('diagnostics').close();
      recognize(wakeName+' '+choicesFor('lights')[0][2],true);
      if(!data.lights)return finish('lights unchanged');
      key('KeyM');
      if(handsFree || recording)return finish('stop failed');
      finish('PASS · local/LAN endpoint, private IP, non-modal speech, buttons, keyboard controls, repeat suppression, telemetry');
    };
    chrome.webview.addEventListener('message',ev=>{
      if(ev.data[0]!=='ready')return;
      $('languages').close();
      let destination;
      native.connect=(ip)=>{destination=ip;};
      $('link').click();
      if(!$('ip').disabled||!viaUsb)return finish('expected local default');
      $('phrase').value='fixture';
      $('pair').requestSubmit();
      if(destination!=='127.0.0.1')return finish('loopback endpoint');
      $('demo').click();
      $('link').click();
      $('wifi').click();
      if($('ip').disabled||$('lanInfo').hidden)return finish('LAN selector');
      $('ip').value='8.8.8.8';
      if($('ip').checkValidity())return finish('public IP allowed');
      $('ip').value='192.168.10.8';
      $('phrase').value='fixture';
      $('pair').requestSubmit();
      if(destination!=='192.168.10.8'||!native.connectionName().includes(destination))return finish('LAN endpoint');
      $('demo').click();
      $('talk').click();
      $('handsFree').click();
    });
  }catch(error){finish(error.message);}
})();
