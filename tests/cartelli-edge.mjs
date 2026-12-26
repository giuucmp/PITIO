// node tests/cartelli-edge.mjs
// Kate davanti a Il Nano o La chiwawa, col contratto di Sergio lungo la stessa visuale.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const output=resolve(process.env.OUT||'output/playwright/cartelli-v2/dopo')
const url='http://127.0.0.1:5486/'
await mkdir(output,{recursive:true})
const server=await createServer({configFile:false,cacheDir:output+'/cache',server:{
 host:'127.0.0.1',port:5486,strictPort:true,hmr:false,watch:null},logLevel:'error'})
let edge
try{
 await server.listen()
 edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 const errors=[]
 const page=await edge.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:
  '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {LAMPEDUSA}=await import('/src/game.js')
  const {TeamGame}=await import('/net/team-game.js')
  const {inventory,motion,applyInventory,readMotion}=await import('/src/packets.js')
  await Promise.all([loadModels(),document.fonts.load('bold 44px "Barlow Condensed"'),document.fonts.load('36px Anton')])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const gl=renderer.getContext(),draw=video(renderer),view=playfield()
  let wait
  T.DefaultLoadingManager.onStart=()=>{wait=new Promise(resolve=>{T.DefaultLoadingManager.onLoad=resolve})}
  const host=new TeamGame(levels),game=new Game(levels),s=host.s
  host.setRoster(s.heroes.map(h=>h.id))
  s.time=LAMPEDUSA
  s.pieces=['p1','p2','p3','p10','p5','p4','p9','p8']
  host.arrive()
  const player=host.focus('kate')
  const item=id=>host.clients.find(i=>i.id===id)
  for(const [id,target] of [['giuseppe','b1'],['barbara','b3'],['miky','b0']]){
   const {x,z}=item(target)
   Object.assign(s.heroes.find(h=>h.id===id),{x:x-.78,z:z+1.4,level:3})
  }
  game.net={epoch:1,mode:'game',offline:false,paused:false}
  game.occupied=id=>host.occupied(id)
  const p=new T.Vector3()
  window.testMarket=async(w,h,id,yaw,pitch=.175,photo=false,fixed=false,paint=true)=>{
   const target=item(id)
   const {x,z}=target
   const gap=1.38
   const turn=fixed?0:yaw
   Object.assign(player,{x:x-Math.cos(turn)*.78-Math.sin(turn)*gap,z:z-Math.sin(turn)*.78+Math.cos(turn)*gap,level:3})
   s.time=LAMPEDUSA+2.01
   applyInventory(game,inventory(host))
   readMotion(game,motion(host,player,true),player.id)
   const snapshot=JSON.stringify(game.s)
   let shot
   for(let i=0;i<(paint?18:1);i++)shot=view(w/h,s.time+i/30,game,false,0,{yaw,pitch},false,photo?1:0)
   if(wait)await wait
   if(JSON.stringify(game.s)!==snapshot)throw Error('Lo scatto ha modificato la partita')
   if(paint){
    renderer.setSize(w,h,false)
    renderer.info.autoReset=false
    renderer.info.reset()
    draw(shot,s.time,.76)
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL')
   }
   const tags=[]
   let foot,anchor
   function record(m,id,name){
    m.getWorldPosition(p).applyMatrix4(shot.camera.matrixWorldInverse)
    const depth=-p.z,factor=h*shot.camera.projectionMatrix.elements[5]/(2*depth)
    p.applyMatrix4(shot.camera.projectionMatrix)
    const width=m.scale.x*factor,height=m.scale.y*factor
    const left=(1+p.x)*w/2-m.center.x*width,top=(1-p.y)*h/2-(1-m.center.y)*height
    tags.push({id,name,visible:m.parent.visible&&m.visible&&depth>0,depth,left,top,width,height,price:m.scale.x/m.scale.y>2,texture:m.material.map?.uuid,version:m.material.map?.version})
   }
   shot.scene.traverse(group=>{
    if(!group.buyer)return
    const label=game.clients[tags.length]
    const mark=group.children.find(c=>c.isSprite)
    record(mark,label.id,label.label)
    if(label.id===id){
     const point=o=>{
      o.getWorldPosition(p).project(shot.camera)
      const x=(p.x+1)*w/2,y=(1-p.y)*h/2
      return {x,y,tap:view.tappable.at(x,y,w,h)}
     }
     foot=point(group.buyer)
     anchor=point(mark)
    }
   })
   for(const sprite of shot.scene.children){
    if(sprite.isSprite&&sprite.visible&&sprite.material.map?.image?.width===224)record(sprite,'squadra','Compagno')
   }
   const hits=view.tappable.targets(w,h)
   const near=tags.find(tag=>tag.id===id)
   const cx=near.left+near.width*.5,cy=near.top+near.height*.5
   const tap=view.tappable.at(cx,cy,w,h)
   const focused=tap&&game.pointAt(tap)
   const outside=view.tappable.at(near.left-8,cy,w,h)
   const gapTap=view.tappable.at((cx+foot.x)/2,(cy+foot.y)/2,w,h)
   return {id,yaw,pitch,photo,fixed,active:game.near()?.id,tap,focused,outside,gapTap,hits,tags,foot,anchor,
    player:[game.player.x,game.player.z],calls:renderer.info.render.calls,textures:renderer.info.memory.textures,
    png:paint?canvas.toDataURL().split(',')[1]:null}
  }
 })
 const reports=[]
 for(const [w,h] of [[844,390],[390,844]]){
  await page.setViewportSize({width:w,height:h})
  for(const [name,id,yaw,pitch,photo] of [
    ['nano','b4',0],['chiwawa','b2',-.334],['separati','b4',.24*Math.PI],
    ['ritorno','b4',0],['foto','b4',0,.175,true]
   ]){
   const {png,...row}=await page.evaluate(args=>window.testMarket(...args),[w,h,id,yaw,pitch,photo])
   row.name=name;row.width=w;row.height=h
   reports.push(row)
   await writeFile(output+'/'+w+'-'+name+'.png',Buffer.from(png,'base64'))
  }
 }
 for(const [w,h,yaw] of [[390,844,.95],[390,844,.9],[320,568,1.1],[320,568,.95],[390,844,-.21]]){
  await page.setViewportSize({width:w,height:h})
  const {png,...row}=await page.evaluate(args=>window.testMarket(...args),[w,h,'b4',yaw,.175,false,true])
  const name='rotazione-'+yaw
  reports.push({...row,name,width:w,height:h})
  await writeFile(output+'/'+w+'-'+name+'.png',Buffer.from(png,'base64'))
 }
 await writeFile(output+'/cartelli.json',JSON.stringify(reports,null,2))
 const sweep=[]
 for(const [w,h] of [[320,568],[390,844],[844,390]]){
  await page.setViewportSize({width:w,height:h})
  const rows=await page.evaluate(async([w,h])=>{
   const out=[]
   for(let i=-40;i<=40;i++){
    const r=await window.testMarket(w,h,'b4',i*.0475,.175,false,true,false)
    const sign=r.tags.find(t=>t.id===r.id)
    const hit=r.hits.find(p=>p.id===r.id)
    out.push({w,h,yaw:r.yaw,visible:sign.visible,foot:r.foot,hit,focused:r.focused,
     dx:hit&&hit.x-sign.left-sign.width/2,dy:hit&&hit.y-sign.top-sign.height/2,
     tap:r.tap,outside:r.outside,gap:r.gapTap})
   }
   return out
  },[w,h])
  sweep.push(...rows)
 }
 await writeFile(output+'/rotazioni.json',JSON.stringify(sweep,null,2))
 for(const r of sweep){
  if(!r.visible){
   assert.ok(!r.hit&&!r.tap&&!r.foot.tap,'Bersaglio invisibile '+JSON.stringify(r))
   continue
  }
  assert.ok(r.focused&&r.tap==='b4'&&Math.abs(r.dx)<.1&&Math.abs(r.dy)<.1,JSON.stringify(r))
  assert.ok(!r.outside&&!r.gap,'Tocco fantasma '+JSON.stringify(r))
  if(r.foot.x>0&&r.foot.x<r.w&&r.foot.y>0&&r.foot.y<r.h)assert.equal(r.foot.tap,'b4')
 }
 assert.deepEqual(errors,[])
 for(const row of reports){
  const tags=row.tags.filter(t=>t.visible)
  if(row.photo){assert.equal(tags.length,0);assert.equal(row.hits.length,0);continue}
  const primary=tags.find(t=>t.id===row.id)
  assert.ok(primary?.price,'Nome o prezzo assente per '+row.name)
  assert.equal(row.active,row.id)
  if(!row.fixed&&row.name!=='separati')assert.ok(tags.some(t=>t.id==='b1'&&t.price),'Contratto di Sergio assente')
  assert.equal(row.tap,row.id,'Bersaglio touch '+row.name)
  if(row.fixed){
   assert.equal(row.anchor.tap,row.id,'Punta del cartello '+row.name)
   if(row.foot.x>0&&row.foot.x<row.width&&row.foot.y>0&&row.foot.y<row.height){
    assert.equal(row.foot.tap,row.id,'Base del cliente '+row.name)
   }
  }
  for(let i=0;i<tags.length;i++)for(let j=i+1;j<tags.length;j++){
   const a=tags[i],b=tags[j]
   if(a.id==='squadra'&&b.id==='squadra')continue
   const dx=Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left)
   const dy=Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top)
   assert.ok(dx<=0||dy<=0,row.width+' '+row.name+' sovrapposizione '+a.name+'/'+b.name+' '+dx.toFixed(1)+' × '+dy.toFixed(1)+' px')
  }
 }
 console.log('Edge',edge.version(),reports.length,'viste della piazza e',sweep.length,'orientamenti')
}finally{await edge?.close();await server.close()}
