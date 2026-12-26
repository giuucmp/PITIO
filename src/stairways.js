import * as T from 'three'
import {add,bake,box,canvasTexture,paint,PI,tube} from './graphics.js'

// Each landing has a clear point of interaction, directly above the deck
// markings. Upward ladders fold against the ceiling on the far side of the
// existing overhead sign. The playable floor stays continuous at both ends.
const routes={
 down:{label:'GARAGE',sub:'PONTE 03',accent:0xb45c39},
 up:{label:'PONTE SOLE',sub:'PONTE ESTERNO',accent:0x168484,ceiling:2.854},
 cab1:{label:'CABINE',sub:'PONTE PASSEGGERI',accent:0x248390,ceiling:3.34},
 cab2:{label:'CABINE',sub:'PONTE PASSEGGERI',accent:0x247382}
}
const dark=0x172b37,zinc=0xb9c9c5,steel=0x52717b,bronze=0xad7e45,ivory=0xe6dbbb
const light=0xb0f2e7,yellow=0xf5b638,sides=[-1,1]

function plate(g,w,d,y,h,r,c){
 const edge=new T.Shape()
 edge.moveTo(-w/2+r,-d/2)
 edge.lineTo(w/2-r,-d/2).quadraticCurveTo(w/2,-d/2,w/2,-d/2+r)
 edge.lineTo(w/2,d/2-r).quadraticCurveTo(w/2,d/2,w/2-r,d/2)
 edge.lineTo(-w/2+r,d/2).quadraticCurveTo(-w/2,d/2,-w/2,d/2-r)
 edge.lineTo(-w/2,-d/2+r).quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2)
 const shape=new T.ExtrudeGeometry(edge,{depth:h,curveSegments:3,bevelEnabled:false})
 const lid=add(g,new T.Mesh(shape,paint(c)),0,y)
 lid.rotation.x=-PI/2
}

// An actual embossed cover. The operating handwheel and both handles are
// recessed into it instead of leaving a full-size railing across the path.
function hatch(g,accent){
 plate(g,2.095,2.051,.004,.014,.261,dark)
 plate(g,2.036,1.996,.017,.007,.244,zinc)
 plate(g,1.896,1.859,.023,.005,.222,dark)
 plate(g,1.776,1.734,.027,.006,.192,steel)
 for(const s of sides){
  for(const a of sides){
   for(let j=0;j<3;j++){
    const u=.247*j+.129
    tube(g,s*u,.028,a*.958,.021,.015,bronze,.019,6)
    tube(g,s*.981,.028,a*u,.021,.015,bronze,.019,6)
   }
   box(g,s*.606,.038,a*.675,.408,.008,.127,accent)
   box(g,s*.613,.036,a*.279,.314,.01,.095,dark)
   // Hinges along the forward edge and paired stowed handgrips.
   box(g,s*.579,.054,a*.275,.034,.044,.089,zinc)
   box(g,s*.728,.064,a*.275,.042,.076,.065,steel)
  }
  box(g,s*.656,.085,0,.052,.04,.579,zinc)
  tube(g,s*.562,.047,-.867,.041,.354,steel,.041,8).rotation.z=PI/2
  for(const a of sides)tube(g,s*.562+.132*a,.047,-.867,.046,.062,zinc,.046,8).rotation.z=PI/2
 }
 tube(g,0,.041,0,.398,.014,dark,.392,20)
 tube(g,0,.05,0,.323,.012,accent,.323,20)
 tube(g,0,.06,0,.288,.012,steel,.288,20)
 const wheel=add(g,new T.Mesh(new T.TorusGeometry(.242,.021,5,20),paint(yellow)),0,.091,0)
 wheel.rotation.x=-PI/2
 for(let j=0;j<3;j++)box(g,0,.09,0,.458,.026,.034,yellow).rotation.y=j*PI/3
 tube(g,0,.088,0,.063,.071,bronze,.059,8)
 tube(g,0,.13,0,.038,.023,zinc,.037,6)
}
function ladder(g,ceiling,accent){
 // Four close-set rungs nest inside a longer second section. Paired
 // stringers and the retaining pins remain visible from either direction.
 const bay=add(g,new T.Group(),0,ceiling,1.306)
 box(bay,0,.032,0,1.718,.096,1.594,dark)
 box(bay,0,-.024,0,1.647,.072,1.521,zinc)
 box(bay,0,-.066,0,1.55,.026,1.411,steel)
 for(const s of sides){
  box(bay,.636*s,-.104,0,.083,.086,1.473,dark)
  box(bay,.634*s,-.149,0,.052,.015,1.138,light,false)
  for(const a of sides){
   box(bay,.707*s,-.121,.634*a,.122,.066,.132,yellow)
   tube(bay,.707*s,-.167,.634*a,.028,.039,bronze,.028,6)
  }
 }
 for(const s of sides){
  box(bay,s*.476,-.145,0,.087,.113,1.468,ivory)
  box(bay,s*.394,-.238,0,.073,.085,1.324,accent)
  for(const a of sides){
   tube(bay,s*.49,-.174,.582*a,.057,.127,bronze,.057,8).rotation.z=PI/2
   box(bay,s*.413,-.242,.532*a,.087,.114,.08,zinc)
  }
 }
 for(let i=0;i<5;i++){
  const z=(i-2)*.279
  box(bay,0,-.141,z,.938,.083,.135,steel)
  box(bay,0,-.235,z+.051,.758,.077,.124,zinc)
  box(bay,0,-.276,z+.051,.733,.017,.061,dark)
 }
 tube(bay,0,-.196,-.716,.04,1.184,yellow,.04,8).rotation.z=PI/2

 // Recessed plate for the ladder feet. Height stays below the reticle.
 plate(g,2.097,2.062,.003,.013,.227,dark)
 plate(g,2.032,2.002,.015,.006,.202,zinc)
 plate(g,1.946,1.922,.02,.005,.194,steel)
 for(const t of sides){
  box(g,.608*t,.031,0,.127,.014,1.632,dark)
  for(const s of sides){
   box(g,.608*t,.041,.712*s,.203,.016,.206,accent)
   tube(g,.608*t,.056,.712*s,.052,.02,steel,.061,7)
   tube(g,.608*t,.067,.712*s,.035,.01,dark,.041,7)
  }
 }
 for(let j=-4;j<=4;j++)box(g,0,.03,.175*j,.892,.012,.05,dark)
 for(const z of [-.602,-.276,.276,.602])for(const s of sides){
  box(g,s*.216,.041,z,.508,.009,.093,ivory).rotation.y=-s*Math.sign(z)*.492
 }

}

