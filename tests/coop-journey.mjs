// Quattro client WS indipendenti contro il server HTTP locale e la build dist.
// Le sole scorciatoie di posizione sono qui nel processo di test. Non c'è una
// porta di controllo, né un comando di gioco capace di spostare i personaggi.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
import {WebSocket} from 'ws'
import {createGameServer} from '../server.js'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {makeTrial} from '../src/seals.js'
import {PROTOCOL,CODE_PATTERN,HEROES,applyInventory,readMotion} from '../src/packets.js'

function movesFor(id,seed){
 const trial=makeTrial(id,seed)
 if(trial.order)return trial.order
 if(trial.offsets){
  let angle=115
  return trial.offsets.map(delta=>{
   const press=angle
   angle=(angle+delta)%360
   return press
  })
 }
 return trial.path.slice(1,-1).flatMap(k=>{
  const {straight,angle}=trial.tiles[k], period=straight?180:360
  return Array((period-angle%period)%period/90).fill(k)
 })
}

export async function fourClients(run,origin=null){
 const server=origin?null:createGameServer({root:process.env.PITIO_TEST_DIST,password:''})
 const clients=[],errors=[]
 const sync={frames:0,skewMs:0,desync:0}
 let closing=false,changedAt=0,lastFrame='',room
 const now=()=>performance.now()
 const started=now()
 const report=(event,data={})=>console.log(JSON.stringify({event,seconds:+((now()-started)/1000).toFixed(2),...data}))
 const every=fn=>clients.every(fn)
 const leader=()=>clients.find(c=>c.id===clients[0].room.host)
 const expect=async(fn,label,timeout=5000,step=20)=>{
  const stop=now()+timeout
  while(true){
   if(errors.length)throw errors[0]
   if(fn())return
   if(now()>stop)throw new Error('Tempo scaduto • '+label+' • '+clients.map(c=>[c.hero,c.state?.mode,c.game.s.phase,c.game.s.time].join('/')).join(' '))
   await delay(step)
  }
 }

 // Confronta la simulazione comune solo quando è arrivato lo stesso fotogramma
 // per tutti. Le liste di pattuglie, il punto di vista e il seq sono personali.
 function compare(){
  if(clients.length!==4||now()-changedAt<350||closing)return
  if(!every(c=>c.connected&&!c.away&&c.state?.mode==='game'&&c.state.body))return
  const times=clients.map(c=>c.state.body.time)
  const skew=Math.max(...times)-Math.min(...times)
  sync.skewMs=Math.max(sync.skewMs,skew)
  const first=clients[0].state,key=first.epoch+'-'+times[0]
  if(skew||key===lastFrame||!every(c=>c.state.epoch===first.epoch))return
  lastFrame=key
  const common=c=>JSON.stringify([c.state.body.h,c.state.body.d,c.meta])
  const baseline=common(clients[0])
  if(!every(c=>common(c)===baseline)){
   sync.desync++
   throw new Error('Stato comune incoerente al fotogramma '+key)
  }
  sync.frames++
 }
 function metrics(){
  const round=(total,n)=>Math.round(total/Math.max(1,n))
  return {sync:{...sync},errors:errors.map(e=>e.message),clients:clients.map(c=>{
   const a=c.stats
   return {hero:c.hero,connections:a.connections,pings:a.pings,packets:a.packets,states:a.states,checkpoints:c.saves.size,
    rxBytes:a.rx,txBytes:a.tx,avgBytes:round(a.rx,a.packets),avgStateBytes:round(a.stateBytes,a.states),maxBytes:a.max}
  })}
 }
 function peer(index){
  const stats={connections:0,pings:0,packets:0,states:0,rx:0,tx:0,stateBytes:0,max:0}
  const c={index,stats,events:[],game:new Game(levels),saves:new Map(),seq:0}
  c.send=(t,data={})=>{
   if(t!=='move')changedAt=now()
   const wire=JSON.stringify({t,...data})
   assert.equal(c.ws.readyState,WebSocket.OPEN)
   stats.tx+=Buffer.byteLength(wire)
   c.ws.send(wire)
  }
  c.move=(x=0,z=0)=>c.send('move',{seq:++c.seq,x,z,sneak:false})
  c.has=(type,id)=>c.events.some(e=>e.type===type&&(id===undefined||e.id===id))
  c.connect=async (code,checkpoint)=>{
   const url=new URL('/coop',origin)
   url.protocol=url.protocol==='https:'?'wss:':'ws:'
   const socket=new WebSocket(url,{origin})
   c.ws=socket;c.connected=false;c.away=false;c.expectedClose=false;c.state=null
   const original=c.id
   socket.on('error',e=>errors.push(e))
   socket.on('close',status=>{
    if(!closing&&!c.expectedClose)errors.push(new Error('Chiusura imprevista '+status+' sul client '+index))
    c.connected=false
   })
   socket.on('ping',()=>stats.pings++)
   socket.on('message',bytes=>{
    try{
     stats.packets++;stats.rx+=bytes.length;stats.max=Math.max(stats.max,bytes.length)
     const msg=JSON.parse(bytes)
     if(msg.t==='error')throw new Error('WS '+msg.reason)
     if(msg.t==='joined'){
      assert(CODE_PATTERN.test(msg.code))
      if(original)assert.equal(msg.id,original)
      c.id=msg.id;c.code=msg.code;c.key=msg.key;c.connected=true
     }else if(msg.t==='room')c.room=msg
     else if(msg.t==='save'){
      assert.equal(typeof msg.record,'string')
      assert(msg.record.length>0&&msg.record.length<=23000,'Salvataggio fuori misura')
      c.saves.set(msg.at,msg)
     }
     else if(msg.t==='event'){
      c.events.push(msg.e)
      if(c.events.length>80)c.events.shift()
     }else if(msg.t==='state'){
      stats.states++;stats.stateBytes+=bytes.length
      if(msg.body&&c.state?.body&&msg.epoch===c.state.epoch)assert(msg.body.time>=c.state.body.time,'Orologio regredito')
      if(msg.data){c.meta=msg.data;applyInventory(c.game,msg.data)}
      if(msg.body){
       assert.equal(msg.body.h.length,4)
       readMotion(c.game,msg.body,msg.hero)
      }
      c.hero=msg.hero;c.state=msg
      compare()
     }
    }catch(error){errors.push(error)}
   })
   await once(socket,'open')
   stats.connections++
   if(code)c.send('join',{code,key:c.key,v:PROTOCOL})
   else c.send('create',{v:PROTOCOL,checkpoint})
   await expect(()=>c.connected&&c.state?.body&&c.room,'ingresso '+index)
   assert.equal(c.hero,HEROES[index])
  }
  return c
 }

 const mode=(name,timeout=12000)=>expect(()=>every(c=>c.state.mode===name),'modalità '+name,timeout,50)
 const at=(c,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(room.game.focus(c.hero),{x,z,level})
  changedAt=now()
 }
 const cabin=c=>{
  Object.assign(room.game.focus(c.hero),{x:c.index%2?1:-1,z:c.index<2?0:1.75,level:0})
  changedAt=now()
 }
 const team=async(check,label,timeout)=>expect(()=>every(c=>check(c.game,c)),label,timeout)
 async function start(){
  leader().send('start')
  await mode('intro')
  const initial=now()
  await mode('game',100000)
  assert(now()-initial>=59000,'Intro terminata troppo presto')
  await team(g=>g.s.phase==='ship','imbarco')
  report('imbarco')
 }
 async function reconnect(c,ms){
  const old=c.id
  c.expectedClose=true
  const close=once(c.ws,'close')
  c.ws.close(1000)
  await close
  await expect(()=>clients.filter(p=>p!==c).every(p=>p.room.peers.filter(x=>x.online).length===3),'disconnessione')
  await delay(ms)
  await c.connect(c.code)
  assert.equal(c.id,old)
  await expect(()=>every(p=>p.room.peers.every(x=>x.online)),'rientro')
  await team(g=>g.s.pieces.length===room.game.s.pieces.length,'inventario al rientro')
  report('rientro',{hero:c.hero,afterMs:ms})
 }
 async function vote(kind,reject=false){
  const [first,...rest]=clients
  first.send('propose',{kind})
  await expect(()=>every(c=>c.room.vote?.kind===kind),'proposta '+kind)
  const {id}=first.room.vote
  for(const [i,c] of rest.entries()){
   const last=i===rest.length-1
   c.send('vote',{id,yes:!reject||!last})
   if(!last)await expect(()=>every(p=>p.room.vote?.yes.includes(c.id)),'assenso '+i)
  }
  await expect(()=>every(c=>!c.room.vote),'esito voto '+kind)
 }
 async function pause(ms){
  await vote('pausa')
  await expect(()=>every(c=>c.room.paused),'pausa')
  const time=room.game.s.time
  await delay(ms)
  assert.equal(room.game.s.time,time)
  clients[2].send('resume')
  await expect(()=>every(c=>!c.room.paused),'ripresa')
  await team(g=>g.s.time>time,'orologio ripartito')
  report('pausa-ripresa',{ms})
 }
 async function travel(){
  const [a,b,c,d]=clients
  for(const [i,p] of clients.entries())p.move(i%2?-1:1,i<2?1:-1)
  await expect(()=>every(p=>p.state.seq>=1&&p.game.player.moving),'quattro joystick')
  for(const p of clients)p.move()
  await expect(()=>every(p=>p.state.seq>=2&&!p.game.player.moving),'arresto')
  for(const p of clients)cabin(p)
  at(a,'down');a.send('use',{id:'down'})
  at(c,'up');c.send('use',{id:'up'})
  await team(g=>g.s.heroes.map(h=>h.level).join()==='1,0,2,0','ponti indipendenti')
  at(a,'cab1');a.send('use',{id:'cab1'})
  at(c,'cab2');c.send('use',{id:'cab2'})
  await team(g=>g.s.heroes.every(h=>h.level===0),'ritorno in cabina')
  for(const p of clients)cabin(p)
  b.send('call',{id:d.hero})
  await expect(()=>[b,d].every(p=>p.events.some(e=>e.type==='ping'&&e.to===d.hero)),'richiesta a un umano')
  const {id}=d.events.find(e=>e.type==='ping'&&e.to===d.hero)
  d.send('respond',{id})
  await expect(()=>b.has('ack',id)&&d.has('ack',id),'conferma della chiamata')
  for(const p of [a,c])assert(!p.has('ping',id)&&!p.has('ack',id),'Richiesta privata su un altro telefono')
  // Riprendere i rispettivi ruoli consente di collaudare poi i poteri originali.
  for(let turn=0;turn<2;turn++){
   const from=b.hero,to=d.hero
   b.send('swap',{id:to})
   await expect(()=>every(p=>p.room.swap?.to===d.id),'richiesta di scambio')
   d.send('swapAnswer',{id:d.room.swap.id,yes:true})
   await expect(()=>b.hero===to&&d.hero===from&&every(p=>!p.room.swap),'scambio di ruolo')
  }
 }
 async function gear(c,id){
  at(c,id);c.send('use',{id})
  await team(g=>g.s.gear.includes(id),'attrezzo '+id)
  cabin(c)
 }
 async function collect(c,id,{race=false,invalid=false}={}){
  const item=objects[id]
  at(c,id)
  if(item.hero){
   assert.equal(c.hero,item.hero)
   if(!c.game.player.fx){
    c.send('power')
    await expect(()=>c.game.player.fx>0,'potere '+c.hero)
   }
  }
  if(item.dark&&!c.game.s.light){
   c.send('light')
   await expect(()=>c.game.s.light,'luce')
  }
  const rival=race?clients.find(p=>p!==c):null
  if(rival)at(rival,id)
  for(const p of clients)p.events.length=0
  c.send('use',{id})
  rival?.send('use',{id})
  if(/^p(?:[4-9]|1[0-2])$/.test(id)){
   await expect(()=>c.has('seal',id),'sigillo '+id)
   assert(every(p=>p===c||!p.has('seal',id)))
   const {seed}=c.events.find(e=>e.type==='seal'&&e.id===id)
   if(invalid){
    c.send('solve',{id,attempt:0,moves:[]})
    await expect(()=>c.events.some(e=>e.text?.includes('non valido')),'rifiuto sigillo')
    assert(every(p=>!p.game.s.pieces.includes(id)))
   }
   const attempt=invalid?1:0
   c.send('solve',{id,attempt,moves:movesFor(id,seed+attempt)})
   if(item.need==='scala')await expect(()=>c.has('climb',id),'animazione scala')
  }
  await team((g,p)=>g.s.pieces.includes(id)&&p.has('piece',id),'raccolta '+id,10000)
  const owner=clients[0].game.s.foundBy[id]
  assert(!race?owner===c.hero:[c.hero,rival.hero].includes(owner))
  for(const p of clients){
   assert.equal(p.game.s.foundBy[id],owner)
   assert.equal(p.game.s.pieces.filter(k=>k===id).length,1)
   assert.equal(p.events.filter(e=>e.type==='piece'&&e.id===id).length,1)
  }
  cabin(c)
  if(rival)cabin(rival)
  report('raccolta',{id,owner,count:c.game.s.pieces.length})
 }
 async function checkpoint(name){
  await mode(name)
  const t=name==='Linosa'?LINOSA:LAMPEDUSA
  // Il salvataggio è preciso. Quando si arriva senza voto, Game.tick applica
  // anche il resto dello stesso passo (al massimo 250 ms) all'orologio live.
  await team(g=>g.save?.time===t&&g.s.time>=t&&g.s.time<=t+.25,'salvataggio '+name)
  await expect(()=>every(c=>c.saves.get(t)?.total===c.game.stock),'ricevute '+name)
  assert.equal(new Set(clients.map(c=>c.saves.get(t).record)).size,1)
  const start=now()
  await mode('game',16000)
  assert(now()-start>=5400,'Scalo '+name+' troppo breve')
  report('checkpoint',{name,count:clients[0].game.stock})
 }
 async function trade(index,race=false){
  const c=clients[index],other=race?clients[(index+1)%4]:null
  const {id,bonus}=c.game.contract
  const {s}=c.game,old=s.cash,sold=s.sold
  for(const p of [c,other].filter(Boolean)){
   if(p.game.s.hidden){
    p.send('use',{id:'h12'})
    await expect(()=>!p.game.s.hidden,'uscita dal riparo')
   }
   at(p,id);p.events.length=0;p.send('use',{id})
   await expect(()=>p.has('buyer',id),'apertura cliente '+id)
  }
  let o=c.game.offer(id)
  if(race){
   c.send('trade',{price:o.max,quote:o.quote})
   await team(g=>g.offer(id).round===1,'controfferta condivisa')
   o=c.game.offer(id)
   assert(o.counter>0)
  }
  c.send('trade',{price:o.floor,quote:o.quote})
  other?.send('trade',{price:o.floor,quote:o.quote})
  await team(g=>g.s.sold===sold+1&&g.s.order.done,'vendita '+id)
  await delay(110)
  for(const p of clients){
   const state=p.game.s
   assert.equal(state.sold,sold+1)
   assert.equal(state.cash,old+o.floor+bonus)
   assert.equal(state.deals.length,state.sold)
   assert.equal(new Set(state.deals.map(d=>d.piece)).size,state.sold)
  }
  report('vendita',{id,round:o.slot+1,stock:c.game.stock,cash:s.cash})
 }
 async function hide(c){
  if(c.game.s.hidden)return
  at(c,'h12');c.send('use',{id:'h12'})
  await expect(()=>c.game.s.hidden,'riparo in piazza')
 }
 async function toLobby(){
  leader().send('retry')
  await mode('lobby')
  await delay(350)
  await team(g=>!g.stock&&!g.s.cash&&!g.save,'nuova partita')
  assert.equal(server.hub.rooms.size,1)
  assert(every(c=>c.connected))
 }

 try{
  if(server){
   server.listen(0,'127.0.0.1')
   await once(server,'listening')
   origin='http://127.0.0.1:'+server.address().port
  }
  const response=await fetch(origin+'/')
  assert(response.ok)
  const asset=(await response.text()).match(/index-[\w-]+\.js/)?.[0]
  assert(asset,'Build dist incompleta')
  for(let i=0;i<4;i++){
   const c=peer(i)
   clients.push(c)
   await c.connect(clients[0].code)
  }
  await expect(()=>every(c=>c.room.peers.length===4),'sala a quattro')
  if(server){room=server.hub.rooms.get(clients[0].code);assert(room)}
  report('sala',{asset,protocol:PROTOCOL})
  const tools={clients,leader,report,metrics,expect,every,team,mode,start,vote,checkpoint}
  if(server)Object.assign(tools,{room,at,cabin,travel,reconnect,pause,gear,collect,trade,hide,toLobby})
  const receipts=await run(tools)
  closing=true
  const close=clients.map(c=>once(c.ws,'close'))
  for(const c of clients)c.send('leave')
  for(const [status] of await Promise.all(close))assert.equal(status,1000)
  if(server)await expect(()=>server.hub.rooms.size===0,'rimozione sala')
  assert.deepEqual(errors,[])
  assert(sync.frames>0)
  report('chiusa',metrics())
  // Partendo da una ricevuta ottenuta durante il viaggio ricrea una
  // stanza diversa, con due telefoni nuovi e due aiutanti automatici.
  // Nessun codice di stanza, firma o biglietto viene scritto su disco.
  if(receipts instanceof Map)for(const [at,{record,total}] of receipts){
   const pair=[peer(0),peer(1)]
   const [owner,guest]=pair
   try{
    await owner.connect(null,record)
    await guest.connect(owner.code)
    await expect(()=>pair.every(p=>p.room.peers.length===2),'nuova sala da checkpoint')
    assert(pair.every(p=>p.game.stock===total&&p.game.s.time===at))
    owner.send('start')
    const port=at===LINOSA?'Linosa':'Lampedusa'
    await expect(()=>pair.every(p=>p.state.mode===port),'ripresa a '+port)
    await expect(()=>pair.every(p=>p.state.mode==='game'),'sbarco da '+port,13000)
    for(const p of pair){
     assert.equal(p.game.s.phase,at===LINOSA?'ship':'market')
     assert.equal(p.game.stock,total)
     assert.equal(p.saves.get(at)?.total,total)
     assert.equal(p.game.s.sold,0)
    }
    assert.deepEqual(owner.game.s.foundBy,guest.game.s.foundBy)
    const bye=pair.map(p=>once(p.ws,'close'))
    for(const p of pair)p.send('leave')
    for(const [status] of await Promise.all(bye))assert.equal(status,1000)
    assert.deepEqual(errors,[])
    report('ripresa',{port,total,players:2})
   }finally{
    for(const p of pair)p.ws?.terminate()
   }
  }
  if(server)await expect(()=>server.hub.rooms.size===0,'rimozione sale riprese')
 }catch(error){
  report('errore',{reason:error.message,...metrics()})
  throw error
 }finally{
  closing=true
  for(const c of clients)c.ws?.terminate()
  if(server){server.hub.stop();await new Promise(resolve=>server.close(resolve))}
 }
}

