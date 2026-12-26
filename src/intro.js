import {lanterns,pierLights,seaBirds,harbourMaterials,harbourVillage,exhaust} from './quayside.js'
import * as T from 'three'
import {V,PI,add,box,tube,paint,prop,bake,glow,sign,canvasTexture,cos,sin} from './graphics.js'
import {shadows} from './video.js'
import {seascape} from './sea.js'
import {at,cartX,company,luggage,fragment,release,impact,numberPlate} from './director.js'

export const lines=[
 [0,'capitano','Porto Empedocle. Ultima chiamata per Linosa e Lampedusa.'],
 [5,'barbara','O ragazzi, s’è presa la nave! Ma la cabina chi ce l’ha?'],
 [10,'miky','Mbare, la sette! Ho pagato io. Poi facciamo i conti in Bitcoin.'],
 [15,'kate','Amore, perché hai messo il panetto di fumo nella MIA valigia?'],
 [20,'giuseppe','Kate, tranquilla. Chi vuoi che se ne accorga?'],
 [24,'carabiniere','Uè, brigadiè! Guardate a Rex, s’è impuntato vicino ’a valigia!'],
 [30,'barbara','O bischero… il cane! Minchia, proprio ora!'],
 [34,'carabiniere','Guagliù, aprite. Mo’ vediamo che profumo è questo.'],
 [39,'carabiniere','E che è, nu mattone? Questo ce lo teniamo noi.'],
 [44,'miky','Minchia, si è rotto! Uno, due… quindici pezzi, mbare!'],
 [49,'kate','Il carrello! Sta perdendo i pezzi per tutti i ponti!'],
 [54,'giuseppe','Tutti in cabina sette. Prima di Lampedusa ne rivoglio almeno otto.']
]
export const speakers={carabiniere:'Brigadiere',giuseppe:'Giuseppe',kate:'Kate',barbara:'Barbara',miky:'Miky',capitano:'Comandante'}

// A poppa il piano di carico è a due metri sul mare. Banchina, rampa e
// garage condividono la stessa quota e gli stessi assi, in metri.
const shoreX=-78,seaLevel=2
const navy=0x172b3e,rail=0x81a5ad,brass=0xf5ab33,cream=0xffefcf
const fixed=(parent,group)=>{
 const merged=bake(group)
 merged.traverse(m=>{if(m.isMesh)m.receiveShadow=true})
 parent.add(merged)
}
function bar(g,a,b,r,color){
 const v=V(...b).sub(V(...a)),pos=V(...a).addScaledVector(v,.5)
 const m=tube(g,...pos,r,v.length(),color,r,6)
 m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
 return m
}
// Pavimento del molo e della poppa. Le giunzioni sono in metri e la
// luce radente si muove col punto di osservazione.
function groundFinish(material,common,garage=false){
 material.customProgramCacheKey=()=>garage?'garage-piano-1':'banchina-piano-1'
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,common)
  const header='uniform sampler2D qPaper;\nvarying vec3 qDeck;\n'
  shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',
   'qDeck=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
  shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 local=vec2(qDeck.x+78.,qDeck.z);
   ${garage?'if(qDeck.y<2.06){':''}
   vec3 grains=texture2D(qPaper,local*vec2(.182,.297)).rgb;
   vec2 seam=abs(fract(local*vec2(.38,.47))-.5);
   float hollow=1.-smoothstep(.15,.83,grains.r+.17*grains.b);
   float join=max(smoothstep(.494,.5,seam.x),smoothstep(.494,.5,seam.y));
   float railMark=abs(abs(local.y-.64)-1.01);
   float tire=(1.-smoothstep(.09,.24,railMark))*step(.27,grains.b);
   outgoingLight*=.95+.19*grains.b-.39*hollow-.23*join-.29*tire;
   vec3 dirToEye=normalize(cameraPosition-qDeck);
   vec2 lamp=vec2(8.42*floor((local.x+8.64)/8.42)-4.29,-1.64);
   vec3 dirToKey=normalize(vec3(lamp.x-local.x,4.1,lamp.y-local.y));
   float streak=pow(max(.0,dot(dirToEye,dirToKey*vec3(-1.,1.,-1.))),15.);
   outgoingLight+=mix(vec3(.32,.147,.05),vec3(.061,.32,.38),step(.0,lamp.x))*streak*hollow;
   ${garage?'}':''}
   #include <opaque_fragment>`)
 }
 return material
}
function asphalt(group,common){
 // Graniglia, piccole pozze e fughe nei lastroni. La trama viene preparata
 // una sola volta e riusata anche per attenuare i riflessi sul cemento.
 const texture=canvasTexture(512,512,(c,w,h)=>{
  let state=417
  const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296)
  const data=c.createImageData(w,h)
  for(let i=0;i<w*h;i++){
   const x=i%w,y=i>>9,stain=sin(x*.062+sin(y*.029)*2.1)*cos(y*.033)+sin((x+y)*.027)
   const f=123+rand()*35+7*stain+15*Math.min(0,stain+.4)
   data.data.set([f-12,f-7,f+1,255],i*4)
  }
  c.putImageData(data,0,0)
  c.strokeStyle='#39404c';c.lineWidth=2;c.strokeRect(0,0,w,h)
  c.fillStyle='#19243940'
  for(let i=0;i<1450;i++)c.fillRect(rand()*w,rand()*h,rand()*2.2,rand()*2.3)
  for(let i=0;i<46;i++){
   c.strokeStyle='rgba(27,30,36,'+(.03+rand()*.16)+')'
   let x=rand()*w,y=rand()*h
   c.beginPath();c.moveTo(x,y)
   for(let j=0;j<7;j++)c.lineTo(x+=rand()*7,y+=rand()*9-3.1)
   c.stroke()
  }
 })
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.repeat.set(14,5);texture.anisotropy=4
 const mesh=add(group,new T.Mesh(new T.PlaneGeometry(34,12),new T.MeshStandardMaterial({
  map:texture,roughness:.99,roughnessMap:texture,metalness:.095,bumpMap:texture,bumpScale:.013
 })),-11,0,2)
 mesh.rotation.x=-PI/2;mesh.receiveShadow=true
 groundFinish(mesh.material,common)
}

