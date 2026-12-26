import test from 'node:test'
import assert from 'node:assert/strict'
import {ceilingGlow,shipSky} from '../src/ceiling.js'
import {Vector3,PointLight,Color} from 'three'

test('passo a cavallo di due plafoniere, nessun salto della sorgente o della potenza',()=>{
 const lamp=new PointLight(),v=new Vector3()
 for(const level of [0,1,2])for(const axis of ['x','z']){
  const p={level,x:1,z:0},start=axis==='x'?-56:-12
  let before=null
  for(let n=start*100;n<=-start*100;n++){
   p[axis]=n/100
   ceilingGlow(lamp,p,0)
   if(before!==null) {
    assert.ok(v.distanceTo(lamp.position)<.03,'Posizione '+level+' '+axis+' '+p[axis])
    assert.ok(Math.abs(before-lamp.intensity)<.16,'Potenza '+level+' '+axis+' '+p[axis])
   }
   assert.ok(lamp.intensity>=4&&lamp.intensity<=16)
   before=lamp.intensity
   v.copy(lamp.position)
  }
 }
})
test('la luce cade sugli apparecchi di ogni ponte, si spegne in piazza e sfuma all’alba',()=>{
 const lamp=new PointLight()
 const check=(level,x,y,z)=>{
  ceilingGlow(lamp,{level,x,z},0)
  assert.ok(lamp.position.distanceTo(new Vector3(x,y,z))<1e-6)
 }
 check(0,-7.5,2.78,-8)
 check(0,22.5,2.78,8)
 check(1,-15,3.52,-5)
 check(1,37.5,3.52,4.5)
 ceilingGlow(lamp,{level:0,x:0,z:0},0)
 assert.ok(lamp.position.z<-.4)
 ceilingGlow(lamp,{level:2,x:30,z:4},.95)
 assert.ok(lamp.intensity<1)
 ceilingGlow(lamp,{level:3,x:0,z:0},1)
 assert.equal(lamp.intensity,0)
})
test('sul ponte al sorgere del sole non cambiano di colpo né colore della luce né foschia',()=>{
 const fog=new Color(),sun=new Color(),f=new Color(),s=new Color()
 for(let n=0;n<=1000;n++){
  shipSky(fog,sun,n/1000)
  if(n>0)for(const c of ['r','g','b']){
   assert.ok(Math.abs(fog[c]-f[c])<.006)
   assert.ok(Math.abs(sun[c]-s[c])<.006)
  }
  f.copy(fog);s.copy(sun)
 }
})
