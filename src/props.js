import * as T from 'three'
import {add,bake,box,canvasTexture,paint,PI,prop,tube} from './graphics.js'

const navy=0x1c303f,zinc=0xb3c3bb,iron=0x49616c,black=0x111921
const paper=0xeeddb7,brass=0xc08433,gold=0xf4be57,teal=0x286266,red=0xb13c2b
const sides=[-1,1]

function finish(g){
 bake(g)
 g.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  o.castShadow=true
 })
 return g
}

// Il passe-partout e i listelli sono un'unica mesh. In 3D serve solo la
// texture da cornice. Il lettore dello zaino richiede la foto a piena scala.
export function paintingFrame(g,item,code){
 const wood=new T.Group()
 const w=item.id==='a3'?.98:1.215,h=1.61
 box(wood,0,0,0,w,h,.064,0x38211b)
 box(wood,0,0,.033,w-.08,h-.08,.012,0xf1dfbc)
 for(const side of sides){
  box(wood,side*(w-.065)/2,0,.045,.065,h,.034,0x62362a)
  box(wood,0,side*(h-.065)/2,.045,w-.13,.065,.034,0x784132)
  box(wood,side*(w-.112)/2,0,.065,.014,h-.108,.01,brass)
  box(wood,0,side*(h-.112)/2,.065,w-.096,.014,.01,brass)
  for(const end of sides)box(wood,side*(w-.058)/2,end*(h-.058)/2,.064,.03,.03,.011,gold)
 }
 const frame=add(g,bake(wood),0,1.12,0)
 if(item.id==='a4')frame.rotation.y=PI
 const map=new T.TextureLoader().load('/art/'+code+'-cornice.webp',texture=>{
  const aspect=texture.image.naturalWidth/texture.image.naturalHeight
  const height=Math.min(h-.18,(w-.18)/aspect)
  picture.scale.set(height*aspect,height,1)
  picture.visible=true
 })
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=2
 const picture=add(frame,new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map})),0,0,.044)
 picture.visible=false
 return 2.19
}

