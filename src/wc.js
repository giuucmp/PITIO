import * as T from 'three'
import {actor,add,bake,box,canvasTexture,models,prop,tube,PI,sin,cos} from './graphics.js'

const navy=0x19354a,lagoon=0x307d83,steel=0x60848c,silver=0xbbcfd6,pale=0xe6e2ce
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)

// Coordinates relative to the threshold. Only the faces bordering the
// interior need tiles. They batch into the same mesh as the fixtures.
function tiles(g,x,y,z,yaw,pitch,n,m,d){
 const wall=add(g,new T.Group(),x,y,z)
 wall.rotation.set(pitch,yaw,0,'YXZ')
 const tile=new T.PlaneGeometry(d-.009,d-.009)
 for(let row=0;row<m;row++){
  const band=pitch||row===3||row===8
  const colors=band?[0x3e7e84,0x3a7276,0x427b7d]:[0xe9e9d8,0xd4e5e1,0xdfebec]
  const materials=colors.map(color=>new T.MeshLambertMaterial({color}))
  for(let col=0;col<n;col++){
   const k=(col*col+row*3+col*row)%7
   add(wall,new T.Mesh(tile,materials[k%3]),(col-(n-1)/2)*d,(row+.5)*d,.001)
  }
 }
}
function room(){
 const g=new T.Group()
 box(g,0,1.6,-2.945,3.98,3.2,.176,steel)
 box(g,0,.022,-1.47,3.84,.034,2.78,navy)
 tiles(g,0,0,-2.855,0,0,12,10,.32)
 tiles(g,0,.04,-.13,0,-PI/2,14,10,.272)
 for(const s of [-1,1]){
  box(g,s*1.939,1.6,-1.572,.122,3.2,3.13,0xdad7be)
  box(g,s*1.879,1.6,-1.533,.016,3.2,2.87,steel)
  tiles(g,s*1.87,0,-1.465,-s*PI/2,0,9,10,.32)
  box(g,s*1.43,1.6,-.087,1.132,3.2,.172,0xdad7be)
  for(const [h,y,c] of [[.85,.45,lagoon],[.13,.094,navy],[.071,.961,steel],[.042,2.994,lagoon]]){
   box(g,s*1.43,y,c===navy?-.003:-.009,1.132,h,.028,c)
   box(g,s*(c===navy?1.99:1.985),y,-1.578,.032,h,3.127,c)
  }
  box(g,s*.874,1.171,-.073,.115,2.342,.183,navy)
  box(g,s*.941,1.165,.019,.027,2.33,.034,steel)
  for(const y of [.23,1.28,2.14]){
   const pin=tube(g,s*.874,y,.024,.016,.026,silver,.016,6)
   pin.rotation.x=PI/2
  }
  box(g,s*1.325,1.428,.015,.165,.303,.054,silver)
  box(g,s*1.325,1.428,.048,.077,.201,.026,navy)
 }
 box(g,0,2.751,-.086,1.81,.889,.171,0xddd8bf)
 box(g,0,2.995,-.011,1.81,.042,.023,lagoon)
 box(g,0,2.311,-.064,1.93,.146,.19,navy)
 box(g,0,.017,-.114,1.73,.033,.23,silver)
 box(g,0,2.575,-2.51,1.29,.164,.434,steel)
 box(g,0,2.474,-2.504,1.205,.052,.326,0xd3ffef,false)
 box(g,0,2.626,.016,1.074,.47,.093,navy)
 prop(g,'sanitari')
 for(let j=0;j<2;j++)box(g,.066,2.539+j*.076,-2.27,1.18,.025,.023,silver)
 bake(g)
 g.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
 return g
}
function door(){
 const g=new T.Group()
 box(g,.823,1.125,0,1.644,2.215,.063,0x317782)
 for(const x of [.046,1.604])box(g,x,1.129,.034,.044,2.2,.022,0x619c9e)
 for(const y of [.051,2.192])box(g,.824,y,.034,1.59,.044,.022,0x619c9e)
 box(g,.825,.371,.038,.904,.405,.045,navy)
 for(let j=0;j<5;j++)box(g,.825,.214+j*.076,.067,.887,.031,.044,steel)
 box(g,.825,1.696,.032,1.119,.32,.052,0xfad69f)
 box(g,1.448,1.022,.039,.096,.276,.042,navy)
 box(g,1.387,1.057,.092,.211,.051,.056,silver)
 box(g,1.448,.957,.071,.037,.04,.019,silver)
 bake(g)
 g.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=true}})
 return g
}
// A single small sheet for both labels. The handle moves with the leaf.
// Restoring an old checkpoint also restores the occupied sign.
function labels(booth,leaf){
 const sheet=canvasTexture(512,384,c=>{
  c.textAlign='center';c.textBaseline='middle'
  for(const [i,text] of ['WC','OCCUPATO','LIBERO'].entries()){
   const top=i*128
   c.fillStyle=['#113147','#a83026','#196b62'][i];c.fillRect(0,top,512,128)
   c.fillStyle=i?'#fff5cf':'#f5fff7'
   c.font='900 '+(i?94:104)+'px "Barlow Condensed", sans-serif'
   c.fillText(text,256,top+62,472)
   if(!i)for(const x of [86,426]){
    c.beginPath();c.arc(x,26,13,0,2*PI);c.fill()
    c.fillRect(x-18,44,36,35);c.fillRect(x-16,65,13,50);c.fillRect(x+3,65,13,50)
    if(x===426){c.beginPath();c.moveTo(x,31);c.lineTo(x-31,88);c.lineTo(x+31,88);c.fill()}
   }
  }
 })
 const mat=new T.MeshBasicMaterial({map:sheet})
 const plaque=(parent,x,y,z,w,h,i)=>{
  const panel=new T.PlaneGeometry(w,h)
  const {uv}=panel.attributes
  for(let j=0;j<uv.count;j++)uv.setY(j,(2-i+.016+uv.getY(j)*.968)/3)
  return add(parent,new T.Mesh(panel,mat),x,y,z)
 }
 plaque(booth,0,2.627,.066,1.024,.423,0)
 const busy=plaque(leaf,.825,1.696,.062,1.068,.274,1)
 const free=plaque(leaf,.825,1.696,.062,1.068,.274,2)
 return open=>{busy.visible=!open;free.visible=open}
}

