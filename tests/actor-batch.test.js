import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {actor,models} from '../src/graphics.js'
import {actorShadows} from '../src/performance.js'
import {darkLighting} from '../src/lighting.js'

// Gerarchie e geometrie del GLB di produzione. Le immagini si decodificano
// in Edge. Per il confronto numerico in Node bastano le texture distinte.
const data=await readFile(new URL('../public/models/cast.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'test',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const sources=new Map()
scene.traverse(o=>{
 if(!o.isMesh)return
 o.receiveShadow=o.castShadow=true
 sources.set(o.name,{...o.geometry.attributes,index:o.geometry.index})
})
for(const model of scene.children)models[model.name]=model

function make(id){
 const a=actor(new T.Group(),id,2,4,1.3)
 const body=a.children[0].children.find(o=>o.geometry?.attributes.joint)
 const joint=name=>a.getObjectByName(id+'_'+name)
 return {a,body,joint}
}
function compile(material){
 const base=T.ShaderLib[material.isMeshDepthMaterial?'depth':'standard']
 const shader={...base,uniforms:{}}
 material.onBeforeCompile(shader)
 assert.ok(shader.uniforms.joints&&shader.vertexShader.includes('joints'))
 return shader
}
const renderer=frame=>({info:{render:{frame}}})

test('Il corpo conserva i vertici Blender, le normali, le UV, i colori e le pose di ciascun perno',()=>{
 const original=new T.Vector3(),posed=new T.Vector3(),matrix=new T.Matrix4()
 for(const {name:id} of scene.children){
  const {a,body,joint}=make(id)
  if(id==='schiferio'){
   assert.equal(body,undefined,'La dissolvenza nella scena del bagno è per singolo pezzo')
   continue
  }
  assert.ok(body,'Corpo articolato assente per '+id)
  a.scale.setScalar(1.08)
  a.pose(2,true)
  a.position.x+=.12
  a.pose(2.04,true,1,true,true)
  joint('braccioR').rotation.x=-1.98
  a.updateMatrixWorld(true)
  body.onBeforeShadow(renderer(1))
  const pose=compile(body.customDepthMaterial).uniforms.joints.value
  body.onBeforeRender(renderer(1))
  assert.equal(compile(body.material).uniforms.joints.value,pose)
  const target=body.geometry
  const nodes=['busto','braccioL','braccioR','avambraccioL','avambraccioR','gambaL','gambaR',
   'tibiaL','tibiaR','piedeL','piedeR','zampaL','zampaR','coda','mandibola'].map(joint).filter(n=>n?.layers.mask===0)
  assert.ok(nodes.length>=9)
  let vertex=0,index=0
  for(const [i,node] of nodes.entries()){
   const source=sources.get(node.name)
   assert.equal(node.material.map,body.material.map)
   assert.equal(node.geometry.attributes.position.array.buffer,target.attributes.position.array.buffer)
   matrix.fromArray(pose,16*i).premultiply(body.matrixWorld)
   for(let j=0;j<source.index.count;j++)assert.equal(target.index.getX(index++),vertex+source.index.getX(j))
   for(let j=0;j<source.position.count;j++){
    assert.equal(target.attributes.joint.getX(vertex+j),i)
    original.fromBufferAttribute(source.position,j).applyMatrix4(node.matrixWorld)
    posed.fromBufferAttribute(target.attributes.position,vertex+j).applyMatrix4(matrix)
    assert.ok(original.distanceToSquared(posed)<1e-12,node.name+' vertice '+j)
    for(const name of ['normal','uv','color']){
     const merged=target.attributes[name]
     for(let c=0;c<source[name].itemSize;c++){
      assert.equal(c<merged.itemSize?merged.getComponent(vertex+j,c):1,source[name].getComponent(j,c))
     }
    }
   }
   vertex+=source.position.count
  }
  assert.equal(vertex,target.attributes.position.count)
  assert.equal(index,target.index.count)
  assert.equal(joint('testa').layers.mask,1)
  assert.equal(joint('testa').material.map,models[id].getObjectByName(id+'_testa').material.map)
  assert.ok(joint('testa').material.map)
 }
})

test('Due comparse riusano i buffer, con pose, ombre e limiti di visibilità indipendenti',()=>{
 const {a,body}=make('civile'),b=make('civile')
 assert.equal(body.geometry,b.body.geometry)
 const lighting=darkLighting()
 for(const item of [a,b.a]){lighting.shade(item);item.pose(5.1,true);item.updateMatrixWorld(true)}
 body.onBeforeRender(renderer(1))
 b.body.onBeforeRender(renderer(1))
 const shader=compile(body.material)
 assert.ok(shader.vertexShader.includes('vShip')&&shader.fragmentShader.includes('flashLight'))
 const pose=shader.uniforms.joints.value
 assert.notEqual(pose,compile(b.body.material).uniforms.joints.value)
 const before=pose.slice()
 a.pose(5.21,false);a.updateMatrixWorld(true)
 body.onBeforeRender(renderer(2))
 assert.notDeepEqual(pose,before)
 const frustum=new T.Frustum(),parts=[]
 a.traverse(o=>{if(o.isMesh&&!o.layers.mask)parts.push(o)})
 for(let x=-1;x<=5;x+=.05){
  frustum.planes[0].setComponents(1,0,0,-x)
  assert.equal(body.intersectsFrustum(frustum),parts.some(p=>frustum.intersectsObject(p)))
 }
 actorShadows(a,12,true)
 assert.equal(body.castShadow,false)
 assert.equal(b.body.castShadow,true)
 actorShadows(a,10,true)
 assert.ok(body.castShadow&&body.receiveShadow)
})

test('Telefono, vassoio, lancio e polsi sostituiti a Petrusa restano autonomi',()=>{
 for(const [id,prop] of [['giuseppe','ulefone'],['kate','vassoio']]){
  const {a,joint}=make(id)
  assert.equal(joint(prop).layers.mask,1)
  for(const wrist of ['L','R'])assert.equal(joint('avambraccio'+wrist).layers.mask,1)
  a.pose(1,false,22)
  a.pose(2.23,false,20.77)
  if(id==='kate'){
   assert.equal(joint('arancina').layers.mask,1)
   assert.equal(joint('arancina').visible,false)
  }else{
   a.aimPhone(.24,1.2)
   assert.ok(joint(prop).quaternion.toArray().every(Number.isFinite))
  }
 }
})
