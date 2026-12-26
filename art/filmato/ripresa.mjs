// Costruisce una copia di prova isolata, poi registra l'app vera in Edge.
// Il solo aiuto aggiunto nel bundle temporaneo legge la posizione dei controlli
// e della squadra. Dopo Continua tutti gli input sono eventi touch di Edge.
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createGameServer} from '../../server.js'
import {levels,objects} from '../../src/world.js'
import {Game,LINOSA,LAMPEDUSA} from '../../src/game.js'
import {solveSeal} from '../../tests/collect.mjs'
import {preparaAudio,accendi,registra} from './registratore.mjs'
import {scene} from './scene.mjs'

const roll=resolve(process.argv[2]||'/tmp/pitio-riprese')
const take=process.argv[3]||'barbara',tag=process.argv[4]||take
const folder=join(roll,tag),root=join(roll,'app')
const profile={width:+process.env.W||864,height:+process.env.H||432,
 dpr:+process.env.DPR||5/3,qualita:+process.env.JPG||94}
const plan=scene[take]
assert(plan,'Sequenze disponibili: '+Object.keys(scene).join(', '))
await mkdir(roll,{recursive:true})
await mkdir(folder)
if(!existsSync(join(root,'index.html'))){
 await build({configFile:false,logLevel:'error',cacheDir:join(roll,'vite'),build:{outDir:root,emptyOutDir:false},plugins:[{
  name:'continuita-di-ripresa',enforce:'pre',transform(src,id){
   if(!id.endsWith('/src/main.js'))return
   return src+`
   import {models as shotModels} from './graphics.js'
   globalThis.watchShot=()=>{
    const g=state.game,s=g.s,p=g.player
    return {x:p.x,z:p.z,level:p.level,id:p.id,fx:p.fx,heat:s.heat,light:s.light,phase:s.phase,
     at:g.near()?.id,kind:g.interaction().kind,time:s.time,panel:state.panel,pieces:s.pieces,
     yaw:state.view.yaw,pitch:state.view.pitch,mode:state.mode,elapsed:state.elapsed,
     cash:s.cash,sold:s.sold,stock:g.stock,score:g.score,order:g.contract?.id,
     cliente:document.querySelector('.fumName h2')?.textContent,
     prezzo:document.querySelector('#price')?.valueAsNumber,
     clienti:s.phase==='market'?Object.keys(shotModels).filter(k=>/^cliente[0-5]$/.test(k)).sort():undefined,
     near:s.enemies.filter(e=>e.level===p.level&&Math.hypot(e.x-p.x,e.z-p.z)<15)
       .map(({x,z,kind,diverted})=>[kind,x,z,diverted])}
   }
   `
  }
 }]})
}
const server=createGameServer({root,password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const b=await chromium.launch({channel:'msedge',headless:true,args:[
 '--mute-audio','--disable-speech-api','--disable-background-networking','--force-device-scale-factor='+profile.dpr
]})
const p=await b.newPage({viewport:{width:profile.width,height:profile.height},isMobile:true,hasTouch:true,
 permissions:[],locale:'it-IT',deviceScaleFactor:profile.dpr})
const cdp=await p.context().newCDPSession(p)
const errors=[]
await p.route('**/*',route=>{
 const url=new URL(route.request().url())
 if(url.origin===host||url.protocol==='blob:'||url.protocol==='data:')return route.continue()
 errors.push('Richiesta esterna bloccata')
 return route.abort()
})
p.setDefaultTimeout(7500)
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})

