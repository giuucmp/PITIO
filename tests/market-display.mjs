// Prova su Vite locale. I due telefoni preparano proposte indipendenti.
// Il pannello è quello di gioco, senza caricare la scena per ogni formato.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root='http://127.0.0.1:5277/test-fumio'
const out='output/playwright/fumio-v2'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5277\/\?token=/,()=>{})
 p.setDefaultTimeout(4500)
 await p.route(root,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><div id="overlay"></div>'}))
 await p.goto(root)
 await p.evaluate(async()=>{
  await import('/src/style.css')
  const {panel}=await import('/src/panels.js')
  const {Game,LAMPEDUSA}=await import('/src/game.js')
  const {levels,objects}=await import('/src/world.js')
  const {syncTrade}=await import('/src/trade-ui.js')
  const host=document.getElementById('overlay')
  let g
  window.clients=()=>g.clients.map(({id,label})=>({id,label,profile:g.offer(id).profile}))
  window.show=id=>panel(id?'buyer':'market',{game:g,mode:'game',detail:id})
  window.sell=(id,price,hero='giuseppe')=>{
   const prev=g.s.active
   g.s.active=hero
   const {x,z}=objects[id]
   Object.assign(g.player,{x,z,level:3})
   const result=g.trade(price,g.offer(id).quote)
   g.s.active=prev
   return result.kind
  }
  window.sync=()=>syncTrade(host,g)
  window.advance=seconds=>{g.tick(seconds);sync()}
  window.online=status=>{
   g.parked=new Set(status==='offline'?['giuseppe']:[])
   g.occupied=hero=>hero==='giuseppe'&&status==='busy'
   sync()
  }
  window.ledger=(expanded=false,final=false)=>{
   scenario()
   for(let i=0;i<12;i++){
    const o=g.offer(g.contract.id)
    if(i===0){sell(o.id,67);sell(o.id,56);sell('b3',37,'barbara')}
    else sell(o.id,o.floor,'giuseppe')
    if(i<11)g.advanceBreak(g.nextBreak.until)
   }
   if(final){
    g.finish()
    panel('end',{game:g,mode:'game'})
   }else show()
   if(expanded)host.querySelector('.fumMedals summary').click()
  }
  window.scenario=(slot=0,mode='open')=>{
   g=new Game(levels)
   g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
   g.s.time=LAMPEDUSA
   g.arrive()
   g.s.grace=800
   g.s.time+=slot*60
   g.s.gear=['chiave','badge','scala']
   g.newContract()
   g.s.active=mode==='wrong'?'giuseppe':g.offer(g.contract.id).request?.hero||'giuseppe'
   if(mode==='eight')g.s.pieces.length=8
   if(mode==='stock'){g.s.sold=12;g.s.cash=1199}
   if(mode==='last'){g.s.sold=14;g.s.cash=1280}
   if(mode==='missed'){sell(g.contract.id,g.contract.min-1,g.s.active);show();return}
   if(['sold','rejected','available','updated'].includes(mode)){
    const id=g.contract.id,o=g.offer(id)
    show(id)
    sell(id,mode==='sold'?o.floor:mode==='updated'?o.max:90,g.s.active)
    sync()
    if(mode==='available')advance(25)
    return
   }
   if(mode==='counter')sell(g.contract.id,g.offer(g.contract.id).max,g.s.active)
   if(mode==='pass'||mode==='bonus')sell(g.contract.id,g.contract.min,g.s.active)
   if(mode==='peer'){
    g.s.active='barbara'
    show('b3')
   }else if(mode==='bonus'){
    g.s.active=g.contract.pass.hero
    show(g.contract.pass.id)
   }else if(mode==='ordinary'){
    show('b5')
   }else if(mode==='board'||mode==='pass')show()
   else show(g.contract.id)
  }
  scenario(0,'peer')
 })
 const price=p.locator('#price')
 const add=()=>p.tap('[data-delta="1"]')
 assert.match(await p.locator('.fumDeal').textContent(),/stima.*44 G/i,'Confronto immediato con il prossimo giro')
 await add();await add()
 const before=await price.getAttribute('data-quote')
 assert.equal(await price.inputValue(),'37')
 await p.evaluate(()=>{sell('b1',67);sell('b1',56);sync()})
 assert.equal(await price.inputValue(),'37')
 assert.equal(await price.getAttribute('data-quote'),before)
 assert.equal(await p.locator('.fumTrack .now.won').count(),1,'Manca il premio ricevuto dall’altro telefono')
 assert.match(await p.locator('.fumOutcome').textContent(),/63 G.*\+33 pt/i)
 assert.match(await p.locator('.fumClient').textContent(),/Barbara/)
 assert.match(await p.locator('.fumDeal').textContent(),/Passaparola.*Sergio/i)
 assert.match(await p.locator('.fumAsk').textContent(),/13 pz per 11 giri/)
 assert.equal(await p.locator('[data-stock]').textContent(),'14')
 await p.evaluate(()=>advance(60))
 assert.equal(await price.count(),0)
 await p.tap('[data-refresh]')
 assert.equal(await price.inputValue(),'44')
 assert.doesNotMatch(await p.locator('.fumOutcome').textContent(),/\+33 pt/)
 await p.evaluate(()=>{
  scenario()
  sell('b1',51);sell('b3',37,'barbara')
  advance(420)
  show('b3')
 })
 assert.equal(await p.locator('.fumName q').textContent(),'T-ti tiro la Diavolina!')
 await add()
 await p.evaluate(()=>{sell('b0',60,'kate');sync()})
 assert.equal(await p.locator('.fumName q').textContent(),'D-dispari. Ho d-detto dispari!')
 assert.equal(await price.inputValue(),'35')
 assert.equal(await p.locator('.fumAdvice.matched').count(),1)
 await p.evaluate(()=>{scenario(0,'peer');show('b1');online('busy')})
 assert.match(await p.locator('[data-hero]').textContent(),/Avvisa Giuseppe/)
 await p.evaluate(()=>online('offline'))
 assert.match(await p.locator('[data-hero]').textContent(),/Giuseppe offline/)
 assert.equal(await p.locator('.fumRequest[data-do]').count(),0)
 await p.evaluate(()=>online('free'))
 assert.match(await p.locator('[data-hero]').textContent(),/Chiama Giuseppe/)
 await p.evaluate(()=>{scenario();sell('b1',90);show()})
 assert.equal(await p.locator('[data-wait=b1]').isVisible(),true)
 await p.evaluate(()=>advance(25))
 assert.equal(await p.locator('[data-wait=b1]').isVisible(),false)
 assert.match(await p.locator('.fumSummary').textContent(),/Giuseppe/)
 await p.evaluate(()=>scenario(0,'missed'))
 assert.match(await p.locator('.fumDeal').textContent(),/Contratto sfumato/)
 assert.equal(await p.locator('.fumLine.target').count(),0)
 assert.equal(await p.locator('.fumNext').count(),0)
 await p.evaluate(()=>{scenario();advance(35);sell('b1',90);show()})
 assert.match(await p.locator('.fumDeal').textContent(),/Contratto sfumato/)
 await p.evaluate(()=>advance(25))
 assert.match(await p.locator('.fumDeal').textContent(),/Salvo Loco/)
 await p.evaluate(()=>{scenario();advance(34);sell('b1',90);show()})
 assert.match(await p.locator('.fumDeal').textContent(),/Contratto del giro/)
 await p.evaluate(()=>advance(25))
 assert.match(await p.locator('.fumSummary').textContent(),/Giuseppe/)
 await p.evaluate(()=>scenario(0,'eight'))
 assert.match(await p.locator('.fumAsk').textContent(),/7 pz per 11 giri/)
 await p.evaluate(()=>{scenario();sell('b1',90);sync()})
 assert.match(await p.locator('.fumClosed').textContent(),/respinta/i)
 assert.equal(await p.locator('[data-refresh]').isDisabled(),true)
 await p.evaluate(()=>advance(25))
 assert.equal(await p.locator('[data-refresh]').isEnabled(),true)
 assert.match(await p.locator('.fumClosed').textContent(),/disponibile/i)
 await p.evaluate(()=>scenario(0,'ordinary'))
 assert.equal(await price.inputValue(),'23')
 assert.match(await p.locator('.fumOutcome').innerText(),/in perdita/i)
 assert.match(await p.locator('.fumOutcome').innerText(),/-7 pt/i)
 await price.fill('30')
 assert.match(await p.locator('.fumOutcome').innerText(),/in pari/i)
 const faces=await p.evaluate(async()=>{
  scenario(0,'board')
  const faces=[...document.querySelectorAll('.fumLine .fumPortrait')]
  await Promise.all(faces.map(async(face,i)=>{
   const path=face.querySelector('image')?.getAttribute('href')
   if(path!=='/art/ospite-'+i+'.webp')throw Error('Ritratto errato per '+clients()[i].label)
   const portrait=new Image()
   portrait.src=path
   await portrait.decode()
  }))
  return faces.filter(face=>face.getBoundingClientRect().width>=20).map(face=>face.innerHTML)
 })
 assert.equal(new Set(faces).size,6,'I sei clienti si devono poter riconoscere anche da piccoli')
 await p.evaluate(()=>scenario())
 assert.equal(await p.locator('.fumName .fumPortrait').innerHTML(),faces[1])
 const devtools=await p.context().newCDPSession(p)
 const problems=[]
 let count=0
 for(const [width,height,notch] of [
  [390,844],[844,390],[320,568],[568,320],[568,284],[360,640],[640,360],[375,667],
  [667,375],[736,414],[768,1024],[1024,768],[390,844,1],[844,390,1],[932,430,1],
  [480,320],[568,320,1],[390,720],[393,760,1],[360,720],[380,680,1],[768,360,1],
  [320,520],[354,540],[355,640,1],[393,655,1],[412,720,1],[393,610,1],[740,320,1],[812,375,1],
  [280,568],[320,480],[470,270],[480,380],[540,270],[671,390,1],
 ]){
  await p.setViewportSize({width,height})
  const insets=!notch?{left:0,right:0,top:0,bottom:0}:width>height?
   {left:56,right:56,top:0,bottom:21}:{top:47,right:0,bottom:34,left:0}
  await devtools.send('Emulation.setSafeAreaInsetsOverride',{insets})
  await p.evaluate(()=>document.fonts.ready)
  const batch=await p.evaluate(()=>{
   const errors=[]
   const people=clients()
   const box=el=>el.getBoundingClientRect()
   const touch=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
    Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
   function missingNames(){
    const soldTo=new Set([...document.querySelectorAll('.fumReceipts td:nth-child(3)')].map(td=>td.textContent))
    return people.some(c=>!soldTo.has(c.label))
   }
   const popups={sold:'Cliente occupato',rejected:'Offerta respinta',available:'Cliente disponibile',updated:'Offerta cambiata'}
   let n=0
   for(let i=0;i<12;i++){
    for(const mode of ['open','wrong','counter','board','pass','last','stock','bonus','ordinary','eight','missed',...Object.keys(popups)]){
     scenario(i,mode)
     const root=document.querySelector('.fumPanel')
     const items=[...root.querySelectorAll('button,.fumName,.fumDeal,.fumOutcome,.fumLine,.fumRequest,.fumTerms,summary,#price,.fumClient,.fumSummary,.fumRenew')]
     const over=items.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.innerText)
     const buyer=root.querySelector('[data-buyer]'),renew=root.querySelector('[data-renew]')
     if(popups[mode]){
      const person=people.find(c=>c.id===renew?.dataset.renew)
      if(!person||renew.querySelector('h2').textContent!==popups[mode]||
         !renew.querySelector('p').textContent.startsWith(person.label+' · '))over.push('Nome nella risposta')
     }else if(buyer){
      const person=people.find(c=>c.id===buyer.dataset.buyer)
      const name=buyer.querySelector('.fumName h2'),profile=buyer.querySelector('.fumName span')
      if(!box(name).width||name.textContent!==person.label||profile.textContent!==person.profile||
         [...root.querySelectorAll('.fumRound,.fumTime,.x,.fumName span,.fumName q,.fumName .fumPortrait')]
          .some(el=>touch(box(name),box(el))))over.push(person.label)
     }else{
      const rows=[...root.querySelectorAll('.fumLine:not(.labels)')]
      if(rows.length!==people.length)over.push('Elenco incompleto')
      for(const [index,row] of rows.entries()){
       const first=row.firstElementChild,label=first.querySelector('span')
       const price=[...row.children].find(el=>el!==first&&!el.hidden)
       if(!label||label.textContent!==people[index].label||!box(label).width||
          box(label).right>box(first).right+1||box(first).right>box(price).left+1||
          first.scrollWidth>first.clientWidth+1)over.push(people[index].label)
      }
     }
     const miss=items.filter(el=>{
      if(!el.matches('button,summary,#price'))return false
      const box=el.getBoundingClientRect()
      return box.width&&!el.contains(document.elementFromPoint(box.x+box.width*.5,box.y+box.height*.5))
     }).map(el=>el.className||el.innerText)
     const dx=root.scrollWidth-root.clientWidth,dy=root.scrollHeight-root.clientHeight
     if(dx>1||dy>1||over.length||miss.length)errors.push({slot:i,mode,dx,dy,over,miss})
     n++
    }
   }
   for(const expanded of [false,true]){
    ledger(expanded)
    const root=document.querySelector('.fumPanel')
    const parts=[...root.querySelectorAll('.fumRound,.fumLogo,.fumBalances span,.fumTime,.x')]
    const boxes=parts.map(el=>el.getBoundingClientRect())
    const overlap=boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
     Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1))
    const dx=root.scrollWidth-root.clientWidth,dy=root.scrollHeight-root.clientHeight
    if(expanded&&missingNames())errors.push({mode:'ledger',names:'mancanti'})
    if(dx>1||(!expanded&&dy>1)||overlap)errors.push({mode:'ledger',expanded,dx,dy,overlap})
    n++
   }
   ledger(true,true)
   const results=document.querySelector('.results'),receipts=results.querySelector('.fumReceipts')
   // Il totale entra ingrandito. Misuriamo il registro a transizione conclusa.
   for(const a of results.getAnimations({subtree:true}))a.finish()
   const bounds=receipts.getBoundingClientRect(),table=receipts.querySelector('table').getBoundingClientRect()
   const clipped=[...receipts.querySelectorAll('li,td,th')].some(li=>li.scrollWidth-li.clientWidth>1)||
    missingNames()||table.right>box(results).right+1
   if(results.scrollWidth-results.clientWidth>1||table.right>bounds.right+1||clipped||
      !receipts.querySelector('.fumReferred')||!results.querySelector('.fumMedals').innerText.includes('Extra +37 G')){
    errors.push({mode:'result',dx:results.scrollWidth-results.clientWidth,over:table.right-bounds.right,clipped})
   }
   n++
   return {errors,n}
  })
  count+=batch.n
  if(batch.errors.length)problems.push({width,height,notch,total:batch.errors.length,samples:batch.errors.slice(0,4)})
  if([320,568,390,844].includes(width)&&!notch){
   for(const [slot,mode] of [[0,'board'],[0,'pass'],[0,'open'],[5,'counter'],[10,'stock']]){
    await p.evaluate(([i,key])=>scenario(i,key),[slot,mode])
    await p.screenshot({path:out+'/schermo-'+width+'x'+height+'-'+mode+'.png'})
   }
  }
 }
 // Con voto e sirena il nome può affiancare il giro. Controlliamo anche
 // il caso in cui un testo copra il vicino senza provocare scorrimento.
 await devtools.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:0,right:0,top:0,bottom:0}})
 await p.evaluate(()=>document.body.insertAdjacentHTML('beforeend',
  '<section id="teamVote"><b>Giuseppe · Pausa</b><button>No</button><button>Sì</button></section><div id="danger">Sirena</div>'))
 for(const [width,height] of [[320,454],[375,552],[480,320],[568,249],[540,270]]){
  await p.setViewportSize({width,height})
  const issues=await p.evaluate(()=>{
   const errors=[]
   for(let i=0;i<6;i++)for(const mode of ['open','wrong','counter','bonus']){
    scenario(i,mode)
    const rect=sel=>document.querySelector(sel).getBoundingClientRect()
    const title=rect('.fumName h2'),round=rect('.fumRound'),panel=rect('.fumPanel')
    const overlap=Math.min(title.right,round.right)>Math.max(title.left,round.left)+1&&
     Math.min(title.bottom,round.bottom)>Math.max(title.top,round.top)+1
    const bottom=rect('.fumSubmit').bottom-panel.bottom
    if(!title.width||overlap||title.left<panel.left||title.right>panel.right||bottom>1)errors.push({slot:i,mode,overlap,bottom})
   }
   return errors
  })
  if(issues.length)problems.push({width,height,issues})
  count+=24
 }
 await p.evaluate(()=>document.querySelectorAll('#danger,#teamVote').forEach(el=>el.remove()))
 assert.deepEqual(errors,[])
 assert.equal(problems.length,0,JSON.stringify(problems))
 await p.evaluate(()=>scenario(0,'counter'))
 await p.fill('#price','67')
 assert.match(await p.locator('.fumOutcome').innerText(),/perdi l.extra/i)
 await p.evaluate(()=>{sell('b1',67);show('b1')})
 assert.match(await p.locator('.fumClient').innerText(),/extra sfumato/i)

 // Misura gli effetti prima di un’uscita silenziosa. Lo stesso controllo
 // degli effetti del gioco deve spegnere anche i toni della trattativa.
 await p.evaluate(async()=>{
  const {sound}=await import('/src/audio.js')
  const connect=AudioNode.prototype.connect,samples=new Float32Array(8192)
  let meter
  AudioNode.prototype.connect=function(node,...args){
   if(node!==this.context.destination||!(this.context instanceof AudioContext))return connect.call(this,node,...args)
   meter=this.context.createAnalyser()
   meter.fftSize=samples.length
   const silent=this.context.createGain()
   silent.gain.value=0
   connect.call(this,meter);connect.call(meter,silent);connect.call(silent,node)
   return node
  }
  window.peak=()=>{
   if(!meter)return 0
   meter.getFloatTimeDomainData(samples)
   return samples.reduce((n,x)=>Math.max(n,Math.abs(x)),0)
  }
  window.effects=value=>sound.setEffectsVolume(value)
  sound.setMusicVolume(0);sound.setVoiceVolume(0);effects(.85)
  document.addEventListener('pointerdown',()=>{sound.start();sound.setMode('pause')},{once:true})
  scenario()
 })
 await p.tap('[data-push]')
 await p.waitForFunction(()=>peak()>.001,null,{timeout:1500})
 await p.waitForFunction(()=>peak()<.0001)
 await p.evaluate(()=>scenario(0,'counter'))
 await add()
 await p.waitForFunction(()=>peak()>.001,null,{timeout:1500})
 await p.waitForFunction(()=>peak()<.0001)
 await add()
 await p.waitForFunction(()=>peak()>.001,null,{timeout:1500})
 await p.waitForFunction(()=>peak()<.0001)
 await p.evaluate(()=>effects(0))
 await add()
 await p.waitForTimeout(110)
 assert.ok(await p.evaluate(()=>peak()<.0001),'Effetti ancora attivi a volume zero')
 assert.deepEqual(errors,[])
 console.log('Edge • '+count+' pannelli nelle due direzioni, Passaparola concorrente, scadenze ed effetti audio OK')
}finally{await browser.close()}
