import * as T from 'three'
import {add,PI,canvasTexture} from './graphics.js'

function quads(name,items,size){
 const geometry=new T.InstancedBufferGeometry()
 const plane=new T.PlaneGeometry(1,1)
 geometry.setIndex(plane.index)
 geometry.setAttribute('position',plane.attributes.position)
 geometry.setAttribute('uv',plane.attributes.uv)
 geometry.instanceCount=items.length/size
 geometry.setAttribute(name,new T.InstancedBufferAttribute(items,size))
 return geometry
}

// I fanali sono piccoli aloni negli stessi punti delle lampade modellate.
// Un solo lotto per corpo mobile o molo, incluso nella riflessione marina.
export function lanterns(root,points){
 const lamps=new Float32Array(points.length*4),colors=new Float32Array(points.length*3)
 const c=new T.Color()
 points.forEach(([x,y,z,diameter,colour],i)=>{
  lamps.set([x,y,z,diameter],i*4)
  c.setHex(colour).toArray(colors,i*3)
 })
 const geometry=quads('lamp',lamps,4)
 geometry.setAttribute('tint',new T.InstancedBufferAttribute(colors,3))
 const shader=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{power:{value:1}},
  vertexShader:`
   attribute vec4 lamp;
   attribute vec3 tint;
   varying vec2 coord;
   varying vec3 colour;
   void main(){
    vec4 eye=modelViewMatrix*vec4(lamp.xyz,1.);
    eye.xy+=position.xy*lamp.w;
    gl_Position=projectionMatrix*eye;
    coord=uv*2.-1.;
    colour=tint;
   }`,
  fragmentShader:`
   uniform float power;
   varying vec2 coord;
   varying vec3 colour;
   void main(){
    float d=length(coord);
    float core=1.-smoothstep(.0,.16,d);
    float ring=max(0.,1.-d);
    float alpha=.52*core+.61*ring*ring*ring;
    gl_FragColor=vec4(colour,power*alpha);
    #include <colorspace_fragment>
   }`
 })
 const extent=new T.Box3()
 for(const [x,y,z,diameter] of points){
  const center=new T.Vector3(x,y,z),radius=diameter*.71
  extent.expandByPoint(center.clone().addScalar(-radius))
  extent.expandByPoint(center.addScalar(radius))
 }
 geometry.boundingSphere=extent.getBoundingSphere(new T.Sphere())
 const g=add(root,new T.Mesh(geometry,shader))
 g.name='Fanali'
 return shader.uniforms.power
}

// Il puntamento si basa sui pali del molo nel GLB, non sulla posizione dello
// spettatore. Nello stesso spazio sono fissate le due luci sulle gru.
export function pierLights(port){
 const rig=Array.from({length:15},(_,j)=>[
  492*((j+.35)/15-.5)+4,10.22,-4.41,6.9,j%4?0xff9836:0x65d4ec])
 rig.push([-166,51.9,-11.6,4.7,0xff4821],[172,68.46,-23.8,5.6,0xff4821])
 return lanterns(port,rig)
}

// Un solo draw per sei gabbiani. Coppie di ali con cerniera comune,
// tratti planati e battiti sfalsati. Il taglio camera distingue i due stormi.
export function seaBirds(scene){
 const pos=[],tints=[]
 function triangle(a,b,c,ink){
  pos.push(...a,...b,...c)
  const tone=new T.Color(ink)
  for(let i=0;i<3;i++)tints.push(tone.r,tone.g,tone.b)
 }
 const neck=[0,0,.21],joint=[.56,.127,.144],elbow=[.66,.111,-.194],tail=[0,0,-.17]
 const outer=[1.007,.045,-.061],tip=[1.28,-.056,-.266]
 triangle(neck,joint,tail,0x293950)
 triangle(joint,elbow,tail,0x536273)
 triangle(joint,outer,elbow,0x475465)
 triangle(outer,tip,elbow,0x263346)
 triangle(neck,[.074,.042,.053],[0,0,.36],0x819094)
 triangle([0,0,.36],[.036,.008,.28],[0,0,.43],0xc28b48)
 triangle([.078,.042,.033],[0,0,-.366],neck,0x212e41)
 triangle(tail,[.128,-.018,-.36],[0,0,-.366],0x314155)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 const birds=add(scene,new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),12))
 birds.instanceMatrix.setUsage(T.DynamicDrawUsage)
 birds.frustumCulled=false
 birds.name='Gabbiani'
 const bird=new T.Object3D(),feather=new T.Object3D(),pose=new T.Matrix4()
 return (island,t)=>{
  birds.visible=!!island
  if(!island)return
  const close=t>=2.7
  for(let i=0;i<6;i++){
   const phase=i*2.35+t*2.05
   bird.position.set((close?island===1?-55:-32:5)+t*3.35+i*2.72,
    (close?12.4:28)+1.2*Math.sin(phase*.62)+i*.45,(close?-72:-33)-i*1.72)
   bird.rotation.set(0,1.09+.18*Math.sin(phase*.39),.14*Math.cos(phase*.66))
   bird.updateMatrix()
   for(let j=0;j<2;j++){
    const side=j?1:-1
    feather.rotation.z=side*(.08-.45*Math.sin(phase*2.5)*Math.max(0,Math.cos(phase*.58)))
    feather.scale.x=side
    feather.updateMatrix()
    pose.multiplyMatrices(bird.matrix,feather.matrix)
    birds.setMatrixAt(i*2+j,pose)
   }
  }
  birds.instanceMatrix.needsUpdate=true
 }
}

