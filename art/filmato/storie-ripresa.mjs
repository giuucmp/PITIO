// Tutte le prese partono da Continua. Solo checkpoint prima dell'avvio,
// pollici sul joystick, trascinamenti e tocchi reali dal protocollo di Edge.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdir,rename} from 'node:fs/promises'
import {Game,LINOSA} from '../../src/game.js'
import {levels,objects} from '../../src/world.js'
import {episodes,storyPrize} from '../../src/stories.js'
import {registra} from './registratore.mjs'
import {studio,profile,roll,tap,soundOn,writeJSON} from './storie-studio.mjs'
import {shots} from './storie-scene.mjs'

const options=process.argv.slice(2)
const stills=options.includes('--foto')
const select=options.filter(a=>!a.startsWith('--'))
const names=select.length?select:Object.keys(shots)
const reel=process.env.BOBINA||(stills?'scatti':'prima')
assert(/^[a-z0-9_-]+$/i.test(reel))
const base=join(roll,reel)
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const log=n=>Number(n).toFixed(2)

function checkpoint({hero='giuseppe',level=2,start=[0,0],yaw=0,steps=[0,0,0,0],crewAway=false}){
 const g=new Game(levels),s=g.s
 s.active=hero;s.gear=['chiave','badge','scala'];s.briefed=true
 for(const [index,n] of [1,2,3,4,6,9,10].entries()){
  s.time=50+index*119
  const obj=objects['p'+n]
  g.collectPiece(obj,s.heroes.find(h=>h.id===obj.hero)||s.heroes[index%4])
 }
 const [x,z]=start
 assert(g.nav[level].open(x,z),'Partenza fuori dalla mappa '+start)
 Object.assign(g.player,{x,z,level})
 if(crewAway)for(const h of s.heroes){
  if(h!==g.player)Object.assign(h,{level:2,x:h.x,z:5+h.z})
 }
 g.player.yaw=angle(Math.PI-yaw)
 // Le tappe negative indicano il secondo percorso della storia.
 for(const [i,step] of steps.entries()){
  if(!step)continue
  const path=step<0?1:0
  s.stories[i]={step:Math.abs(step),path,by:episodes[i].hero}
  s.bonus+=storyPrize(s,i)
 }
 s.time=LINOSA
 g.arrive()
 return g.save
}

