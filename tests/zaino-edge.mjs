// Build temporanea e server solo su loopback, come in viaggio-edge.
// Le scorciatoie di posizione e di tempo restano nel processo di prova.
import assert from 'node:assert/strict'
import {tour,tap,visible} from './viaggio-edge.mjs'
import {Game,LINOSA} from '../src/game.js'
import {levels,names,objects,posters} from '../src/world.js'

const sizes=[[320,460],[320,568],[360,640],[375,667],[390,844],[412,915],[480,320],
 [568,249],[568,250],[568,284],[568,320],[640,320],[667,276],[667,375],[736,320],
 [740,360],[844,390],[852,393],[932,430],[1024,768],[768,1024]]
const openBag=async p=>{
 await tap(p,'phone')
 await tap(p,'inventory')
 await visible(p,'.zainoPanel')
}
const settle=p=>p.evaluate(async()=>{
 await document.fonts.ready
 await Promise.all([...document.querySelectorAll('.zainoPanel img')].map(img=>img.decode()))
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
})
const resize=async(p,width,height)=>{
 await p.setViewportSize({width,height})
 await settle(p)
}
const count=(p,n)=>p.waitForFunction(n=>document.querySelector('.zPaper ol')?.children.length===n,n)
const field=(p,name)=>p.locator('[data-z="'+name+'"]').textContent()

async function geometry(p){
 return p.evaluate(()=>{
  const get=sel=>document.querySelector(sel),problems=[]
  const panel=get('.zainoPanel'),kit=get('.zKit'),paper=get('.zPaper')
  kit.scrollTop=paper.scrollTop=0
  for(const node of [panel,kit,paper,get('.zDiary'),get('.zShelf')]){
   if(node.scrollWidth>node.clientWidth+1)problems.push(node.className+' largo di '+(node.scrollWidth-node.clientWidth))
   if(node!==paper&&node!==kit&&node.scrollHeight>node.clientHeight+1)problems.push(node.className+' alto')
  }
  const rect=n=>n.getBoundingClientRect()
  if(innerWidth>=480&&innerWidth>innerHeight&&rect(kit).right>rect(paper).left)problems.push('colonne')
  if(innerWidth<innerHeight&&rect(kit).bottom>rect(paper).top)problems.push('ritratto')
  if(paper.clientHeight<82)problems.push('diario troppo basso')
  for(const node of panel.querySelectorAll('button')){
   const r=rect(node)
   if(kit.contains(node))node.scrollIntoView({block:'nearest'})
   const at=rect(node)
   if(at.top<0||at.left<0||at.bottom>innerHeight+.5||at.right>innerWidth+.5)problems.push('fuori '+node.dataset.do)
   if(!node.contains(document.elementFromPoint(at.x+r.width/2,at.y+r.height/2)))problems.push('coperto '+node.dataset.do)
  }
  kit.scrollTop=0
  const lines=Array.from(paper.querySelectorAll('li'))
  for(const line of lines){
   if(line.scrollWidth>line.clientWidth+1)problems.push('riga '+line.value+' larga')
   const [number,hero,place]=[...line.children].map(rect)
   if(number.right>hero.left||hero.right>place.left)problems.push('colonne riga '+line.value)
  }
  if(lines.length){
   paper.scrollTop=paper.scrollHeight
   if(rect(lines.at(-1)).bottom>rect(paper).bottom+1)problems.push('primo recupero irraggiungibile')
   paper.scrollTop=0
  }
  return {problems,extra:kit.scrollHeight-kit.clientHeight}
 })
}

async function swipe(p,sel){
 const c=await p.context().newCDPSession(p)
 const box=await p.locator(sel).boundingBox()
 const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const point=t=>({id:0,x:box.x+box.width*.6,y:box.y+box.height*(.92-.81*t)})
 await touch('touchStart',point(0))
 for(let i=1;i<=10;i++)await touch('touchMove',point(i/10))
 await touch('touchEnd')
 await c.detach()
 await p.waitForFunction(sel=>document.querySelector(sel).scrollTop>0,sel)
}

