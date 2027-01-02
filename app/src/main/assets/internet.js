'use strict';
// A host owns the authoritative room. PeerServer sees random IDs and WebRTC
// signaling, not the room code, game connection, or messages sent on the channel.
const seatAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newRoomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>seatAlphabet[n&31]).join('');
}
function readRoomCode(s){
  if(typeof s!=='string')return '';
  const c=s.replace(/[\s-]/g,'').toUpperCase();
  return c.length===8 && [...c].every(letter=>seatAlphabet.includes(letter))?c:'';
}
function displayRoomCode(code){return code.slice(0,4)+'-'+code.slice(4);}
async function roomAddress(code){
  const bytes=new TextEncoder().encode('handsoff-crew/v1/'+code);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return 'hsc1-'+Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
}
function crewNetAvailable(){
  return !!(window.Peer && window.RTCPeerConnection && typeof crypto!=='undefined' && crypto.subtle);
}
class CrewInternet {
  constructor(owner,events){
    this.owner=owner;
    this.events=events;
    this.closed=false;
    this.peers=new Set();
    this.sockets=new Map();
    this.code='';
    this.generation=0;
    this.retries=0;
    this.ready=false;
  }
  newPeer(id){
    const p=new window.Peer(id,{secure:true,debug:0});
    this.peers.add(p);
    p.on('call',call=>call.close());
    return p;
  }
  discard(p){
    if(!p||!this.peers.delete(p))return;
    if(!p.destroyed)p.destroy();
  }
  // Old listeners may keep authenticated connections, but cannot take new guests.
  async publish(tries=0){
    if(this.closed||!this.owner||this.pending)return;
    const generation=++this.generation;
    const code=newRoomCode();
    let peer;
    const failed=collision=>{
      if(this.closed||this.generation!==generation||this.pending!==peer)return;
      clearTimeout(this.deadline);
      this.pending=null;
      this.discard(peer);
      if(collision&&tries<3)this.publish(tries+1);
      else this.events.failure(this.ready?'rotate':'signaling');
    };
    try{
      const address=await roomAddress(code);
      if(this.closed||this.generation!==generation)return;
      peer=this.newPeer(address);
      this.pending=peer;
      this.deadline=setTimeout(()=>failed(false),16000);
      peer.on('connection',c=>this.accept(c,peer));
      peer.on('open',()=>{
        if(this.closed)return;
        if(peer===this.current){
          this.retries=0;
          this.events.signaling(true);
          return;
        }
        if(peer!==this.pending)return;
        clearTimeout(this.deadline);clearTimeout(this.retry);this.retry=null;
        const old=this.current;
        this.pending=null;
        this.current=peer;
        this.ready=true;
        this.retries=0;
        this.code=code;
        if(old){
          if(!old.disconnected)old.disconnect();
          for(const [conn,s] of this.sockets)if(s.peer===old&&!s.identity)conn.close();
          this.collect(old);
        }
        this.events.published(code,!!old);
      });
      const reconnect=()=>{
        if(this.closed||this.current!==peer||this.retry)return;
        this.events.signaling(false);
        this.retry=setTimeout(()=>{
          this.retry=null;
          if(this.closed||peer!==this.current)return;
          if(peer.destroyed){this.events.failure('signaling');return;}
          if(peer.disconnected)try{peer.reconnect();}catch{reconnect();}
        },Math.min(20000,1600*2**Math.min(this.retries++,4)));
      };
      peer.on('disconnected',reconnect);
      peer.on('error',err=>{
        if(this.pending===peer)failed(err.type==='unavailable-id');
        else if(this.current===peer&&peer.disconnected)reconnect();
      });
    }catch{this.pending=peer;failed(false);}
  }
  collect(peer){
    if(this.closed||this.current===peer)return;
    if(![...this.sockets.values()].some(s=>s.peer===peer))this.discard(peer);
  }
  accept(c,peer){
    if(this.closed||this.current!==peer||this.sockets.size>=22||c.serialization!=='raw'){
      c.on('error',()=>{});
      c.close();
      return;
    }
    const s={peer,identity:'',seen:Date.now(),count:0};
    this.sockets.set(c,s);
    const cleanup=()=>{
      if(!this.sockets.delete(c))return;
      clearTimeout(s.timer);
      this.collect(peer);
    };
    const close=()=>{cleanup();c.close();};
    const arm=ms=>{clearTimeout(s.timer);s.timer=setTimeout(close,ms);};
    arm(15000);
    c.on('error',close);
    c.on('close',cleanup);
    c.on('data',raw=>{
      if(this.closed||!this.sockets.has(c))return;
      try{
        if(typeof raw!=='string'||raw.length>1300)throw Error();
        const now=Date.now();
        if(now-s.seen>5000){s.seen=now;s.count=0;}
        if(++s.count>35)throw Error();
        const {id,code,q}=JSON.parse(raw);
        if(!Number.isSafeInteger(id)||!personalKey(q?.secret))throw Error();
        if(!s.identity){
          if(this.current!==peer||code!==this.code||!['join','poll'].includes(q.op))throw Error();
          s.identity=q.secret;
        }
        if(q.secret!==s.identity)throw Error();
        arm(28000);
        const result=this.events.request(q);
        // A verified, still connected guest can resume on the replacement code.
        const reply=JSON.stringify({id,result,resume:result.board&&peer!==this.current?this.code:undefined});
        if(reply.length>32768)throw Error();
        c.send(reply);
        if(q.op==='leave'||!result.board)arm(700);
      }catch{close();}
    });
  }
  async dial(code){
    if(this.closed||this.owner)return;
    const generation=++this.generation;
    this.code=code;
    let peer;
    const failed=reason=>{
      if(this.closed||generation!==this.generation)return;
      ++this.generation;
      clearTimeout(this.deadline);
      this.channel=null;
      this.discard(peer);
      if(!this.ready||this.retries>=5){this.events.failure(reason);return;}
      this.events.dropped();
      this.retry=setTimeout(()=>this.dial(this.code),Math.min(9000,1200*2**this.retries++));
    };
    this.failChannel=failed;
    try{
      const address=await roomAddress(code);
      if(this.closed||generation!==this.generation)return;
      peer=this.newPeer('hsc-guest-'+randomSyncId().toLowerCase());
      this.deadline=setTimeout(()=>failed('traversal'),20000);
      peer.on('connection',incoming=>{incoming.on('error',()=>{});incoming.close();});
      peer.on('error',err=>{
        if(!this.channel?.open)failed(err.type==='peer-unavailable'?'noRoom':'signaling');
      });
      peer.on('open',()=>{
        if(this.closed||generation!==this.generation||this.channel)return;
        const c=peer.connect(address,{serialization:'raw',reliable:true});
        if(!c){failed('traversal');return;}
        this.channel=c;
        c.on('open',()=>{
          if(this.closed||generation!==this.generation)return;
          clearTimeout(this.deadline);
          this.events.connected();
        });
        c.on('data',raw=>{
          if(this.closed||generation!==this.generation)return;
          try{
            if(typeof raw!=='string'||raw.length>32768)throw Error();
            const packet=JSON.parse(raw);
            if(packet.closed===true){this.events.failure('closed');return;}
            if(!Number.isSafeInteger(packet.id)||!packet.result)throw Error();
            if(readRoomCode(packet.resume))this.code=readRoomCode(packet.resume);
            this.retries=0;
            this.ready=true;
            this.events.reply(packet.id,packet.result);
          }catch{failed('traversal');}
        });
        c.on('error',()=>failed('traversal'));
        c.on('close',()=>failed('traversal'));
      });
    }catch{failed('signaling');}
  }
  send(id,q){
    if(!this.channel?.open||this.closed)return false;
    try{
      this.channel.send(JSON.stringify({id,code:this.code,q}));
      return true;
    }catch{return false;}
  }
  close(leave){
    if(this.closed)return;
    if(leave)this.send(0,leave);
    if(this.owner)for(const c of this.sockets.keys()){
      try{if(c.open)c.send('{"closed":true}');}catch{}
    }
    this.closed=true;
    this.generation++;
    clearTimeout(this.retry);clearTimeout(this.deadline);
    for(const s of this.sockets.values())clearTimeout(s.timer);
    this.sockets.clear();
    setTimeout(()=>{for(const peer of [...this.peers])this.discard(peer);},180);
  }
}

