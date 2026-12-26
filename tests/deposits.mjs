import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const out='output/playwright/depositi'
const url=process.env.URL||'http://127.0.0.1:5194'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.route(url+'/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><body style="margin:0"><canvas></canvas></body>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {objects}=await import('/src/world.js')
  const {LINOSA}=await import('/src/game.js')
  await loadModels()
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
  const screen=video(renderer),frame=playfield()
  let game
  window.check=(id,stage,detail=false)=>{
   const it=objects[id]
   game=new Game(levels)
   const {x,z,level}=it
   const dir=({p11:Math.PI,p12:Math.PI,p13:2.55,p14:Math.PI,p15:-.63})[id]||0
   const dx=Math.sin(dir),dz=Math.cos(dir)
   const x0=x+dx*1.63,z0=z+dz*1.63
   game.regroup(level,x0,z0)
   game.s.enemies=[]
   for(const h of game.s.heroes)if(h!==game.player)h.level=(level+1)%3
   game.s.time=stage==='locked'?LINOSA-200:LINOSA+110
   if(it.dark)game.s.light=true
   if(stage==='taken')game.s.pieces=[id]
   renderer.setSize(innerWidth,innerHeight)
   const shot=frame(innerWidth/innerHeight,game.s.time,game,false,0,{yaw:-dir,pitch:.4})
   const obj=shot.scene.getObjectByName('Ripiano '+id).parent
   if(detail){
    shot.camera.position.set(x+dx*1.94+dz*.47,.982,z+dz*1.94-dx*.47)
    shot.camera.lookAt(x,.52,z);shot.camera.fov=39;shot.camera.updateProjectionMatrix()
    shot.scene.traverse(a=>{if(a.children[0]?.name==='giuseppe')a.visible=false})
   }
   screen(shot,game.s.time,.76)
   const lid=obj.children[0].children.find(o=>o.name.startsWith('coperchio_'))
   return {id,selected:game.near()?.id,visible:obj.parcel.visible&&obj.visible,
    glow:obj.shine.visible&&obj.visible,angle:lid?.rotation.x,action:game.interaction().kind}
  }
 })
 for(let i=1;i<=15;i++){
  const id='p'+i
  for(const stage of i>10?['locked','open','taken']:['open','taken']){
   const state=await page.evaluate(([id,s])=>window.check(id,s),[id,stage])
   assert.equal(state.visible,stage==='open',JSON.stringify(state))
   assert.equal(state.glow,state.visible)
   if(i>10){
    assert.equal(state.angle===0,stage==='locked')
    if(stage==='locked')assert.equal(state.action,'later',JSON.stringify(state))
   }
   if(i>10||[1,6,7,9].includes(i)){
    await page.screenshot({path:out+'/'+id+'-'+stage+'.png'})
    if(i>10&&stage!=='taken'){
     await page.evaluate(([id,s])=>window.check(id,s,true),[id,stage])
     await page.screenshot({path:out+'/'+id+'-'+stage+'-detail.png'})
    }
   }
  }
 }
 assert.deepEqual(errors,[])
 console.log('Edge • visibilità di 15 pezzi, 5 custodie e 15 depositi vuoti verificata')
}finally{await browser.close()}
