// Prova di regia locale. URL seleziona il server Vite del progetto.
// OUT=/tmp/pitio-reazioni node tests/reactions.mjs produce anche i provini.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const edge=await chromium.launch({channel:'msedge',headless:true})
const folder=process.env.OUT
try{
 const page=await edge.newPage({viewport:{width:960,height:448},isMobile:true,hasTouch:true})
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 const route=new URL('/tests/reazioni.html',process.env.URL||'http://127.0.0.1:5194').href
 await page.route(route,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>'}))
 await page.goto(route)
 const result=await page.evaluate(async capture=>{
  const {T}=await import('/tests/view.js')
  const {actor,prop,loadModels}=await import('/src/graphics.js')
  const {reactions}=await import('/src/reactions.js')
  await loadModels()
  const check=(condition,message)=>{if(!condition)throw Error(message)}
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.31,2.31,1.12,-1.12,.01,44)
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true})
  renderer.setSize(1386,672)
  scene.background=new T.Color('#142637')
  scene.add(new T.HemisphereLight(0xfffaf3,0xa79ec1,1.61))
  for(const [color,power,x,y,z] of [[0xffdec4,2.26,-4,4,3],[0xc1ebff,3.54,2,2,-3]]){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  camera.position.set(0,1.634,8)
  camera.lookAt(0,.962,0)
  const rx=reactions(scene),effects=scene.getObjectByName('Reazioni')
  const players=['barbara','giuseppe','miky','kate'].map((id,i)=>actor(scene,id,(i-1.5)*1.123,0))
  const guards=['carabiniere','security','carabiniere','security','cane'].map((id,i)=>actor(scene,id,(i-1.5)*1.103,0))
  const tray=prop(scene,'esca',1.656,.073,.538)
  const all=[...players,...guards]
  const hide=()=>{for(const a of all)a.visible=false;tray.visible=false}
  const look=(a,k)=>a.getObjectByName(a.children[0].name+'_'+k)
  const v=new T.Vector3(),q=new T.Quaternion(),images={}
  function shot(name){
   if(!capture)return
   renderer.render(scene,camera)
   images[name]=renderer.domElement.toDataURL('image/png').split(',')[1]
  }
  function state(heroes,enemies,decoy=null){
   for(const o of [...heroes,...enemies])Object.freeze(o)
   return Object.freeze({s:Object.freeze({heroes:Object.freeze(heroes),enemies:Object.freeze(enemies),decoy:Object.freeze(decoy)})})
  }
  function pose(a){
   const parts=[]
   a.traverse(o=>parts.push(...o.position,...o.quaternion,...o.scale))
   return parts.join(',')
  }
  const metrics={frames:0,held:0,release:0,extras:0,maxPrimitives:0}
  function frame(t,game){
   rx.frame(t,1/30,game,camera)
   metrics.frames++
  }
  const near=Object.freeze({level:0,x:1.656,z:.538})
  const normal=players.map((a,i)=>({id:a.children[0].name,level:0,x:a.position.x,z:2}))
  hide()
  tray.visible=true
  guards.slice(0,4).forEach(a=>a.visible=true)
  for(let f=0;f<=88;f++){
   const t=f/30
   const enemies=guards.map((a,i)=>({kind:a.children[0].name,level:0,
    diverted:i===0?(t>2?'barbara':null):i===1?(t>2.107?'miky':null):i===2?'miky':'kate'}))
   frame(t,state(normal,enemies,near))
   guards.forEach((a,i)=>{a.pose(t,false);rx.guard(a,enemies[i],i)})
   if(effects.visible)metrics.maxPrimitives=Math.max(metrics.maxPrimitives,effects.geometry.drawRange.count/3)
  }
  check(effects.visible,'Mancano i cuori')
  renderer.render(scene,camera)
  const withEffects=renderer.info.render.calls
  shot('guardie')
  effects.visible=false
  renderer.render(scene,camera)
  metrics.extras=withEffects-renderer.info.render.calls
  check(metrics.extras===1,'Troppe chiamate per gli effetti')
  // Gesti controllati nel riferimento del torace, senza dipendere dalla camera.
  function hand(a,side){
   return look(a,'busto').worldToLocal(look(a,'avambraccio'+side)
    .localToWorld(new T.Vector3(side==='L'?.024:-.024,-.301,.089)))
  }
  check(hand(guards[0],'R').distanceTo(v.set(.068,.342,.173))<.035,'Mano lontana dal cuore')
  check(hand(guards[1],'R').y>.523,'Sbadiglio incompleto')
  for(const side of ['L','R'])check(hand(guards[2],side).y>.535,'Mano lontana dall’orecchio')
  check(look(guards[3],'testa').rotation.x>.526,'Manca lo sguardo verso l’esca')
  for(let i=0;i<60;i++){
   const t=3+i/30
   const a=guards[0],e={kind:'carabiniere',level:0,diverted:'barbara'}
   frame(t,state([{id:'barbara',x:a.position.x+(i<30?-2:2),z:2,level:0}],[e]))
   a.pose(t,false);rx.guard(a,e,0)
   if(i===29||i===59)check(look(a,'testa').rotation.y*(i<30?-1:1)>.38,'Lo sguardo non segue Barbara')
  }
  check(!effects.visible,'I cuori non sono svaniti')
  hide()
  players.forEach(a=>a.visible=true)
  for(let f=0;f<=22;f++){
   const t=5+f/30,heroes=normal.map(h=>({...h,held:45-f/30}))
   frame(t,state(heroes,[]))
   players.forEach((a,i)=>{a.pose(t,false);rx.hero(a,heroes[i],i)})
  }
  for(const a of players)for(const side of ['L','R']){
   const grip=look(a,side==='L'?'vassoio':'ulefone')
   const position=grip?grip.getWorldPosition(v):look(a,'busto').localToWorld(hand(a,side))
   check(position.y>1.504,'Mano troppo bassa per '+a.children[0].name)
   if(grip)check(v.set(0,1,0).applyQuaternion(grip.getWorldQuaternion(q)).y>.997,'Oggetto capovolto')
   metrics.held++
  }
  shot('fermo')
  hide()
  const dog=guards[4]
  dog.visible=tray.visible=true
  dog.position.set(-.711,0,0);dog.rotation.y=1.18
  tray.position.set(-.133,.075,.193)
  const bait={level:0,x:tray.position.x,z:tray.position.z}
  const watch=guards[3]
  watch.visible=true;watch.position.set(.691,0,0);watch.rotation.y=-1.047
  for(let f=0;f<=37;f++){
   const t=6+f/30
   const enemies=[dog,watch].map(a=>({level:0,kind:a.children[0].name,diverted:'kate'}))
   frame(t,state(normal,enemies,bait))
   dog.pose(t,false);rx.guard(dog,enemies[0],4)
   watch.pose(t,false);rx.guard(watch,enemies[1],3)
  }
  check(look(dog,'testa').rotation.x>.683,'Rex non annusa')
  shot('fiuto')
  hide()
  const ally=players[1],officer=guards[3]
  ally.visible=officer.visible=true
  ally.rotation.y=.791
  for(let f=0;f<=19;f++){
   const h={id:'giuseppe',x:ally.position.x,z:0,level:0}
   const e={kind:'security',x:officer.position.x,z:0,level:0,diverted:'assist',helper:h.id,aid:3-f/30}
   const t=8+f/30
   frame(t,state([h],[e]))
   ally.pose(t,false);rx.hero(ally,h,1)
   officer.pose(t,false);rx.guard(officer,e,3)
  }
  check(hand(ally,'L').y>.612,'Aiutante senza gesto')
  shot('aiuto')
  // Tornando a riposo la funzione non modifica alcun perno dell'attore.
  frame(10,state(normal,[]))
  for(const [i,a] of all.entries()){
   a.visible=true;a.pose(10,false)
   const before=pose(a)
   if(i<4)rx.hero(a,normal[i],i)
   else rx.guard(a,{kind:a.children[0].name,diverted:null},i-4)
   check(before===pose(a),'Posa inattiva alterata')
   metrics.release++
  }
  check(!effects.visible&&effects.geometry.drawRange.count===0,'Particelle residue')
  return {metrics,images}
 },!!folder)
 // Percorso condiviso con la cooperativa. Il server di prova decide la
 // diversione, poi il client riceve il pacchetto e prepara la scena reale.
 const integrated=await page.evaluate(async capture=>{
  const {T,Game,levels,playfield,loadModels,video}=await import('/tests/view.js')
  const {TeamGame}=await import('/net/team-game.js')
  const {motion,readMotion}=await import('/src/packets.js')
  await loadModels()
  const gl=new T.WebGLRenderer({preserveDrawingBuffer:true})
  gl.setSize(960,448)
  const paint=video(gl),view=playfield(),images={},counts={}
  for(const kind of ['barbara','miky','kate','assist','held']){
   const host=new TeamGame(levels),client=new Game(levels)
   host.setRoster(host.s.heroes.map(h=>h.id))
   const s=host.s,player=host.focus('giuseppe'),byId=id=>s.heroes.find(h=>h.id===id)
   const deck=kind==='miky',level=deck?2:0
   for(const h of s.heroes)h.level=1
   host.views.giuseppe.hidden=true
   Object.assign(player,{x:deck?-24.55:0,z:1.248,level})
   const enemy=label=>s.enemies.find(e=>e.level===level&&e.kind===label)
   const guard=enemy('carabiniere'),dog=enemy('cane')
   const place=(subject,x,z,yaw=0)=>Object.assign(subject,{x,z,yaw,level,moving:false})
   const affected=[]
   if(kind==='barbara'){
    place(byId(kind),1.392,1.239,-1.47)
    place(guard,.088,.259)
    affected.push(guard)
   }else if(kind==='miky'){
    place(byId(kind),-24.017,-6.61)
    place(guard,-23.91,-5.408)
    affected.push(guard)
   }else if(kind==='kate'){
    place(byId(kind),-.866,.826,1.109)
    place(guard,1.253,.491)
    place(dog,.361,.583)
    s.decoy={level,x:.813,z:.796,ttl:18}
    affected.push(dog,guard)
   }else if(kind==='assist'){
    place(byId('barbara'),-.473,.721,.919)
    place(guard,1.194,.543,-.887)
    guard.aid=3;guard.helper='barbara'
    affected.push(guard)
   }else{
    for(const [i,id] of ['barbara','miky','kate'].entries()){
     place(byId(id),-.519+1.16*i,.756)
     byId(id).held=42
    }
   }
   const end={barbara:27,miky:61,kate:38,assist:19,held:17}[kind]
   let shot
   for(let f=0;f<=end;f++){
    s.time=40*Object.keys(counts).length+f/30
    if(byId(kind))byId(kind).fx=({barbara:16,miky:14,kate:18})[kind]-f/30
    for(const e of affected){
     e.moving=false
     if(!host.divert(e,host.nav[level],1/30)||e.diverted!==kind)throw Error('Diversione persa '+kind)
    }
    readMotion(client,motion(host,player,true),player.id)
    for(const e of affected){
     const remote=client.s.enemies[s.enemies.indexOf(e)]
     if(remote.diverted!==kind||remote.helper!==(e.helper??undefined))throw Error('Pacchetto incompleto '+kind)
    }
    const snapshot=JSON.stringify(client.s)
    shot=view(960/448,s.time,client,false,0,{yaw:0,pitch:.233})
    if(JSON.stringify(client.s)!==snapshot)throw Error('La scena ha modificato lo stato')
   }
   const layer=shot.scene.getObjectByName('Reazioni')
   if(!layer||((kind==='barbara'||kind==='assist')&&!layer.visible))throw Error('Segnale assente '+kind)
   counts[kind]=end+1
   if(capture){
    const pictures=[]
    shot.scene.traverse(o=>{
     const map=o.material?.map
     if(map&&!map.isRenderTargetTexture&&!map.image)pictures.push(map)
    })
    for(let i=0;i<90&&pictures.some(map=>!map.image);i++)await new Promise(requestAnimationFrame)
    paint(shot,s.time,.76)
    images['scena-'+kind]=gl.domElement.toDataURL('image/png').split(',')[1]
   }
  }
  return {images,counts}
 },!!folder)
 assert.deepEqual(failures,[])
 if(folder){
  await mkdir(folder,{recursive:true})
  for(const [name,data] of Object.entries({...result.images,...integrated.images}))await writeFile(folder+'/'+name+'.png',Buffer.from(data,'base64'))
 }
 console.log('Edge • reazioni',result.metrics,integrated.counts)
}finally{await edge.close()}
