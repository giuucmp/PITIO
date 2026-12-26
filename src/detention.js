import * as T from 'three'
import {actor,add,bake,box,canvasTexture,glow,tube,V,PI,sin,cos} from './graphics.js'
import {grain} from './setdressing.js'
import {shadows} from './video.js'

const ids=['giuseppe','barbara','miky','kate']
const sides=[-1,1]
const pitch=.294,gateZ=.82,eye=4.62
const steel=0x46525b,edge=0x98a4a0,iron=0x242c32,oxide=0x824a32
const clamp=u=>Math.max(0,Math.min(1,u))
const ease=u=>{u=clamp(u);return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u

// Cemento, intonaco a due tinte e piastrelle. Una tessitura ripetibile
// per il pavimento e una per i muri, con gli aloni sotto i giunti.
function masonry(floor){
 let seed=2178
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const map=canvasTexture(512,512,c=>{
  function rect(x,y,w,h,tint){
   c.fillStyle=tint;c.fillRect(x,y,w,h)
  }
  if(floor){
   rect(0,0,512,512,'#303a3e')
   for(let j=0;j<8;j++)for(let i=0;i<8;i++){
    const x=i*64,y=j*64,q=93+Math.floor(rnd()*17)
    rect(x+1,y+1,63,63,'rgb('+q+','+(q+7)+','+(q+9)+')')
    rect(x+1,y+1,63,1,'#bcc7b8aa')
    rect(x+1,y+1,1,63,'#adb5a999')
    rect(x+2,y+63,62,1,'#19232477')
   }
  }else{
   rect(0,0,512,512,'#aba896')
   rect(0,273,512,239,'#537577')
   rect(0,270,512,5,'#234750')
   rect(0,278,512,2,'#b7b589')
   rect(0,486,512,26,'#2d363d')
   rect(0,486,512,2,'#789393')
   for(let i=0;i<480;i++){
    const x=rnd()*512,y=rnd()*512,w=1+rnd()*16,h=5+rnd()**3*157
    const stain=c.createLinearGradient(0,y,0,y+h)
    stain.addColorStop(0,'rgba(49,39,14,'+(.03+rnd()*.14)+')')
    stain.addColorStop(1,'#41220900')
    rect(x,y,w,h,stain)
   }
   for(let i=0;i<84;i++){
    const x=rnd()*512,y=273+rnd()**2*213,r=.8+rnd()**4*9
    for(let k=0;k<12;k++)rect(x+rnd()*r,y+rnd()*r,rnd()*r,rnd()*r*.56,'#c4b39772')
   }
   const grime=c.createLinearGradient(0,0,0,512)
   for(const [k,v] of [[0,'#1c2838cc'],[.23,'#11212b00'],[.7,'#16202a00'],[1,'#0e1e26d6']])grime.addColorStop(k,v)
   rect(0,0,512,512,grime)
  }
  for(let i=0;i<2300;i++){
   const x=rnd()*512,y=rnd()*512
   rect(x,y,1+rnd()**3*8,.6+rnd()*2,rnd()>.58?'#080f1447':'#ead9b535')
  }
  const pixels=c.getImageData(0,0,512,512),d=pixels.data
  for(let p=0;p<d.length;p+=4){
   const v=(rnd()+rnd()-1)*25
   d[p]+=v;d[p+1]+=v;d[p+2]+=v
  }
  c.putImageData(pixels,0,0)
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=2
 return new T.MeshLambertMaterial({map})
}

// Le parti statiche condividono la stessa mappa d'acciaio, in coordinate
// metriche. Grata e chiavistello restano due corpi indipendenti.
function finish(group,kind='steel'){
 bake(group)
 for(const mesh of group.children){
  if(!mesh.isMesh||mesh.material.isMeshBasicMaterial)continue
  const geo=mesh.geometry,{position:p,normal:n}=geo.attributes
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++){
   const u=Math.abs(n.getX(i))>.61?p.getZ(i):p.getX(i)
   const v=Math.abs(n.getY(i))>.61?p.getZ(i):p.getY(i)
   uv.setXY(i,u*1.6,v*1.6)
  }
  geo.setAttribute('uv',uv)
  mesh.material.map=grain(kind)
  mesh.castShadow=mesh.receiveShadow=true
 }
 return group
}

function cell(scene){
 const wall=masonry(false),floor=masonry(true)
 function slab(x,y,z,w,h,d,m=wall){
  const geo=new T.BoxGeometry(w,h,d)
  const {uv,normal}=geo.attributes
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i)*(Math.abs(normal.getX(i))>.5?d:w)/3.2
   const v=uv.getY(i)*(Math.abs(normal.getY(i))>.5?d:h)/3.2
   uv.setXY(i,u,v+y/3.2-h/6.4)
  }
  const o=add(scene,new T.Mesh(geo,m),x,y,z)
  o.castShadow=o.receiveShadow=true
 }
 slab(0,-.08,.7,12,.16,8,floor)
 slab(0,3.28,.7,12,.16,8,floor)
 for(const s of sides){
  slab(s*2.52,1.6,-1.099,.18,3.2,3.514)
  slab(s*3.86,1.6,.69,4.92,3.2,.23)
 }
 const rear=-2.76
 for(const s of sides)slab(s*1.815,1.6,rear,1.47,3.2,.18)
 slab(0,.82,rear,2.16,1.64,.18)
 slab(0,2.96,rear,2.16,.48,.18)
 const metal=add(scene,new T.Group())
 const lightWell=canvasTexture(256,128,c=>{
  const sky=c.createLinearGradient(0,0,0,128)
  sky.addColorStop(0,'#356ca5');sky.addColorStop(.82,'#b9edff');sky.addColorStop(1,'#ceeef2')
  c.fillStyle=sky;c.fillRect(0,0,256,128)
  c.fillStyle='#57718a'
  for(let j=0;j<19;j++)c.fillRect(j*14,94+sin(j*3.4)*12,16,50)
 })
 add(scene,new T.Mesh(new T.PlaneGeometry(3.2,1.69),new T.MeshBasicMaterial({map:lightWell})),0,2.21,rear-.22)
 box(metal,0,1.632,rear+.08,2.33,.096,.44,0x939789)
 for(const s of sides)box(metal,s*1.065,2.18,rear+.08,.087,1.12,.14,steel)
 for(let i=-4;i<=4;i++)tube(metal,i*.218,2.18,rear+.04,.018,1.1,iron,.018,6)
 for(const y of [1.73,2.37,2.67])box(metal,0,y,rear+.04,2.15,.048,.042,steel)
 // Letti a castello, coperta ripiegata, tubi e lavabo smaltato.
 const blankets=add(scene,new T.Group())
 for(const z of [-2.26,-.32])for(const x of [-2.25,-1.45])tube(metal,x,.915,z,.028,1.83,edge)
 for(const y of [.365,1.372]){
  box(metal,-1.85,y,-1.29,.87,.084,2.04,steel)
  box(blankets,-1.85,y+.114,-1.29,.82,.16,1.98,0xb7b19e)
  box(blankets,-1.85,y+.179,-1.04,.855,.091,1.46,0x4a6978)
  box(blankets,-1.85,y+.224,-1.52,.855,.061,.17,0xa6a486)
  box(blankets,-1.85,y+.247,-2.047,.62,.121,.342,0xd4cab2)
  for(const z of [-2.26,-.32])box(metal,-1.85,y+.41,z,.805,.045,.045,edge)
 }
 for(let i=0;i<6;i++)box(metal,-1.42,.302+.224*i,-.56,.052,.025,.44,edge)
 tube(metal,-1.42,.918,-.785,.021,1.79,edge)
 box(metal,1.79,.766,-2.401,.672,.151,.426,0xcecec0)
 box(metal,1.79,.82,-2.41,.701,.085,.462,0xe6e1d6)
 tube(metal,1.79,.371,-2.41,.079,.646,steel)
 tube(metal,1.79,.947,-2.55,.031,.18,edge)
 box(metal,1.79,1.034,-2.49,.06,.047,.18,edge)
 box(metal,1.79,1.555,-2.637,.63,.8,.037,steel)
 box(metal,1.79,1.555,-2.609,.58,.75,.03,0x9aaab0)
 for(const side of sides){
  const x=side*1.62
  for(const dx of [0,.101]){
   tube(metal,x+dx,1.6,.905,.036,3.2,steel)
   for(let j=0;j<4;j++)tube(metal,x+dx,j*.83+.37,.905,.048,.066,edge)
  }
  for(let i=0;i<3;i++){
   const y=2.83+i*.087
   box(metal,side*3.12,y,.902,3.11,.052,.064,steel)
  }
  box(metal,side*3.47,.128,.868,4.16,.195,.122,iron)
 }
 // Una seconda porta rimane sul bordo sinistro nei campi larghi.
 box(metal,-2.756,1.194,.831,1.36,2.388,.071,iron)
 box(metal,-2.756,1.151,.887,1.232,2.29,.069,0x405e60)
 box(metal,-2.756,1.786,.955,.893,.571,.135,steel)
 box(metal,-2.756,1.786,1.024,.802,.483,.006,0x111823)
 for(let i=0;i<5;i++)box(metal,-3.024+i*.134,1.79,1.058,.026,.478,.045,edge)
 for(let i=0;i<8;i++)box(metal,-2.757,.323+i*.052,.931,.721,.021,.027,iron)
 for(const y of [.219,1.072,2.128])tube(metal,-3.374,y,.958,.053,.212,steel)
 box(metal,-2.269,1.136,.986,.165,.247,.111,steel)
 box(metal,-2.332,1.166,1.063,.192,.061,.099,edge)
 for(const z of [1.22,2.52,3.85])box(metal,0,3.064,z,11,.24,.14,steel)
 for(const z of [1.86,2.01,2.16])box(metal,0,3.042,z,11,.084,.085,edge)
 finish(metal)
 finish(blankets,'cloth')
}

