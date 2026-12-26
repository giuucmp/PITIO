import * as T from 'three'
import {LINOSA,LAMPEDUSA} from './game.js'
import {railLamps} from './coperta-luci.js'

const {smoothstep}=T.MathUtils
const tau=2*Math.PI
const waterline=-2.7
// Semilarghezza e altezza indicative dei tre profili all'orizzonte (metri).
const ports=[['porto',98,24],['linosa',114,32],['lampedusa',98,13]]

// Un'unica tessera periodica, già filtrabile in lontananza. RG codificano
// le pendenze, B il rilievo, A la trama frastagliata della schiuma.
function waveTile(){
 const n=128,field=new Float32Array(n*n),froth=new Float32Array(n*n)
 let seed=80731
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const [grid,amplitude,suds] of [[4,.32,0],[8,.3,0],[16,.21,.48],[32,.115,.33],[64,.055,.19]]){
  const gridValues=Float32Array.from({length:grid*grid},random)
  for(let y=0;y<n;y++){
   const j=y*grid/n,v=j-Math.floor(j),wy=v*v*(3-2*v)
   const top=Math.floor(j)*grid,bottom=(top+grid)%(grid*grid)
   for(let x=0;x<n;x++){
    const i=x*grid/n,l=Math.floor(i),r=(l+1)%grid,u=i-l,wx=u*u*(3-2*u)
    const a=gridValues[top+l]*(1-wx)+gridValues[top+r]*wx
    const b=gridValues[bottom+l]*(1-wx)+gridValues[bottom+r]*wx
    const h=a+(b-a)*wy
    field[y*n+x]+=h*amplitude
    froth[y*n+x]+=h*suds
   }
  }
 }
 const pixels=new Uint8ClampedArray(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=x+y*n,v=froth[i]
  pixels[i*4]=128+680*(field[y*n+(x+n-1)%n]-field[y*n+(x+1)%n])
  pixels[i*4+1]=128+680*(field[x+((y+n-1)%n)*n]-field[x+((y+1)%n)*n])
  pixels[i*4+2]=128+395*(field[i]-.5)
  pixels[i*4+3]=204*smoothstep(v,.408,.566)+51*(1-smoothstep(Math.abs(v-.34),.006,.065))
 }
 const texture=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=true
 texture.needsUpdate=true
 return texture
}

