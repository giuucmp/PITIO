import {tour,tap,visible} from './viaggio-edge.mjs'
import {LAMPEDUSA} from '../src/game.js'
import assert from 'node:assert/strict'
await tour('ultima-vendita',async({phone,shot})=>{
 for(const [w,h,index,skip] of [[844,390,0,false],[390,844,0,true],[390,844,1,false]]){
  const p=await phone(w,h)
  await p.evaluate(({stop,index})=>{
   const g=qa.g
   g.s.pieces=Array.from({length:8},(_,n)=>'p'+(n+1));g.s.time=stop;g.arrive();g.events.splice(0)
   const {x,z}=g.clients[index]
   Object.assign(g.player,{x,z:z+1.35,level:3})
   for(let j=0;j<7;j++){
    const b=g.clients[1+(j%5)]
    g.s.deals??=[]
    g.s.deals.push({hero:g.player.id,buyer:b.id,piece:g.s.pieces[j],price:50,bonus:0,round:0,slot:j})
   }
   Object.assign(g.s,{time:stop+425,sold:7,cash:350})
   qa.look.reset()
  },{stop:LAMPEDUSA,index})
  await p.waitForTimeout(510)
  await tap(p,'interact')
  await visible(p,'#price')
  await tap(p,'trade')
  const state=()=>p.evaluate(()=>[qa.g.s.phase,qa.g.s.time,qa.g.s.cash,qa.g.s.sold,qa.g.score,qa.g.s.deals.length,qa.state.panel])
  const finished=await state()
  assert.equal(finished[0],'end')
  assert.equal(finished[3],8)
  assert.equal(finished[5],8)
  assert.equal(finished[6],'end')
  if(!index){
   await p.locator('#lastTrade:visible').waitFor({timeout:1550})
   await p.waitForTimeout(skip?540:1820)
   await shot(p,'salvo')
   assert.equal(await p.locator('#overlay').isVisible(),false)
   if(skip)await p.locator('#lastTrade').tap()
  }
  await p.locator('#overlay:visible').waitFor({timeout:skip?400:index?1200:3800})
  assert.deepEqual(await state(),finished)
  await shot(p,'risultati-'+index)
  await p.close()
  console.log(w,h,index,skip,finished)
 }
})

