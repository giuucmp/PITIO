import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'

const pieces=Object.values(objects).filter(i=>i.type==='piece')
const allowed=pieces.filter(i=>!i.after)
const later=pieces.filter(i=>i.after)
function place(item,after=false){
 const game=new Game(levels)
 if(item.hero)game.call(item.hero)
 game.regroup(item.level,item.x,item.z)
 if(after){game.s.time=LINOSA;game.arrive()}
 return game
}
function prepare(game,item){
 if(item.need)game.s.gear=item.need==='badge'?['chiave','badge']:[item.need]
 if(item.hero)game.power()
 if(item.dark)game.toggleLight()
}

test('I 15 pezzi sono raggiungibili sul proprio ponte e si raccolgono una volta sola',()=>{
 assert.equal(allowed.length,10)
 assert.equal(later.length,5)
 assert.equal(new Set(pieces.map(i=>i.id)).size,15)
 for(const item of pieces){
  const game=place(item,item.after)
  const {level,id}=item
  const stairs=level===0?{x:0,z:0}:levels[0].items.find(i=>i.to===level)
  const start=level===0?stairs:{x:stairs.tx,z:stairs.tz}
  assert(game.nav[level].path(start,item).length,'Percorso mancante per '+id)
  prepare(game,item)
  assert.equal(game.near()?.id,id)
  game.interact()
  assert.deepEqual(game.s.pieces,[id])
  game.interact()
  assert.deepEqual(game.s.pieces,[id])
  assert.equal(game.contribution(game.player.id),1,id)
  assert.equal(game.s.heroes.reduce((sum,h)=>sum+game.contribution(h.id),0),1,id)
 }
})

test('Prima di Linosa neanche con chiave, badge, scala, potere e torcia si anticipano i cinque pezzi finali',()=>{
 for(const item of later){
  const game=place(item)
  prepare(game,item)
  game.interact()
  assert.deepEqual(game.s.pieces,[],item.id)
 }
})

test('Un attrezzo mancante o il buio non consumano il pacco',()=>{
 for(const item of pieces.filter(i=>i.need||i.dark)){
  const g=place(item,item.after)
  prepare(g,item)
  if(item.need){
   g.s.gear=g.s.gear.filter(id=>id!==item.need)
   g.interact()
   assert.deepEqual(g.s.pieces,[],item.id+' senza '+item.need)
   g.s.gear.push(item.need)
  }
  if(item.dark){
   g.toggleLight()
   g.interact()
   assert.deepEqual(g.s.pieces,[],item.id+' al buio')
   g.toggleLight()
  }
  g.interact()
  assert.deepEqual(g.s.pieces,[item.id])
 }
})

test('Un potere in ricarica non fa perdere il pacco e la raccolta riesce al ritorno del potere',()=>{
 for(const item of pieces.filter(i=>i.hero)){
  const g=place(item,item.after)
  prepare(g,item)
  g.cooldowns(g.player.fx)
  assert(g.player.cd>0)
  g.power()
  g.interact()
  assert.deepEqual(g.s.pieces,[],item.id)
  g.cooldowns(g.player.cd)
  g.power()
  g.interact()
  assert.deepEqual(g.s.pieces,[item.id])
 }
})

for(const id of ['p4','p8','p15']){
 test('La chiamata manuale accanto a '+id+' conserva il contatto col pezzo',()=>{
  const item=objects[id],g=new Game(levels)
  g.regroup(item.level,item.x,item.z)
  if(item.need)g.s.gear=['chiave',item.need]
  g.s.time=LINOSA;g.arrive()
  // I compagni fanno in tempo ad allargarsi prima della chiamata.
  g.tick(2.4)
  assert.equal(g.near()?.id,id)
  g.call(item.hero)
  assert.equal(g.player.id,item.hero)
  g.tick(.1)
  g.power()
  assert.equal(g.near()?.id,id)
  g.interact()
  assert.deepEqual(g.s.pieces,[id])
  assert.equal(g.contribution(item.hero),1)
  assert.equal(g.contribution('giuseppe'),0)
 })
}

test('Cabina 12, il manifesto letto non copre il pezzo illuminato e resta consultabile dopo la raccolta',()=>{
 const g=new Game(levels)
 g.regroup(0,-36.5,5.8)
 g.toggleLight()
 g.s.notes.push('n4')
 assert.equal(g.near()?.id,'p2')
 g.interact()
 assert.deepEqual(g.s.pieces,['p2'])
 assert.equal(g.near()?.id,'n4')
})
