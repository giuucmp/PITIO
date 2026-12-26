import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {arrangeClientSigns,clientSign} from '../src/market-signs.js'
import {partyMarkers} from '../src/markers.js'

// Usiamo sprite, camera e testi reali. Qui basta conservare i testi
// consegnati al canvas, il confronto dei pixel è in cartelli-edge.mjs.
function canvas(){
 const labels=[]
 const noop=()=>{}
 const image={labels,getContext:()=>context}
 const context={canvas:image,setTransform:noop,clearRect:()=>{labels.length=0},
  fillText:text=>labels.push(text),fillRect:noop,beginPath:noop,moveTo:noop,
  lineTo:noop,closePath:noop,arc:noop,fill:noop,stroke:noop,
  createRadialGradient:()=>({addColorStop:noop})}
 return image
}
const clients=['Salvo Loco','Sergio','La chiwawa','Pepè','Il Nano','Il custanchiolo']
function square(t,aspect=844/390){
 const doc=globalThis.document
 globalThis.document={createElement:canvas}
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document})
 const camera=new T.PerspectiveCamera(54,aspect,.055,900)
 camera.position.y=2
 camera.updateMatrixWorld()
 const groups=[]
 function buyer(label,z,offer,distance,active=false){
  const group=new T.Group(),mark=new T.Sprite()
  group.position.z=z
  group.add(mark);group.buyer=true
  groups.push(group)
  const draw=clientSign({label,x:0,z,id:'b'+clients.indexOf(label)},1)
  function show(x=0,y=0){
   mark.visible=true
   mark.position.set(0,2.3,0)
   draw(mark,camera,distance,active,offer)
   // Posizione finale dopo la composizione dei pulsanti touch.
   mark.position.set(x,2+y,0)
  }
  show()
  return {mark,group,show}
 }
 return {camera,groups,buyer}
}

function box(mark,camera){
 const v=mark.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse)
 const w=mark.scale.x/-v.z,h=mark.scale.y/-v.z
 const x=v.x/-v.z-w*mark.center.x,y=v.y/-v.z-h*mark.center.y
 return {left:x,right:x+w,bottom:y,top:y+h}
}
function separate(a,b,camera){
 const x=box(a,camera),y=box(b,camera)
 assert.ok(x.left>=y.right||x.right<=y.left||x.top<=y.bottom||x.bottom>=y.top,'le due scritte si coprono')
}

const order={bonus:20,request:{hero:'giuseppe',extra:11}}
test('Il nome più lungo conserva prezzo, bonus, attesa e le dimensioni degli altri cartelli',t=>{
 const {buyer}=square(t,320/568)
 for(const [offer,labels] of [
  [{floor:66},['Il custanchiolo · 66 G']],
  [{wait:80},['Il custanchiolo · 80 s']],
  [order,['Il custanchiolo +20 G','GIUSEPPE +11 G']],
 ]){
  const {mark}=buyer('Il custanchiolo',-5,offer,1.4,true)
  const short=buyer('Pepè',-5,offer,1.4,true)
  assert.deepEqual(mark.material.map.image.labels,labels)
  assert.deepEqual(mark.scale,short.mark.scale)
  assert.deepEqual(mark.position,short.mark.position)
 }
})
for(const aspect of [844/390,390/844])for(const reverse of [false,true]){
 test('Sergio e Il Nano allineati, '+(aspect<1?'verticale':'orizzontale')+', ordine '+(reverse?'inverso':'normale'),t=>{
  const {camera,groups,buyer}=square(t,aspect)
  const sergio=buyer('Sergio',-28,order,25)
  const nano=buyer('Il Nano',-4,{floor:33},1.6,true)
  if(reverse)groups.reverse()
  const cards=[sergio,nano].map(({mark})=>[mark.material.map,mark.material.map.version])
  const position=nano.mark.position.clone(),scale=nano.mark.scale.clone()
  for(let i=0;i<80;i++){
   nano.show();sergio.show(0,.026*Math.sin(i/9))
   arrangeClientSigns(groups,camera)
   assert.ok(sergio.mark.visible&&nano.mark.visible)
   separate(nano.mark,sergio.mark,camera)
   assert.deepEqual(nano.mark.position,position)
   assert.deepEqual(nano.mark.scale,scale)
   assert.equal(nano.mark.center.y,.5)
  }
  assert.deepEqual(nano.mark.material.map.image.labels,['IL NANO · 33 G'])
  assert.deepEqual(sergio.mark.material.map.image.labels,['SERGIO +20 G','GIUSEPPE +11 G'])
  for(const [i,{mark}] of [sergio,nano].entries()){
   assert.equal(mark.material.map,cards[i][0])
   assert.equal(mark.material.map.version,cards[i][1],'il movimento ha richiesto una nuova texture')
  }
  nano.group.visible=false
  arrangeClientSigns(groups,camera)
  assert.equal(sergio.mark.center.y,.5,'il contratto resta spostato dopo il passaggio')
 })
}

