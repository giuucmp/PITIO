// node tests/traversata-extra-squadra.mjs [--tutte] · richiede dist e ws.
// Quattro telefoni logici e quattro WebSocket reali. Il server è sempre
// effimero e locale. Passiamo a fourClients soltanto l'origine HTTP, così
// ai piloti non sono disponibili la stanza del server o i suoi strumenti.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createGameServer} from '../server.js'
import {fourClients} from './coop-journey.mjs'
import {solveAct} from './strumenti-gioco.mjs'
import {objects} from '../src/world.js'
import {checkAct} from '../src/activities.js'
import {episodes,storyAccess,storyAt,storyDone,storyKey,storyTotal,trackingHint} from '../src/stories.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const round=n=>+n.toFixed(2)
const details=process.env.DETTAGLIO==='1'
const full=process.argv.includes('--tutte')
assert.ok(process.argv.slice(2).every(arg=>arg==='--tutte'),'La prova accetta solo --tutte e usa sempre il server locale')
function waypoint(nav,from,to){
 if(nav.clear(from,to,.30))return to
 const path=nav.path(from,to)
 // In garage il passaggio a fianco delle auto può essere tangente al
 // margine da 30 cm. Un bersaglio a 1 cm ricade nella zona morta del pad.
 // In quel caso usa la sagoma reale da 29 cm per cercare il punto successivo.
 for(const pad of [.30,.29]){
  const point=path.find(q=>distance(q,from)>.08&&nav.clear(from,q,pad))
  if(point)return point
 }
 return path.at(-2)
}
function playTime(stage,moves){
 // La squadra continua a navigare anche mentre è aperta una prova.
 // Prevediamo il tempo per leggere e fare i tocchi, incluso Sbircia.
 switch(stage.kind){
  case 'choice': return 2.2
  case 'beat': return 1.2+Math.floor(moves.at(-1)/4)/1000
  case 'pairs':return 1.2+1.65+.37*moves.length
  case 'grid': return 2.2+.63*moves.length
  case 'wave': return 1.2+1.35*moves.length
  case 'menu': return 2+.45*moves.length+(2+stage.difficulty)*.8
  default:assert.fail('Pannello sconosciuto '+stage.kind)
 }
}
async function crossing(t){
 assert.ok(!('room' in t))
 const {clients,every,report}=t
 const [giuseppe,barbara,miky,kate]=clients
 const log=(event,data)=>{if(details)report(event,data)}
 const info=clients.map(p=>({hero:p.hero,moves:0,metres:0,maxHeat:0,portals:0,diversions:0,stages:0}))
 const previous=[],lastPower=[],lastRescue=[],calling=new Set()
 // L'elenco del client scorre dopo 80 messaggi. Conserviamo soltanto gli
 // eventi di gioco rilevanti e mai il seme privato o i biglietti di ingresso.
 const history=clients.map(()=>({seen:new WeakSet(),stops:[],panels:0}))
 const handoffs=[],episodesDone=[],assisted=[]
 const time=()=>giuseppe.game.s.time
 let simultaneous=false,protect=null,privatePanels=0,panelSeconds=0,held=0,rescued=0,lastTick=-1
 const where=()=>clients.map(({game:g,hero})=>({
  hero,at:round(g.s.time),level:g.player.level,x:g.player.x,z:g.player.z,heat:g.s.heat,
  held:g.player.held,cd:g.player.cd,fx:g.player.fx,busy:g.player.busy,near:g.near()?.id
 }))

 function observe(p){
  const g=p.game,pos=g.player,i=p.index,was=previous[i],stats=info[i]
  const record=history[i]
  for(const event of p.events){
   if(record.seen.has(event))continue
   record.seen.add(event)
   if(event.type==='held'||event.type==='rescue')record.stops.push({type:event.type,hero:event.hero,by:event.by})
   if(event.type==='challenge')record.panels++
  }
  if(!g.playing)assert.fail('Traversata interrotta · '+g.s.phase)
  if(was&&pos.level===was.level){
   const delta=distance(was,pos)
   // Il protocollo arrotonda le coordinate al centimetro e l'ora al ms.
   assert.ok(delta<=3.72*(g.s.time-was.time)+.03,'Movimento di '+p.hero+' fuori limite')
   stats.metres+=delta
  }
  previous[i]={x:pos.x,z:pos.z,level:pos.level,time:g.s.time}
  stats.maxHeat=Math.max(stats.maxHeat,g.s.heat)
  if(g.s.heroes.every(h=>h.moving))simultaneous=true
  if(pos.held&&!calling.has(i)){
   calling.add(i);held++
   p.send('ping',{kind:'rescue'})
   log('fermo',{hero:p.hero,at:time()})
  }
  if(!pos.held&&calling.delete(i)){
   rescued++
   log('liberato',{hero:p.hero,at:time()})
  }
 }
 function defensivePower(p){
  const g=p.game,h=g.player
  if(p===protect||h.held||h.busy||h.cd||g.s.hidden||!g.s.radar||time()-(lastPower[p.index]??-2)<1)return false
  const dog=p===kate
  const close=g.s.enemies.some(e=>e.level===h.level&&e.range&&
   (dog?e.kind==='cane'&&distance(h,e)<10:
    ['security','carabiniere'].includes(e.kind)&&distance(h,e)<7.8&&g.nav[h.level].clear(h,e)))
  if(!close)return false
  p.send('power')
  lastPower[p.index]=time();info[p.index].diversions++
  log('diversivo',{hero:p.hero,at:time()})
  return true
 }
 function pulse(){
  clients.forEach(observe)
  if(lastTick===time())return
  lastTick=time()
  defensivePower(kate)
  if(!miky.game.player.fx&&!barbara.game.player.fx){
   if(!defensivePower(miky))defensivePower(barbara)
  }
  const done=new Set()
  for(const p of clients){
   const g=p.game,h=g.player
   if(h.held||h.busy)continue
   const other=g.s.heroes.find(q=>q.held&&q.level===h.level&&distance(h,q)<2.5&&g.nav[h.level].clear(h,q))
   if(other&&other.held<=44.5&&!done.has(other.id)&&time()-(lastRescue[p.index]??-2)>.4){
    p.send('rescue',{id:other.id})
    done.add(other.id)
    lastRescue[p.index]=time()
   }
  }
 }
 const wait=(fn,label,ms=6500)=>t.expect(()=>{pulse();return fn()},label,ms,12)
 const all=(fn,label,ms)=>wait(()=>every(p=>fn(p.game,p)),label,ms)
 const able=()=>every(p=>!p.game.player.held&&!p.game.player.busy)

 // Sui tratti pericolosi i quattro si avvicinano allo stesso bersaglio.
 // Se qualcuno si ferma nella ronda si ripassa dal compagno prima di salire.
 async function gather(target,ready,label){
  const last=[],stop=[]
  await wait(()=>{
   for(const p of clients){
    const g=p.game,h=g.player,i=p.index,nav=g.nav[h.level]
    assert.equal(h.level,target.level,'Ponte per '+label)
    if(last[i]===g.s.time)continue
    last[i]=g.s.time
    if(h.held){stop[i]=null;continue}
    const other=g.s.heroes.find(q=>q.held&&q.level===h.level)
    const goal=other||target
    if(other?distance(h,other)<2.1&&nav.clear(h,other):distance(h,target)<1.02&&ready(g,p)){
     if(!stop[i]){p.move();stop[i]=p.seq}
     continue
    }
    stop[i]=null
    const to=waypoint(nav,h,goal)
    assert.ok(to,'Percorso verso '+label)
    const n=Math.max(.44,distance(h,to))
    p.move((to.x-h.x)/n,(to.z-h.z)/n)
    info[i].moves++
   }
   return able()&&every(p=>stop[p.index]&&p.state.seq>=stop[p.index]&&!p.game.player.moving&&
    distance(p.game.player,target)<1.02&&ready(p.game,p))
  },'Raduno per '+label,55000)
 }
 async function portal(id){
  const it=objects[id]
  await gather(it,g=>g.near()?.id===id,it.label)
  for(const p of clients){
   assert.equal(p.game.interaction().kind,'portal')
   p.send('use',{id});info[p.index].portals++
  }
  await all(g=>g.player.level===it.to,it.label)
  log('ponte',{id,at:time()})
 }
 async function reachLevel(level){
  while(giuseppe.game.player.level!==level){
   const from=giuseppe.game.player.level
   await portal(from===1?'cab1':from===2?'cab2':level===1?'down':'up')
  }
 }
 const hint=(g,id)=>trackingHint({s:g.s,player:g.player,nav:g.nav,near:()=>g.near(),trackedStory:id,locks:g.locks})
 async function stage(id,p){
  const g=p.game,step=g.s.stories[id].step,scene=storyAt(g.s,id)
  const key=storyKey(id),label=episodes[id].title+' · '+(step+1)+' · '+scene.title
  const isMine=e=>e.id===id&&e.step===step
  const challenge=q=>q.events.find(e=>e.type==='challenge'&&isMine(e))
  const event=q=>q.events.find(e=>e.type==='story'&&isMine(e))
  const start=time(),prior=storyTotal(g.s)
  // Conserva il potere richiesto anche sulla tappa che precede la consegna.
  const next=episodes[id].routes[1][step+1]
  protect=clients.find(q=>q.hero===(scene.skill||next?.skill))
  await reachLevel(scene.target.level)
  await gather(scene.target,(game,q)=>q!==p||hint(game,id)?.ready,label)
  const use=()=>{
   assert.ok(hint(g,id)?.ready&&!g.player.held&&!g.s.hidden,label)
   p.send('story',{id,step})
  }
  // Davanti al banco di misura Giuseppe accende gli infrarossi dal suo
  // telefono e Barbara effettua la consegna dal proprio. Nessuno cambia ruolo.
  const helper=clients.find(q=>q.hero===scene.skill)
  if(helper&&helper!==p){
   await wait(()=>!helper.game.player.cd&&able(),'Ricarica del compagno',51000)
   assert.notEqual(storyAccess(g,id).kind,'play')
   helper.send('power')
   await all(game=>game.s.heroes[helper.index].fx>0,'Potere del compagno')
   assert.equal(storyAccess(g,id).kind,'play')
   assisted.push({id,step:step+1,helper:helper.hero,by:p.hero})
  }
  if(storyAccess(g,id).kind==='cooldown'){
   await wait(()=>!g.player.cd&&able(),'Ricarica di '+p.hero,51000)
  }
  for(const needed of ['power','light','radar']){
   if(storyAccess(g,id).kind!==needed)continue
   use()
   await wait(()=>storyAccess(g,id).kind!==needed,'Requisito di '+label)
  }
  assert.equal(storyAccess(g,id).kind,'play',label)
  const opened=g.s.time
  use()
  if(scene.kind!=='stop'){
   await all(game=>game.locks.has(key)&&game.s.heroes[p.index].busy,'Prenotazione di '+label)
   await wait(()=>challenge(p)&&p.state.trial?.id===key,'Prova di '+label)
   const {seed}=challenge(p)
   assert.equal(p.state.trial.seed,seed)
   assert.ok(every(q=>p===q||!challenge(q)&&!q.state.trial),'Prova privata di '+label)
   const moves=solveAct(scene,seed,1)
   assert.ok(checkAct(scene,seed,moves))
   const seconds=playTime(scene,moves)
   await wait(()=>g.s.time-opened>=seconds,'Esecuzione di '+label,20000)
   assert.equal(g.s.stories[id].step,step)
   assert.ok(g.player.busy&&g.locks.has(key))
   p.send('solve',{id:key,seed,moves})
   privatePanels++;panelSeconds+=g.s.time-opened
  }
  await all((game,q)=>event(q)&&game.s.stories[id].step===step+1&&!game.locks.has(key)&&
   !game.s.heroes[p.index].busy,'Consegna di '+label)
  const rec=g.s.stories[id],points=storyTotal(g.s)-prior
  assert.equal(points,step===7?110+(rec.swift?25:0):0)
  for(const q of clients){
   assert.deepEqual(q.game.s.stories[id],rec)
   assert.equal(rec.by,p.hero)
   if(step>=1)assert.equal(rec.path,1)
   const evt=event(q)
   assert.equal(evt.hero,p.hero)
   assert.equal(evt.points,points)
   assert.equal(q.events.filter(e=>e.type==='story'&&isMine(e)).length,1)
  }
  if(scene.light&&g.s.light){p.send('light');await wait(()=>!g.s.light,'Torcia spenta')}
  info[p.index].stages++
  protect=null
  handoffs.push({id,step:step+1,hero:p.hero})
  report('tappa',{id,step:step+1,hero:p.hero,title:scene.title,at:round(time()),duration:round(time()-start),points})
 }
 async function episode(id,order){
  const start=time(),first=handoffs.length
  assert.equal(giuseppe.game.s.stories[id].step,0)
  for(const p of order)await stage(id,p)
  const actors=handoffs.slice(first).map(a=>a.hero)
  for(const q of clients)assert.equal(actors.filter(a=>a===q.hero).length,2)
  assert.ok(actors.every((h,i)=>!i||h!==actors[i-1]))
  assert.ok(every(p=>storyDone(p.game.s,id)&&p.game.s.stories[id].path===1))
  const swift=giuseppe.game.s.stories[id].swift===true
  episodesDone.push({title:episodes[id].title,actors,swift,gameSeconds:round(time()-start)})
  report('episodio',episodesDone.at(-1))
 }
 await t.start()
 try{
  assert.ok(time()<1)
  assert.ok(every(p=>!p.game.save&&p.game.s.stories.every(d=>!d.step)&&!p.game.stock))
  for(const p of clients)p.send('radar')
  await all(g=>g.s.radar,'Radar attivi')
  await episode(0,[giuseppe,miky,barbara,kate,miky,giuseppe,kate,barbara])
  if(full){
   await episode(1,[giuseppe,kate,miky,barbara,kate,barbara,miky,giuseppe])
   await episode(2,[kate,giuseppe,barbara,miky,kate,miky,giuseppe,barbara])
   await episode(3,[miky,barbara,giuseppe,kate,barbara,miky,kate,giuseppe])
  }
  await all(()=>able(),'Riunione finale')
  assert.equal(handoffs.length,full?32:8)
  assert.equal(assisted.length,full?1:0)
  assert.equal(privatePanels,full?25:6)
  assert.equal(history.reduce((total,row)=>total+row.panels,0),privatePanels)
  for(const record of history)assert.deepEqual(record.stops,history[0].stops)
  const waiting=new Set()
  for(const {type,hero,by} of history[0].stops){
   if(type==='held'){
    assert.ok(!waiting.has(hero))
    waiting.add(hero)
   }else{
    assert.ok(by&&by!==hero)
    assert.ok(waiting.delete(hero))
   }
  }
  assert.equal(waiting.size,0)
  assert.equal(history[0].stops.length,2*held)
  assert.equal(held,rescued)
  assert.ok(simultaneous)
  assert.ok(every(p=>p.stats.connections===1&&p.stats.pings>0&&p.room.peers.filter(a=>a.online).length===4))
  assert.equal(new Set(clients.map(p=>p.game.score)).size,1)
  const prize=episodesDone.reduce((sum,e)=>sum+110+(e.swift?25:0),0)
  for(const {game:g} of clients){
   assert.equal(storyTotal(g.s),prize)
   assert.equal(g.stock,0)
   assert.equal(g.score,prize+25*g.s.jobs)
   assert.equal(g.locks.size,0)
  }
  report('squadra',{gameSeconds:round(time()),stages:handoffs.length,assisted,privatePanels,panelSeconds:round(panelSeconds),
   held,rescued,prize,score:giuseppe.game.score,stats:info.map(a=>({...a,metres:round(a.metres)}))})
 }catch(error){
  report('interruzione',{reason:error.message,positions:where()})
  throw error
 }
}

const server=createGameServer({password:''})
try{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 await fourClients(crossing,'http://127.0.0.1:'+server.address().port)
}finally{
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
}
