import {Game,detectionRange,END,LAMPEDUSA,watchingBathroom} from '../src/game.js'
import {names} from '../src/world.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const blank=()=>({light:false,radar:false,hidden:false,grace:0,heat:0,noise:0})
const keys=Object.keys(blank())
const safeZone=p=>p.level===0&&Math.hypot(p.x,p.z)<=4
const lower=(v,dt)=>Math.max(0,v-dt)
function freeHands(s){
 for(const h of s.heroes){
  h.sneak=h.moving=h.busy=false
  h.held=0;h.mission=h.goal=null
 }
}

// Uno stato di nave, un solo orologio. I metodi del singolo operano sul
// punto di vista del partecipante che ha inviato il comando.
export class TeamGame extends Game {
 constructor(levels,save){
  super(levels,save)
  this.online=new Set()
  this.parked=new Set()
  this.locks=new Map()
  this.resetPlayers()
 }
 resetPlayers(){
  this.views={}
  this.locks.clear()
  freeHands(this.s)
  if(this.save)freeHands(this.save)
  for(const h of this.s.heroes){
   const flags=this.save?.teamViews?.[h.id]||(this.save?.active===h.id?this.save:null)
   const hidden=this.save?.time!==LAMPEDUSA&&!!flags?.hidden
   this.views[h.id]={...blank(),grace:this.save?8:0,hidden,light:!hidden&&!!flags?.light,radar:!!flags?.radar}
  }
  delete this.s.teamViews
  Object.assign(this.s,this.views[this.s.active])
 }
 setRoster(ids,parked=[],lobby=false){
  const joined=new Set(ids)
  this.parked=new Set(parked)
  if(lobby){
   this.online=joined
   return
  }
  for(const h of this.s.heroes){
   if(this.parked.has(h.id))h.moving=false
   if(joined.has(h.id)===this.online.has(h.id))continue
   const c=this.views[h.id]
   h.moving=h.sneak=false;h.held=0;h.mission=h.goal=null
   const freshSave=joined.has(h.id)&&this.save&&this.s.time===this.save.time
   if(!freshSave)Object.assign(c,blank(),{grace:joined.has(h.id)&&this.s.time>0?5:0})
   if(h.id===this.s.active)Object.assign(this.s,c)
  }
  const left=[...this.online].filter(id=>!joined.has(id))
  this.online=joined
  if(left.length&&joined.size)this.callBack()
 }
 callBack(leader=this.s.heroes.find(h=>this.occupied(h.id)&&!this.parked.has(h.id))){
  if(!leader)return
  const {x,z,level}=leader
  const active=new Set(this.s.heroes.filter(h=>this.occupied(h.id)&&!this.parked.has(h.id)).map(h=>h.level))
  for(const [index,h] of this.s.heroes.entries()){
   if(this.occupied(h.id)||active.has(h.level))continue
   const target={x:x+Math.cos(index*1.57),z:z+Math.sin(index*1.57)}
   const nav=this.nav[level]
   const dest=nav.open(target.x,target.z)&&nav.clear({x,z},target,.29)?target:{x,z}
   Object.assign(h,dest,{level,moving:false,goal:null,mission:null})
  }
 }
 occupied(id){return this.online.has(id)}
 breakCrew(){
  return this.s.heroes.filter(h=>this.online.has(h.id)&&!this.parked.has(h.id)).map(player=>({
   player,hidden:(player.id===this.s.active?this.s:this.views[player.id]).hidden
  }))
 }
 advanceBreak(until,kind){
  const elapsed=until-this.s.time
  this.stash()
  if(!super.advanceBreak(until,kind))return false
  for(const v of Object.values(this.views)){
   v.grace=lower(v.grace,elapsed);v.noise=lower(v.noise,elapsed);v.heat=0
  }
  Object.assign(this.s,this.views[this.s.active])
  return true
 }
 stash(){
  const v=this.views[this.s.active]
  for(const key of keys)v[key]=this.s[key]
 }
 focus(id){
  if(this.s.active!==id){
   this.stash()
   this.s.active=id
   Object.assign(this.s,this.views[id])
  }
  return this.player
 }
 switchTo(id,story){
  if(!this.playing||this.occupied(id)||!this.s.heroes.some(h=>h.id===id)||this.player.held>0)return false
  const old=this.s.active,wasRadar=this.s.radar
  this.stash()
  super.call(id,story)
  if(this.s.active!==id)return false
  // Il telefono segue il proprietario. Il compagno libero non eredita il sospetto.
  this.online.delete(old);this.online.add(id)
  Object.assign(this.views[old],blank())
  Object.assign(this.views[id],blank(),{radar:wasRadar,grace:Math.max(2,this.s.grace)})
  Object.assign(this.s,this.views[id])
  this.callBack(this.player)
  return true
 }
 regroup(level,x=0,z=0){
  if(level===3)return super.regroup(level,x,z)
  const p=this.player
  Object.assign(p,{x,z,level,moving:false,goal:null,mission:null})
  this.callBack(p)
  for(const e of this.s.enemies)if(e.pursuit===p.id){e.alert=e.memory=0;e.pursuit=null;e.trail=null}
  Object.assign(this.s,{hidden:false,grace:3.5,heat:0,noise:0})
 }
 retry(){
  super.resume()
  this.resetPlayers()
  this.callBack()
 }
 arrive(){
  // Non si lascia indietro un compagno alla chiusura del mercato.
  if(this.s.time===END&&this.s.heroes.some(h=>h.held>0)){
   this.s.phase='caught'
   return
  }
  // Un sigillo, un fermo o una ricognizione in corso appartengono solo alla
  // stanza attiva. Non devono sopravvivere al checkpoint senza il loro timer.
  this.stash()
  freeHands(this.s)
  super.arrive()
  if(!this.playing)return
  this.locks.clear()
  for(const h of this.s.heroes){
   h.held=0;h.moving=false
   const v=this.views[h.id]
   v.grace=8;v.heat=v.noise=0
   if(this.s.time===LAMPEDUSA){v.light=false;v.hidden=false}
  }
  this.stash()
  // Conserva solo le scelte del singolo ruolo. Le prenotazioni dei
  // posti, l'allerta, i sigilli e gli input restano nella stanza.
  this.save.teamViews=Object.fromEntries(this.s.heroes.map(({id})=>{
   const {light,radar,hidden}=this.views[id]
   return [id,{light,radar,hidden}]
  }))
 }
 closestHeld(){
  const p=this.player
  return this.s.heroes.find(h=>h.held>0&&h!==p&&h.level===p.level&&distance(h,p)<2.7&&this.nav[p.level].clear(p,h))
 }
 rescue(id){
  if(!this.playing||this.player.held||!id||this.closestHeld()?.id!==id)return false
  const h=this.s.heroes.find(x=>x.id===id)
  h.held=0
  Object.assign(this.views[h.id],{grace:8,heat:0,noise:0})
  this.s.grace=6;this.s.heat=0
  for(const e of this.s.enemies)if(e.level===h.level&&distance(e,h)<8){
   e.alert=e.memory=0;e.pursuit=null;e.aid=3
  }
  this.events.push({type:'rescue',hero:id,by:this.player.id})
  return true
 }
 // Le guardie scelgono una sola persona per fotogramma. Una persona in
 // un armadietto non fa da scudo a una seconda che corre nel corridoio.
 chooseTarget(e,list){
  const nav=this.nav[e.level]
  let best=-Infinity,target
  for(const a of list){
   const {p,v,safe}=a,d=distance(e,p)
   const range=detectionRange(e,p.sneak,v.light,p)
   let weight=-d+(p.id===e.pursuit?7:0)
   if(safe)weight-=200
   else if(d<=Math.max(range,v.noise?12:5)&&nav.clear(e,p)){
    const front=e.kind==='cane'||d<1.6||Math.cos(Math.atan2(p.x-e.x,p.z-e.z)-e.yaw)>Math.cos(e.fov/2)
    if(range>0&&d<=range&&front)weight+=100
    else if(v.noise||!p.sneak&&p.moving&&d<4.2)weight+=45
   }
   if(weight>best){best=weight;target=a}
  }
  return target
 }
 step(dt,inputs){
  if(this.online.size<=this.parked.size)return
  const s=this.s,previous=s.active
  this.stash()
  this.cooldowns(dt)
  // I tempi di poteri, soccorso ed esca avanzano una sola volta.
  const byLevel=this.levels.map(()=>[]),ais=s.heroes.filter(h=>!this.occupied(h.id))
  for(const id of this.online){
   const p=s.heroes.find(h=>h.id===id),v=this.views[id],input=inputs[id]||{}
   v.grace=lower(v.grace,dt);v.noise=lower(v.noise,dt);v.heat=0
   const busy=p.held>0||p.busy||watchingBathroom(s,id)
   p.sneak=!!input.sneak
   if(p.held>0){
    p.held=lower(p.held,dt)
    if(!p.held){s.phase='caught';return}
   }
   // Il posto resta riservato. La sospensione non trasforma l'avatar
   // in un seguace e non annulla un fermo se la squadra è ancora attiva.
   if(this.parked.has(id))continue
   const {x=0,z=0}=input, length=Math.hypot(x,z)
   if(!busy&&length>.06&&Number.isFinite(length)){
    const speed=(p.sneak?1.48:3.72)*dt/Math.max(1,length)
    this.nav[p.level].move(p,x*speed,z*speed)
    v.hidden=false
   }
   if(!busy){
    if(Number.isFinite(input.heading)&&(!p.moving||v.light))p.yaw=input.heading
    if(Number.isFinite(input.pitch))p.pitch=input.pitch
   }
   byLevel[p.level].push({p,v,busy,safe:busy||v.hidden||v.grace>0||safeZone(p)})
  }
  Object.assign(s,this.views[s.active])
  const followers=new Map()
  for(const h of ais){
   const list=byLevel[h.level]
   if(!list.length)continue
   let near=list[0].p
   for(const a of list)if(distance(a.p,h)<distance(near,h))near=a.p
   followers.set(h,near)
  }
  for(const list of byLevel)for(const {p,busy} of list){
   this.focus(p.id)
   if(ais.length)this.companions(dt,p,this.nav[p.level],h=>followers.get(h)===p)
   if(!busy)this.checkJob(p,this.nav[p.level],p.sneak)
  }
  this.stash()
  for(const e of s.enemies){
   const list=byLevel[e.level]
   if(!list.length){e.moving=false;continue}
   const {p,safe}=this.chooseTarget(e,list)
   this.focus(p.id)
   if(e.pursuit&&e.pursuit!==p.id)e.alert=Math.min(e.alert,24)
   e.pursuit=p.id
   this.watch(e,p,this.nav[p.level],dt,safe,p.sneak)
   if(!safe&&e.alert>=72&&!s.assist&&e.kind!=='camera'){
    const helper=ais.find(h=>h.level===p.level&&distance(h,p)<6&&this.nav[p.level].clear(h,p))
    if(helper){
     s.assist=s.shelters.length>=3?55:100
     e.alert=29;e.memory=0;e.pause=2.2;e.aid=3;e.helper=helper.id
     this.toast(names[helper.id]+' • Lo distraggo io, muoviti!',helper.id,p.id)
    }
   }
   if(!safe)s.heat=Math.max(s.heat,e.alert)
   if(s.heat>=100&&!p.held){
    p.held=45;p.moving=false;s.heat=0
    e.alert=e.memory=0;e.aid=4;e.pursuit=null
    this.events.push({type:'held',hero:p.id})
    if(!s.heroes.some(h=>this.occupied(h.id)&&!h.held)){s.phase='caught';return}
   }
  }
  this.focus(previous)
  this.stash()
 }
}