function guest(g){
 const id=models.schiferio?'schiferio':'civile'
 const man=actor(g,id,0,-1.896),parts={}
 const [body]=man.children
 const fading=[]
 man.traverse(o=>{
  if(o.name.startsWith(id+'_'))parts[o.name.slice(id.length+1)]=o
  if(o.isMesh){
   o.material=o.material.clone()
   fading.push([o,o.material.opacity,o.material.transparent])
  }
 })
 // The stage directions are a pure function of the shared clock, including
 // when the event is already underway when another player enters the cabin.
 function pose(t){
  const startled=smooth(.68,1.24,t),standing=smooth(2.05,2.85,t)
  const up=smooth(1.09,1.46,t)*(1-smooth(1.76,2.58,t))
  const jump=sin(PI*smooth(1.87,2.42,t)),run=smooth(2.59,2.98,t)
  const phase=15.4*(t-2.85),swing=sin(phase),step=swing*(.59+.41*swing*swing)*run
  const turn=smooth(6.36,6.74,t)
  const z=-1.896+.333*standing+18.163*smoothRun(t,2.85,6.55)
  man.position.set(-11.2*smoothRun(t,6.55,9.2),.041*(1-smooth(-.3,.25,z)),z)
  man.rotation.y=-PI/2*turn+.086*step
  body.position.y=-.411*(1-standing)+.012*run-.141*step*step-.037*jump
  const {busto,testa}=parts
  busto.rotation.set(-.087*startled*(1-standing)+.413*jump+.298*run,-.42*(1-startled)-.122*step,.06*up)
  testa.rotation.set(.271-.384*startled-.216*run+.074*sin(t*24)*up,
    -.668*(1-startled)+.11+.12*sin(t*6)*up+1.12*smooth(3.77,4.14,t)*(1-smooth(4.4,4.75,t)),.065*up)
  for(const [key,s] of [['L',1],['R',-1]]){
   const leg=parts['gamba'+key],knee=parts['tibia'+key]
   const arm=parts['braccio'+key],elbow=parts['avambraccio'+key]
   leg.rotation.set(-1.51*(1-standing)-.166*run+.825*s*step,0,.104*s*(1-standing))
   if(knee)knee.rotation.x=1.51*(1-standing)+run*(.132+1.11*Math.max(0,cos(phase)*s))
   arm.rotation.set(-.35*(1-standing)-1.32*up-.902*s*step,0,s*(.064+.86*up+.15*run))
   if(elbow)elbow.rotation.x=-.63*(1-standing)-.121*up-run*(1.17+.21*s*step)
  }
  const fade=smooth(8.68,9.2,t)
  for(const [obj,opacity,transparent] of fading){
   const mat=obj.material
   if((transparent||fade>0)!==mat.transparent){
    mat.transparent=transparent||fade>0
    mat.needsUpdate=true
   }
   mat.opacity=opacity*(1-fade)
  }
 }
 return t=>{
  man.visible=t!==null&&t>=0&&t<9.2
  if(man.visible)pose(t)
 }
}

