import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {voyageAt,recoveries,boardingPass} from '../src/voyage.js'

test('Rotta • sosta a Linosa e arrivo coincidono con gli orari della nave',()=>{
 assert.deepEqual(voyageAt(0),{leg:0,ratio:0})
 const at=voyageAt(LINOSA)
 assert.ok(at.ratio>0&&at.ratio<1)
 assert.equal(at.leg,1)
 assert.equal(voyageAt(LINOSA+100).ratio,at.ratio)
 assert.equal(voyageAt(LINOSA+100).leg,2)
 assert.deepEqual(voyageAt(LAMPEDUSA+500),{leg:3,ratio:1})
 let progress=0
 for(let t=0;t<3540;t++){
  const p=voyageAt(t)
  assert.ok(p.ratio>=progress&&p.ratio<=1)
  progress=p.ratio
 }
})
test('Il biglietto distingue gli 8 pezzi per sbarcare dai 10 accessibili nella prima tratta',()=>{
 const g=new Game(levels)
 const sum=key=>recoveries(g).reduce((n,d)=>n+d[key],0)
 assert.equal(sum('available'),10);assert.equal(sum('total'),15)
 g.s.pieces=Array.from({length:7},(_,i)=>'p'+(1+i))
 assert.match(boardingPass(g,'00:00'),/Manca un pezzo/)
 g.s.pieces.push('p8')
 assert.equal(sum('count'),8)
 assert.match(boardingPass(g,'00:00'),/Sbarco disponibile/)
 g.sail(LINOSA)
 assert.equal(sum('available'),15)
 assert.doesNotMatch(boardingPass(g,'00:00'),/class="sealed"/)
 g.sail()
 assert.equal(sum('count'),8)
 assert.equal(sum('total'),15)
})

