// node --test tests/pausa-rapida.mjs
// Due formati touch, build locale usa e getta, WebSocket su porta effimera.
// L'osservatore legge i dati del motore solo nella copia prodotta dal test.
import assert from 'node:assert/strict'
import {before,after,test} from 'node:test'
import {once} from 'node:events'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright-core'
import {createGameServer} from '../server.js'
import {Game,LINOSA,LAMPEDUSA,END} from '../src/game.js'
import {levels,objects} from '../src/world.js'

const out='output/playwright/ritmo'
const forward='[data-do^="waitUntil:"]',confirm='[data-do^="advance:"]'
const sizes=[[390,844],[844,390],[320,568],[568,320]]
let bundle,browser,server,origin
before(async()=>{
 await mkdir(out,{recursive:true})
 bundle=await mkdtemp(join(tmpdir(),'pitio-ritmo-'))
 await build({
  root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,logLevel:'error',
  build:{outDir:bundle},plugins:[{
   name:'lettura-ritmo',enforce:'pre',transform(src,id){
    if(!id.endsWith('/src/main.js'))return
    return src+`
     globalThis.ritmo=()=>{
      const {game:g,panel}=state,s=g.s
      return {panel,time:s.time,phase:s.phase,turn:s.turn,step:s.jobStep,order:s.order,
       hidden:s.hidden,job:g.job,stock:g.stock,score:g.score,vote:state.net?.vote?.kind||null,
       items:{pieces:s.pieces,gear:s.gear,cash:s.cash,sold:s.sold,jobs:s.jobs,contracts:s.contracts,bonus:s.bonus}}
     }
    `
   }
  }]
 })
 server=createGameServer({root:bundle,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 origin='http://127.0.0.1:'+server.address().port
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
})
after(async()=>{
 await browser?.close()
 server?.hub.stop()
 server?.close()
 if(bundle)await rm(bundle,{recursive:true,force:true})
})

async function phone(t,[width,height],checkpoint){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
 const errors=[]
 t.after(async()=>{await p.close();assert.deepEqual(errors,[])})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.setDefaultTimeout(7500)
 await p.route('**/*',r=>{
  if(new URL(r.request().url()).origin===origin)return r.continue()
  errors.push('Risorsa esterna')
  return r.abort()
 })
 await p.routeWebSocket(u=>u.host!==new URL(origin).host,ws=>{
  errors.push('Socket esterno')
  return ws.close()
 })
 await p.addInitScript(saved=>{
  localStorage.setItem('pitio.mute','true')
  if(saved)localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
 },checkpoint)
 await p.goto(origin)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 if(checkpoint){
  assert.equal(await p.locator('#startLabel').textContent(),'Continua')
  await tap(p,'start')
  await visible(p,'#hud')
 }
 return p
}
const visible=(p,sel)=>p.locator(sel+':visible').first().waitFor()
const read=p=>p.evaluate(()=>ritmo())
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const shot=(p,name)=>p.screenshot({path:join(out,name+'-'+p.viewportSize().width+'.png')})
async function show(p,app){
 await visible(p,'#hud')
 await tap(p,'phone')
 await tap(p,app)
 await p.waitForFunction(a=>ritmo().panel===a,app)
}
async function close(p){
 for(let i=0;i<3&&await p.locator('#overlay').isVisible();i++)await p.locator('.panel .x:visible').first().tap()
 await visible(p,'#hud')
}

// Un tap di Playwright può scorrere anche un contenitore bloccato via CSS.
// Invece qui si porta il pulsante in vista con veri trascinamenti touch.
async function press(p,selector,photo){
 const button=p.locator('#overlay '+selector+':visible').first()
 await button.waitFor()
 assert.ok(await button.isEnabled(),selector+' disabilitato')
 for(let i=0;i<8;i++){
  const box=await button.evaluate(el=>{
   const b=el.getBoundingClientRect(),panel=el.closest('.panel'),rect=panel.getBoundingClientRect()
   const x=b.left+b.width/2,y=b.top+b.height/2
   return {x,y,h:b.height,left:b.left,right:b.right,width:innerWidth,top:rect.top,bottom:rect.bottom,
    available:b.top>=rect.top-1&&b.bottom<=rect.bottom+1&&el.contains(document.elementFromPoint(x,y))}
  })
  assert.ok(box.left>=-1&&box.right<=box.width+1&&box.h>=30,'Dimensioni '+selector+' '+JSON.stringify(box))
  if(box.available){
   if(photo)await shot(p,photo)
   await p.touchscreen.tap(box.x,box.y)
   return
  }
  const span=box.bottom-box.top,up=box.y>(box.top+box.bottom)/2
  const y=box.top+span*(up?.83:.17),dy=span*(up?-.6:.6)
  const cdp=await p.context().newCDPSession(p)
  try{
   for(let j=0;j<=9;j++){
    const touchPoints=[{x:box.x,y:y+dy*j/9,id:1}]
    await cdp.send('Input.dispatchTouchEvent',{type:j?'touchMove':'touchStart',touchPoints})
   }
   await p.waitForTimeout(105)
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }finally{await cdp.detach()}
  await p.waitForTimeout(125)
 }
 assert.fail('Tocco irraggiungibile '+selector)
}
function fixture(ship,shelter){
 const g=new Game(levels),s=g.s
 s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1))
 s.foundBy=Object.fromEntries(s.pieces.map(id=>[id,'giuseppe']))
 s.gear=['chiave','scala','badge']
 s.time=ship?LINOSA:LAMPEDUSA
 g.arrive()
 if(ship){
  s.jobStep=g.assignments[s.turn].steps.length
  s.jobs=s.turn+1;s.bonus=25*s.jobs
  if(shelter)g.regroup(0,objects.h2.x,objects.h2.z)
 }else{
  const c=objects[g.contract.id]
  g.regroup(3,c.x,c.z)
 }
 return s
}
async function sale(p){
 const before=await read(p)
 await tap(p,'interact')
 await visible(p,'#price')
 await tap(p,'trade')
 await p.waitForFunction(()=>ritmo().order.done)
 const after=await read(p)
 assert.equal(after.items.cash,before.items.cash+before.order.min+before.order.bonus)
 assert.equal(after.stock,before.stock-1)
 assert.equal(after.items.contracts,before.items.contracts+1)
}
async function unchanged(p,before){
 const now=await read(p)
 assert.deepEqual(now.items,before.items)
 assert.equal(now.score,before.score)
 assert.equal(now.stock,before.stock)
 return now
}
async function next(p,app,before,at,exact=false){
 await p.waitForFunction(target=>ritmo().time>=target,at)
 const now=await unchanged(p,before)
 assert.ok(now.time<=at+(exact?0:3),'Avanzamento inatteso a '+now.time)
 assert.equal(now.phase,before.phase)
 if(app==='quests'){
  assert.equal(now.turn,before.turn+1)
  assert.equal(now.step,0)
  assert.notEqual(now.job.title,before.job.title)
 }else{
  assert.equal(now.order.until,at+60)
  assert.equal(now.order.done,false)
  assert.notEqual(now.order.id,before.order.id)
 }
 await visible(p,'#hud')
 assert.equal(await p.locator('#overlay').isVisible(),false)
 await show(p,app)
 assert.equal(await p.locator(forward).count(),0)
 const title=app==='quests'?now.job.title:now.order.label
 await p.locator(app==='quests'?'#overlay h3':'.fumDeal').filter({hasText:title}).first().waitFor()
 await shot(p,app+'-nuovo')
 await close(p)
}

