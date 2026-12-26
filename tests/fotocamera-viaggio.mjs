// Una sola partita in Edge dal salvataggio a Linosa (8 pezzi) all'esito.
// Il pilota legge posizione e orientamento. Dopo la partenza usa soltanto
// joystick, trascinamenti e tocchi. Vite su 127.0.0.1:5278. Con --completo
// cerca tutti i soggetti, con le ronde attive e i diversivi della squadra.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {subjects} from '../src/fotocamera-obiettivi.js'
import {poses} from './fotocamera-posizioni.js'

const full=process.argv.includes('--completo'),portrait=process.argv.includes('--verticale')
const out='output/playwright/fotocamera/viaggio'+(full?'-completo':'')+(portrait?'-verticale':'')
const origin='http://127.0.0.1:5278/'
await mkdir(out,{recursive:true})
const game=new Game(levels)
game.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
game.s.foundBy=Object.fromEntries(game.s.pieces.map(id=>[id,game.s.active]))
game.s.time=LINOSA;game.arrive()
const browser=await chromium.launch({channel:'msedge',headless:true})
const viewport=portrait?{width:390,height:844}:{width:844,height:390}
const p=await browser.newPage({viewport,deviceScaleFactor:full?1.25:1.75,hasTouch:true,isMobile:true,acceptDownloads:true})
const failures=[],trace=[]
// Il lato dei cassoni lascia un corridoio libero dietro i furgoni.
const lane={pelagie:[-8.21,9.43,1,1],agrumi:[-24.21,11.06,1,1]}
p.setDefaultTimeout(7500)
p.on('pageerror',e=>failures.push(e.message))
p.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
await p.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
await p.route('**/src/main.js*',async request=>{
 const response=await request.fetch()
 await request.fulfill({response,body:await response.text()+`
  globalThis.walkCamera=()=>{
   const {game:g,view}=state,p=g.player
   return {x:p.x,z:p.z,level:p.level,yaw:view.yaw,pitch:view.pitch,zoom:lens.zoom,
    active:lens.active,at:g.near()?.id,time:g.s.time,phase:g.s.phase,score:g.score,sensitivity:view.zoom||1,
    hero:p.id,light:g.s.light,ready:g.s.heroes.filter(h=>!h.cd).map(h=>h.id),
    danger:g.s.enemies.find(e=>e.level===p.level&&e.alert===g.s.heat&&!e.diverted)?.kind,
    badge:lens.badge(),count:g.s.pieces.length,heat:g.s.heat,playing:g.playing}
  }
 `})
})
await p.addInitScript(saved=>{
 localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
 localStorage.setItem('pitio.mute','true')
},game.save)
const read=()=>p.evaluate(()=>walkCamera())
const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const lens=id=>p.locator('[data-fc="'+id+'"]:visible').first().tap()
const cdp=await p.context().newCDPSession(p)
const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const image=name=>p.screenshot({path:out+'/'+name+'.png'})
const checkpoint=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pitio.checkpoint')))
async function open(){
 await tap('phone');await tap('camera')
 await p.locator('#hud.shooting #joy:visible').waitFor()
 assert.ok((await read()).active)
}
async function close(){
 await lens('exit')
 await p.locator('#hud:not(.shooting) #joy:visible').waitFor()
 const pos=await read()
 assert.ok(!pos.active&&pos.zoom===1&&pos.pitch>=-.36&&pos.pitch<=.52)
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
let travel=0,diversions=0
async function distract(pos){
 const choices=pos.danger==='cane'?['kate']:pos.danger==='camera'?['miky','kate']:['barbara','miky','kate']
 const who=choices.find(id=>pos.ready.includes(id))
 if(!who)return false
 await touch('touchEnd')
 if(pos.active)await close()
 if(pos.hero!==who){
  await tap('phone');await tap('crew');await tap('call:'+who)
 }
 await tap('power')
 diversions++
 if(pos.active)await open()
 return true
}
async function cover(who){
 const pos=await read()
 if(!pos.ready.includes(who))await p.waitForFunction(id=>walkCamera().ready.includes(id),who,{timeout:56000})
 await close()
 if(pos.hero!==who){await tap('phone');await tap('crew');await tap('call:'+who)}
 await tap('power');diversions++
 await open()
}
async function walk(target){
 const initial=await read(),nav=game.nav[initial.level]
 const rect=await p.locator('#joy').boundingBox()
 const centre={id:1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}
 const begin=Date.now()
 let pos=initial
 await touch('touchStart',centre)
 try{
  while(target.id?pos.at!==target.id:distance(pos,target)>.22){
   assert.ok(pos.playing&&Date.now()-begin<(full?65000:22000),'Cammino interrotto verso '+JSON.stringify(target))
   if(full&&pos.heat>33&&pos.danger&&await distract(pos)){
    await touch('touchStart',centre)
    pos=await read()
    continue
   }
   const goal=nav.clear(pos,target,.3)?target:nav.path(pos,target).find(a=>nav.clear(pos,a,.29))
   assert.ok(goal,'Percorso non disponibile')
   const d=distance(pos,goal)||1,r=rect.width*.35*Math.min(1,d/.62)
   const dx=(goal.x-pos.x)/d,dz=(goal.z-pos.z)/d,c=Math.cos(pos.yaw),s=Math.sin(pos.yaw)
   await touch('touchMove',{id:1,x:centre.x+r*(dx*c+dz*s),y:centre.y+r*(dz*c-dx*s)})
   await p.waitForTimeout(42)
   const next=await read()
   if(initial.active)travel+=distance(pos,next)
   pos=next
  }
 }finally{await touch('touchEnd')}
}
async function stairs(id){
 const target=objects[id]
 await walk(target)
 if((await read()).active)await close()
 await tap('interact')
 await p.waitForFunction(level=>walkCamera().level===level,target.to)
 assert.equal((await read()).level,target.to)
}
async function lookAt([x,y,z],zoom){
 await lens('zoom:1')
 await p.waitForFunction(()=>walkCamera().sensitivity===1)
 const pos=await read()
 const yaw=Math.atan2(x-pos.x,pos.z-z)-pos.yaw
 const pitch=Math.atan2(1.6-y,Math.hypot(x-pos.x,z-pos.z))-pos.pitch
 const side=Math.min(viewport.height,viewport.width)
 const dx=Math.atan2(Math.sin(yaw),Math.cos(yaw))*side*.6/Math.PI
 const dy=pitch*side/1.45
 const from={id:1,x:viewport.width/2-dx/2,y:viewport.height/2-dy/2}
 await touch('touchStart',from)
 await touch('touchMove',{id:1,x:from.x+dx,y:from.y+dy})
 await touch('touchEnd')
 if(zoom!==1)await lens('zoom:'+zoom)
}
async function capture(id,zoom=1,index=0){
 const target=subjects.find(s=>s.id===id)
 await lookAt(target?.spots[index]??[0,1.3,25],zoom)
 if(target){
  const ready=p.locator('.fc-mark.is-ready').filter({hasText:target.title})
  if(full)for(const step of [.68,-.68,1.1]){
   try{await ready.waitFor({timeout:750});break}catch{}
   const [x,z]=lane[id]||poses[id]
   if(game.nav[target.level].open(x+step,z))await walk({x:x+step,z})
   await lookAt(target.spots[index],zoom)
  }
  await ready.waitFor()
 }
 else await p.locator('.fc-mark:not(.is-ready)').waitFor()
 await image(id)
 await lens('shutter')
 await p.waitForFunction(n=>Number(document.querySelector('.fc-gallery b')?.textContent)===n,trace.length+1)
 const {level,time,heat,score,count}=await read()
 trace.push({id,level,time,heat,score,count})
 console.log(id,levels[level].name,Math.round(time)+' s',Math.round(heat)+'% allerta',score+' pt')
 assert.equal(count,8)
 assert.equal(score,400)
}
async function hunt(...ids){
 for(const id of ids){
  const [x,z,zoom,index]=lane[id]||poses[id]
  await walk({x,z})
  if(id==='gelo'){await close();await tap('light');await open()}
  await capture(id,zoom,index)
  if(id==='gelo'){await close();await tap('light');await open()}
  const stamped=Number((await p.locator('.fc-album small').textContent()).split('/')[0])
  assert.equal(stamped,trace.length,'Timbro assente · '+id)
 }
}
try{
 await p.goto(origin)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 await tap('start')
 await open()
 if(full){
  await hunt('oblo','linosa','arancine','piano')
  await stairs('down');await open()
  await hunt('targa')
  await walk({x:0,z:9.45})
  await hunt('pelagie','agrumi')
  await walk({x:-34,z:10.46})
  await cover('miky')
  await hunt('gelo')
  await walk({x:-34,z:10.46})
  await walk({x:0,z:9.45})
  await stairs('cab1');await stairs('up');await open()
  await hunt('camini','scialuppa','faro','plancia')
 }else{
  await lens('album');await lens('clue:oblo')
  await capture('oblo',2)
  await stairs('down')
  await open()
  await walk({x:.25,z:-3.7})
  await capture('targa',3)
  await stairs('cab1')
  await stairs('up')
  await open()
  await walk({x:-2.8,z:10.17})
  await capture('camini')
  await capture('linosa-libera')
 }
 await close()
 assert.ok(travel>20,'Movimento assente nel mirino')
 assert.deepEqual(await checkpoint(),game.save)
 for(const cmd of ['phone','depart','sail:lampedusa'])await tap(cmd)
 await p.locator('#film:visible').waitFor()
 await p.locator('#hud:visible').waitFor({timeout:15000})
 const landed=await checkpoint()
 assert.equal(landed.time,LAMPEDUSA)
 await open()
 if(full)await hunt('rosa','fontana','fermata','autobus','ceramiche','torre')
 else await capture('fontana',2)
 assert.equal((await read()).badge,'Occhio di mare')
 await lens('album')
 await image('album')
 await lens('reward')
 const [file]=await Promise.all([p.waitForEvent('download'),p.locator('.fc-save:visible').tap()])
 await file.saveAs(out+'/ricordo.png')
 if(!full){
  await lens('choose')
  for(const i of [4,2,1,0])await lens('pick:'+i)
  await image('scelta')
  await lens('compose')
  const [custom]=await Promise.all([p.waitForEvent('download'),p.locator('.fc-save:visible').tap()])
  await custom.saveAs(out+'/ricordo-libero.png')
 }
 await lens('back');await lens('gallery')
 await image('galleria')
 await close()
 assert.deepEqual(await checkpoint(),landed)
 for(const cmd of ['phone','market','confirmFinish','finish'])await tap(cmd)
 await p.locator('.ocPhoto').filter({hasText:'Occhio di mare'}).waitFor()
 await p.waitForTimeout(1000)
 await image('esito')
 assert.equal((await read()).score,400)
 assert.deepEqual(failures,[])
 await writeFile(out+'/percorso.json',JSON.stringify({metresInCamera:Math.round(travel*10)/10,diversions,trace},null,2))
 console.log('Edge • '+Math.round(travel)+' m nel mirino, tre cambi di ponte, sbarco a otto pezzi e '+trace.length+' scatti nella stessa partita')
}catch(error){
 await image('errore').catch(()=>{})
 console.error(await read().catch(()=>null))
 throw error
}finally{await browser.close()}
