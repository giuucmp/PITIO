import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {inventory,applyInventory} from '../src/packets.js'

test('Due personaggi diversi in due minuti ricaricano le abilità senza accorciare l’effetto attivo',()=>{
 const g=new Game(levels)
 g.collectPiece(objects.p1)
 g.power()
 const cd=g.player.cd,fx=g.player.fx
 assert.equal(g.s.links,0)
 g.collectPiece(objects.p2,g.s.heroes[1],true)
 assert.equal(g.s.links,1)
 assert.equal(g.player.cd,cd-8)
 assert.equal(g.player.fx,fx)
 assert.equal(g.score,40+2*30+10)
 assert.equal(g.collectPiece(objects.p2),false)
 assert.equal(g.s.links,1)
 g.collectPiece(objects.p3)
 assert.equal(g.player.cd,g.player.fx)
 assert.equal(g.s.links,2)
 const next=new Game(levels)
 applyInventory(next,inventory(g))
 assert.equal(next.s.links,2)
 assert.equal(next.score,g.score)
})
test('Il medesimo eroe, un recupero tardivo e la ripresa al porto non attivano una catena',()=>{
 const g=new Game(levels)
 g.collectPiece(objects.p1);g.collectPiece(objects.p2)
 assert.equal(g.s.links,0)
 g.s.time=121;g.collectPiece(objects.p3,g.s.heroes[1])
 assert.equal(g.s.links,0)
 g.s.time=LINOSA;g.arrive();g.resume()
 g.collectPiece(objects.p11)
 assert.equal(g.s.links,0)
})
test('Un solo recupero conserva l’attribuzione e non prolunga il bonus dopo un salvataggio',()=>{
 const g=new Game(levels)
 g.s.time=LINOSA-50
 g.collectPiece(objects.p1)
 g.s.time=LINOSA;g.arrive()
 g.s.time+=71
 g.collectPiece(objects.p2,g.s.heroes[1])
 assert.equal(g.s.links,0)
 const replay=new Game(levels,g.save)
 replay.collectPiece(objects.p2,replay.s.heroes[1])
 assert.equal(replay.s.links,1)
})