const plateMaterials=new Map()
function lettering(g,config){
 const {label,sub,ceiling,accent}=config
 if(!plateMaterials.has(config)){
  const map=canvasTexture(512,106,(ctx,w,h)=>{
   ctx.fillStyle='#132838';ctx.fillRect(0,0,w,h)
   ctx.fillStyle='#'+accent.toString(16).padStart(6,'0')
   ctx.fillRect(0,0,h,h)
   ctx.fillStyle='#f9ebbf'
   ctx.save();ctx.translate(h*.5,h*.5)
   if(!ceiling)ctx.rotate(PI)
   ctx.beginPath();ctx.moveTo(-36,1);ctx.lineTo(0,-38);ctx.lineTo(36,1)
   ctx.lineTo(12,1);ctx.lineTo(12,37);ctx.lineTo(-12,37);ctx.lineTo(-12,1)
   ctx.closePath();ctx.fill();ctx.restore()
   ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='700 63px "Barlow Condensed",sans-serif'
   ctx.fillText(label,308,34,381)
   ctx.fillStyle='#8cd8ce';ctx.font='700 26px "Barlow Condensed",sans-serif'
   ctx.fillText(sub,308,84,378)
  })
  map.anisotropy=4
  plateMaterials.set(config,new T.MeshBasicMaterial({map}))
 }
 // Two opposite stencils in a single batch.
 const geo=new T.BufferGeometry(),positions=[],uv=[],faces=[]
 for(const s of sides){
  const n=positions.length/3
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   positions.push(s*a*1.042,.044,s*(1.234-b*.222))
   uv.push(.5+.5*a,.5+.5*b)
  }
  faces.push(n,n+1,n+2,n,n+2,n+3)
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(faces);geo.computeVertexNormals()
 add(g,new T.Mesh(geo,plateMaterials.get(config)))
}
export function stairway(g,item){
 const style=routes[item.id]
 const shell=new T.Group()
 if(style.ceiling)ladder(shell,style.ceiling,style.accent)
 else hatch(shell,style.accent)
 for(const side of sides){
  const u=1.179*side
  box(shell,u,.018,0,.216,.031,2.361,dark)
  for(let j=-4;j<=4;j++)box(shell,u,.037,j*.245,.162,.015,.089,yellow).rotation.y=-side*.489
  box(shell,side*1.339,.029,0,.09,.029,1.714,steel)
  box(shell,side*1.339,.047,0,.048,.022,1.592,light,false)
  box(shell,0,.023,side*1.234,2.151,.034,.486,bronze)
 }
 bake(shell)
 shell.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
 lettering(shell,style)
 g.add(shell)
 return style.ceiling?1.174:1.021
}
