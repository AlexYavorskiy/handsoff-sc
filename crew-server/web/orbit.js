'use strict';
// A fictional orbital illustration. No map tiles, game assets or player data.
(()=>{
  const canvas=document.getElementById('sky'),c=canvas.getContext('2d');
  if(!c)return;
  const time=document.getElementById('clock');
  const clock=()=>{time.textContent=new Date().toISOString().slice(11,19)+' UTC';};
  clock();setInterval(clock,1000);
  let seed=431;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const tau=Math.PI*2;
  const ring=(r,color,width=1,from=0,to=tau)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,from,to);c.stroke();
  };
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();};
  function glow(x,y,r,inside,outside){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inside);g.addColorStop(1,outside);dot(x,y,r,g);
  }
  c.translate(486,488);
  glow(0,0,480,'#18597977','#0b1c3200');
  for(let i=0;i<1950;i++){
    const a=random()*tau,r=460*Math.sqrt(random()),v=random()**7;
    dot(r*Math.cos(a),r*Math.sin(a),.35+v*1.25,'rgba(211,240,255,'+(.12+v*.65)+')');
  }
  c.save();c.rotate(-.43);
  const orbit=(a,b,color,width=1)=>{
    c.beginPath();c.ellipse(0,0,489,132,0,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  };
  orbit(Math.PI,tau,'#b3deef6e',1.25);
  c.restore();
  ring(359,'#9ddced48');ring(406,'#98c6d82e');
  c.setLineDash([3,8]);ring(328,'#8de1e066');c.setLineDash([]);
  for(let i=0;i<144;i++){
    const a=i/144*tau,w=i%12===0?16:i%3===0?8:4;
    c.save();c.rotate(a);c.fillStyle=i%12===0?'#84e6ddcc':'#6199ad88';c.fillRect(359,-1,w,1.8);c.restore();
  }
  ring(359,'#79efe2',3,4,4.7);ring(359,'#79efe2',3,.63,1.31);
  const noise=Float32Array.from({length:512*512},random);
  function n(x,y){
    let u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    a=a*a*(3-2*a);b=b*b*(3-2*b);
    const i=(u&511),j=((u+1)&511),k=(v&511)*512,h=((v+1)&511)*512;
    return (noise[k+i]*(1-a)+noise[k+j]*a)*(1-b)+(noise[h+i]*(1-a)+noise[h+j]*a)*b;
  }
  function f(x,y,k){
    let value=0,amp=.51;
    for(let i=0;i<k;i++){value+=n(x,y)*amp;const u=x;x=1.61*u-1.28*y+15;y=1.28*u+1.61*y-12;amp*=.51;}
    return value;
  }
  // Draw a shaded, craggy crescent with a thin atmospheric rim.
  const R=273,D=R*2,bitmap=document.createElement('canvas');
  bitmap.width=bitmap.height=D;
  const ctx=bitmap.getContext('2d'),im=ctx.createImageData(D,D),rgba=im.data;
  const height=new Float32Array(D*D);
  for(let j=0;j<D;j++)for(let i=0;i<D;i++){
    const x=(i-R)/R,y=(j-R)/R,z2=1-x*x-y*y;
    if(z2<0)continue;
    const z=Math.sqrt(z2),u=4*x+z*2+9,v=5*y+z*1.1;
    const bend=f(u,v,4),m=f(2*u+bend*3,v*2+3*bend,8);
    const h=f(u*.68+1.8*m,v*.73+1.3*m,8);
    const ix=j*D+i,idx=ix*4;
    height[ix]=m*.75+h;
    const rock=Math.max(.02,Math.min(1,(h*.7+m*.3-.32)*3.1));
    const slope=height[ix]-height[ix-1]+height[ix]-height[ix-D];
    const albedo=.25+rock*.78+(m>.54?.13:0)+random()*.08;
    const sun=Math.max(0,-x*.58-y*.77+z*.18);
    const light=(sun**.65)*albedo*(1+Math.min(.6,Math.max(-.69,(slope||0)*6)));
    const haze=(1-z)**3*(sun+.1),rim=(1-z)**10*(sun+.08);
    rgba[idx]=6+light*143+rim*180+rock*4+haze*29;
    rgba[idx+1]=15+light*177+rim*198+rock*7+haze*104;
    rgba[idx+2]=25+light*183+rim*220+rock*12+haze*165;
    rgba[idx+3]=255;
  }
  ctx.putImageData(im,0,0);
  glow(-145,-198,224,'#5bf9ef77','#44dbff00');
  c.drawImage(bitmap,-R,-R);
  ring(R,'#80dff483',1.6,2.95,5.18);ring(R,'#defffae8',2,3.54,4.62);
  glow(-145,-232,118,'#acfff45a','#3fefff00');
  c.save();c.rotate(-.43);orbit(0,Math.PI,'#accbe09e',1.35);
  orbit(.55,1.13,'#80fff2',2);
  const x=489*Math.cos(.55),y=132*Math.sin(.55);
  c.translate(x,y);glow(0,0,29,'#73ffeaaa','#80fff200');ring(13,'#73ffe9',1.5);dot(0,0,5,'#cffff9');c.restore();
  c.save();c.translate(-334,-129);glow(0,0,20,'#ffc17788','#ffc17700');dot(0,0,5,'#ffcc7b');ring(10,'#ffc17799');c.restore();
})();