// Only validated room requests reach createCrew(). No remote event dispatch.
function startInternetRoom(session,code){
  const active=()=>crew===session;
  const net=new CrewInternet(!!session.host,{
    request(q){
      if(!active()||!session.host||q.secret===session.token)return {error:'denied'};
      const reply=session.host.handle(q);
      crewHostView();
      return reply;
    },
    published(next,rotated){
      if(!active())return;
      session.code=next;
      session.invitesPaused=false;
      crewHostView();
      $('crewRotate').disabled=false;
      $('crewSignal').textContent=tr('Интернет')+' · '+tr('Связь');
      if(!rotated||!$('crewShare').hidden)revealRoomCode();
      crewError('');
    },
    signaling(up){
      if(!active())return;
      session.invitesPaused=!up;
      $('crewSignal').textContent=up?tr('Интернет')+' · '+tr('Связь'):tr('Вход временно недоступен');
    },
    connected(){
      if(active())crewSubmit(crewBoard?{op:'poll'}:{op:'join',name:session.name,role:session.role});
    },
    reply(id,result){
      if(active())crewResponse(id,JSON.stringify(result));
    },
    dropped(){
      if(!active())return;
      clearTimeout(crewDeadline);
      crewPoll=null;
      if(crewPending?.q.op!=='exit')crewDismiss();
      session.online=false;
      window.crewPlan?.announcements.reset();
      if(crewVoiceOnly)endVoice(true);
      crewDraw();
      crewError('reconnecting');
    },
    failure(reason){
      if(!active())return;
      if(reason==='rotate'){
        $('crewRotate').disabled=false;
        crewError(reason);
      }else crewFinish(reason);
    }
  });
  session.net=net;
  if(session.host)net.publish();else net.dial(code);
}
