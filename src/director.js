import * as T from 'three'
import {voiceLevel,voiceShape} from './voice-shape.js'
import {actor,add,V,PI,cos,sin,box,tube,sign,bake,shadow,prop,paint,canvasTexture} from './graphics.js'

// Il tempo è sempre quello del film. Anche dopo una pausa o un cambio di
// orientamento ogni presa e rimbalzo deve ricadere nello stesso fotogramma.
const clamp=x=>Math.min(1,Math.max(0,x))
export function at(t,a,b){
 const p=clamp((t-a)/(b-a))
 return p*p*(3-2*p)
}
const span=(t,a,b,c,d)=>at(t,a,b)-at(t,c,d)
const travel=(t,ramp)=>t<=0?0:t<ramp?t*t/(2*ramp):t-ramp/2
export const impact=43.78,deck=.738,track=.64
const drop=43.43,high=deck+4.905*(impact-drop)**2
export const cartX=t=>2.22*travel(t-impact,1.32)-1.22*travel(8.63-t,.92)
export const opened=t=>1.985*span(t,36.98,38.09,40.86,41.97)
export const grip=t=>span(t,38.55,39.12,drop,drop+.14)
export function brick(t){
 const up=at(t,39.17,40.78),release=at(t,42.57,drop)
 return {
  x:cartX(t)-.05*up*(1-release),
  y:.605+(high-.605)*up-4.905*Math.max(0,Math.min(impact,t)-drop)**2,
  z:track-.26*up*(1-release)+.1*release
 }
}

// Le file più vicine al bordo cedono per prime. Il pacco, nello stesso
// sistema di coordinate delle mani, è costituito dai 15 pezzi fin dall'inizio.
export const release=i=>44.32+i*.59+.11*sin(i*3.8)
export function fragment(t,i){
 const row=Math.floor(i/5),col=i*2%5-2,x0=col*.105,z0=(1-row)*.094
 if(t<=impact){
  const b=brick(t)
  return {x:b.x+x0,y:b.y,z:b.z+z0,yaw:0,spin:0}
 }
 const off=release(i),d=Math.max(0,t-off)
 const split=at(t,impact,impact+.32),slide=at(t,Math.max(impact,off-.71),off)
 const launchX=col*.164+.037*sin(i*1.6)
 const x=cartX(Math.min(t,off))+x0+(launchX-x0)*split
 const z=track+.1+z0+(.245-.094*(1-row))*slide
 const yaw=.37*sin(i*7.9)*split
 if(d===0){
  const jolt=Math.max(0,1-(t-impact)/(.328+.043*cos(i*1.41)))
  return {x,y:deck+(.171+.045*cos(i*1.796))*jolt*sin(PI*jolt),z,yaw,spin:.175*sin(PI*jolt)*sin(i*.926)}
 }
 const kick=.22+.16*cos(i*2.7),g=9.81
 const hit=(kick+Math.sqrt(kick*kick+2*g*deck))/g
 const bounce=Math.max(0,d-hit),dt=Math.min(d,hit)
 // Il contatto dissipa quasi tutta la velocità verticale. L'attrito arresta
 // anche lo scorrimento orizzontale, senza richiedere un motore fisico.
 const y=d<hit?deck+dt*(kick-g*dt/2):Math.max(0,bounce*(1.09-g*bounce/2))
 const u=Math.min(bounce,.43),run=dt+u-u*u/.86
 const vx=2.22*clamp((off-impact)/1.32)+.34*sin(i*1.6)
 const vz=.54+.53*(1+sin(i*4.3))
 return {x:x+run*vx,y,z:z+run*vz,yaw:yaw+run*(i===14?.13:2.5*cos(i*4.75)),spin:2*PI*at(d,0,hit+.22)}
}

