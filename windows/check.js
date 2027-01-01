'use strict';
// Compiled into a separate test folder only. No microphone, credentials or game.
(()=>{
  const report=result=>chrome.webview.postMessage(JSON.stringify(['qa',result]));
  const timeout=setTimeout(()=>report('timeout '+$('voiceInfo').textContent),25000);
  const finish=status=>{clearTimeout(timeout);report(status);};
  try{
    native.listen=(ticket,continuous)=>{
      if(!continuous || $('speaker').open || !handsFree)return finish('unexpected modal');
      window.feed('listening',ticket+'|');
      if(!stillCurrent(ticket)||!asrReady)return finish('voice not ready');
      const old=data.gear;
      $('buttons').children[1].click();
      if(data.gear===old)return finish('button blocked');
      $('stats').click();
      if(!$('diagnostics').open||!stillCurrent(ticket))return finish('metrics blocked');
      $('diagnostics').close();
      recognize(wakeName+' '+choicesFor('lights')[0][2],true);
      if(!data.lights)return finish('lights unchanged');
      $('talk').click();
      if(handsFree || recording)return finish('stop failed');
      finish('PASS · active worker, desktop bridge, non-modal speech, buttons and telemetry');
    };
    chrome.webview.addEventListener('message',ev=>{
      if(ev.data[0]!=='ready')return;
      $('languages').close();
      $('talk').click();
      $('handsFree').click();
    });
  }catch(error){finish(error.message);}
})();
