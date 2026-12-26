import {Game} from './game.js'
import {levels,objects} from './world.js'
import {PROTOCOL,CODE_PATTERN,applyInventory,readMotion} from './packets.js'
import {activeMarketAlert} from './market-requests.js'

export const inviteCode=()=>{
 const id=new URL(location.href).searchParams.get('stanza')?.toUpperCase()
 return CODE_PATTERN.test(id)?id:''
}
function remember(id='',ticket=''){
 try{
  if(id)sessionStorage.setItem('pitio.online',JSON.stringify({id,ticket}))
  else sessionStorage.removeItem('pitio.online')
 }catch{/* La sessione corrente funziona anche senza memoria persistente. */}
 const u=new URL(location.href)
 if(id)u.searchParams.set('stanza',id)
 else u.searchParams.delete('stanza')
 history.replaceState(null,'',u)
}
export function returning(){
 try{
  const memo=JSON.parse(sessionStorage.getItem('pitio.online'))
  if(memo&&memo.id===inviteCode())return memo.ticket
 }catch{}
}
const smoothing=(a,b,k)=>a+(b-a)*k
const idle={x:0,z:0,sneak:false}
export class Online {
 constructor(code,notify,checkpoint){
  this.checkpoint=checkpoint
  this.code=code;this.notify=notify
  this.key=code?returning():''
  this.mode='joining';this.epoch=-1;this.elapsed=0;this.paused=false
  this.offline=false;this.peers=[];this.host=null;this.vote=null;this.latency=50
  this.game=new Game(levels)
  this.game.net=this
  this.game.parked=new Set()
  this.game.occupied=id=>this.peers.some(p=>p.hero===id)
  this.game.closestHeld=()=>{
   const p=this.game.player
   return this.game.s.heroes.find(h=>h!==p&&h.held>0&&h.level===p.level&&Math.hypot(p.x-h.x,p.z-h.z)<2.7&&this.game.nav[p.level].clear(p,h))
  }
  this.targets=new Map()
  this.track=new Map()
  this.attempt=0;this.sequence=0;this.lastInput=idle;this.lastSent=-1
  this.connect()
 }
 get leader(){return this.id===this.host}
 get count(){return this.peers.filter(p=>p.online).length}
 get link(){return location.origin+location.pathname+'?stanza='+this.code}
 send(t,payload={}){
  if(this.closed||this.socket?.readyState!==1)return false
  this.socket.send(JSON.stringify({t,...payload}))
  return true
 }
 leave(erase=true){
  if(this.closed)return
  this.send('leave')
  this.closed=true
  clearTimeout(this.timer);clearTimeout(this.timeout)
  this.socket.close(1000)
  if(erase)remember()
 }
 fail(reason){
  if(this.closed)return
  this.leave(reason!=='busy'&&reason!=='network'&&reason!=='other')
  this.notify('error',reason)
 }
 connect(){
  if(this.closed)return
  const ws=this.socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/coop')
  this.timeout=setTimeout(()=>{if(ws===this.socket)ws.close()},9000)
  ws.onopen=()=>this.send(this.code?'join':'create',{code:this.code,key:this.key,v:PROTOCOL,checkpoint:this.code?undefined:this.checkpoint})
  ws.onmessage=e=>{
   if(this.closed||ws!==this.socket)return
   const msg=JSON.parse(e.data)
   if(msg.t==='error')return this.fail(msg.reason)
   if(msg.t==='joined'){
    clearTimeout(this.timeout)
    this.code=msg.code;this.key=msg.key;this.id=msg.id
    remember(this.code,this.key)
    this.offline=false;this.attempt=0;this.lastSent=-1
    this.track.clear();this.targets.clear()
    this.notify('connected')
    if(document.hidden)this.send('away',{value:true})
   }else if(msg.t==='save')this.notify('save',msg)
   else if(msg.t==='room'){
    if(msg.vote)msg.vote.deadline=performance.now()+msg.vote.remaining*1000
    if(msg.swap)msg.swap.deadline=performance.now()+msg.swap.remaining*1000
    Object.assign(this,{swap:msg.swap,host:msg.host,peers:msg.peers,paused:msg.paused,vote:msg.vote})
    const g=this.game,ping=g.ping
    g.parked=new Set(msg.peers.filter(p=>!p.online).map(p=>p.hero))
    if(ping&&!msg.peers.some(p=>p.id===ping.sender&&p.hero===ping.hero&&p.online))g.ping=null
    this.notify('room')
   }else if(msg.t==='state')this.frame(msg)
   else if(msg.t==='event'&&msg.e.type==='marketAlert'){
    const g=this.game,e=msg.e,request=activeMarketAlert(g,e)
    if(!request||e.to!==g.player.id)return
    const {x,z,level,label}=objects[e.buyer]
    const notice={...e,kind:'market',x,z,level,label,extra:request.extra,expires:g.contract.until}
    if(!(g.ping?.expires>g.s.time&&['danger','rescue'].includes(g.ping.kind)))g.ping=notice
    this.notify('event',notice)
   }else if(msg.t==='event')this.notify('event',msg.e)
  }
  ws.onclose=e=>{
   clearTimeout(this.timeout)
   if(this.closed||this.socket!==ws)return
   if(e.code===4001)return this.fail('other')
   if(e.code===4002)return this.fail('expired')
   if(e.code===4003)return this.fail('seat')
   if(!this.code||!this.key||this.attempt>=19)return this.fail('network')
   this.offline=true;this.notify('offline')
   this.timer=setTimeout(()=>this.connect(),Math.min(4500,450*2**this.attempt++))
  }
 }
 frame(msg){
  const g=this.game,loc=g.player,stage=msg.epoch!==this.epoch||msg.mode!==this.mode
  const prevLevel=loc.level,prevId=loc.id,before=g.s.phase,wasHeld=loc.held>0,wasBusy=loc.busy
  this.trial=msg.trial??null
  if(stage||msg.hero!==prevId)g.ping=null
  const roster=()=>g.s.heroes.map(h=>h.level+'-'+(h.mission?.id||'')+'-'+(h.held>0)+'-'+!!h.busy+'-'+(h.fx>0)).join('|')
  const former=roster()
  const now=performance.now()
  this.mode=msg.mode;this.epoch=msg.epoch;this.elapsed=msg.elapsed/1000
  if(msg.data)applyInventory(g,msg.data)
  if(msg.body){
   const sent=this.track.get(msg.seq)
   if(sent){
    this.latency=Math.round(smoothing(this.latency,Math.max(12,now-sent-35),.22))
    for(const n of this.track.keys())if(n<=msg.seq)this.track.delete(n)
   }
   const snap=stage||before!==g.s.phase||prevId!==msg.hero||this.offline||!this.lastFrame||now-this.lastFrame>500
   const previous=snap?[]:g.s.heroes.concat(g.s.enemies).map(a=>[a,a.x,a.z,a.yaw,a.level])
   readMotion(g,msg.body,msg.hero)
   if(snap||wasHeld&&!g.player.held||wasBusy&&!g.player.busy)this.lastSent=-1
   this.targets.clear()
   if(!snap&&prevLevel===g.player.level){
    for(const [a,x,z,yaw,level] of previous){
     if(a.level!==level||level!==g.player.level||Math.hypot(a.x-x,a.z-z)>1.65)continue
     if(a===g.player){
      // La ricezione corregge gradualmente la posizione stimata sotto il dito.
      const k=Math.min(.14,this.latency*.0005)*(a.sneak?1.48:3.72)
      const deltaX=a.x-x+this.lastInput.x*k,deltaZ=a.z-z+this.lastInput.z*k
      if(a.busy||a.held||a.hidden)continue
      this.correction={x:deltaX,z:deltaZ}
     }else this.targets.set(a,{x:a.x,z:a.z,yaw:a.yaw})
     a.x=x;a.z=z;a.yaw=yaw
    }
   }else this.correction=null
   this.lastFrame=now
  }
  if(g.ping?.buyer&&!activeMarketAlert(g,g.ping))g.ping=null
  this.notify('state',{stage,freed:!!wasHeld&&!g.player.held,newHold:!wasHeld&&g.player.held>0,inventory:!!msg.data,crew:former!==roster(),changedHero:prevId!==g.s.active,changedLevel:prevLevel!==g.player.level,phase:before!==g.s.phase})
 }
 tick(dt,input,view){
  if(this.offline||this.paused)return
  this.elapsed+=dt
  if(this.mode!=='game'||!this.game.playing)return
  const g=this.game,p=g.player,now=performance.now()
  let {x=0,z=0,sneak=false}=input||idle
  const len=Math.max(1,Math.hypot(x,z));x/=len;z/=len
  const stalled=now-this.lastFrame>450
  if(p.held||p.busy||stalled)x=z=0
  const heading=view?Math.atan2(Math.sin(Math.PI-view.yaw),Math.cos(Math.PI-view.yaw)):p.yaw
  const pitch=view?.pitch??.175
  const prev=this.lastInput,changed=Math.abs(heading-(prev.heading||0))>.08||Math.abs(x-prev.x)+Math.abs(z-prev.z)>.03||sneak!==prev.sneak
  if(!p.held&&!p.busy&&(now-this.lastSent>(changed?39:x||z?103:245)||this.lastSent<0)){
   this.lastInput={x,z,sneak,heading,pitch}
   this.lastSent=now
   const seq=++this.sequence
   this.track.set(seq,now)
   if(this.track.size>48)this.track.delete(this.track.keys().next().value)
   this.send('move',{seq,...this.lastInput})
  }
  const k=1-Math.exp(-dt*23)
  for(const [a,target] of this.targets){
   a.x=smoothing(a.x,target.x,k);a.z=smoothing(a.z,target.z,k)
   const angle=target.yaw-a.yaw
   a.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*k
  }
  if(!stalled&&!p.busy&&!p.held){
   const speed=Math.min(dt,.064)*(sneak?1.48:3.72)
   const bias=this.correction||{x:0,z:0}
   const yaw=p.yaw
   g.nav[p.level].move(p,x*speed+bias.x*k,z*speed+bias.z*k)
   bias.x*=1-k;bias.z*=1-k
   if(Math.hypot(x,z)<.06){p.moving=false;p.yaw=yaw}
  }
 }
}
