import {randomBytes,randomInt} from 'node:crypto'
import {TeamGame} from './team-game.js'
import {LINOSA,LAMPEDUSA,watchingBathroom} from '../src/game.js'
import {levels,names,objects} from '../src/world.js'
import {isStory,storyAt,storyAccess,storyKey,completeStory} from '../src/stories.js'
import {validMoves} from '../src/seals.js'
import {motion,inventory,HEROES} from '../src/packets.js'
import {activeMarketAlert} from '../src/market-requests.js'

const send=(m,data)=>{
 const ws=m.ws
 if(!ws||ws.readyState>1)return
 if(ws.bufferedAmount>192*1024){ws.close(1013,'Connessione lenta');return}
 ws.send(JSON.stringify(data))
}
const privatePanels=new Set(['hub','note','art','buyer','seal','climb','challenge'])
const isBreak=kind=>kind==='turno'||kind==='contratto'||kind==='ricarica'
const countdown=seconds=>Math.max(0,Math.ceil(seconds-1e-8))
const fromInput=a=>Number.isFinite(a)?Math.min(1,Math.max(-1,a)):0
const present=m=>!!m.ws&&!m.away
const nowId=()=>randomBytes(18).toString('base64url')
const SEAT_TTL=90
export class Room {
 constructor(code,{archive,save}={}){
  this.code=code;this.mode='lobby';this.epoch=0;this.next=1
  this.members=[];this.host=null;this.elapsed=0;this.clock=0;this.absent=0
  this.seq=0;this.vote=null;this.swap=null;this.paused=false
  this.game=new TeamGame(levels,save)
  this.archive=archive
  this.lobbySince=0
 }
 get lobbyExpired(){return this.mode==='lobby'&&this.clock-this.lobbySince>1800}
 get active(){return this.members.filter(present)}
 get owner(){return this.active.find(m=>m.id===this.host)}
 broadcast(msg,all=false){
  for(const m of this.members)if(all||present(m))send(m,msg)
 }
 event(e,m){
  const msg={t:'event',e}
  if(m)send(m,msg)
  else this.broadcast(msg)
 }
 say(m,text){this.event({type:'toast',text},m)}
 // I biglietti non si propagano agli altri giocatori, neanche in sala.
 add(ws,key){
  let m=key?this.members.find(m=>m.key===key):null
  if(!m){
   if(this.members.length>=4)return null
   const hero=HEROES.find(id=>!this.members.some(other=>other.hero===id))
   m={id:this.next++,hero,key:nowId(),pingAt:-5,lastMove:-5,seq:0}
   this.members.push(m)
  }else if(m.ws){
   const old=m.ws
   m.ws=null
   old.close(4001,'Già aperto')
  }
  Object.assign(m,{ws,input:null,away:false,awayAt:null,disconnected:null,meta:null,seq:0})
  send(m,{t:'joined',code:this.code,id:m.id,key:m.key})
  if(m.lock?.climb)this.release(m)
  this.changed()
  this.snapshot(m,true)
  this.flush()
  if(this.mode!=='lobby')this.writeCheckpoint(m)
  if(m.lock?.story!=null)this.event({type:'challenge',id:m.lock.story,step:m.lock.step,seed:m.lock.seed},m)
  else if(m.lock)this.event({type:'seal',id:m.lock.id,seed:m.lock.seed},m)
  return m
 }
 disconnect(m,exit=false){
  if(!m||!this.members.includes(m))return
  this.release(m)
  this.flush()
  m.ws=null;m.input=null;m.signal=null;m.disconnected=this.clock
  if(exit)this.members.splice(this.members.indexOf(m),1)
  this.changed()
 }
 syncRoster(){
  const seats=this.members.map(m=>m.hero)
  const away=this.members.filter(m=>!present(m)).map(m=>m.hero)
  this.game.setRoster(seats,away,this.mode==='lobby')
 }
 changed(){
  const active=this.active
  if(!this.owner)this.host=active[0]?.id??null
  // La sala d'attesa cambia solo i posti. Assegnare gli aiutanti prima
  // della partenza sposterebbe i ruoli salvati che altri stanno scegliendo.
  // In partita anche la pausa deve recepire i rientri e le uscite.
  this.syncRoster()
  const lost=this.mode==='game'&&this.game.playing&&active.length&&this.members.every(m=>
   this.game.s.heroes.find(h=>h.id===m.hero)?.held>0)
  if(lost){this.game.s.phase='caught';this.paused=false}
  this.vote=this.swap=null
  this.info()
  if(lost){this.flush();this.refresh(true)}
 }
 info(){
  const peers=this.members.map(m=>({id:m.id,hero:m.hero,online:present(m)}))
  const remaining=this.vote&&Math.min(this.vote.expires-this.clock,(this.vote.until??Infinity)-this.game.s.time)
  this.broadcast({t:'room',host:this.host,peers,code:this.code,paused:this.paused,vote:this.vote&&{
   id:this.vote.id,by:this.vote.by,kind:this.vote.kind,until:this.vote.until,yes:[...this.vote.yes],
   remaining:countdown(remaining)},swap:this.swap&&{
   id:this.swap.id,from:this.swap.from,to:this.swap.to,remaining:countdown(this.swap.expires-this.clock)}},true)
 }
 snapshot(m,full=false){
  if(!m.ws||m.away)return
  const g=this.game
  g.stash()
  const msg={t:'state',mode:this.mode,epoch:this.epoch,elapsed:Math.round(this.elapsed*1000),hero:m.hero,seq:m.seq}
  if(m.lock&&!m.lock.climb)msg.trial={id:m.lock.id,seed:m.lock.seed}
  if(this.mode==='game'||full){
   const data=inventory(g),encoded=JSON.stringify(data)
   if(full||m.meta!==encoded){msg.data=data;m.meta=encoded}
   const actor=g.s.heroes.find(h=>h.id===m.hero)
   msg.body=motion(g,actor,full||m.deck!==actor.level||this.seq%12===0)
   m.deck=actor.level
  }
  send(m,msg)
 }
 refresh(full=false){
  this.seq++
  for(const m of this.active)this.snapshot(m,full)
 }
 transition(mode){
  this.mode=mode;this.elapsed=0;this.epoch++
  if(mode==='lobby')this.lobbySince=this.clock
  this.vote=this.swap=null;this.paused=false
  for(const m of this.members){m.signal=null;m.input=null;this.release(m)}
  this.info()
  this.refresh(true)
 }
 release(m){
  if(!m.lock)return
  this.game.locks.delete(m.lock.id)
  const h=this.game.s.heroes.find(h=>h.id===m.hero)
  // La verifica del sigillo precede la salita. Anche se il telefono si
  // disconnette durante l'animazione il merito resta al giocatore giusto.
  if(m.lock.climb&&this.game.s.phase==='ship')this.game.collectPiece(objects[m.lock.id],h)
  h.busy=false
  m.lock=null;m.input=null
 }
 writeCheckpoint(m){
  if(!this.archive||!this.game.save)return
  const checkpoints=new Set([this.game.linosa,this.game.save])
  for(const cp of checkpoints){
   if(!cp)continue
   const msg={t:'save',at:cp.time,total:cp.pieces.length,record:this.archive.seal(cp)}
   if(m)send(m,msg)
   else this.broadcast(msg,true)
  }
 }
 flush(m=null){
  const g=this.game
  for(const e of g.events.splice(0)){
   if(e.type==='checkpoint'){this.writeCheckpoint();this.transition(e.text);continue}
   if(e.type==='autosave'){this.writeCheckpoint();continue}
   if(e.only){
    const target=this.active.find(peer=>peer.hero===e.only)
    if(target)this.event(e,target)
    if(target&&e.ability){
     const source=g.s.heroes.find(h=>h.id===e.speaker)
     for(const other of this.active){
      if(other===target)continue
      const p=g.s.heroes.find(h=>h.id===other.hero)
      if(source.level!==p.level||Math.hypot(source.x-p.x,source.z-p.z)>8||!g.nav[p.level].clear(p,source))continue
      // Una battuta udibile in scena non è una notifica sul telefono altrui.
      this.event({type:'heard',hero:source.id},other)
     }
    }
    continue
   }
   if(m&&privatePanels.has(e.type)){
    this.event(e,m)
    if(e.unlock)for(const peer of this.active)if(peer!==m)this.event({type:'toast',text:e.unlock},peer)
    continue
   }
   if(m&&e.type==='toast'&&!e.speaker)this.event(e,m)
   else this.event(e)
  }
  if(!g.playing){
   for(const a of this.members)this.release(a)
   if(this.vote||this.swap){this.vote=this.swap=null;this.info()}
  }
 }
 ping(m,kind='here',to=null){
  if(this.clock-m.pingAt<1.6)return
  m.pingAt=this.clock
  const {x,z,level}=this.game.focus(m.hero)
  const id=this.next++
  const signal={type:'ping',id,sender:m.id,hero:m.hero,to,kind,x,z,level}
  m.signal=kind==='danger'?null:{...signal,expires:this.game.s.time+25,answered:new Set()}
  if(to){
   for(const a of this.active)if(a===m||a.hero===to)this.event(signal,a)
  }else this.event(signal)
 }
 marketAlert(m,msg){
  if(this.clock-(m.marketAt??-5)<1.6)return
  const {buyer,slot,to}=msg
  if(!activeMarketAlert(this.game,msg))return this.say(m,'Richiesta scaduta · Controlla fum.io')
  const recipient=this.active.find(a=>a.hero===to)
  if(!recipient||recipient===m||this.game.s.heroes.some(h=>h.id===to&&h.held))return this.say(m,'Compagno non disponibile')
  m.marketAt=this.clock
  this.event({type:'marketAlert',sender:m.id,hero:m.hero,to,buyer,slot},recipient)
  this.say(m,'Avviso a '+names[to]+' · '+objects[buyer].label)
 }
 respond(m,id){
  const sender=this.active.find(peer=>peer.signal?.id===id)
  const signal=sender?.signal,g=this.game
  if(!signal||sender===m||signal.hero!==sender.hero||g.s.time>=signal.expires)return
  if(signal.to&&signal.to!==m.hero||signal.answered.has(m.id))return
  const p=g.focus(m.hero)
  if(p.held||p.busy||m.lock)return
  signal.answered.add(m.id)
  const reply={type:'ack',id,hero:m.hero,to:sender.hero}
  this.event(reply,sender);this.event(reply,m)
 }
 blocked(kind,until){
  const s=this.game.s
  if(s.heroes.some(h=>h.busy)||watchingBathroom(s))return 'Aspetta la fine dell’azione in corso'
  if(kind!=='pausa'&&s.heroes.some(h=>h.held>0))return 'Prima riunite la squadra'
  if(isBreak(kind)){
   const next=kind==='ricarica'?this.game.recharge:this.game.nextBreak
   if(next?.kind!==kind||next.until!==until)return 'Attesa non disponibile'
   if(!next.ready)return 'Tutti al riparo o nella cabina 07'
  }
 }
 propose(m,kind,until){
  const g=this.game
  if(this.vote||!g.playing)return
  if(!isBreak(kind)&&!['lampedusa','linosa','fine','pausa'].includes(kind))return
  if(kind==='fine'&&g.s.phase!=='market')return
  if(kind==='lampedusa'||kind==='linosa'){
   if(g.s.phase!=='ship'||g.stock<8||kind==='linosa'&&g.s.time>=LINOSA)return
  }
  if(kind==='ricarica'){
   // Le ricariche sul filo viaggiano in decimi di secondo. Arrotondando il
   // valore ricevuto si può scavalcare il secondo di un soffio. Conta il server.
   const exact=g.recharge?.until
   if(Number.isFinite(until)&&exact!==undefined&&Math.abs(until-exact)<=.12)until=exact
  }
  const blocked=this.blocked(kind,until)
  if(blocked)return this.say(m,blocked)
  this.swap=null
  this.vote={id:this.next++,kind,by:m.id,yes:new Set([m.id]),expires:this.clock+25}
  if(isBreak(kind))this.vote.until=until
  this.voteResult()
 }
 voteResult(){
  const v=this.vote,g=this.game
  if(!v)return
  if(this.active.every(m=>v.yes.has(m.id))){
   this.vote=null
   const blocked=this.blocked(v.kind,v.until)
   if(blocked)this.say(null,blocked)
   else if(isBreak(v.kind)){
    if(g.advanceBreak(v.until,v.kind)){
     for(const m of this.members){m.input=null;m.signal=null}
     this.info()
     this.refresh(true)
     // Anche un telefono in background deve chiudere la vecchia offerta.
     this.broadcast({t:'event',e:{type:'waited',kind:v.kind}},true)
     this.flush()
     return
    }
    this.say(null,'Attesa non disponibile')
   }
   else if(v.kind==='pausa'){this.paused=true;for(const m of this.members)m.input=null}
   else if(v.kind==='fine')g.finish()
   else g.sail(v.kind==='linosa'?LINOSA:LAMPEDUSA)
   this.flush()
  }
  this.info()
  this.refresh()
 }
 canSwap(a,b){
  const g=this.game
  return a&&b&&a!==b&&[a,b].every(member=>{
   const h=g.s.heroes.find(h=>h.id===member.hero)
   return present(member)&&!member.lock&&!h.held&&!h.busy&&
    !watchingBathroom(g.s,h.id)
  })
 }
 changeRoles(m,id,yes){
  const request=this.swap
  if(!request||request.id!==id)return
  const a=this.active.find(p=>p.id===request.from),b=this.active.find(p=>p.id===request.to)
  if(m!==b&&!(m===a&&!yes))return
  this.swap=null
  if(yes===true&&this.canSwap(a,b)){
   const current=a.hero
   a.hero=b.hero;b.hero=current
   a.input=b.input=null;a.signal=b.signal=null
   this.info()
   this.refresh(true)
   for(const p of [a,b])this.event({type:'call',hero:p.hero},p)
  }else{
   this.info()
   if(a)this.say(a,'Cambio di ruolo annullato')
  }
 }
 receive(m,msg){
  if(!m?.ws||!msg||typeof msg!=='object'||!this.members.includes(m))return
  const {t,id}=msg,g=this.game
  if(t==='leave'){
   const ws=m.ws
   this.disconnect(m,true);ws.close(1000)
   return
  }
  if(t==='away'){
   if(!!msg.value!==m.away){
    m.away=!!msg.value;m.awayAt=m.away?this.clock:null;m.input=null;m.signal=null
    if(m.away){this.release(m);this.flush()}
    this.changed()
    this.snapshot(m,true)
   }
   return
  }
  if(!present(m))return
  if(this.mode==='lobby'){
   if(t==='choose'&&HEROES.includes(id)&&!this.members.some(a=>a.hero===id)){
    m.hero=id;this.changed();this.refresh(true)
   }
   if(t==='start'&&m.id===this.host&&this.active.length>=2){
    if(g.save)g.callBack()
    this.writeCheckpoint()
    this.transition(!g.save?'intro':g.save.time===LINOSA?'Linosa':'Lampedusa')
   }
   return
  }
  if(this.mode!=='game')return
  if(!g.playing){
   if(t==='retry'&&m.id===this.host){
    if(g.s.phase==='end'){
     this.game=new TeamGame(levels)
     this.transition('lobby')
     this.syncRoster()
    }else{
     g.retry()
     this.transition('game')
    }
   }
   return
  }
  if(this.paused){
   if(t==='resume'){this.paused=false;this.changed();this.refresh(true)}
   return
  }
  if(t==='vote'){
   if(this.vote&&this.vote.id===id){
    if(msg.yes===true){this.vote.yes.add(m.id);this.voteResult()}
    else{this.vote=null;this.info();this.say(null,'Proposta annullata')}
   }
   return
  }
  if(t==='propose')return this.propose(m,msg.kind,msg.until)
  if(t==='swapAnswer')return this.changeRoles(m,id,msg.yes)
  if(t==='swap'){
   const target=this.active.find(p=>p.hero===id)
   if(this.vote||this.swap||!this.canSwap(m,target))return this.say(m,'Cambio non disponibile in questo momento')
   this.swap={id:this.next++,from:m.id,to:target.id,expires:this.clock+16}
   this.info()
   return
  }
  const p=g.focus(m.hero)
  if(t==='move'){
   if(p.held||p.busy)return
   if(Number.isSafeInteger(msg.seq))m.seq=msg.seq
   m.lastMove=this.clock
   m.input={x:fromInput(msg.x),z:fromInput(msg.z),sneak:msg.sneak===true}
   if(Number.isFinite(msg.heading))m.input.heading=Math.max(-Math.PI,Math.min(Math.PI,msg.heading))
   if(Number.isFinite(msg.pitch))m.input.pitch=Math.max(-.36,Math.min(.52,msg.pitch))
   return
  }
  if(t==='respond')return this.respond(m,id)
  if(t==='ping'){
   this.ping(m,p.held?'rescue':['danger','here','help'].includes(msg.kind)?msg.kind:'here')
   return
  }
  if(p.held||watchingBathroom(g.s,p.id))return
  if(m.lock){
   if(msg.seed!==undefined&&msg.seed!==m.lock.seed)return
   if(t==='cancel')this.release(m)
   else if(t==='solve')this.solve(m,msg)
   else return
  }else{
   if(t==='solve'||t==='cancel')return
   if(t==='story')this.story(m,id,msg.step)
   else if(t==='use')this.use(m,id)
   else if(t==='power')g.power()
   else if(t==='support'&&HEROES.includes(id))g.support(id)
   else if(t==='light')g.toggleLight()
   else if(t==='radar')g.toggleRadar()
   else if(t==='call'&&HEROES.includes(id)&&id!==m.hero)this.call(m,id)
   else if(t==='marketAlert')return this.marketAlert(m,msg)
   else if(t==='scout'&&HEROES.includes(id)&&!g.occupied(id))g.scout(id)
   else if(t==='recall'&&HEROES.includes(id)&&!g.occupied(id))g.recall(id)
   else if(t==='rescue')g.rescue(id)
   else if(t==='trade'&&typeof msg.quote==='string'&&msg.quote.length<=80){
    const r=g.trade(msg.price,msg.quote)
    if(r?.kind==='counter'||r?.kind==='stale')g.events.push({type:'buyer',id:r.id})
   }else return
  }
  // Il pannello che segue l'evento deve leggere l'inventario già aggiornato.
  this.refresh()
  this.flush(m)
 }
 call(m,id,story){
  const g=this.game
  if(g.parked.has(id))return this.say(m,names[id]+' è offline · Posto riservato')
  if(g.occupied(id))return this.ping(m,'help',id)
  const reserve=this.members.find(a=>a.hero===id),old=m.hero
  if(this.swap&&(this.swap.to===m.id||this.swap.from===m.id))this.swap=null
  if(g.switchTo(id,story)){
   if(reserve)reserve.hero=old
   m.hero=id;m.input=null;m.signal=null;this.info()
   this.event({type:'call',hero:id},m)
  }
 }
 story(m,id,step){
  const g=this.game
  if(!isStory(id)||!Number.isInteger(step)||step!==g.s.stories[id].step||g.s.phase!=='ship')return
  const scene=storyAt(g.s,id)
  if(!scene)return
  const a=storyAccess(g,id)
  switch(a.kind){
   case 'light':g.toggleLight();return
   case 'radar':g.toggleRadar();return
   case 'power':g.power();return
   case 'call':this.call(m,a.hero,id);return
   case 'request':this.ping(m,'help',a.hero);return
   case 'play':break
   default:this.say(m,a.label);return
  }
  m.input=null
  if(scene.kind==='stop'){completeStory(g,id,step,0,[]);return}
  const seed=randomInt(1,0x7fffffff),key=storyKey(id)
  m.lock={id:key,story:id,step,seed,until:this.clock+160}
  g.locks.set(key,m.id)
  g.player.busy=true
  g.events.push({type:'challenge',id,step,seed})
 }
 use(m,id){
  const g=this.game
  if(g.s.hidden)return g.interact()
  const it=g.nearby().find(i=>i.id===id)
  if(!it){
   if(g.s.pieces.includes(id))return this.say(m,(names[g.s.foundBy[id]]||'La squadra')+' ha già preso il pezzo · '+g.s.pieces.length+'/15')
   if(g.s.gear.includes(id))return this.say(m,'È già nello zaino della squadra')
   return this.say(m,'Avvicinati ancora un po’')
  }
  if(g.locks.has(id))return this.say(m,'Un compagno sta aprendo il sigillo')
  const a=g.interaction(it)
  switch(a.kind){
   case 'light':g.toggleLight();return
   case 'power':g.power();return
   case 'call':this.call(m,a.hero);return
   case 'request':this.ping(m,'help',a.hero);return
   case 'seal':{
    const seed=randomInt(1,0x7fffffff)
    m.lock={id,seed,until:this.clock+95}
    g.locks.set(id,m.id)
    g.player.busy=true;m.input=null
    g.events.push({type:'seal',id,seed})
    return
   }
   case 'buyer':case 'portal':case 'note':case 'hub':case 'art':case 'wc':case 'hide':m.input=null
  }
  g.interact(id)
 }
 solve(m,{id,attempt,moves,seed}){
  const g=this.game,l=m.lock
  if(l.story!=null){
   if(id!==l.id||seed!==l.seed)return
   if(completeStory(g,l.story,l.step,l.seed,moves,m.id))this.release(m)
   else this.say(m,'Prova incompleta · Riprova')
   return
  }
  if(l.climb||id!==l.id||!Number.isInteger(attempt)||attempt<0||attempt>999)return
  if(!validMoves(id,l.seed+attempt,moves)){
   this.say(m,'Sigillo non valido · Riprova')
   return
  }
  if(objects[id].need==='scala'){
   l.climb=true;l.until=this.clock+2.7
   g.events.push({type:'climb',id})
   return
  }
  // Il server ha bloccato l'oggetto e i prerequisiti all'apertura. La
  // scadenza del potere mentre si gioca al sigillo non invalida il successo.
  g.collectPiece(objects[id]);this.release(m)
 }
 update(dt){
  this.clock+=dt
  const n=this.members.length
  this.members=this.members.filter(m=>{
   if(present(m))return true
   const since=m.awayAt??m.disconnected
   if(this.clock-since<SEAT_TTL)return true
   if(m.ws){m.ws.close(4003,'Posto scaduto');m.ws=null}
   return false
  })
  if(n!==this.members.length)this.changed()
  if(!this.active.length){this.absent+=dt;return}
  this.absent=0
  if(this.mode==='lobby'||this.paused)return
  if(this.swap&&this.clock>=this.swap.expires){
   this.swap=null;this.info()
  }
  if(this.vote&&this.clock>=this.vote.expires){
   this.vote=null;this.info();this.say(null,'Proposta scaduta')
  }
  if(this.mode!=='game'){
   this.elapsed+=dt
   const duration=this.mode==='intro'?60:6
   if(this.elapsed>=duration)this.transition('game')
   return
  }
  const g=this.game
  if(!g.playing)return
  const inputs={}
  for(const m of this.active){
   // Il sigillo è risolto. Se la nave attracca durante la salita,
   // accredita il pezzo nel salvataggio prima della transizione.
   const stop=g.s.time<LINOSA?LINOSA:LAMPEDUSA
   if(m.lock&&(this.clock>=m.lock.until||m.lock.climb&&g.s.time+dt>=stop-1e-8)){
    if(!m.lock.climb)this.event({type:'expired',...(m.lock.story!=null?{story:true}:{})},m)
    this.release(m)
   }
   if(m.input)inputs[m.hero]=this.clock-m.lastMove<.4?m.input:{sneak:m.input.sneak}
  }
  g.tick(dt,inputs)
  this.flush()
  // Il giro può terminare prima dei 25 secondi concessi per votare.
  if(this.vote&&isBreak(this.vote.kind)&&g.s.time>=this.vote.until){
   this.vote=null;this.info()
  }
 }
}