function checkpoint({id='giuseppe',level=0,x=0,z=0,pieces=[],gear=[],radar=false,heroYaw=Math.PI,crowd=false,posa}){
 const g=new Game(levels),s=g.s
 s.active=id
 s.gear=gear.slice()
 s.radar=radar
 s.briefed=true
 for(const [i,n] of pieces.entries()){
  const item=objects['p'+n]
  s.time=40+i*121
  const author=item.hero||({7:'giuseppe',1:'miky'})[n]
  g.collectPiece(item,s.heroes.find(h=>h.id===author)||s.heroes[i%4])
 }
 if(crowd)g.regroup(level,x,z)
 else Object.assign(g.player,{level,x,z})
 g.player.yaw=heroYaw
 posa?.(g)
 s.time=level===3?LAMPEDUSA:LINOSA
 assert(g.nav[level].open(x,z),'Posizione iniziale non valida')
 g.arrive()
 return g.save
}
const read=()=>p.evaluate(()=>watchShot())
const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const wait=ms=>p.waitForTimeout(ms)
const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const waitFor=(fn,timeout=5000)=>p.waitForFunction(fn,undefined,{timeout})
const nav=new Game(levels).nav
const clamp=u=>Math.max(0,Math.min(1,u))
const ease=u=>u*u*(3-2*u)
const sleepUntil=async deadline=>{const time=deadline-performance.now();if(time>0)await wait(time)}
async function stick(){
 const r=await p.locator('#joy').boundingBox()
 assert(r,'Joystick non attivo')
 return {x:r.x+r.width*.5,y:r.y+r.height*.5,r:r.width*.33}
}
async function camera(yaw,pitch=.175,ms=560){
 const view=await read()
 const a=yaw-view.yaw,delta=Math.atan2(Math.sin(a),Math.cos(a))
 const w=profile.width,h=profile.height
 const x=w*.5,y=h*.48,dx=h*.6*delta/Math.PI,dy=h*(pitch-view.pitch)/1.45
 if(Math.abs(dx)+Math.abs(dy)<.2)return
 assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y).id,[x,y]),'screen')
 await touch('touchStart',{x,y,id:1})
 const at=performance.now()
 try{
  for(let n=0;;n++){
   const k=clamp((performance.now()-at)/ms),u=ease(k)
   await touch('touchMove',{x:x+dx*u,y:y+dy*u,id:1})
   if(k===1)break
   await sleepUntil(at+12*(n+1))
  }
 }finally{await touch('touchEnd')}
}
// Movimento relativo alla camera. Il profilo di velocità evita scatti
// nel pollice e la rotazione usa davvero il secondo dito sullo schermo.
async function move(ms,{x=0,z=-1,toYaw,toPitch,accel=150,brake=115}={}){
 const b=await stick(),a=await read()
 const point={x:b.x,y:b.y,id:1}
 const turn=toYaw!=null||toPitch!=null
 const r={x:profile.width*.5,y:profile.height*.48,id:2}
 const dx=profile.height*.6*((toYaw??a.yaw)-a.yaw)/Math.PI
 const dy=profile.height*((toPitch??a.pitch)-a.pitch)/1.45
 await touch('touchStart',point)
 if(turn)await touch('touchStart',point,r)
 const start=performance.now()
 try{
  for(let n=0;;n++){
   const t=performance.now()-start
   if(t>=ms)break
   const v=ease(clamp(t/accel))*ease(clamp((ms-t)/brake))
   const u=ease(t/ms),pos={x:b.x+x*b.r*v,y:b.y+z*b.r*v,id:1}
   const right={x:r.x+dx*u,y:r.y+dy*u,id:2}
   await touch('touchMove',pos,...turn?[right]:[])
   await sleepUntil(start+16*(n+1))
  }
 }finally{await touch('touchEnd')}
}
async function reach(id,speed=1,min=0){
 const target=objects[id]
 const b=await stick(),start=performance.now()
 await touch('touchStart',{x:b.x,y:b.y,id:1})
 try{
  for(;;){
   const a=await read(),d=Math.hypot(a.x-target.x,a.z-target.z)
   if(a.at===id&&(!min||d<=min))break
   assert.equal(a.level,target.level,'Ponte errato')
   assert(!a.panel&&performance.now()-start<12000,'Ostacolo prima di '+id+' '+JSON.stringify(a))
   const grid=nav[a.level]
   const point=grid.clear(a,target,.3)?target:grid.path(a,target).find(k=>grid.clear(a,k,.29))
   assert(point,'Nessun percorso per '+id)
   const len=Math.hypot(point.x-a.x,point.z-a.z)||1
   const x=(point.x-a.x)/len,z=(point.z-a.z)/len
   const r=b.r*speed*Math.min(1,len/.39),c=Math.cos(a.yaw),s=Math.sin(a.yaw)
   await touch('touchMove',{x:b.x+(x*c+z*s)*r,y:b.y+(z*c-x*s)*r,id:1})
   await wait(18)
  }
 }finally{await touch('touchEnd')}
 await wait(60)
 const a=await read()
 assert.equal(a.at,id,'Gesto disponibile diverso dal previsto')
}
let recorder
const mark=async name=>{
 const a=await recorder.mark(name)
 console.log(name,(a.time%LINOSA).toFixed(2),a.id,a.x.toFixed(2),a.z.toFixed(2),a.yaw.toFixed(2),a.at||'-',a.panel||a.mode,a.pieces.length,'pz',a.cash,'G')
 return a
}
const hud=()=>p.locator('#hud:visible').waitFor({timeout:13500})
async function solve(){
 const name=await p.locator('.pzl-title').textContent()
 if(name!=='Eco sonar')return solveSeal(p)
 const pads=await p.locator('.pzl-meter i').count(),pattern=[]
 await p.locator('.pzl-action').tap()
 for(let i=1;i<=pads;i++){
  const handle=await p.waitForFunction(i=>{
   const on=document.querySelector('.pzl-on[data-pad]')
   if(on&&document.querySelectorAll('.pzl-meter .pzl-lit').length===i)return on.dataset.pad
  },i,{timeout:3500})
  pattern.push(await handle.jsonValue())
 }
 await p.locator('.pzl-shell[data-phase="active"]').waitFor()
 for(const [i,pad] of pattern.entries()){
  await wait([262,177,242,198,217][i])
  await p.locator('.pzl-pad[data-pad="'+pad+'"]').tap()
 }
 await p.locator('#puzzle').waitFor({state:'hidden',timeout:3500})
 return name
}
const tools={read,tap,wait,camera,move,reach,mark,hud,waitFor,p,solve}
try{
 await p.addInitScript(preparaAudio)
 const save=checkpoint(plan)
 const later=plan.fromMarket?checkpoint({id:plan.id,level:3,pieces:[...plan.pieces,8]}):null
 await p.addInitScript(({save,later})=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(later||save))
  if(later)localStorage.setItem('pitio.linosa',JSON.stringify(save))
  localStorage.setItem('pitio.quality','"quality"')
 },{save,later})
 await p.goto(host)
 await p.locator('#start:enabled').waitFor({timeout:35000})
 assert.equal(await p.locator('#startLabel').textContent(),'Continua')
 await tap('sound')
 await accendi(p)
 await tap('sound')
 await p.waitForFunction(()=>ripresa.master.gain.value>.75)
 assert.equal(await p.evaluate(()=>ripresa.silent.gain.value),0,'Il dispositivo deve restare silenzioso')
 console.log('Edge',b.version(),'• Uscita al dispositivo silenziata • Audio dal gioco')
 await tap('start')
 await hud()
 // Ripassare dallo scalo attraverso Salvataggi prepara gli shader della
 // piazza senza cambiare il percorso né lo stato della partita registrata.
 if(plan.fromMarket){
  await wait(970)
  for(const id of ['pause','confirmHome','home','new','fromLinosa'])await tap(id)
  await hud()
  assert.equal((await read()).phase,'ship')
 }
 if(plan.setup)await plan.setup(tools)
 // In piazza i secondi di avvicinamento determinano anche la posizione
 // della pattuglia. Riprendi dal primo momento come dopo lo sbarco.
 if(!plan.subito)await waitFor(()=>watchShot().time%1920>3.32&&document.querySelector('#snack').hidden,8000)
 if(plan.delay&&!process.env.PROVA)await wait(plan.delay)
 if(plan.at)await p.waitForFunction(at=>watchShot().time>=at,LINOSA+plan.at,{timeout:85000})
 if(plan.before)await plan.before(tools)
 recorder=await registra(p,cdp,folder,profile)
 await wait(280)
 await mark('inizio')
 if(take==='arancina')await p.evaluate(()=>{
  window.distanze=[]
  function record(){
   const m=watchShot(),rex=m.near.find(e=>e[0]==='cane')
   if(rex)distanze.push({ms:ripresa.ora(),x:m.x,z:m.z,fx:m.fx,dogX:rex[1],dogZ:rex[2],
    diversion:rex[3],meters:Math.hypot(m.x-rex[1],m.z-rex[2])})
   window.traccia=requestAnimationFrame(record)
  }
  record()
 })
 await plan.play(tools)
 await mark('fine')
 if(take==='arancina'){
  const track=await p.evaluate(()=>{cancelAnimationFrame(window.traccia);return distanze})
  await writeFile(join(folder,'distanze.json'),JSON.stringify(track))
  console.log('Distanza minima da Rex',Math.min(...track.map(m=>m.meters)).toFixed(3),'m')
 }
 await wait(530)
 assert.equal(await p.evaluate(()=>ripresa.silent.gain.value),0,'Dispositivo non silenziato a fine ripresa')
 await recorder.finish()
 recorder=null
 assert.deepEqual(errors,[])
} catch(err){
 console.error(await read().catch(()=>({})))
 await p.screenshot({path:join(folder,'errore.png')}).catch(()=>{})
 if(recorder)await recorder.finish().catch(()=>{})
 throw err
} finally {
 await b.close()
 server.hub.stop()
 server.close()
}
