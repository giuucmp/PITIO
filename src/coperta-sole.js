import * as T from 'three'
import {add,box,canvasTexture,tube,PI} from './graphics.js'
import {decal} from './setdressing.js'

const sides=[-1,1]
const hull=0xd2d5cb,iron=0x172b37,zinc=0x719297,red=0xb8332b,copper=0xc58436

// Paratie affacciate sull'accesso centrale. Rosso caldo sul fumaiolo
// di poppa, azzurro sulla tuga di prua, come sulla moquette delle cabine.
export function deckhouseFace(g,stern,inside){
 const stripe=stern?0x8e3834:0x155873
 const lamp=stern?0xffbe71:0x89e2fa
 box(g,0,1.019,3.03,5.97,.115,.047,stripe)
 for(const side of sides){
  const x=side*2.243
  if(inside){
   box(g,x,2.073,2.957,.844,.257,.21,iron)
   box(g,x,2.049,3.06,.715,.134,.042,lamp,false)
   for(const t of sides)box(g,x+t*.229,2.047,3.084,.033,.178,.028,zinc)
  }
  const h=side*1.092
  box(g,h,.636,3.012,1.752,.641,.054,iron)
  box(g,h,.636,3.04,1.661,.568,.042,zinc)
  for(let n=0;n<3;n++)box(g,h,.55+n*.108,3.065,1.18,.047,.021,iron)
  for(const t of sides)box(g,h+t*.763,.759,3.079,.062,.19,.021,hull)
  box(g,side*2.819,1.039,3.036,.1,1.462,.063,stripe)
  for(let y=.43;y<.97;y+=.205)box(g,side*2.819,y,3.074,.095,.074,.026,hull)
 }
}

export function deckhouseSide(g,stern,back){
 const nearCentre=stern!==back?1:-1
 for(const side of sides){
  const x=side*2.204
  box(g,x,1.072,3.038,1.139,1.377,.046,iron)
  if(side===nearCentre){
   decal(g,stern?'sternMark':'bowMark',x,1.072,3.066,1.024,1.261)
  }else{
   box(g,x,1.072,3.073,1.036,1.257,.036,zinc)
   for(const y of [.557,.669,1.495,1.607])box(g,x,y,3.097,.924,.059,.025,iron)
   decal(g,'danger',x,1.072,3.099,.409,.564)
  }
 }
 if(back)return
 box(g,0,1.029,3.027,3.08,.61,.077,iron)
 for(const side of sides)box(g,side*1.439,1.029,3.074,.042,.38,.037,copper)
}

export function railLight(g,x,z){
 const lamp=add(g,new T.Group(),x,2.413,z)
 tube(lamp,0,-.224,0,.114,.169,iron,.294,8)
 tube(lamp,0,.232,0,.351,.127,iron,.221,8)
 box(lamp,0,0,0,.379,.35,.333,0xffd18b,false)
 for(const s of sides)for(const t of sides)box(lamp,s*.19,0,t*.159,.031,.391,.038,zinc)
 box(lamp,0,0,0,.436,.027,.373,iron)
}

// L'impianto di poppa usa due tamburi di cavo. All'altra estremità
// la calotta del radome affianca il traliccio, sul medesimo basamento.
export function plant(g,x){
 const top=add(g,new T.Group(),x,1.879,0)
 for(const side of sides){
  const z=4.852*side
  box(top,0,.314,z,.127,.677,.166,iron)
  box(top,0,.698,z,1.304,.264,.198,zinc)
  box(top,0,.664,z+.105*side,1.087,.122,.082,0xffcf82,false)
  for(const s of sides)box(top,s*1.794,.459,z,.063,.969,.061,hull)
  for(const y of [.467,.93])box(top,0,y,z,3.61,.043,.039,hull)
 }
 if(x<0){
  for(const z of [-2.121,2.121]){
   box(top,0,.104,z,2.442,.225,2.712,iron)
   for(const side of sides){
    box(top,side*.73,.416,z+side*1.172,.119,.861,.144,zinc)
    tube(top,0,.855,z+side*1.003,.838,.137,red,.819,14).rotation.x=PI/2
    tube(top,0,.855,z+side*1.107,.419,.072,iron,.417,10).rotation.x=PI/2
   }
   tube(top,0,.855,z,.716,1.946,0xb48449,.716,14).rotation.x=PI/2
   for(let j=-5;j<=5;j++){
    tube(top,0,.855,z+j*.166,.74,.052,0x76513a,.74,12).rotation.x=PI/2
   }
  }
 }else{
  const z=-2.21
  tube(top,0,.27,z,.704,.546,zinc,.56,10)
  tube(top,0,.553,z,.771,.133,iron,.77,12)
  tube(top,0,.798,z,.753,.398,hull,.837,12)
  tube(top,0,1.07,z,.853,.15,0x245775,.847,12)
  tube(top,0,1.373,z,.838,.478,hull,.694,12)
  tube(top,0,1.758,z,.694,.292,hull,.358,12)
  tube(top,0,1.937,z,.362,.069,hull,.093,12)
 }
}