// Le stesse quattro componenti servono al cemento, alle fiancate e al cielo.
// R = macchie larghe, G = colature, B = grana, A = mari e crateri lunari.
// La mappa è ripetibile, senza salti alle giunzioni né texture da scaricare.
export function weatherSheet(){
 const data=new Uint8Array(256*256*4),patch=new Float32Array(256*256)
 let seed=7340291
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 function octave(scale,value){
  const grid=Float32Array.from({length:scale*scale},()=>random()-.5)
  const blend=new Float32Array(256),low=new Int16Array(256),high=new Int16Array(256)
  for(let k=0;k<256;k++){
   const u=k*scale/256,base=Math.floor(u),t=u-base
   blend[k]=t*t*(3-2*t)
   low[k]=base;high[k]=(base+1)%scale
  }
  for(let y=0;y<256;y++){
   const row=low[y]*scale,next=high[y]*scale,t=blend[y]
   for(let x=0;x<256;x++){
    const a=grid[row+low[x]],b=grid[row+high[x]],c=grid[next+low[x]],d=grid[next+high[x]]
    const top=a+(b-a)*blend[x],bottom=c+(d-c)*blend[x]
    patch[y*256+x]+=value*(top+t*(bottom-top))
   }
  }
 }
 for(const [scale,value] of [[4,.43],[8,.3],[16,.24],[32,.19],[64,.12],[128,.11]])octave(scale,value)
 const byte=n=>Math.max(0,Math.min(255,Math.round(n)))
 const drips=Float32Array.from({length:256},()=>random()**3)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const pixel=y*256+x,m=patch[pixel]
  data[4*pixel]=byte(128+m*392)
  const stain=drips[x]*.48+drips[(x+1)%256]*.26+drips[(x+255)%256]*.26
  data[4*pixel+1]=byte(28+stain*230+m*145)
  data[4*pixel+2]=byte(random()*255)
  data[4*pixel+3]=byte(218+Math.min(0,m+.048)*277+11*(random()-.5))
 }
 for(let i=0;i<54;i++){
  const cx=10+236*random(),cy=10+236*random(),r=1.1+10*random()**2
  for(let y=Math.floor(cy-r);y<cy+r;y++)for(let x=Math.floor(cx-r);x<cx+r;x++){
   if(x<0||x>=256||y<0||y>=256)continue
   const d=((y-cy)**2+(x-cx)**2)/(r*r)
   if(d>1)continue
   const k=4*(x+256*y)+3
   data[k]=byte(data[k]+(d>.71?18:-23)-8*(x-cx)/r)
  }
 }
 const tex=new T.DataTexture(data,256,256)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true
 tex.name='Lamiere e intonaco'
 tex.needsUpdate=true
 return tex
}

// Al livello del mare lo scafo Blender ha pareti verticali fra -20 e
// +84 cm. Campioniamo una volta la semilarghezza delle sezioni e
// lasciamo alla GPU una riga di 512 byte da interpolare nelle onde.
export function waterline(ship){
 const byStation=new Map()
 ship.traverse(node=>{
  if(!node.isMesh)return
  const p=node.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   if(Math.abs(p.getY(i)+.2)>.001)continue
   const x=p.getX(i)
   byStation.set(x,Math.max(byStation.get(x)||0,Math.abs(p.getZ(i))))
  }
 })
 const stations=[...byStation].sort((a,b)=>a[0]-b[0])
 if(stations.length<2)throw Error('Manca la linea di galleggiamento della Costanza')
 const start=stations[0][0],length=stations.at(-1)[0]-start
 const beam=Math.max(...byStation.values())
 const data=new Uint8Array(512)
 let j=1
 for(let k=0;k<data.length;k++){
  const x=start+length*k/(data.length-1)
  while(j<stations.length-1&&stations[j][0]<x)j++
  const [a,z]=stations[j-1],[b,w]=stations[j]
  const half=z+(w-z)*(x-a)/(b-a)
  data[k]=Math.round(255*half/beam)
 }
 const map=new T.DataTexture(data,data.length,1,T.RedFormat)
 map.name='Linea di galleggiamento'
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return {map,profile:new T.Vector3(start,1/length,beam)}
}