for(const [i,size] of sizes.entries())for(const app of ['quests','market']){
 test('Singolo · '+app+' · '+size.join('×'),async t=>{
  const ship=app==='quests',shelter=ship&&i%2===1
  const p=await phone(t,size,fixture(ship,shelter))
  try{
   if(ship)await p.waitForFunction(t=>ritmo().time>=t,LINOSA+6)
   if(shelter||!ship){
    await show(p,app)
    assert.equal(await p.locator(forward+':enabled').count(),0)
    await close(p)
    if(shelter){
     await tap(p,'interact')
     await p.waitForFunction(()=>ritmo().hidden)
    }else await sale(p)
   }
   const before=await read(p)
   const at=ship?(before.turn+1)*240:before.order.until
   await show(p,app)
   await press(p,forward,app+'-opzione')
   await visible(p,confirm)
   await press(p,'[data-do="close"]:not(.x)')
   await visible(p,'#hud')
   assert.ok((await unchanged(p,before)).time<at)
   await show(p,app)
   await press(p,forward)
   await press(p,confirm,app+'-conferma')
   await next(p,app,before,at)
  }catch(e){await shot(p,app+'-errore');throw e}
 })
}

async function board(players){
 const [a,b]=players
 await tap(a,'online');await tap(a,'host')
 await visible(a,'.seat.me')
 const room=server.hub.rooms.get(await a.locator('.ticketCode b').innerText())
 await tap(b,'online')
 await b.fill('#invite',room.code)
 await b.tap('#joinForm button')
 await visible(b,'.seat.me')
 // Da qui l'orologio di questa sola stanza avanza tramite Room.update.
 server.hub.rooms.delete(room.code)
 await tap(a,'departGroup')
 await Promise.all(players.map(p=>visible(p,'#film')))
 room.update(60)
 await Promise.all(players.map(p=>visible(p,'#hud')))
 return room
}
async function vote(players,room,app,accept,opened=false){
 const [a,b]=players,before=await read(a)
 const at=app==='quests'?(before.turn+1)*240:before.order.until
 if(!opened){
  await show(a,app)
  await press(a,forward)
 }
 await press(a,confirm)
 await Promise.all(players.map(p=>visible(p,'#teamVote')))
 assert.equal(room.vote.until,at)
 assert.equal(room.vote.yes.size,1)
 assert.equal(room.game.s.time,before.time)
 await shot(b,app+(accept?'-voto':'-rifiuto'))
 await tap(b,accept?'voteYes':'voteNo')
 await Promise.all(players.map(p=>p.locator('#teamVote').waitFor({state:'hidden'})))
 assert.equal(room.vote,null)
 if(accept){
  assert.equal(room.game.s.time,at)
  await Promise.all(players.map(p=>next(p,app,before,at,true)))
 }else{
  for(const p of players)assert.equal((await unchanged(p,before)).time,before.time)
 }
}

