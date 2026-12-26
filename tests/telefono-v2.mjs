import {tour,tap,visible,check} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
const sizes=[[320,568],[360,780],[390,844],[412,916],[568,320],[667,375],[780,360],[844,390],[932,430],[1024,768],[768,1024],[1440,900]]
await tour('telefono-v2',async({phone,shot})=>{
 const p=await phone()
 const failures=[]
 for(const scenario of ['inizio','partenza','squadra']){
  await p.evaluate(scenario=>{
   const g=qa.g
   if(scenario!=='inizio')g.s.pieces=Array.from({length:8},(_,k)=>'p'+(k+1))
   if(scenario==='squadra'){g.net={peers:[{hero:g.player.id,online:true}]};g.occupied=id=>id===g.player.id}
  },scenario)
  await tap(p,'phone')
  await visible(p,'.panel.phone')
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(188)
   const errors=await check(p,'.panel.phone button')
   if(errors.length)failures.push([scenario,width,height,errors])
   if(errors.length||[390,844].includes(width))await shot(p,scenario)
  }
  await tap(p,'route')
  await visible(p,'.routePanel')
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(187)
   const errors=await check(p,'.routePanel button')
   if(errors.length)failures.push([scenario+'-rotta',width,height,errors])
   if(errors.length||[390,568,844].includes(width))await shot(p,scenario+'-rotta')
  }
  assert.equal(await p.locator('.pantry li').count(),3)
  assert.equal(await p.locator('.recoveryPips .sealed').count(),5)
  await tap(p,'phone')
  await tap(p,'close')
 }
 console.log('Edge • '+sizes.length*6+' controlli telefono, problemi',JSON.stringify(failures))
 assert.deepEqual(failures,[])
})