// Le targhette con due cifre devono restare leggibili anche a bassa
// risoluzione. La proporzione di una normale insegna qui schiaccia il testo.
export function numberPlate(parent,label,x,y,z,w,h){
 const map=canvasTexture(128,96,(ctx,W,H)=>{
  ctx.fillStyle='#13283c';ctx.fillRect(0,0,W,H)
  ctx.fillStyle='#ffdc85';ctx.font='bold 92px "Barlow Condensed",sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(label,W/2,H/2,112)
 })
 return add(parent,new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map})),x,y,z)
}

// La cassa sta sotto la valigia, che ha un perno sul lato lungo.
export function luggage(stage){
 const cart=add(stage,new T.Group(),0,0,track),frame=new T.Group()
 cart.name='Carrello'
 const rubber=0x172237,steel=0x97b1bb,red=0xb93722,ocher=0xf6a432
 box(frame,0,.184,0,1.21,.102,.794,0x213748)
 box(frame,0,.255,0,1.08,.054,.76,steel)
 const tyre=new T.Group()
 tube(tyre,0,0,0,.101,.084,rubber,.101,14).rotation.x=PI/2
 tube(tyre,0,0,0,.054,.098,steel).rotation.x=PI/2
 for(const s of [-1,1]){
  box(tyre,0,0,s*.052,.084,.013,.008,0x263c51)
  box(tyre,.027,0,s*.058,.013,.012,.008,ocher)
 }
 const wheel=bake(tyre).children[0]
 const wheels=add(cart,new T.InstancedMesh(wheel.geometry,wheel.material,4))
 wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
 for(const x of [-.47,.47])for(const z of [-.3,.3])box(frame,x,.171,z,.08,.096,.137,steel)
 for(const s of [-1,1]){
  const z=s*.3
  tube(frame,-.559,.61,z,.026,.81,steel)
  tube(frame,-.559,.55,z,.029,.36,0x246078)
  box(frame,0,.209,s*.4,1.17,.032,.016,ocher)
  box(frame,0,.424,s*.357,1.016,.031,.023,steel)
  for(const x of [-.47,.47])box(frame,x,.414,s*.357,.023,.24,.03,steel)
 }
 tube(frame,-.559,1.018,0,.033,.667,rubber).rotation.x=PI/2
 prop(frame,'valigia',0,.273,0,1.0,.256,.67)
 box(frame,0,.534,0,1.03,.024,.72,steel)
 const lid=add(cart,new T.Group(),0,.682,.324),cover=new T.Group()
 lid.name='Coperchio'
 // Pelle, nervature in rilievo, fermagli e maniglia.
 box(frame,0,.574,0,.921,.059,.648,0x1e303e)
 box(frame,0,.604,0,.883,.002,.599,0x684338)
 for(const s of [-1,1]){
  box(frame,0,.635,s*.31,.92,.087,.03,red)
  box(frame,s*.449,.635,0,.025,.087,.614,red)
  box(frame,0,.67,s*.325,.921,.012,.007,ocher)
  box(cover,0,.014,-.324+s*.312,.914,.028,.021,0x4d3025)
  box(cover,s*.448,.014,-.324,.023,.028,.601,0x4d3025)
  for(const k of [-1,1]){
   box(frame,k*.406,.606,s*.325,.086,.091,.012,0x81321c)
   box(frame,k*.406,.61,s*.333,.043,.047,.009,steel)
   box(frame,k*.227,.658,s*.329,.059,.039,.014,ocher)
  }
  box(frame,s*.091,.607,.357,.028,.038,.06,0x42241b)
 }
 box(frame,0,.61,.387,.212,.034,.029,0x532916)
 box(cover,0,.041,-.324,.92,.027,.648,0xd95129)
 box(cover,0,.024,-.324,.862,.01,.593,0x693e3b)
 for(let i=-5;i<=5;i++)box(cover,i*.075,.055,-.324,.027,.006,.56,0xaa391e)
 for(const s of [-1,1])box(cover,s*.299,.057,-.324,.052,.007,.65,0xffae33)
 const tag=sign(lid,'KATE',-.109,.063,-.522,.247,.097,'#fff0c4','#252649')
 tag.rotation.order='YXZ';tag.rotation.set(-PI/2,-.12,0)
 sign(cart,'B A G A G L I',0,.17,.403,.613,.077)
 const group=bake(frame),panel=bake(cover)
 cart.add(group);lid.add(panel)
 for(const o of [group,panel])o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
 shadow(cart,0,0,.688,.429)
 const block=add(stage,new T.Group())
 block.name='Panetto'
 const wrapping=new T.Group()
 box(wrapping,0,.04,0,.532,.084,.287,0x894327)
 for(const s of [-1,1]){
  box(wrapping,s*.168,.04,0,.064,.089,.29,0xf5b15d)
  box(wrapping,s*.168,.041,.148,.053,.08,.006,0xd7964b)
 }
 box(wrapping,0,.041,.146,.119,.052,.005,0xf3d494)
 box(wrapping,0,.041,.15,.062,.025,.005,0xba2d1f)
 box(wrapping,0,.083,0,.126,.005,.112,0xffe6ad)
 box(wrapping,0,.086,0,.082,.002,.035,0xaf3618)
 block.add(bake(wrapping))
 // Una sola chiamata grafica per i 15 pezzi e una per le ombre a terra.
 const prototype=prop(stage,'pacchetto',0,-.038,0,.099,.076,.087)
 const contact=shadow(stage),matrix=new T.Matrix4()
 function batch(source){
  source.updateMatrix()
  source.removeFromParent()
  const mesh=add(stage,new T.InstancedMesh(source.geometry,source.material,15))
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  return mesh
 }
 const goods=batch(prototype),shades=batch(contact)
 goods.castShadow=goods.receiveShadow=true
 goods.name='Pezzi'
 const spin=new T.Object3D()
 return t=>{
  cart.position.x=cartX(t)
  matrix.makeRotationZ(-cart.position.x/.101)
  for(let i=0;i<4;i++){
   matrix.setPosition(i<2?-.47:.47,.101,i%2?-.30:.30)
   wheels.setMatrixAt(i,matrix)
  }
  wheels.instanceMatrix.needsUpdate=true
  lid.rotation.x=opened(t)
  const base=brick(t)
  block.position.set(base.x,base.y,base.z)
  block.visible=t<impact
  goods.visible=shades.visible=!block.visible
  shades.count=0
  if(block.visible)return
  for(let i=0;i<goods.count;i++){
   const p=fragment(t,i)
   // Durante la rotazione il contatto avviene su uno spigolo.
   const radius=.038*Math.abs(cos(p.spin))+.0435*Math.abs(sin(p.spin))
   spin.position.set(p.x,p.y+radius,p.z)
   spin.rotation.set(p.spin,p.yaw,0,'YXZ')
   spin.updateMatrix()
   goods.setMatrixAt(i,matrix.multiplyMatrices(spin.matrix,prototype.matrix))
   if(t>release(i)){
    contact.position.set(p.x,.011,p.z)
    contact.scale.set(.078-.051*p.y,.054-.036*p.y,1)
    contact.updateMatrix()
    shades.setMatrixAt(shades.count++,contact.matrix)
   }
  }
  goods.instanceMatrix.needsUpdate=shades.instanceMatrix.needsUpdate=true
 }
}

