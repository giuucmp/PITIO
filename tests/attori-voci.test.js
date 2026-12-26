import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {models} from '../src/graphics.js'
import {heroes,performer} from './attori-strumenti.js'

const point=new T.Vector3()
function closest(head,x,y,z){
 const p=head.geometry.attributes.position
 const target=new T.Vector3(x,y,z)
 let nearest,d=Infinity
 for(let i=0;i<p.count;i++){
  const gap=point.fromBufferAttribute(p,i).distanceToSquared(target)
  if(gap<d){nearest=i;d=gap}
 }
 return nearest
}

test('I quattro attori scandiscono le battute dei poteri e poi richiudono la bocca',()=>{
 for(const [id,duration,word] of [['giuseppe',24,.225],['miky',14,1.375],['barbara',16,1.975],['kate',22,.925]]){
  const {joint,frame}=performer(id)
  const head=joint('testa'),index=closest(head,0,.03,.105)
  const y=head.getVertexPosition(index,point).y
  frame(0,0,0,false,duration)
  frame(word,0,0,false,duration-word)
  const opening=y-head.getVertexPosition(index,point).y
  assert.ok(opening>.004&&opening<.01,id+' apre la bocca di '+opening+' m')
  if(id==='giuseppe'){
   frame(1.05,0,0,false,duration-1.05)
   assert.equal(head.getVertexPosition(index,point).y,y,'Giuseppe non fa la pausa dopo la prima parola')
  }
  frame(4,0,0,false,duration-4)
  assert.equal(head.getVertexPosition(index,point).y,y)
 }
})

test('Un attore può ammiccare mentre un altro condivide la geometria a riposo e le stesse UV',()=>{
 for(const id of heroes){
  const a=performer(id),b=performer(id)
  const head=a.joint('testa'),other=b.joint('testa')
  const original=models[id].getObjectByName(id+'_testa')
  const index=closest(head,.032,.117,.099)
  const y=head.getVertexPosition(index,point).y
  b.frame(0)
  const still=other.getVertexPosition(index,point).y
  let change=0
  for(let f=0;f<=7*30;f++){
   a.frame(f/30)
   change=Math.max(change,Math.abs(head.getVertexPosition(index,point).y-y))
   assert.equal(other.getVertexPosition(index,point).y,still)
  }
  assert.ok(change>.002&&change<.014,id+' senza movimento palpebrale')
  assert.equal(head.geometry,other.geometry)
  for(const key of ['position','uv','normal','color'])assert.equal(head.geometry.attributes[key],original.geometry.attributes[key])
  assert.equal(head.material.map,original.material.map)
 }
})

test('Le punte dei capelli lunghi seguono la corsa senza spostare il viso',()=>{
 for(const id of ['barbara','kate']){
  const {frame,joint}=performer(id),head=joint('testa')
  const hair=closest(head,.059,-.181,-.12),nose=closest(head,0,.073,.12)
  const still=head.getVertexPosition(nose,new T.Vector3())
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<60;i++){
   frame(i/60,3.72)
   const x=head.getVertexPosition(hair,point).x
   lo=Math.min(lo,x);hi=Math.max(hi,x)
   assert.ok(head.getVertexPosition(nose,point).distanceTo(still)<.00001)
  }
  assert.ok(hi-lo>.01&&hi-lo<.08,id+' ha i capelli rigidi o fuori scala')
 }
})
