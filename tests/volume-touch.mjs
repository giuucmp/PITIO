import {tour,tap} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
await tour('cursori',async({phone,shot})=>{
 const failures=[]
 const a=await phone(667,276),cdp=await a.context().newCDPSession(a)
 await a.evaluate(()=>qa.mode('game'));await tap(a,'pause')
 for(const [w,h] of [[667,276],[844,390],[390,564],[320,454]]){
  await a.setViewportSize({width:w,height:h})
  await a.waitForTimeout(120)
  const before=await a.evaluate(()=>{
   const s=document.querySelector('#overlay .panel')
   s.scrollTop=0
   const candidates=[...s.querySelectorAll('input[type=range]')].filter(e=>e.getBoundingClientRect().bottom<=s.getBoundingClientRect().bottom)
   const slider=candidates.at(-1),box=slider.getBoundingClientRect()
   return {id:slider.dataset.volume,value:slider.value,saved:localStorage.getItem('pitio.'+slider.dataset.volume),scroll:s.scrollTop,x:box.x+(slider.value>55?.22:.81)*box.width,y:box.y+box.height*.52}
  })
  const gesture=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await gesture('touchStart',{x:before.x,y:before.y,id:1})
  for(let j=1;j<=9;j++)await gesture('touchMove',{x:before.x,y:before.y-Math.min(143,before.y-22)*j/9,id:1})
  await gesture('touchEnd')
  await a.waitForTimeout(210)
  const next=await a.evaluate(key=>{
    const slider=document.querySelector('[data-volume="'+key+'"]')
    return {value:slider.value,saved:localStorage.getItem('pitio.'+key),scroll:document.querySelector('#overlay .panel').scrollTop}
  },before.id)
  console.log(w,h,JSON.stringify(before),'to',JSON.stringify(next))
  if(next.value!==before.value||next.saved!==before.saved||!next.scroll)failures.push([w,'verticale',next.value,next.scroll])
  await shot(a,'volume-'+w)
  const el=a.locator('[data-volume="'+before.id+'"]')
  await el.scrollIntoViewIfNeeded()
  const b=await el.boundingBox(),x=b.x+.12*b.width,y=b.y+b.height/2
  await gesture('touchStart',{x,y,id:2})
  for(let j=1;j<=9;j++)await gesture('touchMove',{x:x+.7*b.width*j/9,y:y-3,id:2})
  await gesture('touchEnd')
  await a.waitForTimeout(180)
  let changed=+(await el.inputValue())
  if(changed<77||changed>91)failures.push([w,'orizzontale',changed])
  await a.touchscreen.tap(x,y)
  await a.waitForTimeout(100)
  changed=+(await el.inputValue())
  if(changed<2||changed>18)failures.push([w,'tocco',changed])
  assert.equal(await a.evaluate(k=>+localStorage.getItem('pitio.'+k),before.id),changed/100)
 
 }
 assert.deepEqual(failures,[])
})
