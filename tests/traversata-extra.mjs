// node tests/traversata-extra.mjs [--misto] [--salta] [--passaparola] [--json]
// DETTAGLIO=1 stampa le tappe. La partita base procede a 30 Hz dall'imbarco
// alla chiusura del mercato. Si usa il joystick su una pianta nota. Solo
// --salta conferma i cambi di turno, scalo e contratto offerti dal telefono.
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA,END,WC_DURATION,watchingBathroom} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {moveWithView} from '../src/view.js'
import {reachDistance} from '../src/interaction.js'
import {makeTrial,validMoves,turn} from '../src/seals.js'
import {episodes,storyAt,storyAccess,completeStory,storyDone,storyTotal} from '../src/stories.js'
import {checkAct} from '../src/activities.js'
import {solveAct} from './strumenti-gioco.mjs'
import {marketStats} from '../src/market.js'

const game=new Game(levels),s=game.s,hz=30
const json=process.argv.includes('--json')
for(const arg of process.argv.slice(2)){
 assert.ok(['--misto','--salta','--passaparola','--json'].includes(arg),'Opzione sconosciuta '+arg)
}
const mixed=process.argv.includes('--misto'),skip=process.argv.includes('--salta')
const detailed=process.env.DETTAGLIO==='1',pass=process.argv.includes('--passaparola')
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
// Anche prima dell'arrotondamento del protocollo devono mancare al massimo
// cinque millimetri per asse al raggio di azione.
const halfCentimetreDiagonal=Math.hypot(.005,.005)
const clock=t=>[Math.floor((t+.001)/60),Math.floor(t+.001)%60].map(n=>String(n).padStart(2,'0')).join(':')
const log=(...a)=>{if(!json)console.log(clock(s.time),...a)}
const trace=(...a)=>{if(detailed)log(...a)}
const measures=()=>({walk:0,action:0,wait:0,skipped:0,sneak:0,metres:0,peak:0,assists:0})
const ship=measures(),market=measures()
const seals=[],pieces=[],relay=[],stages=[],sales=[],checkpoints=[],powers=[],breaks=[]
const deliveries=[],jobs=[],activities={},enemies=levels.flatMap(level=>level.patrols).length
const measured=m=>m.walk+m.action+m.wait
let frames=0,skipped=0,calls=0,doors=0,objective='imbarco',wc=0,gestures=0,ladders=0
function context(){
 const p=game.player
 const threats=s.enemies.filter(e=>e.level===p.level&&e.alert>0)
  .map(e=>e.kind+' '+Math.round(e.alert)+'% a '+distance(e,p).toFixed(1)+' m')
 return [clock(s.time),s.phase,'turno '+(s.turn+1),objective,p.id,levels[p.level].name,p.x.toFixed(2),p.z.toFixed(2),
  game.near()?.id||'-','CD '+p.cd.toFixed(1),'attivo '+p.fx.toFixed(1),...threats].join(' · ')
}
function events(){
 for(const e of game.events.splice(0)){
  if(e.type==='piece'){
   assert.equal(e.total,pieces.length+1)
   assert.equal(s.foundBy[e.id],e.hero)
   if(objects[e.id].after)assert.ok(s.time>=LINOSA)
   pieces.push({id:e.id,hero:e.hero,at:s.time,auto:!!e.automatic})
   trace('Pezzo',e.id,e.hero,e.automatic?'compagno':'')
  }
  if(e.type==='checkpoint'){
   checkpoints.push(s.time)
   // La nona staffetta aggiorna poi il salvataggio di Linosa con autosave.
   assert.equal(s.jobs,s.time===LINOSA?8:12)
   log(e.text,s.jobs+' staffette',s.pieces.length+' pezzi',stages.length+' tappe storia')
  }
  if(e.type==='story'){
   assert.equal(e.step,stages.filter(a=>a.id===e.id).length)
   stages.push({id:e.id,step:e.step+1,hero:e.hero,at:s.time})
   trace('Storia',episodes[e.id].hero,e.step+1,e.swift?'rapida':'',e.points)
  }
  if(e.type==='buyer')trace('Trattativa',e.id)
 }
}
function frame(kind,input){
 assert.ok(game.playing)
 assert.equal(game.s,s)
 assert.equal(s.enemies.length,enemies)
 const stats=s.phase==='ship'?ship:market
 const before=s.time,{jobStep,turn:shift,jobs:completed,bonus,assist}=s
 const {x,z,level}=game.player
 if(input)assert.ok(Math.hypot(input.x,input.z)<=1+1e-8)
 game.tick(1/hz,input)
 frames++
 assert.ok(s.time>before&&Math.abs(s.time-(frames+skipped)/hz)<1e-6,'Orologio disallineato')
 if(level===game.player.level){
  const moved=distance(game.player,{x,z})
  assert.ok(moved<=(input?.sneak?1.48:3.72)/hz+1e-7)
  if(kind==='walk')assert.ok(moved>0,'Joystick bloccato')
  else assert.equal(moved,0)
  stats.metres+=moved
 }else assert.equal(s.time,LAMPEDUSA)
 stats[kind]++
 if(kind==='walk'&&input.sneak)stats.sneak++
 if(s.heat>stats.peak){
  stats.peak=s.heat
  stats.peakAt=s.time
  stats.peakGoal=objective
 }
 if(s.assist>assist){
  stats.assists++
  trace('Aiuto automatico',context())
 }
 if(s.phase==='caught'||s.phase==='lost')assert.fail(context())
 if(s.jobStep>jobStep){
  const {hero,target,mode}=game.assignments[shift].steps[jobStep]
  assert.equal(s.active,hero)
  assert.equal(game.player.level,target.level)
  assert.ok(reachDistance(game.player,target)<=1.95&&game.nav[target.level].clear(game.player,target))
  assert.ok(distance(game.player,target)<=1.95+halfCentimetreDiagonal)
  assert.ok(mode==='power'?game.player.fx>0:mode==='sneak'?input.sneak:s[mode])
  relay.push({turn:shift+1,hero,mode,target:target.label,time:s.time})
  trace('Tappa',relay.length,hero,mode,target.label)
 }
 if(s.jobs>completed){
  assert.equal(s.jobs,shift+1)
  assert.equal(s.bonus-bonus,25)
  const remaining=Math.min((shift+1)*240,LAMPEDUSA)-s.time
  jobs.push({turn:s.jobs,title:game.job.title,at:s.time,remaining})
  log('Staffetta',s.jobs,game.job.title,'· margine',clock(remaining))
 }
 events()
}
// Brevi reazioni ai comandi a finestra chiusa. Le soluzioni dei pannelli,
// le letture e le trattative in singolo non consumano fotogrammi della nave.
function gesture(sneak=false){
 gestures++
 for(let i=0;i<18;i++)frame('action',{x:0,z:0,sneak})
}
// Senza --salta si percorrono anche tutti i fotogrammi di attesa. Nella
// variante rapida si confermano i comandi che il telefono propone sul posto.
function waitUntil(time,{retryId,recharge=false}={}){
 assert.ok(s.hidden||game.player.level===0&&Math.hypot(game.player.x,game.player.z)<=4,context())
 assert.ok(s.time<=time+1e-6,context()+' scadenza '+clock(time))
 const start=frames,shift=s.turn,next=recharge?game.recharge:game.nextBreak,at=s.time
 const stats=s.phase==='ship'?ship:market
 let action
 if(retryId)action='rifiuto'
 else if(next?.ready&&next.until===time)action=next.kind
 else if(time===LINOSA||time===LAMPEDUSA){
  assert.equal(game.near()?.id,'hub')
  assert.equal(s.pieces.length,time===LINOSA?10:15)
  action=time===LINOSA?'Linosa':'Lampedusa'
 }else{
  assert.equal(time,END)
  assert.equal(s.contracts,12)
  action='termine'
 }
 const fast=skip&&!retryId
 if(fast){
  if(action==='termine')game.finish()
  else if(action==='ricarica'){
   const pieces=s.pieces.slice()
   assert.ok(game.advanceBreak(next.until,'ricarica'))
   assert.equal(s.turn,shift)
   assert.ok(s.heroes.every(h=>!h.cd&&!h.fx))
   assert.deepEqual(s.pieces,pieces)
  }else if(action==='turno'||action==='contratto')assert.ok(game.advanceBreak(next.until))
  else assert.ok(game.sail(time))
  assert.equal(s.time,action==='termine'?at:time)
  // Riposa usa i millisecondi, quindi il salto può essere una frazione
  // di frame. Conserva l'intera precisione fino al riepilogo.
  const jump=(s.time-at)*hz
  skipped+=jump
  stats.skipped+=jump
  events()
 }else{
  while(s.time<time-1e-6)frame('wait')
  // La somma in virgola mobile può essere ancora sotto la soglia per un frame.
  if((time<LAMPEDUSA&&s.turn===shift)||(retryId&&game.offer(retryId).wait))frame('wait')
 }
 breaks.push({action,at,wait:frames-start,skipped:fast?(s.time-at)*hz:0})
 trace(fast?'Comando telefono':'Attesa',action,clock(time-at))
}
function call(hero,id){
 if(hero===s.active)return
 game.call(hero,id)
 assert.equal(s.active,hero)
 calls++
 gesture()
 trace('Chiamata',context())
}
function power(){
 assert.ok(!s.hidden&&!game.player.cd,context())
 game.power()
 assert.ok(game.player.fx>0)
 powers.push({hero:s.active,time:s.time})
 trace('Potere',context())
 gesture()
}
function light(on){
 if(s.light!==on){game.toggleLight();gesture()}
 assert.equal(s.light,on)
}
function awake(){
 if(!s.hidden)return
 assert.equal(game.interaction().kind,'exit')
 game.interact()
 assert.ok(!s.hidden)
 gesture()
}
// "range" è la distanza in metri a cui anticipare il potere. Quando sale
// l'allerta si corre. La condotta prudente privilegia il passo furtivo fino
// agli ultimi 50 secondi del turno. In --misto è riservato ad alcuni tratti.
function walk(target,ready,range=0,sneak){
 while(game.player.level!==target.level){
  visit(game.player.level===2?'cab2':game.player.level===1?'cab1':target.level===2?'up':'down')
 }
 objective=target.id||target.place
 awake()
 const p=game.player,nav=game.nav[p.level],start=s.time
 while(!ready()){
  if(s.time-start>100)assert.fail('Percorso bloccato · '+context())
  const d=distance(p,target)
  if(!p.cd&&(range&&d<range||s.heat>38&&p.id!=='giuseppe'))power()
  const goal=nav.clear(p,target,.29)?target:nav.path(p,target).find(q=>nav.clear(p,q,.29))
  if(!goal)assert.fail(context())
  const quiet=(sneak??(s.phase==='ship'&&game.duty.seconds>50&&!mixed))&&s.heat<20
  const strength=quiet||s.heat>20?1:.75
  const length=Math.max(distance(p,goal)/strength,(quiet?1.48:3.72)/hz)
  const stick={x:(goal.x-p.x)/length,z:(goal.z-p.z)/length,sneak:quiet}
  frame('walk',moveWithView(stick,0))
 }
 trace('Arrivo',context())
}
function approach(id,range,sneak){
 const it=objects[id]
 walk(it,()=>{
  const past=s.pieces.includes(id)||s.gear.includes(id)
  return past?distance(game.player,it)<1.6&&game.nav[it.level].clear(game.player,it):game.near()?.id===id
 },range,sneak)
}
function solveSeal(id){
 const seed=frames,t=makeTrial(id,seed),moves=[]
 if(t.kind===0)moves.push(...t.order)
 else if(t.kind===1){
  // Come nella lancetta disegnata in puzzles.js, tocca su un frame reale
  // della prova a 30 Hz. L'orologio della nave resta fermo durante il pannello.
  const degrees=360*1000/(hz*(2850-t.level*235))
  let center=115
  for(const delta of t.offsets){
   const angle=turn(Math.round(center/degrees)*degrees)
   moves.push(angle)
   center=Math.round(center/degrees)*degrees+delta
  }
 }else t.tiles.forEach(({straight,angle},i)=>{
  for(;angle%(straight?180:360);angle+=90)moves.push(i)
 })
 assert.ok(validMoves(id,seed,moves))
 seals.push(id)
}
function take(id){
 const item=objects[id]
 if(s.pieces.includes(id)||s.gear.includes(id))return
 assert.equal(game.near()?.id,id,context())
 if(item.hero&&item.hero!==s.active)call(item.hero)
 if(item.hero&&!game.player.fx)power()
 if(item.dark)light(true)
 gesture()
 assert.equal(game.near()?.id,id)
 const {kind}=game.interaction()
 if(item.type==='piece')assert.ok(['take','seal'].includes(kind),context())
 else assert.equal(kind,item.type==='gear'?'equip':item.type,context())
 const before=s.time
 if(kind==='seal'){
  solveSeal(id)
  if(item.need==='scala')ladders++
  game.interact(id)
 }else game.interact()
 assert.equal(s.time,before)
 if(item.type==='piece')assert.ok(s.pieces.includes(id),context())
 if(item.type==='gear')assert.ok(s.gear.includes(id),context())
 if(kind==='portal'){doors++;assert.equal(game.player.level,item.to)}
 if(kind==='hide')assert.ok(s.hidden)
 if(kind==='buyer')assert.ok(game.events.some(e=>e.type==='buyer'&&e.id===id))
 events()
 if(kind==='wc'){
  assert.ok(watchingBathroom(s))
  while(watchingBathroom(s)){frame('action');wc++}
 }
 if(item.dark)light(false)
}
function visit(id,range,sneak){
 approach(id,range,sneak)
 take(id)
}
function task(id,range,sneak){
 const {turn:shift,jobStep}=s
 const {hero,target,mode}=game.assignments[shift].steps[jobStep]
 assert.equal(objects[id].label,target.label)
 call(hero)
 approach(id,range,mode==='sneak'||sneak)
 if(mode==='power'&&!game.player.fx)power()
 if(mode==='light')light(true)
 if(mode==='radar'&&!s.radar){game.toggleRadar();gesture()}
 gesture(mode==='sneak')
 assert.equal(s.jobStep,jobStep+1,context())
 if(!s.arts.includes(id)&&!s.notes.includes(id))take(id)
 if(mode==='light')light(false)
}
function story(id,step,range,sneak){
 const stage=storyAt(s,id),record=s.stories[id]
 assert.equal(record.step,step-1)
 // Due soli aggiornamenti della selezione del telefono, come followStory e
 // leaveStory in main.js. Anche i compagni vedono la postazione selezionata.
 assert.ok(stage&&s.phase==='ship')
 game.trackedStory=id
 const ready=()=>game.storyHint?.ready
 walk(stage.target,ready,range,sneak)
 gesture()
 for(let n=0;n<5;n++){
  assert.ok(ready(),context())
  const access=storyAccess(game,id)
  if(access.kind==='call')call(access.hero,id)
  else if(access.kind==='power')power()
  else if(access.kind==='light')light(true)
  else if(access.kind==='radar'){game.toggleRadar();gesture()}
  else{
   assert.equal(access.kind,'play',context())
   assert.ok(distance(game.player,stage.target)<=1.90+halfCentimetreDiagonal)
   const seed=stage.kind==='stop'?0:frames,moves=solveAct(stage,seed,1)
   const start=s.time,limit=record.at,bonus=s.bonus
   assert.ok(checkAct(stage,seed,moves))
   assert.ok(completeStory(game,id,step-1,seed,moves))
   assert.equal(s.time,start)
   assert.equal(record.step,step)
   assert.equal(s.bonus-bonus,step===8?135:0)
   activities[stage.kind]=(activities[stage.kind]||0)+1
   events()
   if(limit){
    trace('Consegna rapida',episodes[id].hero,'margine',+(limit-s.time).toFixed(2))
    assert.ok(record.swift&&limit>=s.time)
    deliveries.push({hero:episodes[id].hero,margin:limit-s.time})
   }
   game.trackedStory=null
   if(stage.light)light(false)
   return
  }
 }
 assert.fail(context())
}
const diva=(...args)=>story(0,...args),onda=(...args)=>story(1,...args)
const lato=(...args)=>story(2,...args),calde=(...args)=>story(3,...args)
// I numeri delle quattro storie sono le tappe visibili sul telefono, da 1 a 8.
// Ogni piano include la staffetta di turno e le deviazioni della squadra.
const plans=[
 ()=>{
  visit('hub');visit('a1');visit('n1');task('n2');diva(1)
  call('miky');visit('chiave',12);visit('n4');visit('p2');visit('h2')
  visit('wc');visit('hub')
  call('barbara');approach('p1',12);task('p1',11);onda(1)
  call('miky');visit('down');call('kate');diva(2,14);visit('badge');visit('h5')
  call('barbara');visit('h8',30,true);call('miky');visit('h4',35)
 },
 ()=>{
  task('p4',12);task('p3',32);visit('h3')
  visit('a2');visit('n3')
  call('kate');onda(2,20);onda(3);call('miky');onda(4,17);visit('h6')
 },
 ()=>{
  task('p2');call('kate');approach('p5',13);task('p5')
  call('kate');visit('cab1');visit('up',0,true);visit('h9',0,true)
  onda(5,16,true);onda(6);call('miky');onda(7,28);visit('h2')
 },
 ()=>{
  task('n5');visit('n6');visit('scala');task('p6',15);visit('p7');visit('h6')
  if(!mixed){call('kate');visit('cab1',36)}
  call('miky');onda(8,21);call('barbara');visit('n8',20,false);visit('a4')
  calde(1);call('kate');calde(2,24);visit('h3')
 },
 ()=>{
  task('n7');task('p9',14);visit('h10')
  if(!mixed){call('barbara');visit('cab2',34,false);call('miky')}
  diva(3,18);diva(4);diva(5,15);diva(6,23);visit('h4')
 },
 ()=>{
  call('barbara');visit('up',44);task('p8',12);visit('h11');task('p10',10,false);visit('h11')
  call('kate');diva(7,19);visit('h11',0,true);visit('cab2',38)
  call('barbara');diva(8,13);calde(3);visit('h2')
 },
 ()=>{
  task('a1')
  // In corsa si lascia l'esca più vicino al cane davanti al quadro del garage.
  call('kate');approach('a3',mixed?14:20);task('a3');visit('h7')
  call('miky');calde(4,15);call('barbara');visit('cab1',22)
  call('miky');calde(5,20);calde(6,25);visit('h4')
 },
 ()=>{
  task('n6');approach('p3',24);task('p3',10)
  call('kate');visit('h3');approach('n1',45);task('n1')
  calde(7);calde(8);lato(1);visit('hub')
 },
 ()=>{
  task('n8')
  if(!mixed){call('barbara');visit('cab2',20)}
  task('p14',12)
  call('kate');approach('p11',24);task('p11',10)
  call('kate');visit('h3');lato(2,45)
  if(mixed)visit('h8',0,true)
  lato(3,25);visit('h5')
 },
 ()=>{
  call('kate');approach('p13',18);task('p13')
  call('miky');power();approach('p5');task('p5',12)
  call('kate');visit('cab1',28);task('p4',11);visit('h4')
  if(mixed){call('miky');visit('hub',35)}
  call('kate');lato(4,17);visit('h3')
 },
 ()=>{
  task('p8',12);task('p9',13);visit('hub')
  call('kate');approach('p11',24);task('p11',10)
  call('kate');visit('h3');lato(5,13);visit('cab2',0,true);visit('h1',0,true);lato(6,23);visit('h3')
 },
 ()=>{
  // L'arrivo delle ronde dipende anche dalle soste saltate. Kate attraversa
  // il corridoio in modo da lasciare a Barbara il potere per la plancia.
  call('kate');visit('up',35)
  task('p15',14,false)
  // Sul giro furtivo la guardia raggiunge H10 prima di Barbara.
  // Il gruppo ha già usato il riparo nel quinto turno.
  if(mixed)visit('h10')
  // Nella variante mista con salti Barbara usa anche Riposa prima di
  // ripartire per il cassetto, con la staffetta ancora in corso.
  if(skip&&mixed){
   assert.ok(s.hidden&&game.recharge?.ready&&!game.player.fx&&game.player.cd>0)
   waitUntil(game.recharge.until,{recharge:true})
  }
  call('miky');visit('cab2',38,false)
  task('p12');task('hub')
  lato(7);lato(8);visit('hub')
 }
]
assert.equal(s.time,0)
assert.equal(game.save,null)
assert.equal(s.enemies.length,enemies)
assert.equal(s.phase,'ship')
assert.ok(s.stories.every(a=>a.step===0))
assert.equal(s.pieces.length,0)
assert.ok(game.quests.every(q=>q.count===0))
assert.ok(s.heroes.every(h=>!h.fx&&!h.cd))
for(const [i,plan] of plans.entries()){
 assert.equal(s.turn,i)
 plan()
 assert.equal(s.jobs,i+1)
 // Si può finire una storia durante il cambio dopo aver timbrato la staffetta.
 if(s.turn!==i){assert.equal(s.turn,i+1);continue}
 assert.ok(game.job.done)
 waitUntil(Math.min(LAMPEDUSA,(i+1)*240))
}
assert.deepEqual(checkpoints,[LINOSA,LAMPEDUSA])
assert.equal(s.phase,'market')
assert.ok(Math.abs((measured(ship)+ship.skipped)/hz-LAMPEDUSA)<1e-6)
assert.equal(s.jobs,12)
assert.equal(jobs.length,s.jobs)
assert.equal(relay.length,29)
assert.equal(s.pieces.length,15)
assert.equal(game.linosa.pieces.length,10)
assert.equal(game.linosa.jobs,9)
assert.deepEqual(pieces.map(p=>p.id),s.pieces)
assert.deepEqual(new Set(s.pieces),new Set(levels.flatMap(l=>l.items.filter(o=>o.type==='piece').map(o=>o.id))))
assert.deepEqual(new Set(s.gear),new Set(['chiave','badge','scala']))
assert.equal(seals.length,9)
assert.equal(ladders,2)
assert.ok(Math.abs(wc/hz-WC_DURATION)<=1/hz+1e-6)
assert.deepEqual(new Set(seals),new Set(Array.from({length:9},(_,i)=>'p'+(4+i))))
assert.ok(game.quests.every(q=>q.done))
assert.equal(s.notes.length,8)
assert.equal(s.arts.length,4)
assert.equal(s.shelters.length,11)
assert.equal(stages.length,32)
assert.equal(deliveries.length,4)
assert.deepEqual(activities,{choice:4,stop:7,pairs:5,grid:5,beat:4,menu:4,wave:3})
assert.ok(episodes.every((_,i)=>storyDone(s,i)&&s.stories[i].path===1))
assert.equal(storyTotal(s),540)
assert.ok(ship.assists>0&&ship.peak>0&&ship.peak<100)
assert.equal(s.bonus,25*s.jobs+50*game.quests.length+10*s.links+storyTotal(s))

