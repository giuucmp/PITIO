// node tests/staffette-mobile.mjs
// TURNI=1,2,12 VISTA=verticale RONDE=1 node tests/staffette-mobile.mjs
// RICERCA=1 node tests/staffette-mobile.mjs per la sola ricerca dei compagni.
// Ogni prova apre un contesto Edge nuovo. Solo la build temporanea riceve
// la posizione di partenza e un osservatore. Da lì si usano solo tocchi.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {createGameServer} from '../server.js'
import {Game,LINOSA} from '../src/game.js'
import {levels,names,objects} from '../src/world.js'

const live=process.env.RONDE==='1'
const turns=process.env.RICERCA==='1'?[]:(process.env.TURNI||'1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number)
const sizes={orizzontale:{width:844,height:390},verticale:{width:390,height:844}}
const views=process.env.VISTA?[process.env.VISTA]:Object.keys(sizes)
const out='output/playwright/staffette/'+(live?'ronde':'isolato')
const training=new Game(levels)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const now=Date.now(),results=[]
const log=(...text)=>console.log(Math.round((Date.now()-now)/1000)+'s',...text)
const root=await mkdtemp(join(tmpdir(),'pitio-staffette-'))
await mkdir(out,{recursive:true})
await build({configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true},plugins:[{
 name:'staffette-locali',enforce:'pre',transform(src,id){
  if(!id.endsWith('/src/main.js'))return
  return src+`
   globalThis.avviaProva=({s,save})=>{
    if(state.mode!=='menu')throw Error('Si può partire solo dal titolo')
    delete globalThis.avviaProva
    state.game=new Game(levels,save)
    state.game.s=s
    mode('game')
   }
   globalThis.leggiProva=()=>{
    const g=state.game,s=g.s,p=g.player
    return {x:p.x,z:p.z,level:p.level,id:p.id,phase:s.phase,heat:s.heat,turn:s.turn,seconds:s.time,
     overlay:state.panel,at:g.near()?.id,job:g.job,jobs:s.jobs,bonus:s.bonus,score:g.score,
     pieces:s.pieces,notes:s.notes,arts:s.arts,gear:s.gear,foundBy:s.foundBy,tracked:g.trackedTurn,
     light:s.light,radar:s.radar,fx:p.fx,cd:p.cd,sneak:ui.input().sneak,yaw:state.view.yaw,
     dog:s.enemies.some(e=>e.level===p.level&&e.kind==='cane'&&Math.hypot(p.x-e.x,p.z-e.z)<8&&g.nav[p.level].smell(e,p)),
     mission:s.heroes.find(h=>h.mission)?.mission?.id}
   }
   `
 }
}]})
const server=createGameServer({root,password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'msedge',headless:true})