// Anelli più fitti sotto il parapetto. La camera può ruotare di 360°
// senza incontrare il bordo di una griglia o muovere le onde con lo sguardo.
function surface(){
 const count=60,points=[],indices=[]
 const radii=[.5,2,3.5,5,6.5,8,9.5,11,12.5,14,16,18,20,22,25,28,31,35,39,44,50,57,65,76,90,120,165,245,365,520,720]
 for(const r of radii){
  for(let i=0;i<count;i++){
   const a=tau*i/count
   points.push(r*Math.cos(a),0,r*Math.sin(a))
  }
 }
 // Entrambe le risoluzioni condividono vertici e buffer degli indici.
 // Al cambio di qualità basta scegliere l'intervallo da disegnare.
 const full=(radii.length-1)*count*6
 for(const stride of [1,2])for(let row=1;row<radii.length;row++){
  const first=row*count
  for(let i=0;i<count;i+=stride){
   const j=first+i,k=first+(i+stride)%count
   indices.push(j-count,k-count,j,k-count,k,j)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices)
 g.setDrawRange(0,full)
 return g
}

const vertexShader=`
 uniform vec3 phase,lamps;
 uniform vec4 coast;
 varying vec3 water;
 varying vec4 swell;
 void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  float r=length(position.xz);
  vec2 k=vec2(.34,.23),l=vec2(-.16,.52),m=vec2(.15,-.13);
  vec3 a=vec3(dot(k,p.xz),dot(l,p.xz),dot(m,p.xz))+phase;
  vec3 amp=vec3(.135,.083,.15)*(1.-smoothstep(37.,95.,r));
  vec3 slope=amp*cos(a);
  swell.xy=-(slope.x*k+slope.y*l+slope.z*m);
  // Luce diffusa delle lanterne e ombra della costa. Interpolazione
  // tra gli anelli, senza campionare ombre o renderizzare altri modelli.
  vec3 dx=abs(abs(p.x)-lamps);
  vec2 lamp=vec2(min(dx.x,min(dx.y,dx.z)),abs(p.z)-12.);
  swell.z=1.-smoothstep(1.,57.,dot(lamp,lamp));
  swell.w=0.;
  if(coast.w>0.){
   vec2 toLand=coast.xy-cameraPosition.xz;
   float travel=position.z/toLand.y;
   float lateral=abs(position.x/max(.001,travel)-toLand.x);
   float shore=1.-smoothstep(.59,1.08,lateral/coast.z);
   swell.w=smoothstep(.09,.58,travel)*shore*coast.w;
  }
  p.y+=dot(amp,sin(a));
  p.y=mix(p.y,cameraPosition.y,smoothstep(365.,720.,r));
  water=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`

const fragmentShader=`
 varying vec3 water;
 varying vec4 swell;
 uniform vec3 moon;
 uniform vec4 flow;
 uniform vec2 fine;
 uniform sampler2D tile;
 uniform float day,speed;
 uniform bool low;

 // Prua a +X. L'onda di pressione si stacca dall'opera viva,
 // le eliche aprono due solchi divergenti oltre il portellone a poppa.
 vec3 wake(vec3 sea,vec2 p,vec4 a,vec4 b,vec4 c){
  float bow=54.-p.x,tail=-54.-p.x,z=abs(p.y);
  float x=max(0.,bow),back=max(0.,tail);
  float turbulence=(a.b-.5)*2.1+(b.b-.5)*1.23+(c.b-.5)*.6;
  float side=z-11.9-x*.049-back*.143+turbulence*(.97+.019*x);
  float seam=1.-smoothstep(.13,1.23+.019*x,abs(side-.62));
  float sheet=1.-smoothstep(.45,3.8+.047*x,abs(side));
  float ripple=1.-smoothstep(.08,.82+.021*x,abs(side-2.1-.119*x));
  float wash=smoothstep(-1.,4.,bow)*(1.-smoothstep(100.,242.,bow));
  float jet=1.-smoothstep(.28,3.3+.092*back,abs(z-3.85-.108*back+turbulence*2.35));
  float trail=1.-smoothstep(3.,11.+.202*back,z+turbulence);
  float churn=smoothstep(-1.,3.,tail)*(1.-smoothstep(42.,210.,tail));
  float arc=bow+6.6-.046*z*z+turbulence*1.16;
  float pressure=(1.-smoothstep(.16,2.4,abs(arc)))*(1.-smoothstep(10.,14.,z));
  float bubbles=b.a*.4+c.a*.42+a.a*.18;
  float run=(.73*sheet+.34*ripple)*wash+(.62*trail+.46*jet)*churn+pressure;
  float white=(seam+.71*ripple)*wash+(.89*jet+.2*trail)*churn+.81*pressure;
  float froth=smoothstep(.42,.91,bubbles+.29*white-.07)*min(1.,white+.37*run);
  sea+=mix(vec3(.006,.078,.099),vec3(.013,.146,.14),day)*speed*run*(.36+bubbles);
  return mix(sea,mix(vec3(.34,.59,.72),vec3(.89,.94,.85),day),speed*froth*.84);
 }

 void main(){
  vec2 p=water.xz;
  vec3 ray=water-cameraPosition;
  float dist=length(ray.xz);
  vec2 dir=ray.xz/dist;
  float dip=-ray.y/length(ray);
  vec4 a=texture2D(tile,mat2(.021,.006,-.012,.051)*p+flow.xy);
  vec4 b=texture2D(tile,mat2(.056,-.021,.021,.113)*p+flow.zw);
  vec4 c=vec4(.5);
  if(!low)c=texture2D(tile,mat2(.124,.049,-.077,.212)*p+fine);
  vec2 slope=swell.xy+(a.rg-.5)*vec2(.31,.52)+(b.rg-.5)*.32+(c.rg-.5)*.15;
  float face=dot(slope,dir);
  float height=.62*a.b+.28*b.b+.10*c.b;
  float light=clamp(height-1.36*face,0.,1.);
  float dawn=min(1.,day*5.);
  float skim=1.-smoothstep(.01,.37,dip+.59*face);
  vec3 deep=mix(vec3(.002,.009,.031),vec3(.003,.051,.097),day);
  vec3 top=mix(vec3(.016,.065,.132),vec3(.018,.285,.353),day);
  vec3 col=mix(deep,top,smoothstep(.25,.78,light));
  col+=smoothstep(.64,.94,light)*mix(vec3(.053,.121,.156),vec3(.097,.185,.18),day);
  float tips=smoothstep(.64,.852,light*.63+.225*b.a+.226*c.a);
  float fringe=smoothstep(.061,.164,abs(face))*smoothstep(.48,.75,height+.1*b.a);
  col+=(tips+fringe*.51)*vec3(.094,.166,.202);
  vec3 sky=mix(vec3(.012,.030,.082),vec3(.09,.23,.36),day);
  col=mix(col,sky,.31*skim);
  float blush=1.-smoothstep(.013,.137,dip+.47*face);
  col+=dawn*blush*mix(vec3(.26,.084,.05),vec3(.14,.059,.03),day);
  col=mix(col,mix(vec3(.014,.037,.087),vec3(.22,.158,.152),dawn),smoothstep(83.,312.,dist));
  col=mix(col,vec3(.009,.021,.063),swell.w*(.53-.35*face-.25*height));

  // La fascia luminosa sulle creste segue la direzione dell'astro nel
  // cielo. Basta il riflesso analitico, senza una seconda vista del mondo.
  vec2 axis=normalize(moon.xz);
  float aim=dot(axis,dir);
  if(aim>.69){
   vec2 tangent=vec2(-axis.y,axis.x);
   float across=dot(dir,tangent);
   float width=.37+dip;
   float wobble=dot(slope,tangent);
   float crossfall=abs(across+width*wobble*.89);
   float incidence=abs(dip-moon.y-1.41*dot(slope,axis));
   float spark=(1.-smoothstep(.011,.074,crossfall/width))*(1.-smoothstep(.017,.145,incidence));
   float column=(1.-smoothstep(.0,.32,crossfall/width))*(1.-smoothstep(.06,.48,incidence));
   float glow=(1.-smoothstep(.0,.44,abs(across)))*(1.-smoothstep(.0,.7,dip));
   float scatter=smoothstep(.19,.67,.46*a.b+.31*b.b+.23*c.b);
   float shine=spark*(.24+.85*scatter)+column*(.029+.17*scatter)+glow*.032;
   shine+=.069*(1.-smoothstep(0.,.083,abs(across)))*(1.-smoothstep(.02,.16,dip));
   col+=mix(vec3(1.,.88,.59),vec3(1.,.62,.21),day)*shine*(1.-smoothstep(105.,564.,dist))*smoothstep(.69,.82,aim);
  }
  if(speed>0.&&p.x<66.&&p.x>-264.&&abs(p.y)<90.)col=wake(col,p,a,b,c);
  col+=vec3(.187,.075,.014)*(1.-day)*swell.z*(.14+.72*a.a*b.a+.3*light);
  if(dist>160.&&day<.38){
   float q=dir.x*.523-dir.y*.852;
   float v=dir.x*.883+dir.y*.469;
   float edge=min(min(abs(q),abs(q-.013)),abs(v));
   float lights=1.-smoothstep(.0008,.0038,edge);
   float halo=1.-smoothstep(.0,.012,edge);
   float glint=(lights*.81+halo*.12)*(1.-smoothstep(.0,.0056,dip));
   glint+=halo*.09*(1.-smoothstep(.003,.022,dip));
   col+=glint*(1.-smoothstep(.04,.38,day))*vec3(1.,.52,.17);
  }
  // Il materiale è opaco. Nel target RGBA zero segnala a video.js che
  // sull'acqua la foschia è già calcolata fino all'orizzonte.
  gl_FragColor=vec4(col,0.);
  #include <colorspace_fragment>
 }`

// Integrale di smoothstep. La corrente rallenta senza salti di fase
// anche dopo un cambio turno o la ripresa da un salvataggio.
const brake=36,stop=100
function distance(t){
 if(t>=brake)return t-brake*.5
 const a=t/brake
 return t*a*a*(1-a*.5)
}
export function createWake(scene){
 const u={
  lamps:{value:new T.Vector3(...railLamps.filter(x=>x>=0))},coast:{value:new T.Vector4(0,0,1,0)},
  phase:{value:new T.Vector3()},flow:{value:new T.Vector4()},fine:{value:new T.Vector2()},
  tile:{value:waveTile()},moon:{value:new T.Vector3()},speed:{value:0},day:{value:0},low:{value:false}
 }
 // Scrivendo anche la profondità, l'occlusione del CRT non fa
 // trasparire gli edifici sommersi quando emerge la costa.
 const waves=new T.Mesh(surface(),new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader}))
 const full=waves.geometry.drawRange.count
 waves.name='Mare dalla coperta'
 waves.renderOrder=1
 waves.visible=false
 let shores
 waves.update=function(t,day,moon,lightweight,camera){
  const offset=t-LINOSA-Math.min(stop,Math.max(0,t-LINOSA))
  const end=Math.max(0,LAMPEDUSA-t)
  u.speed.value=smoothstep(Math.min(Math.abs(offset),end),0,brake)
  const travel=Math.sign(offset)*distance(Math.abs(offset))
  const x=3.12*(travel+(end<brake?end-distance(end)-brake*.5:0))
  // La traslazione della nave segue la prima colonna delle tre matrici
  // UV. Il vento continua anche a motori spenti. Riduciamo le fasi
  // prima del passaggio a float sulla GPU per non perdere precisione.
  u.flow.value.set((.021*x+.006*t)%1,(.006*x-.014*t)%1,(.056*x-.009*t)%1,(-.021*x+.023*t)%1)
  u.fine.value.set((.124*x+.016*t)%1,(.049*x+.026*t)%1)
  u.phase.value.set((.34*x+.67*t)%tau,(-.16*x+.9*t)%tau,(.15*x-.51*t)%tau)
  u.moon.value.copy(moon)
  u.day.value=day
  if(u.low.value!==lightweight){
   u.low.value=lightweight
   waves.geometry.setDrawRange(lightweight?full:0,lightweight?full/2:full)
  }
  // navigation() ha già disposto i porti del ponte prima di questo frame.
  shores??=ports.map(([name,span,height])=>({model:scene.getObjectByName(name),span,height}))
  u.coast.value.set(0,0,1,0)
  for(const {model,span,height} of shores){
   if(!model?.visible)continue
   const {x,y,z}=model.position
   u.coast.value.set(x,z,span,smoothstep(height+y-waterline,0,height*.77))
   break
  }
  waves.position.set(camera.position.x,waterline,camera.position.z)
 }
 scene.add(waves)
 return waves
}
