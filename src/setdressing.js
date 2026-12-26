import * as T from 'three'
import {add,canvasTexture,PI} from './graphics.js'
import {limestone} from './intarsio.js'
import {shipPosition} from './lighting.js'

// Each finish is tiled at real-world scale. The textures are grayscale so
// the hand-painted vertex colors and the local lighting keep their hue.
function series(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const cache={}
export function grain(material){
 if(cache[material])return cache[material]
 const map=canvasTexture(256,256,(c,w,h)=>{
  const random=series(632118)
  const rect=(x,y,b,d,color)=>{c.fillStyle=color;c.fillRect(x,y,b,d)}
  rect(0,0,w,h,'#fff')
  const wood=material==='wood',fabric=material==='cloth',steel=material==='steel'
  if(wood){
   for(let j=0;j<390;j++){
    const y=random()*h,z=1+random()*5,tone=random()
    c.strokeStyle=tone<.5?'rgba(26,10,9,'+tone*.37+')':'rgba(255,244,198,.36)'
    c.lineWidth=.21+random()*.91
    c.beginPath()
    for(let i=0;i<=w;i+=4){
     const n=y+Math.sin(i*PI/64+y*.032)*z*.34+Math.cos(i*PI/128+y*.04)*2
     c.lineTo(i,n)
    }
    c.stroke()
   }
   for(let y=0;y<256;y+=64){
    rect(0,y,w,1,'#2e150b41');rect(0,y+1,w,1,'#fff8dd91')
    rect(0,y,w,64,'rgba(49,43,35,'+random()*.1+')')
   }
  }else if(fabric){
   for(let j=0;j<256;j+=4){
    rect(j,0,1.3,256,'#424e5744');rect(0,j,256,1.7,'#43565a3a')
   }
   c.strokeStyle='#142d3c24';c.lineWidth=1.2
   for(let i=-256;i<256;i+=32){
    c.beginPath();c.moveTo(i,0);c.lineTo(i+256,256);c.stroke()
    c.beginPath();c.moveTo(i+256,0);c.lineTo(i,256);c.stroke()
   }
  }else if(material==='marble'){
   return limestone(c,w,random)
  }else if(steel){
   // Directional scuffs, streaks of oxidation, paint chatter.
   for(let j=0;j<52;j++){
    const x=random()*256,y=random()*256
    const a=3+random()*20,b=4+random()*93
    const stain=c.createLinearGradient(x,y,x,y+b)
    stain.addColorStop(0,'rgba(72,34,11,'+random()*.13+')')
    stain.addColorStop(1,'#131f1b00')
    rect(x,y,a,b,stain)
   }
   for(let j=0;j<488;j++){
    const x=random()*256,y=random()*256,a=1+random()*1.5,b=random()**3*44
    rect(x,y,a,b,'rgba(34,26,22,'+random()*.19+')')
    rect(x+1,y+1,1,b,'#ffffff51')
   }
   for(let j=0;j<64;j++){
    const x=random()*256,y=random()*256
    rect(x,y,random()*24,.76,'#0b211f40')
   }
  }
  for(const s of [26,12,4]){
   const off=document.createElement('canvas')
   off.width=off.height=s
   const ctx=off.getContext('2d')
   for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    ctx.fillStyle='rgba(33,31,20,'+random()**3*(wood?.075:steel?.134:.097)+')';ctx.fillRect(x,y,1,1)
   }
   for(const a of [-.5,.5])for(const b of [-.5,.5])c.drawImage(off,a*w,b*h,w,h)
  }
  const pixels=c.getImageData(0,0,w,h),a=pixels.data
  for(let i=0;i<a.length;i+=4){
   const f=.9+random()*.16
   for(let j=0;j<3;j++)a[i+j]*=f
  }
  c.putImageData(pixels,0,0)
 })
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=2
 cache[material]=map
 return map
}