function access(target){
 const nav=training.nav[target.level]
 for(const d of [3.25,2.7,2.2]){
  for(let n=0;n<16;n++){
   const yaw=n*Math.PI/8
   const c={x:target.x+Math.sin(yaw)*d,z:target.z+Math.cos(yaw)*d}
   if(nav.open(c.x,c.z)&&nav.clear(c,target,.29))return c
  }
 }
 throw Error('Avvicinamento non disponibile per '+target.label)
}
function scenario(turn){
 const g=new Game(levels),s=g.s
 // Le due ricognizioni usano le vere ronde. Il giocatore resta fermo.
 if(turn==='ricerca'||turn==='chiave'){
  if(turn==='chiave')g.regroup(0,-25.8,-9)
  return {s}
 }
 const first=g.assignments[turn-1].steps[0]
 const point=access(first.target)
 s.active=first.hero
 s.gear=['chiave','badge','scala']
 s.notes=Array.from({length:8},(_,i)=>'n'+(i+1))
 s.arts=['a1','a2','a3','a4']
 s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1))
 g.regroup(first.target.level,point.x,point.z)
 if(turn>=9){
  s.time=LINOSA;g.arrive()
  s.pieces.push('p11','p12','p13','p14','p15')
 }
 s.time=(turn-1)*240+12
 g.changeShift()
 // In isolamento manteniamo orologio, percorsi e navigazione originali.
 // RONDE=1 mantiene anche la normale portata dei sensori delle guardie.
 if(!live)for(const e of s.enemies)e.range=0
 return {s,save:g.save}
}
async function check(view,turn){
 const viewport=sizes[view],id=view+'-'+String(turn).padStart(2,'0')
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>errors.push(e.message))
 const session=await page.context().newCDPSession(page)
 const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const wait=ms=>page.waitForTimeout(ms)
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 const photo=stage=>page.screenshot({path:join(out,id+'-'+stage+'.png')})
 const read=()=>page.evaluate(()=>leggiProva())
 const selector=sel=>page.locator(sel)
 const hud=()=>selector('#hud:visible').waitFor()
 const open=async app=>{await tap('phone');await tap(app)}
 const close=async()=>{await tap('phone');await tap('close');await hud()}
 const touchCount={moves:0,portals:0,calls:0}
 const start=Date.now()
 async function walk(to,stop=1.45){
  const pos=await read(),nav=training.nav[pos.level]
  const pad=await selector('#joy').boundingBox()
  assert.ok(pad,'Joystick assente')
  const stick={x:pad.x+pad.width/2,y:pad.y+pad.height/2,id:0}
  const began=Date.now()
  await send('touchStart',stick)
  try{
   for(let p=pos;distance(p,to)>stop||!nav.clear(p,to);p=await read()){
    assert.equal(p.phase,'ship','Interruzione prima di '+to.label)
    assert.ok(Date.now()-began<55000,'Percorso bloccato per '+to.label)
    const planned=training.assignments[p.turn].steps[p.job?.step]
    if(live&&!p.cd&&p.id==='kate'&&p.dog&&!(planned?.hero==='kate'&&planned.mode==='power')){
     await send('touchEnd');await tap('power');await send('touchStart',stick)
    }
    const t=nav.clear(p,to,.295)?to:nav.path(p,to).find(q=>nav.clear(p,q,.29))
    assert.ok(t,'Nessun passaggio per '+to.label)
    const d=distance(t,p)||1,r=pad.width*.35*Math.min(1,d/.41)
    const x=(t.x-p.x)/d,z=(t.z-p.z)/d,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    await send('touchMove',{x:stick.x+(x*c+z*s)*r,y:stick.y+(z*c-x*s)*r,id:0})
    touchCount.moves++
    await wait(41)
   }
  }finally{await send('touchEnd')}
  await wait(100)
 }
 async function crew(hero){
  if((await read()).id===hero)return
  await open('crew');await tap('call:'+hero);await hud()
  assert.equal((await read()).id,hero)
  touchCount.calls++
 }
 async function reach(level){
  let s=await read()
  while(s.level!==level){
   const portal=objects[s.level===1?'cab1':s.level===2?'cab2':level===1?'down':'up']
   await walk(portal)
   assert.equal((await read()).at,portal.id)
   await tap('interact');await hud()
   s=await read()
   assert.equal(s.level,portal.to)
   touchCount.portals++
  }
 }
 async function scout(){
  const item=turn==='ricerca'?'p1':'chiave'
  const hero=turn==='ricerca'?'miky':'barbara'
  await open('crew')
  assert.match(await selector('[data-do="scout:'+hero+'"]').textContent(),/Manda a cercare/)
  await tap('scout:'+hero);await hud()
  assert.equal((await read()).mission,item)
  await page.waitForFunction(item=>{
   const s=leggiProva()
   return s.pieces.includes(item)||s.gear.includes(item)||!s.mission
  },item,{timeout:49000})
  const s=await read()
  assert.equal(s.phase,'ship')
  if(item==='p1'){
   assert.deepEqual(s.pieces,[item])
   assert.equal(s.foundBy[item],hero)
   await page.waitForFunction(()=>document.querySelector('#who .loot b').textContent.trim()==='1/15')
   assert.match(await selector('#who .heroName small').textContent(),/Tu · 0 pz/)
  }else{
   assert.deepEqual(s.gear,[item])
   assert.match(await selector('#snack').textContent(),/Barbara ha recuperato la chiave di ottone/i)
  }
  await photo('ritrovamento')
  await open('inventory')
  if(item==='p1'){
   assert.match(await selector('#overlay .row').first().textContent(),/Fumo\s*1 pezzo$/)
   assert.match(await selector('#overlay').textContent(),/Nessun attrezzo/)
  }else{
   await selector('#overlay h3').filter({hasText:'Attrezzatura'}).waitFor()
   assert.match(await selector('#overlay').textContent(),/Chiave di ottone/i)
  }
  await photo('zaino')
  if(item==='p1'){
   await tap('phone');await tap('crew')
   assert.equal(await selector('[data-do="call:miky"] strong').textContent(),'1')
   assert.equal(await selector('[data-do="call:giuseppe"] strong').textContent(),'0')
   await tap('call:miky');await hud()
   await page.waitForFunction(()=>document.querySelector('#who .heroName small').textContent.includes('Tu · 1 pz'))
   await photo('passaggio')
  }
 }
 async function track(job){
  await open('quests')
  await selector('#overlay h3').filter({hasText:job.title}).waitFor()
  assert.match(await selector('#overlay').textContent(),/25 punti/)
  await photo('telefono')
  assert.match(await selector('[data-do="track"]').textContent(),/Segui la staffetta/)
  await tap('track');await hud()
  await selector('#clue.pinned').tap()
  assert.match(await selector('[data-do="track"]').textContent(),/Torna alla ricerca/)
  await tap('track');await hud()
  await selector('#clue:not(.pinned)').waitFor()
  await open('quests');await tap('track');await hud()
  await open('map')
  const ratio=await selector('#chart').evaluate((c,t)=>{
   const w=c.width,h=c.height,k=Math.min((w-24)/t.w,(h-24)/t.d)
   const x=w/2+t.x*k,z=h/2+t.z*k
   const pixels=c.getContext('2d').getImageData(0,0,w,h).data
   let count=0
   for(let i=0;i<64;i++){
    const a=2*Math.PI*i/64
    const j=4*(Math.floor(x+17*Math.cos(a))+w*Math.floor(z+17*Math.sin(a)))
    if(pixels[j]>220&&pixels[j+1]>175&&pixels[j+2]<120)count++
   }
   return count/64
  },{...job.target,w:levels[job.target.level].w,d:levels[job.target.level].d})
  assert.ok(ratio>.2,'Cerchio giallo assente dalla mappa')
  if([1,8,12].includes(turn))await photo('mappa')
  await close()
 }
 async function prompt(step,total){
  // In verticale il messaggio «Prossima tappa» prende il posto della
  // guida per 3,2 s. Vicino alla cinofila non ci si può fermare ad aspettare.
  if(live&&step>0){
   const state=await read()
   if(state.dog||state.heat>=25){
    assert.equal(state.job.step,step)
    assert.equal(state.tracked,turn-1)
    assert.ok(await selector('#snack').isVisible())
    return
   }
  }
  await selector('#clue.pinned:visible').waitFor()
  const s=await read(),job=s.job
  assert.equal(s.tracked,turn-1)
  assert.equal(job.step,step)
  // La simulazione avanza a ogni fotogramma, il testo del quadro strumenti
  // viene aggiornato a intervalli di 66 ms. Aspetta il nuovo titolo.
  const expected=names[job.hero]+' · '+(step+1)+'/'+total+' · '+job.target.label
  await page.waitForFunction(text=>document.querySelector('#clueText b').textContent===text,expected,{timeout:1600})
  const detail=await selector('#clue small').textContent()
  assert.match(detail,/\d\d:\d\d$/)
  assert.ok(detail.includes(job.target.level===s.level?job.text:'per continuare'),detail)
  assert.ok(await selector('#clueArrow').isVisible())
  assert.equal(await selector('#clue').getAttribute('aria-expanded'),'true')
 }
 async function relay(before){
  await track(before.job)
  const steps=training.assignments[turn-1].steps
  for(const [i,{hero,target,mode}] of steps.entries()){
   await prompt(i,steps.length)
   // Con le ronde complete, Kate distrae la cinofila lungo i corridoi.
   const dogZone=(target.level===1&&target.x< -20)||(target.level===0&&target.x>26)
   if(live&&i&&dogZone){
    await crew('kate');await reach(target.level);await walk(target)
    if(!(await read()).cd)await tap('power')
   }
   await crew(hero);await reach(target.level)
   await walk(target)
   const here=await read()
   assert.equal(here.job.step,i,'Tappa completata senza il requisito')
   assert.equal(here.id,hero)
   assert.equal(here.jobs,0)
   if(mode==='power'||mode==='sneak')await tap(mode)
   else await open(mode)
   await page.waitForFunction(i=>leggiProva().job?.step===i+1,i,{timeout:3200})
   const after=await read()
   assert.ok(mode==='power'?after.fx>0:after[mode])
   if(i<steps.length-1)assert.equal(await selector('#snack').textContent(),
    'Prossima tappa · '+names[after.job.hero]+' → '+after.job.target.label)
   assert.equal(after.jobs,Number(i===steps.length-1))
   assert.equal(after.bonus,before.bonus+25*after.jobs)
   if(i===0||i===steps.length-1)await photo('tappa-'+(i+1))
   if(i<steps.length-1&&mode==='sneak')await tap('sneak')
   if(i<steps.length-1&&mode==='light')await tap('light')
   log(id,i+1+'/'+steps.length,hero,target.label,mode,after.jobs?'premio +25':'')
  }
  // Uscire e rientrare con il requisito ancora attivo non raddoppia il premio.
  const goal=steps.at(-1).target
  await walk(access(goal),.42);await walk(goal)
  const done=await read()
  assert.equal(done.turn,turn-1)
  assert.ok(done.job.done)
  assert.equal(done.jobs,1)
  assert.equal(done.bonus,before.bonus+25)
  assert.equal(done.score,before.score+25)
  for(const key of ['pieces','arts','notes','gear'])assert.deepEqual(done[key],before[key])
  await selector('#clue:not(.pinned)').waitFor({state:'attached'})
  await open('quests')
  await selector('#overlay h3').filter({hasText:before.job.title}).waitFor()
  assert.match(await selector('#overlay').textContent(),/Completato · \+25 punti/)
  assert.equal(await selector('[data-do="track"]').count(),0)
  await photo('premio')
  // La nona staffetta è l'unica a iniziare al checkpoint. Una vera
  // riapertura deve conservare il premio ma non le raccolte successive.
  if(turn===9){
   await page.reload()
   await selector('#start:enabled').waitFor({timeout:40000})
   assert.equal(await selector('#startLabel').textContent(),'Continua')
   await tap('start');await hud()
   const resumed=await read()
   assert.equal(resumed.turn,8)
   assert.ok(resumed.job.done)
   assert.equal(resumed.bonus,done.bonus)
   assert.equal(resumed.jobs,1)
   assert.equal(resumed.pieces.length,10)
   await open('quests');await photo('premio-ripresa')
  }
 }
 try{
  await page.goto(host)
  await selector('#start:enabled').waitFor({timeout:40000})
  await tap('sound')
  await page.evaluate(fixture=>avviaProva(fixture),scenario(turn))
  await hud()
  const before=await read()
  if(typeof turn==='string')await scout()
  else await relay(before)
  assert.deepEqual(errors,[])
  const after=await read()
  results.push({view,turn,ok:true,...touchCount,wall:(Date.now()-start)/1000,
   label:after.job?.title,steps:after.job?.step,jobs:after.jobs,bonus:after.bonus-before.bonus})
  log('OK',id,touchCount)
 }catch(error){
  const last=await read().catch(()=>null)
  await photo('errore').catch(()=>{})
  results.push({view,turn,ok:false,error:String(error),stack:error.stack,last,errors})
  log('ERRORE',id,error,last)
 }finally{
  await page.close()
 }
}
try{
 await Promise.all(views.map(async view=>{
  assert.ok(sizes[view])
  if(!process.env.TURNI)for(const name of ['ricerca','chiave'])await check(view,name)
  for(const turn of turns)await check(view,turn)
 }))
 let report=!turns.length?'ricerche':process.env.VISTA?'risultati-'+views[0]:'risultati'
 if(turns.length&&turns.length<12)report+='-'+turns.join('-')
 await writeFile(join(out,report+'.json'),JSON.stringify(results,null,2))
 const failed=results.filter(test=>!test.ok)
 log('Esito',results.length-failed.length+'/'+results.length)
 assert.deepEqual(failed.map(test=>test.view+'-'+test.turn),[])
}finally{
 await browser.close();server.hub.stop();server.close()
 await rm(root,{recursive:true,force:true})
}
