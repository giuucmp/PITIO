// Verifica il riavvio del proprio server con due nuove finestre touch.
// Richiede gli scali generati da tests/team-journey.mjs su questo servizio.
// URL e PITIO_TEST_RECEIPTS devono essere indicati esplicitamente.
import {chromium} from 'playwright-core'
import {readFile,mkdir} from 'node:fs/promises'
import {LINOSA,LAMPEDUSA} from '../src/game.js'
import {CODE_PATTERN} from '../src/packets.js'
import assert from 'node:assert/strict'
import {test,after} from 'node:test'
const host=new URL(process.env.URL).origin
const records=JSON.parse(await readFile(process.env.PITIO_TEST_RECEIPTS,'utf8'))
const out='output/playwright/cambio-versione'
await mkdir(out,{recursive:true})
const edge=await chromium.launch({channel:'msedge',headless:true})
const issues=[]
after(async()=>{
 await edge.close()
 assert.deepEqual(issues,[])
})
const tap=(p,t)=>p.locator('[data-do="'+t+'"]:visible').first().tap()
const seen=(p,q,match=/.*/)=>p.locator(q+':visible').filter({hasText:match}).first().waitFor({timeout:20000})
async function phone(code=''){
 const viewport=code?{width:390,height:844}:{width:844,height:390}
 const p=await edge.newPage({viewport,isMobile:true,hasTouch:true})
 p.setDefaultTimeout(12000)
 p.on('pageerror',e=>issues.push(e.message))
 await p.addInitScript(stops=>{
  localStorage.setItem('pitio.mute','true')
  for(const cp of stops)localStorage.setItem('pitio.cooperativa.'+cp.at,JSON.stringify(cp))
 },code?[]:Object.values(records))
 await p.goto(host+(code?'/?stanza='+code:''))
 await p.waitForSelector('#start:enabled',{timeout:45000})
 return p
}
for(const [stop,port] of [[LINOSA,'Linosa'],[LAMPEDUSA,'Lampedusa']]){
 test('Due telefoni riprendono da '+port+' dopo un rilascio',async t=>{
  const cp=records[stop]
  assert.equal(cp.at,stop)
  assert.ok(cp.total>=8&&cp.total<=15)
  const a=await phone()
  t.after(()=>a.close())
  await tap(a,'online')
  await tap(a,'restore:'+stop)
  await seen(a,'.seat.me')
  const code=await a.locator('.ticketCode b').innerText()
  assert.ok(CODE_PATTERN.test(code))
  // L'host cambia ruolo prima dell'arrivo del secondo telefono.
  await tap(a,'choose:barbara')
  await seen(a,'.seat.me b',/Barbara/i)
  const b=await phone(code)
  t.after(()=>b.close())
  await b.tap('#joinForm button')
  await seen(b,'.seat.me b',/Giuseppe/i)
  await seen(a,'[data-do=departGroup]',new RegExp(port,'i'))
  await tap(a,'departGroup')
  await Promise.all([a,b].map(p=>seen(p,'#film',new RegExp(port,'i'))))
  await Promise.all([a,b].map(p=>seen(p,'#who',new RegExp(cp.total+'/15'))))
  for(const [p,role] of [[a,'barbara'],[b,'giuseppe']]){
   const total=await p.evaluate(at=>JSON.parse(localStorage.getItem('pitio.cooperativa.'+at)).total,stop)
   assert.equal(total,cp.total)
   assert.match(await p.locator('#who').innerText(),new RegExp(role,'i'))
   await p.screenshot({path:out+'/'+port+'-'+role+'.png'})
  }
  for(const p of [b,a]){
   await tap(p,'pause');await tap(p,'confirmHome');await tap(p,'home')
   await seen(p,'#menu')
  }
  t.diagnostic(port+' · '+cp.total+'/15 · ripresa e ingresso con cambio ruolo')
 })
}
