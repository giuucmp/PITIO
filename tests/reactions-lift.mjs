// Prova del gesto di raccolta in Edge contro il server Vite locale.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const edge=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await edge.newPage({viewport:{width:960,height:448},isMobile:true,hasTouch:true})
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 const route=new URL('/tests/reazioni-presa.html',process.env.URL||'http://127.0.0.1:5194').href
 await page.route(route,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'}))
 await page.goto(route)
 const result=await page.evaluate(async capture=>{
  const {T,Game,levels,playfield,video,loadModels}=await import('/tests/view.js')
  const graphics=await import('/src/graphics.js')
  const {reactions}=await import('/src/reactions.js')
  const {objects}=await import('/src/world.js')
  await loadModels()
  if(!graphics.models.kate)await graphics.loadModels()
  const check=(c,msg)=>{if(!c)throw Error(msg)}
  const metrics={lifts:0,ladder:0,inert:0,orientation:0,adjacent:0,live:0}
  const keys=['barbara','giuseppe','miky','kate']
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const rx=reactions(scene),layer=scene.getObjectByName('Reazioni')
  const actors=keys.map(k=>graphics.actor(scene,k,0,0))
  function pose(a){
   const parts=[]
   a.traverse(o=>parts.push(...o.position,...o.quaternion,...o.scale))
   return parts.join(',')
  }
  function verify(i,id,{moving=false,active=false,climb=false,light=false,age=.212}={}){
   const it=objects[id],key=keys[i]
   const actor=actors[i],buddy=actors[(i+1)%4]
   const part=s=>actor.getObjectByName(key+'_'+s)
   const h={id:key,level:it.level,x:it.x+(i%2?.127:-.127),z:it.z-.803,fx:active?11:0,moving}
   const nearby={id:keys[(i+1)%4],level:h.level,x:h.x+.041,z:h.z+.139}
   const game={s:{time:100+age,heroes:[h,nearby],enemies:[],active:key,light},
    lift:{id,hero:key,start:100},climbItem:climb?objects.p6:null}
   const before=JSON.stringify(game)
   actor.position.set(h.x,0,h.z);buddy.position.set(nearby.x,0,nearby.z)
   camera.position.set(h.x,1.64,h.z+2.7)
   actor.pose(game.s.time,moving,h.fx)
   buddy.pose(game.s.time+.071,false)
   if(light&&actor.aimPhone)actor.aimPhone(.163,.07)
   const legs=pose(part('gambaL'))+pose(part('gambaR'))
   const actorOrigin=actor.position.clone(),root=actor.children[0].position.clone()
   const prior=pose(actor),other=pose(buddy)
   const item=part('ulefone')||part('vassoio')
   const angle=item?.getWorldQuaternion(new T.Quaternion())
   rx.frame(game.s.time,.033,game,camera)
   rx.hero(actor,h,i);rx.hero(buddy,nearby,(i+1)%4)
   check(before===JSON.stringify(game),'Simulazione modificata')
   check(pose(buddy)===other,'Gesto trasferito al vicino')
   check(actor.position.equals(actorOrigin)&&actor.children[0].position.equals(root),'Spostamento indesiderato')
   check(legs===pose(part('gambaL'))+pose(part('gambaR')),'Piedi alterati')
   metrics.adjacent++
   if(item){
    const shift=item.getWorldQuaternion(new T.Quaternion()).angleTo(angle)
    check(shift<.0001,'Vassoio o Ulefone ruotato')
    metrics.orientation++
   }
   if(it.need==='scala'||climb||age<0||age>.664){
    check(prior===pose(actor)&&!layer.visible,'Presa duplicata o fuori tempo per '+id)
    metrics.ladder++
   }else if(active||moving||light&&key==='kate'){
    check(prior===pose(actor)&&layer.visible,'Movimento o potere modificato per '+key)
    metrics.inert++
   }else{
    check(prior!==pose(actor)&&layer.visible,'Presa assente per '+key+' su '+id)
    metrics.lifts++
   }
  }
  for(const [i] of keys.entries()){
   for(const it of Object.values(objects))if(['piece','gear'].includes(it.type))verify(i,it.id)
   for(const opts of [{age:-.01},{age:.8},{climb:true},{moving:true},{active:true},{light:true}])verify(i,'p1',opts)
  }
  const game=new Game(levels),view=playfield(),images={}
  game.s.active='giuseppe'
  game.regroup(0,15.854,1.63)
  for(const h of game.s.heroes)if(h!==game.player)h.level=2
  const gl=new T.WebGLRenderer({preserveDrawingBuffer:true})
  const draw=video(gl)
  gl.setSize(960,448)
  for(let n=-1;n<=24;n++){
   game.s.time=6+n/30
   if(!n){
    game.interact('p1')
    const event=game.events.find(e=>e.type==='piece')
    check(event?.hero==='giuseppe'&&event.id==='p1','Evento di raccolta assente')
    game.lift={id:event.id,hero:event.hero,start:game.s.time}
   }
   const shot=view(960/448,game.s.time,game,false,0,{yaw:-Math.PI/2,pitch:.233})
   const effects=shot.scene.getObjectByName('Reazioni')
   if(n===6||n===10)check(effects.visible,'Manca la scintilla')
   if(n===24)check(!effects.visible,'Scintilla residua')
   if(capture&&[-1,6,9,13,24].includes(n)){
    draw(shot,game.s.time,.76)
    images['presa-'+n]=gl.domElement.toDataURL('image/png').split(',')[1]
   }
   metrics.live++
  }
  return {metrics,images}
 },!!process.env.OUT)
 assert.deepEqual(failures,[])
 if(process.env.OUT){
  await mkdir(process.env.OUT,{recursive:true})
  for(const [name,bytes] of Object.entries(result.images)){
   await writeFile(process.env.OUT+'/'+name+'.png',Buffer.from(bytes,'base64'))
  }
 }
 console.log('Edge • raccolta',result.metrics)
}finally{await edge.close()}