// Apertura della mandibola, 20 campioni/s, da 0 a 9. In ordine di battuta.
// Inviluppo RMS delle voci del prologo in public/voices (110–2800 Hz,
// finestre di 50 ms). Nessuna decodifica o richiesta audio dalla scena.
// le pause restano le stesse anche a volume zero o entrando a film iniziato.
const speech=[
 '',
 '0157785479999841014420000014115655879868999998757875200000146683363476741361037676520000',
 '0037999744455115652013666445411636613665445654200000003545611655457514554530279996310000',
 '048999998765520000015751146767774101453158776200165331014667877767877888898664331015652000',
 '01698510000000000377536985210000000000000000178998672466413663011000',
 '0169973000000000014776775467520000000000159843873666774100000000000189755765883656457688886763126620000',
 '013114530015542000000015411899743000000003788742753772688999767630000',
 '0016877785100000000000000343688741430000000001489776888736415625677315886100210000',
 '01761158973000000000355575114886433320000000000001588401652566626667877889876530000',
 '01678646745888998510256410000000267775310000001478886300146765634525897101334799975542000',
 '0165103883589855668997300000000000285145226744552687101652431014651166258975541144320000',
 '017612885267577761025300012000000000000001489999778986367576425520000025798768987897657877788630002000'
]
export function mouth(index,elapsed){
 return voiceLevel(speech[index]??'',elapsed)
}