export function bridge(g){
 // Vetrata della plancia di manovra. Il bordo sale di 26,8 cm in 142,5.
 decal(g,'bridgeGlass',0,2.028,-.239,5.312,1.397,0,.186)
 for(let j=-3;j<=3;j++){
  decal(g,'sonar',j*.715,1.136,.206,.479,.178)
  box(g,j*.715+.198,1.021,.221,.039,.024,.016,j%2?0x64deb1:0xffae43,false)
 }
}

const ropeY=x=>3.469+.0324*x*x
const lineZ=-2.683
export function signalLine(g){
 for(let j=-8;j<8;j++){
  const x=j*.66,y=ropeY(x),end=ropeY(x+.66)
  box(g,x+.33,(y+end)*.5,lineZ,Math.hypot(.66,end-y)+.012,.03,.032,iron).rotation.z=Math.atan2(end-y,.66)
 }
}

// P I T I O sul gran pavese. Stessa drizza per tutti e cinque i segnali.
// La ralinga resta tesa mentre il bordo libero risponde alla stessa raffica.
export function signalFlags(g){
 const map=canvasTexture(640,128,c=>{
  const white='#fbebca',red='#c03229',yellow='#f3b12c',blue='#163e69'
  function rect(x,y,w,h,tint){c.fillStyle=tint;c.fillRect(x,y,w,h)}
  rect(0,0,128,128,blue);rect(34,31,60,66,white)
  for(const x of [128,384]){
   rect(x,0,128,128,yellow)
   c.beginPath();c.arc(x+64,64,32,0,2*PI);c.fillStyle='#13222f';c.fill()
  }
  rect(256,0,43,128,red);rect(299,0,42,128,white);rect(341,0,43,128,blue)
  rect(512,0,128,128,yellow)
  c.beginPath();c.moveTo(512,0);c.lineTo(640,0);c.lineTo(640,128);c.fillStyle=red;c.fill()
 })
 const points=[],uv=[],faces=[]
 for(let i=0;i<5;i++){
  const x=(i-2)*1.738
  for(let row=0;row<5;row++)for(let col=0;col<9;col++){
   const u=col/8,v=row/4,n=points.length/3,px=x+(u-.5)*.81
   points.push(px,ropeY(px)-v*.642,lineZ)
   uv.push((i+.026+.948*u)/5,1-v)
   if(row&&col)faces.push(n-10,n-1,n,n-10,n,n-9)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(faces);geometry.computeVertexNormals()
 geometry.computeBoundingSphere()
 geometry.boundingSphere.radius+=.35
 const material=new T.MeshLambertMaterial({map,side:T.DoubleSide})
 const clock={value:0}
 material.customProgramCacheKey=()=> 'drizza'
 material.onBeforeCompile=shader=>{
  shader.uniforms.deckTime=clock
  shader.vertexShader='uniform float deckTime;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float drop=1.-uv.y;
    float wave=position.x*7.+deckTime*2.9+drop*2.;
    float gust=.18+.1*sin(position.x+deckTime*.86);
    objectNormal=normalize(vec3(-.43*drop*cos(wave),.08*sin(wave),1.));`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed+=drop*vec3(-gust,.7*gust*gust,.061*sin(wave)+.08*sin(deckTime*1.31+position.x));`)
 }
 add(g,new T.Mesh(geometry,material))
 return t=>{clock.value=t}
}
