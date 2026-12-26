import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import fs from 'node:fs/promises'
const b=await chromium.launch({channel:'msedge',headless:true})
const host=process.env.URL||'http://127.0.0.1:3000/'
const out='output/playwright/primi-passi'
await fs.mkdir(out,{recursive:true})
const notes=[],errors=[]
async function session(w,h,choice){
 const id=w+'-'+choice
 const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>errors.push(id+' '+e.message))
 const c=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const wait=ms=>p.waitForTimeout(ms)
 const tap=act=>p.locator('[data-do="'+act+'"]:visible').first().tap()
 async function shot(key){
  await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('#overlay img'),el=>el.decode().catch(()=>{}))))
  const item=await p.evaluate(()=>{
   const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}
   const panel=document.querySelector('#overlay .panel')
   const buttons=[...document.querySelectorAll('#hud button,#joy,#overlay [data-do],#snack,#guide,#start')].filter(e=>e.getBoundingClientRect().width)
   return {buttons:buttons.map(e=>({id:e.id||e.dataset.do,r:rect(e),msg:e.innerText,hit:e.contains(document.elementFromPoint(rect(e)[0]+rect(e)[2]*.5,rect(e)[1]+rect(e)[3]*.5))})),title:document.querySelector('#clueText b')?.textContent,
     guide:document.querySelector('#clue small')?.textContent,expanded:document.querySelector('#clue')?.getAttribute('aria-expanded'),panel:panel?[panel.scrollHeight,panel.clientHeight,panel.scrollWidth,panel.clientWidth]:null}
  })
  await p.screenshot({path:out+'/'+id+'-'+key+'.png',scale:'css'})
  notes.push({id,key,...item})
  console.log(id,key,item.buttons.find(i=>i.id==='clue')?.msg.replaceAll('\n',' '),item.buttons.find(i=>i.id==='prompt')?.msg.replaceAll('\n',' '),item.panel)
 }
 try{
  await p.goto(host)
  await p.locator('#start:enabled').waitFor({timeout:40000})
  await shot('menu')
  await p.locator('#guide').tap();await shot('aiuto')
  await p.locator('#overlay .x').tap()
  await p.locator('#start').tap()
  await p.locator('#hud:visible').waitFor({timeout:90000})
  await wait(250);await shot('apparizione')
  await wait(5400);await shot('t6')
  await p.locator('#prompt').tap()
  await wait(200);await shot('briefing')
  if(choice==='staffetta')await tap('track')
  else {
   const area=p.locator('#overlay .yes[data-do="close"]')
   const rect=await area.boundingBox()
   assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=h,'Esplora nascosto')
   await area.tap()
  }
  await wait(320);await shot('post-briefing')
  await wait(5600);await shot('post-briefing-6')
  const x=w*.18,y=h*.49
  await touch('touchStart',{x,y,id:0})
  for(let i=1;i<=8;i++)await touch('touchMove',{x:x+Math.min(w,h)*.6*i/8,y,id:0})
  await touch('touchEnd')
  await wait(370);await shot('verso-uscita')
  const joy=await p.locator('#joy').boundingBox()
  const stick={x:joy.x+joy.width/2,y:joy.y+joy.height/2,id:0}
  await touch('touchStart',stick);await touch('touchMove',{...stick,y:stick.y-joy.height*.4})
  try{await p.locator('#prompt:visible').filter({hasText:/biglietto/i}).waitFor({timeout:2600})}
  finally{await touch('touchEnd')}
  await wait(280);await shot('n1')
  assert.match(await p.locator('#clue').innerText(),/biglietto di kate/i)
  await p.locator('#prompt').tap()
  await wait(170);await shot('kate')
  await p.locator('#overlay .yes').tap()
  await wait(320);await shot('dopo-kate')
  await wait(3500);await shot('chiave')
  await p.locator('#clue').tap()
  await wait(225);await shot('indizio')
  if(choice==='staffetta'){await tap('phone');await tap('close')}
  else assert.match(await p.locator('#clue').innerText(),/poppa/i)
  await tap('phone');await shot('telefono')
  await tap('crew');await shot('rubrica')
  await tap('call:barbara');await wait(250);await shot('barbara')
  await tap('power');await wait(320);await shot('potere')
 }catch(e){errors.push(id+' '+e.message);console.error(id,e.message);await shot('errore').catch(()=>{})}
 finally{await p.close()}
}
try{await Promise.all([session(320,568,'inizio'),session(568,320,'inizio'),session(390,844,'staffetta')])}
finally{await fs.writeFile(out+'/riscontri.json',JSON.stringify(notes,null,2));await b.close()}

assert.deepEqual(errors,[])
console.log('Edge • tre prologhi, briefing, rotazione, biglietto, staffetta facoltativa e cambio di ruolo')