function performer(stage,id,name=id){
 const base=actor(stage,id,0,0),model=base.children[0]
 base.name=name
 const joint=n=>model.getObjectByName(id+'_'+n)
 const spine=joint('busto'),head=joint('testa'),speak=voiceShape(head)
 // actor collega le spalle al bacino. Riutilizzare il perno esistente evita
 // una seconda traslazione quando viene aggiornata la gerarchia di Blender.
 for(const node of [head,joint('braccioL'),joint('braccioR')]){
  if(node.parent!==spine)spine.attach(node)
 }
 const limbs=['L','R'].map((side,i)=>{
  const dir=i?-1:1,upper=joint('braccio'+side),lower=joint('avambraccio'+side)
  const thigh=joint('gamba'+side),calf=joint('tibia'+side)
  const palm=add(lower,new T.Group(),dir*.031,id==='barbara'||id==='kate'?-.293:-.304,.083)
  palm.name=name+'_presa'+side
  const shoulder=lower.position.clone(),wrist=palm.position.clone()
  const a=shoulder.length(),b=wrist.length()
  shoulder.normalize();wrist.normalize()
  const q=new T.Quaternion(),u=V(),bend=V(),forearm=V()
  // Cinematica inversa a due segmenti. Il gomito rimane all'esterno del
  // busto, anche quando il polso si avvicina al mento.
  function reach(x,y,z,amount=1){
   if(amount<=0)return
   u.set(x,y,z)
   spine.worldToLocal(stage.localToWorld(u)).sub(upper.position)
   const d=T.MathUtils.clamp(u.length(),Math.abs(a-b)+.002,a+b-.0001)
   u.normalize()
   const along=(a*a-b*b+d*d)/(2*d)
   bend.set(.42*dir,-1,-.28)
   bend.addScaledVector(u,-u.dot(bend)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(u,along)
   forearm.copy(u).multiplyScalar(d).sub(bend).normalize()
   q.setFromUnitVectors(shoulder,bend.normalize())
   upper.quaternion.slerp(q,amount)
   forearm.applyQuaternion(q.invert())
   lower.quaternion.slerp(q.setFromUnitVectors(wrist,forearm),amount)
  }
  function arm(lift,bend=0,spread=0,turn=0){
   upper.rotation.set(-lift,turn,dir*(.054+spread),'YXZ')
   lower.rotation.set(-bend,0,0)
  }
  const shoe=joint('piede'+side),sole=shoe||calf
  sole.geometry.computeBoundingBox()
  const foot=sole.geometry.boundingBox.clone()
  if(shoe)foot.translate(shoe.position)
  return {arm,palm,reach,dir,thigh,calf,foot}
 })
 const [left,right]=limbs,tray=joint('vassoio'),world=new T.Quaternion()
 function place(t,x,z,yaw,walk,phase,talk=0,bend=0){
  base.position.set(x,0,z);base.rotation.y=yaw
  const stride=walk*sin(phase),breath=.012*sin(t*2.7+id.length)
  // Il piede in appoggio determina la quota del bacino. Solo quello in
  // avanzamento piega il ginocchio e si solleva da terra.
  let sole=Infinity
  for(const {arm,thigh,calf,dir,foot} of limbs){
   const knee=.62*walk*Math.max(0,-dir*cos(phase))
   const a=-bend-.012+.438*stride*dir-.62*knee
   thigh.rotation.set(a,0,dir*.037)
   calf.rotation.x=bend*2+knee
   const b=a+calf.rotation.x
   const heel=thigh.position.y+calf.position.y*cos(a)-calf.position.z*sin(a)
   sole=Math.min(sole,heel+foot.min.y*cos(b)-(b>0?foot.max.z:foot.min.z)*sin(b))
   arm(.02+.39*stride*dir,.12+.17*walk)
  }
  model.position.y=.003-sole
  spine.rotation.set(.035*walk+breath,.043*stride,.018*walk*stride,'YXZ')
  head.rotation.set(.025*cos(t*3)+.053*talk*sin(t*8.2),.052*sin(t*2.3+id.length),.018*sin(t*2),'YXZ')
  if(tray){
   left.arm(.055+.02*sin(t*3.1),-.045,.10)
   tray.parent.getWorldQuaternion(world)
   tray.quaternion.copy(world).invert().multiply(base.quaternion)
  }
  if(id==='giuseppe')right.arm(.11+.04*walk,.03,.046)
 }
 return {base,head,spine,left,right,place,speak}
}

function cabinKey(miky){
 const parent=miky.right.palm,ring=add(parent,new T.Group())
 ring.name='Chiave 07'
 add(ring,new T.Mesh(new T.TorusGeometry(.025,.003,5,14),paint(0xffcc66)),0,-.013,.018)
 box(ring,0,-.102,.018,.111,.149,.013,0xf5a534)
 numberPlate(ring,'07',0,-.106,.026,.103,.086)
 box(ring,0,-.163,.026,.071,.004,.002,0xb34624)
 const inverse=new T.Quaternion(),tilt=new T.Euler()
 return t=>{
  ring.visible=t>=9.3&&t<15.2
  if(!ring.visible)return
  parent.getWorldQuaternion(inverse)
  tilt.set(.07*cos(t*5),-.37,.19*sin(t*5.2)*(.31+1-at(t,10,11.8)))
  ring.quaternion.setFromEuler(tilt).premultiply(inverse.invert())
 }
}

function shepherd(stage,escort){
 const dog=actor(stage,'cane',0,0),head=dog.getObjectByName('cane_testa'),tail=dog.getObjectByName('cane_coda')
 const jaw=dog.getObjectByName('cane_mandibola')
 dog.name='Rex'
 const rope=add(stage,new T.Group()),up=V(0,1,0),from=V(),end=V(),a=V(),b=V(),delta=V()
 rope.name='Guinzaglio di Rex'
 const links=Array.from({length:6},()=>tube(rope,0,0,0,.011,1,0x36201d,.011,6))
 return t=>{
  rope.visible=dog.visible=t>21.5&&t<36.54
  if(!dog.visible)return
  const run=at(t,21.2,25.62),flee=at(t,32.74,35.18),sniff=span(t,24.5,25.36,29.3,29.83)
  // All'attacco delle battute del conduttore e di Barbara si sentono
  // due latrati. Il secondo campione di ambience.js è a +368 ms.
  const beat=t-(t<29?24:30)
  const bark=span(beat,-.05,.15,.46,.74)
  const voice=span(beat,-.03,.078,.147,.268)+.874*span(beat,.338,.446,.515,.636)
  dog.position.set(1.168+5.73*(1-run)+.59*flee,0,.73+.27*(1-run)+3.36*flee)
  dog.rotation.y=-PI/2-.07*run+1.37*span(t,32,33.2,34.4,35.7)-.46*flee
  const step=Math.min(1,4*(1-run)+sin(PI*flee))
  // La falcata rallenta con la distanza percorsa. Lasciamo le zampe
  // nella posa calcolata sui quattro cuscinetti anche durante l'arresto.
  dog.pose(t*1.25,step>.05)
  head.rotation.set(.06+.34*sniff+.095*sniff*sin(t*10)-.428*bark-.18*voice-.25*flee,.13*sin(t*4.8),.05*cos(t*3))
  jaw.rotation.x=.022+.024*(1-sniff)*(1+.5*sin(t*11.37))+.247*voice
  tail.rotation.y=sin(t*9.3)*(.21+.26*sniff)
  // Una catenaria breve lega il collare alla mano del conduttore.
  stage.worldToLocal(escort.right.palm.getWorldPosition(from))
  stage.worldToLocal(dog.children[0].localToWorld(end.set(0,.756,.236)))
  const slack=Math.max(.025,.39-.164*from.distanceTo(end))
  a.copy(from)
  links.forEach((part,i)=>{
   const p=(i+1)/links.length
   b.lerpVectors(from,end,p);b.y-=sin(PI*p)*slack
   part.position.lerpVectors(a,b,.5)
   delta.subVectors(b,a)
   part.scale.y=delta.length()+.002
   part.quaternion.setFromUnitVectors(up,delta.normalize())
   a.copy(b)
  })
 }
}

// Le azioni seguono il significato delle battute. Gli attori non in campo
// continuano a seguire l'interlocutore e reagiscono all'arrivo del cane.
export function company(stage,lines){
 const barbara=performer(stage,'barbara'),miky=performer(stage,'miky')
 const kate=performer(stage,'kate'),giuseppe=performer(stage,'giuseppe')
 const guard=performer(stage,'carabiniere','Brigadiere'),handler=performer(stage,'carabiniere','Conduttore')
 const porter=performer(stage,'security','Addetto')
 const key=cabinKey(miky),rex=shepherd(stage,handler)
 const gang=[barbara,miky,giuseppe,kate]
 const cast=[...gang,guard,handler,porter]
 const speaker=[null,barbara,miky,kate,giuseppe,handler,barbara,guard,guard,miky,kate,giuseppe]
 return t=>{
  const k=lines.findLastIndex(([s])=>s<=t)
  const jaw=mouth(k,t-lines[k][0])
  cast.forEach((p,i)=>{
   const beat=(t+i*.693)%(4.37+i*.289)
   p.speak(p===speaker[k]?jaw:0,span(beat,.12,.19,.211,.291))
  })
  const voice=i=>i===k?span(t,lines[k][0],lines[k][0]+.16,(lines[k+1]?.[0]??60)-.52,(lines[k+1]?.[0]??60)-.10):0
  const x=cartX(t),walk=1-at(t,7.77,8.63),push=at(t,impact,impact+1.24)
  const path=Math.min(0,x),cycle=path*4.68,turn=at(t,7.76,9.12),aside=at(t,31.7,34)
  const startle=span(t,23.85,24.43,27,28.76),boarding=t>=54
  const look=at(t,23.8,25)
  const entrance=at(t,23.2,28.08),withdraw=at(t,32.83,35.49)
  for(const p of gang)p.base.visible=t<50.79||boarding
  guard.base.visible=t>24.4&&t<46.5
  handler.base.visible=t>21.5&&t<36.54
  porter.base.visible=t>38.4&&!boarding
  if(boarding){
   // Controcampo nel corridoio passeggeri dopo lo stacco temporale.
   const go=at(t,55.58,57)
   giuseppe.place(t,18+.5*go,.1, .31+.97*go,go,go*6,voice(11))
   giuseppe.left.arm(.37+.64*(1-go),.36,.19)
   giuseppe.head.rotation.y-=.21*(1-go)
   barbara.place(t,16.98,-.19,1.08,0,0)
   barbara.head.rotation.y+=.24*at(t,54.64,55.55)
   miky.place(t,17.4,-.54,.72,0,0)
   miky.head.rotation.x+=.18*span(t,54.84,55.14,55.22,55.43)
   kate.place(t,18.79,-.67,-.39,0,0)
   kate.head.rotation.y+=-.28+.71*go
   key(t);rex(t)
   return
  }
  // All'entrata Miky accompagna il carrello. Quando lo lascia risale al
  // fianco degli altri, mostra la chiave e la ripone prima dell'ispezione.
  const halt=at(t,8.24,9.72),back=sin(PI*halt)
  const question=span(t,5.4,6.18,6.75,7.37),shrug=span(t,7.24,7.82,9.17,9.92)
  const recoil=span(t,29.91,30.37,30.98,31.67),point=span(t,30.9,31.39,32.74,33.67)
  barbara.place(t,path-2.214-.25*aside,-.42-.26*aside,1.31-.74*turn+.26*look-.20*question,walk+.3*sin(PI*aside),cycle+1.82+aside*6,voice(1)+voice(6))
  barbara.spine.rotation.z+=.076*shrug-.09*recoil
  const listen=span(t,9.21,10.64,13.97,16.3),surprise=span(t,43.74,44.47,47.87,49.34)
  barbara.head.rotation.y+=.16*turn-.32*question-.23*recoil+.28*point+.41*listen
  barbara.spine.rotation.y+=.23*listen
  barbara.head.rotation.x+=.28*point-.16*recoil
  barbara.head.rotation.z+=.12*shrug-.06*point
  if(t>5.32){
   barbara.left.arm(.08+question*1.8+shrug*.62+point*1.31,.1+.57*question+.85*shrug,.06+.69*shrug+.29*point)
   barbara.right.arm(.04+shrug*.52+point*.45+.31*surprise-.26*walk*sin(cycle+1.82),.09+1.04*shrug+.9*point+1.63*surprise,.04+.57*shrug)
   barbara.right.reach(-2.141,1.488,-.285,recoil)
  }
  const offer=span(t,9.86,10.64,12.42,13.69),money=span(t,12.12,12.91,14.31,15)
  const count=span(t,44.22,45,48.55,49.12)
  miky.place(t,path-1.018+.016*halt-.09*aside,track-1.242*halt-.42*aside,PI/2-2.11*halt+1.02*at(t,13.53,15.29)+.32*look,walk+.84*back,cycle+halt*8.83,voice(2)+voice(9))
  miky.head.rotation.y+=-.27*offer+.27*money+.49*count
  miky.head.rotation.z-=.12*money
  miky.head.rotation.x+=.18*look+.081*count+.089*sin(t*7)*count-.067*offer
  miky.right.arm(.13+.64*offer+.37*count,.24+1.44*offer+.94*count,.14+.14*offer+.2*count)
  miky.left.arm(.14+.78*money+count*(.66+.16*sin(t*7)),.11+.93*money+.86*count,.08+.26*money+.31*count)
  const handles=(p,weight)=>{
   for(const a of [p.left,p.right])a.reach(x-.559,1.018,track-.191*a.dir,weight)
  }
  handles(miky,1-at(t,8.21,8.64))
  key(t)
  const calm=span(t,19.86,20.54,23.31,23.96),message=span(t,20.68,21.25,22.07,22.64)
  giuseppe.place(t,path+.047-.41*aside,-.674-.66*aside,.56+.977*(1-turn)+.21*look,walk+.49*sin(PI*aside),cycle+3.01+aside*7,voice(4))
  const toKate=span(t,14.18,15.25,19.41,20.73),phone=span(t,45.68,46.84,47.78,48.91)
  giuseppe.head.rotation.y+=.33*calm+.45*startle+.41*toKate-.32*phone
  giuseppe.spine.rotation.y+=.22*toKate
  giuseppe.head.rotation.x+=.22*look-.044*calm+.16*phone
  giuseppe.head.rotation.z+=.12*message
  giuseppe.spine.rotation.z-=.055*startle
  giuseppe.left.arm(.12+.57*calm+.22*startle+.31*walk*sin(cycle+3.01),.21+calm*(.86+.25*sin(t*5)),.04+.48*calm)
  giuseppe.right.arm(.11+.41*message+.61*phone,.02+.11*message+.17*phone,.046+.1*calm)
  const ask=span(t,14.9,15.68,16.54,17.41),bag=span(t,16.77,17.64,19.72,20.33)
  const warn=span(t,48.51,49.28,50.86,51.58)
  const watch=span(t,33.72,36.03,43.32,45.11),gasp=span(t,24.21,25.06,29.52,31.12)+span(t,39.8,40.93,43.25,44.93)
  kate.place(t,path+1.132+.17*aside,-.447-.74*aside,1.51-2.04*turn+.96*look+.45*warn-.686*watch-.243*ask,walk+.52*sin(PI*aside),cycle+4.4+aside*7,voice(3)+voice(10))
  kate.head.rotation.y+=-.364*ask-.16*bag+.44*warn-.37*watch-.24*startle
  kate.head.rotation.x+=.37*bag+.21*look-.16*warn
  kate.head.rotation.z-=.158*ask+.04*bag
  kate.right.arm(.08+.68*ask+.98*bag+1.32*warn+.45*gasp-.27*walk*sin(cycle+4.4),.1+1.24*ask+.04*bag+.12*warn+1.74*gasp,.08+.24*ask+.23*bag+.15*warn,-.12*bag+.35*warn)

  if(handler.base.visible){
   handler.place(t,2.38+4.8*(1-entrance)+.26*withdraw,.93+2.86*withdraw,-1.34+.84*withdraw,sin(PI*entrance)+.53*sin(PI*withdraw),-entrance*34+withdraw*6,voice(5))
   handler.right.arm(.42+.29*withdraw,.47,.12)
   handler.left.arm(.11+.99*voice(5),.09+.38*voice(5),.17)
   handler.head.rotation.x+=.36-.4*at(t,27.7,28.49)
   handler.head.rotation.y+=.23-.63*at(t,27.7,28.49)
  }
  rex(t)
  if(guard.base.visible){
   const arriving=at(t,24.61,30.42),front=at(t,34.81,36.83),step=sin(PI*front)
   const order=span(t,33.45,34.17,35.05,35.82),crouch=span(t,36.22,37.13,39.14,40.86)
   const follow=at(t,43.32,44.52)
   const lean=span(t,38.2,38.95,39.6,40.93)
   guard.place(t,1.89+5.15*(1-arriving)-1.89*front,-.19+.23*front,-1.47+.54*arriving+.93*front+.96*follow,.91*sin(PI*arriving)+.9*step,-arriving*40-front*15,voice(7)+voice(8),.61*crouch+.16*lean)
   guard.spine.rotation.x+=.47*crouch+.24*lean+.216*span(t,42.43,43.32,43.66,44.36)
   guard.head.rotation.x+=.34-.28*order-.34*crouch-.11*grip(t)+.15*follow
   guard.head.rotation.y+=-.18*order+.39*follow-.34*span(t,42.01,42.64,42.87,43.47)
   guard.right.arm(.12+1.17*order+.31*crouch,.11+.71*order,.04+.21*order)
   guard.left.arm(.07+.22*crouch,.16,.08)
   const tilt=opened(t),unlatch=span(t,36.24,36.95,37.53,37.94)
   const hover=span(t,37.05,37.51,39.24,39.55)
   const b=brick(t),out=at(t,drop,drop+.39)
   for(const a of [guard.left,guard.right]){
    a.reach(.337*a.dir,.814,.461,hover)
    a.reach(.21*a.dir,.682+.05*cos(tilt)+.67*sin(tilt),track+.324+.05*sin(tilt)-.67*cos(tilt),unlatch)
    // Dopo il lancio le mani conservano lo slancio. Richiamarle in
    // posizione di riposo nel fotogramma dell'urto produrrebbe uno scatto.
    a.reach((.266+out*.099)*a.dir,high+.039-.217*out,track+.1-.205*out,span(t,43.04,drop,43.78,44.68))
    a.reach(b.x+.266*a.dir,b.y+.039,b.z,grip(t))
   }
  }
  if(porter.base.visible){
   const arrive=at(t,38.52,42.95)
   porter.place(t,x-1.018-4.37*(1-arrive),track,PI/2,.92*sin(PI*arrive)+push,arrive*20+x*4.43)
   porter.spine.rotation.x+=.082*push
   handles(porter,at(t,42,42.99))
  }
 }
}
