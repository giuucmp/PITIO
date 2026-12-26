import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {models} from '../src/graphics.js'
import {piazza} from '../src/piazza-map.js'
import {BUS_ARRIVAL,BUS_DEPARTURE,BUS_STOP,busAt,busDoorsAt} from '../src/bus.js'
import {passeggeri} from '../src/passeggeri.js'

// Usiamo geometrie, pivot e scarpe del cast effettivamente distribuito.
const bytes=await readFile(new URL('../public/models/cast.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'test',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
scene.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true})
for(const m of scene.children)models[m.name]=m
const gate=BUS_STOP.z+1.15
const front=BUS_STOP.x+3.629,rear=BUS_STOP.x-.71
const passenger=a=>a.children[0].name
function setup(){
 const group=new T.Group()
 return {group,frame:passeggeri(group)}
}

test('La prima sosta e la piazza dopo il transito non trattengono attori nella scena',()=>{
 const {group,frame}=setup()
 for(const t of [2820,2900,BUS_DEPARTURE-3,3020,BUS_ARRIVAL+5,3220,2900,NaN]){
  frame(t)
  const active=t===BUS_ARRIVAL+5
  assert.equal(group.visible,active)
  assert.equal(group.children.length,active?2:0)
 }
})

test('Due viaggiatori a passo umano girano dietro le case e attraversano le porte solo a vettura ferma',()=>{
 const {group,frame}=setup()
 const before=structuredClone(piazza)
 const first=new Map(),last=new Map(),crossings=[]
 let waiting=0
 for(let i=-35*60;i<=37*60;i++){
  const t=BUS_ARRIVAL+i/60,b=busAt(t)
  frame(t)
  assert.ok(group.children.length<=2)
  for(const a of group.children){
   const key=passenger(a),p=a.position,previous=last.get(key)
   const {x,y,z}=p
   if(!previous)first.set(key,p.clone())
   else{
    const speed=p.distanceTo(previous)*60
    if(speed<1e-6){
     assert.equal(key,'civile5')
     assert.ok(Math.abs(x-front)<.12&&z>gate+.9)
     waiting++
    }else{
     const horizontal=60*Math.hypot(x-previous.x,z-previous.z)
     assert.ok(horizontal>1.15&&speed<1.5,'passo di '+key+' a '+t+' = '+speed)
    }
    if((previous.z>gate)!==(z>gate)&&x>BUS_STOP.x-4.5){
     assert.equal(busDoorsAt(t),1)
     assert.equal(b,BUS_STOP)
     assert.ok(y>.24)
     const sale=previous.z>z
     assert.ok(Math.abs(x-(sale?front:rear))<.04)
     crossings.push([key,sale])
    }
   }
   if(b&&busDoorsAt(t)!==1){
    const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw)
    const clearance=Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-4.5),Math.max(0,Math.abs(s*dx+c*dz)-1.2))
    assert.ok(clearance>.8,'distanza durante la manovra a '+t)
   }
   for(const w of piazza.walls){
    const clearance=Math.hypot(Math.max(0,Math.abs(x-w.x)-w.w/2),Math.max(0,Math.abs(z-w.z)-w.d/2))
    assert.ok(clearance>.3,w.kind+' a '+t)
   }
   last.set(key,p.clone())
  }
 }
 assert.deepEqual(crossings,[['civile2',false],['civile5',true]])
 assert.ok(waiting>6*60)
 for(const p of [first.get('civile5'),last.get('civile2')])assert.ok(p.z< -46&&p.x> -9)
 for(const p of [last.get('civile5'),first.get('civile2')])assert.ok(p.z<gate-.9&&p.z>BUS_STOP.z-1)
 assert.deepEqual(piazza,before)
})

test('Le pose Blender superano dissuasori, soglia e corrimano a frequenze diverse',()=>{
 const v=new T.Vector3(),posts=[-10.287,-8.577,-5.684,-3.87]
 let minStep=Infinity,maxReach=0,minPost=Infinity,samples=0
 for(const fps of [15,24,30,60,120]){
  const {group,frame}=setup()
  for(let i=3*fps;i<=8*fps;i++){
   frame(BUS_ARRIVAL+i/fps)
   group.updateMatrixWorld(true)
   for(const a of group.children){
    if(a.position.z> -24.59)continue
    const id=passenger(a),x=id==='civile5'?front:rear
    a.traverse(o=>{
     // I vertici aggregati dal renderer sono già presenti nei singoli perni.
     if(!o.isMesh||!o.name.startsWith(id+'_'))return
     const p=o.geometry.attributes.position
     for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
      if(v.y<.244)for(const post of posts)minPost=Math.min(minPost,Math.hypot(v.x-post,v.z+24.978)-.148)
      if(Math.abs(v.z-gate)>.034||Math.abs(v.x-x)>1.1)continue
      samples++
      minStep=Math.min(minStep,v.y)
      maxReach=Math.max(maxReach,Math.abs(v.x-x))
     }
    })
   }
  }
 }
 assert.ok(samples>1000)
 assert.ok(minPost>0,'scarpa sul dissuasore')
 assert.ok(minStep>.197,'scarpa sotto lo spigolo del gradino')
 assert.ok(maxReach<.39,'braccio sul corrimano')
})

test('Il culling toglie attori e ombre inutili e ritrova la stessa posizione dopo una ripresa',()=>{
 const {group,frame}=setup()
 const camera=new T.PerspectiveCamera(54,16/9,.05,900)
 const t=BUS_ARRIVAL+5.23
 camera.position.set(-7,1.58,-5)
 const pose=()=>group.children.map(a=>[passenger(a),...a.position.toArray(),a.rotation.y])
 function shadows(){
  let count=0
  group.traverse(o=>{if(o.castShadow)count++})
  return count
 }
 frame(t,camera,true)
 const visible=pose()
 assert.equal(visible.length,2)
 assert.equal(shadows(),0)
 camera.lookAt(-7,1.58,12)
 frame(t+.1,camera)
 assert.equal(group.children.length,0)
 frame(2900,camera)
 camera.position.set(-7,1.58,-19)
 camera.lookAt(-7,1.58,-25)
 frame(t,camera,true)
 assert.deepEqual(pose(),visible)
 assert.ok(shadows()>0)
 const present=[...group.children]
 frame(t,camera)
 for(const [i,body] of present.entries())assert.equal(group.children[i],body)
 camera.position.copy(present[0].position)
 camera.position.y=1.6
 frame(t,camera)
 assert.ok(!group.children.includes(present[0]))
})
