import {tour,tap,visible,check} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
const sizes=[[320,568],[360,780],[390,844],[412,916],[568,320],[667,375],[780,360],[844,390],[932,430],[1024,768],[768,1024],[1440,900]]
await tour('storie-mobile',async({phone,shot})=>{
 const p=await phone()
 const failures=[]
 const measure=async(label,selector='#overlay .panel button')=>{
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(82)
   const errors=await check(p,selector)
   if(errors.length)failures.push([label,width,height,errors])
   if(errors.length||[390,568,844].includes(width))await shot(p,label)
  }
 }
 await tap(p,'phone')
 await tap(p,'stories')
 await visible(p,'.stThreads')
 await measure('messaggi')
 for(const i of [0,1,2,3]){
  await tap(p,'episode:'+i)
  await visible(p,'.stOpen')
  await measure('storia'+i)
  await tap(p,'followStory:'+i)
  await visible(p,'#hud')
  await visible(p,'#clue[data-do=storyGuide]')
  await shot(p,'guida'+i)
  await p.setViewportSize({width:844,height:390})
  await p.waitForTimeout(100)
  await shot(p,'guida'+i)
  await tap(p,'storyGuide')
  await visible(p,'.stOpen')
  await tap(p,'stories')
  assert.equal(await p.locator('.stThread.following').count(),1)
 }
 await tap(p,'episode:3')
 await tap(p,'leaveStory')
 assert.equal(await p.evaluate(()=>qa.g.trackedStory),null)
 console.log('Edge • '+sizes.length*5+' controlli, errori',JSON.stringify(failures))
 assert.deepEqual(failures,[])
})