// One small sheet supplies all eight printed props and the crew card.
// The in-game reading panel remains the source of the complete clue.
let stationery
function prints(){
 if(stationery)return stationery
 const tile=224,rows=3
 const atlas=canvasTexture(tile*rows,tile*rows,c=>{
  function rect(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
  function text(t,x,y,size,color='#23384b',max=192,face='"Barlow Condensed",sans-serif'){
   c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
   c.font='700 '+size+'px '+face;c.fillText(t,x,y,max)
  }
  function disk(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
  const navy='#1a3641',red='#a3352c',white='#faf4df',blue='#36717e'
  const headers=['KATE','GIORNALE DI BORDO','BAR DI PRUA','CARICO','REGISTRO MEZZI','CONSEGNA','NOSTROMO','SERVIZIO','EQUIPAGGIO']
  headers.forEach((title,i)=>{
   c.save()
   c.translate((i%3)*tile,Math.floor(i/3)*tile)
   const tone=[red,navy,navy,red,navy,blue,navy,red,navy][i]
   rect(0,0,tile,tile,[white,'#dbcfac',white,'#d7c08d','#f4e3bf','#e3bf66','#e5e3c9','#efe2c4',white][i])
   if(i===8){
    rect(0,0,tile,51,navy);rect(0,51,tile,6,'#e7a640')
    text(title,111,27,34,white)
    rect(13,69,76,89,'#59919d')
    disk(51,99,19,'#233c4d')
    rect(27,124,48,34,'#233c4d')
    text('COSTANZA I',151,80,24,navy,108)
    text('03',149,121,47,red)
    rect(95,150,117,6,blue)
    for(let k=0;k<37;k++)rect(16+k*5,172,1+(k*7%5),28,navy)
   }else if(i===0){
    for(let k=0;k<8;k++)rect(12,46+k*22,198,2,'#83a0a9')
    rect(38,5,2,214,'#c85755')
    c.translate(5,17);c.rotate(-.128)
    text('Per voi',106,24,32,'#35486c',135,'Georgia,serif')
    c.textAlign='left';c.fillStyle='#253755';c.font='italic 19px Georgia, serif'
    const lines=['A poppa, tra','i letti, cerca','la chiave.','Poi vai al bar!']
    for(let k=0;k<lines.length;k++)c.fillText(lines[k],44,56+k*22,137)
    text('Kate',104,169,32,'#34466c',92,'Georgia,serif')
    disk(148,165,7,red);disk(159,165,7,red)
    c.beginPath();c.moveTo(141,167);c.lineTo(154,183);c.lineTo(166,167);c.fillStyle=red;c.fill()
   }else if(i===1){
    text(title,112,29,26,navy,197,'Georgia,serif')
    rect(9,49,206,5,navy);text('LAMPEDUSA',113,69,31,red)
    for(let j=0;j<3;j++)for(let k=0;k<16;k++)rect(12+j*69,91+k*7,46+(13*k+j*3)%17,3.8,navy)
    rect(76,88,137,64,'#94a59d')
    rect(84,131,117,11,navy);rect(96,110,93,21,white);rect(146,98,17,12,red)
    for(let j=0;j<9;j++)rect(102+j*9,116,6,7,navy)
   }else if(i===2){
    text(title,112,26,25,navy)
    rect(14,48,196,2,navy)
    for(const [j,label] of ['CAFFÈ','ARANCINA','ACQUA'].entries()){
     text(label,67,72+j*27,18,navy,88)
     rect(126,72+j*27,65-j*6,3,navy)
    }
    rect(14,142,196,3,navy);text('RICEVUTA',109,161,17,navy)
    for(let j=0;j<31;j++)rect(43+j*4.5,181,j%3+1,19,navy)
    c.strokeStyle='#a3773b75';c.lineWidth=5;c.beginPath();c.arc(198,154,38,0,PI*1.73);c.stroke()
   }else{
    rect(9,9,206,42,tone);text(title,112,31,29,white)
    text('COSTANZA I   /   '+String(i+1).padStart(2,'0'),112,65,17,tone)
    for(let k=0;k<9;k++){
     const y=83+13*k
     rect(13,y,198,1.3,blue)
     if(k<8){
      rect(19,y+4,38+(9*k)%53,4,navy)
      rect(125,y+4,27+(17*k)%32,4,navy)
     }
    }
    for(const x of [13,117,189,211])rect(x,82,1.3,108,blue)
    c.translate(173,171);c.rotate(-.35)
    c.strokeStyle=red;c.lineWidth=3.6;c.strokeRect(-36,-17,72,34)
    text(i===7?'ORDINE':i===6?'NOTA':'VISTO',0,0,18,red,63)
   }
   c.restore()
  })
 })
 atlas.anisotropy=4
 return stationery=new T.MeshLambertMaterial({map:atlas})
}
function sheet(g,i,x,y,z,w,d){
 const geo=new T.PlaneGeometry(w,d)
 const {uv}=geo.attributes
 for(let j=0;j<uv.count;j++){
  const u=(i%3+.017+uv.getX(j)*.966)/3
  const v=(2-Math.floor(i/3)+.017+uv.getY(j)*.966)/3
  uv.setXY(j,u,v)
 }
 const card=add(g,new T.Mesh(geo,prints()),x,y,z)
 card.rotation.x=-PI/2
 return card
}
function note(g,item){
 const k=Number(item.id.slice(1))-1
 const base=new T.Group()
 const w=k===1?.593:k===2?.29:.441,d=k===1?.547:k===2?.588:.59
 const board=k>=3&&k!==6,y=board?.052:.029
 if(board){
  box(base,0,.022,0,w+.089,.043,d+.116,k===5?0x8c522c:navy)
  box(base,-w*.461,.046,0,.017,.024,d+.076,brass)
 }
 box(base,0,y-.012,0,w,.024,d,paper)
 if(k===1||k===6){
  box(base,.017,.009,.012,w+.04,.016,d+.022,0x927c60).rotation.y=-.078
  box(base,.009,.016,.009,w+.024,.012,d+.018,0xd1bb93).rotation.y=-.042
 }
 sheet(base,k,0,y+.001,0,w,d)
 if(board){
  box(base,0,y+.016,-d*.493,.19,.014,.063,zinc)
  box(base,0,y+.029,-d*.493,.081,.017,.029,iron)
  for(const s of sides)box(base,s*.081,y+.022,-d*.49,.017,.012,.018,navy)
 }
 if(k===0||k===6){
  const pen=add(base,new T.Group(),w*.514,y+.021,.028)
  pen.rotation.y=-.193
  tube(pen,0,0,0,.016,.309,navy,.016,7).rotation.x=PI/2
  tube(pen,0,0,.17,.017,.039,brass,.001,7).rotation.x=PI/2
  box(pen,0,.016,-.087,.012,.014,.122,zinc)
  tube(pen,0,0,-.139,.019,.055,k?red:gold,.019,7).rotation.x=PI/2
 }
 if(k===2){
  // The end of the thermal receipt still curls back on itself.
  tube(base,0,.038,-d*.473,.033,w,paper,.033,9).rotation.z=PI/2
 }
 base.rotation.y=.189*Math.sin(k*4.833)+.106
 // Bake locally before attaching to a world-space pickup root.
 const scene=new T.Group();scene.add(base);g.add(finish(scene))
 return board?.808:.766
}

function key(g){
 const tray=new T.Group()
 box(tray,0,.042,0,.604,.079,.362,0x743d2b)
 box(tray,0,.077,0,.586,.029,.349,0x9b6242)
 box(tray,0,.097,0,.546,.022,.312,0x263e42)
 for(const s of sides){
  box(tray,s*.28,.104,0,.025,.031,.331,brass)
  box(tray,0,.104,s*.161,.568,.032,.019,brass)
 }
 const key=add(tray,new T.Group(),.046,.136,0)
 key.rotation.y=.176
 const ring=(x,z,r,wire,tone)=>{
  const m=add(key,new T.Mesh(new T.TorusGeometry(r,wire,6,16),paint(tone)),x,0,z)
  m.rotation.x=PI/2
 }
 ring(-.072,0,.072,.019,gold)
 ring(-.167,.04,.05,.009,zinc)
 box(key,.09,0,0,.222,.03,.044,brass)
 box(key,.09,.014,-.011,.218,.014,.013,gold)
 for(const [i,t] of [.081,.043,.074].entries())box(key,.115+i*.037,-.004,.011+t*.5,.024,.027,t,gold)
 tube(key,-.205,-.002,.068,.07,.029,brass,.068,10)
 tube(key,-.205,.013,.068,.057,.011,teal,.056,10)
 box(key,-.205,.023,.068,.068,.008,.014,paper)
 const scene=new T.Group();tray.rotation.y=-.498;scene.add(tray);g.add(finish(scene))
 return .879
}
function badge(g,item){
 const caseBody=new T.Group()
 box(caseBody,0,.075,0,.604,.143,.437,navy)
 box(caseBody,0,.134,0,.613,.052,.447,iron)
 box(caseBody,0,.155,0,.589,.016,.409,black)
 box(caseBody,0,.171,.011,.363,.024,.344,zinc)
 sheet(caseBody,8,0,.184,.011,.347,.321)
 for(const s of sides){
  box(caseBody,s*.274,.095,0,.025,.193,.45,zinc)
  box(caseBody,s*.222,.171,-.193,.072,.042,.062,brass)
  box(caseBody,s*.149,.112,.228,.044,.094,.035,steelHardware)
 }
 const back=new T.Group()
 for(const s of sides){
  box(back,s*.26,.208,0,.081,.423,.047,iron)
  box(back,s*.241,.208,-.029,.026,.41,.026,zinc)
  box(back,0,.208+s*.185,0,.551,.054,.047,iron)
  box(back,0,.208+s*.177,-.029,.439,.018,.023,zinc)
 }
 box(back,0,.401,-.015,.198,.064,.046,navy)
 box(back,0,.401,-.039,.089,.031,.023,brass)
 // Opaque bevels batch together. Only the small locker window uses alpha.
 finish(back)
 const glass=add(back,new T.Mesh(new T.PlaneGeometry(.446,.336),
  new T.MeshLambertMaterial({color:0x84b9bf,side:T.DoubleSide,transparent:true,opacity:.207,depthWrite:false})),0,.208,.006)
 glass.material.forceSinglePass=true
 const lock=new T.Group()
 const handle=add(lock,new T.Mesh(new T.TorusGeometry(.047,.01,5,10,PI),paint(gold)),0,.187,.246)
 handle.rotation.x=-.167
 box(lock,0,.126,.253,.123,.119,.047,brass)
 box(lock,0,.121,.279,.016,.047,.012,black)
 finish(lock)
 const shell=new T.Group()
 add(shell,finish(caseBody))
 add(shell,back,0,.207,-.196)
 shell.add(lock)
 shell.rotation.y=.493
 add(g,shell,.129,0,-.142)
 let previous=-1,open=0
 g.userData.updateProp=(t,active,hero,hidden,hasKey)=>{
  const dt=Math.max(.001,Math.min(.2,t-previous))
  const near=active||Math.hypot(hero.x-item.x,hero.z-item.z)<2.438
  const target=hasKey&&near?1:0
  open=previous<0?target:T.MathUtils.lerp(open,target,1-Math.exp(-dt*7.9))
  previous=t
  back.rotation.x=PI*.5-open*1.892
  lock.visible=!hasKey
 }
 back.rotation.x=PI*.5
 return .863
}
const steelHardware=0x93aaad

// The interaction point is in front of the door. Backing each locker
// away from that point leaves a clear footprint for the hidden hero.
const facing=[0,-PI/2,PI/2,-PI/2,PI/2,0,0,0,-PI/2,PI,-PI/2,PI/2]
function locker(g,item,n){
 const deck=n>=9,garage=n>=5&&!deck
 const trim=deck?0xe2dbbd:garage?0x527481:0x365767
 const edge=deck?red:garage?gold:brass
 const boxColor=deck?0x809394:garage?0x243b4c:0x42312b
 const angle=facing[n],x=Math.sin(angle),z=Math.cos(angle)
 const setback=1.216,offset=n===5?-.371:0
 const root=add(g,new T.Group(),-setback*x+offset*z,0,-setback*z-offset*x)
 root.rotation.y=angle
 const frame=new T.Group()
 box(frame,0,.063,0,.846,.126,.599,black)
 box(frame,0,.137,0,.991,.126,.731,boxColor)
 box(frame,0,1.035,-.297,.913,1.737,.124,black)
 for(const s of sides){
  box(frame,s*.453,1.011,0,.083,1.761,.718,boxColor)
  box(frame,s*.465,1.01,0,.073,1.719,.594,trim)
  box(frame,s*.42,1.03,.344,.057,1.67,.054,iron)
  for(const a of [-.222,.222])box(frame,s*.503,1.007,a,.013,1.598,.027,boxColor)
  for(const y of [.348,1.741])box(frame,s*.501,y,0,.017,.05,.683,edge)
 }
 box(frame,0,1.935,0,1.008,.109,.734,boxColor)
 box(frame,0,1.989,0,1.021,.038,.746,zinc)
 box(frame,0,1.857,.337,.942,.041,.086,edge)
 box(frame,0,.198,.338,.924,.031,.071,zinc)
 box(frame,0,1.581,.043,.762,.043,.047,zinc)
 for(const s of sides)box(frame,s*.231,1.44,.044,.024,.293,.034,iron)
 root.add(finish(frame))

 const door=new T.Group()
 box(door,.416,.998,0,.822,1.652,.051,trim)
 box(door,.416,.996,.023,.738,1.538,.025,boxColor)
 box(door,.416,.996,.035,.683,1.497,.024,trim)
 for(const y of [.459,1.546]){
  for(let j=0;j<4;j++){
   const h=y+j*.047
   box(door,.416,h,.054,.489,.028,.021,black)
   box(door,.416,h+.016,.065,.492,.013,.028,steelHardware).rotation.x=.32
  }
  tube(door,0,y,.034,.023,.139,brass,.023,7)
 }
 box(door,.416,1.31,.048,.431,.213,.035,navy)
 box(door,.416,1.226,.07,.421,.033,.026,edge)
 if(deck){
  const ring=add(door,new T.Mesh(new T.TorusGeometry(.064,.019,5,12),paint(paper)),.417,1.338,.071)
  ring.rotation.z=.173
  for(const s of sides)box(door,.417+s*.061,1.339,.089,.025,.042,.016,red)
 }else{
  // Tiny coat-hanger pictogram in the bronze nameplate.
  for(const s of sides)box(door,.414+s*.056,1.353,.072,.135,.017,.028,paper).rotation.z=-.49*s
  box(door,.415,1.319,.072,.248,.017,.028,paper)
  box(door,.415,1.393,.072,.019,.036,.027,paper)
 }
 if(garage||deck){
  for(const y of [.319,1.744])box(door,.415,y,.053,.648,.046,.026,edge)
 }
 box(door,.703,.994,.061,.084,.257,.038,black)
 box(door,.708,.997,.117,.042,.197,.062,zinc)
 for(const a of sides)box(door,.71,.996+a*.091,.082,.041,.032,.099,zinc)
 box(door,.71,.819,.071,.061,.052,.04,brass)
 add(root,finish(door),-.416,0,.363)
 let shutter=.066,previous=0,inside=false
 g.userData.updateProp=(t,active,hero,hidden)=>{
  const selected=!!hidden&&active
  if(selected!==inside){shutter=.472;inside=selected}
  const dt=Math.max(.001,Math.min(.2,t-previous));previous=t
  const dx=hero.x-item.x,dz=hero.z-item.z
  const away=dx*x+dz*z
  const side=dx*z-dz*x-offset
  const overlap=Math.abs(side)<.653&&Math.abs(away+setback)<.566
  // These are scenery, not new collision volumes. Hide a locker if
  // someone walks directly through its old non-solid interaction space.
  root.visible=selected||!overlap
  const target=selected?0:active&&away>-.036?.436:.066
  shutter+=(target-shutter)*(1-Math.exp(-dt*10.4))
  door.rotation.y=-shutter
 }
 return 1.581
}

function hedge(g,item,n){
 const east=n===13
 // Fill a gap in the existing oleander bed or the cypress verge. A
 // narrow recess on the near side is the refuge, not a steel locker.
 const patch=add(g,new T.Group(),east?-1.368:-.977,0,east?.041:-.179)
 const planter=new T.Group()
 box(planter,0,.06,0,.874,.117,1.637,0xd3c2a7)
 box(planter,0,.119,0,.733,.025,1.499,0x563f32)
 for(const s of sides){
  const b=prop(planter,east?'oleandro':'yucca',0,.129,s*.347)
  b.rotation.y=1.317*s
  b.scale.setScalar(east?1.06:.951)
 }
 patch.add(finish(planter))
 let start=-2,inside=false
 g.userData.updateProp=(t,active,hero,hidden)=>{
  const selected=!!hidden&&active
  if(inside!==selected){inside=selected;start=t}
  const elapsed=t-start
  patch.rotation.z=elapsed<.63?Math.sin(22*elapsed)*Math.exp(-elapsed*5.67)*.093:0
 }
 return 1.058
}

export function interactionProp(g,item){
 if(item.id==='chiave')return key(g)
 if(item.id==='badge')return badge(g,item)
 if(item.type==='note')return note(g,item)
 const n=Number(item.id.slice(1))
 return n>=12?hedge(g,item,n):locker(g,item,n)
}
