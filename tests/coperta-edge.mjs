// CONFRONTO=1 node tests/coperta-edge.mjs [cartella] [cabina,garage,sole] [verticale]
// Prova di regia ripetibile, senza cronometro, HUD o ciclo di animazione.
// Mantiene camera, ombre, occlusioni, postproduzione e densità della partita.
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const root='output/playwright/coperta-v2'
const [tag='verifica',filter='',vertical]=process.argv.slice(2)
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const folder=join(root,tag),selected=filter.split(',')
const viewport=vertical==='verticale'?{width:390,height:844}:{width:844,height:390}
const port=5298,url='http://127.0.0.1:'+port+'/'
// Ponte, giocatore X e Z, punto di mira X e Z, inclinazione, istante, luce.
const views={
 cabina:[0,0,0,0,-12,.175],carteggio:[0,.56,-1.34,-.6,-2.86,.24],
 cuccette:[0,1.58,1.34,4,-.54,.1],uscita:[0,0,0,0,8,.12],
 mattina:[0,0,0,0,-12,.175,2760],oblo:[0,2.38,-2.14,3.55,-4,.04],
 aurora:[0,2.38,-2.14,3.55,-4,.04,1935],
 bivio:[0,0,5.69,-8,6.6,.09],corridoio:[0,8,-3.7,7,10,.07],
 salone:[0,16,2,25,0,.165],bar:[0,47,-.6,50,-2.9,.13],
 piano:[0,-48,1,-50,-4,.09],buio:[0,-36.4,5.77,-36,9,.163],
 porta:[0,-38.41,1.43,-36.5,6,.086],salotto:[0,-32,-.1,-33,-4,.116],
 torcia:[0,-36.4,5.77,-36,9,.163,100,'torcia'],
 infrarossi:[0,-36.4,5.77,-36,9,.163,100,'ir'],
 garage:[1,0,6,0,-6,.126],corsia:[1,1,1,-8,0,.13],
 camion:[1,23,.4,28,-5,.1],rampa:[1,-46,-6,-55,-6,.12],
 frigo:[1,-51.5,2,-52,5,.06,2200,'torcia'],
 deposito:[1,49,-6,57,-6,.05,2140,'torcia'],magazzino:[1,43,-5.7,51,-6,.062],
 gelo:[1,-52,-2,-52,3,.123],ritorno:[1,-46,1.3,-50,1.4,.11],
 sole:[2,0,6,0,-6,.13],gommone:[2,-27,-7,-34,-3,.069],
 radar:[2,32,1,42,3.8,.038],faro:[2,-49,-.13,-54,-1.82,.025],
 plancia:[2,48,-3,54,-4.6,.032],passerella:[2,4,9,22,9,.092],
 alba:[2,0,6,0,-6,.13,2600],linosa:[2,-4,8,-3,14,.042,1965],
 ventola:[2,-17,1.3,-21,-1,.123],argani:[2,-36,1.27,-42,0,.052],
 manifesto:[2,8.63,-5,8.63,-3,.16],
 fumaiolo:[2,-13,4,-8,0,.037],rientro:[2,0,-6,0,6,.127]
}
const cases=Object.entries(views).filter(([name])=>!filter||selected.includes(name))
assert.ok(cases.length)
await mkdir(folder,{recursive:true})
const server=await createServer({configFile:false,cacheDir:join(root,'.vite'),
 server:{port,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'msedge',headless:true})
 const errors=[],metrics={}
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1.5})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;overflow:hidden"><canvas></canvas>'}))
 await page.goto(url)
 await page.evaluate(async compare=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load()])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const {info}=renderer,gl=renderer.getContext(),draw=video(renderer),game=new Game(levels),view=playfield()
  const checked=new Set()
  // Stessa navigazione del giocatore. Proviamo altezza di ginocchia,
  // sguardo e limite della camera lungo i passaggi in entrambe le direzioni.
  const passages=[
   [[0,-1.34,0,9.5],[0,-3.36,0,-10],[-7.5,-7.93,-7.5,7.8],[7.5,-8.25,7.5,7.8],
    [-11,7.5,11,7.5],[-25,3,-13.5,3],[-36.5,3.8,-36.5,7.11]],
   [[0,5.9,0,-10],[-14,0,14,0],[-55.5,-6,-45.5,-6],[43,-6.2,54.46,-6.2],[-52,-1,-52,5.2]],
   [[0,-11.6,0,11.6],[-4.3,1,4.3,1],[-49,-9.6,49,-9.6],[-49,9.6,49,9.6]]
  ]
  function clearance(deck,level){
   const solids=[deck]
   deck.parent.updateMatrixWorld(true)
   deck.parent.traverse(o=>{if(o.isMesh&&o.userData.safety)solids.push(o)})
   const nav=game.nav[level],ray=new T.Raycaster(),p=new T.Vector3(),q=new T.Vector3()
   for(const [x,z,u,v] of passages[level])for(const y of [.68,1.56,2.12]){
    p.set(x,y,z);q.set(u,y,v)
    if(!nav.open(x,z)||!nav.open(u,v)||!nav.clear(p,q,.29))throw Error('Percorso di controllo non navigabile '+[level,x,z,u,v])
    ray.far=p.distanceTo(q)
    for(const [from,to] of [[p,q],[q,p]]){
     ray.set(from,to.clone().sub(from).normalize())
     const [block]=ray.intersectObjects(solids)
     if(block)throw Error('Ingombro sul ponte '+level+' in '+block.point.toArray())
    }
   }
  }
  info.autoReset=false
  renderer.setPixelRatio(devicePixelRatio)
  renderer.setSize(innerWidth,innerHeight)
  window.take=async([level,x,z,tx,tz,pitch,t=100,light])=>{
   if(!game.nav[level].open(x,z))throw Error('Posizione di prova non accessibile '+[level,x,z])
   game.regroup(level,x,z)
   game.s.time=t;game.s.light=light==='torcia'
   game.player.fx=light==='ir'?7:0
   for(const h of game.s.heroes)if(h!==game.player)h.level=(level+1)%3
   const yaw=Math.atan2(tx-x,z-tz),aspect=innerWidth/innerHeight
   let frame,loaded
   T.DefaultLoadingManager.onStart=()=>{loaded=new Promise(done=>{T.DefaultLoadingManager.onLoad=done})}
   for(let j=7;j>=0;j--)frame=view(aspect,t-j*.17,game,false,0,{yaw,pitch})
   if(loaded)await loaded
   const deck=frame.scene.getObjectByName('Scena • '+levels[level].name)
   if(!checked.has(level)){clearance(deck,level);checked.add(level)}
   let meshes=0,triangles=0,texture=0,bytes=0
   const maps=new Set()
   deck.traverseVisible(o=>{
    if(!o.isMesh)return
    meshes++
    const g=o.geometry
    triangles+=(g.index?.count??g.attributes.position.count)/3*(o.count||1)
    for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
    bytes+=g.index?.array.byteLength??0
    const map=o.material.map
    if(map&&!maps.has(map)){
     maps.add(map)
     texture+=map.image.width*map.image.height*4*4/3
    }
   })
   info.reset()
   draw(frame,t,.76)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL')
   const buf=new Uint8Array(4*canvas.width*canvas.height)
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf)
   let luma=0
   for(let i=0;i<buf.length;i+=4)luma+=buf[i]*.21+buf[i+1]*.72+buf[i+2]*.07
   const measurement={meshes,triangles,geometryKiB:Math.round(bytes/1024),mapsKiB:Math.round(texture/1024),
    calls:info.render.calls,drawn:info.render.triangles,luma:Math.round(luma*400/buf.length)/100}
   if(compare){
    // Riproietta lo stesso istante interamente, anche nelle mappe d'ombra.
    const saved=[]
    deck.traverseVisible(o=>{
     if(!o.isMesh||o.onBeforeShadow===T.Object3D.prototype.onBeforeShadow)return
     saved.push([o,o.onBeforeRender,o.onBeforeShadow])
     o.onBeforeShadow=o.onBeforeRender=()=>{}
    })
    if(!saved.length)throw Error('Nessuna sezione da confrontare')
    if(frame.torch)frame.torch.shadow.needsUpdate=true
    info.reset();draw(frame,t,.76)
    const full=new Uint8Array(buf.length)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,full)
    for(const [o,render,shadow] of saved){o.onBeforeRender=render;o.onBeforeShadow=shadow}
    measurement.full=info.render.triangles
    measurement.changed=0
    for(let i=0;i<buf.length;i+=4){
     if(buf[i]!==full[i]||buf[i+1]!==full[i+1]||buf[i+2]!==full[i+2])measurement.changed++
    }
   }
   return measurement
  }
 },process.env.CONFRONTO==='1')
 for(const [name,args] of cases){
  const m=await page.evaluate(a=>window.take(a),args)
  assert.deepEqual(errors,[])
  assert.ok(m.triangles>1000&&m.luma>3&&m.luma<225,name+' non visibile')
  metrics[name]=m
  if(m.full)assert.equal(m.changed,0,'Il taglio dei lotti ha alterato '+name)
  console.log(name,JSON.stringify(m))
  await page.screenshot({path:join(folder,name+'.png')})
 }
 if(metrics.buio&&metrics.torcia)assert.ok(metrics.torcia.luma>metrics.buio.luma+3)
 if(metrics.buio&&metrics.infrarossi)assert.ok(metrics.infrarossi.luma>metrics.buio.luma+3)
 await writeFile(join(folder,'misure.json'),JSON.stringify(metrics,null,2))
 assert.deepEqual(errors,[])
}finally{
 await browser?.close()
 await server.close()
}
