import {test} from 'node:test'
import assert from 'node:assert/strict'
import {levels} from '../src/world.js'
import {Game,LAMPEDUSA} from '../src/game.js'
import {clientLine} from '../src/market-characters.js'
const customers=[
 ['Salvo Loco','Spavaldo','bilancino'],
 ['Sergio','Distratto','Eh'],
 ['La chiwawa','Affettuosa','Tesoro'],
 ['Pepè','Nervoso','Diavolina'],
 ['Il Nano','Scontroso','meno'],
 ['Il custanchiolo','Burlone','resto']
]
test('Il vecchio ordine dei contratti conserva sei volti e battute distinti anche alla ripresa',()=>{
 const g=new Game(levels)
 g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1));g.s.time=LAMPEDUSA;g.arrive()
 for(const retry of [false,true]){
  if(retry)g.resume()
  for(const [i,[name,profile,cue]] of customers.entries()){
   const id='b'+i,o=g.offer(id)
   assert.equal(g.clients[i].id,id)
   assert.equal(g.clients[i].label,name)
   assert.equal(o.profile,profile)
   assert.ok(clientLine(id,0).includes(cue))
   assert.notEqual(clientLine(id,0,true),clientLine(id,0))
   assert.notEqual(clientLine(id,'sold'),clientLine(id,'rejected'))
   for(let round=0;round<=o.rounds;round++)assert.ok(clientLine(id,round)&&clientLine(id,round).length<=36)
  }
 }
})

test('Le 37 battute dei clienti hanno chiavi, file e testi coerenti, anche nelle rivincite',async()=>{
 const {marketLines,clientKey}=await import('../src/market-characters.js')
 const {script}=await import('../src/dialogue.js')
 const {readFile}=await import('node:fs/promises')
 assert.equal(Object.keys(marketLines).length,37)
 for(const [key,line] of Object.entries(marketLines)){
  const [,n,part]=key.match(/^cliente(\d)-(.*)$/)
  const state=/\d$/.test(part)?Number(part.at(-1)):part
  const alternate=part.startsWith('again')
  assert.equal(clientLine('b'+n,state,alternate),line)
  assert.equal(clientKey('b'+n,state,alternate),key)
  assert.equal(script[key],line)
  assert.ok((await readFile(new URL('../public/voices/'+key+'.mp3',import.meta.url))).length>1800)
 }
 assert.equal(clientKey('b5',1,true),'cliente5-1')
 assert.equal(clientKey('b6',1),null)
})
test('Si sente la risposta del cliente solo sul telefono che ha trattato, insieme alla conferma di squadra',async()=>{
 for(const [n] of customers.entries())for(const outcome of ['sold','rejected']){
  const g=new Game(levels)
  g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1));g.s.time=LAMPEDUSA;g.arrive()
  const b=g.clients[n]
  Object.assign(g.player,{x:b.x,z:b.z})
  const o=g.offer(b.id)
  assert.equal(g.trade(outcome==='sold'?o.floor:90,o.quote).kind,outcome)
  const e=g.events.at(-1)
  assert.equal(e.clientReply,'cliente'+n+'-'+outcome)
  assert.equal(e.only,g.player.id)
  assert.equal(e.voice,g.player.id+(outcome==='sold'?'-deal':'-reject'))
 }
})
