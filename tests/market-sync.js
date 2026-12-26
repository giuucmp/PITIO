// Prova del pannello in isolamento con Vite. Due client agiscono sullo stesso Game.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const browser=await chromium.launch({channel:'msedge',headless:true})
const url=process.env.URL||'http://127.0.0.1:5194'
const errors=[]
const out='output/playwright'
await mkdir(out,{recursive:true})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 if(!process.env.URL)await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/pitio-fum',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
 <meta name="viewport" content="width=device-width, initial-scale=1">
 <div id="overlay"></div>
 <script type="module">
  import "/src/style.css"
  import {Game,LAMPEDUSA} from "/src/game.js"
  import {levels} from "/src/world.js"
  import {marketView,buyerView,bindTrade,syncTrade} from "/src/trade-ui.js"
  import {sound} from '/src/audio.js'
  import {icon} from '/src/icons.js'
  const playVoice=sound.playVoice
  window.spoken=[]
  window.currentVoice=()=>sound.memo?.url
  sound.playVoice=(url,options)=>{
   spoken.push([url,options.text,options.memo])
   return playVoice(url,options)
  }
  document.addEventListener('pointerdown',()=>{
   sound.setMusicVolume(0);sound.setEffectsVolume(0)
   sound.start();sound.setMode('pause')
  },{once:true})
  const g=new Game(levels), host=document.querySelector('#overlay')
  window.show=(mode,id='b1')=>{
   const board=mode==='board'
   host.innerHTML='<section class="panel fumPanel '+(board?'':'fumBuyer')+'"><button class="x">'+icon(board?'back':'close',20)+'</button>'+(board?marketView(g):buyerView(g,id))+'</section>'
   if(!board)bindTrade(host)
  }
  window.sync=()=>syncTrade(host,g)
  window.advance=seconds=>{g.tick(seconds);sync()}
  window.sell=(id,action='floor')=>{
   const {x,z}=g.clients.find(c=>c.id===id)
   Object.assign(g.player,{level:3,x,z})
   const o=g.offer(id), result=g.trade(o[action],o.quote)
   sync()
   return result.kind
  }
  window.start=()=>{
   g.s.time=LAMPEDUSA
   g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
   g.arrive()
   g.regroup(3,g.clients[1].x,g.clients[1].z)
   g.s.grace=800
   show("board")
  }
  show("board")
 </script>`}))
 await p.goto(new URL('/pitio-fum',url).href)
 await p.waitForFunction(()=>window.show!=null,null,{timeout:10000})
 assert.match(await p.locator('.fumClosed').innerText(),/8 pezzi/)
 await p.evaluate(()=>start())
 const problems=[]
 for(const [width,height] of [[844,390],[568,320],[320,568],[390,844],[375,667],[667,375],[640,360],[600,350],[736,414],[768,1024],[1024,768]]){
  await p.setViewportSize({width,height})
  for(const mode of ['board','bid']){
   await p.evaluate(m=>show(m),mode)
   await p.evaluate(()=>document.fonts.ready)
   const layout=await p.locator('.panel').evaluate(el=>({
    dx:el.scrollWidth-el.clientWidth,dy:el.scrollHeight-el.clientHeight,
    overflow:[...el.querySelectorAll('button,.fumAsk,.fumLine,.fumDeal,.fumOutcome')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className||n.textContent),
   }))
   if(layout.dx>1||layout.dy>1||layout.overflow.length)problems.push({width,height,mode,...layout})
  }
 }
 assert.deepEqual(problems,[],'Pannelli non contenuti nello schermo '+JSON.stringify(problems))

 await p.setViewportSize({width:844,height:390})
 await p.locator('[data-delta="1"]').tap()
 const price=p.locator('#price')
 const value=await price.inputValue()
 const quote=await price.getAttribute('data-quote')
 assert.equal(await p.evaluate(()=>sell('b0')),'sold')
 assert.equal(await price.inputValue(),value,'Una vendita indipendente ha cambiato il prezzo')
 assert.equal(await p.locator('[data-stock]').textContent(),'14')
 assert.equal(await price.getAttribute('data-quote'),quote)
 assert.equal(await p.evaluate(()=>sell('b1','max')),'counter')
 assert.equal(await price.count(),0,'Una controfferta remota deve invalidare il preventivo aperto')
 assert.deepEqual(await p.evaluate(()=>spoken),[],'La sincronizzazione non deve far partire una voce')
 await p.locator('[data-refresh]').tap()
 assert.deepEqual(await p.evaluate(()=>spoken),[['/voices/cliente1-1.mp3','Un attimo. Stavo pensando.',true]])
 await p.waitForFunction(()=>currentVoice()==='/voices/cliente1-1.mp3',null,{timeout:3000})
 assert.notEqual(await price.getAttribute('data-quote'),quote)
 assert.match(await p.locator('.fumClient').innerText(),/Controfferta/i)
 await p.evaluate(()=>advance(59.3))
 assert.equal(await p.locator('.fumTime').innerText(),'00:01')
 assert.equal(await p.locator('.fumTime.urgent').count(),1)
 await p.evaluate(()=>advance(.7))
 assert.equal(await p.locator('[data-do="trade"]').count(),0)
 assert.match(await p.locator('.fumClosed').innerText(),/Giro cambiato/i)
 assert.equal(await p.evaluate(()=>spoken.length),1)
 await p.screenshot({path:out+'/market-refresh.png'})
 await p.locator('[data-refresh]').tap()
 assert.deepEqual(await p.evaluate(()=>spoken.slice(1)),[['/voices/cliente1-0.mp3','Eh… parli con me?',true]])
 assert.match(await p.locator('.fumClient').innerText(),/Offerta sicura/i)
 assert.equal(await p.evaluate(()=>sell('b1')),'sold')
 assert.equal(await p.locator('[data-refresh]').isDisabled(),true)
 assert.match(await p.locator('[data-refresh]').innerText(),/01:20/)
 await p.evaluate(()=>advance(80))
 assert.equal(await p.locator('[data-refresh]').isEnabled(),true)
 assert.equal(await p.evaluate(()=>spoken.length),2,'Il ritorno del cliente deve attendere il tocco')
 await p.locator('[data-refresh]').tap()
 assert.equal(await p.evaluate(()=>spoken.length),3)
 assert.equal(await price.count(),1)
 await p.evaluate(()=>show('board'))
 await p.locator('.fumMedals summary').tap()
 await p.evaluate(()=>advance(40))
 assert.match(await p.locator('.fumRound').innerText(),/Nuove offerte/i)
 assert.equal(await p.locator('.fumMedals[open]').count(),1)
 assert.equal(await p.locator('.fumLine:not(.labels)').count(),6)
 assert.equal(await p.evaluate(()=>sell('b1')),'sold')
 assert.equal(await p.locator('[data-wait=b1] time').textContent(),'01:20')
 await p.evaluate(()=>advance(1))
 assert.equal(await p.locator('[data-wait=b1] time').textContent(),'01:19')
 await p.evaluate(()=>advance(79))
 assert.equal(await p.locator('[data-wait=b1]').isVisible(),false)
 await p.evaluate(()=>{
  show('bid','b1')
  advance(60)
  document.querySelector('[data-refresh]').click()
 })
 assert.equal(await p.evaluate(()=>spoken.length),3,'Una riapertura senza gesto non deve avviare la battuta')
 assert.deepEqual(errors,[])
 console.log('Edge • fum.io, 22 pannelli, offerte concorrenti e voce solo al tocco su Rivedi la proposta OK')
}finally{await browser.close()}
