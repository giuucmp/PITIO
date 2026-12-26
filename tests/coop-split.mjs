// Quattro telefoni, tre ponti, quattro sigilli in contemporanea. Il test
// locale prepara solo i punti di partenza e sostituisce i trasferimenti
// tra le due prove. Le azioni e gli importi sono quelli effettivi della UI.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {objects,names} from '../src/world.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'
import {solveSeal} from './collect.mjs'

const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const out='output/playwright/quattro'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const clients=[],errors=[]
let room,game
const each=f=>Promise.all(clients.map(f))
const tap=(p,t)=>p.locator('[data-do="'+t+'"]:visible').first().tap()
const visible=(p,q,match=/.*/)=>p.locator(q+':visible').filter({hasText:match}).first().waitFor()
const allSee=(q,re)=>each(p=>visible(p,q,re))
const shot=async label=>{
 await clients[0].waitForTimeout(300)
 await each((p,i)=>p.screenshot({path:out+'/'+label+'-'+room.members[i].hero+'.png'}))
}
after(async()=>{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
 assert.deepEqual(errors,[])
})
async function enter(i,code){
 const size=process.env.MIXED&&i%2?[390,844]:[844,390]
 const p=await browser.newPage({viewport:{width:size[0],height:size[1]},hasTouch:true,isMobile:true,deviceScaleFactor:1})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 p.setDefaultTimeout(9500)
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto(host+(code?'/?stanza='+code:''))
 await p.locator('#start:enabled').waitFor({timeout:25000})
 if(!code){await tap(p,'online');await tap(p,'host')}
 else{await p.tap('#joinForm button')}
 await visible(p,'.seat.me')
 clients.push(p)
 return p.locator('.ticketCode b').innerText()
}
function standBy(targets){
 for(const [i,target] of targets.entries()){
  const {x,z,level}=objects[target]
  const p=game.focus(room.members[i].hero)
  Object.assign(p,{x,z,level})
  // L'isolamento copre la preparazione e risolve i tre giochi senza
  // arresti mentre gli altri dispositivi scaricano la loro scenografia.
  game.s.grace=45
 }
 game.stash()
 room.refresh(true)
}
async function yesFromOthers(){
 await Promise.all(clients.slice(1).map(p=>tap(p,'voteYes')))
}
test('Quattro sigilli privati portano il contatore comune da quattro a otto. Sbarco e quattro vendite touch',async()=>{
 const code=await enter(0)
 for(let i=1;i<4;i++)assert.equal(await enter(i,code),code)
 room=server.hub.rooms.get(code)
 game=room.game
 const a=clients[0]
 await tap(a,'departGroup')
 await allSee('#film')
 room.update(60)
 await allSee('#hud')
 const targets=['p5','p4','p9','p8']
 const initial=['p1','p2','p3','p10']
 for(const [i,mark] of initial.entries()){
  game.collectPiece(objects[mark],game.focus(room.members[i].hero))
 }
 room.flush()
 await allSee('#who',/4\/15/)
 standBy(targets)
 await each((p,i)=>visible(p,'#who',new RegExp(names[room.members[i].hero],'i')))
 await each(p=>tap(p,'power'))
 await allSee('.powerOn')
 await shot('ponti')
 const personal=[/Termica attiva/i,/caffè/i,/blockchain/i,/arancine/i]
 await each(async(p,i)=>assert.match(await p.locator('#snack').innerText(),personal[i]))

 await each(p=>tap(p,'interact'))
 await allSee('.pzl-shell')
 assert.equal(game.locks.size,4)
 assert.deepEqual(new Set(game.locks.keys()),new Set(targets))
 await each(async(p,i)=>assert.match(await p.locator('.pzl-tag').innerText(),new RegExp(objects[targets[i]].label,'i')))
 await shot('sigilli')
 const solved=await each(p=>solveSeal(p))
 await allSee('#who',/8\/15/)
 assert.equal(game.locks.size,0)
 assert.equal(new Set(game.s.pieces).size,8)
 for(const m of room.members)assert.equal(game.contribution(m.hero),2)
 await shot('otto')
 await tap(a,'phone')
 await tap(a,'depart');await tap(a,'sail:lampedusa')
 await Promise.all(clients.slice(1).map(p=>visible(p,'#teamVote')))
 await shot('proposta')
 await yesFromOthers()
 await allSee('#film')
 await shot('sbarco')
 await allSee('#hud')
 const totals=await each(p=>p.evaluate(stops=>stops.map(t=>JSON.parse(localStorage.getItem('pitio.cooperativa.'+t)).total),[LINOSA,LAMPEDUSA]))
 assert.deepEqual(totals,Array.from({length:4},()=>[8,8]))
 const buyers=['b0','b3','b1','b2']
 standBy(buyers)
 await each((p,i)=>visible(p,'#prompt',new RegExp(objects[buyers[i]].label,'i')))
 await each(p=>tap(p,'interact'))
 await allSee('#price')
 const prices=await each(async p=>Number(await p.locator('#price').inputValue()))
 await shot('quattro-offerte')
 const bonus=game.contract.bonus
 await each(p=>tap(p,'trade'))
 await allSee('#hud')
 const cash=prices.reduce((a,b)=>a+b,bonus)
 await allSee('#who',new RegExp(cash+' G','i'))
 assert.equal(game.s.cash,cash)
 assert.equal(game.stock,4)
 assert.equal(new Set(game.s.deals.map(d=>d.piece)).size,4)
 await each(async(p,i)=>{
  const text=await p.locator('#snack').innerText()
  assert.ok(text.includes('+'+prices[i]+' G')&&text.includes(objects[buyers[i]].label),text)
 })
 await shot('incasso')
 await tap(a,'phone');await tap(a,'market');await tap(a,'confirmFinish');await tap(a,'finish')
 await yesFromOthers()
 await allSee('.results')
 const scores=await each(p=>p.locator('.total').innerText())
 assert.equal(new Set(scores).size,1)
 await shot('risultati')
 await each(p=>p.tap('.fumMedals summary'))
 await each(async p=>{
  const table=p.locator('.fumReceipts')
  await table.scrollIntoViewIfNeeded()
  assert.equal(await table.locator('tbody tr').count(),4)
  assert.equal(await table.locator('h3 span').innerText(),cash+' G')
  assert.equal(await table.evaluate(el=>el.scrollWidth>el.clientWidth+1),false)
  for(const [i,m] of room.members.entries()){
   const seller=table.locator('li').filter({hasText:names[m.hero]})
   const n=prices[i]+(buyers[i]==='b1'?bonus:0)
   assert.equal(await seller.locator('b').textContent(),n+' G')
  }
 })
 await shot('registro')
 console.log({solved,prices,bonus,cash,score:scores[0],checkpoints:totals})
})