function controls(p,cdp,folder){
 let recorder
 const wait=ms=>p.waitForTimeout(ms)
 const read=()=>p.evaluate(()=>watchShot())
 const step=(fn,arg,timeout=6000)=>p.waitForFunction(fn,arg,{timeout})
 const hit=id=>tap(p,id)
 const act=id=>tap(p,id,'act')
 const fc=id=>tap(p,id,'fc')
 const visible=selector=>p.locator(selector+':visible').first().waitFor()
 const screen=async name=>{
  if(stills)await p.screenshot({path:join(folder,name+'.png'),type:'png'})
 }
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 async function pressStart(){
  const b=await p.locator('#start').boundingBox()
  await touch('touchStart',{x:b.x+b.width/2,y:b.y+b.height/2,id:1})
  try{await wait(165);await mark('continua')}finally{await touch('touchEnd')}
 }
 // Mentre la scena WebGL è in pausa, la sola cattura del compositore
 // può perdere le prime note o mostrare il cursore della radio a scatti.
 let active=false,extra=null,readError
 function refresh(){
  if(active||stills)return
  active=true
  extra=Promise.all([0,13].map(async delay=>{
   await wait(delay)
   while(active){
    await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:profile.qualita,
     fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})
   }
  })).catch(error=>{active=false;readError=error})
 }
 async function idle(){
  active=false
  await extra
  extra=null
  if(readError)throw readError
 }
 async function mark(name){
  const a=recorder?await recorder.mark(name):await read()
  console.log(' ',name,log(a.time-LINOSA),a.id,log(a.x),log(a.z),log(a.yaw),a.panel||a.mode,a.ready?'✓':'',a.hint||'')
  return a
 }
 const next=async (start,n)=>{
  const left=start+16.67*n-performance.now()
  if(left>0)await wait(left)
 }
 async function start(){
  if(!stills)recorder=await registra(p,cdp,folder,profile)
  await wait(330)
  await mark('inizio')
 }
 async function finish(){
  await idle()
  await mark('fine')
  await wait(580)
  const status=await p.evaluate(()=>({silent:ripresa.silent.gain.value===0,
   taps:ripresa.taps,music:ripresa.music,foley:ripresa.foley,
   current:watchShot(),browser:navigator.userAgent.match(/Edg(?:A)?\/[0-9.]+/)?.[0]}))
  assert(status.silent)
  await writeJSON(join(folder,'controlli.json'),status)
  if(recorder){
   const f=recorder
   recorder=null
   await f.finish()
  }
 }
 async function abort(){
  await idle().catch(()=>{})
  await p.screenshot({path:join(folder,'errore.png')}).catch(()=>{})
  if(recorder)await recorder.finish().catch(()=>{})
 }
 async function drag(from,to,ms){
  await touch('touchStart',{...from,id:1})
  const start=performance.now()
  try{
   for(let n=1;;n++){
    const t=ease((performance.now()-start)/ms)
    await touch('touchMove',{x:from.x+t*(to.x-from.x),y:from.y+t*(to.y-from.y),id:1})
    if(t===1)return
    await next(start,n)
   }
  }finally{await touch('touchEnd')}
 }
 const turnStart={x:profile.width*.5,y:profile.height*.47,id:2}
 const delta=({yaw,pitch,zoom},azimuth,tilt)=>({
  x:profile.height*.6*angle(azimuth-yaw)/Math.PI*zoom,
  y:profile.height*(tilt-pitch)/1.45*zoom
 })
 async function look(yaw,pitch=.15,ms=600){
  const a=await read(),d=delta(a,yaw,pitch)
  if(Math.abs(d.x)+Math.abs(d.y)<.2)return
  const {x,y}=turnStart
  assert(await p.evaluate(({x,y})=>document.elementFromPoint(x,y).id==='screen',{x,y}),'Visuale coperta')
  await drag({x,y},{x:x+d.x,y:y+d.y},ms)
 }
 // Il secondo dito accompagna la corsa. La frenata dipende dai metri
 // residui, così il punto di arresto non dipende dai fotogrammi al secondo.
 async function run(x,z,yaw,pitch=.3){
  const b=await p.locator('#joy').boundingBox(),a=await read()
  assert(b&&!a.panel)
  const stick={x:b.x+b.width*.5,y:b.y+b.height*.5,id:1}
  const dist=Math.hypot(a.x-x,a.z-z),d=delta(a,yaw,pitch)
  await touch('touchStart',stick)
  await touch('touchStart',stick,turnStart)
  const start=performance.now()
  try{
   for(let n=1;;n++){
    const j=await read(),dx=x-j.x,dz=z-j.z,left=Math.hypot(dx,dz)
    const t=performance.now()-start
    if(left<.075)break
    assert(!j.panel&&t<6000,'Tragitto interrotto '+JSON.stringify(j))
    const speedNow=Math.min(.94,.20+left*.81)*(.18+.82*ease(t/160))
    const r=(.15+.85*speedNow)*b.width*.31/left,c=Math.cos(j.yaw),s=Math.sin(j.yaw)
    const point={...stick,x:stick.x+(dx*c+dz*s)*r,y:stick.y+(dz*c-dx*s)*r}
    const k=ease((dist-left)/(dist*.95))
    const right={...turnStart,x:turnStart.x+d.x*k,y:turnStart.y+d.y*k}
    await touch('touchMove',point,right)
    await next(start,n)
   }
  }finally{await touch('touchEnd')}
  await wait(90)
 }
 async function phone(ms=820){
  refresh()
  await hit('phone');await visible('.panel.phone');await mark('telefono')
  await wait(ms)
 }
 async function threads(ms=1260){
  await hit('stories');await visible('.stThreads');await mark('indice')
  await wait(ms)
 }
 async function episode(i){
  await hit('episode:'+i);await visible('.stOpen')
  await step(()=>!!watchShot().memo)
  await mark('ascolto')
  await wait(880)
  await screen('vocale')
  await step(()=>!watchShot().speaking&&!watchShot().memo,null,12000)
  await mark('ascoltato')
  await wait(240)
  await hit('followStory:'+i)
  await idle()
  await visible('#hud')
  await mark('segui')
 }
 async function track(i){
  await hit('phone');await hit('stories');await hit('episode:'+i)
  await visible('.stOpen')
  if(await p.locator('.stOpen .voiceNote').count()){
   await step(()=>!!watchShot().memo)
   await step(()=>!watchShot().speaking,null,12000)
  }
  await hit('followStory:'+i);await visible('#hud')
 }
 async function enter(kind){
  await step(()=>watchShot().ready)
  refresh()
  await hit('interact')
  await visible('.acShell[data-play="'+kind+'"]')
  await mark('prova')
 }
 async function won(id,n){
  await step(([id,n])=>watchShot().step[id]===n,[id,n])
  if(!(await read()).panel)await idle()
  else refresh()
  await mark('tappa')
 }
 return {p,wait,step,hit,act,fc,visible,mark,screen,start,finish,abort,drag,look,run,read,pressStart,idle,
  phone,threads,episode,track,enter,won}
}

await mkdir(base,{recursive:true})
for(const name of names)assert(Object.hasOwn(shots,name),'Presa sconosciuta '+name)
const failed=[]
await studio(async({page,ctx})=>{
 for(const name of names){
  console.log('\nPresa • '+name)
  const shot=shots[name],folder=join(base,name)
  await mkdir(folder)
  const p=await page({checkpoint:checkpoint(shot)})
  const cdp=await ctx.newCDPSession(p)
  const a=controls(p,cdp,folder)
  try{
   assert.equal(await p.locator('#startLabel').textContent(),'Continua')
   await soundOn(p)
   await a.hit('start');await a.visible('#hud')
   // Registra dialoghi ed effetti su una presa dedicata. Prima si carica
   // Pelagie, lo stesso banco usato dai tasti del trio di bordo.
   await a.hit('phone');await a.hit('settings')
   await p.locator('[data-volume=musicVolume]').press('Home')
   assert.equal((await a.read()).music,0)
   if(shot.title){
    await a.hit('confirmHome');await a.hit('home')
    await a.visible('#menu')
    await a.wait(1550)
   }else{
    await a.hit('phone');await a.hit('close')
    await a.look(shot.yaw||0,shot.pitch??.16,420)
    if(shot.track!=null)await a.track(shot.track)
    await shot.before?.(a)
    await a.step(t=>watchShot().time>=t&&document.querySelector('#snack').hidden&&!watchShot().speaking,LINOSA+3.5,11500)
    await a.wait(230)
   }
   await a.start()
   await shot.play(a)
   await a.finish()
  }catch(err){
   console.error(await a.read().catch(()=>({})))
   await a.abort()
   if(stills||err.message!=='Discontinuità nella registrazione audio')throw err
   // Una presa scartata non può finire nel montaggio. Il resto della
   // sessione prosegue e al termine il comando segnala le scene da rifare.
   await rename(folder,folder+'-scarto-'+Date.now())
   failed.push(name)
  }finally{await p.close()}
 }
})
assert(!failed.length,'Da registrare nuovamente • '+failed.join(' '))
