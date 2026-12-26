import assert from 'node:assert/strict'
import test from 'node:test'
import {performer} from './attori-strumenti.js'

test('Rex gira sul posto a coppie diagonali senza far scorrere i cuscinetti sul ponte',()=>{
 for(const fps of [20,24,30,60,120])for(const angle of [Math.PI/2,Math.PI,-Math.PI]){
  const {frame}=performer('cane')
  const lifted=[0,0,0,0]
  let slide=0
  for(let f=0;f<=2*fps;f++){
   const yaw=angle===Math.PI/2?angle*Math.min(f/fps,1):f?angle:0
   const {slip,shoes,level}=frame(f/fps,0,yaw)
   slide+=slip
   for(const [i,paw] of shoes.entries())lifted[i]=Math.max(lifted[i],paw.height)
   assert.ok(level>-.115,'il cane si abbassa troppo')
   assert.ok(shoes[0].planted&&shoes[3].planted||shoes[1].planted&&shoes[2].planted)
   if(f===2*fps)assert.ok(shoes.every(p=>p.planted))
  }
  assert.ok(slide<.012,'Rex scivola di '+slide.toFixed(3)+' m a '+fps+' Hz')
  assert.ok(lifted.every(h=>h>.012))
 }
})

test('A passo lento i quattro contatti sono distinti, al trotto la zampa anteriore e la posteriore opposta avanzano insieme',()=>{
 for(const speed of [1.5,3.98]){
  const {frame}=performer('cane')
  let staggered=0,paired=0,checks=0
  for(let f=0;f<=180;f++){
   const {shoes,level}=frame(f/60,speed)
   if(f<60)continue
   assert.ok(level>-.123)
   const [l,r,lf,rf]=shoes.map(p=>p.height)
   if(Math.max(l,r,lf,rf)<.022)continue
   checks++
   if(Math.abs(l-rf)>.012||Math.abs(r-lf)>.012)staggered++
   if(Math.abs(l-rf)<.004&&Math.abs(r-lf)<.004)paired++
  }
  assert.ok(checks>48)
  if(speed<2)assert.ok(staggered>.65*checks,'il cane trotta anche a passo lento')
  else assert.ok(paired>.9*checks,'manca il sostegno diagonale')
 }
})

test('In curva Rex conserva l’appoggio di zampe anteriori e posteriori',()=>{
 for(const speed of [1.5,3.98]){
  const {frame}=performer('cane')
  let sliding=0,steps=0
  for(let f=0;f<=180;f++){
   const {shoes,slip,level}=frame(f/60,speed,2.1*f/60)
   if(f<60)continue
   assert.ok(level>-.135)
   assert.ok(shoes.every(p=>p.height>-.001))
   if(shoes.some(p=>p.planted))steps++
   sliding+=slip
  }
  assert.ok(steps>24)
  assert.ok(sliding<.02,'le zampe scivolano di '+sliding.toFixed(3)+' m')
 }
})
