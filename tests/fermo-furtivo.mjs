import {tour,tap,visible} from './viaggio-edge.mjs'
import {detectionRange} from '../src/game.js'
import assert from 'node:assert/strict'
await tour('furtivo',async({phone,shot,server})=>{
 const [a,b]=await Promise.all([phone(844,390,false),phone(390,844,false)])
 await tap(a,'online');await tap(a,'host')
 await visible(a,'.seat.me')
 const room=server.hub.rooms.get(await a.locator('.ticketCode b').innerText())
 await tap(b,'online');await b.fill('#invite',room.code);await b.tap('#joinForm button')
 await visible(b,'.seat.me')
 await tap(a,'departGroup');await visible(a,'#film');room.update(60)
 await Promise.all([a,b].map(p=>visible(p,'#hud')))
 const g=room.game,h=g.focus('giuseppe'),e=g.s.enemies.find(a=>!a.level&&a.kind==='carabiniere')
 await tap(a,'sneak')
 await a.waitForFunction(()=>qa.g.player.sneak&&qa.ui.input().sneak)
 Object.assign(e,{x:15,z:-4,yaw:Math.PI/2,scan:Math.PI/2,pause:40,memory:0,aid:0,alert:0})
 Object.assign(h,{x:21.4,z:-4,level:0})
 g.s.grace=0;g.s.assist=90;g.stash();room.refresh(true)
 await a.waitForTimeout(500)
 assert.equal(e.alert,0)
 assert.equal(h.sneak,true)
 for(const pane of ['phone','map','close']){
  if(pane==='close')await tap(a,'phone')
  await tap(a,pane)
  await a.waitForTimeout(pane==='close'?600:3850)
  const client=await a.evaluate(()=>({sneak:qa.ui.input().sneak,player:qa.g.player.sneak,panel:qa.state.panel}))
  console.log(pane,client,'server',h.sneak,'allerta',e.alert,'fermo',h.held,'raggio',detectionRange(e,h.sneak,false,h))
  await shot(a,pane)
  assert.equal(h.sneak,true)
  assert.ok(client.sneak&&client.player)
  assert.equal(h.held,0)
  assert.equal(e.alert,0)
  assert.equal(h.x,21.4)
 }
 await tap(a,'sneak')
 await a.waitForFunction(()=>!qa.g.player.sneak)
 // La guardia procede con una scansione di ±0,85 radianti, poco più di
 // mezzo cono visivo. Attendi che rivolga di nuovo lo sguardo al corridoio.
 await a.waitForFunction(()=>qa.g.s.heat>0,undefined,{timeout:2600})
 assert.ok(e.alert>0)
 console.log('In piedi, la guardia torna a vedere il giocatore.',Math.round(e.alert))
})
