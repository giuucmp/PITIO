// Scena di Piazza Brignone in Edge con i modelli, il filtro e la camera del gioco.
// Richiede Vite locale. Le pose iniziali sono preparate dal test.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root='http://127.0.0.1:5277/test-clienti'
const out='output/playwright/fumio-v2'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 // Le pagine sintetiche di Edge non aprono la connessione HMR di Vite.
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5277\/\?token=/,()=>{})
 await page.route(root,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="screen"></canvas>'}))
 await page.goto(root)
 await page.evaluate(async()=>{
  await import('/src/style.css')
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {LAMPEDUSA}=await import('/src/game.js')
  await Promise.all([loadModels(),document.fonts.load('bold 44px "Barlow Condensed"'),document.fonts.load('36px Anton')])
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#screen'),preserveDrawingBuffer:true})
  const gl=renderer.getContext(),draw=video(renderer),view=playfield()
  window.grazie=index=>{
   const g=new Game(levels)
   g.s.time=LAMPEDUSA
   g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
   g.arrive()
   g.s.time+=((7-index)%6)*60
   g.newContract()
   const {id,x,z,label}=g.clients[index]
   let o=g.offer(id)
   g.s.active=o.request.hero
   Object.assign(g.player,{x:x-.23,z:z+1.56})
   const pose={yaw:Math.atan2(.23,1.56),pitch:.19}
   const still=t=>view(innerWidth/innerHeight,g.s.time+t,g,false,0,pose,false,1.25)
   still(0)
   while(o.request.need){
    if(g.trade(o.max,o.quote).kind!=='counter')throw Error('Manca una controfferta')
    o=g.offer(id)
   }
   if(g.trade(o.request.first,o.quote).kind!=='sold'||!g.s.deals[0].extra)throw Error('Manca il premio')
   let frame
   for(let j=0;j<=36;j++)frame=still(j/60)
   const buyers=[]
   frame.scene.traverse(o=>{if(o.buyer)buyers.push(o.buyer)})
   const person=buyers[index]
   const joint=s=>person.getObjectByName(person.children[0].name+'_'+s)
   const hand=joint('avambraccioL').localToWorld(new T.Vector3(.024,-.301,.089))
   const local=joint('busto').worldToLocal(hand)
   draw(frame,g.s.time+.6,.76)
   return {label,hand:local.toArray().map(n=>n.toFixed(2)).join(',')}
  }
  let game,clock
  window.marketFrame=(name)=>{
   const w=innerWidth,h=innerHeight
   renderer.setSize(w*2,h*2,false)
   if(name==='ingresso'){
    game=new Game(levels)
    game.s.time=clock=LAMPEDUSA
    game.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
    game.arrive()
   }
   const index=['pepe','rifiuto','attesa','ritorno'].includes(name)?3:1
   const item=game.clients[index]
   if(index===3)game.s.active='barbara'
   if(name!=='ingresso')Object.assign(game.player,{x:item.x-.91,z:item.z+1.50})
   const photo=name==='foto'
   const {x,z}=game.player
   if(name==='presa'){
    if(game.trade(67).kind!=='counter'||game.trade(56).kind!=='sold')throw Error('Vendita di Sergio')
   }
   if(name==='rifiuto'&&game.trade(90).kind!=='rejected')throw Error('Rifiuto di Pepè')
   if(name==='ritorno')clock+=22
   const steps=name==='attesa'?108:name==='fermo'?0:20
   const angle=photo?{yaw:Math.atan2(item.x-x,z-item.z),pitch:.11}:{yaw:0,pitch:.175}
   const before=JSON.stringify({...game.s,time:0})
   let frame
   for(let i=0;i<=steps;i++){
    if(i)clock+=1/30
    game.s.time=clock
    frame=view(w/h,clock,game,false,0,angle,false,photo?1:0)
   }
   if(game.s.time!==clock||JSON.stringify({...game.s,time:0})!==before)throw Error('Il disegno ha cambiato lo stato del gioco')
   draw(frame,clock,.76)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL')
   const buyers=[]
   frame.scene.traverse(o=>{if(o.buyer)buyers.push(o)})
   const root=buyers[index]
   const marker=root.children.find(c=>c.isSprite)
   const left=root.buyer.getObjectByName(root.buyer.children[0].name+'_avambraccioL')
   const paper=left.children.find(c=>c.isMesh&&c.material.map&&c.visible)
   const eye=marker.getWorldPosition(new T.Vector3()).applyMatrix4(frame.camera.matrixWorldInverse)
   const height=marker.scale.y*h/(-2*eye.z*Math.tan(frame.camera.fov*Math.PI/360))
   const center=(eye.applyMatrix4(frame.camera.projectionMatrix).x+1)*w/2
   const width=height*marker.scale.x/marker.scale.y
   return {count:buyers.length,visible:marker.visible,ratio:marker.scale.x/marker.scale.y,height,
    left:center-marker.center.x*width,right:center+(1-marker.center.x)*width,
    ticket:!!paper,texture:marker.material.map.uuid,version:marker.material.map.version,
    wait:game.offer(item.id).wait,maps:renderer.info.memory.textures}
  }
 })
 for(const [w,h] of [[844,390],[390,844]]){
  await page.setViewportSize({width:w,height:h})
  await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[w,h])
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const frames={}
  for(const name of ['ingresso','sergio','fermo','foto','presa','pepe','rifiuto','attesa','ritorno']){
   const frame=frames[name]=await page.evaluate(name=>marketFrame(name),name)
   assert.equal(frame.count,6)
   if(name!=='fermo'){
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    await page.screenshot({path:out+'/piazza-'+w+'-'+name+'.png'})
   }
  }
  assert.equal(frames.sergio.visible,true)
  for(const name of ['ingresso','sergio','presa','pepe','rifiuto','attesa','ritorno']){
   assert.ok(frames[name].visible&&frames[name].left>=4&&frames[name].right<=w-4,
    name+' ritagliato sullo schermo da '+w+' pixel')
  }
  assert.ok(frames.sergio.ratio>2,'Manca il contrassegno della richiesta')
  assert.ok(frames.sergio.height>32&&frames.sergio.height<62,'Segnale illeggibile o sovradimensionato')
  assert.equal(frames.sergio.ticket,true,'Manca il biglietto di Sergio')
  assert.equal(frames.pepe.ticket,true,'Manca il biglietto del Passaparola')
  assert.equal(frames.attesa.ticket,false,'Un cliente in pausa continua a proporre una richiesta')
  assert.equal(frames.attesa.wait,21)
  assert.equal(frames.ritorno.wait,0)
  assert.equal(frames.ritorno.ticket,true,'Rientra Pepè ma il biglietto non torna')
  assert.equal(frames.foto.visible,false)
  assert.equal(frames.foto.ticket,true,'La fotocamera ha tolto anche il biglietto in mano')
  assert.equal(frames.fermo.version,frames.sergio.version,'Ridisegno durante la pausa')
  assert.equal(frames.presa.texture,frames.sergio.texture,'La risposta crea una seconda texture')
  assert.ok(frames.presa.version>frames.sergio.version)
  assert.equal(frames.rifiuto.texture,frames.attesa.texture)
  assert.equal(frames.ritorno.texture,frames.pepe.texture)
  assert.ok(frames.attesa.version>frames.rifiuto.version)
  console.log('Edge • '+w+'×'+h+' • Sei clienti, invito, risposte, attesa, foto e riuso texture OK')
 }
 const gestures=new Set()
 for(let i=0;i<6;i++){
  const pose=await page.evaluate(i=>grazie(i),i)
  gestures.add(pose.hand)
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  await page.screenshot({path:out+'/saluto-'+pose.label+'.png'})
 }
 assert.equal(gestures.size,6,'I ringraziamenti dei clienti sono tutti uguali')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
