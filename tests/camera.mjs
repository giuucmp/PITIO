import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'

const out='output/playwright'
const url=process.env.URL||'http://127.0.0.1:5194'
const errors=[]
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})

// Confronto della scena centrale a bassa risoluzione. Esclude comandi, timer e
// notifiche, attenua la grana CRT e controlla che il mondo sia davvero cambiato.
async function sample(page,path){
 const png=await page.screenshot({path})
 return page.evaluate(async data=>{
  const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}))
  const canvas=document.createElement('canvas')
  canvas.width=64;canvas.height=40
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  c.drawImage(image,image.width*.2,image.height*.33,image.width*.6,image.height*.32,0,0,64,40)
  image.close()
  const pixels=c.getImageData(0,0,64,40).data
  const grey=[]
  for(let i=0;i<pixels.length;i+=4)grey.push(.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2])
  return grey
 },png.toString('base64'))
}
const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length
const delta=(before,after)=>mean(before.map((v,i)=>Math.abs(v-after[i])))

async function run(viewport,dark){
 const {width:w,height:h}=viewport
 const label='cam-'+w+'x'+h
 const g=new Game(levels)
 g.s.time=LINOSA
 g.arrive()
 if(dark)g.regroup(0,-36.5,5.5)
 const p=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 try{
  // Vite può ricaricare il menu in mezzo alla prova se cambiano i sorgenti.
  if(!process.env.URL)await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
  await p.addInitScript(saved=>{
   localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
   localStorage.setItem('pitio.mute','true')
  },g.s)
  await p.goto(url)
  const tap=selector=>p.locator(selector).tap({timeout:5000})
  const shot=async n=>{
   await p.locator('#snack').waitFor({state:'hidden',timeout:8500})
   await p.waitForTimeout(300)
   assert(await p.locator('#hud').isVisible(),'Interfaccia di gioco assente durante '+n)
   return sample(p,out+'/'+label+'-'+n+'.png')
  }
  await p.locator('#start:enabled').waitFor({timeout:30000})
  assert.equal(await p.locator('#startLabel').textContent(),'Continua')
  await tap('#start')
  await p.locator('#hud').waitFor({timeout:5000})
  const session=await p.context().newCDPSession(p)
  const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const end=()=>send('touchEnd')
  const center=async selector=>{
   const box=await p.locator(selector).boundingBox()
   assert(box,selector+' assente')
   return {id:0,x:box.x+box.width/2,y:box.y+box.height/2}
  }
  async function checkHud(){
   const issue=await p.evaluate(()=>{
    const buttons=document.querySelectorAll('#hud button,#joy')
    for(const b of buttons){
     const r=b.getBoundingClientRect()
     if(!r.width||!r.height)continue
     if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)return 'Fuori schermo '+b.outerHTML
     if(!b.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5)))return 'Pulsante coperto '+b.outerHTML
    }
    const cards=['#status','#voyage','#quick','#sonar'].map(id=>document.querySelector(id).getBoundingClientRect()).filter(r=>r.width)
    if(cards.some((a,i)=>cards.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)))return 'HUD sovrapposto'
    return null
   })
   assert.equal(issue,null)
  }
  async function drag(fromX,dx,dy,stick){
   const finger={id:1,x:w*fromX,y:h*.49}
   const hit=await p.evaluate(({x,y})=>document.elementFromPoint(x,y).id,finger)
   assert.equal(hit,'screen','Area di rotazione coperta')
   const points=stick?[stick]:[]
   if(stick)await send('touchStart',stick)
   await send('touchStart',...points,finger)
   for(let i=1;i<=9;i++){
    const t=i/9
    await send('touchMove',...points.map(pt=>({...pt,y:pt.y+39})),{id:1,x:finger.x+dx*t,y:finger.y+dy*t})
    await p.waitForTimeout(22)
   }
   if(stick){
    assert.match(await p.locator('#joy b').evaluate(el=>el.style.transform),/translate/)
    await p.waitForFunction(()=>document.querySelector('#prompt').hidden,{},{timeout:2000})
   }
   await end()
  }
  const quick='#quick [data-do=light]'
  if(dark){
   await p.locator(quick).waitFor({timeout:3000})
   assert.match(await p.locator('#deck').textContent(),/cabina 12/i)
   await checkHud()
   await drag(.18,Math.min(w,h)*.6,0)
   const unlit=await shot('buio')
   await tap('#quick [data-do=phone]')
   await tap('#overlay [data-do=light]')
   const lit=await shot('torcia')
   assert.equal(await p.locator(quick).getAttribute('aria-pressed'),'true')
   await checkHud()
   assert(mean(lit)>mean(unlit)+3,'La torcia non illumina la stanza')
   await tap(quick)
   const darkAgain=await shot('spenta')
   assert.equal(await p.locator(quick).getAttribute('aria-pressed'),'false')
   assert(mean(darkAgain)<mean(lit)-3,'Il tasto rapido non spegne la torcia')
   await tap('#hud .power')
   const ir=await shot('termica')
   assert(delta(darkAgain,ir)>5,'Infrarossi non visibili')
   await checkHud()
   // Con lo sguardo verso sud, indietro fa uscire dalla porta a nord.
   const stick=await center('#joy')
   for(const direction of [1,-1]){
    await send('touchStart',stick)
    await send('touchMove',{...stick,y:stick.y+direction*39})
    await p.locator(quick).waitFor({state:direction===1?'hidden':'visible',timeout:2500})
    await end()
   }
   assert.match(await p.locator('#deck').textContent(),/cabina 12/i)
   console.log(label,'luce media senza torcia, accesa, spenta, termica', [unlit,lit,darkAgain,ir].map(v=>mean(v).toFixed(1)))
  }else{
   assert(!(await p.locator(quick).isVisible()),'Torcia rapida inattesa nella cabina illuminata')
   await checkHud()
   const initial=await shot('partenza')
   assert.match(await p.locator('#prompt').textContent(),/briefing/i)
   await drag(.55,108,0)
   const turn=await shot('rotazione')
   assert(delta(initial,turn)>9,'Il trascinamento orizzontale non modifica la visuale')
   await drag(.55,0,-70)
   const pitch=await shot('inclinazione')
   assert(delta(turn,pitch)>7,'Il trascinamento verticale non modifica la visuale')
   await drag(.56,-108,70,await center('#joy'))
   const moved=await shot('movimento')
   assert(delta(pitch,moved)>9,'Il trascinamento simultaneo non aggiorna la scena')
   assert.equal(await p.locator('#joy b').evaluate(el=>el.style.transform),'none')
   await checkHud()
   console.log(label,'variazione rotazione, inclinazione, movimento',[delta(initial,turn),delta(turn,pitch),delta(pitch,moved)].map(x=>x.toFixed(1)))
  }
 }finally{await p.close()}
}
try{
 for(const viewport of [{width:844,height:390},{width:390,height:844}]){
  await run(viewport,false)
  await run(viewport,true)
 }
 assert.deepEqual(errors,[])
 console.log('Edge • camera, multitocco, HUD, torcia e termica OK')
}catch(err){console.error(errors);throw err}
finally{await browser.close()}