function harbourSign(g,solid,lights){
 const x=-6.291,z=-3.33
 for(const s of [-1,1]){
  tube(solid,x+s*.91,1.58,z,.055,3.16,rail)
  box(solid,x+s*.91,.17,z,.18,.34,.19,navy)
 }
 box(solid,x,2.4,z,3.18,1.27,.14,navy)
 const map=canvasTexture(1024,328,(ctx,w,h)=>{
  ctx.fillStyle='#123956';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#a5d5db';ctx.lineWidth=6;ctx.strokeRect(12,12,w-24,h-24)
  ctx.fillStyle='#fac256';ctx.fillRect(27,29,968,79)
  ctx.fillStyle='#142d40'
  ctx.font='bold 54px "Barlow Condensed",sans-serif'
  ctx.fillText('S I C I L I A',53,87);ctx.fillText('MOLO    02',756,87,203)
  ctx.fillStyle='#e8f4dd';ctx.font='bold 122px "Barlow Condensed",sans-serif'
  ctx.fillText('PORTO EMPEDOCLE',47,220,932)
  ctx.font='bold 49px "Barlow Condensed",sans-serif';ctx.fillStyle='#99cdd4'
  ctx.fillText('23:00     LINOSA     /     LAMPEDUSA',50,287,829)
  ctx.fillStyle='#ffc361'
  ctx.beginPath();ctx.moveTo(919,245);ctx.lineTo(961,268);ctx.lineTo(919,293);ctx.fill()
  // Riflesso delle due lampade e quattro tasselli nei bordi.
  for(const u of [210,814]){
   const halo=ctx.createRadialGradient(u,0,1,u,0,268)
   halo.addColorStop(0,'#ffdea86b');halo.addColorStop(1,'#ffdea800')
   ctx.fillStyle=halo;ctx.fillRect(u-270,0,540,h)
  }
  for(const px of [25,w-25])for(const py of [22,h-22]){
   ctx.fillStyle='#132232';ctx.beginPath();ctx.arc(px,py,6,0,PI*2);ctx.fill()
   ctx.fillStyle='#98a6a4';ctx.beginPath();ctx.arc(px,py-2,4,0,PI*2);ctx.fill()
  }
 })
 add(g,new T.Mesh(new T.PlaneGeometry(3.098,1.211),new T.MeshBasicMaterial({map})),x,2.4,z+.076)
 for(const sx of [-.91,.91]){
  box(solid,x+sx,3.08,z+.13,.45,.075,.42,navy)
  box(solid,x+sx,3.037,z+.23,.38,.012,.16,cream,false)
  lights.push([x+sx,3.02,z+.24,.84,0xffcf83])
 }
}

// Gli spigoli alti e i fissaggi a vista danno la scala del corridoio
// fra i carichi, anche quando il carrello passa a pochi cm da terra.
function freight(solid,x,z){
 prop(solid,'cassa',x,0,z)
 for(const side of [-1,1]){
  const face=z+side*1.14
  for(const y of [.059,1.94]){
   box(solid,x,y,face,3.8,.086,.049,0x76292a)
   for(const a of [-1,1]){
    box(solid,x+a*1.823,y,face,.169,.118,.089,0x4c4947)
    box(solid,x+a*1.823,y,face+side*.046,.076,.048,.019,0x171f25)
   }
  }
  for(const a of [-1,1]){
   box(solid,x+a*1.776,1,face,.057,1.82,.019,0x832e21)
   box(solid,x+a*1.46,.19,face,.487,.061,.061,0xf2bc70)
   for(const y of [.155,1.846])box(solid,x+side*1.914,y,z+a*.704,.063,.071,.637,0x774131)
  }
  box(solid,x+.978,1.35,face,.958,.542,.054,navy)
  box(solid,x+.978,1.35,face+side*.032,.881,.421,.014,0xc0ad83)
  for(const [y,w] of [[1.248,.642],[1.314,.348],[1.428,.534]]){
   box(solid,x+.626+w/2,y,face+side*.046,w,y>1.4?.082:.024,.016,navy)
  }
  box(solid,x-.81,1.28,face,.44,.44,.056,rail).rotation.z=PI/4
  box(solid,x-.81,1.28,face+side*.03,.397,.397,.015,navy).rotation.z=PI/4
  box(solid,x-.81,1.35,face+side*.042,.049,.173,.013,brass)
  box(solid,x-.81,1.185,face+side*.042,.042,.043,.013,brass)
 }
}
function pier(stage,common){
 const g=add(stage,new T.Group()),solid=new T.Group()
 asphalt(g,common)
 box(solid,-11,-1.23,2,34,2.44,12,0x293d53)
 const lights=[]
 harbourSign(g,solid,lights)
 for(let i=-21;i<5;i++){
  const x=i*1.25
  box(solid,x,.055,-3.902,1.24,.146,.204,i%2?navy:brass)
  if(i%4===0)prop(solid,'bitta',x,0,-3.48)
  if(i%2===0)box(solid,x,.004,3.06,1.33,.006,.065,0xe2d7ac)
 }
 for(const z of [-2.64,-2.53])box(solid,-11,.004,z,33.94,.008,.047,brass)
 for(const x of [-10.4,-3.7,3.2]){
  box(solid,x,.004,-2.07,.66,.006,.312,0x172334)
  for(let i=0;i<11;i++)box(solid,x-.3+i*.06,.009,-2.07,.022,.004,.293,0x5c6974)
 }
 for(const [x,z] of [[-17,-2.02],[-21,-1.86],[-16,4.35],[-13.65,4.7]]){
  freight(solid,x,z)
 }
 for(const x of [-22.63,-13.08,-4.29,3.83]){
  const z=-3.04
  tube(solid,x,.245,z,.156,.49,navy)
  tube(solid,x,2.33,z,.067,4.46,0x344655,.043)
  for(let i=0;i<4;i++)tube(solid,x,.65+i*.213,z,.072,.113,i%2?navy:brass)
  bar(solid,[x,3.85,z],[x,4.53,z+.89],.04,rail)
  box(solid,x,4.53,z+.637,.118,.099,1.42,rail)
  box(solid,x,4.51,z+1.4,.624,.148,.469,navy)
  box(solid,x,4.415,z+1.4,.527,.034,.388,cream,false)
  lights.push([x,4.31,z+1.4,4.26,0xffb358])
 }
 // Battagliola e salvagente arancio sul molo, con una cima fino alla poppa.
 for(let i=0;i<8;i++){
  const x=-12.7+i*2.35
  tube(solid,x,.467,-3.787,.036,.934,navy)
  for(const y of [.472,.916])if(i)bar(solid,[x-2.35,y,-3.787],[x,y,-3.787],.024,rail)
 }
 for(const x of [-11.4,2.25]){
  add(solid,new T.Mesh(new T.TorusGeometry(.298,.086,6,24),paint(0xeb521c)),x,.96,-3.636)
  for(let i=0;i<4;i++){
   const a=i*PI/2+PI/4
   box(solid,x+.302*cos(a),.96+.302*sin(a),-3.636,.18,.116,.159,cream).rotation.z=a
  }
 }
 for(const x of [-20,-5,0,5]){
  let last=[x,.46,-3.6]
  for(let i=1;i<=8;i++){
   const p=i/8,next=[x+(10-x)*p,.46+2.1*p-.71*sin(p*PI),-3.6-p*3.1]
   bar(solid,last,next,.038,0xa6936b);last=next
  }
 }
 for(const x of [-4.7,3.8]){
  box(solid,x,.32,-3.83,.07,.64,.088,rail)
  box(solid,x,.59,-3.80,.1,.152,.092,0x77dedb,false)
  lights.push([x,.61,-3.71,.83,0x53cbea])
 }
 lanterns(g,lights).value=.97
 fixed(g,solid)
 return g
}

