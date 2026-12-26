import {tour,tap,visible} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
import {objects} from '../src/world.js'
await tour('premi',async({phone,shot})=>{
 const p=await phone(390,844)
 await p.evaluate(()=>Object.assign(qa.g.s,{notes:['n2','n3','n4'],arts:['a2','a3','a4']}))
 let failures=[]
 for(const id of ['n1','a1']){
  await p.evaluate(({x,z,level})=>{
   qa.g.regroup(level,x,z)
   qa.g.s.grace=20
  },objects[id])
  await p.waitForTimeout(300)
  await tap(p,'interact')
  await visible(p,'.panel')
  await p.waitForTimeout(180)
  if(!/50 pt/i.test(await p.locator('#overlay').innerText()))failures.push('Premio omesso '+id)
  await shot(p,'premio-'+id)
  await tap(p,'close')
  await shot(p,'ritorno-'+id)
  if(!await p.locator('#snack').isVisible()||!/50 punti/.test(await p.locator('#snack').textContent()))failures.push('Notifica assente '+id)
  if(id==='a1'){
   await tap(p,'interact')
   await visible(p,'.panel')
   if(/50 pt/i.test(await p.locator('#overlay').innerText()))failures.push('Doppia assegnazione')
   await tap(p,'close')
  }
 }
 assert.equal(await p.evaluate(()=>qa.g.s.bonus),100)
 await tap(p,'sneak');await tap(p,'pause');await tap(p,'close')
 assert.equal(await p.evaluate(()=>qa.ui.input().sneak),true)
 await tap(p,'pause');await tap(p,'confirmHome');await tap(p,'home')
 await tap(p,'start')
 await p.evaluate(()=>qa.mode('game'))
 if(await p.evaluate(()=>qa.ui.input().sneak))failures.push('Furtivo residuo dopo una nuova partita')
 console.log(failures)
 assert.deepEqual(failures,[])
})