function plaque(scene){
 const map=canvasTexture(768,112,(c,w,h)=>{
  const lacquer=c.createLinearGradient(0,0,w,h)
  lacquer.addColorStop(0,'#162a36');lacquer.addColorStop(.57,'#334d52');lacquer.addColorStop(1,'#101e2c')
  c.fillStyle=lacquer;c.fillRect(0,0,w,h)
  c.lineWidth=3;c.strokeStyle='#c9b991';c.strokeRect(7,7,w-14,h-14)
  c.fillStyle='#241e16';c.font='700 75px "Barlow Condensed",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  const text='PETRUSA  •  AGRIGENTO'
  c.fillText(text,w/2+1,h/2+1,w-80)
  c.fillStyle='#f1dcb8';c.fillText(text,w/2,h/2-2,w-80)
  for(const x of [24,w-24])for(const y of [25,h-25]){
   c.fillStyle='#d3c7a8';c.beginPath();c.arc(x,y,6,0,2*PI);c.fill()
   c.fillStyle='#382a22';c.fillRect(x-4,y-1,8,2)
  }
  for(let i=0;i<740;i++){
   c.fillStyle=i%2?'#18202835':'#ffce8b40'
   c.fillRect((i*7649)%w,(i*4027)%h,1+i%4,1)
  }
 })
 const label=add(scene,new T.Mesh(new T.PlaneGeometry(1.9,.277),new T.MeshBasicMaterial({map})),0,2.365,1.044)
 label.name='Petrusa'
}