// Portellone di poppa aperto, omesso nel modello da navigazione.
function hold(stage,common){
 const g=add(stage,new T.Group()),solid=new T.Group()
 box(solid,7.36,-.105,.64,2.72,.21,5.9,0x394751)
 for(let j=0;j<16;j++)box(solid,6.1+j*.168,.002,.64,.032,.006,5.89,0x687579)
 for(const side of [-1,1]){
  const z=.64+side*2.86
  for(const x of [6.12,7.35,8.6])tube(solid,x,.55,z,.051,1.1,brass)
  for(const y of [.56,1.1])bar(solid,[6,y,z],[8.95,y,z],.04,brass)
  box(solid,9.7,5.82,.64+side*7.7,1.92,16,9.61,0x354858)
  for(let i=0;i<28;i++)box(solid,8.69,i*.22,z,.23,.22,.21,i%2?navy:brass)
  for(let n=0;n<6;n++){
   const rz=z+side*(.8+1.53*n)
   box(solid,8.665,4.15,rz,.087,8.84,.113,0x263e50)
   box(solid,8.62,4.72,rz+.59*side,.066,1.087,.827,0x203142)
   box(solid,8.579,4.812,rz+.59*side,.022,.549,.689,n%3?0x316586:0xdfaa64,n%3!==0)
   for(let j=0;j<4;j++)box(solid,8.582,.73+.126*j,rz+.64*side,.09,.055,.919,navy)
  }
  for(const [y,h,c] of [[.18,.21,navy],[1.61,.12,rail],[1.83,.061,brass],[3.32,.561,0x264459]]){
   box(solid,8.591,y,.64+side*7.7,.089,h,9.43,c)
  }
  for(let n=0;n<10;n++){
   const rz=z+side*(.35+.852*n)
   box(solid,8.529,3.237,rz,.054,.041,.641,0x466278)
   box(solid,8.529,3.41,rz,.054,.041,.641,0x466278)
  }
  for(const y of [.4,2.12,2.97]){
   bar(solid,[8.457,y,z+side*.3],[8.457,y,z+side*8.342],.042,0x526576)
   for(let j=0;j<6;j++)box(solid,8.477,y,z+side*(.8+1.443*j),.144,.098,.082,navy)
  }
  box(solid,8.655,2.45,z,.17,1.49,.18,0xf5f2d1,false)
  glow(g,8.466,2.75,z,0x97e9f9,1.55)
  box(solid,19.65,1.99,.64+side*5.94,22.07,4,.161,0x71899a)
  for(let i=0;i<12;i++){
   const x=9.04+i*1.97
   box(solid,x,1.88,.64+side*5.7,.19,3.82,.47,0x41586c)
   box(solid,x,.41,.64+side*5.44,.2,.82,.055,0xdc9134)
   box(solid,x,.002,.64+side*1.96,1.28,.006,.087,0xe0b253)
  }
  for(const x of [10.94,16.05,22.52,27.7]){
   const z=.64+side*3.54
   if(x===16.05)freight(solid,x,z)
   else{
    prop(solid,'auto',x,0,z)
    for(const t of [-1,1]){
     box(solid,x+.49,.033,z+t*.975,.97,.066,.148,0x2a3643)
     box(solid,x+t*1.713,.064,z-.91*side,.152,.128,.223,brass)
    }
   }
  }
 }
 box(solid,9.12,9.45,0,1,10.75,24,0xc0ccd0)
 box(solid,9.12,4.44,.64,1,.91,6.34,navy)
 const signFront=sign(g,'COSTANZA I DI SICILIA',8.61,4.42,.64,5.93,.688,'#183447','#c4e7ea')
 signFront.rotation.y=-PI/2
 box(solid,19.6,-.087,.64,22,.174,12,0x526372)
 box(solid,19.6,4.04,.64,22,.25,12,0x455663)
 box(solid,30.52,2,.64,.186,4,12,0x516374)
 for(let i=0;i<8;i++){
  const x=9.4+i*2.83
  box(solid,x,3.76,.64,.208,.26,11.86,0x5a707f)
  for(const s of [-1,1]){
   box(solid,x,3.59,s*1.85+.64,.164,.045,1.27,0xd3f7ef,false)
   box(solid,x,.003,s*.24+.64,.144,.006,.73,0xecd488).rotation.y=-s*.746
  }
 }
 const beacon=glow(g,8.4,3.62,-2.19,0xff4711,1.74)
 sign(g,'GARAGE  /  CABINE ↑',20.17,2.31,-4.75,4.23,.638,'#163449','#f7dd93')
 fixed(g,solid)
 solid.traverse(m=>{
  if(m.isMesh&&m.material.isMeshLambertMaterial&&m.material.vertexColors)groundFinish(m.material,common,true)
 })
 return {g,beacon}
}

