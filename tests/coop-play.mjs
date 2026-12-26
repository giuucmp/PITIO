// Due pagine del bundle di produzione. La preparazione è solo in memoria nel
// processo del test, nessun endpoint per alterare la sessione pubblica.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {objects} from '../src/world.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'
import {solveSeal} from './collect.mjs'

const browser=await chromium.launch({channel:'msedge',headless:true})
const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const out='output/playwright'
await mkdir(out,{recursive:true})
const err=[]
const players=[]
async function device(width,height){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 page.on('pageerror',e=>{err.push(e.message);console.log('Errore UI',e.message)})
 await page.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await page.goto(host)
 page.setDefaultTimeout(7500)
 await page.locator('#start:enabled').waitFor({timeout:30000})
 players.push(page)
 return page
}
const shot=(p,name)=>p.screenshot({path:out+'/coop-'+name+'.png'})
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const wait=(p,selector)=>p.locator(selector+':visible').first().waitFor()
const text=(p,selector,re)=>p.locator(selector+':visible').filter({hasText:re}).first().waitFor()
const settle=p=>p.waitForTimeout(380)
const enter=async(p,id='host')=>{
 await tap(p,'online');await tap(p,id)
 await wait(p,'.seat.me')
 return p.locator('.ticketCode b').innerText()
}
async function join(p,code){
 await tap(p,'online')
 await p.locator('#invite').fill(code)
 await p.tap('#joinForm button')
 await wait(p,'.seat.me')
}
try{
 const a=await device(844,390),b=await device(390,844)
 const code=await enter(a)
 const room=server.hub.rooms.get(code)
 await join(b,code)
 await tap(a,'departGroup')
 await wait(b,'#film')
 room.update(60)
 await Promise.all(players.map(p=>wait(p,'#hud')))
 const g=room.game
 const put=(hero,id)=>{
  const p=g.focus(hero)
  const {x,z,level}=objects[id]
  Object.assign(p,{x,z,level})
  g.s.grace=20
  room.refresh(true)
 }
 put('giuseppe','down');await text(a,'#prompt',/garage/i)
 await tap(a,'interact')
 await text(a,'#deck',/garage/i)
 await text(b,'#deck',/cabine/i)
 await shot(a,'split')
 put('barbara','p4')
 await text(b,'#prompt',/seduzione/i)
 await tap(b,'interact')
 await text(b,'#prompt',/piano bar/i)
 await tap(b,'interact')
 await wait(b,'.pzl-shell')
 await shot(b,'seal')
 assert.equal(g.locks.size,1)
 await solveSeal(b)
 await Promise.all(players.map(p=>text(p,'#who',/1\/15/)))
 assert.deepEqual(g.s.pieces,['p4'])
 assert.equal(g.contribution('barbara'),1)
 await settle(a)
 await shot(a,'remote-piece')
 put('giuseppe','p1')
 put('barbara','p1')
 await Promise.all(players.map(p=>text(p,'#prompt',/Salottino/i)))
 await Promise.all(players.map(p=>tap(p,'interact')))
 await Promise.all(players.map(p=>text(p,'#who',/2\/15/)))
 assert.equal(g.s.pieces.length,2)
 // Verifica il segnale di fermo e il rilascio, senza attendere la CG di cattura.
 Object.assign(g.focus('barbara'),{held:30})
 room.refresh(true)
 await text(a,'#prompt',/libera barbara/i)
 await text(b,'#prompt',/chiedi soccorso/i)
 await shot(a,'rescue')
 await tap(a,'interact')
 await b.locator('#hud.detained').waitFor({state:'detached'})
 assert.equal(g.focus('barbara').held,0)
 console.log('Movimento indipendente, sigillo, contributi, contesa e soccorso OK')
 // Stato prima della votazione: otto pezzi, due telefoni.
 g.s.pieces=['p1','p2','p3','p4','p5','p6']
 put('giuseppe','hub');put('barbara','p7')
 await text(a,'#who',/6\/15/)
 await tap(a,'crew')
 await text(a,'.panel .tag',/6.*15/)
 await tap(b,'interact')
 await tap(b,'interact')
 await wait(b,'.pzl-shell')
 await solveSeal(b)
 await text(a,'.panel .tag',/7.*15/)
 await tap(a,'phone')
 assert.equal(await a.locator('[data-do=depart]:visible').count(),0)
 g.collectPiece(objects.p8,g.focus('barbara'))
 put('barbara','hub')
 room.flush()
 await wait(a,'[data-do=depart]')
 await tap(a,'close')
 console.log('La rubrica e il comando di sbarco cambiano durante le raccolte dell’altro giocatore')
 await text(a,'#who',/8\/15/)
 await tap(a,'phone')
 await shot(a,'sail')
 await tap(a,'depart');await tap(a,'sail:lampedusa')
 await wait(b,'#teamVote')
 await shot(b,'vote')
 await tap(b,'voteYes')
 await Promise.all(players.map(p=>wait(p,'#film')))
 await Promise.all(players.map(p=>p.locator('#hud:visible').waitFor({timeout:13000})))
 assert.equal(g.s.time>=LAMPEDUSA,true)
 for(const p of players){
  const summary=await p.evaluate(([l,e])=>[l,e].map(t=>JSON.parse(localStorage.getItem('pitio.cooperativa.'+t))?.total),[LINOSA,LAMPEDUSA])
  assert.deepEqual(summary,[8,8])
 }
 put('giuseppe','b1');put('barbara','b1')
 await Promise.all(players.map(p=>text(p,'#prompt',/Sergio/i)))
 await Promise.all(players.map(p=>tap(p,'interact')))
 await Promise.all(players.map(p=>wait(p,'#price')))
 await tap(a,'trade')
 await text(b,'#overlay',/Cliente occupato/i)
 assert.ok(await b.locator('[data-refresh]').isDisabled())
 assert.equal(g.s.sold,1)
 await shot(b,'trade-sync')
 await tap(b,'close')
 assert.equal(g.stock,7)
 console.log('Sbarco, salvataggi su entrambi i telefoni e aggiornamento della trattativa OK')
 for(const p of players){await tap(p,'pause');await tap(p,'confirmHome');await tap(p,'home');await wait(p,'#menu')}
 await settle(a)
 const next=await enter(a,'restore:'+LINOSA)
 assert.notEqual(next,code)
 await join(b,next)
 await text(a,'[data-do=departGroup]',/Linosa/i)
 await shot(a,'resume-group')
 await tap(a,'departGroup')
 await wait(a,'#film')
 const r=server.hub.rooms.get(next)
 assert.equal(r.game.stock,8)
 assert.equal(r.game.s.phase,'ship')
 assert.equal(r.game.s.time,LINOSA)
 r.update(6)
 await Promise.all(players.map(p=>wait(p,'#hud')))
 await text(b,'#who',/8\/15/)
 await tap(a,'crew')
 await tap(a,'swap:barbara')
 await wait(b,'[data-do=swapYes]')
 await tap(b,'swapYes')
 await text(a,'#who',/barbara/i)
 await text(b,'#who',/giuseppe/i)
 console.log('Consenso allo scambio di ruolo e cambio di controllo OK')
 assert.deepEqual(err,[])
 console.log('Squadra ricreata dal salvataggio a Linosa OK')
}catch(e){
 for(const [i,p] of players.entries()){
  await shot(p,'errore'+i).catch(()=>{})
  console.log((await p.locator('body').innerText()).slice(-475))
 }
 throw e
}finally{
 await browser.close();server.hub.stop();server.close()
}
