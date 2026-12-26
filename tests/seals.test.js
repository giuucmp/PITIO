import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeTrial,validMoves} from '../src/seals.js'

test('I nove sigilli si possono riprodurre e validare senza il DOM',()=>{
 for(let n=4;n<=12;n++){
  for(let seed=1;seed<120;seed++){
   const id='p'+n, t=makeTrial(id,seed), moves=[]
   assert.deepEqual(t,makeTrial(id,seed))
   if(t.kind===0){
    moves.push(...t.order)
    assert.equal(t.order.length,3+t.level)
    assert.ok(t.order.every((x,i)=>x!==t.order[i-1]))
   }else if(t.kind===1){
    let target=115
    for(const delta of t.offsets){moves.push(target);target=(target+delta)%360}
   }else{
    for(const k of t.path.slice(1,-1)){
     const tile=t.tiles[k], period=tile.straight?180:360
     const count=(period-tile.angle%period)%period/90
     for(let i=0;i<count;i++)moves.push(k)
    }
    assert.ok(moves.length<=t.limit)
   }
   assert.equal(validMoves(id,seed,moves),true,id+' · '+seed)
   for(const fail of [null,[],moves.slice(1),[...moves,47],[NaN],new Array(50).fill(1)]){
    assert.equal(validMoves(id,seed,fail),false)
   }
  }
 }
})
test('Il server rifiuta prove di oggetti generici, slot sbagliati e angoli non validi',()=>{
 assert.equal(validMoves('p3',1,[1]),false)
 assert.equal(validMoves('p5',1,[115,null,66]),false)
 assert.equal(validMoves('p6',1,[0,8]),false)
 assert.equal(validMoves('p4',1,[0,1,'2']),false)
})