function lobby(stage,common){
 const g=add(stage,new T.Group()),solid=new T.Group()
 box(solid,18,1.53,-1.61,11,3.1,.19,0x8e9b9d)
 box(solid,18,.638,-1.443,11,1.29,.21,0x234760)
 box(solid,18,1.28,-1.32,11,.075,.071,brass)
 box(solid,18,-.07,0,11,.14,4.5,0x253546)
 box(solid,18,2.835,0,11,.122,4.5,0x657a80)
 const lights=[]
 for(const x of [14.8,16.2,19.25,21.04]){
  box(solid,x,1.19,-1.30,1.18,2.38,.118,navy)
  box(solid,x,1.14,-1.219,1.033,2.28,.113,0x77412e)
  box(solid,x,1.11,-1.151,.874,2.064,.037,0x93553e)
  box(solid,x+.375,1.024,-1.106,.102,.28,.05,brass)
  box(solid,x+.299,1.06,-1.045,.24,.055,.05,rail)
  box(solid,x,2.5,-1.307,.538,.054,.15,cream,false)
  lights.push([x,2.45,-1.18,1.18,0xffbb52])
 }
 lanterns(g,lights).value=.85
 const bronze=0xc79651,timber=0x5d3527
 for(const x of [16.2,19.25]){
  // Il bordo inferiore rimane sopra le teste durante la gestualità.
  if(x>17){
   box(solid,x,1.985,-1.12,.369,.282,.022,bronze)
   numberPlate(g,'07',x,1.985,-1.103,.338,.252)
  }
  for(const side of [-1,1]){
   const u=x+side*.545
   box(solid,u,1.128,-1.153,.064,2.28,.092,0x71442d)
   box(solid,u-side*.03,1.164,-1.091,.011,2.19,.018,bronze)
   for(const y of [.27,.35,1.91,2.04]){
    box(solid,u,y,-1.091,.059,.028,.02,navy)
   }
  }
  for(const y of [.698,1.786])box(solid,x,y,-1.119,.824,.035,.02,timber)
  box(solid,x,2.317,-1.18,1.18,.023,.04,bronze)
  tube(solid,x,1.695,-1.117,.027,.039,bronze,.027,10).rotation.x=PI/2
  tube(solid,x,1.695,-1.091,.015,.017,navy,.015,8).rotation.x=PI/2
 }
 for(const h of [.171,1.19,1.339,2.546]){
  box(solid,17.725,h,-1.302,1.762,.034,.052,bronze)
 }
 box(solid,17.725,1.072,-1.24,1.78,.084,.093,timber)
 for(let i=0;i<9;i++)box(solid,16.937+i*.197,.632,-1.334,.012,1.13,.027,navy)
 for(const x of [17.12,18.33])box(solid,x,1.02,-1.254,.13,.166,.081,bronze)
 for(const x of [16.2,19.25]){
  for(const s of [-1,1])box(solid,x+s*.403,1.095,-1.119,.043,2.053,.019,0x6b3225)
  for(let i=0;i<6;i++)box(solid,x,.229+i*.067,-1.112,.562,.026,.023,0x603727)
 }
 for(const s of [-1,1]){
  const x=17.725+s*.771
  box(solid,x,1.729,-1.47,.038,1.919,.089,rail)
  box(solid,x,2.17,-1.404,.075,.105,.05,brass)
 }
 box(solid,17.725,2.236,-1.472,1.467,.345,.056,bronze)
 sign(g,'CABINE   →',17.725,2.236,-1.441,1.417,.297,'#193d50','#ffdfa0')
 box(solid,17.725,2.48,-1.406,1.15,.048,.22,navy)
 box(solid,17.725,2.449,-1.374,1.11,.017,.089,0xffd69a,false)
 box(solid,17.725,1.733,-1.465,1.219,.539,.035,bronze)
 const plan=canvasTexture(384,160,(c,w,h)=>{
  c.fillStyle='#173847';c.fillRect(0,0,w,h)
  c.strokeStyle='#2d5264';c.lineWidth=1
  for(let i=0;i<400;i+=18){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i);c.stroke()}
  c.fillStyle='#658992'
  c.beginPath();c.moveTo(31,83);c.lineTo(335,83);c.lineTo(322,103);c.lineTo(33,103);c.fill()
  c.fillRect(34,68,263,14);c.fillRect(119,50,146,18);c.fillRect(235,37,42,12)
  c.fillRect(72,49,26,19);c.fillRect(253,20,3,18)
  c.fillStyle='#db903f';c.fillRect(72,49,26,6);c.fillRect(125,69,32,12)
  c.fillStyle='#658992';c.font='700 25px "Barlow Condensed",sans-serif';c.textAlign='center'
  c.fillText('COSTANZA I DI SICILIA',192,135)
 })
 add(g,new T.Mesh(new T.PlaneGeometry(1.158,.482),new T.MeshLambertMaterial({map:plan})),17.725,1.733,-1.441)
 fixed(g,solid)
 solid.traverse(m=>{
  if(!m.isMesh||!m.material.isMeshLambertMaterial||!m.material.vertexColors)return
  m.material.customProgramCacheKey=()=> 'porta-cabine-1'
  m.material.onBeforeCompile=shader=>{
   shader.uniforms.qPaper=common.qPaper
   shader.vertexShader='varying vec3 qWood;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n qWood=position;')
   shader.fragmentShader='varying vec3 qWood;\nuniform sampler2D qPaper;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
     vec3 grain=texture2D(qPaper,qWood.xy*vec2(1.05,.23)+.014*sin(qWood.y*3.)).rgb;
     outgoingLight*=.82+.13*grain.r+.119*grain.b;
     if(vColor.r>vColor.b*1.6){
      outgoingLight*=1.08-.47*grain.g;
     }
     #include <opaque_fragment>`)
  }
 })
 return g
}