function gate(scene){
 const frame=add(scene,new T.Group())
 const lamps=[]
 const red=new T.MeshBasicMaterial({color:0xb33820})
 for(const s of sides){
  const x=s*1.347
  box(frame,x,1.109,.832,.138,2.218,.241,iron)
  box(frame,x+s*.043,1.109,.956,.104,2.218,.057,steel)
  for(let j=0;j<6;j++){
   const y=.193+j*.36
   box(frame,x+s*.047,y,.991,.04,.034,.027,edge)
   box(frame,x+s*.047,y-.022,.986,.051,.011,.021,oxide)
  }
  box(frame,x,.348,.975,.201,.163,.126,iron)
  box(frame,x,.348,1.023,.166,.094,.069,edge)
  const lampX=s*1.155
  for(const [z,r,col] of [[1.033,.103,steel],[1.062,.081,iron],[1.092,.057,0x872513]]){
   const rim=tube(frame,lampX,2.36,z,r,.038,col,r,12)
   rim.rotation.x=PI*.5
  }
  const bulb=tube(scene,lampX,2.36,1.115,.051,.022,0xd64417,.051,12)
  bulb.rotation.x=PI*.5
  bulb.material=red
  const halo=glow(scene,lampX,2.36,1.157,0xff3d19,.52)
  halo.material=halo.material.clone()
  lamps.push(halo)
 }
 box(frame,0,2.701,.73,2.96,1.002,.314,steel)
 box(frame,0,2.314,.893,2.96,.417,.235,iron)
 box(frame,0,2.14,.984,2.88,.047,.121,edge)
 box(frame,0,2.571,.988,2.93,.062,.109,steel)
 box(frame,0,2.36,1.024,1.956,.314,.03,oxide)
 // Plafoniera protetta sul corridoio.
 box(frame,0,2.794,1.057,1.46,.22,.21,iron)
 box(frame,0,2.772,1.188,1.35,.116,.061,0xffddb1,false)
 for(let i=-6;i<=6;i++)box(frame,i*.104,2.78,1.231,.012,.162,.024,steel)
 for(const s of sides)box(frame,s*.702,2.78,1.161,.077,.194,.176,steel)
 finish(frame)
 glow(scene,0,2.774,1.272,0xff9348,.72).scale.set(2.17,.71,1)
 plaque(scene)
 const grille=add(scene,new T.Group())
 grille.name='Grata'
 for(let i=-4;i<4;i++){
  const x=(i+.5)*pitch
  tube(grille,x,1.17,gateZ,.02,2.2,0x65727a,.02,8)
  for(const y of [.181,.343,2.084])tube(grille,x,y,gateZ,.029,.052,edge,.029,8)
 }
 for(const s of sides){
  box(grille,s*1.238,1.17,gateZ,.061,2.247,.085,steel)
  box(grille,s*1.23,.246,gateZ+.063,.124,.456,.027,iron)
 }
 box(grille,0,.089,gateZ,2.54,.168,.104,steel)
 box(grille,0,.17,gateZ+.027,2.543,.017,.089,edge)
 box(grille,0,.331,gateZ,2.538,.048,.052,steel)
 box(grille,0,2.093,gateZ,2.538,.071,.089,steel)
 box(grille,0,.011,gateZ+.043,2.542,.021,.081,iron)
 for(let i=-14;i<=14;i++){
  const x=i*.079
  box(grille,x,.09,gateZ+.056,.04,.099,.009,0xb38144).rotation.z=-.49
 }
 finish(grille)
 const grate=grille.children[0]
 grate.material=new T.MeshPhongMaterial({map:grate.material.map,vertexColors:true,shininess:23,specular:0x92847c})
 const bolts=add(scene,new T.Group())
 bolts.name='Fermi'
 for(const s of sides)box(bolts,s*1.42,.342,gateZ+.119,.41,.057,.058,0xae967c)
 finish(bolts)
 return t=>{
  const u=t-.5
  // La discesa inizia già in campo. Anche al primo fotogramma il bordo
  // e i traversi mobili restano sotto i menti. Impatto a 500 ms.
  grille.position.y=u<0?1.044*(1-(2*t)**2):u<.123?.033*sin(u*PI/.123):u<.198?.008*sin((u-.123)*PI/.075):0
  bolts.scale.x=1.169-.169*ease((u-.059)/.081)
  const on=ease((t-.615)/.036)
  red.color.setRGB(.083+on*.89,.027+.026*on,.005)
  for(const lamp of lamps)lamp.material.opacity=on*(.641+.328*Math.exp(-Math.max(0,t-.65)*4))
 }
}