// Linear speed in the corridor, with a short acceleration at the start.
function smoothRun(t,start,end){
 const x=T.MathUtils.clamp((t-start)/(end-start),0,1)
 return (x<.08?x*x/.16:x-.04)/.96
}

// A late visual punchline after the cut back to the empty room.
// With the same timestamp all clients get the same impacts, even at 15 fps.
function looseRoll(g){
 const roll=prop(g,'rotolo')
 const tail=box(g,0,0,0,.199,1,.006,pale)
 const floor=.164,drop=1.079-floor,gravity=9.81
 const first=Math.sqrt(2*drop/gravity)
 const restitution=.347
 const bounce=first*2*restitution
 const rollStart=7.198
 return t=>{
  const fall=Math.max(0,t-rollStart)
  let above=drop-.5*gravity*fall*fall
  if(fall>=first){
   const b=fall-first
   const elapsed=b<bounce?b:b-bounce
   const duration=b<bounce?bounce:bounce*restitution
   above=.5*gravity*elapsed*Math.max(0,duration-elapsed)
  }
  const elapsed=smooth(7.138,8.925,t)
  const z=-2.579+elapsed*.782
  const y=floor+above
  const wobble=smooth(6.7,7.187,t)*(1-smooth(7.21,7.73,t))
  roll.position.set(-.695,y,z)
  roll.rotation.set((z+2.579)/.123+fall*.33*(1-elapsed),0,wobble*.217*sin(t*24))
  const bend=smooth(.283,first,fall)
  const length=.31+Math.max(0,z+2.276)
  tail.rotation.x=bend*PI*.5
  tail.scale.y=length
  tail.position.set(-.695,y*(1-bend)+.051*bend-.155*(1-bend),z+.124*(1-bend)-.5*length*bend)
 }
}

export function createWC(g){
 const booth=add(g,room(),-8.8,0,-8.8)
 const leaf=add(booth,door(),-.825,0,-.076)
 const status=labels(booth,leaf),animate=guest(booth),roll=looseRoll(booth)
 function update(seconds){
  const t=seconds??-1
  leaf.rotation.y=1.642*smooth(.018,.878,t)+.065*sin(t*13.4)*smooth(.55,.88,t)*(1-smooth(.94,1.56,t))
  roll(t)
  status(t>.4)
  animate(seconds)
 }
 update(null)
 return update
}