// All plaques, posters and dashboard faces for a deck share the same atlas.
// Procedural drawings survive every camera orientation without sprites.
const cream='#f4ddaa',sun='#fcb046',blue='#102d3a',water='#1a6371',brick='#ab3c2c'
const pad=3
function panel(c,w,h){
 const box=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b)}
 const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()}
 const path=(p,color,width=0)=>{
  c.beginPath()
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else{c.closePath();c.fillStyle=color;c.fill()}
 }
 const label=(txt,x,y,size,color=cream,align='center',face='"Barlow Condensed",sans-serif',max=w*.94)=>{
  c.font='700 '+size+'px '+face;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
  c.fillText(txt,x,y,max)
 }
 const gradient=(x,y,a,b,colors)=>{
  const g=c.createLinearGradient(x,y,a,b)
  colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v))
  return g
 }
 return {box,circle,path,label,gradient}
}
function noise(c,w,h,amount=1){
 const random=series(42971)
 c.save()
 for(let j=0;j<w*h/21;j++){
  c.fillStyle=j%2?'rgba(22,16,11,'+random()*.19*amount+')':'rgba(248,221,173,'+random()*.24*amount+')'
  c.fillRect(random()*w,random()*h,random()*2,random()*2)
 }
 c.restore()
}
function sea(c,w,h,base,night=false){
 const r=series(7742),{box,gradient}=panel(c,w,h)
 box(0,base,w,h-base,gradient(0,base,0,h,night?['#516882','#1d3552','#101c2c']:['#25848c','#0c4d67','#042e47']))
 for(let j=0;j<243;j++){
  const t=r(),x=r()*w,dx=.4+r()*(.033+t*.078)*w
  box(x,base+t*(h-base),dx,.8+r()*t*3,j%4?'#0c354938':night?'#a1cde43d':'#f2eab15b')
 }
}
function island(c,w,h){
 const {box,gradient,path,circle,label}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,['#14335b','#d95336','#fdb05b','#ffe9b6']))
 circle(w*.63,h*.39,h*.167,'#ffe7a4')
 for(const y of [.29,.35,.41,.47])path([0,h*y,w*.83,h*(y+.038),w*.66,h*(y+.037),0,h*(y+.017)],'#e98c5d73')
 sea(c,w,h,h*.59)
 for(const x of [w*.2,w*.52,w*.8]){
  path([x-2,h*.2,x+10,h*.188,x+21,h*.2,x+33,h*.19],blue,1.8)
 }
 path([-4,.49*h,w*.29,.61*h,w*.64,.69*h,w*.8,.745*h,w*.54,.76*h,0,.7*h],blue)
 const r=series(741)
 for(let j=0;j<18;j++){
  const x=r()*w*.45,y=h*.5+.32*x+r()*26
  const dx=16+23*r()
  box(x,y,dx,22,cream);box(x+dx*.7,y,dx*.32,22,brick);box(x+3,y+3,4,8,blue)
 }
 const x=w*.16,y=.485*h
 path([x-11,y+38,x-5,y-42,x+8,y-42,x+15,y+38],cream)
 box(x-11,y-49,25,11,blue);box(x-5,y-58,13,10,cream);box(x,y-69,2,12,blue)
 path([x-9,y-57,x+1,y-66,x+13,y-57],brick)
 for(const z of [-29,-22,-9,4,17])box(x,y+z,4,6,blue)
 path([w*.65,h*.76,w*.96,h*.76,w*.9,h*.8,w*.74,h*.79],cream)
 path([w*.83,h*.59,w*.81,h*.745,w*.68,h*.736],cream)
 path([w*.84,h*.595,w*.845,h*.742,w*.932,h*.747],brick)
 label('LAMPEDUSA',w/2,h*.115,w*.199)
 label('ISOLE   PELAGIE',w/2,h*.901,w*.101)
 label('S I C I L I A',w/2,h*.955,w*.053,sun)
}
function volcano(c,w,h){
 const {box,gradient,path,circle,label}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,['#1d6a80','#6eae9c','#eed391','#f57840']))
 circle(.44*w,.448*h,w*.295,'#ffe6a5')
 sea(c,w,h,h*.6)
 path([0,h*.633,w*.05,h*.51,w*.19,h*.483,w*.31,h*.356,w*.42,h*.338,w*.71,h*.496,w*.89,h*.55,w,h*.64],blue)
 path([w*.17,h*.608,w*.39,h*.427,w*.57,h*.381,w*.71,h*.486,w,h*.607,w,h*.69,w*.64,h*.62],brick)
 path([w*.35,h*.52,w*.58,h*.396,w*.61,h*.431,w*.49,h*.428],sun)
 for(let j=0;j<10;j++){
  const x=w*.10+j*w*.086,y=h*(.59+.033*Math.sin(j))
  box(x,y-14,w*.092,23,[cream,brick,sun][j%3]);box(x+2,y,6,9,blue)
 }
 for(const x of [-10,19,45,79,130,220]){
  const y=h*.827+.28*x
  path([x,y,x+12,y-44,x+48,y-70,x+17,y-30,x+24,y-5,x+4,y],blue)
 }
 label('LINOSA',w/2,h*.116,w*.27)
 label('ISOLA  VULCANICA',w/2,h*.22,w*.081,blue)
 label('STRETTO   DI   SICILIA',w/2,h*.943,w*.076)
}
function compass(c,x,y,r){
 const {circle,path,label}=panel(c,r*2,r*2)
 circle(x,y,r,blue);circle(x,y,r-3,cream);circle(x,y,r-5,blue)
 for(let n=0;n<16;n++){
  const a=PI*n/8
  const len=r*(n%2?.38:n%4?.53:.84)
  const point=(d,l)=>[x+l*Math.cos(a+d),y+l*Math.sin(a+d)]
  path([x,y,...point(.26,r*.23),...point(0,len),...point(-.26,r*.23)],n%2?water:n===12?brick:cream)
 }
 circle(x,y,r*.09,sun)
 if(r>41)label('N',x,y-r*.77,r*.21,cream)
}
function route(c,w,h){
 const {box,path,label,circle}=panel(c,w,h)
 box(0,0,w,h,'#d7cba8')
 const r=series(9823)
 for(let j=0;j<w;j+=30)path([j,0,j,h],'#47828999',1)
 for(let j=0;j<h;j+=30)path([0,j,w,j],'#47828999',1)
 // Nautical sketch of the three calls, for the chart on the desk.
 const land=[w*.09,0,w*.21,h*.06,w*.23,h*.135,w*.42,h*.16,w*.55,h*.29,w*.65,h*.3,w*.84,h*.42,w*.89,h*.3,w,h*.25,w,0]
 for(let j=6;j>=1;j--)path(land.map((x,k)=>k%2?x+j*7:x),'#42757e85',1.6)
 path(land,'#c09861')
 path(land,'#4e5239',3)
 for(let j=0;j<72;j++){
  const x=r()*w,y=r()*h
  label(String(Math.round(r()*210)),x,y,9,'#285d6e')
 }
 const a=[w*.56,h*.31],b=[w*.397,h*.656],d=[w*.222,h*.83]
 c.setLineDash([9,5]);path([...a,...b,...d],brick,5);c.setLineDash([])
 for(const [[x,y],name] of [[a,'PORTO EMPEDOCLE'],[b,'LINOSA'],[d,'LAMPEDUSA']]){
  circle(x,y,10,brick);circle(x,y,4,cream)
  label(name,x+17,y,20,blue,'left')
 }
 compass(c,w*.16,h*.322,w*.086)
 label('CANALE DI SICILIA',w*.96,h*.89,22,blue,'right')
}
function porthole(c,w,h){
 const {box,gradient,circle}=panel(c,w,h)
 const r=series(8114)
 box(0,0,w,h,gradient(0,0,0,h*.53,['#09172e','#284e75','#6084a2']))
 for(let j=0;j<153;j++)circle(r()*w,r()*h*.47,.35+r()*.95,'#d7e9f1')
 for(let j=0;j<65;j++){
  const y=h*(.24+.24*r())
  box(r()*w,y,w*(.02+.14*r()),r()*4,'#10254339')
 }
 sea(c,w,h,h*.53,true)
}