// Punto di ciascun polso rispetto allo sterno. Il gomito rimane all'esterno.
function arm(joint,side){
 const s=side==='L'?1:-1
 const upper=joint('braccio'+side),lower=joint('avambraccio'+side)
 const elbow=lower.position.clone(),wrist=V(s*.024,-.301,.089)
 const a=elbow.length(),b=wrist.length(),axis=V(),pole=V()
 elbow.normalize();wrist.normalize()
 const inv=new T.Quaternion()
 return (x,y,z)=>{
  axis.set(x,y,z).sub(upper.position)
  const d=Math.min(a+b-.001,Math.max(Math.abs(a-b)+.001,axis.length()))
  axis.normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  pole.set(s*.67,-1,-.38)
  pole.addScaledVector(axis,-axis.dot(pole)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along)))
   .addScaledVector(axis,along)
  axis.multiplyScalar(d).sub(pole).normalize()
  upper.quaternion.setFromUnitVectors(elbow,pole.normalize())
  axis.applyQuaternion(inv.copy(upper.quaternion).invert())
  lower.quaternion.setFromUnitVectors(wrist,axis)
 }
}

function prisoner(scene,id){
 const root=actor(scene,id,0,0)
 const joint=p=>root.getObjectByName(id+'_'+p)
 const head=joint('testa'),chest=joint('busto')
 // Nel modello di Giuseppe la mano è unita al telefono, in quello di
 // Kate il polso è già piegato sotto il vassoio. Usiamo l'avambraccio
 // libero specchiato, sullo stesso gomito e senza toccare il GLB.
 for(const [prop,held,free] of [['ulefone','R','L'],['vassoio','L','R']])if(joint(prop)){
  joint(prop).visible=false
  const empty=joint('avambraccio'+held)
  empty.geometry=joint('avambraccio'+free).geometry
  empty.scale.x=-1
 }
 const left=arm(joint,'L'),right=arm(joint,'R')
 root.name='Petrusa_'+id
 const depth=[-.67,-.27,.234,-.84],yaw=[.21,.094,-.054,-.24]
 return (t,i)=>{
  // La leggera diagonale della fila lascia il personaggio attivo in primo
  // piano. Ogni viso rimane nel mezzo di due aste anche con il capo chino.
  const z=depth[i],angle=yaw[i]
  const x=(i*2-3)*pitch*(eye-z-.1)/(eye-gateZ)-.092*sin(angle)
  root.position.set(x,0,z)
  root.rotation.y=angle
  root.pose(t+i*1.327,false)
  const shock=t-.5-i*.029
  const flinch=shock<=0?0:Math.exp(-shock*8)*sin(shock*22)
  const bow=ease((t-.495-i*.092)/.876)
  const sigh=sin(t*1.46+i*3.15)
  chest.rotation.x+=.028+bow*(i===2?.093:.06)-flinch*.143
  chest.rotation.y*=.4
  chest.rotation.z+=.021*flinch
  head.rotation.x+=.014+.213*bow+.034*sigh-.119*flinch-.086*ease((t-4)/1.8)
  head.rotation.y=.041*sigh+(i===0?.178:i===3?-.191:0)*(1-.526*bow)
  head.rotation.z+=.045*sin(i*1.71)*bow
  if(i===2){
   left(.019,.079-.03*bow,.225)
   right(-.035,.119-.032*bow,.263)
  }else if(i===1){
   const hand=ease((t-.755)/.6)*ease((3.9-t)/.8)
   right(mix(-.043,-.165,hand),mix(.098,.548,hand),mix(.235,.116,hand))
   left(.055,.058,.221)
   head.rotation.z+=.113*hand
  }else if(i===0){
   left(-.117,.167,.244)
   right(.114,.23,.186)
  }else{
   left(.216,-.058,.105)
   right(.062,.276,.182)
  }
 }
}

