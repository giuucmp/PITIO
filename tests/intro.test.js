import test from 'node:test'
import assert from 'node:assert/strict'
import {lines,speakers} from '../src/intro.js'
import {cartX,brick,fragment,opened,impact,release,deck,at,grip,mouth} from '../src/director.js'

test('Il montaggio rispetta le dodici battute e le voci del prologo',()=>{
 assert.deepEqual(lines.map(l=>l[0]),[0,5,10,15,20,24,30,34,39,44,49,54])
 assert.deepEqual(lines.map(l=>l[1]),['capitano','barbara','miky','kate','giuseppe','carabiniere','barbara','carabiniere','carabiniere','miky','kate','giuseppe'])
 assert(lines.every(([,id,line])=>speakers[id]&&line.length>15))
 assert.match(lines.at(-1)[2],/almeno otto/)
})

test('Valigia chiusa, apertura, presa, sollevamento e urto avvengono in ordine',()=>{
 assert.equal(opened(28),0)
 assert(opened(38.6)>Math.PI/2)
 assert.equal(grip(38),0)
 assert.equal(grip(40),1)
 assert.equal(grip(43.6),0)
 assert(brick(40.9).y>brick(38).y+.5)
 assert.equal(opened(43),0)
 assert.equal(brick(impact).y,deck)
 assert(brick(impact-.05).y>deck)
 assert(Math.abs(brick(impact-.00001).y-deck)<.001)
 assert.equal(cartX(22),cartX(impact))
 assert(cartX(54)>18)
})

test('I quindici frammenti sono già nel panetto e rimangono tutti sul set',()=>{
 const grid=new Set(),landed=new Set()
 for(let i=0;i<15;i++){
  const origin=fragment(42,i),end=fragment(54,i)
  grid.add([origin.x,origin.z].join())
  assert.equal(origin.y,brick(42).y)
  assert.equal(end.y,0)
  assert.deepEqual(end,fragment(60,i))
  assert(end.x<cartX(54))
  landed.add([end.x.toFixed(1),end.z.toFixed(1)].join())
  assert(release(i)>impact&&release(i)<53.2)
  if(i)assert(release(i)>release(i-1))
 }
 assert.equal(grid.size,15)
 assert.equal(landed.size,15)
})

test('Cadute continue, senza compenetrazione del suolo e senza dipendere dagli fps',()=>{
 for(let i=0;i<15;i++){
  let last=fragment(36,i)
  for(let f=1;f<=19*120;f++){
   const t=36+f/120,p=fragment(t,i)
   assert(p.y>=0&&Number.isFinite(p.x+p.y+p.z+p.yaw+p.spin))
   assert(Math.hypot(last.x-p.x,last.y-p.y,last.z-p.z)<.06)
   last=p
  }
  const f=fragment(release(i)+.25,i)
  fragment(5,i)
  assert.deepEqual(fragment(release(i)+.25,i),f)
 }
 assert.equal(at(-1,0,1),0)
 assert.equal(at(2,0,1),1)
})

test('La mandibola si ferma nelle pause e a fine battuta',()=>{
 assert.equal(mouth(0,1.4),0)
 for(let i=1;i<lines.length;i++){
  const length=(lines[i+1]?.[0]??60)-lines[i][0]
  assert.equal(mouth(i,-.3),0)
  assert.equal(mouth(i,length-.05),0)
  const sample=Array.from({length:Math.round(length*60)},(_,j)=>mouth(i,j/60))
  assert(sample.every(x=>x>=0&&x<=1))
  assert(Math.max(...sample)>.6)
 }
 // Giuseppe fa una pausa dopo aver chiamato Kate.
 assert(mouth(4,.18)>.6)
 assert.equal(mouth(4,.65),0)
})
