// node tests/itinerario.mjs oppure DETTAGLIO=1 node tests/itinerario.mjs
// GESTO_MS=1000 per lasciare un secondo di reazione a ogni comando.
// Una sola partita in locale. Non si caricano fixture, non si scrivono
// coordinate o inventario e non si saltano secondi fra una ronda e l'altra.
import {reachDistance} from '../src/interaction.js'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA,END} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {makeTrial,validMoves,turn} from '../src/seals.js'
import {marketStats} from '../src/market.js'

const game=new Game(levels),s=game.s
const fps=30,detail=process.env.DETTAGLIO==='1'
const dwell=Math.round(Number(process.env.GESTO_MS||400)*fps/1000)
assert.ok(Number.isInteger(dwell)&&dwell>0)
const seals=[],jobs=[],steps=[],sales=[],checkpoints=[],picks=[]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clock=t=>[Math.floor((t+.001)/60),Math.floor(t+.001)%60].map(n=>String(n).padStart(2,'0')).join(':')
const log=(...a)=>console.log(clock(s.time),...a)
const trace=(...a)=>{if(detail)log(...a)}
let frames=0,peak=0,calls=0,doors=0,walking=0,waiting=0,objective=''
function context(){
 const p=game.player
 const threats=s.enemies.filter(e=>e.level===p.level&&e.alert>0)
  .map(e=>e.kind+' '+Math.round(e.alert)+'% a '+dist(e,p).toFixed(1)+' m')
 return [clock(s.time),s.phase,objective,p.id,levels[p.level].name,p.x.toFixed(2),p.z.toFixed(2),
  game.near()?.id||'-','CD '+p.cd.toFixed(1),'attivo '+p.fx.toFixed(1),...threats].join(' · ')
}

function frame(input){
 if(!game.playing)assert.fail(context())
 const prev=s.time,before=s.jobStep,jobsBefore=s.jobs,points=s.bonus
 const {level,x,z}=game.player
 if(input)assert.ok(Math.hypot(input.x||0,input.z||0)<=1+1e-8)
 game.tick(1/fps,input)
 frames++
 if(input?.x||input?.z)walking++
 assert.ok(s.time>prev&&s.time-prev<=1/fps+1e-7)
 if(level===game.player.level)assert.ok(Math.hypot(x-game.player.x,z-game.player.z)<=3.72/fps+1e-7)
 else assert.equal(s.time,LAMPEDUSA)
 peak=Math.max(peak,s.heat)
 if(s.phase==='caught'||s.phase==='lost')assert.fail(context())
 if(s.jobStep>before){
  const {hero,target,mode}=game.assignments[s.turn].steps[before]
  assert.equal(s.active,hero)
  assert.equal(game.player.level,target.level)
  assert.ok(reachDistance(game.player,target)<=1.95)
  assert.ok(dist(game.player,target)<=1.95+Math.SQRT2*.005,'oltre il raggio al centimetro')
  assert.ok(mode==='power'?game.player.fx>0:mode==='sneak'?input.sneak:s[mode])
  steps.push({turn:s.turn+1,hero,mode,target:target.label,time:s.time})
  trace('Tappa',steps.length,hero,mode,target.label)
 }
 if(s.jobs>jobsBefore){
  assert.equal(s.jobs,s.turn+1)
  assert.equal(s.bonus-points,25)
  const remaining=Math.min((s.turn+1)*240,LAMPEDUSA)-s.time
  jobs.push({title:game.job.title,time:s.time,remaining})
  log('Staffetta',s.jobs,game.job.title,'· margine',clock(remaining))
 }
 for(const event of game.events.splice(0)){
  if(event.type==='piece'){
   picks.push(event.id)
   trace('Pezzo',event.id,event.hero,event.automatic?'compagno':'')
  }
  if(event.type==='checkpoint'){
   checkpoints.push(s.time)
   log(event.text,s.jobs+' staffette',s.pieces.length+' pezzi')
  }
 }
}
function pause(input){
 for(let i=0;i<dwell;i++)frame(input)
}
function until(t){
 assert.ok(s.hidden||game.player.level===0&&Math.hypot(game.player.x,game.player.z)<=4,context())
 assert.ok(s.time<=t,context()+' scadenza '+clock(t))
 while(s.time<t-1e-7){frame();waiting++}
}
function call(hero){
 if(hero===s.active)return
 game.call(hero)
 assert.equal(s.active,hero)
 calls++
 pause()
 trace('Chiamata',context())
}
function power(){
 assert.ok(!s.hidden&&!game.player.cd,context())
 game.power()
 assert.ok(game.player.fx>0)
 trace('Potere',context())
}
function light(on){
 if(s.light!==on)game.toggleLight()
 assert.equal(s.light,on)
}
function walk(id,range=0){
 const target=objects[id]
 while(game.player.level!==target.level){
  visit(game.player.level===2?'cab2':game.player.level===1?'cab1':target.level===2?'up':'down')
 }
 objective=id
 const p=game.player,nav=game.nav[p.level],start=s.time
 if(s.hidden)game.interact()
 for(;;){
  if(s.time-start>62)assert.fail('Percorso bloccato · '+context())
  const d=dist(p,target)
  const taken=s.pieces.includes(id)||s.gear.includes(id)
  if(taken?d<1.6&&nav.clear(p,target):game.near()?.id===id)break
  if(!p.cd&&(range&&d<range||s.heat>45&&p.id!=='giuseppe'))power()
  // I punti di passaggio della nave forniscono la direzione del joystick.
  // La simulazione gestisce il movimento. Si cambia ponte solo ai varchi.
  const goal=nav.clear(p,target,.29)?target:nav.path(p,target).find(q=>nav.clear(p,q,.29))
  assert.ok(goal,context())
  const length=Math.max(dist(p,goal),3.72/fps)
  frame({x:(goal.x-p.x)/length,z:(goal.z-p.z)/length})
 }
 pause()
 trace('Arrivo',context())
}

