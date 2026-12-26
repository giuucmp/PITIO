import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {heroes,performer} from './attori-strumenti.js'

const point=new T.Vector3()

test('Frenata e passo furtivo conservano il contatto della scarpa che porta il peso',()=>{
 for(const id of heroes)for(const fps of [24,60])for(const next of [0,1.48]){
  const {frame}=performer(id)
  let slide=0,plants=0
  for(let i=0;i<=fps*2;i++){
   const second=i>fps
   const {slip,shoes}=frame(i/fps,second?next:3.72,0,second&&next>0)
   if(!second)continue
   slide+=slip
   if(shoes.some(s=>s.planted))plants++
   assert.ok(Math.min(...shoes.map(s=>s.height))>-.001,id+' sotto il pavimento')
   if(i===fps*2&&!next)assert.ok(shoes.every(s=>s.planted),id+' resta in equilibrio su un piede')
  }
  assert.ok(plants>fps/3,id+' senza appoggio')
  assert.ok(slide<.015,id+' si trascina per '+slide.toFixed(3)+' m a '+fps+' Hz')
 }
})

test('Girandosi sul posto i due piedi si riposizionano a turno',()=>{
 const {frame}=performer('giuseppe')
 const lift=[0,0]
 let slide=0
 for(let i=0;i<=120;i++){
  const yaw=Math.min(1,i/60)*Math.PI/2
  const {shoes,slip}=frame(i/60,0,yaw)
  assert.ok(shoes.some(s=>s.planted),'nessuna scarpa di sostegno')
  for(const [j,shoe] of shoes.entries())lift[j]=Math.max(lift[j],shoe.height)
  slide+=slip
  if(i===120){
   assert.ok(shoes.every(s=>s.planted))
   assert.ok(shoes[0].z<-.06&&shoes[1].z>.06,'l’appoggio non segue la nuova direzione')
  }
 }
 assert.ok(lift.every(v=>v>.024),'entrambe le scarpe devono staccarsi a turno')
 assert.ok(slide<.01,'passo trascinato nella rotazione di 90 gradi')
})

test('In curva l’appoggio è solidale col ponte e il piede libero avanza',()=>{
 const {frame}=performer('kate')
 let slide=0,plants=0,peak=0
 for(let i=0;i<=120;i++){
  const {shoes,slip}=frame(i/60,3.72,2.7*i/60)
  if(i<30)continue
  slide+=slip
  if(shoes.some(s=>s.planted))plants++
  peak=Math.max(peak,...shoes.map(s=>s.height))
 }
 assert.ok(plants>25&&peak>.12)
 assert.ok(slide<.025,'scivolamento in curva di '+slide.toFixed(3)+' m')
})

test('Il peso passa sopra la gamba di sostegno e non sposta il piede a terra',()=>{
 for(const id of heroes){
  const {frame}=performer(id)
  const sway=[0,0]
  for(let i=0;i<=120;i++){
   const {shoes,slip,sway:x}=frame(i/60,1.48)
   if(i<30)continue
   assert.ok(slip<.002)
   for(const [j,shoe] of shoes.entries())if(shoe.planted)sway[j]=Math.max(sway[j],j?-x:x)
  }
  assert.ok(sway.every(v=>v>.015&&v<.05),id+' privo di trasferimento laterale del peso')
 }
})

test('Nel dietrofront le scarpe non si sovrappongono e il corpo accompagna lo sguardo',()=>{
 for(const id of ['giuseppe','barbara','miky','kate','carabiniere'])for(const speed of [0,3.72]){
  const {frame,person,joint}=performer(id)
  const head=joint('testa'),hips=person.children[0]
  let prevHead,prevHips,minGap=Infinity,maxTurn=0
  for(let i=0;i<=150;i++){
   const yaw=i>60?Math.PI:0
   const {shoes:[a,b]}=frame(i/60,speed,yaw)
   minGap=Math.min(minGap,Math.hypot(a.x-b.x,a.z-b.z))
   const neck=head.getWorldQuaternion(new T.Quaternion())
   const body=hips.getWorldQuaternion(new T.Quaternion())
   if(i>60)maxTurn=Math.max(maxTurn,prevHead.angleTo(neck),prevHips.angleTo(body))
   prevHead=neck;prevHips=body
   if(i===150){
    assert.ok(head.getWorldDirection(point).z<-.9,'il viso è rimasto indietro')
    assert.ok(hips.getWorldDirection(point).z<-.9,'il bacino è rimasto indietro')
   }
  }
  assert.ok(minGap>.118,id+' accavalla le gambe, distanza '+minGap.toFixed(3))
  assert.ok(maxTurn<.315,id+' scatta di '+maxTurn.toFixed(3)+' radianti in un fotogramma')
 }
})

test('All’avvio la prima gamba non scatta in alto più velocemente del passo di corsa',()=>{
 for(const id of heroes){
  const {frame}=performer(id)
  let last
  for(let i=0;i<60;i++){
   const {shoes}=frame(i/60,i<15?0:3.72)
   if(last)for(const [j,shoe] of shoes.entries()){
    const dy=shoe.height-last[j].height
    assert.ok(dy<.042,id+' alza la scarpa di '+dy.toFixed(3)+' m in un fotogramma')
   }
   last=shoes
  }
 }
})

test('Nelle inversioni consecutive la scarpa in recupero aggira quella in appoggio',()=>{
 for(const id of heroes)for(const fps of [20,30,60]){
  const {frame}=performer(id)
  let yaw=0,path=0,speed=0,last,peak=0,gap=Infinity,sliding=0
  for(let i=0;i<fps*10;i++){
   if(i%(fps*.8)===0){
    const u=i/(fps*.8)
    speed=u%5===3?0:u%7===2?1.48:3.72
    path+=Math.PI*(u%3===0?1:u%3===1?-.61:.76)
   }
   const turn=path-yaw
   yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-19/fps))
   const {shoes,slip}=frame(i/fps,speed,path,speed===1.48,0,yaw)
   const [l,r]=shoes
   gap=Math.min(gap,Math.hypot(l.x-r.x,l.z-r.z))
   sliding=Math.max(sliding,slip)
   if(last)for(const [j,shoe] of shoes.entries()){
    peak=Math.max(peak,fps*Math.hypot(shoe.x-last[j].x,shoe.z-last[j].z))
   }
   last=shoes
  }
  const label=id+' a '+fps+' Hz'
  assert.ok(gap>.111,label+' caviglie a '+gap.toFixed(3)+' m')
  assert.ok(sliding<.035,label+' appoggio trascinato di '+sliding.toFixed(3)+' m')
  assert.ok(peak<11.7,label+' scatto di '+peak.toFixed(2)+' m/s')
 }
})

test('La spalla arretra quando avanza la gamba dello stesso lato',()=>{
 const p=new T.Vector3()
 for(const id of heroes)for(const speed of [1.48,3.72]){
  const {frame,joint}=performer(id)
  const z=name=>joint(name).getWorldPosition(p).z
  let counter=0,samples=0
  for(let i=0;i<120;i++){
   frame(i/60,speed)
   const shift=z('piedeL')-z('piedeR')
   if(i<30||Math.abs(shift)<.25)continue
   counter+=Math.sign(shift)*(z('braccioR')-z('braccioL'))
   samples++
  }
  assert.ok(samples>20&&counter/samples>.013,id+' muove gamba e spalla in parallelo')
 }
})
