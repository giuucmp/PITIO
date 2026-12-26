import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAct,checkAct} from '../src/activities.js'
import {solveAct} from './strumenti-gioco.mjs'
import {episodes,routeFor} from '../src/stories.js'

test('Ogni variante della storia ammette una soluzione. Il verificatore scarta mosse parziali o extra',()=>{
 const seen=new Set()
 for(const i of episodes.keys())for(const path of [0,1])for(const stage of routeFor(i,path)){
  for(const seed of [0,1,2,7,9,20,36,201,804,10000,65537,2147483646]){
   const moves=solveAct(stage,seed,path)
   seen.add(stage.kind)
   assert.ok(checkAct(stage,seed,moves),stage.kind+' '+stage.title)
   if(moves.length)assert.equal(checkAct(stage,seed,moves.slice(0,-1)),false)
   for(const invalid of [undefined,{},null,'',[-1],[.5],[1e6],[NaN],[null],[false],['1'],[...moves,null],Array(130).fill(1)]){
    assert.equal(checkAct(stage,seed,invalid),false)
   }
  }
 }
 assert.equal(seen.size,7)
})
test('Il ritmo richiede la corsia giusta, con tolleranza per dito e latenza. Nessuna nota identica può valere due volte',()=>{
 for(let difficulty=0;difficulty<=2;difficulty++){
  const stage={kind:'beat',difficulty}
  const a=createAct(stage,2045)
  const perfect=solveAct(stage,2045)
  assert.ok(a.notes.length>=8)
  const miss=[...perfect];miss[0]=miss[1]
  assert.equal(checkAct(stage,2045,miss),false)
  const offLane=[...perfect];offLane[0]+=1
  assert.equal(checkAct(stage,2045,offLane),false)
  assert.ok(checkAct(stage,2045,perfect.map(n=>n+4*102)))
  assert.equal(checkAct(stage,2045,perfect.map(n=>n+4*310)),false)
 }
})
test('Memoria richiede carte diverse. Preparazione rispetta comande e ordine. Onde richiedono due regolazioni',()=>{
 const pairs={kind:'pairs',difficulty:2},a=solveAct(pairs,243)
 assert.equal(checkAct(pairs,243,a.map((v,i)=>a[i-i%2])),false)
 const menu={kind:'menu',difficulty:2},b=solveAct(menu,243)
 b[1]=(b[1]+1)%4
 assert.equal(checkAct(menu,243,b),false)
 const wave={kind:'wave',difficulty:2},c=solveAct(wave,243)
 c[1]+=6
 assert.equal(checkAct(wave,243,c),false)
})