let refusals=0
function deal(id){
 const request=game.offer(id).request
 assert.ok(request)
 call(request.hero)
 visit(id,25,true)
 const {time,cash,sold}=s
 // All'undicesimo giro Pepè può valere il traguardo da 70 G.
 // Per farle una seconda proposta si rinuncia alla richiesta immediata.
 const gold=!pass&&id==='b3'&&game.offer(id).max>=70
 for(let n=0;;n++){
  const offer=game.offer(id),r=offer.request
  assert.ok(n<=offer.rounds)
  // Nel ramo Passaparola prova il prezzo "Rischia" con Il custanchiolo. Dopo il
  // rifiuto si rientra in copertura e si torna per una seconda trattativa.
  const risk=pass&&offer.slot===8&&id==='b5'&&!refusals
  if(!gold&&!risk)assert.equal(r.hero,s.active)
  let price
  if(gold)price=n===0?offer.max:70
  else if(risk)price=n===0?offer.max:offer.raise
  else price=r.need?offer.max:r.first
  const result=game.trade(price,offer.quote)
  trace('Proposta',id,price,result.kind)
  assert.equal(s.time,time)
  if(result.kind==='counter'){
   assert.equal(s.sold,sold)
   assert.equal(s.cash,cash)
   assert.equal(game.offer(id).round,offer.round+1)
   continue
  }
  if(risk){
   assert.equal(result.kind,'rejected')
   assert.equal(game.offer(id).wait,25)
   assert.equal(s.sold,sold)
   assert.equal(s.cash,cash)
   refusals++
   call('miky');visit('h12',25,true)
   waitUntil(time+25,{retryId:id})
   assert.equal(game.offer(id).wait,0)
   assert.equal(game.offer(id).slot,offer.slot)
   return deal(id)
  }
  assert.equal(result.kind,'sold')
  assert.equal(s.sold,sold+1)
  const d=s.deals.at(-1)
  assert.equal(d.price,price)
  assert.equal(d.extra,gold?undefined:r.extra)
  assert.equal(d.bonus,offer.bonus)
  assert.equal(d.from,request.from||undefined)
  assert.equal(game.offer(id).wait,80)
  assert.equal(d.piece,s.pieces[sold])
  assert.equal(d.hero,request.hero)
  assert.equal(d.buyer,id)
  assert.equal(s.cash,cash+d.price+d.bonus+(d.extra||0))
  sales.push({...d,time})
  events()
  break
 }
}
for(let i=0;i<12;i++){
 assert.equal(game.contract.until,LAMPEDUSA+(i+1)*60)
 const id=game.contract.id
 deal(id)
 assert.equal(s.contracts,i+1)
 if(pass&&[1,5,9].includes(i))deal(game.contract.pass.id)
 log('Contratto',i+1,objects[id].label,'incasso cumulato',s.cash)
 if(!game.playing)break
 const last=sales.at(-1).buyer
 call('miky')
 visit(['b1','b2','b3'].includes(last)?'h13':'h12',30,true)
 waitUntil(LAMPEDUSA+(i+1)*60)
}
assert.equal(s.phase,'end')
assert.equal(s.contracts,12)
assert.equal(s.shelters.length,13)
assert.equal(refusals,Number(pass))
assert.equal(s.deals.length,s.sold)
assert.equal(new Set(s.deals.map(d=>d.piece)).size,s.sold)
assert.equal(s.cash,s.deals.reduce((sum,d)=>sum+d.price+d.bonus+(d.extra||0),0))
assert.equal(s.sold,pass?15:12)
assert.equal(game.stock,pass?0:3)
if(pass)assert.equal(s.time,sales.at(-1).time)
else if(!skip)assert.equal(s.time,END)
assert.equal(game.s,s)
assert.ok(Math.abs((frames+skipped)/hz-s.time)<1e-6)
assert.equal(frames,measured(ship)+measured(market))
assert.ok(Math.abs(skipped-ship.skipped-market.skipped)<1e-6)
assert.equal(gestures*18+wc,ship.action+market.action)
assert.equal(breaks.reduce((sum,b)=>sum+b.wait,0),ship.wait+market.wait)
if(skip){
 assert.equal(ship.wait,0)
 if(!pass)assert.equal(market.wait,0)
}else{
 assert.equal(skipped,0)
 if(!pass)assert.equal(frames,END*hz)
}
const stats=marketStats(game)
assert.equal(stats.streak,12)
assert.equal(stats.clients,6)
assert.equal(stats.referrals,pass?3:0)
assert.equal(sales.filter(d=>d.extra).length,pass?15:11)
if(!pass)assert.ok(stats.badges.every(b=>b.done))
assert.equal(game.score,s.cash+game.stock*30+s.pieces.length*20+s.arts.length*25+s.bonus)

