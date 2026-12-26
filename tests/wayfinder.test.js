import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {wayfinder,threatDirection} from '../src/wayfinder.js'

test('La traccia per la staffetta si attiva a richiesta e termina al cambio di turno',()=>{
 const g=new Game(levels),view={yaw:0}
 assert.equal(wayfinder(g,view).priority,undefined)
 assert.equal(wayfinder(g,view).pinned,undefined)
 g.trackedTurn=g.s.turn
 const h=wayfinder(g,view)
 assert.ok(h.pinned)
 assert.match(h.title,/Giuseppe/)
 assert.ok(h.direction<0)
 g.s.time=250
 g.changeShift()
 assert.equal(wayfinder(g,view).pinned,undefined)
})
test('Il soccorso e la minaccia prevalgono sulla traccia, che distingue tra ponti',()=>{
 const g=new Game(levels)
 g.s.time=LINOSA;g.arrive()
 g.trackedTurn=g.s.turn
 const view={yaw:0}
 const to=wayfinder(g,view)
 assert.match(to.detail,/ponte sole/i)
 g.s.heat=74
 assert.equal(wayfinder(g,view).priority,true)
 g.s.heat=0
 g.s.heroes[2].held=31
 assert.match(wayfinder(g,view).title,/Miky/)
})
test('Un segnale recente serve solo il destinatario, le allerte indicano la direzione rispetto alla camera',()=>{
 const g=new Game(levels)
 g.ping={hero:'barbara',x:3,z:0,level:0,expires:25,kind:'here',label:'Raduno'}
 assert.equal(wayfinder(g,{yaw:Math.PI/2}).direction,0)
 g.s.time=25
 assert.doesNotMatch(wayfinder(g,{yaw:0}).title,/Raduno/)
 const a=g.s.enemies[0],b=g.s.enemies[1]
 Object.assign(a,{x:2,z:0,pursuit:'giuseppe',alert:12})
 Object.assign(b,{x:-3,z:0,pursuit:'kate',alert:70})
 g.s.heat=12
 assert.equal(threatDirection(g,{yaw:0}),Math.PI/2)
 g.s.hidden=true
 assert.equal(threatDirection(g,{yaw:0}),null)
})

test('Il passaggio di testimone nomina la tappa successiva senza mostrarle il numero della precedente',()=>{
 const g=new Game(levels)
 g.trackedTurn=g.s.turn
 Object.assign(g.player,{x:objects.n2.x,z:objects.n2.z})
 g.s.radar=true;g.checkJob(g.player,g.nav[0],false)
 const notice=g.events.at(-1).text
 assert.equal(notice,'Prossima tappa · Giuseppe → '+objects.p1.label)
 assert.match(wayfinder(g,{yaw:0}).title,/2\/2/)
})

test('Il primo biglietto resta leggibile durante la staffetta e poi torna la tappa',()=>{
 const g=new Game(levels)
 g.interact()
 g.trackedTurn=g.s.turn
 const view={yaw:Math.PI}
 Object.assign(g.player,{x:objects.n1.x,z:objects.n1.z})
 assert.match(wayfinder(g,view).title,/Biglietto di Kate/)
 g.interact()
 assert.equal(wayfinder(g,view).pinned,true)
})
