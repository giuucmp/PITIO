import test from 'node:test'
import assert from 'node:assert/strict'
import {displayBudget,actorShadows} from '../src/performance.js'

const scale=budget=>budget.ratio(1,844,390)
function play(budget,fps,seconds,active=true){
 const changes=[]
 for(let i=0;i<Math.floor(fps*seconds);i++){
  const before=scale(budget)
  const resized=budget.sample(1/fps,active)
  assert.equal(resized,before!==scale(budget),'true solo se cambia la scala')
  if(resized)changes.push({second:(i+1)/fps,scale:scale(budget)})
 }
 return changes
}

test('Densità piena iniziale e tetti simmetrici in verticale, orizzontale e HD',()=>{
 const b=displayBudget()
 assert.equal(scale(b),1)
 assert.equal(b.ratio(2,844,390),1.7)
 assert.equal(b.ratio(3,390,844),1.7)
 assert.equal(b.ratio(2,1280,720),1670/1280)
 assert.equal(b.ratio(1,720,1920),1670/1920)
 assert.equal(b.ratio(0,844,390),1)
 assert.deepEqual(play(b,120,12),[])
})

test('Un calo all’imbarco o un singolo fotogramma lungo non cambiano la qualità',()=>{
 const b=displayBudget()
 assert.deepEqual(play(b,14,2.4),[])
 assert.deepEqual(play(b,60,8),[])
 for(let j=0;j<20;j++){
  assert.equal(b.sample(.24,true),false)
  assert.deepEqual(play(b,30,1),[])
 }
 assert.equal(scale(b),1)
})

test('Meno di 28 fps sostenuti riducono a piccoli passi, senza superare il minimo',()=>{
 const b=displayBudget()
 const changes=play(b,24,40)
 assert.deepEqual(changes.map(c=>c.scale),[.89,.78,.7])
 assert.ok(changes[0].second>=3.59&&changes[0].second<3.8)
 assert.ok(changes[1].second-changes[0].second>=2.79)
 assert.equal(b.ratio(3,1280,720),1670/1280*.7)
 assert.equal(b.setMode('auto'),false)
 assert.equal(scale(b),.7)
})

test('Le soglie esatte e le oscillazioni moderate non innescano adattamenti',()=>{
 const b=displayBudget()
 assert.deepEqual(play(b,28,40),[])
 play(b,25,4)
 assert.equal(scale(b),.89)
 assert.deepEqual(play(b,50,12),[])
 for(let j=0;j<600;j++){
  assert.equal(b.sample(j%2?1/60:1/30,true),false)
 }
 assert.equal(scale(b),.89)
})

test('La risoluzione si riprende dopo almeno cinque secondi veloci per gradino',()=>{
 const b=displayBudget()
 play(b,19,12)
 assert.equal(scale(b),.7)
 assert.deepEqual(play(b,90,4.99),[])
 assert.deepEqual(play(b,36,3),[])
 const changes=play(b,60,24)
 assert.deepEqual(changes.map(c=>c.scale),[.78,.89,1])
 for(let i=0;i<changes.length;i++)assert.ok(changes[i].second-(changes[i-1]?.second||0)>=5)
})

test('Pausa, salti di tempo e tab nascosta cancellano la misura ma conservano la scala',()=>{
 for(const dt of [0,-1,NaN,Infinity,.55,10]){
  const b=displayBudget()
  play(b,19,3.33)
  assert.equal(b.sample(dt,true),false)
  assert.deepEqual(play(b,19,1.8),[])
  play(b,19,3)
  assert.equal(scale(b),.89)
  play(b,60,4.8)
  assert.deepEqual(play(b,5,21,false),[])
  assert.deepEqual(play(b,120,4.98),[])
  assert.equal(scale(b),.89)
  assert.equal(play(b,60,3).length,1)
 }
})

test('I due profili manuali sono fissi e un’opzione sconosciuta usa il profilo automatico',()=>{
 const b=displayBudget('performance')
 assert.equal(scale(b),.7)
 assert.deepEqual(play(b,120,18),[])
 assert.equal(b.setMode('quality'),true)
 assert.equal(scale(b),1)
 assert.deepEqual(play(b,12,30),[])
 assert.equal(b.setMode('unknown'),false)
 assert.equal(play(b,22,4).length,1)
 assert.equal(b.setMode('quality'),true)
 assert.equal(b.setMode('quality'),false)
 assert.equal(b.setMode('performance'),true)
 assert.deepEqual(play(b,72,24),[])
})

test('Una promozione fallita non diventa un ciclo continuo di resize',()=>{
 const b=displayBudget()
 const events=[]
 let ms=0
 while(ms<31500){
  const dt=scale(b)===1?1/23:1/60
  ms+=dt*1000
  if(b.sample(dt,true))events.push(scale(b))
 }
 assert.deepEqual(events,[.89,1,.89])
 assert.equal(play(b,60,15).length,1,'la qualità può recuperare dopo il blocco')
})

test('La riduzione delle ombre si attiva dal secondo scalino e nel profilo prestazioni',()=>{
 const b=displayBudget()
 assert.equal(b.lightweight,false)
 play(b,19,4)
 assert.equal(b.lightweight,false)
 play(b,19,3)
 assert.equal(b.lightweight,true)
 play(b,60,7)
 assert.equal(b.lightweight,false)
 b.setMode('performance')
 assert.equal(b.lightweight,true)
 b.setMode('quality')
 assert.equal(b.lightweight,false)
})

test('Le ombre usano due soglie per attore e rispettano i mesh di contatto',()=>{
 function actor(){
  const nodes=[{isMesh:true,castShadow:true},{isMesh:true,castShadow:false},{isMesh:false,castShadow:true}]
  return {nodes,visits:0,traverse(fn){this.visits++;nodes.forEach(fn)}}
 }
 const a=actor(),b=actor()
 for(const d of [4,10,11,11.99])actorShadows(a,d,true)
 assert.equal(a.visits,0)
 actorShadows(a,12,true)
 assert.deepEqual(a.nodes.map(o=>o.castShadow),[false,false,true])
 for(const d of [30,11.5,10.01])actorShadows(a,d,true)
 assert.equal(a.nodes[0].castShadow,false)
 actorShadows(b,11.8,true)
 assert.equal(b.nodes[0].castShadow,true,'isteresi separata per ogni personaggio')
 actorShadows(a,10,true)
 assert.deepEqual(a.nodes.map(o=>o.castShadow),[true,false,true])
 actorShadows(a,13,true)
 actorShadows(a,13,false)
 assert.deepEqual(a.nodes.map(o=>o.castShadow),[true,false,true])
 assert.equal(a.visits,1,'la seconda soppressione riusa le mesh già individuate')
})
