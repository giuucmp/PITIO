// Ridimensionamento del biglietto anche con il codice più largo e un
// indirizzo pubblico lungo. Non apre la stanza e non segue l'indirizzo.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const out=process.env.OUT,url=process.env.URL||'http://127.0.0.1:5244'
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 const errors=[],requests=[]
 p.setDefaultTimeout(4500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const sample=new URL('/tests/invito.html',url).href
 await p.routeWebSocket(u=>u.pathname==='/'&&u.searchParams.has('token'),()=>{})
 await p.route(sample,r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
  <html lang="it"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <link rel="stylesheet" href="/src/style.css"></head>
  <body><div id="overlay"></div></body></html>`}))
 await p.goto(sample)
 await p.evaluate(async()=>{
  const {panel}=await import('/src/panels.js')
  const {invite}=await import('/src/lobby.js')
  const {Game}=await import('/src/game.js')
  const {levels}=await import('/src/world.js')
  const game=new Game(levels),code='WWWWWW'
  const peers=game.s.heroes.map((h,i)=>({id:i,hero:h.id,online:true}))
  const net={id:0,host:0,count:4,leader:true,peers,game,code,link:'https://pitio-produzione.example.invalid/?stanza='+code}
  game.net=net
  game.occupied=()=>true
  window.mount=id=>{
   net.mode=id==='lobby'?'lobby':'game'
   panel(id,{game,net,mode:net.mode})
  }
  window.mount('lobby')
  await Promise.all([...document.images].map(img=>img.decode()))
  await document.fonts.ready
  window.fallback=()=>{
   Object.defineProperty(navigator,'share',{value:undefined})
   Object.defineProperty(navigator,'clipboard',{value:undefined})
   return invite(net,()=>{})
  }
  window.readTicket=opened=>{
   const card=document.querySelector('.roomInvite'),panel=card.closest('.panel')
   const issues=[]
   const num=card.querySelector('.ticketCode b'),address=card.querySelector('.copyField')
   if(num.textContent!==code||address.value!==net.link)issues.push('link o codice')
   if(address.hidden===opened)issues.push('visibilità indirizzo')
   if(panel.clientWidth+1<panel.scrollWidth)issues.push('pannello largo')
   if(opened&&panel.clientHeight+1<panel.scrollHeight)issues.push('pannello alto '+(panel.scrollHeight-panel.clientHeight))
   const nodes=[...card.querySelectorAll('.ticketCode>span,button,.qrImage,.copyField')].filter(e=>e.clientHeight)
   for(const [i,node] of nodes.entries()){
    const r=node.getBoundingClientRect()
    // L'altezza tipografica di Anton supera di qualche pixel il rigo.
    // Il codice stampato può occupare il margine interno del biglietto.
    const height=node===num.parentElement?node.parentElement.getBoundingClientRect().bottom-r.top:node.clientHeight
    if(node.clientWidth+1<node.scrollWidth||height+1<node.scrollHeight)issues.push('testo '+node.className)
    if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)issues.push('posizione '+node.className)
    if(node.matches('button')&&(r.width<43||r.height<43))issues.push('tocco '+node.className)
    for(const other of nodes.slice(i+1)){
     const q=other.getBoundingClientRect()
     if(Math.min(q.right,r.right)-Math.max(q.left,r.left)>1&&Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>1)issues.push('sovrapposizione')
    }
   }
   return issues
  }
 })
 p.on('request',req=>{if(req.url().includes('example.invalid'))requests.push(req.url())})
 const sizes=[[320,568],[568,320],[390,844],[844,390],[360,740],[393,852],[412,915],[480,320],[667,375],[704,360],[932,430],[768,1024],[1024,768]]
 const issues=[]
 for(const [width,height] of sizes){
  await p.setViewportSize({width,height})
  for(const id of ['lobby','pause','crew']){
   await p.evaluate(id=>window.mount(id),id)
   const open=p.locator('.qrTrigger')
   await open.scrollIntoViewIfNeeded()
   for(const item of await p.evaluate(()=>window.readTicket(false)))issues.push([width,id,'invito',item])
   await open.tap()
   for(const item of await p.evaluate(()=>window.readTicket(true)))issues.push([width,id,'qr',item])
   if(out&&id==='lobby'){
    await p.screenshot({path:out+'/qr-'+width+'.png'})
    await p.locator('.qrImage').screenshot({path:out+'/simbolo-'+width+'.png'})
   }
   await p.click('.qrBack')
   assert(await p.locator('.qrTrigger:focus').count(),'Ritorno al biglietto')
  }
 }
 await p.evaluate(()=>window.fallback())
 assert(await p.locator('.copyField:focus').isVisible())
 assert(await p.locator('.copyField').evaluate(el=>el.selectionEnd-el.selectionStart===el.value.length))
 if(issues.length)console.log(issues.slice(0,20))
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,[])
 assert.equal(issues.length,0)
 console.log('Edge • '+sizes.length*3+' biglietti, link, QR e ritorno al controllo OK')
}finally{await browser.close()}