await tour('zaino-v2',async({phone,shot,server})=>{
 const p=await phone(),bad=[],extra=[]
 const originals=[]
 p.on('request',req=>{
  if(Object.values(posters).some(([file])=>req.url().endsWith('/art/'+file+'.webp')))originals.push(req.url())
 })
 await openBag(p)
 await settle(p)
 await shot(p,'partenza')
 assert.equal(await field(p,'total'),'0')
 assert.equal(await p.locator('.zFrames button').count(),0)
 for(const [w,h] of [[568,250],[390,844]]){
  await resize(p,w,h)
  assert.deepEqual(await geometry(p),{problems:[],extra:0})
  assert.equal(await p.locator('.zPaper').evaluate(el=>el.scrollHeight-el.clientHeight),0)
  await shot(p,'partenza')
 }
 await tap(p,'crew')
 await visible(p,'.contactsPanel')
 await p.evaluate(()=>{qa.g.s.enemies=[]})
 await tap(p,'scout:miky')
 await visible(p,'#hud')
 await p.evaluate(()=>{
  for(let i=0;i<60&&!qa.g.s.pieces.length;i++)qa.g.tick(1)
 })
 await openBag(p)
 assert.equal(await field(p,'miky'),'1')
 assert.equal(await field(p,'giuseppe'),'0')
 assert.match(await p.locator('.zCargo .row').textContent(),/Fumo\s*1 pezzo$/)
 assert.match(await p.locator('.zGear').textContent(),/Nessun attrezzo/)
 assert.match(await p.locator('.zPaper li').textContent(),/01MikySalottinoPonte cabine/)
 await resize(p,390,844)
 await shot(p,'compagno')
 await tap(p,'notes')
 await visible(p,'.panel h2')
 assert.equal(await p.locator('.panel h2').textContent(),'Indizi')
 await tap(p,'phone')
 await tap(p,'inventory')
 // I pacchi arrivano in ordine diverso dalla numerazione dei nascondigli.
 await p.evaluate(()=>{
  const g=qa.g,s=g.s
  for(const [id,h] of [[4,1],[2,3],[6,2],[5,0],[8,3],[9,2],[7,1],[10,0]]){
   const item=g.levels.flatMap(l=>l.items).find(o=>o.id==='p'+id)
   g.collectPiece(item,s.heroes[h])
  }
  s.notes=['n1','n2','n3']
  s.arts=['a3','a4','a2','a1']
  s.gear=['chiave','badge','scala']
  qa.open('inventory')
 })
 await count(p,9)
 assert.equal(await field(p,'gear'),'Chiave di ottone · Badge equipaggio · Scala pieghevole')
 assert.equal(await field(p,'notes'),'3')
 assert.equal(await field(p,'arts'),'4')
 assert.deepEqual(await p.locator('.zPaper li').evaluateAll(rows=>rows.map(r=>r.value)),[9,8,7,6,5,4,3,2,1])
 for(const [w,h] of sizes){
  await resize(p,w,h)
  const {problems,extra:scroll}=await geometry(p)
  if(problems.length)bad.push([w,h,problems])
  if(scroll>1)extra.push([w,h,scroll])
  if(problems.length||[390,320,568,667,844,480].includes(w))await shot(p,'squadra-'+h)
 }
 console.log('Edge • '+sizes.length+' formati • scorrimento inventario',extra,'difetti',bad)
 assert.deepEqual(bad,[])
 assert.deepEqual(extra,[],'Tutti i quadri devono essere raggiungibili al primo tocco')
 assert.deepEqual(originals,[],'Originali aperti prima di toccare i quadri')
 // In verticale anche l'arrivo del primo quadro ridimensiona il registro.
 // Il lettore deve ritrovare la stessa riga in testa alla parte visibile.
 await resize(p,390,844)
 const shift=await p.evaluate(()=>{
  const s=qa.g.s,arts=s.arts
  s.arts=[]
  qa.open('inventory')
  const paper=document.querySelector('.zPaper'),row=paper.querySelector('li[value="7"]')
  const offset=()=>row.getBoundingClientRect().top-paper.getBoundingClientRect().top
  paper.scrollTop=row.offsetTop-5
  const start=offset()
  s.arts=arts
  qa.open('inventory')
  return Math.abs(offset()-start)
 })
 assert.ok(shift<1.1,'La comparsa dei quadri ha spostato la lettura di '+shift+' px')
 await resize(p,568,250)
 await p.locator('.zPaper').evaluate(el=>el.scrollTop=0)
 await swipe(p,'.zPaper')
 assert.equal(await p.locator('.zKit').evaluate(el=>el.scrollTop),0)
 for(const id of ['a4','a1','a3','a2']){
  await tap(p,'art:'+id)
  await visible(p,'.artPanel .painting')
  assert.equal(await p.locator('.artHeading h2').textContent(),posters[id][1])
  await p.locator('.artBag').tap()
  await count(p,9)
 }
 await tap(p,'notes')
 assert.match(await p.locator('#overlay').textContent(),/Biglietto di Kate/)
 await tap(p,'phone')
 await tap(p,'close')
 await visible(p,'#hud')
 // Vendite effettive al prezzo minimo in piazza. Il primo pezzo era di Miky.
 const cash=await p.evaluate(()=>{
  const g=qa.g,s=g.s
  for(const [id,h] of [[3,0],[11,0],[12,3],[13,3],[14,2],[15,1]]){
   g.collectPiece(g.levels.flatMap(l=>l.items).find(o=>o.id==='p'+id),s.heroes[h])
  }
  g.sail()
  for(const buyer of g.clients.slice(0,3)){
   g.regroup(3,buyer.x,buyer.z)
   const offer=g.offer(buyer.id)
   if(g.trade(offer.floor,offer.quote).kind!=='sold')throw Error('Vendita')
  }
  g.events.length=0
  return s.cash
 })
 await resize(p,844,390)
 await openBag(p)
 await settle(p)
 assert.equal(await field(p,'stock'),'12 pezzi')
 assert.equal(await field(p,'total'),'15')
 assert.equal(await field(p,'cash'),String(cash))
 assert.equal(await field(p,'sold'),'3')
 assert.equal(await p.locator('.zPaper em').count(),3)
 assert.match(await p.locator('.zPaper li').last().textContent(),/MikySalottinoPonte cabineVenduto/)
 for(const [w,h] of [[390,844],[568,250],[844,390]]){
  await resize(p,w,h)
  assert.deepEqual(await geometry(p),{problems:[],extra:0})
  await shot(p,'piazza')
 }
 await p.locator('.zPaper').evaluate(el=>el.scrollTop=el.scrollHeight)
 await shot(p,'venduti')
 await p.close()

 const old=new Game(levels)
 old.s.pieces=['p4','p1','p8']
 old.s.time=LINOSA
 old.arrive()
 delete old.save.foundBy
 const saved=await phone(390,844,old.save)
 await openBag(saved)
 await settle(saved)
 assert.equal(await field(saved,'giuseppe'),'–')
 assert.match(await field(saved,'hint'),/3 recuperi senza nome/)
 assert.equal(await saved.locator('.zPaper li b').filter({hasText:'Non registrato'}).count(),3)
 await shot(saved,'scalo-precedente')
 await resize(saved,568,250)
 assert.deepEqual(await geometry(saved),{problems:[],extra:0})
 await shot(saved,'scalo-precedente')
 await saved.close()

 // Due telefoni e il server della partita. Il secondo raccoglie dal mondo
 // con la mano, mentre il primo tiene aperto il registro di squadra.
 const [a,b]=await Promise.all([phone(568,250,false),phone(844,390,false)])
 await tap(a,'online')
 await tap(a,'host')
 await visible(a,'.seat.me')
 const room=server.hub.rooms.get(await a.locator('.ticketCode b').innerText())
 await tap(b,'online')
 await b.fill('#invite',room.code)
 await b.tap('#joinForm button')
 await visible(b,'.seat.me')
 await tap(a,'departGroup')
 await visible(a,'#film')
 room.update(60)
 await Promise.all([a,b].map(p=>visible(p,'#hud')))
 const g=room.game,s=g.s,helper=s.heroes[1]
 await openBag(a)
 Object.assign(helper,{x:objects.p1.x,z:objects.p1.z+.44,level:0})
 room.refresh(true)
 await b.waitForFunction(()=>qa.g.near()?.id==='p1')
 await tap(b,'interact')
 await count(a,1)
 assert.equal(await a.locator('.zPaper li b').textContent(),names[helper.id])
 Object.assign(helper,{x:-1.3,z:.8,level:0})
 s.gear=['chiave','scala']
 for(const [i,h] of [[4,1],[2,3],[6,0],[5,0],[8,3],[9,2],[7,1]])g.collectPiece(objects['p'+i],s.heroes[h])
 s.notes=['n1']
 s.arts=['a1']
 room.refresh()
 await count(a,8)
 await settle(a)
 const before=await a.evaluate(()=>{
  const panel=document.querySelector('.zainoPanel'),paper=panel.querySelector('.zPaper')
  const row=paper.querySelector('li[value="5"]')
  const button=panel.querySelector('[data-do="art:a1"]')
  button.focus()
  paper.scrollTop=row.offsetTop-5
  window.zRead={row,button,panel}
  return row.getBoundingClientRect().top
 })
 await shot(a,'in-lettura')
 // Invia davvero il compagno libero dal secondo telefono. Accorcia solo
 // il cammino, lasciando a advanceSearch la decisione e l'attribuzione.
 await tap(b,'phone')
 await tap(b,'crew')
 await tap(b,'scout:miky')
 await b.waitForFunction(()=>qa.g.s.heroes[2].mission?.id==='p3')
 Object.assign(s.heroes[2],{x:objects.p3.x,z:objects.p3.z-.4})
 s.arts.push('a2')
 s.notes.push('n2')
 s.gear.push('badge')
 room.update(.2)
 room.refresh()
 await count(a,9)
 await settle(a)
 const after=await a.evaluate(()=>{
  const {row,button,panel}=window.zRead
  return {top:row.getBoundingClientRect().top,focus:document.activeElement===button,same:panel.isConnected&&row.isConnected}
 })
 assert.ok(after.same&&after.focus&&Math.abs(after.top-before)<1.1,JSON.stringify({before,after}))
 assert.equal(await field(a,'total'),'9')
 assert.equal(await field(a,'notes'),'2')
 assert.equal(await field(a,'arts'),'2')
 assert.equal(await field(a,'gear'),'Chiave di ottone · Scala pieghevole · Badge equipaggio')
 assert.equal(await a.locator('.zPaper li b').first().textContent(),'Miky')
 assert.equal(await field(a,'last'),'Miky')
 assert.equal(s.foundBy.p3,'miky')
 await a.locator('#snack').filter({hasText:/Miky.*9\/15/}).waitFor()
 assert.ok(await a.evaluate(()=>{
  const rect=sel=>document.querySelector(sel).getBoundingClientRect()
  return rect('#snack').top>=rect('.zPaper').bottom&&rect('#snack').right<rect('.zHint button').left
 }),'La notifica copre il diario o il pulsante Chiama')
 await shot(a,'in-lettura-dopo')
 assert.equal(await a.evaluate(()=>{
  const observer=new MutationObserver(()=>{})
  observer.observe(window.zRead.panel,{subtree:true,attributes:true,childList:true})
  qa.open('inventory')
  const n=observer.takeRecords().length
  observer.disconnect()
  return n
 }),0,'Aggiornamento inutile a dati invariati')
 await a.locator('.zPaper').evaluate(el=>el.scrollTop=0)
 await resize(a,844,390)
 await shot(a,'in-rete')
 await openBag(b)
 assert.deepEqual(await b.locator('.zPaper li').allTextContents(),await a.locator('.zPaper li').allTextContents())
 // Lo sbarco chiude gli strumenti di bordo. In piazza una vendita sul
 // secondo telefono aggiorna il primo, senza cambiare il titolare del pezzo.
 await tap(b,'phone')
 await tap(b,'depart')
 await tap(b,'sail:lampedusa')
 await tap(a,'voteYes')
 await visible(a,'#film')
 room.update(6.1)
 await Promise.all([a,b].map(p=>visible(p,'#hud')))
 const buyer=g.clients[0]
 Object.assign(helper,{level:3,x:buyer.x,z:buyer.z})
 room.refresh(true)
 await b.waitForFunction(id=>qa.g.near()?.id===id,buyer.id)
 await openBag(a)
 await a.locator('.zPaper').evaluate(el=>{el.focus();el.scrollTop=el.scrollHeight})
 await tap(b,'interact')
 await visible(b,'#price')
 await tap(b,'trade')
 await a.waitForFunction(()=>document.querySelector('[data-z=sold]')?.textContent==='1')
 assert.equal(await field(a,'stock'),'8 pezzi')
 assert.equal(await field(a,'cash'),String(s.cash))
 assert.equal(await field(a,'total'),'9')
 assert.match(await a.locator('.zPaper li').last().textContent(),/BarbaraSalottinoPonte cabineVenduto/)
 assert.equal(await a.evaluate(()=>document.activeElement===document.querySelector('.zPaper')),true)
 await shot(a,'vendita-in-rete')
 console.log('Edge • ricerca di Miky, 4 quadri, indizi, 3 vendite in singolo, scalo senza nomi, ricerca e vendita su 2 telefoni • riga stabile',before,after)
})