export function harbourMaterials(sea,ship){
 const hull=waterline(ship)
 const paper={value:weatherSheet()}
 const common={qTime:sea.time,qDay:sea.day,qPaper:paper,qSun:sea.moon}
 const gloss={value:0},advance={value:0},motion={value:0},track={value:new T.Vector2()}
 // Il frammento di cielo è disegnato anche nel riflesso. Le macchie seguono
 // la direzione dell'astro, senza un secondo disco che scivola sul mare.
 sea.sky.material.onBeforeCompile=shader=>{
  shader.uniforms.qPaper=paper
  shader.fragmentShader='uniform sampler2D qPaper;\n'+shader.fragmentShader.replace(
   '#include <colorspace_fragment>',`
    if(day>.05 && r<.24){
     float dawn=1.-smoothstep(.45,.94,day);
     float shaft=1.-smoothstep(.034,.045,r);
     float haze=pow(1.-smoothstep(.0,.24,r),2.);
     vec3 sun=mix(vec3(1.,.876,.62),vec3(1.,.704,.321),dawn);
     vec3 fog=sun*vec3(.57,.376,.18)*haze*(.34+.67*dawn);
     vec3 outer=gl_FragColor.rgb+fog;
     vec3 scattered=mix(outer,min(outer,sun*.66),1.-smoothstep(.042,.143,r));
     float core=1.-smoothstep(.0,.042,r);
     gl_FragColor.rgb=mix(scattered,sun+vec3(.05,.04,.176)*core,shaft);
    }else if(day<.05 && r<.043){
     vec3 tangent=normalize(cross(moon,vec3(0.,1.,0.)));
     vec2 moonUV=.5+vec2(dot(tangent,d),dot(cross(tangent,moon),d))/.086;
     float lunar=texture2D(qPaper,moonUV).a;
     vec3 alabaster=mix(vec3(.52,.56,.63),vec3(.99,.88,.68),lunar*.92);
     alabaster*=.24+.88*lunar;
     gl_FragColor.rgb=mix(gl_FragColor.rgb,alabaster,1.-smoothstep(.039,.042,r));
    }
    #include <colorspace_fragment>`)
 }
 sea.sky.material.customProgramCacheKey=()=> 'porto-luna-1'
 // In primo piano solo il contatto fra acqua e scafo. La scia di poppa
 // prosegue nel materiale della plancia dedicato ai due getti delle eliche.
 sea.surface.material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{qSurface:gloss,qShift:advance,qSpeed:motion,qTrack:track,qSun:sea.moon,qBeam:{value:hull.map},qShape:{value:hull.profile}})
  shader.fragmentShader='uniform float qSurface,qShift,qSpeed;uniform vec2 qTrack;uniform vec3 qSun,qShape;uniform sampler2D qBeam;\n'+shader.fragmentShader.replace(
   '#include <colorspace_fragment>',`
    if(qSurface>.0){
     vec2 a=vec2(wp.x-qShift,abs(wp.z));
     float along=(a.x-qShape.x)*qShape.y;
     if(a.y<qShape.z+7. && along>-.025 && along<1.014){
      float u=(.5+clamp(along,.0,1.)*511.)/512.;
      float beam=texture2D(qBeam,vec2(u,.5)).r*qShape.z;
      float away=abs(a.y-beam+v*1.6);
      float ripple=sin(a.x*.56+t*4.)*.18+sin(a.x*1.73-t*2.)*.19+.5;
      float atBow=smoothstep(.64,.927,along);
      float speed=qSpeed*(.27+.68*atBow);
      float foam=1.-smoothstep(.5,1.4+3.1*speed+v*2.,away);
      foam*=smoothstep(-.018,.003,along)*(1.-smoothstep(.988,1.014,along));
      foam*=smoothstep(.28,.62,f+.2*ripple);
      gl_FragColor.rgb+=vec3(.17,.3,.34)*foam*(.11+speed);
     }
    }else if(qSurface==.0){
     // Il peschereccio passa dietro ai personaggi lungo l'asse del molo.
     // La scia e il riflesso del fanale restano sulla superficie.
     vec2 b=wp.xz-qTrack;
     if(abs(b.y)<14. && b.x<7. && b.x> -34.){
      float track=abs(abs(b.y)+b.x*.24-1.6+v*1.35);
      float froth=1.-smoothstep(.0,.44+.052*abs(b.x),track);
      float decay=smoothstep(-34.,-4.,b.x)*(1.-smoothstep(4.5,6.6,b.x));
      vec3 foam=vec3(.053,.102,.127)*smoothstep(.28,.65,f)*froth*decay;
      float lamp=1.-smoothstep(.0,.44,abs(b.x-1.28+v*5.1));
      float glint=lamp*smoothstep(.35,.68,f)*(1.-smoothstep(.0,9.,abs(b.y)));
      gl_FragColor.rgb+=foam+vec3(.34,.18,.068)*glint;
     }
    }else{
     float shoal=1.-smoothstep(-92.,-63.,wp.z+v*6.);
     float glitter=abs(sin(wp.x*.76+wp.z*2.35+t*3.1)+v*2.9);
     vec3 reflectRay=normalize((wp-cameraPosition)*vec3(1.,-1.,1.));
     float shaft=1.-smoothstep(.0,.049,1.-dot(reflectRay,qSun));
     float fleck=smoothstep(.71,1.58,glitter);
     gl_FragColor.rgb+=vec3(.018,.082,.061)*shoal*(.37+.53*fleck);
     gl_FragColor.rgb+=vec3(.36,.183,.062)*shaft*fleck*fleck;
    }
    gl_FragColor.rgb*=mix(vec3(1.),vec3(.88,.78,.76),day);
    #include <colorspace_fragment>`)
 }
 sea.surface.material.customProgramCacheKey=()=> 'porto-linea-mare-1'
 function wake(action,shore,shift,speed){
  gloss.value=shore?-1:action?0:1
  advance.value=shift;motion.value=speed
 }
 function ferry(mesh){
  const m=mesh.material=mesh.material.clone()
  const lit=m.emissive?.r>.01
  m.customProgramCacheKey=()=>lit?'porto-finestrini-1':'porto-scafo-1'
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,common)
   shader.vertexShader='uniform float qTime;\nvarying vec3 qLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    qLocal=position;
    // Bandiera e i due scanner radar girano attorno ai propri supporti.
    if(position.x>36.78 && position.x<39.91 && position.y>31.8 && position.y<34.7 && abs(position.z-3.25)<.08){
     float travel=clamp((39.87-position.x)/3.,0.,1.);
     transformed.z+=travel*(.27*sin(4.3*qTime-travel*5.7)+.095*cos(6.7*qTime-travel*8.6));
     transformed.y+=travel*.132*cos(qTime*3.4-travel*5.);
    }
    if(abs(position.x-44.73)<.23 && abs(position.z)<1.61 && (abs(position.y-30.53)<.13 || abs(position.y-33.8)<.13)){
     vec2 xz=transformed.xz-vec2(44.73,0.);
     float azimuth=qTime*1.72+(position.y>32.?1.9:0.);
     float c=cos(azimuth),s=sin(azimuth);
     transformed.xz=mat2(c,s,-s,c)*xz+vec2(44.73,0.);
    }`)
   const weather=`
    // Il grigio chiaro dello scafo riceve luce riflessa e colature dalle
    // aperture. La scritta blu e i boccaporti rimangono in primo piano.
    vec3 loc=qLocal;
    vec2 side=vec2(abs(loc.x)>68.6?loc.z:loc.x,loc.y);
    vec3 fleck=texture2D(qPaper,side*vec2(.052,.073)).rgb;
    float low=1.-smoothstep(14.9,17.2,loc.y);
    float paint=smoothstep(.35,.68,vColor.r)*smoothstep(.37,.69,vColor.g);
    vec2 joints=abs(fract(side*vec2(.105,.322)+vec2(.13,.21))-.5);
    float seam=max(smoothstep(.482,.496,joints.x),smoothstep(.474,.493,joints.y));
    float salt=smoothstep(.31,.91,fleck.g);
    float tone=.84+.15*fleck.r+.069*fleck.b-.13*seam-.25*salt;
    outgoingLight*=mix(1.,tone,paint);
    float waterline=1.-smoothstep(.5,2.4,loc.y);
    outgoingLight*=mix(vec3(1.),vec3(.48,.62,.75),waterline);
    float arc=sin(.54*loc.x+2.6*fleck.r+.74*qTime)+sin(1.42*loc.y+2.1*fleck.g-1.17*qTime);
    float lightwell=smoothstep(.76,1.8,arc)*(1.-smoothstep(.8,7.3,loc.y));
    outgoingLight+=vec3(.015,.052,.075)*lightwell*(.76+qDay*.3)*paint;
    float splash=smoothstep(.82,1.,fleck.g)*low*paint;
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(.75,.39,.2),splash*.38);
    float shadow=1.-smoothstep(0.,.93,abs(loc.y-23.35));
    outgoingLight*=1.-shadow*.47*paint*step(37.,loc.x)*step(loc.x,50.);
   `
   const windows=`
    float pane=.75+.21*sin(qLocal.x*1.47);
    float veil=.65+.35*smoothstep(-.4,.4,sin(qLocal.y*3.2));
    outgoingLight*=mix(vec3(1.,.98,.93),vec3(.59,.87,1.),smoothstep(.75,1.,vColor.b));
    outgoingLight*=pane*veil;
   `
   shader.fragmentShader='varying vec3 qLocal;\nuniform sampler2D qPaper;\nuniform float qTime,qDay;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',(lit?windows:weather)+'\n#include <opaque_fragment>')
  }
  return m
 }
 return {wake,ferry,common,track:track.value}
}

// L'atlante di finestre e attrezzature usa coordinate locali al modello,
// con una griglia di 8×4 celle da 64 px. Un unico materiale per l'intero
// fondale e nessuna immagine da prelevare in rete per l'approdo.
function shoreAtlas(){
 const t=canvasTexture(512,256,c=>{
  const rect=(x,y,w,h,ink)=>{c.fillStyle=ink;c.fillRect(x,y,w,h)}
  const dark='#24394a',white='#ffedcd'
  const palette=['#2f6d79','#704936','#59704a','#994731','#45707a','#f7dcaa','#634736','#28435d']
  for(let i=0;i<16;i++){
   c.save();c.translate(i%8*64,Math.floor(i/8)*64)
   const frame=palette[i%8],shop=i>=8
   rect(12,5,40,4,'#ead5b6');rect(13,9,38,4,'#544844')
   rect(14,12,4,43,frame);rect(46,12,4,43,frame)
   rect(30,10,3,44,frame);rect(16,25,31,2,frame)
   rect(10,54,44,3,'#e1cbb0');rect(10,57,44,3,'#74574a')
   if(i%4>0)for(const x of [3,50]){
    rect(x,12,11,41,frame)
    for(let n=0;n<7;n++)rect(x+1,15+n*5,9,2,'#19282c')
   }
   if(shop){
    rect(15,9,33,8,'#1a3945');rect(17,42,30,11,frame);rect(17,32,30,3,white)
    for(const x of [27,34])rect(x,38,2,5,'#ffb741')
    if(i%3===0)for(let n=0;n<8;n++)rect(17+n*4,11,2,20,palette[n])
   }else if(i%2){
    rect(8,41,48,3,dark);rect(8,52,48,2,dark)
    for(let n=0;n<8;n++)rect(9+6*n,42,2,10,dark)
    if(i%3){
     rect(18,46,16,6,'#ad5933');rect(17,40,17,5,'#35543d')
     for(let n=0;n<6;n++)rect(18+n*3,40-n*n%4,3,3,n%2?'#f35742':'#dc775a')
    }
   }
   c.restore()
  }
  // Palme, salvagente, rete, segnalazioni e attrezzature sui tetti.
  c.save();c.translate(0,128)
  for(let n=0;n<20;n++){
   const a=n*2.39,r=18+12*Math.abs(Math.sin(n*.76)),s=Math.sin(a),v=Math.cos(a)
   const x=32+r*v,y=39+r*s*.83,m=32+v*16,k=20+s*18
   c.beginPath();c.moveTo(32,38)
   c.quadraticCurveTo(m-3.4*s,k-3.3,x,y)
   c.quadraticCurveTo(m+3.4*s,k+6.6,32,38)
   c.fillStyle=['#306343','#447e50','#1d4d40','#25493b','#627f46'][n%5];c.fill()
  }
  c.translate(64,0)
  for(let n=0;n<12;n++){
   c.beginPath();c.arc(32,32,22,n*PI/6,(n+1)*PI/6+.05)
   c.lineWidth=12;c.strokeStyle=n%3?'#ed5725':white;c.stroke()
  }
  c.translate(64,0)
  for(let n=0;n<10;n++){
   rect(0,n*6+2,63,5,n%2?'#354657':'#1c344b')
   rect(2,n*6+2,59,2,n%2?'#7d8f8e':'#586973')
  }
  c.translate(64,0);rect(16,0,32,64,'#473736')
  for(let n=0;n<4;n++)rect(18,n*16,28,5,'#dd9c39')
  c.translate(64,0)
  rect(26,3,4,60,dark);rect(14,9,43,3,dark)
  for(let n=0;n<5;n++)rect(16+n*9,2,2,18,dark)
  c.translate(64,0)
  rect(12,5,40,54,'#efe5c9');rect(17,2,30,5,'#ba9679');rect(39,7,10,51,'#ab8567')
  for(let n=0;n<5;n++)rect(11,10+n*10,42,2,'#89755f')
  c.translate(64,0)
  for(const [index,color] of ['#3b7653',white,'#c63828'].entries())rect(1+21*index,1,21,62,color)
  c.translate(64,0);rect(0,0,64,64,white)
  c.restore()
  // Parabordi, bitte, insegne, ringhiere e fichi d'India.
  c.save();c.translate(0,192)
  c.beginPath();c.arc(32,32,21,0,2*PI)
  c.lineWidth=15;c.strokeStyle='#191f2a';c.stroke()
  c.lineWidth=2;c.strokeStyle='#4b535d';c.stroke()
  c.translate(64,0)
  rect(16,54,32,6,'#323742');rect(23,18,18,37,'#573a28')
  rect(7,11,49,10,'#7c5035');rect(7,8,49,5,'#c38b65')
  c.translate(64,0)
  rect(2,2,124,60,'#184660');c.strokeStyle=white;c.lineWidth=2;c.strokeRect(7,7,114,50)
  c.font='700 36px "Barlow Condensed",sans-serif';c.textAlign='center';c.fillStyle=white
  c.fillText('LINOSA',64,45,106)
  c.translate(128,0)
  rect(0,22,124,3,'#212b36');rect(0,53,124,8,'#39444f');rect(0,57,124,2,'#766556')
  for(let n=0;n<7;n++)rect(7+n*18,22,3,33,'#202d3f')
  c.translate(128,0)
  for(let n=0;n<24;n++){
   const k=n%6,x=5+n*4.9,y=58-5*k
   c.fillStyle=['#354738','#3f5940','#546844','#63734d','#797955'][k%5]
   c.beginPath();c.ellipse(x,y,5,12,Math.sin(n*1.32)*.65,0,2*PI);c.fill()
   if(k%2!==0){
    c.beginPath();c.ellipse(x+3,y-11,4.6,10,Math.cos(n*1.21)*.72,0,2*PI);c.fill()
    c.fillStyle='#cc562e';c.fillRect(x+4,y-22,4,5)
   }
  }
  c.restore()
 })
 t.name='Persiane mediterranee'
 return t
}

// Ricava dai triangoli frontali taglia e posizione dei vani. Le misure in
// metri sono quelle di house() e boat() in art/porto/porto.py.
export function waterfrontAnchors(port){
 const windows=[],roofs=[],boats=[],palms=[],used=new Set()
 port.traverse(part=>{
  if(!part.isMesh||!part.geometry.index)return
  const {attributes:{position:p,normal:n,color:c},index}=part.geometry
  if(!p||!n||!c)return
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),d=index.getX(i+2)
   const z=p.getZ(a)
   if(z<-4&&z>-17&&p.getY(a)>6&&c.getY(a)>c.getX(a)*1.5&&c.getY(a)>c.getZ(a)*1.25){
    const x=p.getX(a),key='p'+Math.round(x*10)+','+Math.round(z*10)
    if(!used.has(key)){
     used.add(key)
     palms.push({x,y:p.getY(a),z})
    }
   }
   if(n.getZ(a)<.99||z!==p.getZ(b)||z!==p.getZ(d))continue
   const x0=Math.min(p.getX(a),p.getX(b),p.getX(d)),x1=Math.max(p.getX(a),p.getX(b),p.getX(d))
   const y0=Math.min(p.getY(a),p.getY(b),p.getY(d)),y1=Math.max(p.getY(a),p.getY(b),p.getY(d))
   const width=x1-x0,height=y1-y0
   if(width<1||height<.41)continue
   const x=(x0+x1)/2,y=(y0+y1)/2
   let list
   if(z>1&&Math.abs(width/height-3.43/1.02)<.005)list=boats
   else if(z<-10&&width>10&&width<20&&Math.abs(height-.51)<.005)list=roofs
   else if(z<-10&&(Math.abs(width-1.68)<.005&&Math.abs(height-1.83)<.005||
     Math.abs(width-1.39)<.005&&Math.abs(height-2.14)<.005||
     Math.abs(width-1.85)<.005&&Math.abs(height-2.8)<.005))list=windows
   if(!list)continue
   const key=x+','+y+','+z
   if(used.has(key))continue
   used.add(key);list.push({x,y,z,width,height})
  }
 })
 return {windows,roofs,boats,palms}
}

// L'oscillazione interessa anche le cime e i parabordi disegnati sui
// pescherecci, ma esclude lo scalo, il muretto e gli scogli sulla costa.
const atAnchor=`
 if(position.z>.58){
  bool openBasin=quay==0. || (quay==1. && position.x>-82. && position.x<30.) ||
    (quay==2. && position.x>-146. && position.x<133. && (position.x< -66.||position.x> -21.));
  if(openBasin){
   float chop=sin(1.71*qTime+.17*position.x)+.43*sin(2.42*qTime-.29*position.x);
   float roll=.021*sin(1.16*qTime+.12*position.x);
   transformed.y+=.107*chop+roll*position.z;
   transformed.z-=roll*max(.0,position.y);
  }
 }`

function shoreTrim(anchors,atlas,port,common){
 const points=[],links=[],uv=[],flags=[]
 function card(x,y,z,w,h,slot,cells=1,wave=0){
  const n=points.length/3,px=slot%8*64,py=Math.floor(slot/8)*64
  const l=(px+1)/512,r=(px+64*cells-1)/512,t=1-(py+1)/256,b=1-(py+63)/256
  const a=x-w/2,d=x+w/2,i=y-h/2,j=y+h/2
  points.push(a,i,z,d,i,z,d,j,z,a,j,z)
  uv.push(l,b,r,b,r,t,l,t)
  flags.push(0,wave,wave,0)
  links.push(n,n+1,n+2,n,n+2,n+3)
 }
 function line(a,b,width){
  const n=points.length/3,dx=a[0]-b[0],dy=a[1]-b[1]
  const scale=width*.5/Math.hypot(dx,dy),u=dy*scale,v=-dx*scale
  points.push(a[0]+u,a[1]+v,a[2],b[0]+u,b[1]+v,b[2],b[0]-u,b[1]-v,b[2],a[0]-u,a[1]-v,a[2])
  uv.push(.42,.255,.46,.255,.46,.496,.42,.496)
  flags.push(0,0,0,0)
  links.push(n,n+2,n+1,n,n+3,n+2)
 }
 for(const {x,y,z,width,height} of anchors.windows){
  const kind=Math.abs(Math.floor(x*43+y*19+z*37))%8
  const shop=height>2.65
  card(x,y,z+.064,width*1.98,height*1.34,kind+(shop?8:0))
 }
 for(const {x,y,z,width} of anchors.roofs){
  const left=x-width*.29
  if(Math.abs(x)%5<1.6){
   card(left,y+1.04,z-2.8,1.66,1.98,21)
   if(Math.abs(z)%4<1.7)card(left+2,y+1.04,z-2.8,1.66,1.98,21)
  }
  if(Math.floor(x)%3)card(x+width*.28,y+1.89,z-2.34,3.8,4,20)
 }
 for(const {x,y,z} of anchors.palms)card(x,y+.63,z+.99,8.72,7.99,16)
 for(const {x,y,z,height} of anchors.boats){
  const r=height/1.02,center=x-1.16*r
  card(center-1.5*r,y-.32*r,z+.22*r,1.31*r,1.31*r,17)
  if(Math.abs(x)%5<3.6)card(center+1.47*r+r*.83,7.79*r,z-1.53*r,1.66*r,.94*r,22,1,1)
  card(center-3*r,1.95*r,z-.33*r,3.92*r,.73*r,18)
  card(center+4.49*r,2.1*r,z-.52*r,2.43*r,1.25*r,28,2)
  const cleat=center-7.9*r,base=port===1?1.83:2.08
  card(cleat,base+.48,-.17,1.14,.99,25)
  const mid=[center-6.8*r,1.32*r,z*.43]
  line([center-5.62*r,1.64*r,z-.46*r],mid,.071)
  line(mid,[cleat,base+.62,0],.068)
 }
 if(port===1){
  for(const [x,w,h] of [[-89,12,4],[-72,14,4.6],[-63.5,6.8,3.6],[-23,8.48,3.6],[-3.73,6,3]]){
   card(x,1.66+h*.5,-12.1,w,h,30,2)
  }
  for(const x of [-97,-83,-68,-46,-26,-21,-9])card(x,13.07,-41.41,7.88,2.52,30,2)
  const sign=anchors.roofs.find(({x,z})=>Math.abs(x+52)<1&&z>-32)
  if(sign){
   card(sign.x,sign.y+1,sign.z+.11,5.51,1.42,26,2)
   for(const dx of [-2,2])line([sign.x+dx,sign.y-.12,sign.z],[sign.x+dx,sign.y+1.15,sign.z],.14)
  }
 }
 if(port===2){
  for(const x of [-69,-55,-51,-35,-17])card(x,3.29,-10.51,6.16,2.73,30,2)
  for(const x of [-59.18,-24.75]){
   line([x,4.92,4.52],[x,1.28,4.52],.075)
   card(x,1.04,4.57,1.54,1.54,24)
  }
  card(-23,12.12,1.26,3.42,1.96,28,2)
  for(const x of [-55,-27])card(x,5.28,-2.31,1.51,1.23,25)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('pennant',new T.Float32BufferAttribute(flags,1))
 geometry.setIndex(links)
 geometry.computeVertexNormals()
 const m=new T.MeshLambertMaterial({map:atlas,alphaTest:.49})
 m.customProgramCacheKey=()=> 'porto-litorale-1'
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,common,{quay:{value:port}})
  shader.vertexShader='uniform float qTime,quay;\nattribute float pennant;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   ${atAnchor}
   if(pennant>.0){
    transformed.y+=.26*sin(position.x+qTime*2.9);
    transformed.z+=.38*sin(position.x+qTime*3.71);
   }`)
 }
 const item=new T.Mesh(geometry,m)
 item.name='Persiane e pescherecci'
 return item
}

