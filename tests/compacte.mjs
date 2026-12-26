import {tour,tap,visible,check} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
const screens=[[568,249,0,0],[667,276,0,0],[780,290,0,0],[844,292,47,21],[852,310,59,21],
 [720,284,0,0],[812,303,44,21],[568,320,0,0],[640,340,0,0],[844,390,47,21],[320,568,0,0]]
const bad=[]
await tour('compatto',async({phone,shot})=>{
 const g=new Game(levels)
 g.s.pieces=Array.from({length:8},(_,k)=>'p'+(k+1))
 g.sail(LINOSA)
 const p=await phone(568,249,false)
 await p.evaluate(s=>localStorage.setItem('pitio.checkpoint',JSON.stringify(s)),g.save)
 await p.reload()
 await p.locator('#start:enabled').waitFor({timeout:40000})
 for(const step of ['titolo','telefono','squadra']){
  if(step==='telefono'){await tap(p,'start');await visible(p,'#hud');await tap(p,'phone')}
  if(step==='squadra'){
   await tap(p,'close')
   await p.evaluate(()=>{const g=qa.g;g.net={peers:[{hero:g.player.id,online:true}]};g.occupied=id=>id===g.player.id})
   await tap(p,'phone')
  }
  for(const [w,h,a,b] of screens){
   await p.setViewportSize({width:w,height:h})
   await p.evaluate(({a,b})=>{
    const style=document.documentElement.style
    for(const pos of ['left','right'])style.setProperty('--'+pos,Math.max(a,20)+'px')
    style.setProperty('--bottom',Math.max(15,b)+'px')
   },{a,b})
   await p.waitForTimeout(96)
   const errors=await check(p,step==='titolo'?'#menu button,#tools button':'.panel.phone button')
   if(errors.length)bad.push([step,w,h,errors])
   if(errors.length||[568,667,844].includes(w))await shot(p,step+'-'+h)
  }
 }
 console.log('Edge • '+(screens.length*3)+' configurazioni • errori',JSON.stringify(bad))
 assert.deepEqual(bad,[])
})
