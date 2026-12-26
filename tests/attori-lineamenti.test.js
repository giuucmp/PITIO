import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {models} from '../src/graphics.js'
import './attori-strumenti.js'

// Profilo del GLB che arriva al telefono, con il colore lineare interpolato
// sulla superficie come in Three. Le quote sono relative alla taglia del busto.
function throat(id){
 const model=models[id],body=model.getObjectByName(id+'_busto')
 const scale=body.position.y/.908
 const ray=new T.Raycaster(),front=new T.Vector3(0,0,-1),p=new T.Vector3()
 model.updateMatrixWorld(true)
 return (x,y)=>{
  ray.set(p.set(x,y*scale,1),front)
  const [hit]=ray.intersectObject(body,false)
  assert.ok(hit,id+' senza superficie a '+x+', '+y)
  const {face,barycoord}=hit,color=new T.Vector3()
  for(const [index,weight] of [[face.a,barycoord.x],[face.b,barycoord.y],[face.c,barycoord.z]]){
   color.addScaledVector(p.fromBufferAttribute(body.geometry.attributes.color,index),weight)
  }
  return {z:hit.point.z,red:color.x,skin:color.x>1.55*color.y&&color.x>1.85*color.z}
 }
}

for(const name of ['giuseppe','miky']){
 test('Il collo di '+name+' si raccorda alla mandibola in ombra',()=>{
  const surface=throat(name)
  for(const x of [-.015,0,.015]){
   const base=surface(x,1.421),chin=surface(x,1.447)
   assert.ok(base.skin&&chin.skin,'la camicia copre la gola')
   assert.ok(chin.z>base.z+.004&&chin.z<base.z+.021,'manca la curva sotto il mento')
   assert.ok(chin.red<.78*base.red&&chin.red>.28*base.red,'ombra sotto il mento fuori scala')
  }
 })

 test('Lo scollo di '+name+' segue la curva delle clavicole',()=>{
  const surface=throat(name)
  function rim(x){
   for(let h=1384;h<=1421;h++)if(surface(x,h*.001).skin)return h
   assert.fail('il tessuto copre il collo fino a '+x)
  }
  const center=rim(0)
  for(const x of [-.036,.036]){
   const rise=rim(x)-center
   assert.ok(rise>=4&&rise<=24,'bordo del colletto con dislivello di '+rise+' mm')
  }
 })
}

test('La giacca di Miky resta dietro il colletto della camicia',()=>{
 const surface=throat('miky')
 for(const side of [-1,1]){
  for(let h=1388;h<=1408;h+=2)for(let x=0;x<=56;x+=2){
   const {skin,red}=surface(x*side*.001,h*.001)
   assert.ok(skin||red>.18,'bordo scuro visibile a '+x*side+', '+h+' mm')
  }
  for(let h=1270;h<=1315;h+=5){
   assert.ok(surface(.031*side,h*.001).red>.24,'la giacca copre la camicia accanto al nodo')
  }
 }
})
