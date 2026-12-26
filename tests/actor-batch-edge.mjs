// Vite locale. Confronta gli stessi fotogrammi con e senza aggregazione.
// URL=http://127.0.0.1:5194 OUT=/tmp/cast node tests/actor-batch-edge.mjs
// BEFORE_URL facoltativo per confrontare due copie separate del gioco.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.env.OUT,url=process.env.URL||'http://127.0.0.1:5194'
const samples=[
 ['prologo-molo',-1,0,0,5.9],['prologo-barbara',-1,0,0,8.5],['chiave',-1,0,0,11.3],
 ['vassoio',-1,0,0,16.3],['ulefone',-1,0,0,21.5],['cane',-1,0,0,26.6],
 ['cane-abbaia',-1,0,0,30.5],['imbarco',-1,0,0,37],['presa',-1,0,0,41.6],
 ['carrello',-1,0,0,51.7],['corridoio',-1,0,0,55.2],['partenza',-1,0,0,58],
 ['cabina',0,0,0,240],['buio',0,-36.4,5.75,280,Math.PI,.225],
 ['torcia',0,-36.4,5.75,281,Math.PI,.225,'light'],
 ['infrarossi',0,-36.4,5.75,284,Math.PI,.225,'ir'],
 ['bagno',0,-8.8,-7.54,321.3,0,.175,'wc'],['bagno-fuga',0,-8.8,-7.54,323.4,0,.175,'wc'],
 ['bagno-finale',0,-8.8,-7.54,328.95,0,.175,'wc'],['garage',1,0,6,784],['garage-torcia',1,0,6,785,0,.175,'light'],
 ['deposito',1,52,-3.15,801,0,.24,'light'],['scala',1,43,3.8,847,0,.22,'climb'],
 ['cella-frigo',1,-52,1,1900,Math.PI,.17,'light'],['notte',2,0,6,240],
 ['sole',2,0,6,1915],['cammino',2,-30,-5,2010,1.3,.1,'move'],
 ['piazza',3,.5,4,2891],['piazza-leggera',3,.5,4,2891,0,.175,'low'],
 ['piazza-nord',3,-3,-5,2900,-.4,.15],['piazza-sud',3,1,-9,2910,Math.PI,.17],
 ['piazza-cliente',3,-5.24,-10.5,2930,.42,.154],['piazza-furtivo',3,2,4,2940,-1.34,.1,'sneak'],
 ['kate-lancio',3,.5,4,2970,0,.18,'throw'],['kate-dopo',3,.5,4,2971,0,.18,'thrown'],
 ['petrusa',-2,0,0,.52],['petrusa-kate',-2,0,0,1.91]
]
if(out)for(const dir of ['prima','dopo'])await mkdir(out+'/'+dir,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[],rows=[]
async function setup(before){
 const src=new URL('/tests/cast.html',before?(process.env.BEFORE_URL||url):url).href
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 if(before&&!process.env.BEFORE_URL)await page.route('**/src/actor-batch.js*',r=>r.fulfill({
  contentType:'text/javascript',body:'export function batchActor(){}'
 }))
 await page.route(src,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 await page.goto(src)
 await page.evaluate(async()=>{
  const {T,loadModels,Game,levels,playfield,jail,cinema,video}=await import('/tests/view.js')
  const {objects}=await import('/src/world.js')
  await Promise.all([loadModels(),document.fonts.load('bold 56px "Barlow Condensed"'),document.fonts.ready])
  const canvas=document.querySelector('#screen')
  const r=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  r.info.autoReset=false
  const gl=r.getContext(),draw=video(r),game=new Game(levels),view=playfield(),intro=cinema(),cell=jail()
  let shadows=0,reflections=0,mirror,mirrorCamera
  const shadow=r.shadowMap.render.bind(r.shadowMap),render=r.render.bind(r)
  r.shadowMap.render=(...args)=>{
   const n=r.info.render.calls
   shadow(...args)
   shadows+=r.info.render.calls-n
  }
  r.render=(...args)=>{
   if(mirror&&r.getRenderTarget()===mirror.getRenderTarget()&&args[1]===mirrorCamera)reflections++
   render(...args)
  }
  // La risoluzione si adatta alla scena e all'orientamento. Leggiamo
  // una riga di texel della superficie realmente campionata dal mare.
  function reflection(){
   if(!reflections)return null
   const target=mirror.getRenderTarget(),{width,height,texture}=target
   if(mirror.material.uniforms.tDiffuse.value!==texture)throw Error('Riflesso non collegato al mare')
   const row=texture.type===T.HalfFloatType?new Uint16Array(width*4):new Uint8Array(width*4)
   r.readRenderTargetPixels(target,0,Math.floor(height/2),width,1,row)
   const rgb=[0,0,0]
   for(let i=0;i<row.length;i+=4)for(let j=0;j<3;j++)rgb[j]+=row[i+j]
   return {width,height,rgb}
  }
  // Precarica tutti i livelli e attendi le immagini dei quadri prima di
  // confrontare i fotogrammi. La cache non deve cambiare la scena.
  const manager=T.DefaultLoadingManager
  let loading=false
  manager.onStart=()=>{loading=true}
  const done=new Promise(resolve=>manager.onLoad=resolve)
  for(const i of [0,1,2,3]){
   game.regroup(i,0,0);game.s.phase=i===3?'market':'ship'
   view(844/390,10+i,game,false,0,{yaw:0,pitch:.175})
  }
  if(loading)await done
  manager.onStart=manager.onLoad=undefined
  window.capture=([name,i,x,z,t,yaw=0,pitch=.175,mode])=>{
   const a=innerWidth/innerHeight
   r.setSize(innerWidth,innerHeight,false)
   let shot
   if(i===-1)shot=intro(a,t+3,'intro',t)
   else if(i===-2)shot=cell(a,t,name.endsWith('kate')?'kate':'giuseppe')
   else{
    game.s.active=mode?.startsWith('throw')?'kate':'giuseppe'
    game.regroup(i,x,z)
    game.s.phase=i===3?'market':'ship'
    game.s.light=mode==='light'
    game.s.wc=mode==='wc'?{hero:game.player.id,start:320}:null
    game.climbItem=mode==='climb'?objects.p6:null
    for(const h of game.s.heroes){h.moving=mode==='move';h.fx=0}
    game.player.fx=mode==='ir'?10:mode==='throw'?21.2:mode==='thrown'?20.2:0
    const frames=mode==='move'?12:1
    for(let n=0;n<frames;n++){
     game.s.time=t+n/30
     if(n)game.player.x+=.1
     shot=view(a,game.s.time,game,mode==='sneak',mode==='climb'?1.04:0,{yaw,pitch},mode==='low')
    }
   }
   r.info.reset();shadows=reflections=0
   mirror=shot.scene.getObjectByProperty('isReflector',true)
   mirrorCamera=mirror?.getReflectionCamera(shot.camera)
   draw(shot,t,.76)
   const water=reflection()
   if(gl.getError()!==gl.NO_ERROR)throw new Error('Errore WebGL '+name)
   return {png:canvas.toDataURL(),calls:r.info.render.calls,shadows,reflections,water,triangles:r.info.render.triangles}
  }
 })
 return page
}

async function compare(before){
 const canvas=document.querySelector('#screen')
 const image=await createImageBitmap(await(await fetch(before)).blob())
 const sample=document.createElement('canvas')
 sample.width=canvas.width;sample.height=canvas.height
 const ctx=sample.getContext('2d',{willReadFrequently:true})
 function pixels(source){
  ctx.drawImage(source,0,0)
  return ctx.getImageData(0,0,canvas.width,canvas.height).data
 }
 const a=pixels(image),b=pixels(canvas)
 image.close()
 let sum=0,changed=0
 for(let i=0;i<a.length;i+=4){
  const r=Math.abs(a[i]-b[i]),g=Math.abs(a[i+1]-b[i+1]),b2=Math.abs(a[i+2]-b[i+2])
  sum+=r+g+b2
  if(Math.max(r,g,b2)>32)changed++
 }
 const count=canvas.width*canvas.height
 return {mae:sum/(3*count),changed,pixels:count}
}

try{
 const before=await setup(true),after=await setup(false)
 for(const [width,height] of [[844,390],[390,844]]){
  for(const p of [before,after])await p.setViewportSize({width,height})
  for(const args of samples){
   const {png:base,...a}=await before.evaluate(a=>window.capture(a),args)
   const {png:result,...b}=await after.evaluate(a=>window.capture(a),args)
   const diff=await after.evaluate(compare,base)
   const name=width+'x'+height+'-'+args[0]
   if(out)for(const [dir,png] of [['prima',base],['dopo',result]]){
    await writeFile(out+'/'+dir+'/'+name+'.png',Buffer.from(png.split(',')[1],'base64'))
   }
   assert.ok(base.length>12000&&result.length>12000&&b.calls>2,name)
   assert.equal(a.reflections,b.reflections,name)
   // Un pezzo visibile fa disegnare il corpo intero. I triangoli esclusi
   // dal ritaglio della GPU aumentano leggermente, nessuno viene perso.
   assert.ok(b.triangles>=a.triangles&&b.triangles<=a.triangles*1.1,name+' geometria')
   assert.ok(diff.mae<.08&&diff.changed<diff.pixels*.002,name+' '+JSON.stringify(diff))
   if(['piazza','cabina','garage','imbarco'].includes(args[0])){
    assert.ok(b.calls<a.calls*.6&&b.shadows>0&&b.shadows<a.shadows*.5,name+' riduzione insufficiente')
   }
   rows.push({name,before:a,after:b,...diff})
  }
 }
 assert.deepEqual(errors,[])
 for(const orientation of ['844x390','390x844'])for(const pass of ['before','after']){
  const captures=rows.filter(row=>row.name.startsWith(orientation)).map(row=>row[pass].water).filter(Boolean)
  assert.ok(captures.length>1,'Riflesso marino assente '+orientation)
  assert.ok(captures.some(a=>captures.some(b=>a.width===b.width&&a.height===b.height&&
    a.rgb.some((v,i)=>v!==b.rgb[i]))),'Riflesso marino immobile '+orientation)
 }
 if(out)await writeFile(out+'/confronto.json',JSON.stringify({browser:browser.version(),rows},null,2))
 console.log('Edge',browser.version(),rows.length,'fotogrammi e',rows.reduce((n,r)=>n+r.after.reflections,0),
  'passate di riflesso. Scarto medio RGB',rows.reduce((n,r)=>n+r.mae,0)/rows.length)
}finally{await browser.close()}
