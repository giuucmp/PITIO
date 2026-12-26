// Server Vite locale del gioco. URL sceglie il server, OUT salva le due foto.
// Entriamo con gli stessi istanti residui di due lanci di diversa durata.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const origin=process.env.URL||'http://127.0.0.1:5194'
const out=process.env.OUT
if(out)await mkdir(out,{recursive:true})
const edge=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await edge.newPage({viewport:{width:960,height:448},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const route=new URL('/tests/ritorno-kate.html',origin).href
 await page.route(route,r=>r.fulfill({contentType:'text/html',body:
  '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body></body>'}))
 await page.goto(route)
 const rows=await page.evaluate(async capture=>{
  const {T,Game,levels,playfield,loadModels,video}=await import('/tests/view.js')
  const {TeamGame}=await import('/net/team-game.js')
  const {motion,readMotion,applyInventory,inventory}=await import('/src/packets.js')
  await loadModels()
  const gl=new T.WebGLRenderer({preserveDrawingBuffer:true})
  gl.setSize(1386,672)
  const paint=video(gl),results=[]
  for(const extended of [false,true]){
   const view=playfield(),host=new TeamGame(levels),local=new Game(levels)
   host.setRoster(['kate','giuseppe'])
   for(const h of host.s.heroes)h.level=1
   const actor=host.focus('kate')
   Object.assign(actor,{x:0,z:-1,yaw:0,level:0})
   if(extended)host.s.notes=['n1','n2','n3','n4']
   host.power()
   host.cooldowns(extended?8.5:.5)
   const viewer=host.focus('giuseppe')
   Object.assign(viewer,{x:0,z:1.55,yaw:Math.PI,level:0})
   host.s.time=120
   applyInventory(local,inventory(host))
   readMotion(local,motion(host,viewer,true),viewer.id)
   local.net={epoch:1,mode:'game',offline:false,paused:false}
   local.occupied=id=>host.occupied(id)
   const snapshot=JSON.stringify(local.s)
   const shot=view(1386/672,120,local,false,0,{yaw:0,pitch:.248},false,1)
   const piece=shot.scene.getObjectByName('kate_arancina'),bait=shot.scene.getObjectByName('esca')
   paint(shot,120,.41)
   if(JSON.stringify(local.s)!==snapshot)throw Error('Lo scatto ha modificato la partita')
   const png=capture?gl.domElement.toDataURL('image/png').split(',')[1]:null
   results.push({extended,piece:piece.visible,bait:bait.visible,ttl:local.s.decoy.ttl,png})
  }
  return results
 },!!out)
 for(const {png,...row} of rows){
  if(png)await writeFile(out+'/kate-'+(row.extended?'30':'22')+'.png',Buffer.from(png,'base64'))
  assert.equal(row.ttl,21.5)
  assert.equal(row.piece,!row.extended)
  assert.equal(row.bait,row.extended)
 }
 assert.deepEqual(errors,[])
 console.log('Edge • rientro di Kate, esca da 22 e da 30 s OK')
}finally{await edge.close()}