// In singolo, come in main.js, il tempo del gioco resta fermo nei pannelli
// dei sigilli e durante la salita sulla scala. Si controlla la sequenza di
// mosse sul protocollo comune del gioco prima di interagire col pacco.
function solve(id){
 const seed=frames,t=makeTrial(id,seed)
 const moves=[]
 if(t.kind===0)moves.push(...t.order)
 else if(t.kind===1){
  let angle=115
  for(const delta of t.offsets){moves.push(angle);angle=turn(angle+delta)}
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
 const action=game.interaction()
 if(action.kind==='seal')solve(id)
 if(item.type==='piece')assert.ok(['take','seal'].includes(action.kind),context())
 game.interact()
 if(item.type==='piece')assert.ok(s.pieces.includes(id),context())
 if(item.type==='gear')assert.ok(s.gear.includes(id),context())
 if(item.type==='portal'){doors++;assert.equal(game.player.level,item.to)}
 if(item.type==='hide')assert.ok(s.hidden)
 if(item.dark)light(false)
 pause()
}
function visit(id,range){
 walk(id,range)
 take(id)
}
function task(id,range){
 const {turn:shift,jobStep}=s
 const {hero,target,mode}=game.assignments[shift].steps[jobStep]
 assert.equal(objects[id].label,target.label)
 call(hero)
 walk(id,range)
 if(mode==='power'&&!game.player.fx)power()
 if(mode==='light')light(true)
 if(mode==='radar'&&!s.radar)game.toggleRadar()
 pause({sneak:mode==='sneak'})
 assert.equal(s.jobStep,jobStep+1,context())
 if(mode==='light')light(false)
 take(id)
}

const plans=[
 ()=>{
  visit('hub');visit('a1');visit('n1');task('n2')
  call('miky');visit('chiave',11);visit('n4');visit('p2');visit('h2')
  until(60)
  // Miky apre la strada al salottino e Giuseppe si avvicina al pacco.
  visit('hub');walk('p1',10);task('p1',10)
  call('kate');visit('a2',14);visit('n3');visit('h3')
  until(140)
  visit('hub',47);call('miky');visit('h4',41)
 },
 ()=>{
  task('p4',12);task('p3',32);visit('h3')
  until(330)
  visit('h2',76)
 },
 ()=>{
  task('p2');visit('badge');visit('h5')
  until(Math.max(540,s.time+game.player.cd+.25))
  walk('p5',13);task('p5');visit('a3');visit('h7')
  until(620)
  call('kate');visit('cab1',45);visit('h8')
 },
 ()=>{
  task('n5');visit('n6');visit('scala');task('p6',15);visit('p7');visit('h6')
  until(815)
  visit('cab1',45);visit('n8');visit('a4');visit('h9')
 },
 ()=>{
  task('n7');task('p9',14);visit('h10')
  until(1050)
  visit('h9',58)
 },
 ()=>{
  // Aspetta il giro della telecamera del faro dietro le scialuppe.
  task('p8',12);visit('h11');until(1217);task('p10',10);visit('h11')
  until(1270)
  call('kate');visit('cab2',46);visit('hub')
 },
 ()=>{
  // Miky tiene occupata la security. Kate può così conservare l'esca per
  // il cane verso poppa. Barbara raggiunge il quadro con la torcia.
  task('a1')
  call('miky');visit('h5',15)
  call('kate');walk('a3',18);task('a3');visit('h7')
  until(1530)
  call('kate');visit('cab1',45);visit('h8')
 },
 ()=>{
  task('n6')
  walk('p3',24);task('p3',10)
  call('kate');visit('h3')
  until(1770)
  walk('n1',45);task('n1');visit('hub')
 },
 ()=>{
  task('n8');task('p14',12)
  call('kate');walk('p11',24);task('p11',10)
  call('kate');visit('h3')
  until(2040)
  visit('hub',47);visit('h5')
 },
 ()=>{
  call('kate');walk('p13',32);task('p13')
  // All'uscita dalla cella la ronda segue la luce di Giuseppe.
  call('miky');power();walk('p5');task('p5',12)
  visit('cab1');task('p4',11);visit('h4')
  until(2260)
  visit('hub')
 },
 ()=>{
  task('p8',12);task('p9',13);visit('hub')
  until(2470)
  call('kate');walk('p11',24);task('p11',10)
  call('kate');visit('h3')
  until(2550)
  visit('h1',47);visit('hub')
 },
 ()=>{
  task('p15',14);visit('h10')
  call('miky');visit('cab2',38)
  task('p12');task('hub')
 }
]
assert.equal(s.time,0)
assert.equal(game.save,null)
assert.equal(s.enemies.length,levels.flatMap(level=>level.patrols).length)
assert.equal(s.pieces.length,0)
assert.ok(game.quests.every(q=>q.count===0))
assert.ok(s.heroes.every(h=>!h.fx&&!h.cd))
for(const [i,plan] of plans.entries()){
 assert.equal(s.turn,i)
 plan()
 assert.equal(s.jobs,i+1)
 assert.ok(game.job.done)
 trace('Fine turno',s.turn+1,'pezzi',s.pieces.length,'massima allerta',Math.round(peak))
 until(Math.min(LAMPEDUSA,(i+1)*240))
 if(s.time<LAMPEDUSA&&s.turn===i)frame()
}
assert.deepEqual(checkpoints,[LINOSA,LAMPEDUSA])
assert.equal(s.phase,'market')
assert.equal(s.jobs,12)
assert.equal(steps.length,29)
assert.equal(jobs.length,s.jobs)
assert.equal(s.pieces.length,15)
assert.equal(game.linosa.pieces.length,10)
assert.deepEqual(new Set(seals),new Set(Array.from({length:9},(_,i)=>'p'+(4+i))))
assert.ok(game.quests.every(q=>q.done))
assert.equal(s.notes.length,8)
assert.equal(s.arts.length,4)
assert.equal(s.shelters.length,11)
call('miky')
for(let i=0;i<12;i++){
 const id=game.contract.id
 visit(id,36)
 for(let rounds=0;;rounds++){
  const offer=game.offer(id)
  assert.ok(rounds<=offer.rounds)
  // Finché è prevista una controfferta chiedi il limite visibile su fum.io.
  // All'ultima mossa usa la stima dell'Ulefone guadagnata con i tre attrezzi.
  const fraction={stretto:1/4,medio:1/2,ampio:2/3}[offer.margin]
  const price=offer.round<offer.rounds?offer.max:offer.floor+Math.floor(fraction*(offer.max-offer.floor))
  const reply=game.trade(price,offer.quote)
  if(reply.kind==='counter')continue
  assert.equal(reply.kind,'sold')
  break
 }
 assert.equal(s.contracts,i+1)
 sales.push(s.time)
 trace('Contratto',i+1,objects[id].label,'incasso cumulato',s.cash)
 visit(['b1','b2','b3'].includes(id)?'h13':'h12')
 until(LAMPEDUSA+(i+1)*60)
}
assert.equal(s.phase,'end')
assert.equal(s.time,END)
assert.equal(game.stock,3)
assert.equal(s.contracts,12)
assert.equal(s.shelters.length,13)
assert.equal(marketStats(game).badges.filter(b=>b.done).length,4)
assert.equal(game.s,s)
assert.equal(frames,END*fps)
assert.ok(peak>0&&peak<100)
log('Fine partita',JSON.stringify({frames,movement:clock(walking/fps),waiting:clock(waiting/fps),
 calls,doors,peak:+peak.toFixed(2),picks,seals,steps:steps.length,
 jobs:jobs.length,margin:clock(Math.min(...jobs.map(j=>j.remaining))),links:s.links,contracts:sales.length,
 quests:game.quests.filter(q=>q.done).length,arts:s.arts.length,notes:s.notes.length,shelters:s.shelters.length,
 stock:game.stock,cash:s.cash,score:game.score,market:marketStats(game)}))
