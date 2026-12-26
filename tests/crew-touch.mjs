// Coordinate dei comandi della rubrica su telefoni piccoli, con Vite attivo.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]||'output/playwright/rubrica'
await mkdir(out,{recursive:true})
const url='http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const mistakes=[]
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568}})
 page.on('pageerror',e=>mistakes.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><link rel="stylesheet" href="/src/style.css"><div id="overlay"></div>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {Game,levels}=await import('/tests/view.js')
  const {panel}=await import('/src/panels.js')
  const game=new Game(levels)
  panel('crew',{game,mode:'game'})
  document.addEventListener('click',event=>window.command=event.target.closest('button')?.dataset.do)
  await Promise.all([...document.images].map(img=>img.decode()))
  await document.fonts.ready
 })
 const sizes=[[320,568],[360,740],[390,844],[412,720],[568,320],[667,375],[844,390],[932,430],[768,1024],[1024,768]]
 let count=0
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height})
  const got=await page.evaluate(()=>{
   const root=document.querySelector('#overlay .panel'),list=root.querySelector('.contactsBody')||root
   const max=list.scrollHeight-list.clientHeight
   const errors=new Set()
   const rect=e=>e.getBoundingClientRect()
   for(let top=max;top>=0;top-=8){
    list.scrollTop=top
    const a=rect(list)
    for(const node of root.querySelectorAll('button[data-do^="call:"]:enabled')){
     const r=rect(node.querySelector(':scope > svg:last-child'))
     const x=r.left+r.width/2,y=r.top+r.height/2
     if(y<a.top+4||y>a.bottom-4)continue
     const actual=document.elementFromPoint(x,y)?.closest('[data-do]')?.dataset.do
     if(actual!==node.dataset.do)errors.add(node.dataset.do+' coperto da '+actual)
    }
   }
   if(list.scrollWidth>list.clientWidth+1)errors.add('larghezza')
   list.scrollTop=max
   return [...errors]
  })
  if(got.length)mistakes.push(width+'×'+height+' '+got.join(', '))
  if([320,390,568,844].includes(width))await page.screenshot({path:out+'/'+width+'-fondo.png'})
  for(const name of ['kate','miky','barbara']){
   const {x,y}=await page.locator('[data-do="call:'+name+'"]').evaluate(el=>{
    window.command=''
    el.scrollIntoView({block:'center'})
    const r=el.querySelector(':scope > svg:last-child').getBoundingClientRect()
    return {x:r.x+r.width/2,y:r.y+r.height/2}
   })
   await page.touchscreen.tap(x,y)
   const hit=await page.evaluate(()=>window.command)
   if(hit!=='call:'+name)mistakes.push(width+' '+name+' → '+hit)
   count++
  }
 }
 if(mistakes.length)console.log(mistakes.slice(0,8))
 assert.equal(mistakes.length,0)
 console.log('Edge • '+count+' tocchi sulle icone, 10 formati, nessuna sovrapposizione durante lo scorrimento')
}finally{
 await browser.close()
}
