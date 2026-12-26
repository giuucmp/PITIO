// Vite 5194, poi node tests/passeggeri.mjs [cartella] [inquadrature separate da virgola]
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {BUS_ARRIVAL} from '../src/bus.js'

const [out='/tmp/pitio-passeggeri',filter='']=process.argv.slice(2)
const shots=[
 // secondi dall'arrivo, camera, bersaglio, campo verticale
 ['attraversamento',-8,[-11.3,1.63,-23.1],[-13.55,1.1,-28.3],39],
 ['arrivo',-3.38,[-3.72,1.38,-19.58],[-7.56,1.19,-25.23],43],
 ['attesa',1.64,[-1.98,1.59,-21.21],[-4.82,1.2,-25.93],39],
 ['interno',4.18,[-10.34,1.5,-21.6],[-8.75,1.2,-25.42],40],
 ['uscita',4.71,[-10.34,1.5,-21.6],[-8.75,1.2,-25.42],40],
 ['gradino',5.11,[-9.94,1.24,-22.3],[-8.81,1.03,-25.32],42],
 ['capolinea',5.29,[-9.58,1.32,-19.39],[-7.58,1.34,-25.58],45],
 ['insieme',5.44,[-5.34,1.41,-18.72],[-7.13,1.27,-25.27],41],
 ['verso-casa',6.81,[-11.7,1.55,-21.12],[-10.6,1.04,-24.86],39],
 ['salita',7.54,[-2.64,1.49,-21.89],[-4.67,1.03,-25.29],41],
 ['entrata',7.82,[-2.64,1.49,-21.89],[-4.67,1.03,-25.29],41],
 ['interno-entrata',8.05,[-5.65,1.41,-22.14],[-4.53,1.15,-25.29],42],
 ['isolato',12,[-10.63,1.55,-23.89],[-13.21,1.03,-29.97],34],
 ['chiusura',14,[-4.81,1.34,-19.57],[-7.31,1.24,-25.35],42]
]
const url=process.env.URL||'http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 await mkdir(out,{recursive:true})
 const page=await browser.newPage({viewport:{width:1366,height:768},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><body style="margin:0"><canvas></canvas></body>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {passeggeri}=await import('/src/passeggeri.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load()])
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  const draw=video(renderer),game=new Game(levels),view=playfield()
  game.s.phase='market'
  window.shoulder=(t,low,mode='',compare='')=>{
   game.regroup(3)
   const [x,z,yaw]=({
    lontano:[-5.86,-9.6,-.08],verticale:[-10.12,-22.08,.066],zaino:[-5.29,-22.46,-.05]
   })[mode]||[-6.66,-21.74,-.204]
   Object.assign(game.player,{x,z})
   renderer.setSize(innerWidth,innerHeight)
   let frame
   for(let i=40;i>=0;i--){
    game.s.time=t-i/30
    frame=view(innerWidth/innerHeight,game.s.time,game,false,0,{yaw,pitch:.046},low)
   }
   const group=frame.scene.getObjectByName('passeggeri')
   const count=group.children.length
   const visible=group.visible
   function budget(){
    renderer.info.reset()
    draw(frame,t,.76)
    const {calls,triangles}=renderer.info.render
    return {calls,triangles}
   }
   if(compare){
    const body=group.children.find(a=>a.children[0].name===compare)
    if(!body)throw Error('Manca il passeggero da confrontare a '+t)
    const gl=renderer.getContext()
    function sample(visible){
     body.visible=visible
     budget()
     const pixels=new Uint8Array(innerWidth*innerHeight*4)
     gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     return pixels
    }
    const a=sample(false),b=sample(true)
    let changes=0
    for(let i=0;i<a.length;i+=4){
     if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>2)changes++
    }
    return changes
   }
   renderer.info.autoReset=false
   group.visible=false
   const off=budget()
   group.visible=visible
   const on=budget()
   renderer.info.autoReset=true
   return {count,calls:on.calls-off.calls,triangles:on.triangles-off.triangles}
  }
  const group=new T.Group(),update=passeggeri(group)
  window.shot=([t,eye,target,fov])=>{
   renderer.setSize(innerWidth,innerHeight)
   game.regroup(3,eye[0],eye[2])
   game.s.time=t
   const frame=view(innerWidth/innerHeight,t,game,false)
   const {scene,camera}=frame
   camera.position.set(...eye)
   camera.lookAt(...target)
   camera.fov=fov
   camera.updateProjectionMatrix()
   // La macchina da presa della prova può avere un campo diverso da
   // quella del giocatore. Applica il culling alla nuova inquadratura.
   scene.traverse(o=>{
    if(o.pose||o.tick||o.name==='passeggeri'||o.isSprite||o.geometry?.type==='RingGeometry')o.visible=false
   })
   scene.add(group)
   for(let i=40;i>=0;i--)update(t-i/30,camera,false)
   draw(frame,t,.76)
   group.removeFromParent()
   return group.children.map(c=>[c.children[0].name,...c.position.toArray().map(n=>n.toFixed(2))])
  }
 })
 if(!filter||filter.split(',').includes('gioco')){
  for(const [t,low] of [[2820,false],[2900,true],[BUS_ARRIVAL+5.33,false],[BUS_ARRIVAL+5.33,true]]){
   const diff=await page.evaluate(([t,low])=>window.shoulder(t,low),[t,low])
   console.log('gioco',t,low,diff)
   if(t<BUS_ARRIVAL)assert.deepEqual(diff,{count:0,calls:0,triangles:0})
   else{
    assert.equal(diff.count,2)
    assert.ok(diff.calls>0&&diff.calls<=12)
    await page.screenshot({path:join(out,low?'gioco-mobile.png':'gioco.png')})
   }
  }
  const far=await page.evaluate(t=>window.shoulder(t,true,'lontano'),BUS_ARRIVAL+5.33)
  console.log('lontano',far)
  assert.equal(far.count,2)
  assert.ok(far.calls>0&&far.calls<=6)
  // Sulle due estremità di ciascun percorso l'attore è già presente,
  // ma deve risultare coperto dall'isolato o dalla fiancata. Controllo
  // positivo agli istanti in cui attraversa la porta.
  for(const [dt,id,visible] of [[-29.72,'civile5'],[32.13,'civile2'],[2.86,'civile2'],[9.53,'civile5'],
     [4.95,'civile2',true],[7.93,'civile5',true]]){
   const delta=await page.evaluate(([t,id])=>window.shoulder(t,true,'',id),[BUS_ARRIVAL+dt,id])
   assert.ok(visible?delta>100:delta===0,'variazione di '+delta+' pixel a '+dt)
  }
  await page.setViewportSize({width:390,height:844})
  for(const [mode,dt] of [['verticale',5.09],['zaino',7.72]]){
   const portrait=await page.evaluate(([t,m])=>window.shoulder(t,true,m),[BUS_ARRIVAL+dt,mode])
   assert.ok(portrait.calls>0)
   await page.screenshot({path:join(out,mode+'.png')})
  }
  await page.setViewportSize({width:1366,height:768})
 }
 for(const [name,dt,...args] of shots){
  if(filter&&!filter.split(',').includes(name))continue
  const actors=await page.evaluate(a=>window.shot(a),[BUS_ARRIVAL+dt,...args])
  console.log(name,actors)
  await page.screenshot({path:join(out,name+'.png')})
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
}
