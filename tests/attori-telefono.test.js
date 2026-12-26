import test from 'node:test'
import assert from 'node:assert/strict'
import {performer} from './attori-strumenti.js'

test('Lo schermo di Giuseppe passa agli infrarossi senza cambiare sagoma o telefono del vicino',()=>{
 const active=performer('giuseppe'),inactive=performer('giuseppe')
 const phone=active.joint('ulefone'),other=inactive.joint('ulefone')
 active.frame(0)
 inactive.frame(0)
 const base=phone.geometry
 const normal=base.attributes.uv.array.slice()
 active.frame(.5,0,0,false,23.5)
 const thermal=phone.geometry,uv=thermal.attributes.uv
 let points=0
 for(let i=0;i<uv.count;i++){
  if(uv.array[2*i]!==normal[2*i]||uv.array[2*i+1]!==normal[2*i+1])points++
 }
 assert.ok(points>=4&&points<=8,'lo schermo non ha cambiato modalità o la texture invade la mano')
 assert.equal(thermal.attributes.position,base.attributes.position,'geometria duplicata')
 assert.equal(thermal.index,base.index)
 assert.equal(other.geometry,base)
 assert.deepEqual(other.geometry.attributes.uv.array,normal)
 active.frame(1)
 assert.equal(phone.geometry,base)
})