// La scia è ancorata alla linea di galleggiamento, non al rollio dello
// scafo. Due getti di elica si aprono nel solco lasciato dalla poppa.
function shipWake(scene,time){
 const mat=new T.ShaderMaterial({
  uniforms:{time},depthWrite:false,transparent:true,
  vertexShader:`varying vec2 p;
   void main(){p=vec2(1.-uv.x,uv.y-.5);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float time;varying vec2 p;
   float hash(vec2 p){
    vec3 w=fract(p.xyx*vec3(.1301,.1031,.0887));
    w+=dot(w,w.yzx+33.33);
    return fract((w.x+w.y)*w.z);
   }
   float froth(vec2 q){
    vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
    float d=p.x*142.,z=abs(p.y*88.);
    vec2 uv=vec2((d-4.*time)*.24,p.y*33.);
    float f=froth(uv)*.58+froth(uv*2.7)*.29+froth(uv*6.)*.13;
    float wave=sin(d*.76+z-2.*time)*.47+f*2.1;
    float width=9.7+d*.208;
    float jet=1.-smoothstep(1.,4.+d*.082,abs(z-4.-wave-d*.14));
    float crest=1.-smoothstep(.2,1.5+.052*d,abs(z-width-wave));
    float wake=(.16+.63*jet+.57*crest)*smoothstep(.17,.79,f);
    wake*=(1.-smoothstep(width,width+4.,z))*smoothstep(0.,7.,d)*(1.-smoothstep(28.,139.,d));
    gl_FragColor=vec4(vec3(.41,.70,.79),wake);
    #include <colorspace_fragment>
   }`
 })
 const wake=add(scene,new T.Mesh(new T.PlaneGeometry(142,88),mat),-132,.055,0)
 wake.rotation.x=-PI/2
 return wake
}

// Il campo verticale conserva la quota degli occhi nei primi piani. La
// larghezza minima include le mani o il dettaglio importante su telefono.
function dockShot(frame,s,narrow){
 const along=cartX(s),path=Math.min(0,along),aside=at(s,31.7,34)
 const dolly=(a,b)=>.63*((s-a)/(b-a))+.37*at(s,a,b)
 const shot=(name,eye,aim,h,w,shift=0,vertical=-.10,roll=0)=>{
  eye[0]+=shoreX;eye[1]+=seaLevel;aim[0]+=shoreX;aim[1]+=seaLevel
  frame(name,eye,aim,h,w,shift*(1-.84*narrow),vertical,roll)
 }
 if(s<7.44){
  const u=dolly(5,7.44)
  shot('Molo 02',[path+2.01-.51*u,1.674-.72*u,5.89+1.23*narrow],
   [path-1.026+.52*u+.409*narrow,1.214-.37*u,-.57+.56*u],3.76-.61*u,4.86+.149*narrow,0,-.09)
 }else if(s<10){
  const u=dolly(7.44,10),x=path-2.214
  shot('Barbara',[x+.893-.283*u,1.464+.072*u,.736+.473*u],[x+.046,1.398+.065*u,-.416],1.197-.304*u,.866,.124)
 }else if(s<15){
  const u=dolly(10,15)
  shot('Cabina 07',[-1.987+.51*u,1.48+.115*u,.927-.187*u],
   [-1.146+.114*u,1.465+.048*u,-.548],1.025-.208*u,.864-.12*u,-.095)
 }else if(s<18.43){
  const u=dolly(15,18.43)
  shot('Kate',[.465-.226*u,1.43+.146*u,1.196-.233*u],[1.098,1.372-.056*u,-.423],1.124+.149*u,.984,-.114)
 }else if(s<20){
  const u=dolly(18.43,20)
  shot('La valigia',[.684-.31*u,2.184-.339*u,2.013],[0,.695,.583],1.164-.237*u,1.299,.02,-.087,-.044)
 }else if(s<24){
  const u=dolly(20,24)
  shot('Giuseppe',[.965+.11*u,1.509+.127*u,.75-.39*u],[.074,1.442+.087*u,-.665],1.053-.331*u,.891-.167*u,.115)
 }else if(s<25.81){
  const x=1.151+5.73*(1-at(s,21.2,25.62)),u=dolly(24,25.81)
  shot('Rex',[x-1.63+.99*u,.392+.11*u,3.08-.45*u],[x-.33,.593,.755],1.893-.474*u,1.87,-.036)
 }else if(s<28.16){
  const u=dolly(25.81,28.16)
  shot('Il fiuto',[.704-.53*u,.875+.159*u,2.21-.17*u],[.673,.741,.711],.849-.115*u,1.093,-.012)
 }else if(s<30){
  const u=dolly(28.16,30)
  shot('Richiamo',[1.028-.31*u,1.179+.26*u,2.38-.61*u],[2.312,1.404+.093*u,.9],1.322-.34*u,.934,-.173)
 }else if(s<34){
  const u=dolly(30,34),x=-2.214-.25*aside,z=-.42-.26*aside
  shot('Il cane!',[x+1.052+.224*u,1.577-.081*u,z+.85+.179*u],[x+.054,1.48-.06*u,z+.042],.81+.323*u,.72+.255*u,.113,-.086,.026-.041*u)
 }else if(s<36.54){
  const u=dolly(34,36.54),x=1.89*(1-at(s,34.81,36.83))
  shot('Alt',[x-1.556+.56*u,1.08+.69*u,1.9+.5*u],[x-.12,1.427-.264*u,-.08],1.42+.747*u,1.174,-.135)
 }else if(s<39.82){
  const u=dolly(36.54,39.82)
  shot('Ispezione',[-1.039+.41*u,2.356+.163*u,1.384-.323*u],[0,.716,.663],1.274-.404*u,.99+.14*(1-u),.018,-.085,-.052)
 }else if(s<42.81){
  const u=dolly(39.82,42.81),lift=at(s,39.82,40.93)
  shot('Sequestro',[-.793+.645*u,1.687-.27*u,1.994-.263*u],[-.054,1.132+.331*lift,.205],
   1.217-.316*u,.969-.062*u,-.054,-.057)
 }else if(s<44.51){
  const u=at(s,43.09,44.073),hit=Math.max(0,s-impact)
  const jolt=sin(hit*31)*.012*Math.exp(-hit*9)
  const x=.515-.379*u,y=1.277-.512*u,z=.616+.145*u,dy=.761+.361*u
  const dz=Math.sqrt(1.562**2-x*x-dy*dy)
  shot('Urto',[along+x,y+dy,z+dz],[along,y+jolt,z],1.199-.263*u,1.155,.039,-.104,-.049+jolt)
 }else if(s<46.51){
  const u=dolly(44.51,46.51)
  shot('Dispersione',[along+1.146-.814*u,.418+.274*u,2.915],[along-.075,.346,1.192],1.713-.144*u,1.835,-.052,-.163,.041)
 }else if(s<49){
  const u=dolly(46.51,49)
  shot('Quindici',[.121+.28*u,1.332+.101*u,.265],[-1.075,1.378+.069*u,-.937],1.279-.262*u,1.084,.135)
 }else if(s<50.79){
  const u=dolly(49,50.79)
  shot('Allarme',[1.613+.425*u,1.474,.631-.21*u],[1.381,1.355,-1.082],1.355-.107*u,.956,.136)
 }else if(s<52.44){
  const u=dolly(50.79,52.44)
  shot('Garage',[along+2.464-.484*u,.471-.19*u,2.289],[along-.227,.587,1.046],2.091-.398*u,2.07,-.07,-.189,-.037)
 }else if(s<54){
  const u=dolly(52.44,54),p=fragment(s,14)
  // Discesa su binario, indipendente dal rimbalzo. Il pacco può così
  // attraversare il centro dell'immagine, senza strappi nella ripresa.
  const fall=at(s,release(14)-.065,release(14)+.499)
  const dx=.496-.616*u,dz=Math.sqrt((1.182-.113*u)**2-dx*dx)
  shot('Ultimo pezzo',[p.x+dx,.791-.562*fall+.144*at(s,53,53.97),p.z+dz],[p.x,.714-.631*fall,p.z],1.043-.549*u,.704-.318*u,0,-.125,.035)
 }else{
  const u=dolly(54,57)
  shot('Appuntamento',[18.401-.78*u,1.479+.032*u,1.855-.11*u],[17.966+.35*u,1.404,.026],1.248+.356*u,1.116,-.207,-.013)
 }
}