const profile=mixed?'misto':'furtivo'
const panels={...activities,seals:seals.length,ladders,negotiations:sales.length+refusals}
const report={profile,skip,pass,hz,frames,skipped,clock:s.time,ship,market,gestures,wc,
 calls,doors,powers:powers.length,checkpoints,pieces,seals,steps:relay.length,jobs,stages,deliveries,panels,breaks,
 quests:game.quests.filter(q=>q.done).length,arts:s.arts.length,notes:s.notes.length,gear:s.gear,shelters:s.shelters.length,
 links:s.links,stories:storyTotal(s),contracts:s.contracts,sales,refusals,stock:game.stock,cash:s.cash,score:game.score,stats}
if(json)console.log(JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(3):v))
else{
 const duration=n=>{
  const hundredths=Math.round(n*100/hz)
  return clock(hundredths/100)+'.'+String(hundredths%100).padStart(2,'0')
 }
 console.log('\nPercorso',profile,'·',skip?'salti dal telefono':'senza salti','·',pass?'Passaparola':'tre pezzi conservati')
 for(const [name,m] of [['Nave',ship],['Piazza',market]]){
  console.log(name,duration(measured(m)),'· cammino',duration(m.walk),'· azioni',duration(m.action),
   '· attesa',duration(m.wait),'· saltati',duration(m.skipped),'· soccorsi',m.assists,'· allerta',m.peak.toFixed(2)+'%')
 }
 console.log('Tempo simulato',duration(frames),'·',frames,'fotogrammi a',hz,'Hz · orologio',duration(frames+skipped))
 console.log('Pezzi',pieces.length,'· sigilli',seals.length,'· tappe di storia',stages.length,'· rapide',deliveries.length,
  '· staffette',s.jobs,'· tappe',relay.length,'· obiettivi',report.quests)
 console.log('Contratti',s.contracts,'· Passaparola',stats.referrals,'· rifiuti',refusals,'· vendite',s.sold,
  '· extra',stats.extra,'G · incasso',s.cash,'G · rimasti',game.stock,'· punti',game.score)
}
