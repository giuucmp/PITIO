import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
const at=(id,t=0)=>{
 const game=new Game(levels),item=objects[id]
 game.s.time=t
 game.regroup(item.level,item.x,item.z)
 return game
}
test('Un pacco segnala prima l’accesso, poi attrezzo, personaggio, potere e azione',()=>{
 const g=at('p11')
 assert.equal(g.interaction().kind,'later')
 g.s.time=LINOSA
 assert.equal(g.interaction().kind,'gear')
 g.s.gear.push('badge')
 assert.equal(g.interaction().kind,'power')
 g.power()
 assert.equal(g.interaction().kind,'seal')
 g.interact()
 assert.equal(g.s.foundBy.p11,'giuseppe')
 assert.equal(g.stock,1)
})
test('Il gioco distingue i 15 pezzi di squadra da venduto e contributo personale',()=>{
 const g=at('p1')
 g.interact()
 g.interact()
 assert.equal(g.s.pieces.length,1)
 assert.equal(g.contribution('giuseppe'),1)
 assert.equal(g.contribution('miky'),0)
 g.s.sold=1
 assert.equal(g.stock,0)
 assert.equal(g.contribution('giuseppe'),1)
 assert.equal(g.s.pieces.length,1)
})
test('Il cambio per il pacco non richiede un altro avvicinamento e non aggira il potere',()=>{
 const g=at('p8')
 g.tick(2.4)
 assert.equal(g.interaction().kind,'call')
 const start={x:g.player.x,z:g.player.z}
 g.call('kate')
 assert.equal(g.near().id,'p8')
 assert.equal(g.player.x,start.x);assert.equal(g.player.z,start.z)
 assert.equal(g.interaction().kind,'power')
 g.interact();assert.equal(g.stock,0)
 g.power();assert.equal(g.interaction().kind,'seal')
 g.tick(23);assert.equal(g.interaction().kind,'cooldown')
})
test('Scelta in cabina 12 quando coesistono due bersagli',()=>{
 const g=at('p2')
 Object.assign(g.player,{x:-36.5,z:5.8})
 assert.equal(g.near().id,'n4')
 g.interact()
 assert.equal(g.near().id,'p2')
 assert.equal(g.interaction().kind,'light')
 g.toggleLight()
 assert.equal(g.interaction().kind,'take')
 g.interact();assert.equal(g.stock,1)
 assert.equal(g.near().id,'n4')
})
test('I pezzi prima di Linosa non attirano interazioni fantasma',()=>{
 const g=at('p11')
 assert.equal(g.interaction().kind,'later')
 assert.match(g.interaction().label,/Linosa/)
 g.interact()
 assert.equal(g.stock,0)
})
test('Il salvataggio preesistente non inventa il contributo di un compagno',()=>{
 const g=at('p1')
 g.interact()
 g.s.time=LINOSA;g.arrive()
 delete g.save.foundBy
 const newer=new Game(levels,g.save)
 assert.equal(newer.stock,1)
 assert.deepEqual(newer.s.foundBy,{})
 assert.equal(newer.contribution('giuseppe'),0)
})