async function shortJourney(t){
 const {clients,room,expect,every,team}=t
 const [a,b,c,d]=clients
 await t.start()
 await t.travel()
 await t.pause(300)
 await t.reconnect(d,180)
 await t.collect(a,'p1',{race:true})
 await t.gear(a,'chiave')
 await t.gear(b,'scala')
 await t.gear(c,'badge')
 await t.collect(c,'p2')
 await t.collect(d,'p3')
 await t.collect(b,'p4',{invalid:true})
 await t.collect(a,'p5')
 await t.collect(c,'p6')
 await t.collect(b,'p7')
 await t.collect(d,'p8')
 await t.vote('linosa',true)
 assert(every(p=>p.game.s.time<LINOSA))
 await t.vote('linosa')
 await t.checkpoint('Linosa')

 // Una pattuglia è a pochi passi da Kate. Si lascia al tick ordinario il fermo.
 async function arrest(){
  const g=room.game,guard=g.s.enemies.find(e=>e.kind==='carabiniere'&&e.level===0)
  Object.assign(g.focus(d.hero),{x:16,z:-3.7,level:0})
  g.s.grace=0
  Object.assign(guard,{x:16,z:-4,yaw:0,scan:0,alert:96,pause:4,aid:0,pursuit:d.hero})
  await team(g=>g.s.heroes[3].held>0,'fermo')
 }
 await arrest()
 d.send('ping',{kind:'here'})
 await expect(()=>every(p=>p.events.some(e=>e.kind==='rescue')),'segnale di soccorso')
 Object.assign(room.game.focus(a.hero),{x:16,z:-3.1,level:0})
 a.send('rescue',{id:d.hero})
 await team((g,p)=>!g.s.heroes[3].held&&p.has('rescue'),'soccorso')
 assert(d.game.s.grace>0,'La tregua deve essere visibile sul telefono del personaggio liberato')
 t.cabin(a);t.cabin(d)
 await t.collect(c,'p12')
 await arrest()
 room.game.focus(d.hero).held=.2
 await team(g=>g.s.phase==='caught','Petrusa')
 b.send('retry')
 await delay(150)
 assert(every(p=>p.game.s.phase==='caught'))
 t.leader().send('retry')
 await team(g=>g.s.phase==='ship'&&g.stock===8&&!g.s.pieces.includes('p12')&&g.s.time>=LINOSA,'ripresa da Linosa')
 await t.collect(c,'p9')
 await t.collect(d,'p10')
 await t.collect(a,'p11')
 await t.collect(c,'p12')
 await t.collect(b,'p13')
 await t.collect(c,'p14')
 await t.collect(b,'p15')
 await t.vote('lampedusa')
 await t.checkpoint('Lampedusa')
 await t.trade(0,true)
 await t.vote('fine')
 await team(g=>g.s.phase==='end'&&g.stock===14,'conteggio finale')
 assert.equal(new Set(clients.map(p=>p.game.score)).size,1)
 // L'età totale della stanza non deve far scadere la lobby appena riaperta.
 room.clock=Math.max(room.clock,1801)
 await t.toLobby()
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await fourClients(shortJourney)