async function shelter([a,b],room){
 const member=room.members.find(m=>m!==room.owner)
 const {x,z}=objects.h2
 Object.assign(room.game.focus(member.hero),{level:0,x,z})
 room.refresh(true)
 await b.locator('#prompt:visible').filter({hasText:/nasconditi/i}).waitFor()
 await show(a,'quests')
 await visible(a,forward+':disabled')
 await shot(a,'squadra-incompleta')
 await tap(b,'interact')
 await b.waitForFunction(()=>ritmo().hidden)
 await visible(a,forward+':enabled')
 await press(a,forward)
 await visible(a,confirm+':enabled')
 // Anche con la conferma aperta, l'uscita dal riparo dell'altro telefono
 // deve disattivare il pulsante. Poi si può ricomporre la squadra.
 await tap(b,'interact')
 await b.waitForFunction(()=>!ritmo().hidden)
 await visible(a,confirm+':disabled')
 await tap(b,'interact')
 await b.waitForFunction(()=>ritmo().hidden)
 await visible(a,confirm+':enabled')
 await shot(a,'squadra-pronta')
}

// Il turno può scadere prima che il secondo partecipante tocchi Sì.
// In quel caso non deve rimanere una proposta valida per il turno seguente.
async function expire(players,room){
 const [a,b]=players,{s,assignments}=room.game
 s.time=479.8;s.jobStep=assignments[s.turn].steps.length;s.jobs=2;s.bonus=50
 room.refresh(true)
 await a.waitForFunction(()=>ritmo().time===479.8&&ritmo().job?.done)
 const before=await read(a)
 await show(a,'quests')
 await press(a,forward)
 await press(a,confirm)
 await visible(b,'[data-do="voteYes"]')
 assert.equal(room.vote.until,480)
 room.update(.4)
 room.refresh(true)
 assert.equal(room.vote,null)
 for(const p of players){
  await p.waitForFunction(()=>ritmo().turn===2&&!ritmo().vote)
  assert.equal((await unchanged(p,before)).time,480.2)
  assert.equal(await p.locator('#teamVote').isVisible(),false)
 }
}

async function edgeOfLeg(players,room,time){
 const g=room.game,s=g.s
 s.time=time
 if(time<LAMPEDUSA){
  g.changeShift()
  s.jobStep=g.assignments[s.turn].steps.length
 }else{
  g.newContract()
  s.order.done=true
 }
 room.refresh(true)
 await Promise.all(players.map(async p=>{
  await p.waitForFunction(t=>ritmo().time===t,time)
  await show(p,time<LAMPEDUSA?'quests':'market')
  assert.equal(await p.locator(forward).count(),0,'Passaggio non consentito a '+time)
  await close(p)
 }))
}

test('Cooperativa · due votanti, rifiuto, turno e contratto su due telefoni',async t=>{
 const players=await Promise.all(sizes.slice(0,2).map(size=>phone(t,size)))
 const [a,b]=players
 try{
  const room=await board(players),g=room.game,s=g.s
  s.time=6;s.jobs=1;s.jobStep=g.assignments[s.turn].steps.length;s.bonus=25
  room.refresh(true)
  await Promise.all(players.map(p=>p.waitForFunction(()=>ritmo().job?.done)))
  await vote(players,room,'quests',false)
  await shelter(players,room)
  await vote(players,room,'quests',true,true)
  assert.equal((await read(b)).hidden,true)
  await expire(players,room)
  await edgeOfLeg(players,room,LINOSA-5)
  await edgeOfLeg(players,room,LAMPEDUSA-5)
  s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1))
  s.time=LAMPEDUSA-.03
  room.update(.05)
  await Promise.all(players.map(p=>visible(p,'#film')))
  room.update(6.1)
  await Promise.all(players.map(p=>visible(p,'#hud')))
  const {x,z}=objects[g.contract.id]
  Object.assign(g.focus(room.owner.hero),{level:3,x,z})
  room.refresh(true)
  await a.waitForFunction(()=>ritmo().phase==='market')
  await sale(a)
  await b.waitForFunction(()=>ritmo().order?.done)
  await vote(players,room,'market',true)
  await edgeOfLeg(players,room,END-5)
 }catch(e){await Promise.all(players.map(p=>shot(p,'coop-errore')));throw e}
})