export function jail(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,30)
 scene.background=new T.Color(0x0b131e)
 cell(scene)
 const drop=gate(scene)
 const actors=Object.fromEntries(ids.map(id=>[id,prisoner(scene,id)]))
 add(scene,new T.HemisphereLight(0xb9cde6,0x735953,.64))
 const light=shadows(add(scene,new T.DirectionalLight(0x90d6ff,6.2),-1.59,3.98,-6.8),3.12,512)
 light.target=add(scene,new T.Object3D(),.31,.691,.48)
 // Ricalcola la profondità a ogni fotogramma per la caduta e il rimbalzo,
 // poi solo lungo i gesti. Passato lo sconforto si muove la sola camera
 // rispetto alla finestra, con minime oscillazioni del respiro.
 light.shadow.autoUpdate=false
 let lastShadow=-1,lastCast
 add(scene,new T.DirectionalLight(0xa6c8dd,1.14),-2.67,1.01,2.1)
 const lamp=add(scene,new T.PointLight(0xffcca2,7.46,6.2,1.65),.23,2.22,2.16)
 const order={}
 for(const id of ids){
  const others=ids.filter(h=>h!==id)
  order[id]=[others[0],others[1],id,others[2]]
 }
 return (aspect,t,active='giuseppe')=>{
  t=Math.max(0,t)
  const cast=order[active]||order.giuseppe
  const impact=t-.5,pulse=impact<0?0:Math.exp(-impact*13)*sin(impact*82)
  if(!light.shadow.map||cast!==lastCast||t<lastShadow||lastShadow<.7||
     (lastShadow<4.3&&(t-lastShadow>.15||t>=4.3))){
   light.shadow.needsUpdate=true
   lastCast=cast
   lastShadow=t
  }
  lamp.intensity=7.46+.063*sin(t*4.44)-3.6*pulse
  drop(t)
  for(let i=0;i<4;i++)actors[cast[i]](t,i)
  const wide=aspect>1
  const tighten=ease((aspect-1.73)/.42)*ease((t-.615)/2.75)
  const span=wide?Math.max(4.85,aspect*(2.88-.16*tighten)):Math.max(2.655,aspect*3.53)
  const cx=wide?.692:.5,cy=wide?.442+.014*tighten:Math.min(.425,Math.max(.313,.07+aspect*.472))
  const dolly=.373*(1-ease(t/1.76))-.035*ease((t-1.76)/2.6)
  camera.position.set(.007*sin(t*.71)-.012*pulse,1.465+.023*pulse,eye+dolly)
  camera.rotation.z=.0062*pulse
  camera.fov=Math.atan(span/(2*aspect*(eye-gateZ)))*360/PI
  camera.setViewOffset(aspect,1,(.5-cx)*aspect,.5-cy,aspect,1)
  return {scene,camera,light,mist:.011}
 }
}
