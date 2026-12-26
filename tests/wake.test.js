import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createWake} from '../src/wake.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'

function setup(){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,2,.055,900)
 const moon=new T.Vector3(-.31,.23,-.93).normalize()
 const waves=createWake(scene)
 eye.position.set(-5.4,1.83,-7.2)
 const frame=(time,low=false)=>waves.update(time,T.MathUtils.clamp((time-LINOSA+195)/935,0,1),moon,low,eye)
 return {scene,eye,moon,waves,frame}
}

test('la coperta aggiunge una sola superficie opaca, senza ombre, altri passaggi o foschia a gradino',()=>{
 const {scene,waves,frame}=setup()
 assert.equal(waves.visible,false)
 assert.deepEqual(scene.children,[waves])
 frame(605)
 assert.ok(waves.isMesh)
 assert.equal(waves.castShadow,false)
 assert.equal(waves.receiveShadow,false)
 const {geometry:g,material:m}=waves
 assert.equal(m.transparent,false)
 assert.equal(m.depthTest,true)
 assert.equal(m.depthWrite,true)
 assert.equal(waves.onBeforeRender,T.Object3D.prototype.onBeforeRender)
 const bytes=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
 assert.ok(bytes<80*1024)
 assert.ok(g.index.count/3<=5600)
 assert.ok(Math.max(...g.index.array)<g.attributes.position.count)
 const textures=Object.values(m.uniforms).map(u=>u.value).filter(x=>x?.isTexture)
 assert.equal(textures.length,1)
 const [tile]=textures
 assert.ok(tile.isDataTexture)
 assert.ok(tile.image.data.byteLength<=128*128*4)
 assert.equal(tile.generateMipmaps,true)
 assert.equal(tile.minFilter,T.LinearMipmapLinearFilter)
 for(const edge of [tile.wrapS,tile.wrapT])assert.equal(edge,T.RepeatWrapping)
})

test('in banchina la nave rallenta e si arresta, ma il mare resta vivo',()=>{
 const {waves,frame}=setup()
 const u=waves.material.uniforms
 const speed=t=>{frame(t);return u.speed.value}
 assert.equal(speed(300),1)
 assert.ok(speed(LINOSA-12)>speed(LINOSA-3))
 assert.equal(speed(LINOSA),0)
 const drift=u.flow.value.clone()
 assert.equal(speed(LINOSA+57),0)
 assert.notDeepEqual(u.flow.value,drift)
 assert.equal(speed(LINOSA+100),0)
 assert.ok(speed(LINOSA+105)<speed(LINOSA+119))
 assert.equal(speed(2240),1)
 assert.ok(speed(LAMPEDUSA-19)>speed(LAMPEDUSA-3))
 assert.equal(speed(LAMPEDUSA),0)
})

test('la posizione dell’astro segue il cielo e il cambio di qualità non ricarica GPU o geometria',()=>{
 const {eye,waves,frame,moon}=setup()
 const material=waves.material,tile=material.uniforms.tile.value,indices=waves.geometry.index
 const full=waves.geometry.drawRange.count
 const versions=[tile.version,indices.version,material.version]
 const axis=moon.clone(),camera=eye.position.clone()
 frame(952)
 const u=material.uniforms
 assert.equal(u.day.value,0)
 assert.equal(u.low.value,false)
 assert.deepEqual(u.moon.value,axis)
 assert.notEqual(u.moon.value,moon)
 assert.deepEqual(eye.position,camera)
 assert.deepEqual(moon,axis)
 moon.set(2,.8,-1).normalize()
 eye.position.set(45,2.12,8)
 frame(2780,true)
 assert.equal(u.day.value,1)
 assert.equal(u.low.value,true)
 assert.deepEqual(u.moon.value,moon)
 assert.equal(waves.material,material)
 assert.equal(waves.geometry.index,indices)
 assert.equal(waves.geometry.drawRange.count,full/2)
 assert.equal(waves.geometry.drawRange.start,full)
 assert.equal(indices.count,full*1.5)
 assert.equal(u.tile.value,tile)
 frame(2781,false)
 assert.deepEqual(waves.geometry.drawRange,{start:0,count:full})
 assert.deepEqual([tile.version,indices.version,material.version],versions)
})

test('ritorno da altri ponti, salti di turno e salvataggi danno lo stesso mare allo stesso istante',()=>{
 const {waves,frame}=setup()
 const u=waves.material.uniforms
 function read(t){
  frame(t)
  const values=Object.values(u).flatMap(({value:v})=>v?.isTexture||typeof v==='boolean'?[]:v?.toArray?.()??[v])
  assert.ok(values.every(Number.isFinite))
  return values
 }
 const arrival=read(LINOSA)
 for(const t of [0,.5,179.1,1725,1919.99,1930,2020,2541,2819.88,0,47])read(t)
 assert.deepEqual(read(LINOSA),arrival)
 const again=setup().waves.material.uniforms.tile.value
 assert.deepEqual(again.image.data,u.tile.value.image.data)
})

test('il riflesso si raccorda ai modelli dei porti senza spostarli o crearne copie',()=>{
 const {scene,waves,frame}=setup()
 const coast=waves.material.uniforms.coast.value
 const cone=new T.Group(),town=new T.Group()
 cone.name='linosa';town.name='lampedusa'
 scene.add(cone,town)
 cone.position.set(45,-2.7,76)
 town.position.set(43,-2.7,-72);town.visible=false
 frame(1855)
 assert.equal(coast.x,45);assert.equal(coast.y,76);assert.equal(coast.w,1)
 cone.position.y=-30
 frame(1600)
 assert.ok(coast.w>0&&coast.w<1)
 cone.visible=false
 frame(2250)
 assert.equal(coast.w,0)
 town.visible=true
 frame(2760)
 assert.equal(coast.x,43);assert.equal(coast.y,-72);assert.equal(coast.w,1)
 assert.deepEqual(town.position.toArray(),[43,-2.7,-72])
 assert.deepEqual(cone.position.toArray(),[45,-30,76])
 assert.equal(scene.children.length,3)
})

test('nessun salto di fase fra navigazione, frenata e ripartenza',()=>{
 const {waves,frame}=setup()
 const flow=waves.material.uniforms.flow.value
 for(const t of [LINOSA-36,LINOSA,LINOSA+100,LINOSA+136,LAMPEDUSA-36,LAMPEDUSA]){
  frame(t-.001)
  const start=flow.toArray()
  frame(t)
  const end=flow.toArray()
  for(let j=0;j<4;j++){
   const shift=end[j]-start[j]
   assert.ok(Math.abs(shift-Math.round(shift))<.0003,'Discontinuità a '+t+' s')
  }
 }
})