function villageMaterial(mesh,port,common){
 const m=mesh.material=mesh.material.clone()
 const lit=m.emissive?.r>.01
 const portWalls=`
  vec3 q=qLocal;
  vec2 faceUV=vec2(q.x+.34*q.z,q.y)*.055;
  vec3 wear=texture2D(qPaper,faceUV).rgb;
  float rough=abs(qNormal.z)*.5+abs(qNormal.x)*.5;
  float shadow=mix(.78,1.,smoothstep(2.,6.,q.y));
  // Sale, giunti e umidità sotto i marcapiani.
  float ledge=1.-smoothstep(.0,.38,abs(fract((q.y-1.48)/3.71)-.075));
  float wall=.82+.17*wear.r+.12*wear.b-.19*wear.g-.23*ledge;
  outgoingLight*=mix(1.,wall,clamp(rough*1.84,.0,1.));
  float paint=smoothstep(.15,.51,vColor.r);
  outgoingLight*=mix(1.,shadow,paint);
  if(q.y<3.8){
   float brine=1.-smoothstep(.24,1.47,q.y-.45*wear.r);
   outgoingLight*=mix(vec3(1.),vec3(.39,.66,.72),brine);
   outgoingLight+=vec3(.007,.036,.055)*brine*(.72+.25*sin(q.x*.74+qTime*1.3));
  }
  // Il tufo e le rocce basaltiche seguono i rilievi della mesh Blender.
  if(quay==1.&&q.z< -78. && q.y>3.){
   vec3 grains=texture2D(qPaper,(q.xy+vec2(q.z*.31,-q.z*.22))*.17).rgb;
   float terrace=sin(q.x*.43+q.y*1.52+wear.r*3.);
   float strata=.55+.65*grains.r+.48*wear.r-.3*grains.g+.18*terrace;
   float ash=wear.r*.59+grains.r*.55+terrace*.14;
   float brush=smoothstep(.48,.73,ash)*smoothstep(8.,34.,q.y);
   vec3 tint=mix(vec3(1.26,.94,.82),vec3(.41,.69,.38),brush);
   outgoingLight*=tint*strata;
  }
  if(quay>.0 && q.y>3.){
   // La foschia della prima luce passa sui crinali e sugli edifici lontani.
   vec3 direction=normalize(q+vec3(20.,.0,-94.)-cameraPosition);
   float gleam=1.-smoothstep(.0,.039,1.-dot(direction,qSun));
   float distanceVeil=smoothstep(3.,22.,q.y);
   outgoingLight+=vec3(.229,.119,.039)*gleam*distanceVeil*(quay==1.?1.:.64);
  }
  if(quay==2.&&abs(q.x+42.)<18.1&&q.z>1.5){
   float tile=max(smoothstep(.47,.49,abs(fract((q.y+.13)*1.76)-.5)),smoothstep(.49,.5,abs(fract(q.x*.57+.5*mod(floor(q.y*1.76),2.))-.5)));
   outgoingLight*=1.-.16*tile;
  }`
 m.customProgramCacheKey=()=>lit?'porto-vetri-1':'porto-intonaco-1'
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,common,{quay:{value:port}})
  const header='uniform float qDay,qTime,quay;\nvarying vec3 qLocal,qNormal;\n'
  shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   qLocal=position;qNormal=normal;
   ${atAnchor}`)
  shader.fragmentShader=header+'uniform sampler2D qPaper;uniform vec3 qSun;\n'+shader.fragmentShader.replace(
   '#include <opaque_fragment>',(lit?`
    float pane=.87+.13*sin(qLocal.x*1.36);
    outgoingLight*=mix(vec3(1.,.96,.97),vec3(.59,.85,1.),smoothstep(.56,.76,vColor.b))*pane;
   `:portWalls)+'\n#include <opaque_fragment>')
 }
 return m
}

export function harbourVillage(ports,common){
 const glass=[],facades=[],atlas=shoreAtlas()
 let tender=null
 ports.forEach((village,port)=>{
  const geometry=waterfrontAnchors(village)
  if(!port)tender=launch(village,geometry.boats)
  village.traverse(part=>{
   if(!part.isMesh)return
   const m=villageMaterial(part,port,common)
   if(m.emissive.r>.01)glass.push(m)
   else facades.push(m)
  })
  const detail=shoreTrim(geometry,atlas,port,common)
  detail.receiveShadow=true
  village.add(detail)
  if(port)village.add(mooring(geometry.boats,common))
  facades.push(detail.material)
 })
 return {glass,facades,tender}
}

// Riutilizza un singolo peschereccio di boat() dal GLB, scalato a 12 m.
// I vetri e lo scafo diventano un'unica mesh leggera, senza ridisegnare
// tutte le case del paese quando la barca entra in campo.
export function launch(port,boats){
 const panel=boats.find(p=>Math.abs(p.x+60)<2)
 if(!panel)return null
 const r=panel.height/1.02,x=panel.x-1.16*r,z=panel.z-1.64*r
 const points=[],tints=[]
 port.traverse(part=>{
  if(!part.isMesh||!part.geometry.index)return
  const {attributes:{position:p,normal:n,color:c},index}=part.geometry
  const lit=part.material.emissive?.r>.01
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i)
   if(Math.abs(p.getX(a)-x)>6.35*r||Math.abs(p.getZ(a)-z)>1.87*r)continue
   for(let j=0;j<3;j++){
    const v=index.getX(i+j)
    const h=p.getY(v)/r
    points.push((p.getX(v)-x)/r,h,(p.getZ(v)-z)/r)
    const warm=lit||h>8.85||h>2.42&&h<3.6&&Math.abs((p.getZ(v)-z)/r-1.64)<.01
    const light=.137+.094*n.getY(v)+.052*n.getZ(v)-.053*n.getX(v)
    if(warm)tints.push(.78,.37,.095)
    else tints.push(.012+light*c.getX(v)*.72,.016+light*c.getY(v),.03+light*c.getZ(v)*1.36)
   }
  }
 })
 if(!points.length)return null
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 const boat=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 boat.name='Motopesca'
 boat.scale.setScalar(.862)
 lanterns(boat,[[1.47,8.94,.141,3.54,0xffd798],[1.16,3.01,1.692,2.4,0xff9f49],[3.26,4.23,1.82,2.1,0x6cf8df]])
 boat.visible=false
 function sail(visible,seconds,track){
  boat.visible=visible
  if(!visible)return
  boat.position.set(-131+1.704*seconds,.092*Math.sin(seconds*1.6)+.041*Math.sin(seconds*2.83),-54.8)
  boat.rotation.x=.021*Math.sin(seconds*1.67)+.008*Math.cos(seconds*2.4)
  boat.rotation.z=.012*Math.sin(seconds*1.2)-.009*Math.cos(seconds*.93)
  track.set(boat.position.x,boat.position.z)
 }
 return {boat,sail}
}

// Scarichi del modello Blender. Le sei colonne seguono il rollio alla base,
// poi salgono e si disperdono verso poppa. Ogni sbuffo usa la stessa grana
// dello scafo. Posizione e dissolvenza sono funzioni del solo tempo di scena.
export function exhaust(ship,common){
 const roots=[]
 for(const side of [-1,1])for(let n=0;n<3;n++)for(let j=0;j<9;j++){
  const phase=(j+.26*n+.13*side+1)%9/9
  roots.push(-43.82+n*3.6,side*8.46,phase,side*5.17+n+j*2.59)
 }
 const geometry=quads('stack',new Float32Array(roots),4)
 geometry.boundingSphere=new T.Sphere(new T.Vector3(-56,32,0),41)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...common},
  vertexShader:`
   uniform float qTime;
   attribute vec4 stack;
   varying vec2 cloud,sampleUV;
   varying float opacity;
   void main(){
    float age=fract(stack.z+qTime*.137);
    float radius=2.8+13.8*age;
    float spin=stack.w+age*.95;
    float eddy=sin(stack.w+qTime*.69);
    vec3 src=vec3(stack.x,24.62,stack.y);
    src.x-=age*(19.+13.*age)+eddy*age*2.7;
    src.y+=age*(14.-5.*age)+sin(age*6.+stack.w)*age*2.;
    src.z+=age*(3.25+3.46*eddy);
    vec4 eye=modelViewMatrix*vec4(src,1.);
    eye.xy+=radius*position.xy;
    cloud=2.*uv-1.;
    sampleUV=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*cloud*.18+vec2(stack.z,age*.217);
    opacity=(1.-smoothstep(.15,1.,age))*smoothstep(.0,.08,age);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   uniform sampler2D qPaper;
   uniform float qDay;
   varying vec2 cloud,sampleUV;
   varying float opacity;
   void main(){
    float haze=texture2D(qPaper,sampleUV).r;
    float a=opacity*(1.-smoothstep(.01,.8,dot(cloud,cloud)))*(.026+.158*haze);
    gl_FragColor=vec4(mix(vec3(.015,.021,.043),vec3(.143,.158,.18),qDay),a);
    #include <colorspace_fragment>
   }`
 })
 add(ship,new T.Mesh(geometry,material)).name='Scarichi'
}

// Acqua a contatto con le barche, sul piano del mare. La chiglia resta
// registrata al modello e l'ombra si allarga nella direzione del sole.
export function mooring(boats,common){
 const extent=new T.Box3()
 const hull=[]
 for(const {x,z,height} of boats){
  const r=height/1.02,center=x-1.16*r,base=z-1.64*r
  hull.push(center,base,r)
  extent.expandByPoint(new T.Vector3(center-10*r,0,base-5.5*r))
  extent.expandByPoint(new T.Vector3(center+10*r,.05,base+5.5*r))
 }
 const geometry=quads('hull',new Float32Array(hull),3)
 geometry.boundingSphere=extent.getBoundingSphere(new T.Sphere())
 const material=new T.ShaderMaterial({
  uniforms:{qTime:common.qTime,qDay:common.qDay},
  transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec3 hull;
   varying vec2 p;
   varying float id;
   void main(){
    p=position.xy*vec2(20.,-11.);
    id=hull.x*.73;
    vec2 h=hull.xy+p*hull.z;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(h.x,.045,h.y,1.);
   }`,
  fragmentShader:`
   uniform float qTime,qDay;
   varying vec2 p;
   varying float id;
   void main(){
    float ripple=sin(p.x*3.1+p.y*1.1+qTime*2.7+id)+.52*sin(p.x*2.11-qTime*3.4);
    float beam=1.54-max(.0,p.x-.37)*.174-max(.0,p.x-3.1)*.34;
    float d=max(abs(p.y)-beam,abs(p.x)-5.68)+.12*ripple;
    float shadow=1.-smoothstep(-.4,1.77,d);
    float surf=1.-smoothstep(.03,.31,abs(d));
    float foam=surf*smoothstep(-.41,.84,ripple);
    float contact=.49*shadow+.18*foam;
    gl_FragColor=vec4(mix(vec3(.002,.016,.028),vec3(.39,.61,.63),foam*(.5+.37*qDay)),contact);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Risacca'
 return mesh
}
