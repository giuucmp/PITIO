import {tour,tap,visible} from './viaggio-edge.mjs'
import {episodes} from '../src/stories.js'
import assert from 'node:assert/strict'
await tour('vocali',async({phone,shot})=>{
 const p=await phone(390,844,false)
 await tap(p,'sound')
 await p.evaluate(()=>qa.mode('game'))
 for(const [id,e] of episodes.entries()){
  const route=e.routes[1]
  const steps=[0,1,route.findIndex(a=>a.skill===e.hero),route.length]
  for(const [i,step] of steps.entries()){
   const key=e.hero+'-story'+i
   await p.evaluate(({id,step})=>{
    qa.g.s.stories[id]={step,path:1,by:step?qa.g.player.id:null}
    qa.open('stories')
   },{id,step})
   await tap(p,'episode:'+id)
   await p.waitForFunction(k=>qa.sound.memo?.url==='/voices/'+k+'.mp3'&&qa.sound.memo.progress>0,key)
   const b=p.locator('.voiceNote')
   assert.equal(await b.getAttribute('data-note'),key)
   await p.waitForFunction(()=>document.querySelector('.voiceNote')?.getAttribute('aria-pressed')==='true')
   const time=await p.evaluate(()=>qa.g.s.time)
   if(!i){
    await p.waitForTimeout(540)
    await shot(p,e.hero)
   }
   await tap(p,'listen')
   await p.waitForFunction(()=>!qa.sound.memo&&!qa.sound.speaking)
   assert.equal(time,await p.evaluate(()=>qa.g.s.time))
   await tap(p,'listen')
   await p.waitForFunction(()=>!!qa.sound.memo)
   await tap(p,'stories')
   assert.equal(await p.evaluate(()=>qa.sound.speaking),false)
   await tap(p,'episode:'+id)
   await visible(p,'.voiceNote')
   await p.waitForTimeout(80)
   assert.equal(await p.evaluate(()=>qa.sound.speaking),false)
   console.log(key,'riprodotto, interrotto e riascoltato')
  }
 }
 await p.evaluate(()=>qa.action('sound'))
 await tap(p,'listen')
 assert.equal(await p.evaluate(()=>qa.sound.speaking),false)
 assert.ok(await p.locator('.voiceNote.silent').isVisible())
 await shot(p,'silenzioso')
 await p.evaluate(()=>qa.action('sound'))
 await tap(p,'listen')
 await p.waitForFunction(()=>qa.sound.memo?.progress>.02)
 await p.waitForFunction(()=>!qa.sound.memo)
 assert.equal(await p.locator('.voiceNote').getAttribute('aria-pressed'),'false')
 console.log('Riproduzione completata e comando ripristinato.')
},'qa.sound=sound')

