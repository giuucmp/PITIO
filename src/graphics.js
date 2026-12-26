import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batchActor} from './actor-batch.js'
import {footwork} from './footwork.js'
import {powerMouth,voiceShape} from './voice-shape.js'
import {recordedMouth} from './actor-voice.js'
export const {sin,cos,PI}=Math
export const V=(...a)=>new T.Vector3(...a)
const palette=new Map(),unit=new T.BoxGeometry()
export function add(parent,obj,x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj
}
export function paint(c,lit=true) {
 const k=c+'-'+lit
 if(!palette.has(k))palette.set(k,new (lit?T.MeshLambertMaterial:T.MeshBasicMaterial)({color:c}))
 return palette.get(k)
}
export function box(parent,x,y,z,w,h,d,c,lit=true){
 const m=add(parent,new T.Mesh(unit,paint(c,lit)),x,y,z)
 m.scale.set(w,h,d);return m
}
export function tube(parent,x,y,z,r,h,c,r2=r,n=12){
 return add(parent,new T.Mesh(new T.CylinderGeometry(r2,r,h,n),paint(c)),x,y,z)
}
export function bake(group){
 return bakeParts(group).next().value
}
export function* bakeParts(group,limit=Infinity){
 group.updateMatrixWorld()
 const items=new Map(),parts=[]
 group.traverse(o=>{
  if(o.isMesh&&!o.material.map&&!o.material.transparent&&!Array.isArray(o.material))parts.push(o)
 })
 let batch=0
 for(const o of parts){
  const k=o.material.isMeshBasicMaterial?'flat':'lit'
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  geo.applyMatrix4(o.matrixWorld)
  const {color,position}=geo.attributes, col=o.material.color
  const rgb=new Float32Array(position.count*3)
  for(let i=0;i<position.count;i++){
   rgb[i*3]=col.r*(color?color.getX(i):1)
   rgb[i*3+1]=col.g*(color?color.getY(i):1)
   rgb[i*3+2]=col.b*(color?color.getZ(i):1)
  }
  for(const a in geo.attributes) if(!['position','normal'].includes(a))geo.deleteAttribute(a)
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  if(!items.has(k))items.set(k,[])
  items.get(k).push([o,geo])
  batch+=position.count
  if(batch>=limit){batch=0;yield}
 }
 for(const [k,list] of items){
  for(const [o] of list)o.removeFromParent()
  const geo=mergeGeometries(list.map(o=>o[1]))
  const m=new (k==='flat'?T.MeshBasicMaterial:T.MeshLambertMaterial)({vertexColors:true,side:T.DoubleSide})
  add(group,new T.Mesh(geo,m))
 }
 return group
}
export const models={}
export async function loadModels(loaded=()=>{}) {
 let count=0
 const loader=new GLTFLoader()
 const files=['scena','porto','cast','ambienti','storie','clienti']
 const scenes=await Promise.all(files.map(async name=>{
  const url='/models/'+name+'.glb'
  const {scene}=await loader.loadAsync(url).catch(async err=>{
   // Non riscaricare il resto del traghetto per un solo modello in ritardo.
   const status=err.response?.status
   if(status&&status<500&&status!==408&&status!==429)throw err
   await new Promise(resolve=>setTimeout(resolve,480))
   return loader.loadAsync(url)
  })
  scene.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}})
  loaded(++count,files.length)
  return scene
 }))
 // Promise.all conserva l'ordine dei file. Il sedile di ambienti deve
 // prevalere su quello di scena anche quando la rete li consegna al contrario.
 for(const scene of scenes)for(const obj of scene.children)models[obj.name]=obj
}
export function prop(g,name,x=0,y=0,z=0,w,h,d){
 const m=add(g,models[name].clone(),x,y,z)
 if(w){const sz=new T.Box3().setFromObject(m).getSize(V());m.scale.set(w/sz.x,h/sz.y,d/sz.z)}
 return m
}
export function canvasTexture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return t
}
const labels=new Map()
export function sign(g,text,x,y,z,w,h,bg='#10375a',ink='#fff0cc'){
 const key=[text,bg,ink].join('/')
 if(!labels.has(key))labels.set(key,new T.MeshBasicMaterial({map:canvasTexture(512,104,(ctx,W,H)=>{
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ctx.fillStyle=ink
  ctx.font='bold 69px "Barlow Condensed", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,256,50,485)
 }),side:T.DoubleSide}))
 return add(g,new T.Mesh(new T.PlaneGeometry(w,h),labels.get(key)),x,y,z)
}
const glows={}
export function glow(g,x,y,z,c,size){
 if(!glows[c])glows[c]=new T.SpriteMaterial({map:canvasTexture(128,128,ctx=>{
  const r=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [p,a] of [[0,1],[.12,.6],[.4,.15],[1,0]])r.addColorStop(p,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=r;ctx.fillRect(0,0,128,128)
 }),color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const s=add(g,new T.Sprite(glows[c]),x,y,z);s.scale.setScalar(size);return s
}
const shadowMat=new T.MeshBasicMaterial({color:0x111524,transparent:true,opacity:.43,depthWrite:false})
export function shadow(g,x=0,z=0,w=.48,d=.29){
 const o=add(g,new T.Mesh(new T.CircleGeometry(1,16),shadowMat),x,.024,z);o.rotation.x=-PI/2;o.scale.set(w,d,1);return o
}
const infraredDisplays=new WeakMap()
function phoneDisplay(phone){
 const source=phone.geometry
 if(!phone.userData.schermo)return ()=>{}
 if(!infraredDisplays.has(source)){
  // Solo i quattro angoli del vetro cambiano zona nell'atlante. Indici,
  // posizioni e materiale restano condivisi anche fra scene diverse.
  const [start,end,shift]=phone.userData.schermo
  const active=new T.BufferGeometry()
  active.setIndex(source.index)
  Object.assign(active.attributes,source.attributes)
  const uv=source.attributes.uv.clone()
  for(let i=0;i<uv.count;i++){
   const x=uv.getX(i)
   if(x>=start-.00001&&x<=end+.00001)uv.setX(i,x+shift)
  }
  active.setAttribute('uv',uv)
  infraredDisplays.set(source,active)
 }
 const active=infraredDisplays.get(source)
 return enabled=>{phone.geometry=enabled?active:source}
}

function baitHeight(piece){
 const geo=piece.geometry
 if(!geo.boundingBox)geo.computeBoundingBox()
 return .001-geo.boundingBox.min.y
}
export function droppedBait(parent){
 // Una copia indipendente rimane sul ponte anche quando Kate cambia
 // livello. Riutilizza la panatura e la geometria del pezzo sul vassoio.
 const piece=models.kate.getObjectByName('kate_arancina').clone()
 piece.name='esca'
 return add(parent,piece,0,baitHeight(piece))
}
export function actor(g,id,x,z,yaw=0) {
 const root=add(g,new T.Group(),x,0,z),obj=prop(root,id)
 root.rotation.y=yaw
 const parts={}
 obj.traverse(p=>{if(p.name.startsWith(id+'_'))parts[p.name.substring(id.length+1)]=p})
 const {busto,testa,coda,mandibola,ulefone,vassoio,arancina}=parts,dog=id==='cane'
 // Testa e spalle ruotano con lo sterno. La regia mantiene il controllo
 // diretto di tutti i perni durante i dialoghi e la scena del bagno.
 if(!dog)for(const child of [testa,parts.braccioL,parts.braccioR]){
  if(child.parent!==busto)busto.attach(child)
 }
 batchActor(obj,parts,models[id])
 shadow(root,0,.03,dog?.28:.36,dog?.62:.23)
 const tau=2*PI,saturate=v=>Math.max(0,Math.min(1,v))
 const ease=v=>{v=saturate(v);return v*v*(3-2*v)}
 const mix=(a,b,t)=>a+(b-a)*t
 const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))
 const seed=(x*.48+z*.13+id.charCodeAt(0)*.63+id.length*.89)%tau
 const q=new T.Quaternion(),offset=V(),pole=V(),forearm=V()
 const step=footwork(root,obj,parts,seed)
 const barbara=id==='barbara',miky=id==='miky'
 const range=barbara?1.07:miky?.88:vassoio?.93:1

 // Una mano può raggiungere il viso, l'altra spalla o il vassoio.
 // Il polo sceglie il gomito esterno e tiene l'avambraccio fuori dal busto.
 function arm(side,sign,held){
  const upper=parts['braccio'+side],lower=parts['avambraccio'+side]
  const elbow=lower.position.clone(),wrist=held?held.position.clone():V(sign*.024,-.305,.084)
  const a=elbow.length(),b=wrist.length()
  elbow.normalize();wrist.normalize()
  function swing(stride,amount,run,duck,breath){
   // Il gomito si chiude mentre la mano avanza verso il centro del
   // torace e torna all'esterno nel tratto posteriore.
   const back=stride*sign
   upper.rotation.set(.039+.343*run+back*(.292+.362*run-.066*duck)*range+.018*breath,
    -sign*(.056+.143*run+.07*duck),sign*(.037+.049*run+.092*duck+.033*back),'YXZ')
   lower.rotation.set(-.151-.109*amount-.768*run-.209*duck-.026*breath+back*(.046+.083*run),
    -sign*(.029+.047*run),-sign*(.017+.043*run))
  }
  function reach(x,y,z,weight=1,roll=0){
   if(weight<=0)return
   offset.set(x,y,z).sub(upper.position)
   const d=Math.min(a+b-.0005,Math.max(Math.abs(a-b)+.0005,offset.length()))
   offset.normalize()
   const along=(d*d+a*a-b*b)/(2*d)
   pole.set(sign*.59,-1,-.28)
   pole.addScaledVector(offset,-offset.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(offset,along)
   forearm.copy(offset).multiplyScalar(d).sub(pole).normalize()
   q.setFromUnitVectors(elbow,pole.normalize())
   upper.quaternion.slerp(q,weight)
   forearm.applyQuaternion(q.invert())
   lower.quaternion.slerp(q.setFromUnitVectors(wrist,forearm),weight)
   // Pronosupinazione attorno all'asse gomito-polso. Il palmo si può
   // aprire senza alterare la posizione della mano o del suo bersaglio.
   if(roll)lower.quaternion.multiply(q.setFromAxisAngle(wrist,roll*weight))
  }
  function level(pitch,twist,roll){
   q.copy(busto.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert()
   held.rotation.set(pitch,twist-obj.rotation.y,roll,'YXZ')
   held.quaternion.premultiply(q)
  }
  return {swing,reach,level}
 }
 const left=!dog&&arm('L',1,vassoio),right=!dog&&arm('R',-1,ulefone)
 const display=ulefone&&phoneDisplay(ulefone)
 // La torcia ritocca spalla e gomito dopo la posa comune. Riallineiamo
 // il polso alla direzione di mira anche quando il bacino ruota di lato.
 if(ulefone)root.aimPhone=(pitch,yaw)=>right.level(pitch,yaw-root.rotation.y,0)
 const duration={giuseppe:24,barbara:16,miky:14,kate:22}[id]||1
 const articulation=barbara?.607:miky?.844:.737
 let span=duration,previousFx=0,speak
 const facial=duration>1||id.startsWith('cliente')
 if(facial)root.speakLine=camera=>{
  const value=recordedMouth(id,testa,camera)
  if(value!==undefined)speak?.(articulation*value)
 }
 const home=arancina?.position.clone(),release=arancina&&V(),landing=arancina&&V()
 const letGo=.599,air=.596
 let released=false,handTime,flight=0
 function arc(){
  offset.copy(release).lerp(landing,flight)
  offset.y+=.5*9.81*air*air*flight*(1-flight)
  return vassoio.worldToLocal(offset)
 }
 if(arancina)root.aimBait=target=>{
  // La cooperativa può mostrare Kate già più avanti quando arriva il
  // segnale. Anche se si entra a lancio iniziato, il bersaglio è quello
  // registrato all'attivazione, già noto nello stato della partita.
  if(!target){
   root.userData.throwing=arancina.visible=false
   return
  }
  if(landing.x===target.x&&landing.z===target.z)return
  landing.x=target.x;landing.z=target.z
  if(flight>0)arancina.position.copy(arc())
 }
 function bait(fx,elapsed,started){
  // Lo stesso pezzo passa dal vassoio alla mano, poi descrive una parabola
  // fino al punto in cui è partita l'azione, anche se Kate corre via.
  if(started){
   landing.copy(root.position)
   landing.y+=baitHeight(arancina)
   released=false;handTime=undefined
  }
  root.userData.throwing=fx>0&&elapsed<letGo+air
  arancina.visible=!fx||root.userData.throwing
  arancina.position.copy(home)
  arancina.rotation.x=0
  flight=0
  if(!root.userData.throwing||elapsed<.326)return
  if(!released){
   parts.avambraccioR.localToWorld(offset.set(-.024,-.298,.107))
   released=elapsed>=letGo
   if(released&&handTime!=null&&handTime<letGo){
    release.lerp(offset,(letGo-handTime)/(elapsed-handTime))
   }else release.copy(offset)
   handTime=elapsed
  }
  flight=saturate((elapsed-letGo)/air)
  arancina.position.lerp(arc(),ease((elapsed-.326)/.084))
  arancina.rotation.x=flight*tau
 }

 root.pose=(t,moving,fx=0,sneak=false,talking=false,extraBait=false)=>{
  const started=fx>0&&(previousFx<=0||fx>previousFx+.25)
  // Al rientro l'esca da 30 s può già avere meno di 22 s residui.
  // Memorizza la durata all'avvio senza ripetere il lancio a metà.
  if(started)span=id==='kate'&&(fx>22||extraBait)?30:duration
  previousFx=fx
  const elapsed=Math.max(0,span-fx)
  const power=fx>0?ease(elapsed/.24)*ease(fx/.34):0
  const flourish=elapsed%4.638
  const bow=barbara?power*pulse(flourish,.04,.5,.75,1.22):0
  const kiss=barbara?power*pulse(flourish,.735,1.17,1.366,1.707):0
  const blow=barbara?power*pulse(flourish,1.358,1.722,1.878,2.17):0
  const wave=barbara?power*pulse(flourish,1.844,2.117,2.677,3.067):0
  const shimmy=barbara?power*pulse(flourish,2.821,3.147,3.901,4.386):0
  const shoulder=shimmy*sin((flourish-3.045)*14.4)
  const shift=.47*bow+.825*kiss-.89*blow+.62*wave+.93*shoulder
  const toss=vassoio?power*pulse(elapsed,.105,.347,.519,1.079):0
  const {march,walking,jogging,duck,weight,breath,lag,lead,lean,swing,balance}=step(t,moving,sneak,bow,toss,shift)
  const glance=sin(t*.83+seed*.5+.52*sin(t*1.436))
  if(dog){
   const sniff=(1-walking)*(.5+.5*sin(t*1.72+seed))
   testa.rotation.set(.114+.26*sniff+.046*sin(t*10)+.04*march,.17*glance+.81*lead,.041*breath-.064*lead)
   coda.rotation.set(.06+.094*jogging,.31*sin(t*8.3+seed)-.35*lead-.067*balance,.025*glance)
   if(mandibola)mandibola.rotation.x=.066+.052*sin(t*12.6)+.036*jogging
   return
  }
  const sway=sin(t*1.57+seed),pause=(1-walking)*(1-duck)*(1-power)
  const wait=(t+seed)%13.91
  const look=pulse(wait,.74,1.076,2.184,2.776)-.83*pulse(wait,4.1,4.51,5.92,6.35)
  const restYaw=barbara?-.127:miky?.094:vassoio?-.077:ulefone?.044:0
  const roll=.021*march-.036*balance+.013*sway-.069*lead*jogging
  busto.rotation.set(.023+.014*breath+.047*walking+.123*jogging+.296*duck+.136*lean,
   (.121*march+.031*swing)*range+.026*glance+pause*(restYaw+.073*look)-obj.rotation.y+lag+.36*lead,roll,'YXZ')
  testa.rotation.set(-.014-.011*breath-.099*jogging-.19*duck-.069*lean+(talking?.058*sin(t*15.3):0),
   .061*glance+pause*(.246*look-.62*restYaw)-.104*march+.64*lead,-.71*roll-.016*sway,'YXZ')
  left.swing(swing,walking,jogging,duck,breath)
  right.swing(swing,walking,jogging,duck,-breath)
  // Le pause non coincidono con il respiro. Barbara porta una ciocca
  // dietro l'orecchio, Miky raddrizza la cravatta prima di ripartire.
  if(barbara&&pause){
   const hair=pause*pulse(wait,8.13,8.65,9.34,9.94)
   const tuck=ease((wait-8.67)/.55)
   left.reach(.159,.066,.089,pause*(.76+.126*sway))
   right.reach(-.146,.561+.065*tuck,.116-.131*tuck,hair)
   testa.rotation.z-=.09*hair
   testa.rotation.y+=.084*hair
  }
  if(miky&&pause){
   const tie=pause*pulse(wait,7.36,8.02,8.83,9.37)
   const knot=pulse(wait,8.083,8.366,8.41,8.733)
   left.reach(.143,.031,.104,.52*pause)
   right.reach(-.013,.355+.092*knot,.166,tie)
   testa.rotation.x+=.194*tie
  }
  if(talking&&!ulefone)right.reach(-.249,.235+.06*breath,.32+.039*sway,.738)
  if(barbara&&power>0){
   // Riverenza, bacio lanciato, due saluti, poi le spalle contro i fianchi.
   const flick=sin((flourish-2.134)*16.84)*wave
   busto.rotation.x+=weight*(.344*bow-.051*kiss+.112*blow)
   busto.rotation.y+=.199*wave-.153*kiss+.186*blow-.151*shoulder
   busto.rotation.z+=.092*wave+.108*shoulder-.071*blow
   testa.rotation.x-=.223*bow+.086*kiss+.072*blow
   testa.rotation.z+=.134*kiss-.19*wave-.094*shoulder
   testa.rotation.y-=.113*wave+.087*blow
   const x=-.164+.149*kiss-.113*blow-.177*wave+.111*flick-.083*shimmy
   const y=.302+.242*kiss+.211*blow+.355*wave+.035*flick+.083*shimmy-.049*shoulder
   const z=.224-.056*kiss+.284*blow-.026*wave
   right.reach(x,y,z,power,1.48*blow-.451*wave+.107*flick)
   left.reach(.158+.242*blow+.061*wave+.097*shimmy,.073+.194*blow+.294*shimmy+.054*shoulder,
    .111+.164*blow+.094*shimmy,power)
  }else if(miky&&power>0){
   // Indica la spilla, disegna una salita con una flessione netta, poi
   // apre le braccia e chiede conferma all'interlocutore.
   const moment=elapsed%5.8
   const badge=pulse(moment,0,.395,.624,.922)
   const chart=pulse(moment,.645,.932,2.233,2.682)
   const line=ease((moment-.93)/1.204)
   const market=.149*ease((moment-1.007)/.339)-.082*ease((moment-1.346)/.301)+.286*ease((moment-1.621)/.474)
   const offer=pulse(moment,2.398,2.975,3.353,3.92)
   const insist=pulse(moment,3.812,4.154,4.798,5.281)
   const beat=sin(elapsed*8.01+.41*sin(elapsed*3.67))
   busto.rotation.y+=power*(.137*badge-.144*line*chart+.146*insist)
   busto.rotation.x+=power*(.047+.017*beat-.129*offer+.093*insist)
   testa.rotation.x+=power*(.058*beat+.093*badge-.096*offer-.061*line*chart)
   testa.rotation.y+=power*chart*(.092-.316*line)
   const x=mix(-.173-.252*offer+.025*insist,.051-.423*line,chart)
   const y=mix(.318+.073*beat-.075*offer+.117*insist,.241+market,chart)
   right.reach(mix(x,.045,badge),mix(y,.338,badge),mix(.321+.105*chart+.157*insist,.167,badge),power,1.809*offer)
   left.reach(.204+.246*offer+.034*beat,.252+.086*chart-.041*beat+.113*insist,
    .304+.083*badge-.056*chart+.064*insist,power,-1.809*offer)
  }
  if(ulefone){
   // L'Ulefone resta nella destra anche quando si alza lo sguardo.
   display(fx>0)
   const scan=.829*sin((elapsed-.62)*1.99)+.17*sin(elapsed*3.27)
   const read=pause*pulse(wait,6.18,6.847,8.173,8.77)
   const sweep=power*scan
   busto.rotation.y+=.157*sweep
   testa.rotation.x+=power*(.156+.026*breath)+.307*read
   testa.rotation.y+=power*(-.097+.111*scan)-.135*read
   const x=-.073+.064*scan,y=.433+.014*breath
   right.reach(mix(-.219+.118*read,x,power),mix(.058+.226*read+.043*jogging,y,power),
    mix(.236+.113*read+.028*march,.381,power))
   right.level(.061+.036*breath,lag-.118+.317*sweep,-.037+.018*glance)
   left.reach(-.018,.283+.015*sin(t*11),.349,pause*pulse(wait,6.719,7.167,7.913,8.444))
   left.reach(x+.077,y-.024,.398,power*ease((elapsed-.158)/.443))
  }
  if(vassoio){
   const dip=pulse(elapsed,.071,.328,.384,.561)
   const flick=pulse(elapsed,.523,.711,.796,1.176)
   const scoop=pulse(elapsed,.371,.449,.46,.54)
   const check=pause*pulse(wait,8.41,9.17,10.03,10.77)
   busto.rotation.x+=.207*toss*weight
   busto.rotation.y+=power*(.117*dip-.174*flick)
   testa.rotation.x+=.187*power*dip+.276*check
   testa.rotation.y+=.239*power*dip+.18*check
   left.reach(.237-.061*toss-.079*check,.177+.086*jogging+.046*duck-.034*toss+.044*check,.324+.038*jogging)
   left.level(.012*breath,lag,.022*march)
   right.reach(.032,.237,.314,check)
   if(power>0&&elapsed<1.32){
    right.reach(-.23+.324*dip-.067*flick,.104+.136*dip+.085*scoop+.233*flick,.216+.073*dip+.231*flick+.059*scoop,
     power*ease((1.32-elapsed)/.37),-.86*dip+.991*flick)
   }
   if(arancina)bait(fx,elapsed,started)
  }
  if(facial){
   speak??=voiceShape(testa)
   const blink=(t+seed*.871)%(4.1+.218*id.length)
   const closed=pulse(blink,.61,.678,.694,.804)
   const jaw=fx>0?powerMouth(id,elapsed):talking?.35+.282*sin(t*19.7):0
   const drag=.693*testa.rotation.y+.553*swing+.362*lead+.295*shoulder
   speak(articulation*jaw,closed,Math.max(-1,Math.min(1,drag)))
  }
 }
 return root
}
