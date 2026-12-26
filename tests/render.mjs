import {chromium} from 'playwright-core'
import fs from 'node:fs/promises'
const out='output/playwright'
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const p=await browser.newPage({viewport:{width:960,height:500},isMobile:true,hasTouch:true})
 p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,2000))})
 p.on('pageerror',e=>console.log(e))
 await p.route('http://127.0.0.1:5194/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><body style="margin:0"></body>'}))
 await p.goto('http://127.0.0.1:5194/')
 await p.evaluate(async()=>{
  document.body.innerHTML='<canvas id="sample"></canvas>'
  const {T,loadModels,Game,levels,playfield,jail,cinema,video}=await import('/tests/view.js')
  await loadModels()
  const r=new T.WebGLRenderer({canvas:document.querySelector('#sample'),preserveDrawingBuffer:true})
  r.setSize(innerWidth,innerHeight)
  const draw=video(r),game=new Game(levels),view=playfield(),intro=cinema(),cell=jail()
  window.renderSample=(i,x,z,time=0,yaw=0,pitch=.175,vision='')=>{
    game.regroup(Math.max(0,i),x,z);game.s.time=time;game.s.heroes.forEach((h,k)=>{h.x=x+[0,-1.7,1.5,-1][k];h.z=z+[0,-.7,.7,1.2][k];h.yaw=k*1.1})
    game.s.light=vision==='light'
    game.player.fx=vision==='ir'?10:0
    const a=innerWidth/innerHeight
    const scene=i===-1?intro(a,3,'intro',time):i===-2?cell(a,1):view(a,3,game,false,0,{yaw,pitch})
    draw(scene,3,.8)
  }
 })
 for(const [name,...args] of [
 ['tenebra',0,-36.4,5.75,0,Math.PI,.225],
 ['fascio',0,-36.4,5.75,0,Math.PI,.225,'light'],
 ['infrarosso',0,-36.4,5.75,0,Math.PI,.225,'ir'],
 ['deposito',1,52,-3.15,0,0,.24],
 ['depositoluce',1,52,-3.15,0,0,.24,'light'],
 ['cella',1,-52,1,1900,Math.PI,.17,'light'],
 ['porta',0,-38.1,1,0,Math.PI-.26,.1],
 ['ponte-spawn',2,0,6],
 ['garage-spawn',1,0,6],
 ['cabina',0,0,0],['garage',1,21,0],['sole',2,31,-1],['piazza',3,-3,-5,2900],['quadro',0,34,-8],['prigione',-2],['porto',-1,0,0,7],['kate',-1,0,0,17],['cane',-1,0,0,28],['barbara',-1,0,0,32],['sequestro',-1,0,0,39],['carrello',-1,0,0,51],['miky',-1,0,0,11],['giuseppe',-1,0,0,22]]){
  await p.evaluate(args=>window.renderSample(...args),args)
  await p.waitForTimeout(150)
  await p.evaluate(args=>window.renderSample(...args),args)
  await p.screenshot({path:out+'/'+name+'.png'})
 }
}finally{await browser.close()}