// Gli oblò guardano lo stesso panorama, con una sola luna nella direzione
// della vista. Il vetro e le sue striature restano fermi rispetto al telaio.
function portholes(g,atlas,tile,pos,uv,idx){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx)
 const material=new T.MeshBasicMaterial({map:atlas}),clock=new T.Vector2()
 const {width:w,height:h}=atlas.image
 const crop=new T.Vector4(tile.x/w,1-(tile.y+tile.h)/h,tile.w/w,tile.h/h)
 material.customProgramCacheKey=()=> 'oblo'
 material.onBeforeCompile=shader=>{
  shipPosition(shader)
  shader.uniforms.windowTime={value:clock}
  shader.uniforms.windowCrop={value:crop}
  shader.fragmentShader='uniform vec2 windowTime;uniform vec4 windowCrop;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    float time=windowTime.x, day=windowTime.y;
    vec3 ray=normalize(vShip-cameraPosition);
    vec2 p=vMapUv-.5;
    float a=atan(ray.x,-ray.z);
    float y=p.y+.25*ray.y+.035+.009*sin(.62*time+a);
    float u=.5+a*.159155+.135*p.x;
    float water=1.-smoothstep(-.006,.006,y);
    u+=water*.003*sin(67.*y+1.23*time);
    vec2 q=vec2(fract(u),clamp(y+.47,.02,.98));
    vec3 view=texture2D(map,windowCrop.xy+windowCrop.zw*q).rgb;
    float dawn=smoothstep(.01,.28,day);
    float morning=smoothstep(.22,.85,day);
    vec3 horizon=mix(vec3(.8,.327,.16),vec3(.29,.64,.85),morning);
    vec3 zenith=mix(vec3(.11,.146,.36),vec3(.11,.41,.66),morning);
    vec3 sky=mix(horizon,zenith,smoothstep(.0,.38,y));
    vec3 waterline=mix(vec3(.163,.088,.122),vec3(.035,.27,.39),morning);
    vec3 sea=mix(waterline,vec3(.022,.089,.148),smoothstep(.0,.41,-y));
    view=mix(view,mix(sky,sea,water)+view*.27,dawn);
    float dx=7.1*(a-.445);
    float halo=length(vec2(dx,y-.188));
    float moon=1.-smoothstep(.049,.058,halo);
    float wake=(1.-smoothstep(.0,.14,abs(dx)))*water;
    float harbour=1.-smoothstep(20.,175.,min(time,min(abs(time-1970.)-50.,2820.-time)));
    float coast=sin(38.*u)*.064+.021*sin(152.*u)+.018*sin(19.*u)-.008;
    float ridge=harbour*step(0.,y)*smoothstep(y,y+.009,coast);
    float town=step(.73,fract(128.*u))*step(y,.018);
    view=mix(view,vec3(.008,.025,.048)+day*.063+town*vec3(.65,.34,.069),ridge);
    vec3 pearl=mix(vec3(.91,.97,.94),vec3(1.,.664,.295),dawn);
    view+=pearl*(.12*exp(-9.*halo)+moon*.78+wake*view.b*.86)*(1.-morning);
    float streak=1.-smoothstep(.0,.17,abs(fract(p.x-.41*p.y+.535+.12*ray.x)-.5));
    view+=vec3(.052,.09,.13)*streak;
    diffuseColor.rgb*=view*(1.-.84*smoothstep(.32,.505,length(p)))*(.87-.31*dawn);
   `)
 }
 add(g,new T.Mesh(geo,material))
 return (time,day)=>clock.set(time,day)
}
function timberPanel(c,w,h){
 const {box,path,gradient}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,w,0,['#442219','#a3613b','#7a4125','#b67949','#532e20']))
 const random=series(255)
 for(let n=0;n<275;n++){
  const x=random()*w
  const shade=n%4?'#30190e26':'#e2af7b1f'
  c.beginPath()
  for(let y=0;y<h+8;y+=8)c.lineTo(x+Math.sin(x*.039+y*.017)*2.8+Math.cos(y*.13)*.38,y)
  c.strokeStyle=shade;c.lineWidth=random()*2;c.stroke()
 }
 for(let j=0;j<3;j++){
  const x=18+11*j
  path([x,x,w-x,x,w-x,h-x,x,h-x,x,x],'#402417',5)
  path([x+2,x+2,w-x-2,x+2,w-x-2,h-x-2,x+2,h-x-2,x+2,x+2],'#bb8554',2)
 }
}
function wall(c,w,h){
 const {box,gradient}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,['#493529','#b88e5d','#d2ad79','#c69b6b','#805938']))
 const r=series(8985)
 for(let x=0;x<w;x++){
  const alpha=.03+r()*.12
  box(x,0,1,h,'rgba(49,24,7,'+alpha+')')
 }
 for(let x=0;x<w;x+=20){
  box(x,0,2,h,'#ecc99729');box(x+2,0,2,h,'#553c273b')
 }
 for(let j=0;j<125;j++){
  const u=r()*w
  c.beginPath()
  for(let y=-4;y<h+8;y+=4){
   const knot=Math.exp(-((y-102)**2+(u-66)**2*5)/1600)
   c.lineTo(u+3*Math.sin(u*.32+y*.02)+Math.sign(u-66)*knot*10,y)
  }
  c.strokeStyle=j%4?'#4a1f0e24':'#ffe6b333'
  c.lineWidth=.27+r()*.86
  c.stroke()
 }
 for(let i=0;i<32;i++){
  const x=i*.89
  const alpha=.14*Math.exp(-i*.1)
  box(x,0,1,h,'rgba(38,28,21,'+alpha+')')
  box(w-x-1,0,1,h,'rgba(38,28,21,'+alpha+')')
 }
}
function brassPanel(c,w,h){
 const {box,gradient,path}=panel(c,w,h)
 box(0,0,w,h,'#0c272d')
 box(3,3,w-6,h-6,gradient(0,0,0,h,['#255e61','#19444e','#103140']))
 path([3,h-3,3,3,w-3,3],'#bf9667',2)
 path([15,14,w-15,14,w-15,h-12,15,h-12,15,14],'#0e2931',5)
 path([15,h-10,w-13,h-10,w-13,15],'#648783',2)
 for(let x=21;x<w-17;x+=8)box(x,18,1,h-32,'#eee1b516')
}
function room(c,w,h){
 const {box,path,label,circle,gradient}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,['#15414d','#132939']))
 box(0,h*.74,w,h*.26,'#d49146')
 for(const x of [9,w-9])for(const y of [9,h-9])circle(x,y,3,'#e7d4a7')
 label('07',w*.5,h*.45,h*.54,cream)
 label('CABINA',w*.5,h*.866,w*.24,blue)
 path([w*.36,h*.134,w*.5,h*.074,w*.64,h*.134],sun,3)
}
function carpetRose(c,w,h){
 // Rosone tessuto. Il numero resta distinguibile dal cerchio dell'azione.
 const {box,circle,path,label}=panel(c,w,h)
 const x=w/2,y=h/2
 circle(x,y,x,'#0c2836')
 for(const [k,col] of [[.98,'#a77742'],[.957,'#234859'],[.839,'#bd8b52'],[.826,'#123441']])circle(x,y,x*k,col)
 c.save();c.translate(x,y)
 for(let i=0;i<32;i++){
  const a=i%4===0?.81:i%2===0?.63:.45
  const b=i%4===0?.17:.095
  path([0,-x*.29,0,-x*a,x*b,-x*.34],i%4?'#3c7d80':'#cf975b')
  path([0,-x*.29,0,-x*a,-x*b,-x*.34],i%4?'#214f5c':'#724337')
  box(-1,-x*.931,2,x*(i%2?.037:.068),'#a5825d')
  c.rotate(PI/16)
 }
 c.restore()
 circle(x,y,x*.356,'#c4985f');circle(x,y,x*.331,'#123948')
 label('07',x,y,h*.26,'#c1ad79')
 for(let i=0;i<w;i+=3){box(i,0,1,h,'#1c313d3b');box(0,i,w,1,'#dec07813')}
 box(0,0,w,h,'#142d364f')
}
function majolica(c,w,h){
 const {box,circle,path}=panel(c,w,h)
 c.scale(w/256,h/128)
 for(let row=0;row<2;row++)for(let col=0;col<4;col++){
  c.save()
  c.translate(32+col*64,32+row*64)
  box(-32,-32,64,64,'#524537');box(-31,-31,62,62,'#ecd4a4')
  circle(0,0,27,'#15586c');circle(0,0,24,cream)
  for(let j=0;j<4;j++){
   path([-30,-30,-16,-30,-25,-25,-30,-16],'#247488')
   path([0,-6,-7,-13,0,-25,7,-13],j%2?'#1f7881':'#c55821')
   path([-11,-6,-16,-16,-6,-11],blue)
   c.rotate(PI/2)
  }
  circle(0,0,8,'#1a3b54');circle(0,0,5,'#ffb330')
  c.restore()
 }
}
function pianoPoster(c,w,h){
 const {box,gradient,circle,path,label}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,w,h,['#291624','#913e32','#291624']))
 circle(w*.41,h*.42,w*.315,'#e7aa55')
 for(let n=0;n<3;n++)path([0,h*(.35+.053*n),w,h*(.225+.053*n)],'#f9dc9d83',2)
 c.save()
 c.translate(w*.52,h*.596)
 c.rotate(-.29)
 for(let n=-5;n<=5;n++){
  box(n*w*.109,-w*.185,w*.108,w*.36,n%2?'#f4ddb3':'#eec492')
  if(n%3)box((n-.174)*w*.109,-w*.185,w*.045,w*.21,blue)
 }
 c.restore()
 label('NOTTI',w/2,h*.103,w*.245)
 label('ALLE   PELAGIE',w/2,h*.218,w*.122,sun)
 label('PIANO  BAR',w/2,h*.874,w*.179)
 label('P O P P A',w/2,h*.953,w*.085,sun)
}
function coffeeMenu(c,w,h){
 const {box,label,path}=panel(c,w,h)
 box(0,0,w,h,'#193d3b');box(7,7,w-14,h-14,'#efe5c3');box(10,10,w-20,h-20,'#1b3939')
 label('AL BAR',w/2,h*.138,w*.242)
 path([w*.14,h*.242,w*.86,h*.242],cream,2)
 for(const [i,name] of ['Caffè','Arancine','Cassata','Granita'].entries()){
  label(name,w*.5,h*(.36+i*.125),w*.144,i%2?cream:sun,'center','Georgia,serif')
 }
 label('P R U A',w/2,h*.881,w*.106)
}
function crossing(c,w,h){
 // Profilo del modello locale. Due ponti finestrati sopra gli oblò, gru e
 // scialuppa a poppa, cubia d'ancora a prua e colori della Regione.
 const {box,gradient,path,circle}=panel(c,w,h),r=series(35841)
 c.scale(w/512,h/144)
 box(0,0,512,144,gradient(0,0,0,92,['#0d3449','#537787','#da7350','#ffbe65']))
 circle(389,43,32,'#ffe7a2')
 for(let j=0;j<20;j++)box(r()*512,r()*58,23+r()*124,r()*4,'#ffe0a42c')
 path([0,72,48,42,76,45,91,36,142,58,176,83,0,92],blue)
 path([401,88,444,62,468,68,512,41,512,98],blue)
 for(let j=0;j<24;j++)box(r()<.5?r()*87:435+r()*76,73+r()*11,2+r()*4,2,cream)
 box(0,86,512,58,gradient(0,86,0,144,['#206975','#102833','#112935']))
 for(let j=0;j<190;j++)box(r()*512,87+r()*51,1+r()*18,1,r()<.5?'#84c3bb6a':'#d39e704f')
 const white='#f8eed5',shadow='#7e9ba2'
 path([100,87,92,45,220,43,220,35,357,35,374,52,425,52,400,87],white)
 path([99,87,98,79,304,79,368,64,412,64,400,87],shadow)
 box(93,56,248,3,blue)
 box(214,27,118,10,white)
 box(318,21,49,11,white)
 box(317,26,52,5,blue)
 box(337,11,2,12,cream)
 box(330,15,16,2,cream)
 box(404,32,1,20,white)
 box(399,36,10,1,white)
 path([132,46,132,34,168,34,173,46],white)
 for(let x=138;x<163;x+=9)box(x,29,5,6,blue)
 box(145,35,10,11,brick)
 path([145,35,155,35,145,46],sun)
 path([149,48,160,40,196,40,198,45,191,51,152,51],brick)
 box(164,42,26,3,sun)
 for(let row=0;row<2;row++)for(let k=0;k<20;k++)box(217+k*6,31+row*9,3,4,blue)
 for(let k=0;k<34;k++)box(108+k*7,60,4,7,blue)
 for(let k=0;k<8;k++)box(395+k*3,55,1.8,2,blue)
 circle(393,72,4,blue)
 path([63,86,101,83,404,84,446,78,408,89,82,89],cream)
}
function safety(c,w,h){
 const {box,path,label,circle}=panel(c,w,h)
 box(0,0,w,h,'#e4d8b8')
 box(0,0,w,42,'#15583f')
 label('PIANO DI EMERGENZA',w/2,22,23)
 box(22,72,w-44,h*.48,'#d1d1b3')
 for(let j=0;j<5;j++){
  const x=30+j*(w-61)/4
  path([x,78,x,h*.482],blue,2)
  path([x,h*.482+33,x,65+h*.48],blue,2)
 }
 path([28,79,w-30,79,w-30,65+h*.48,28,65+h*.48,28,79],blue,2)
 path([30,h*.482+14,w-30,h*.482+14],'#257858',8)
 circle(w*.52,h*.482+14,11,brick)
 label('PONTE CABINE',w/2,h*.74,25,blue)
 for(let j=0;j<4;j++)box(23,h*.81+j*8,w-51-(j%2)*35,4,blue)
}
function logistics(c,w,h,kind){
 const {box,circle,path,label}=panel(c,w,h)
 const fruit=kind==='citrus',cold=kind==='frigo'
 const ground=fruit?'#ecd8a1':cold?'#d8dfdf':'#15354c'
 const accent=fruit?'#c75421':cold?'#1e5369':'#efb53d'
 const type=fruit?'#184928':cold?'#094059':'#f8e7c7'
 box(0,0,w,h,ground)
 for(let j=0;j<3;j++){
  const y=h-.06*h*(j+1)
  box(0,y,w,.028*h,accent)
 }
 if(!fruit){
  for(const s of [-1,1]){
   c.save();c.translate(w*.196+s*2,h*.436);c.rotate(s*.077)
   c.globalAlpha=s>0?1:.4
   path([-66,1,-17,-10,21,-45,7,-4,68,16,-24,24],accent)
   c.restore()
  }
  path([38,94,152,90,137,104,75,105],type)
 }else{
  circle(78,83,42,'#e57618');circle(109,95,34,accent)
  path([114,48,88,44,74,7,103,20,110,39,132,22,157,24,138,39],type)
  circle(107,73,3,'#f3d982')
  circle(114,77,2,'#f3d982')
 }
 label(fruit?'AGRUMI':cold?'LINEA FRESCO':'PELAGIE',w*.626,h*.34,71,type,'center','"Barlow Condensed",sans-serif',w*.62)
 label(fruit?'RIBERA   •   SICILIA':cold?'TRASPORTI FRIGORIFERI':'TRASPORTI MARITTIMI',w*.626,h*.66,28,accent,'center','"Barlow Condensed",sans-serif',w*.59)
 for(let y=10;y<h;y+=12)box(0,y,w,1,'#56351a12')
}
function cargoTag(c,w,h,cold=false){
 const {box,path,label}=panel(c,w,h)
 box(0,0,w,h,cold?'#cddee0':'#ede7cd')
 box(7,7,w-14,38,blue)
 label('CT  •  '+(cold?'FRIGO 08':'N° 27364'),w/2,24,22)
 label(cold?'−18 °C':'CARGO',w/2,74,51,blue)
 path([12,106,w-12,106],blue,3)
 for(let k=0;k<4;k++){
  const y=122+k*23
  label(['PESO','TARA','MAX','VOL'][k],12,y,18,blue,'left')
  label(['800 KG','120 KG','920 KG','33 M³'][k],w-12,y,17,blue,'right')
 }
 const random=series(37)
 for(let x=14;x<w-14;x+=4)box(x,216,1.3+2*random(),h-228,blue)
}
function danger(c,w,h){
 const {box,path,label}=panel(c,w,h)
 box(0,0,w,h,'#de9d28')
 for(let j=0;j<14;j++){
  const x=j*26-28
  path([x,0,x+14,0,x+4,18,x-10,18],blue)
  path([x,h-18,x+14,h-18,x+4,h,x-10,h],blue)
 }
 path([w*.5,36,w*.22,h*.61,w*.78,h*.61,w*.5,36],blue,6)
 path([w*.54,h*.203,w*.42,h*.384,w*.51,h*.38,w*.464,h*.57,w*.596,h*.323,w*.5,h*.332],blue)
 label('PERICOLO',w/2,h*.705,31,blue)
 label('ALTA TENSIONE',w/2,h*.818,19,blue)
}
function truckPlate(c,w,h){
 const {box,label}=panel(c,w,h)
 box(0,0,w,h,'#eee8d7')
 box(0,0,24,h,'#2c5083')
 box(w-24,0,24,h,'#2c5083')
 label('I',12,h*.58,21)
 label('P  1 T 1 0',w/2,h*.47,48,blue,'center','"Barlow Condensed",sans-serif',w*.75)
}
function glass(c,w,h,lit=false){
 const {box,gradient,path}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,lit?['#723a1b','#d49344','#cc7835','#5f3b2b']:['#1b2b49','#60849a','#183748','#0f202c']))
 for(let x=28;x<w;x+=62){
  box(x,h*.56,39,h*.48,'#04111a4d')
  box(x-6,h*.55,45,3,'#02071367')
 }
 path([0,h*.36,w,h*.23,w,h*.264,0,h*.39],lit?'#fff5b890':'#b8e4ed6c')
 for(let x=34;x<w;x+=114)path([x,0,x+40,0,x-54,h,x-94,h],'#ceffea2e')
}
function windshield(c,w,h){
 // Interno in silhouette dietro il vetro, tergi e riflessi dei neon.
 const {box,gradient,path}=panel(c,w,h)
 c.scale(w/352,h/144)
 box(0,0,352,144,gradient(0,0,0,144,['#18212e','#527587','#273f4c','#0c1a28']))
 box(0,0,352,22,'#1d3344b8')
 box(0,18,352,3,'#9ccdd052')
 for(const x of [70,264]){
  path([x-51,131,x-48,86,x-37,77,x+32,77,x+48,84,x+49,131],'#111b27ab')
  box(x-26,42,52,29,'#142332c8')
  box(x-18,69,4,11,'#172431cc');box(x+14,69,4,11,'#172431cc')
 }
 path([226,121,232,100,246,92,266,92,283,99,289,122],'#0c1827',7)
 path([0,105,82,117,185,119,288,113,352,109,352,144,0,144],'#0f1f29')
 box(177,0,5,21,'#142534')
 box(149,14,60,14,'#0e1e28')
 for(const x of [8,178]){
  path([x,12,x+107,0,x+130,4,x+14,24],'#9dd2df75')
  path([x+19,29,x+165,6,x+153,11,x+28,34],'#b0e8e875')
  path([x+76,0,x+139,0,x+59,142,x+37,142],'#a4cee721')
  path([x+79,137,x+27,96,x+120,100],'#091927',4)
  path([x+16,96,x+79,99],'#84929a',1)
 }
 box(322,89,18,19,'#ecd490');box(325,93,13,7,'#1e6669')
 box(0,139,352,5,'#13212b')
}
function hydrant(c,w,h){
 const {box,path,label,circle,gradient}=panel(c,w,h)
 c.scale(w/160,h/192)
 box(0,0,160,192,gradient(0,0,0,192,['#f15d36','#91221f','#731d1c']))
 box(11,10,138,39,'#e8dcc1')
 label('IDRANTE',80,30,29,'#922220')
 box(11,56,138,120,'#541d1a')
 box(15,60,130,111,'#18262c')
 for(let i=0;i<7;i++)circle(78,116,50-i*6,i%2?'#735c43':'#c6ad79')
 circle(78,116,20,'#b52e21');circle(78,116,8,'#3b1a1b')
 box(124,96,12,60,'#4e7280');box(122,109,16,20,'#ad8242')
 path([42,60,83,60,25,170,15,170,15,124],'#c1d9e62b')
 box(141,84,12,23,'#d7c890')
}
function freezer(c,w,h){
 const {box,path,label}=panel(c,w,h)
 box(0,0,w,h,'#bed2d3')
 box(5,5,w-10,h-10,'#0e4760')
 c.save();c.translate(w*.5,h*.378)
 for(let i=0;i<6;i++){
  path([0,0,0,-w*.355],'#d2eee9',5)
  path([-w*.094,-w*.304,0,-w*.196,w*.094,-w*.304],'#d2eee9',5)
  c.rotate(PI/3)
 }
 c.restore()
 box(5,h*.681,w-10,h*.29,'#bed2d3')
 label('−18 °C',w*.5,h*.818,w*.302,blue)
}
function garageStencil(c,w,h,lorry=false){
 const {box,label,path,circle,gradient}=panel(c,w,h)
 c.scale(w/192,h/192)
 box(0,0,192,192,gradient(0,0,0,192,['#47606a','#253844','#354757']))
 if(lorry){
  box(20,54,94,68,cream)
  path([122,70,153,70,172,99,172,121,122,121],cream)
  path([128,76,151,76,164,99,128,99],blue)
  for(const x of [49,137]){
   circle(x,119,16,blue);circle(x,119,11,cream)
  }
 }else{
  label('03',96,95,156,cream,'center','"Barlow Condensed",sans-serif',174)
  box(94,24,4,133,'#344e5b')
  box(16,93,160,2,'#344e5b')
 }
 for(let j=0;j<7;j++){
  const y=2+j*28
  box(0,y,192,2,'#091f2f47');box(0,y+2,192,2,'#addeee3c')
 }
 for(let j=0;j<5;j++){
  const x=15+j*33
  path([x,180,x+12,158,x+26,158,x+14,180],'#dba043')
 }
 const r=series(28138)
 for(let j=0;j<470;j++)box(r()*192,r()*192,r()*9,r()*2,'#26394486')
}
function boatNumber(c,w,h,starboard=false){
 const {box,path,label}=panel(c,w,h)
 box(0,0,w,h,'#e1d8b8')
 box(0,0,h*1.1,h,'#164151')
 label(starboard?'01':'02',h*.54,h*.48,h*.84,cream)
 label('COSTANZA  I',w*.631,h*.38,h*.46,blue)
 label('S A L V A T A G G I O',w*.631,h*.756,h*.206,brick)
 path([0,h*.96,w,h*.96],blue,3)
}
function deckMark(c,w,h,stern=false){
 const {box,gradient,path,label,circle}=panel(c,w,h)
 const ground=stern?'#982f25':'#1c5272',edge=stern?'#481c1f':'#0a293c'
 box(0,0,w,h,gradient(0,0,0,h,[ground,ground,edge]))
 label(stern?'02':'01',w*.5,h*.437,w*.834,cream)
 box(0,h*.72,w,h*.28,edge)
 label(stern?'POPPA':'PRUA',w*.5,h*.843,w*.213,sun)
 path([6,h-6,w-6,h-6,w-6,6,6,6,6,h-6],'#ffe1a3',2)
 for(const x of [11,w-11])for(const y of [12,h-12])circle(x,y,2,cream)
 const r=series(28137)
 for(let j=0;j<90;j++)box(r()*w,r()*h,2,r()*18,'#40231332')
}
function bridgeGlass(c,w,h){
 const {box,path,gradient}=panel(c,w,h)
 box(0,0,w,h,gradient(0,0,0,h,['#102531','#416880','#254250','#111926']))
 for(let j=0;j<5;j++){
  const x=j*w/5
  const glow=j===3?'#ffc478':'#97ebff'
  box(x+8,15,w/5-16,4,glow)
  box(x+12,21,w/5-24,2,'#d7e8d36e')
  if(j===1||j===3){
   box(x+21,h*.44,w/5-42,h*.55,'#0e1e2b')
   box(x+34,h*.34,w/5-68,h*.1,'#0e1e2b')
  }
  const y=h*(.773+.061*(j%2))
  box(x,y,w/5,h-y,'#0e1c24')
  for(let n=0;n<3;n++){
   box(x+5+n*29,y-12,26,21,'#101c22')
   box(x+9+n*29,y-9,18,12,glow)
   box(x+11+n*29,y-6,8,2,'#173534')
  }
  path([x+74,0,x+115,0,x+36,h,x,h],'#b0def32c')
  path([x+132,0,x+141,0,x+61,h,x+54,h],'#aad2eb26')
 }
 path([0,h*.36,w,h*.28,w,h*.31,0,h*.38],'#ffc68d52')
}
function sonar(c,w,h){
 const {box,circle,path}=panel(c,w,h)
 box(0,0,w,h,'#09232d')
 for(let i=1;i<=5;i++){
  box(w*i/6,0,1,h,'#336c64')
  box(0,h*i/6,w,1,'#336c64')
 }
 for(let j=0;j<3;j++){
  circle(w*.32,h*.5,h*(.45-j*.14),'#70c6a9')
  circle(w*.32,h*.5,h*(.421-j*.14),'#0c4343')
  box(w*.58,h*(.235+j*.23),w*(.27-j*.052),h*.086,j===2?sun:'#73d5b1')
 }
 path([w*.32,h*.5,w*.466,h*.274,w*.446,h*.193],'#c0f1df')
}
function assembly(c,w,h){
 const {box,path,circle,label}=panel(c,w,h)
 box(0,0,w,h,'#e8e4c8')
 box(4,4,w-8,h-8,'#287252')
 for(const s of [-1,1])for(const t of [-1,1]){
  const x=w*.5,z=h*.4
  path([x+s*48,z+t*39,x+s*73,z+t*64],cream,8)
  path([x+s*38,z+t*29,x+s*41,z+t*53,x+s*62,z+t*32],cream)
 }
 for(const s of [-1,1]){
  const x=w*.5+s*18
  circle(x,h*.34,12,cream)
  box(x-10,h*.418,20,37,cream)
 }
 label('RACCOLTA',w*.5,h*.84,h*.165,cream)
}
// A few low-resolution hand-painted interiors give the distant arcades
// depth without duplicating models in every apartment and storefront.
function shutters(c,w,h,terra=false){
 const {box,gradient}=panel(c,w,h)
 const frame=terra?'#924934':'#2a6664',slat=terra?'#b97548':'#437574'
 const shade=terra?'#482825':'#112b36'
 box(0,0,w,h,shade)
 for(let y=5;y<h;y+=10){
  box(5,y,w-10,8,gradient(0,y,0,y+7,[slat,frame,shade]))
 }
 for(const s of [-1,1]){
  const x=s<0?0:w-10
  box(x,0,10,h,frame)
  box(x,0,1.3,h,slat)
  for(const z of [.054,.886])box(x,h*z,9,13,blue)
 }
 for(const y of [0,h*.5,h-10]){
  box(0,y,w,10,frame)
  box(0,y,w,1.8,slat)
 }
}
function apartment(c,w,h,lit=false){
 const {box,gradient,path}=panel(c,w,h)
 const shade=lit?'#583633':'#172636',wood=lit?'#925632':'#47626b'
 const sky=lit?'#ffcd79':'#98c9d1'
 box(0,0,w,h,wood)
 for(const s of [-1,1]){
  const x=s<0?5:w/2+3
  const p=w*.5-8
  box(x,5,p,h-10,gradient(0,5,0,h,[sky,lit?'#e1a763':'#517088',shade,shade]))
  for(let j=0;j<13;j++){
   const off=x+j*p/13
   box(off,5,p/26,h-10,j%3===0?'#fbda9944':'#06082026')
  }
  path([x,4,x+p*.4,4,x+p*.183,h*.71,x,h*.91],'#fcf5c655')
  box(x,h*.392,p,4,wood)
 }
 box(0,h*.69,w,h*.24,shade)
 box(0,h*.698,w,h*.112,'#ffffff0d')
 box(0,0,w,5,wood)
 for(const x of [3,w*.5,w-5])box(x,0,2,h,'#efd3b2bb')
}
function ceramics(c,w,h){
 const {box,circle,path,gradient}=panel(c,w,h)
 const r=series(84934)
 box(0,0,w,h,gradient(0,0,0,h,['#4a2d24','#b87543','#442518']))
 for(let j=0;j<3;j++){
  const y=h*(.308+j*.31)
  box(0,y,w,10,'#482318')
  box(0,y,w,3,'#da9d56')
  for(let i=0;i<5;i++){
   const x=(i+.5)*w/5,col=[cream,water,'#c37429',brick,sun][(j+i)%5]
   const b=13+r()*10,z=y-b
   if((i+j)%3===0){
    for(const [k,clr] of [[1,cream],[.91,water],[.76,cream],[.58,sun],[.23,brick]])circle(x,z,b*k,clr)
    for(let n=0;n<10;n++)circle(x+b*.682*Math.cos(n*PI/5),z+b*.682*Math.sin(n*PI/5),1.37,blue)
   }else{
    path([x-b*.52,y,x-b*.91,z,x-b*.67,z-b,x-b*.28,z-b*1.35,
     x-b*.43,z-b*1.68,x+b*.43,z-b*1.68,x+b*.28,z-b*1.35,x+b*.67,z-b,x+b*.91,z,x+b*.52,y],
     gradient(x-b,0,x+b,0,['#442845',col,col,'#422a1f']))
    box(x-b*.83,z-b*.36,b*1.66,4,cream)
    box(x-b*.87,z-b*.11,b*1.74,2,water)
    circle(x,z-b*.71,3,sun)
   }
  }
 }
 for(const x of [1,w-5])box(x,0,4,h,'#542d22')
}
function calcarenite(c,w,h){
 const {box,gradient}=panel(c,w,h)
 const r=series(4385)
 box(0,0,w,h,'#755f43')
 for(let j=0;j<6;j++){
  const y=j*h/6,a=h/6-1
  for(let i=-1;i<5;i++){
   const x=(i+.5*(j%2))*w/4
   const color=['#cda978','#b59068','#cfb486','#b7966d'][Math.floor(r()*4)]
   box(x,y,w/4-1.6,a,gradient(x,y,x+8,y+a,['#dbca9f',color]))
   for(let k=0;k<57;k++){
    box(x+w/4*r(),y+a*r(),r()*4,1+r()*2,r()>.43?'#5c381c42':'#ece9ba5a')
   }
  }
 }
}
function tapparella(c,w,h,white=true){
 const {box,gradient}=panel(c,w,h)
 const shade=white?'#726a57':'#324445',light=white?'#f3edda':'#769688'
 box(0,0,w,h,shade)
 for(let j=0;j<35;j++){
  const y=j*h/35
  box(0,y,w,h/35-.47,gradient(0,y,0,y+h/35,[light,light,shade]))
 }
 box(0,0,3,h,shade);box(w-3,0,3,h,shade)
}
function pietra(c,w,h){
 const {box,path}=panel(c,w,h)
 const r=series(8965)
 box(0,0,w,h,'#645440')
 const ySize=h/4
 for(let j=0;j<4;j++){
  for(let k=-1;k<11;k++){
   const x=(k+(j%2)*.5)*w/10,y=j*ySize,p=w/10
   const col=['#cdb78f','#bca371','#967d58','#ad976f'][Math.floor(4*r())]
   path([x+2,y+5*r(),x+p*.71,y+1,x+p-2,y+5,x+p-3*r(),y+ySize-5,
         x+p*.74,y+ySize-.5,x+6,y+ySize-3,x+1,y+ySize*.62],col)
   for(let i=0;i<5;i++)box(x+p*r(),y+ySize*r(),r()*5,1.3,'#49331869')
  }
 }
}
function dryWall(c,w,h){
 const {box,gradient,path}=panel(c,w,h)
 const r=series(87173)
 box(0,0,w,h,gradient(0,0,0,h,['#c6af8a','#e1cfaa','#ddc9a8','#d8bc8c']))
 // Worn plaster, rough lime edges, small cracks and mineral runs.
 for(let j=0;j<21;j++){
  const x=w*r(),y=h*(j<7?r()*.183:r()),a=4+r()*22
  const p=[]
  for(let k=0;k<23;k++){
   const radius=(.51+.52*r())*a,phi=k*2*PI/23
   p.push(x+Math.cos(phi)*radius,y+Math.sin(phi)*radius)
  }
  path(p,'#f3debc',3.3)
  path(p,j%2?'#bba38a':'#ae9073')
 }
 for(let j=0;j<2500;j++){
  const x=w*r(),y=h*r(),a=r()*9
  box(x,y,a,.75+r()*2,r()<.5?'#5c411e25':'#ffedc725')
 }
 for(let j=0;j<65;j++)box(r()*w,0,1.4+r()*8,h*r()*.45,'#4e391e16')
}
function campanile(c,w,h){
 const {box,circle}=panel(c,w,h)
 box(0,0,w,h,'#e1d6b3');circle(w/2,h/2,w*.484,blue)
 circle(w/2,h/2,w*.429,'#cbc7aa')
 c.save();c.translate(w/2,h/2)
 for(let i=0;i<12;i++){box(-3,-w*.39,6,12,blue);c.rotate(PI/6)}
 c.rotate(-PI*.334);box(-3,-w*.233,6,w*.262,blue)
 c.rotate(PI*.48);box(-2,-w*.351,4,w*.366,blue)
 circle(0,0,4,brick);c.restore()
}
const drawings={
 shutters,shuttersRed:(...a)=>shutters(...a,true),apartment,warmFlat:(...a)=>apartment(...a,true),
 ceramics,calcarenite,tapparella,verde:(...a)=>tapparella(...a,false),pietra,dryWall,campanile,
 island,volcano,route,porthole,timberPanel,wall,crossing,safety,danger,truckPlate,assembly,glass,
 brassPanel,room,carpetRose,majolica,pianoPoster,coffeeMenu,windshield,hydrant,freezer,
 garageStencil,truckStencil:(...args)=>garageStencil(...args,true),
 sternMark:(...a)=>deckMark(...a,true),bowMark:deckMark,bridgeGlass,sonar,
 boatNumber,boatOne:(...a)=>boatNumber(...a,true),glassLit:(...a)=>glass(...a,true),
 cargoTag,coldTag:(...a)=>cargoTag(...a,true),
 citrus:(...a)=>logistics(...a,'citrus'),frigo:(...a)=>logistics(...a,'frigo'),ship:(...a)=>logistics(...a,'ship')
}
const sizes={
 shutters:[96,256],shuttersRed:[96,256],apartment:[160,256],warmFlat:[160,256],
 campanile:[128,128],ceramics:[256,288],calcarenite:[224,192],pietra:[256,96],
 tapparella:[96,186],verde:[96,186],dryWall:[224,256],
 route:[512,320],wall:[256,256],timberPanel:[192,384],porthole:[512,192],
 crossing:[512,144],
 brassPanel:[176,80],room:[128,160],carpetRose:[256,256],majolica:[256,128],
 pianoPoster:[176,256],coffeeMenu:[176,256],
 windshield:[352,144],hydrant:[160,192],garageStencil:[192,192],truckStencil:[192,192],
 freezer:[128,160],
 bowMark:[128,160],sternMark:[128,160],bridgeGlass:[512,144],sonar:[128,64],
 cargoTag:[160,256],coldTag:[160,256],danger:[156,224],truckPlate:[256,78],
 ship:[512,176],frigo:[512,176],citrus:[512,176],assembly:[216,234],
 glass:[240,160],glassLit:[240,160],boatNumber:[384,96],boatOne:[384,96]}
const placements=new WeakMap()
export function decal(g,type,x,y,z,w,h,ry=0,rx=0,rz=0){
 const o=add(g,new T.Object3D(),x,y,z)
 o.rotation.set(rx,ry,rz,'YXZ')
 placements.set(o,{type,w,h})
}
// Pack once per deck. One lit draw call for every printed design.
export function finishDecals(g,ship=false){
 const markers=[],tiles=new Map()
 g.updateMatrixWorld()
 let x=0,y=0,lastRow=0
 const width=ship?512:1024
 g.traverse(o=>{
  const data=placements.get(o)
  if(!data)return
  const {type}=data
  if(!tiles.has(type)){
   const [w,h]=sizes[type]??[256,360]
   if(x+w>width){y+=lastRow;x=lastRow=0}
   const tile={x:x+pad,y:y+pad,w:w-pad*2,h:h-pad*2}
   tiles.set(type,tile)
   x+=w;lastRow=Math.max(h,lastRow)
  }
  markers.push({o,...data})
 })
 if(!markers.length)return
 let height=y+lastRow
 // Le stampe di bordo hanno proporzioni molto diverse. Riempi prima le
 // righe alte con le locandine, poi gli spazi liberi con targhe e quadranti.
 if(ship){
  const rows=[]
  height=0
  for(const tile of [...tiles.values()].sort((a,b)=>b.h-a.h||b.w-a.w)){
   const w=tile.w+pad*2
   let row=rows.find(r=>r.x+w<=width)
   if(!row){
    row={x:0,y:height}
    rows.push(row)
    height+=tile.h+pad*2
   }
   tile.x=row.x+pad;tile.y=row.y+pad
   row.x+=w
  }
 }
 const atlas=canvasTexture(width,height,ctx=>{
  for(const [type,rect] of tiles){
   const {x,y,w,h}=rect
   ctx.save();ctx.translate(x,y)
   ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
   drawings[type](ctx,w,h)
   noise(ctx,w,h,.86)
   ctx.restore()
   // Extend the edge pixels so mipmapped text has no black fringe.
   for(const v of [0,1]){
    ctx.drawImage(ctx.canvas,x,y+v*(h-1),w,1,x,y+v*h-(1-v)*pad,w,pad)
    ctx.drawImage(ctx.canvas,x+v*(w-1),y,1,h,x+v*w-(1-v)*pad,y,pad,h)
   }
  }
 })
 atlas.anisotropy=4
 const prints=[[],[],[]],windows=[[],[],[]],point=new T.Vector3()
 for(const {o,type,w,h} of markers){
  const pane=type==='porthole',steps=pane?16:type==='carpetRose'?64:4
  const [pos,uv,idx]=pane?windows:prints
  const tile=tiles.get(type),base=pos.length/3
  for(let j=0;j<steps;j++){
   const a=steps>4?.5+.5*Math.cos(j*2*PI/steps):+(j===1||j===2)
   const b=steps>4?.5+.5*Math.sin(j*2*PI/steps):+(j>=2)
   point.set(w*(a-.5),h*(b-.5),0).applyMatrix4(o.matrixWorld)
   pos.push(point.x,point.y,point.z)
   if(pane)uv.push(a,b)
   else uv.push((tile.x+tile.w*a)/width,1-(tile.y+tile.h*(1-b))/height)
   if(j>1)idx.push(base,base+j-1,base+j)
  }
  o.removeFromParent()
 }
 const [pos,uv,idx]=prints,geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(idx);geometry.computeVertexNormals()
 const mesh=add(g,new T.Mesh(geometry,new T.MeshLambertMaterial({map:atlas})))
 mesh.receiveShadow=true
 if(windows[0].length)return portholes(g,atlas,tiles.get('porthole'),...windows)
}
