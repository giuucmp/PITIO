import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {darkLighting} from '../src/lighting.js'
import {lampField} from '../src/coperta-luci.js'
import {levels} from '../src/world.js'

test('il buio conserva la finitura di bordo e distingue materiali con shader diversi',()=>{
 const group=new T.Group(),light=darkLighting()
 const [floor,wall]=['acciaio','rovere'].map(name=>{
  const m=new T.MeshLambertMaterial()
  m.customProgramCacheKey=()=>name
  m.onBeforeCompile=function(shader){
   shader.uniforms.finish={value:name}
   shader.uniforms.owner={value:this}
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(),m)
  group.add(mesh)
  return mesh
 })
 const original=floor.material
 light.shade(group)
 light.update(1,false)
 const {vertexShader,fragmentShader}=T.ShaderLib.lambert
 const shader={vertexShader,fragmentShader,uniforms:{}}
 floor.material.onBeforeCompile(shader)
 assert.equal(shader.uniforms.finish?.value,'acciaio')
 assert.equal(shader.uniforms.owner.value,floor.material)
 assert.notEqual(floor.material,original)
 assert.notEqual(floor.material.customProgramCacheKey(),wall.material.customProgramCacheKey())
 assert.notEqual(floor.material.customProgramCacheKey(),original.customProgramCacheKey())
 assert.equal(shader.uniforms.infrared.value,0)
 assert.equal(shader.uniforms.rooms.value[0].x,46)
 light.update(1,true)
 assert.equal(shader.uniforms.infrared.value,1)
})

test('la luce locale segue i corpi illuminanti e la moquette non riflette',()=>{
 const [cabin,garage,deck]=levels.slice(0,3).map((level,i)=>{
  const {image}=lampField(i,level)
  assert.ok(image.data.byteLength<=400000)
  const {width:w,height:h,data}=image
  return (x,z)=>{
   const j=4*(Math.floor((x/level.w+.5)*w)+Math.floor((z/level.d+.5)*h)*w)
   return data.subarray(j,j+4)
  }
 })
 assert.equal(cabin(0,0)[3],0)
 assert.equal(cabin(-7.58,-4)[3],0)
 assert.ok(cabin(0,-8)[3]>0)
 assert.ok(cabin(4.82,-2.35)[0]>cabin(4.82,-2.35)[1])
 assert.ok(garage(0,4.5)[1]>garage(0,-.5)[1])
 assert.ok(garage(0,4.5)[2]>garage(0,-.5)[2])
 assert.ok(deck(-5,2.24)[0]>deck(-5,2.24)[1])
 assert.ok(deck(5,2.24)[1]>deck(5,2.24)[0])
})
