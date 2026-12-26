import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {soloSaves} from '../src/saves.js'

function storage(){
 const data={}
 return {read:k=>structuredClone(data[k]),set(k,v){data[k]=structuredClone(v);return true}}
}
function before(){
 const g=new Game(levels)
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 g.sail(LINOSA)
 return g
}
function staffetta(g){
 g.call('kate');g.regroup(2,objects.n8.x,objects.n8.z)
 g.tick(.1,{sneak:true})
 assert.equal(g.save.jobStep,1)
}
test('Riprendere Linosa mantiene il vecchio mercato fino a un nuovo sbarco',()=>{
 const browser=storage()
 const s=soloSaves(browser,levels)
 const first=before()
 first.s.pieces.push('p12')
 first.sail()
 s.write(first)
 const earlier=s.start('linosa')
 assert.equal(earlier.stock,8)
 staffetta(earlier)
 s.write(earlier)
 assert.equal(browser.read('checkpoint').time,LAMPEDUSA)
 assert.equal(browser.read('linosa').jobStep,1)
 assert.equal(s.start().stock,9)
 const second=soloSaves(browser,levels).start('linosa')
 assert.equal(second.s.jobStep,1)
 second.sail()
 assert.equal(second.linosa.jobStep,1)
 s.write(second)
 assert.equal(s.start().stock,8)
 assert.equal(s.start('linosa').save.jobStep,1)
 s.reset()
 assert.equal(s.start().save,null)
 assert.equal(s.start('linosa').save,null)
})
test('Il salvataggio prima di Lampedusa usa sempre la staffetta corrente anche dopo una ricarica',()=>{
 const browser=storage(),s=soloSaves(browser,levels)
 const g=before()
 s.write(g)
 const replay=s.start()
 staffetta(replay);s.write(replay)
 assert.equal(browser.read('checkpoint').time,LINOSA)
 assert.equal(browser.read('checkpoint').jobStep,1)
 replay.sail()
 assert.equal(replay.linosa.jobStep,1)
})
test('Il salvataggio singolo precedente resta valido e un errore dello storage rimane gestibile',()=>{
 const g=before()
 const s=soloSaves({read:k=>k==='checkpoint'?g.save:null,set:()=>false},levels)
 assert.equal(s.start().stock,8)
 g.sail()
 assert.equal(s.write(g),false)
 assert.equal(s.start().save.time,LAMPEDUSA)
 assert.equal(s.start('linosa').save.time,LINOSA)
})

test('Spazio esaurito, il nuovo checkpoint di squadra resta disponibile solo nella scheda corrente',async()=>{
 const {teamSaves}=await import('../src/saves.js')
 const old={record:'vecchio',at:LINOSA,total:4}
 let quota=false
 const db=new Map([['cooperativa.'+LINOSA,old]])
 const store=teamSaves({read:k=>db.get(k),set:(k,v)=>{if(!quota)return false;db.set(k,v);return true}})
 for(const at of [LINOSA,LAMPEDUSA]){
  const receipt={record:'corrente',at,total:8}
  assert.equal(store.write(receipt),false)
  assert.equal(store.temporary(at),true)
  assert.deepEqual(store.read(at),receipt)
 }
 quota=true
 assert.equal(store.write({record:'persistente',at:LINOSA,total:9}),true)
 assert.equal(store.temporary(LINOSA),false)
 assert.equal(store.temporary(LAMPEDUSA),true)
 assert.equal(store.read(LINOSA).record,'persistente')
})