test('Un listino vicino prevale senza selezione e la moneta torna quando è libera',t=>{
 const {camera,groups,buyer}=square(t)
 const far=buyer('Sergio',-23,{floor:34},20)
 const near=buyer('La chiwawa',-6,{floor:25},3.4)
 arrangeClientSigns(groups,camera)
 assert.ok(near.mark.visible&&!far.mark.visible)
 far.show(8)
 arrangeClientSigns(groups,camera)
 assert.ok(near.mark.visible&&far.mark.visible)
 separate(near.mark,far.mark,camera)
})

test('Sei cartelli in movimento, entrata e uscita dai due formati',t=>{
 const {camera,groups,buyer}=square(t)
 const items=clients.map((name,i)=>
  buyer(name,-(4+3*i),i===1?order:{floor:33+i},i===5?9:1+i,!i))
 const maps=items.map(o=>o.mark.material.map)
 for(let i=0;i<360;i++){
  camera.aspect=i%120<60?390/844:844/390
  camera.updateProjectionMatrix()
  for(const [k,item] of items.entries()){
   const span=-item.group.position.z
   item.show(Math.sin(.042*i+k)*span*.145,Math.sin(.067*i+.75*k)*span*.029)
  }
  arrangeClientSigns(groups,camera)
  assert.ok(items[0].mark.visible)
  assert.equal(items[0].mark.center.y,.5)
  for(const [index,{mark}] of items.entries()){
   assert.equal(mark.material.map,maps[index])
   if(!mark.visible)continue
   for(let j=0;j<index;j++)if(items[j].mark.visible)separate(mark,items[j].mark,camera)
  }
 }
})

for(const [kind,name] of [['danger','Pericolo'],['help','Aiuto'],['held','Compagno fermato']]){
 test('La segnalazione '+name+' resta visibile sopra i nomi in piazza',t=>{
  const {camera,groups,buyer}=square(t,390/844)
  const near=buyer('Il Nano',-4,{floor:33},1.5,true)
  buyer('Sergio',-22,order,20)
  const scene=new T.Scene(),team=partyMarkers(scene)
  const game={net:true,player:{level:3,x:0,z:0},occupied:()=>true}
  if(kind!=='held')game.ping={kind,x:0,z:-5,level:3,expires:5}
  team.frame(game,camera,1)
  if(kind==='held')team.hero({visible:true},{id:'miky',x:0,z:-5,held:4})
  const urgent=team.labels[0]
  urgent.position.y=2
  arrangeClientSigns(groups,camera,team.labels)
  assert.ok(urgent.visible&&near.mark.visible)
  separate(urgent,near.mark,camera)
  assert.equal(near.mark.center.y,.5)
  team.frame(game,camera,1.1,true)
  assert.ok(!urgent.visible)
  assert.equal(team.labels.length,0)
 })
}
