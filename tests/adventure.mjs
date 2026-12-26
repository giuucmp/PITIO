// Partita attraverso una pagina Edge e il joystick touch, dall'imbarco al conto
// finale. Il modulo di prova può leggere la posizione per decidere la direzione.
// Non scrive stato o salvataggi e non interviene sullo scorrere del tempo.
// FULLTIME=1 node tests/adventure.mjs per seguire anche i due scali e la
// chiusura del mercato con l'orologio reale, senza usare il viaggio rapido.
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {solveSeal} from './collect.mjs'

const fullTime=process.env.FULLTIME==='1'
const root=await mkdtemp(join(tmpdir(),'pitio-partita-'))
await build({configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true},plugins:[{
 name:'lettura-del-percorso',enforce:'pre',transform(src,id){
  if(!id.endsWith('/src/main.js'))return
  return src+`
   globalThis.watchPath=()=>{
    const g=state.game,s=g.s,p=g.player
    return {x:p.x,z:p.z,level:p.level,id:p.id,cd:p.cd,fx:p.fx,heat:s.heat,hidden:s.hidden,light:s.light,phase:s.phase,
     at:g.near()?.id,kind:g.interaction().kind,time:s.time,overlay:state.panel,pieces:s.pieces,gear:s.gear,notes:s.notes,
     arts:s.arts,yaw:state.view.yaw,score:g.score,sold:s.sold,cash:s.cash,order:g.contract?.id,
     ${fullTime?'mode:state.mode,elapsed:state.elapsed,checkpoint:g.save?.time,radar:s.radar,links:s.links,jobs:s.jobs,job:g.job,wc:!!s.wc,contracts:s.contracts,shelters:s.shelters,deals:s.deals':''
     }}
   }
   `
 }
}]})
const server=createGameServer({root,password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'msedge',headless:true})
const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:fullTime?2:1})
const route=new Game(levels),start=Date.now(),out='output/playwright/'+(fullTime?'naturale':'partita')
const log=(s,...m)=>console.log(Math.round((Date.now()-start)/1000)+'s',s,...m)
const show=n=>p.screenshot({path:out+'/'+n+'.png'})
const read=()=>p.evaluate(()=>watchPath())
const errors=[]
p.setDefaultTimeout(5200)
p.on('pageerror',e=>{errors.push(e.message);log('ERRORE',e.message)})
await mkdir(out,{recursive:true})
const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const hud=()=>p.locator('#hud:visible').waitFor({timeout:13500})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const input=await p.context().newCDPSession(p)
const touch=(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints})
const wait=ms=>p.waitForTimeout(ms)
let maxAlert=0,steps=0,solved=0
async function walk(id,powerRange){
 const target=objects[id],nav=route.nav[target.level]
 let pos=await read(),began=Date.now()
 if(pos.at===id)return
 assert.equal(pos.level,target.level,'Ponte non raggiunto per '+id)
 const b=await p.locator('#joy').boundingBox()
 const stick={x:b.x+b.width/2,y:b.y+b.height/2,id:0}
 await touch('touchStart',stick)
 try{
  while(pos.at!==id){
   if(pos.overlay||!['ship','market'].includes(pos.phase))throw Error('Interruzione prima di '+id+' · '+pos.overlay)
   if(Date.now()-began>70000)throw Error('Non trovo '+id+' da '+JSON.stringify(pos))
   const delta=dist(pos,target)
   const decisive=(powerRange&&delta<powerRange||pos.heat>47)
   if(decisive&&!pos.fx&&pos.cd<.01){
    await touch('touchEnd')
    await tap('power')
    await touch('touchStart',stick)
    pos=await read()
   }
   const clear=nav.clear(pos,target,.30)
   const to=clear?target:nav.path(pos,target).find(c=>nav.clear(pos,c,.29))
   assert.ok(to,'Passaggio mancante per '+id)
   const d=dist(pos,to)||1
   const radius=b.width*.35*Math.min(1,d/.41)
   const x=(to.x-pos.x)/d,z=(to.z-pos.z)/d
   const c=Math.cos(pos.yaw),s=Math.sin(pos.yaw)
   await touch('touchMove',{x:stick.x+(x*c+z*s)*radius,y:stick.y+(z*c-x*s)*radius,id:0})
   await wait(41)
   pos=await read()
   maxAlert=Math.max(maxAlert,pos.heat)
   steps++
  }
 }finally{await touch('touchEnd')}
 await wait(82)
 const now=await read()
 if(now.at!==id)throw Error('Ho superato '+id+' su '+(now.at||'-'))
}
async function go(id,power){
 await walk(id,power)
 const target=objects[id]
 let now=await read()
 if(target.hero&&target.hero!==now.id)throw Error('Serve '+target.hero)
 if(target.hero&&!now.fx){
  if(now.cd>0)throw Error('In ricarica davanti a '+id+' · '+Math.ceil(now.cd))
  await tap('power')
 }
 if(target.dark&&!now.light)await tap('light')
 if(target.type==='piece'&&['p2','p4','p7','p11','p15'].includes(id))await show(id+'-prima')
 await tap('interact')
 now=await read()
 if(fullTime&&now.overlay==='wc'){
  await wait(2230);await show('schiferio-porta')
  await wait(1390);await show('schiferio-fuga')
 }
 if(now.overlay==='puzzle'){
  if(fullTime)await show(id+'-sigillo')
  for(let attempt=0;;attempt++){
   try{await solveSeal(p);break}
   catch(err){
    if(!fullTime||attempt>=2||!await p.locator('.pzl-shell[data-phase="failed"]').count())throw err
    log('Nuovo tentativo sul sigillo',id)
   }
  }
  solved++
 }
 if(['hub','note','art'].includes(target.type))await tap('close')
 if(target.type==='buyer'){
  assert.equal(now.order,id)
  await tap('trade')
 }
 await hud()
 if(target.dark&&(await read()).light)await tap('light')
 now=await read()
 if(target.type==='piece')assert.ok(now.pieces.includes(id),'Non raccolto '+id)
 if(target.type==='gear')assert.ok(now.gear.includes(id),'Attrezzo non raccolto '+id)
 if(target.type==='hide')assert.ok(now.hidden,'Fuori dal riparo '+id)
 log(id,now.id,Math.round(now.time)+'s',now.pieces.length+'/15',Math.round(now.heat)+'%')
}
async function play(commands){
 for(const cmd of commands.trim().split(/\s+/)){
  const [id,value]=cmd.split(':')
  if(id==='call'){
   if((await read()).id!==value){
    await tap('phone');await tap('crew');await tap('call:'+value)
    await hud()
   }
  }else if(id==='wait'){
   await wait(Number(value)*1000)
  }else if(id==='sail'){
   assert.ok(!fullTime,'Viaggio rapido escluso nella prova a tempo naturale')
   await tap('phone');await tap('depart');await tap('sail:'+value)
   await p.locator('#film:visible').waitFor()
   await hud()
   const t=(await read()).time
   assert.ok(t>=(value==='linosa'?LINOSA:LAMPEDUSA))
   await show('scalo-'+value)
  }else await go(id,Number(value))
 }
}
try{
 await p.goto(host)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 if(fullTime){
  const {natural}=await import('./natural.mjs')
  await natural({p,play,walk,tap,hud,read,wait,show,log,out,errors})
 }else{
 await tap('sound')
 await tap('start')
 await p.locator('#hud:visible').waitFor({timeout:90000})
 log('Sbarco in cabina')
 const retries=[0,0]
 async function leg(part,playLeg){
  const savedSeals=solved
  for(;;){
   try{await playLeg();return}
   catch(error){
    const state=await read()
    if(state.phase!=='caught'||retries[part]>=2)throw error
    log('Petrusa',part?'Ritorno a Linosa':'Ritorno in cabina',state.pieces.length+' pezzi')
    await show('petrusa-'+part+'-'+(++retries[part]))
    await tap('retry')
    await hud()
    assert.equal((await read()).pieces.length,part?10:0)
    solved=savedSeals
    // Riparte dal vero pulsante del carcere. Lascia cambiare posizione
    // alla ronda prima di tentare di nuovo la stessa tratta.
    await wait(4000*retries[part])
   }
  }
 }
 await leg(0,async()=>{
 await play(`
  hub a1 n1 n2 call:miky chiave:12 n4 p2 call:barbara p4:13 h4 wait:50 hub
  call:miky p1:10 call:kate a2:12 p3 n3 h3 wait:55 hub
  call:miky down n5 badge:11 call:kate
 `)
 // La termica di Giuseppe da sola non distrae Rex. Kate lascia
 // l'arancina all'ingresso del corridoio e Giuseppe prende il baule.
 await walk('p5',7)
 await play(`
  call:giuseppe p5:12 a3 h7 wait:50 call:kate n6:62 call:barbara scala p6:15 p7 h6 wait:50 call:miky cab1:45
  up n7 a4 call:kate p8:12 p10 h11 wait:50 call:miky n8 p9:12 cab2 hub sail:linosa
 `)
 assert.equal((await read()).pieces.length,10)
 })
 await leg(1,async()=>{
 await play(`
  call:barbara p12:12 hub call:kate
 `)
 await walk('p11',28)
 await play(`
  call:giuseppe p11:10 call:kate h3:16 wait:65 hub:47
  up call:barbara p15:36 h10 call:miky cab2:38 hub wait:45
  down call:miky p14:12 h6 wait:40 call:kate p13:36 sail:lampedusa
 `)
 assert.equal((await read()).pieces.length,15)
 assert.equal(solved,9)
 })
 await play('call:miky b1:12')
 await tap('phone');await tap('market');await tap('confirmFinish');await tap('finish')
 await p.locator('.results').waitFor()
 await p.locator('.results').evaluate(async el=>{
  await Promise.all(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect?.getTiming().iterations)).map(a=>a.finished.catch(()=>{})))
 })
 await show('fine')
 const end=await read()
 assert.deepEqual(errors,[])
 assert.equal(end.phase,'end')
 assert.equal(end.sold,1)
 assert.equal(end.arts.length,4)
 assert.equal(end.notes.length,8)
 log('Partita completa',JSON.stringify({steps,solved,maxAlert,retries,...end}))
 }
}catch(e){
 const data=await read().catch(()=>({}))
 log('Arresto',JSON.stringify({steps,solved,maxAlert,...data}))
 await show('errore').catch(()=>{})
 throw e
} finally{
 await browser.close();server.hub.stop();server.close()
 await rm(root,{recursive:true,force:true})
}