function pierCoversFrame(camera){
 camera.updateMatrixWorld()
 const eye=camera.position,ray=V()
 for(const x of [-1,1])for(const y of [-1,1]){
  ray.set(x,y,.5).unproject(camera).sub(eye)
  if(ray.y>=0)return false
  ray.multiplyScalar((seaLevel-eye.y)/ray.y).add(eye)
  if(ray.x<shoreX-28||ray.x>shoreX+6||ray.z<-4||ray.z>8)return false
 }
 return true
}

export function cinema(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.05,1100),sea=seascape()
 scene.add(sea.group)
 const sky=add(scene,new T.HemisphereLight(0x98bfff,0x835291,1.34))
 const key=add(scene,new T.DirectionalLight(0xffad73,1.45),100,39,9)
 // Le ombre degli scali dipendono dal sole, non dalla camera.
 // Il fondale fisso richiede una sola mappa per ogni taglio a terra.
 shadows(key,54,512)
 key.castShadow=false
 key.shadow.intensity=.94
 key.shadow.autoUpdate=false
 key.shadow.normalBias=.054
 key.shadow.bias=-.0003
 scene.add(key.target)
 let sunlit=0
 const fill=add(scene,new T.DirectionalLight(0x71acff,.71),-55,65,56)
 scene.fog=new T.FogExp2(0x6a4992,.00143)
 const nave=prop(scene,'nave')
 const surface=harbourMaterials(sea,nave)
 const ports=['porto','linosa','lampedusa'].map(n=>prop(scene,n,20,0,-94))
 const windows=[]
 nave.traverse(o=>{
  if(!o.isMesh)return
  const m=surface.ferry(o)
  if(m.emissive.r>.01)windows.push(m)
 })
 exhaust(nave,surface.common)
 const {glass:streetLights,facades:houses,tender}=harbourVillage(ports,surface.common)
 if(tender)scene.add(tender.boat)
 const wake=shipWake(scene,sea.time)
 const spark=add(nave,new T.Group())
 const runningLights=lanterns(spark,[
  [44,26,12.4,2.6],[66.78,21.88,0,2.96,0xffe6bd],[-56,18,12.6,2.6],[-34,18,12.6,2.6],
  [49.1,14.15,12.73,2.26,0x54f3a5],[49.1,14.15,-12.73,2.26,0xff4232],
  [-36,15,12.9,6],[-24,14.7,12.9,5],[-10,17,13.7,4],[4,14.8,13,6],[15,19,13,4],[22.9,14.8,12.86,6],[30,14.8,12.86,6],[48,25.9,11.8,4],[58,16,10.6,4],[43.1,26.08,13.7,1.756,0x59ffbb]
 ].map(([x,y,z,size,c=0xff9836])=>[x,y,z,size,c]))
 const mast=glow(spark,39.95,38.93,3.46,0xff3816,2.41)
 const bowLamp=add(nave,new T.PointLight(0xffad5b,170,34),33,12,23)
 const sternLamp=add(nave,new T.PointLight(0x71bcff,330,49),-17,7,30)
 const lampposts=pierLights(ports[0])
 const fly=seaBirds(scene)
 const stage=add(scene,new T.Group(),shoreX,seaLevel,0)
 const dock=pier(stage,surface.common),garage=hold(stage,surface.common),corridor=lobby(stage,surface.common)
 // La grande sfera delle superfici fuse del garage arriverebbe fino
 // ai volti in banchina. Misura l'ingombro reale una volta sola.
 garage.g.updateWorldMatrix(true,true)
 const bay=new T.Box3().setFromObject(garage.g)
 const frameBox=new T.Frustum(),projection=new T.Matrix4()
 const props=add(stage,new T.Group()),cases=luggage(props),play=company(stage,lines)
 const rim=shadows(add(stage,new T.DirectionalLight(0xffba70,2.05),-4,6,-5),5.4,512)
 stage.add(rim.target)
 const skin=add(stage,new T.PointLight(0xffe6c6,3.2,5.4))
 const lamp=add(stage,new T.PointLight(0xffb05e,23,11),-4.29,4.1,-1.63)
 const blue=add(stage,new T.PointLight(0x63caee,27,12),3.83,4.1,-1.63)
 // Un attore poggia sulla banchina piena, che copre anche il tratto di
 // mare sotto i suoi piedi. Solo cielo, scafo e porto sono nel riflesso.
 // La camera della scena mantiene il livello originale su tutti gli oggetti.
 sea.surface.getReflectionCamera(camera).layers.set(1)
 // Al primo passaggio il renderer ci fornisce la sua canvas effettiva.
 // Come nel compositore di video.js, libera i riferimenti al contesto
 // perso prima che un cambio d'inquadratura ridimensioni il bersaglio.
 const reflection=sea.surface.getRenderTarget()
 // Prepara un materiale per fotogramma, mentre è ancora visibile il
 // traghetto. Al primo stacco non serve compilare tutto il cast in blocco.
 const pending=[]
 for(const eye of [camera,sea.surface.getReflectionCamera(camera)]){
  const seen=new Set()
  const roots=eye===camera?[stage,sea.group,ports[0],tender?.boat]:[sea.sky,ports[0],tender?.boat]
  for(const root of roots)root?.traverse(o=>{
   if((!o.isMesh&&!o.isSprite)||!o.material||seen.has(o.material))return
   pending.push({mesh:o,eye});seen.add(o.material)
  })
 }
 let device,step=0
 function preparePier(){
  if(!device||step>=pending.length)return
  const {mesh,eye}=pending[step++],target=device.getRenderTarget()
  const activeStage=stage.visible,activeShip=nave.visible
  // Luci e spazio colore devono coincidere con il piano d'imbarco.
  // Durante la compilazione non viene disegnato alcun fotogramma.
  try{
   stage.visible=true;nave.visible=false
   device.setRenderTarget(reflection)
   device.compile(mesh,eye,scene)
   if(mesh.material.map)device.initTexture(mesh.material.map)
  }finally{
   stage.visible=activeStage;nave.visible=activeShip
   device.setRenderTarget(target)
  }
 }
 const reflect=sea.surface.onBeforeRender
 sea.surface.onBeforeRender=function(renderer,...args){
  device=renderer
  renderer.domElement.addEventListener('webglcontextlost',()=>{reflection.dispose();step=0})
  this.onBeforeRender=reflect
  return reflect.call(this,renderer,...args)
 }
 for(const group of scene.children)if(group!==stage)group.traverse(o=>o.layers.enable(1))
 const focus=V(),front=V()
 function shoot(name,eye,target,fov,shift=0,vertical=0,roll=0){
  camera.name=name
  focus.set(...target);camera.position.set(...eye);camera.lookAt(focus);camera.rotateZ(roll)
  camera.fov=fov;camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8]=shift
  camera.projectionMatrix.elements[9]=vertical
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 function frame(name,eye,target,h,w,shift=0,vertical=-.078,roll=0){
  const d=Math.hypot(...target.map((v,i)=>v-eye[i]))
  shoot(name,eye,target,360/PI*Math.atan(Math.max(h,w/camera.aspect)/(2*d)),shift,vertical,roll)
 }
 function sunInFrame(x,y){
  const half=Math.tan(camera.fov*PI/360),m=camera.projectionMatrix.elements
  sea.moon.value.set((x*2-1+m[8])*half*camera.aspect,(1-y*2+m[9])*half,-1)
   .normalize().applyQuaternion(camera.quaternion)
 }
 return function view(aspect,t,mode,seconds=0){
  const portrait=aspect<=.94,menu=mode==='menu',s=seconds
  const stop=mode==='Linosa'?1:mode==='Lampedusa'?2:0
  const shore=stop&&s>=2.7?stop:0
  const action=mode==='intro'&&s>=5&&s<57,lobbyShot=action&&s>=54
  const narrow=1-at(aspect,.54,1.34),night=mode==='intro',departing=night&&s>=57
  camera.aspect=aspect
  // In verticale il riflesso usa più righe e meno colonne, conservando
  // la forma dei bagliori. Sul molo solo una striscia di mare resta visibile.
  const length=action?352:576,height=action?208:320
  reflection.setSize(portrait?height:length,portrait?length:height)
  sea.time.value=t;sea.day.value=stop===2?1:stop?.42:0
  sea.sky.material.uniforms.midnight.value=night?.91:0
  sea.sky.material.uniforms.isola.value=stop===2?1:0
  stage.visible=action;nave.visible=!action&&!shore
  ports.forEach((p,i)=>{p.visible=i===stop&&!lobbyShot})
  sea.group.visible=!lobbyShot
  nave.rotation.z=.002*sin(t*.42);nave.position.y=.12*sin(t*.77)
  nave.position.x=departing?(s-57)*3.29:stop&&s<2.7?s*1.89:0
  wake.visible=departing||!!stop&&s<2.7;wake.position.x=-132+nave.position.x
  surface.wake(action,shore,nave.position.x,departing?.95:stop&&s<2.7?.65:.11)
  ports[0].position.z=departing?-265:-94
  for(const m of houses)m.color.setScalar(action?.32:night?.64:1)
  for(const m of streetLights){
   m.emissiveIntensity=night?1.64:stop===2?.022:stop?.368:1
   m.color.setHex(stop===2?0x447c96:stop?0xe99d67:0xffffff)
  }
  for(const material of windows){
   material.emissiveIntensity=stop===2?.03:stop?.54:2.06
   material.color.setHex(stop===2?0x4a6586:stop?0xe7be96:0xffffff)
  }
  bowLamp.intensity=stop===2?0:stop?38:123
  sternLamp.intensity=stop===2?0:stop?55:249
  spark.visible=stop!==2
  runningLights.value=stop?.15:night?.82:.70
  lampposts.value=action?.7:night?.91:.68
  mast.scale.setScalar(1.05+2.6*Math.max(0,cos(t*3.56))**7)
  fly(stop,s)
  scene.fog.color.setHex(night?0x1d385c:stop?0x8eabbc:0x6a4992)
  scene.fog.density=action?.0085:night?.00237:stop?.0023:.00143
  sky.intensity=action?.64:shore===1?.96:shore===2?1.34:stop===2?1.57:stop?1.3:night?.89:1.28
  sky.color.setHex(action?0x80b5f6:stop===2?0xc7e3ff:0x98bfff)
  sky.groundColor.setHex(action?0x795b68:stop===2?0x95887b:stop?0x866974:0x785987)
  key.color.setHex(shore===1?0xff9f58:stop===2?0xffe2b4:action?0xffcb98:0xffad73)
  if(sunlit!==shore){
   sunlit=shore
   key.castShadow=!!shore
   key.shadow.needsUpdate=!!shore
   if(shore)key.target.position.set(-24,5,-103)
   else key.target.position.set(0,0,0)
  }
  if(shore)key.position.set(shore===1?-41:35,shore===1?20:27,71).add(key.target.position)
  else key.position.set(stop?71:100,stop?62:39,stop?53:9)
  key.intensity=shore===1?1.18:shore===2?1.46:stop===2?1.83:stop?1.64:action?.79:night?.91:1.57
  fill.color.setHex(action?0x71bfff:0x71acff)
  fill.intensity=action?.8:night?.87:shore?.55:.71
  const fovFor=w=>360/PI*Math.atan(w/2/aspect)
  if(menu){
   const b=Math.min(1,Math.max(0,(aspect-.86)/.53))
   const bob=sin(t*.084)
   shoot('Titolo',[118+bob*3,11.4+sin(t*.21),144-bob*2],[12,13,0],
   Math.min(87,Math.max(fovFor(.78+.36*b),26)), -.34*b,portrait?.075:-.07)
   // Coordinate nel quadro (incluso il decentramento della camera).
   // Il disco resta visibile fra logo, comandi e sagoma della nave.
   if(portrait){
    sunInFrame(.85+.052*at(aspect,.48,.56),.397-.115*at(aspect,.62,.82)+.003*bob)
   }else{
    sunInFrame(.616+.065*at(aspect,1.,1.24)-.068*at(aspect,1.74,2.45),.249-.105*at(aspect,1.08,1.92)+.004*bob)
   }
  }else if(stop){
   const first=stop===1,u=at(s,0,2.7),v=(s-2.7)/3.3
   if(s<2.7){
    const sign=first?1:-1
    frame('Approdo',[sign*(109-13*u),26-7*u,89+9*u],[sign*4,11,-22],76,154,-.035,-.036)
    sunInFrame(first?.388:.596,first?.215:.211)
   }else if(first){
    frame('Linosa',[-53+12*v,7-3.1*v,-36-9*v],[-29+7*v,9,-104],41-4*v,41,0,-.05)
    sunInFrame(.359+.044*v,.219)
   }else{
    frame('Lampedusa',[-35+13*v,6.7-2.6*v,-34-9*v],[-21.45,7.23,-90],28.1-3.6*v,43.1,0,-.064)
    sunInFrame(.789-.052*v,.193)
   }
  }else if(!action){
   if(s<5){
    const u=s/5
    frame('Costanza I di Sicilia',[111-14*u,17.74-10*u,108+8*u],[9,12.43,0],77-6*u,143+17*narrow,-.052+.046*narrow,-.024)
    sunInFrame(.499+.018*u+.21*narrow,.201-.011*u+.094*narrow)
   }else{
    const u=(s-57)/3
    frame('La partenza',[-114-14*u,17.8+9*u,79+12*u],[-9+8*u,9.3,-4],74+6*u,137,-.012,-.041)
    sunInFrame(.827-.023*u-.051*narrow,.263-.023*u+.029*narrow)
   }
  }else{
   dock.visible=!lobbyShot
   garage.g.visible=!lobbyShot
   corridor.visible=lobbyShot
   props.visible=!lobbyShot
   garage.beacon.scale.setScalar(.3+1.41*Math.max(0,cos(s*5.96))**4)
   if(!lobbyShot)cases(s)
   play(s)
   dockShot(frame,s,narrow)
   if(!lobbyShot&&pierCoversFrame(camera)){
    // Quando tutti i raggi cadono sul molo, non serve neppure
    // disegnare la scena del mare nel secondo passaggio.
    sea.group.visible=ports[0].visible=garage.g.visible=false
   }
   if(garage.g.visible){
    frameBox.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    garage.g.visible=frameBox.intersectsBox(bay)
   }
   const x=focus.x-shoreX
   const shadowX=s<8.63?cartX(s):s<44.51?0:x
   rim.position.set(shadowX-3.3,5.46,-3.39);rim.target.position.set(shadowX,.5,0)
   skin.position.copy(focus).sub(stage.position).addScaledVector(front.subVectors(camera.position,focus).normalize(),1.42)
   skin.position.y+=.304;skin.position.x-=.236
   if(s<7.44)skin.position.set(x+.8,2.71,2.54)
   const medium=(s>=10&&s<18.43)||(s>=46.51&&s<50.79)
   skin.intensity=lobbyShot?2.16:s<7.44?8.7:medium?4.36:s<46.51?3.01-1.33*at(s,43.32,43.86):3.01
   const onboard=s>=50.79
   lamp.position.set(onboard?x-2:-4.29,onboard?2.69:4.1,onboard?.75:-1.63)
   blue.position.set(onboard?x+1.8:3.83,onboard?3.23:4.1,onboard?-1.31:-1.63)
   lamp.intensity=lobbyShot?7.2:onboard?8.2:23
   blue.intensity=lobbyShot?8.2:onboard?10.7:27
   if(lobbyShot){
    lamp.position.set(17.15,2.55,.61)
    blue.position.set(19.63,2.53,.61)
   }
   sea.moon.value.set(-.225,.249,-1).normalize()
  }
  if(menu||night&&s<5)preparePier()
  tender?.sail(action&&sea.group.visible,s,surface.track)
  return {scene,camera,light:action?rim:shore?key:null,mist:action?.0048:0}
 }
}
