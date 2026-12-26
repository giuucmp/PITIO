import * as T from 'three'
import {grain,decal,finishDecals} from './setdressing.js'
import {paving as squarePaving,prepareSquare} from './piazza.js'
import {polish} from './intarsio.js'
import {cabinRugs,ceilingColumns,ceilingRows,illuminate,railLamps} from './coperta-luci.js'
import {alcove,berthWall,bunkDetails,cabinNumber,chartDesk,drapes,saloonEnd,saloonFeature,shipRelief} from './coperta-arredi.js'
import {fireReels,garageBay,ramp,vehicleCab} from './coperta-garage.js'
import {bridge,deckhouseFace,deckhouseSide,plant,railLight,signalFlags,signalLine} from './coperta-sole.js'
import {deckSections} from './coperta-lotti.js'
import {add, bake, bakeParts, box, canvasTexture, models, prop, tube, PI, glow} from './graphics.js'

const navy=0x143047, ink=0x142331, ivory=0xf5ebcf, brass=0xd89a41, rust=0xb53f2a, burgundy=0x71434b
const walnutColor=0x472a20, oak=0x8e553b, teal=0x166875, white=0xe6e5d7, steel=0x729198, amber=0xffdb94
const sides=[-1,1]
const both=fn=>sides.forEach(fn)

// The boom camera uses the same dimensions as the rendered obstacles.
const height = {
 wall:3.2, wc:3.2, bulkhead:4, bed:2.03, sofa:1.15, table:1.32, bar:1.68,
 cargo:2.45, car:1.5, van:2.1, truck:2.8, vent:4, boat:3, fontana:3.754, tree:5.76,
 panca:.512, sedile:.838, oleandro:1.55, aiuola:1.92, cipressi:5.73, palina:3.14, paracarro:.342, vaso:2.46
}
export function obstacleHeight(kind){return height[kind]??3.2}

// Keep lettering crisp without one draw call and one texture per plaque.
// A few rows of the atlas are reused on both sides of overhead signs.
function sign(group,text,x,y,z,w,h,bg='#10375a',ink='#fff0cc',yaw=0){
 const marker=add(group,new T.Object3D(),x,y,z)
 marker.rotation.y=yaw
 marker.userData.plaque={text,w,h,bg,ink}
 return marker
}
function lettering(group){
 const labels=[],unique=new Map()
 group.updateMatrixWorld()
 group.traverse(o=>{
  const label=o.userData.plaque
  if(!label)return
  const key=[label.text,label.bg,label.ink].join('/')
  if(!unique.has(key))unique.set(key,{...label,id:unique.size})
  labels.push({o,...label,id:unique.get(key).id})
 })
 if(!labels.length)return
 const cellWidth=320,cellHeight=68,cols=4,rows=Math.ceil(unique.size/cols)
 const atlas=canvasTexture(cellWidth*cols,cellHeight*rows,ctx=>{
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.font='700 46px "Barlow Condensed",sans-serif'
  for(const {text,bg,ink,id} of unique.values()){
   const x=id%cols*cellWidth,y=Math.floor(id/cols)*cellHeight
   ctx.fillStyle=bg;ctx.fillRect(x,y,cellWidth,cellHeight)
   ctx.fillStyle=ink
   const parts=text.split('  |  ')
   const placard=parts.length===2
   ctx.save();ctx.translate(x,y)
   if(placard){
    const stroke=text.includes('PRUA')?'#61cfd6':'#f39751'
    ctx.fillStyle=stroke
    ctx.fillRect(cellWidth/2-1,12,2,cellHeight-24)
    ctx.font='700 39px "Barlow Condensed",sans-serif'
    ctx.textAlign='center'
    for(const side of [-1,1]){
     ctx.fillStyle=ink
     ctx.fillText(parts[side<0?0:1],cellWidth/2+side*(cellWidth/4-10),cellHeight/2,cellWidth/2-48)
     ctx.fillStyle=stroke
     ctx.beginPath();ctx.moveTo(cellWidth/2+side*148,cellHeight/2)
     ctx.lineTo(cellWidth/2+side*130,cellHeight/2-13)
     ctx.lineTo(cellWidth/2+side*130,cellHeight/2+13)
     ctx.closePath();ctx.fill()
    }
   }else{
    ctx.fillText(text,cellWidth/2,cellHeight*.49,cellWidth-27)
   }
   ctx.restore()
  }
 })
 atlas.anisotropy=4
 const positions=[],indices=[],uv=[],point=new T.Vector3()
 for(const {o,w,h,id} of labels){
  const n=positions.length/3, col=id%cols, row=Math.floor(id/cols)
  for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
   point.set(w*(a-.5),h*(b-.5),0).applyMatrix4(o.matrixWorld)
   positions.push(point.x,point.y,point.z)
   uv.push((col+.015+a*.97)/cols,1-(row+.08+(1-b)*.84)/rows)
  }
  indices.push(n,n+1,n+2,n,n+2,n+3)
  o.removeFromParent()
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 add(group,new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas})))
}

// A surface is usually two neighbouring triangles. Keep shared vertices
// only when every transformed attribute agrees. Comparing one adjacent
// triangle avoids a global hash table and preserves seam / hard-edge detail.
function indexedCorners(indices,p,n,c,uv){
 const faces=new Uint32Array(indices.length),sources=new Uint32Array(indices.length)
 let count=0
 for(let j=0;j<indices.length;j+=3){
  for(let k=j;k<j+3;k++){
   const s=indices[k],a=s*3
   let same=-1
   if(j)for(let prev=j-3;prev<j;prev++){
    const t=indices[prev],b=3*t
    if(p[a]===p[b]&&p[a+1]===p[b+1]&&p[a+2]===p[b+2]
       &&n[a]===n[b]&&n[a+1]===n[b+1]&&n[a+2]===n[b+2]
       &&c[a]===c[b]&&c[a+1]===c[b+1]&&c[a+2]===c[b+2]
       &&uv[2*s]===uv[2*t]&&uv[2*s+1]===uv[2*t+1]){
     same=faces[prev];break
    }
   }
   if(same<0){same=count;sources[count++]=s}
   faces[k]=same
  }
 }
 return {sources,count,faces:count<65535?new Uint16Array(faces):faces}
}

// Pack each material into an independent compact batch. Sharing the
// source attributes would force the bounds of every surface to include
// the whole ship and upload duplicated unused channels on some GPUs.
function weather(group,index,casts=true){
 return weatherParts(group,index,casts).next().value
}
function* weatherParts(group,index,casts=true,staged=false){
 for(const mesh of [...group.children]){
  if(!mesh.isMesh||!mesh.material.isMeshLambertMaterial||mesh.material.map)continue
  const {position,normal,color}=mesh.geometry.attributes
  const uv=new Float32Array(position.count*2)
  const value=index===1||index===2?.2:.056
  const batches={cloth:[],wood:[],steel:[],paint:[],marble:[]}
  for(let i=0;i<position.count;i+=3){
   if(staged&&i&&i%30000===0)yield
   const red=color.getX(i),green=color.getY(i),blue=color.getZ(i)
   const warm=red>.03&&red>green*1.52&&green>blue*1.53&&red<green*4.85
   const wood=warm&&(index===0||index===3)
   const cloth=index===0&&blue>red*2.35&&green>red*1.45&&green>.046
   const marble=index===3&&Math.abs(position.getX(i)-.635)<1.852&&(Math.abs(position.getZ(i)+15.598)<2.57||Math.abs(position.getZ(i)-6.519)<.99)
   const kind=marble?'marble':wood?'wood':cloth?'cloth':index===1||index===2?'steel':'paint'
   batches[kind].push(i,i+1,i+2)
   const scale=wood?.91:cloth?.72:index===1?.36:.58
   const vertical=wood&&Math.abs(position.getY(i)-position.getY(i+2))>.34
   for(let j=i;j<i+3;j++){
    const y=Math.abs(normal.getY(j)),x=Math.abs(normal.getX(j))
    const u=y<.56&&x>.64?position.getZ(j):position.getX(j)
    const v=y>.56?position.getZ(j):position.getY(j)
    uv[2*j]=(vertical?v:u)*scale
    uv[2*j+1]=(vertical?u:v)*scale
    const streetMark=index===3&&position.getY(j)<-.128&&red>.61&&green>.24&&blue<.2
    const contact=streetMark?1:T.MathUtils.clamp(position.getY(j)*2.34,0,1)
    const r=color.getX(j),g=color.getY(j),b=color.getZ(j)
    const luma=.25*r+.65*g+.1*b
    const lum=luma*value
    const shade=(marble?.818+.253*contact:.58+.52*contact)*(wood?1.12:cloth?1.12:1)
    if(cloth&&position.getX(j)<-12){
     // The aft saloons have a muted wine-coloured upholstery. The same
     // frame and equipment are reused, preserving the original luminance.
     color.setXYZ(j,luma*shade*1.72,luma*shade*.73,luma*shade*.976)
    }else{
     color.setXYZ(j,(r*(1-value)+lum*.85)*shade,(g*(1-value)+lum)*shade,(b*(1-value)+lum*.96)*shade)
    }
   }
  }
  for(const [kind,indices] of Object.entries(batches)){
   if(!indices.length)continue
   if(staged)yield
   const geo=new T.BufferGeometry()
   const {sources,count:n,faces}=indexedCorners(indices,position.array,normal.array,color.array,uv)
   geo.setIndex(new T.BufferAttribute(faces,1))
   const pos=new Float32Array(3*n),norm=new Int8Array(3*n),rgb=new Uint16Array(3*n),tex=new Float32Array(2*n)
   for(let j=0;j<n;j++){
    const source=sources[j]
    tex[j*2]=uv[source*2];tex[j*2+1]=uv[source*2+1]
    for(let k=0;k<3;k++){
     pos[j*3+k]=position.array[source*3+k]
     norm[j*3+k]=Math.round(127*normal.array[source*3+k])
     rgb[j*3+k]=Math.min(65535,Math.round(65535*color.array[source*3+k]))
    }
   }
   geo.setAttribute('position',new T.BufferAttribute(pos,3))
   geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
   geo.setAttribute('color',new T.BufferAttribute(rgb,3,true))
   geo.setAttribute('uv',new T.BufferAttribute(tex,2))
   const mat=mesh.material.clone()
   mat.map=grain(kind)
   const part=add(group,new T.Mesh(geo,mat))
   part.receiveShadow=true;part.castShadow=casts
   if(index<3&&faces.length>1200)deckSections(part)
  }
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.material.dispose()
 }
 return group
}

// Paint in metres on the ship's plan so contact shadows, safety markings and
// lettering remain attached to the collision geometry without extra draw calls.
function pavement(i,{w,d,walls,items}){
 const density=i===3?36:24
 let seed=4855
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const texture=canvasTexture(w*density,d*density,(c,W,H)=>{
  c.translate(W/2,H/2)
  c.scale(density,density)
  const rect=(x,z,a,b,col)=>{c.fillStyle=col;c.fillRect(x-a/2,z-b/2,a,b)}
  const frame=(x,z,a,b,t,col)=>{c.lineWidth=t;c.strokeStyle=col;c.strokeRect(x-a/2,z-b/2,a,b)}
  function circle(x,z,r,t,col){
   c.lineWidth=t;c.strokeStyle=col;c.beginPath();c.arc(x,z,r,0,2*PI);c.stroke()
  }
  function letters(label,x,z,sz,maxWidth,col){
   c.save()
   c.translate(x,z)
   c.scale(1/40,1/40)
   c.fillStyle=col
   c.font='900 '+Math.round(sz*40)+'px "Barlow Condensed",sans-serif'
   c.textAlign='center'
   c.textBaseline='middle'
   c.fillText(label,0,0,maxWidth*40)
   c.restore()
  }
  function pool(x,z,r,light){
   const grad=c.createRadialGradient(x,z,0,x,z,r)
   grad.addColorStop(0,light)
   grad.addColorStop(1,'rgba(255,218,141,0)')
   rect(x,z,r*2,r*2,grad)
  }
  function paving(a,b,base,stagger,space){
   rect(0,0,w,d,base)
   for(let j=0;j<d/b;j++){
    const z=-d/2+(j+.5)*b
    for(let x=-w/2+(stagger&&j%2?0:a*.5);x<w/2+a*.5;x+=a){
     rect(x,z,a-space,b-space,'rgba(255,245,206,'+(.055+rand()*.1)+')')
     rect(x,z+b*.5,a,space,'#12253a30')
    }
   }
  }
  function carpet(x,z,a,b){
   const aft=x<0,filament=aft?'#dfb28831':'#82c4cd30'
   rect(x,z,a,b,aft?'#603b45':'#144258')
   frame(x,z,a-.12,b-.12,.1,aft?'#38222b':'#0e2e3b')
   frame(x,z,a-.48,b-.48,.055,'#b49a66')
   frame(x,z,a-.7,b-.7,.04,aft?'#bd8b69':'#499099')
   c.save()
   c.translate(x,z)
   c.beginPath();c.rect(-a/2+.5,-b/2+.5,a-1,b-1);c.clip()
   c.rotate(PI/4)
   for(let l=-20;l<20;l++){
    rect(l,0,.036,45,filament)
    rect(0,l,45,.036,filament)
    for(let k=-13;k<=13;k++)rect(k,l,.105,.105,'#bfd9b552')
   }
   c.restore()
  }
  if(i===0){
   paving(2.4,.28,'#80593e',true,.035)
   for(let j=0;j<2000;j++)rect((rand()-.5)*w,(rand()-.5)*d,.2+rand(),.023,'#4e2f201f')
   for(const rug of cabinRugs)carpet(...rug)
   both(s=>{
    rect(s*7.58,0,4.84,24,s<0?'#70464a':'#1c5d68')
    both(r=>rect(s*7.58+2.18*r,0,.095,24,'#dfba71'))
    letters(s>0?'PRUA   ›':'‹   POPPA',s*7.6,-4.55,.61,3.54,'#fde1a4')
    letters(s>0?'↑   SOLE':'↓   GARAGE',s*7.6,.02,.68,3.8,s<0?'#e7c6a9':'#9ccfc1')
    letters(s>0?'BAR   ›':'‹   PIANO BAR',s*34,-.4,.82,8.3,s<0?'#e7c6a9aa':'#9cc0bcaa')
    letters('CABINE',s*18,7.23,.81,4.91,'#77482b')
   })
  }else if(i===1){
   paving(5.6,4,'#344e56',false,.06)
   both(s=>{
    rect(0,s*10.67,w,1.85,'#236260')
    rect(0,s*9.68,w,.12,'#ffc554')
    for(let x=-53;x<w/2;x+=4)rect(x,s*1.76,2,.105,'#e1ddc2af')
    for(let j=0;j<6;j++){
     const x=s*(4.4+j*9.2)
     letters(String(j+1+(s>0?6:0)).padStart(2,'0'),x,-7.11,1.9,3.21,'#eee4c6a9')
     rect(x+4.1,-5.65,.13,7.5,'#ebe1b791')
     rect(x+4.1,5.65,.13,7.5,'#ebe1b791')
    }
    for(let j=0;j<35;j++)rect((rand()-.5)*w,s*(.63+rand()*.58),1.2+rand()*5,.22,'#1c2a3352')
   })
   for(const {x,z,w:a,d:b} of walls){
    frame(x,z,a+.56,b+.56,.104,'#edad41')
    if(b<2.8)continue
    for(let j=0;j<a-.5;j+=.55){
     c.save();c.translate(x+j-a/2+.32,z+b/2+.34);c.rotate(-.56)
     rect(0,0,.25,.49,'#ffb030');c.restore()
    }
   }
   letters('P 03',0,-4,1.32,4.5,'#f8eaca')
   letters('GARAGE',0,-2.72,.76,4.3,'#f8eaca')
   // Ritegni a filo della lamiera lungo le corsie. Le sedi nere, l'anello
   // consumato e il tassello non aumentano la geometria dei rotabili.
   for(let x=-53;x<w/2;x+=3.8)for(const s of sides){
    for(const z of [2.236*s,8.85*s]){
     circle(x,z,.128,.113,'#13222d')
     circle(x,z,.157,.048,'#9baca5')
     rect(x,z,.238,.063,'#cca36a')
    }
   }
   for(let i=0;i<14;i++){
    const z=-10+i*.611
    c.save();c.translate(-54.48,z);c.rotate(-.63)
    rect(0,0,.683,.227,'#efaa47')
    c.restore()
   }
   both(s=>{
    for(let n=0;n<3;n++)for(const a of sides){
     c.save();c.translate(s*(4.4+n*.446),a*.334);c.rotate(a*s*.49)
     rect(0,0,.164,.836,'#f8edc2bb')
     c.restore()
    }
   })
  }else if(i===2){
   paving(4,3,'#28515b',false,.047)
   both(s=>{
    rect(0,s*9.52,w,4.3,'#805b43')
    for(let j=0;j<17;j++)rect(0,s*(7.42+j*.26),w,.045,'#714832')
    for(let x=-52;x<w/2;x+=4)rect(x,s*9.5,.04,4.19,'#704227')
    rect(0,s*7.36,w,.13,'#fff0c8')
    rect(0,s*7.1,w,.06,'#ffda88')
    for(const x of [-45,-24,24,45])letters(s<0?'SALVATAGGIO':'PONTE SOLE',x,s*10.41,.84,7.8,'#ffefcb')
    letters(s<0?'‹   POPPA':'PRUA   ›',s*2.806,1.219,.79,3.013,'#e3ead8cf')
    rect(s*2.806,.607,3.299,.094,s<0?'#d18459':'#66bac5')
    for(let n=0;n<4;n++)rect(s*4.178,n*.574-2.298,.29,.327,'#f3d982bb')
    for(const x of [-15,15]){
     circle(x,0,2.1,.084,'#d4e5cb9a')
     letters(x<0?'02':'01',x,0,1.83,2.89,'#d4e5cb9a')
    }
   })
   for(const {x,z,w:a,d:b,kind} of walls){
    if(kind==='vent')frame(x,z,a+.69,b+.69,.12,'#dac281')
    if(kind==='boat')frame(x,z,a+.58,b+.58,.17,'#ebeacc')
   }
  }else{
   squarePaving(c,w,d)
  }
  if(i===1||i===2){
   // Recessed drain channels, anti-slip grilles and paired fasteners.
   const row=i===1?4:3, col=i===1?5.6:4
   for(let x=-w/2;x<w/2;x+=col){
    for(let z=-d/2;z<d/2;z+=row){
     both(s=>{
      rect(x+.14,z+s*.145,.085,.085,'#192e33bb')
      rect(x+.14,z+s*.145+.047,.086,.04,'#c7e2eaac')
     })
     rect(x+col/2,z+.045,col,.048,'#9bcec669')
    }
   }
   both(s=>{
    for(let x=-w/2+1.6;x<w/2;x+=3.4){
     const z=s*(i===1?9.32:6.71)
     rect(x,z,3.38,.49,'#192e31')
     frame(x,z,3.38,.49,.056,'#708580')
     for(let j=0;j<23;j++)rect(x-1.54+j*.14,z,.068,.37,'#567075')
    }
   })
   c.save()
   c.globalCompositeOperation='screen'
   for(let j=0;j<130;j++){
    const x=(rand()-.5)*w,z=(rand()-.5)*d
    c.save();c.translate(x,z);c.scale(1,.17+rand()*.63)
    const g=c.createRadialGradient(0,0,0,0,0,2)
    g.addColorStop(0,'#acfdea19');g.addColorStop(1,'#4eafcd00')
    rect(0,0,4,4,g)
    c.restore()
   }
   c.restore()
  }
  for(const p of items.filter(it=>it.type==='portal')){
   rect(p.x,p.z,3.72,3.48,'#153f51')
   frame(p.x,p.z,3.58,3.32,.104,'#ffc24b')
   for(let j=0;j<6;j++)rect(p.x,p.z+j*.31-.96,2.22,.11,'#ebd9a24d')
   letters(p.id==='down'?'↓ GARAGE':p.id==='up'?'↑ SOLE':(i===2?'↓':'↑')+' CABINE',p.x,p.z+1.14,.59,3.26,'#ffda78')
  }
  c.save()
  c.globalAlpha=i===3?.52:.93
  c.globalCompositeOperation='multiply'
  for(let x=-w/2;x<w/2;x+=5)for(let z=-d/2;z<d/2;z+=5)c.drawImage(grain(i===0?'wood':i===3?'marble':'steel').image,x,z,5,5)
  c.restore()
  if(i===1){
   c.save()
   c.globalCompositeOperation='multiply'
   for(let j=0;j<248;j++){
    const x=(rand()-.5)*w,z=(rand()-.5)*d
    c.save();c.translate(x,z);c.scale(1,.32+rand()*.45)
    const r=.21+rand()*.95
    pool(0,0,r,j%2?'#10141888':'#05091d5e')
    c.restore()
   }
   for(const {x,z,w:a,d:b,kind} of walls){
    if(!['car','van','truck'].includes(kind))continue
    for(const t of [-1,1])for(let n=0;n<3;n++){
     c.save();c.translate(x,z+t*b*.378);c.rotate((rand()-.5)*.045)
     rect(0,n*.081,a+5,.046,'#10151f49');c.restore()
    }
   }
   c.restore()
  }
  for(let j=0;j<11500;j++)rect((rand()-.5)*w,(rand()-.5)*d,.04+rand()*.085,.054,j%2?'#ffffff14':'#0a1a341b')
  // Keep the contact shadows visible outside the moving shadow camera.
  for(const {x,z,w:a,d:b,kind} of walls){
   c.fillStyle='#10152825'
   for(const r of [.67,.43,.27,.12,.064]){
    c.beginPath()
    if(kind==='tree'||kind==='fontana'){
     c.ellipse(x+r*.21,z-r*.23,(a+r)/2,(b+r)/2,0,0,PI*2)
    }else{
     c.roundRect(x-a/2-r*.16,z-b/2-r*.77,a+r,b+r,r*.61)
    }
    c.fill()
   }
  }
  for(const r of [.08,.32,.55,.9,1.4])frame(0,0,w,d,r*2,'#10182b29')
  if(i<2)for(let x=-51;x<56;x+=6)pool(x,-10,3.25,i===1?'#7effd361':'#ffc76364')
  if(i===1||i===2){
   for(let x=-49;x<54;x+=14)pool(x,0,6,'#7effe027')
   for(const z of [-5,5]){
    c.save();c.translate(0,z);c.scale(1,.27)
    for(let x=-49;x<54;x+=14)pool(x,0,5,'#c7e6bf27')
    c.restore()
   }
  }
  if(i===0){
   pool(0,-1.23,4,'#ffd39241')
   for(const x of [-50,-34,-22,22,34,50]){
    pool(x,x===-50||x===50?-3:0,5,'#ffb34e35')
   }
  }
 })
 texture.anisotropy=2
 const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshLambertMaterial({map:texture}))
 if(i===3)polish(floor.material,grain('marble'))
 floor.rotation.x=-PI/2
 floor.receiveShadow=true
 return floor
}

// Knotty brass portholes, cabin veneer and painted steel bulkheads.
// The local positive Z axis is the side seen from inside a room.
function porthole(g,x,y,z,r,deluxe=false) {
 const hole=add(g,new T.Group(),x,y,z)
 const disc=(depth,size,col)=>{
  const o=tube(hole,0,0,depth,r*size,.036,col,r*size,16)
  o.rotation.x=PI/2
 }
 disc(.014,1,ink)
 disc(.037,.95,deluxe?brass:steel)
 disc(.063,.81,navy)
 decal(hole,'porthole',0,0,.089,r*1.43,r*1.43)
 if(!deluxe)return
 for(let k=0;k<8;k++){
  const a=PI*k/4
  box(hole,r*.88*Math.sin(a),r*.88*Math.cos(a),.067,.041,.041,.038,ivory).rotation.z=a
 }
}

function partition(g,{x,z,w,d,kind}){
 const long=w>d,n=long?w:d,thick=long?d:w,f=thick*.5
 const a=add(g,new T.Group(),x,0,z)
 if(!long)a.rotation.y=PI/2
 if(kind==='bulkhead'){
  box(a,0,2,0,n,4,thick,0x60747b)
  for(const [y,h,c] of [[.14,.28,ink],[.99,.2,navy],[1.16,.104,brass],[3.77,.45,slateColor]]){
   box(a,0,y,0,n,h,thick+.025,c)
  }
  for(let j=.1;j<n;j+=1.55)box(a,j-n/2,2,0,.068,4,thick+.06,steel)
  if(n>2.65){
   const outside=long?(x>0||z>=0?1:-1):-Math.sign(x)
   const face=add(a,new T.Group(),0,1.813,outside*f)
   if(face.position.z<0)face.rotation.y=PI
   box(face,0,0,.043,.773,.989,.073,navy)
   box(face,0,0,.081,.701,.916,.029,steel)
   if(x>0)decal(face,'danger',0,0,.101,.594,.811)
   else{
    decal(face,'freezer',0,0,.101,.631,.817)
    box(face,0,.509,.063,.862,.111,.154,ink)
    box(face,0,.484,.133,.73,.041,.032,0x83cbd2,false)
   }
  }
  return
 }
 const cabin=Math.abs(x)<=5.3
 box(a,0,1.6,0,n,3.2,thick,cabin?0xd4c19b:0xcac9b9)
 for(const [y,h,c,e] of [
  [.50,1,x< -10?burgundy:teal,.021],[.075,.15,navy,.052],[.165,.035,brass,.05],
  [.93,.16,oak,.063],[1.023,.046,brass,.074],[2.98,.27,oak,.046],
  [2.83,.043,brass,.042],[3.14,.12,navy,.061]
 ])box(a,0,y,0,n,h,thick+e,c)
 const sections=Math.max(1,Math.ceil(n/2.5))
 if(cabin)both(t=>{
  for(let j=0;j<sections;j++){
   const q=n*((j+.5)/sections-.5)
   decal(a,'wall',q,1.94,t*(f+.005),n/sections,1.89,t<0?PI:0)
   if(long)decal(a,'brassPanel',q,.522,t*(f+.017),n/sections-.17,.597,t<0?PI:0)
  }
 })
 for(let j=0;j<=sections;j++){
  const q=(n-.095)*(j/sections-.5)
  box(a,q,1.6,0,.1,3.2,thick+.079,oak)
  box(a,q,1.6,0,.03,3.2,thick+.087,0xc28350)
 }
 if(cabin){
  if(long&&z<0&&x>0){
   // The photo frame on the opposite panel is an interactive pickup.
   porthole(a,.05,1.83,f+.041,.65,true)
   drapes(a,.05,2.643,f+.088,.682,1.506,1.188)
  }
  if(long&&z>0){
   const print=x<0?'island':'volcano'
   box(a,0,1.75,-.175,1.18,1.725,.093,walnutColor)
   box(a,0,1.75,-.225,1.1,1.647,.035,brass)
   decal(a,print,0,1.75,-.246,1.05,1.582,PI)
  }
  if(!long)both(s=>{
   if(s*x<0)berthWall(a,s)
   else cabinNumber(a,s)
   for(const t of [-1,1]){
    const q=t*2.35
    box(a,q,1.94,s*(f+.044),.24,.64,.084,navy)
    box(a,q,1.95,s*(f+.093),.154,.47,.088,amber,false)
    for(const dy of [-.247,.247])box(a,q,1.95+dy,s*(f+.093),.234,.076,.116,brass)
   }
  })
 }else if(long&&z===4.25){
  box(a,0,1.837,-f-.059,.981,1.448,.097,walnutColor)
  decal(a,n<4?'safety':'pianoPoster',0,1.837,-f-.116,.928,1.387,PI)
 }else if(long&&z===5&&n===12){
  saloonFeature(a,x<0,thick)
 }else if(long&&z===-6&&n>8){
  // Decorative closed doors on the passenger corridor only.
  for(let j=-1;j<2;j++){
   const q=j*2.71
   box(a,q,1.144,f+.052,1.36,2.29,.108,navy)
   box(a,q,1.12,f+.116,1.21,2.19,.041,0x93523b)
   decal(a,'timberPanel',q,1.138,f+.142,1.186,2.14)
   box(a,q,.193,f+.151,.994,.156,.016,brass)
   box(a,q,2.458,f+.043,1.194,.247,.097,navy)
   for(let k=-1;k<=1;k++)box(a,q,2.458+k*.064,f+.098,1.121,.021,.036,steel)
   box(a,q+.38,1.05,f+.171,.12,.32,.034,steel)
   box(a,q+.32,1.06,f+.21,.23,.041,.057,brass)
   sign(a,'CABINA '+((x<0?10:17)+j),q,1.61,f+.174,.65,.16)
  }
 }else if(!long&&n>5){
  both(s=>{
   const face=add(a,new T.Group(),0,0,s*f)
   if(s<0)face.rotation.y=PI
   const poster=Math.abs(x)===12?'safety':x<0?'volcano':'island'
   const qx=sections%2?.0:n/sections*.5
   box(face,qx,1.84,.086,.992,1.488,.096,walnutColor)
   box(face,qx,1.84,.135,.927,1.422,.025,brass)
   decal(face,poster,qx,1.84,.155,.893,1.388)
   for(const q of [-1,1]){
    box(face,q*(n/2-.38),1.6,.047,.39,.66,.095,rust)
    box(face,q*(n/2-.38),1.64,.099,.26,.25,.034,ivory)
    box(face,q*(n/2-.38),1.39,.099,.21,.03,.034,ink)
   }
  })
 }
}

// A large glazed header frames each of the two briefing cabin exits.
// Interior and reverse faces have separate wayfinding and readable lettering.
function cabinHeaders(g){
 decal(g,'carpetRose',0,.004,.15,3.664,3.664,0,-PI/2)
 both(s=>{
  const z=s*4
  box(g,0,2.79,z,3.78,.82,.253,oak)
  box(g,0,2.72,z,3.73,.54,.30,navy)
  both(t=>{
   box(g,t*1.86,1.24,z,.095,2.48,.3,oak)
   box(g,t*1.86,1.23,z,.047,2.46,.315,brass)
   box(g,t*1.61,2.72,z,.165,.135,.346,amber,false)
   box(g,0,2.72+.272*t,z,3.76,.041,.33,brass)
  })
  const title='CABINA 07'
  const inside=s<0?title:'PONTE SOLE  |  GARAGE'
  sign(g,inside,0,2.72,z-s*.161,s<0?1.83:2.86,.46,'#102e46','#ffeecc',s<0?0:PI)
  sign(g,title,0,2.72,z+s*.161,1.8,.46,'#102e46','#ffeecc',s<0?PI:0)
  box(g,0,2.38,z,2.9,.05,.19,amber,false)
 })
}

function bar(g,{x,z,w,d}){
 const jazz=x<0
 const counter=add(g,new T.Group(),x,0,z)
 if(jazz){
  prop(counter,'pianola',-1.97,0,.204,1.98,1.271,1)
  box(counter,-1.97,.672,-.456,1.976,1.343,.45,walnutColor)
  box(counter,-1.97,1.356,-.456,1.998,.049,.485,brass)
 }else{
  prop(counter,'espresso',-1.99,1.031,.131)
 }
 const len=jazz?3.9:w,offset=jazz?1.013:0
 box(counter,offset,.48,0,len-.12,.9,d-.174,jazz?walnutColor:teal)
 both(t=>{
  const n=jazz?7:11
  for(let j=0;j<n;j++){
   const k=offset-(len*.5-.122)+(j+.5)*(len-.244)/n
   box(counter,k,.522,t*(d*.5-.093),.434,.713,.079,jazz?0x713421:0x25566b)
   box(counter,k,.48,t*(d*.5-.071),.438,.067,.067,jazz?brass:ivory)
  }
  box(counter,offset,.087,t*(d*.5-.108),len-.04,.085,.131,ink)
  box(counter,offset,.158,t*(d*.5-.109),len-.042,.047,.142,brass)
 })
 box(counter,offset,.901,0,len,.133,d,jazz?oak:0xa46639)
 box(counter,offset,.946,0,len+.012,.05,d+.012,jazz?brass:ivory)
 box(counter,offset,.992,0,len,.06,d,jazz?0x53342e:teal)
 box(counter,offset,1.024,0,len-.014,.019,d-.033,jazz?0x9a5c35:0xc9bb9a)
 if(jazz){
  for(let j=0;j<4;j++){
   const k=-.65+j*.38
   tube(counter,k,1.196,-.43,.101,.329,j%2?0x6a4621:0x11493d,.093,8)
   tube(counter,k,1.389,-.43,.093,.069,0x407371,.048,8)
   tube(counter,k,1.477,-.43,.044,.123,0x4e745a,.043,8)
   tube(counter,k,1.544,-.43,.047,.041,brass,.048,8)
   tube(counter,k,1.208,-.43,.103,.155,j%2?ivory:rust,.102,8)
  }
 }else{
  for(const a of [-1,1])box(counter,.89+a*.811,1.313,-.23,.049,.52,.049,steel)
  box(counter,.89,1.602,-.227,1.76,.102,.794,navy)
  box(counter,.89,1.54,-.208,1.675,.03,.588,amber,false)
 }
 const tray=jazz?1.662:.844
 box(counter,tray,1.054,.218,1.462,.046,.612,ivory)
 for(let row=0;row<2;row++)for(let j=0;j<5;j++){
  const px=tray-.556+j*.274,pz=.356-row*.281
  tube(counter,px,1.141,pz,.104,.152,jazz?0x89653b:0xc57528,.083,7)
  tube(counter,px,1.249,pz,.084,.096,jazz?0xc38f44:0xe89327,.012,7)
 }
 for(let j=0;j<2;j++){
  tube(counter,2.46,1.046+.11*j,-.322,.063,.144,ivory,.102,9)
  tube(counter,2.46,1.127+.11*j,-.322,.074,.014,oak,.074,9)
 }
 const label=jazz?'PIANO BAR':'CAFFÈ • BAR'
 both(t=>{
  sign(counter,jazz?'LE PELAGIE':'ARANCINE',offset,.644,t*(d*.5+.003),2.25,.331,jazz?'#522924':'#16434a','#ffd395',t>0?0:PI)
  box(counter,1.12*t,2.981,.1,.041,.44,.047,ink)
  sign(counter,label,0,2.569,.1+t*.161,2.585,.421,jazz?'#452322':'#13434a','#ffca82',t>0?0:PI)
 })
 box(counter,0,2.569,.1,2.88,.508,.309,jazz?walnutColor:teal)
 box(counter,0,2.301,.1,2.933,.07,.299,amber,false)
 for(const t of [-1,1]){
  const px=2.363*t
  tube(counter,px,2.768,0,.025,.864,brass)
  tube(counter,px,2.387,0,.317,.333,jazz?rust:teal,.194,10)
  box(counter,px,2.215,0,.372,.042,.376,amber,false)
 }
}

function salon(g,p){
 const {x,z,w,d,kind}=p
 if(kind==='wc')return // The animated cabin is loaded independently by createWC.
 if(kind==='wall')partition(g,p)
 if(kind==='table'){
  prop(g,'carteggio',x,0,z)
  decal(g,'route',x-.065,.839,z,1.239,.745,0,-PI/2,-.051)
  chartDesk(g,x,z)
 }
 if(kind==='bar')bar(g,p)
 if(kind==='bed'){
  const deluxe=Math.abs(x)<6
  const n=w>d?Math.max(1,Math.round(w/2.31)):1
  for(let j=0;j<n;j++){
   const px=x+(j-(n-1)/2)*w/n
   const m=prop(g,deluxe?'lit_bord':'lit_passager',px,0,z,deluxe?w-.117:d-.105,height.bed,deluxe?d-.16:w/n-.081)
   if(!deluxe)m.rotation.y=x<0?-PI/2:PI/2
   else{
    if(x<0)m.rotation.y=PI
    bunkDetails(m,Math.sign(x))
   }
  }
 }
 if(kind==='sofa'){
  const n=Math.max(Math.round(w/2.4),1)
  for(let j=0;j<n;j++){
   const m=prop(g,'poltrone',x+(j-(n-1)/2)*w/n,0,z,w/n-.05,height.sofa,d)
   if(z>1)m.rotation.y=PI
  }
 }
}

function garage(g,p){
 const {x,z,w,d,kind}=p
 if(kind==='bulkhead')return partition(g,p)
 const q=add(g,new T.Group(),x,0,z)
 if(kind==='cargo'){
  const cold=x<0
  prop(q,cold?'cassone_blu':'cassone_rosso',0,0,0,w,height.cargo,d)
  both(t=>{
   const yaw=t===1?0:PI
   decal(q,cold?'coldTag':'cargoTag',t*w*.28,1.38,t*d*.489,.458,.769,yaw)
   decal(q,'danger',t*w*.353,1.68,t*d*.49,.235,.332,yaw)
   box(q,-t*w*.19,1.745,t*d*.491,.963,.372,.042,navy)
   sign(q,'CT '+(10372+(x+60)*27+z),-t*w*.19,1.748,t*(d*.491+.029),.936,.274,'#1b2f3d','#f6dfb4',yaw)
   // Painted clamping feet and sliding container locks.
   for(const a of [-.421,.421]){
    box(q,w*a,.061,t*d*.449,.312,.12,.233,ink)
    box(q,w*a,.124,t*d*.443,.265,.06,.192,brass)
   }
  })
  return
 }
 if(x>0)q.rotation.y=PI
 if(kind==='car'){
  const car=prop(q,(x<0)===(Math.abs(x)<12)?'berlina':'familiare',0,0,0,w,height.car,d)
  vehicleCab(car,kind)
  decal(q,'truckPlate',w*.502,.381,0,.57,.134,PI/2)
  decal(q,'truckPlate',-w*.501,.625,0,.54,.128,-PI/2)
  return
 }
 const truck=kind==='truck',top=height[kind]
 const vehicle=prop(q,truck?'motrice':'furgone',0,0,0,w,top,d)
 vehicleCab(vehicle,kind)
 const cargo=truck?2.63:2.42
 const side=(truck?1.27/2.99:1.101/2.676)*d
 const decalType=truck?(x<0?'frigo':'citrus'):Math.abs(x)>14?'citrus':'ship'
 for(const t of sides){
  decal(q,decalType,-cargo*.5,truck?2.002:1.49,t*side,truck?3.7:2.72,truck?1.14:.765,t<0?PI:0)
  box(q,-cargo*.5,.576,t*d*.385,w*.246,.048,.095,0xdc5d38)
  for(const a of [-1,1])box(q,-cargo*.5+w*.082*a,.576,t*d*.398,.152,.058,.062,amber,false)
 }
 decal(q,'truckPlate',w*.501,.463,0,.51,.142,PI/2)
 decal(q,'truckPlate',-w*.501,.453,0,.51,.142,-PI/2)
 decal(q,decalType,-w*.501,truck?1.948:1.657,d*.241,.752,.264,-PI/2)
}
// Exhaust casing and bridge house. Their footprints sit directly above
// the two fan bases, leaving the central passage between them unobstructed.
function deckhouse(g,{x,z,w,d}){
 const q=add(g,new T.Group(),x,0,z)
 const funnel=x<0
 // Il piede chiuso collega lo zoccolo alla tuga. A livello degli occhi,
 // dalla fessura si vedevano i cartelli sull'altro lato della costruzione.
 box(q,0,1.804,0,w-.113,.183,d-.113,ink)
 box(q,0,2.73,0,w-.32,1.77,d-.29,white)
 box(q,0,1.97,0,w-.18,.16,d-.23,navy)
 box(q,0,3.55,0,w-.24,.13,d-.22,brass)
 box(q,0,3.72,0,w-.08,.21,d-.07,ivory)
 box(q,0,3.86,0,w-.16,.075,d-.11,navy)
 for(const angle of [0,PI/2,PI,-PI/2]){
  const face=add(q,new T.Group())
  face.rotation.y=angle
  box(face,0,2.81,2.854,5.51,.94,.085,navy)
  if(funnel){
   for(let j=0;j<6;j++)box(face,0,2.43+j*.149,2.907,5.48,.055,.072,steel).rotation.x=.32
  }else{
   for(let j=-2;j<=2;j++){
    decal(face,j===1?'glassLit':'glass',j*1.081,2.81,2.908,.98,.78)
    const lamp=j===1?0xffce81:j===-1?0x81d0dd:0x7b98a4
    box(face,j*1.081,3.012,2.922,.894,.025,.014,lamp,false)
   }
  }
  if(Math.abs(angle)===PI/2){
   const facing=(funnel?1:-1)*Math.sign(angle)
   deckhouseFace(face,funnel,facing>0)
   sign(face,facing>0?'↓   CABINE':funnel?'POPPA   •   02':'PRUA   •   01',0,1.52,3.04,2.75,.52,funnel?'#552d33':'#10375a')
   for(const a of [-2.32,2.32]){
    box(face,a,1.54,3.014,.674,.694,.063,navy)
    decal(face,'assembly',a,1.54,3.058,.602,.623)
   }
  }else deckhouseSide(face,funnel,angle!==0)
  box(face,0,4.35,2.72,5.5,.044,.044,white)
  for(const a of [-2.7,-.9,.9])box(face,a,4.13,2.72,.046,.48,.046,white)
 }
 if(funnel){
  both(s=>{
   const nx=s*1.45
   tube(q,nx,4.76,.21,1.04,1.74,ivory,.942,8)
   tube(q,nx,5.66,.21,.952,.48,0xb63b2f,.913,8)
   tube(q,nx,6.11,.21,.92,.44,ink,.94,8)
   for(let k=-1;k<=1;k++)tube(q,nx+k*.47,6.51,.21,.223,.48,slateColor,.23,8)
  })
 }else{
  tube(q,0,5.82,0,.172,3.92,ivory,.075,8)
  for(const [y,l] of [[4.84,4.32],[6.36,2.84],[7.32,1.46]]){
   box(q,0,y,0,l,.121,.113,white)
   both(s=>{
    box(q,s*l*.31,y-.19,0,l*.37,.066,.079,ivory).rotation.z=s*.31
    box(q,s*l*.43,y+.22,0,.076,.46,.076,steel)
    box(q,s*l*.43,y+.47,0,.16,.12,.16,s<0?0xff5338:0x5de4be,false)
   })
  }
  box(q,0,7.88,0,.18,.21,.18,0xff483a,false)
  both(s=>{
   tube(q,s*1.71,4.38,1.2,.26,1,steel)
   tube(q,s*1.71,5.06,1.2,.48,.9,white,.66)
   tube(q,s*1.71,5.69,1.2,.66,.36,white,.34)
  })
 }
}

// Two motor pairs in each narrow casing. Their housing, screen and
// nameplate sit within the same camera clearance as the guard rails.
function motorFrames(g,{x,z,w,d}){
 for(const s of sides){
  const face=add(g,new T.Group(),x+s*w/2,0,z)
  face.rotation.y=s*PI/2
  for(const a of [-1.704,1.704]){
   box(face,a,.958,.012,1.397,1.227,.055,slateColor)
   tube(face,a,.954,.041,.568,.036,white,.568,16).rotation.x=PI/2
   tube(face,a,.954,.061,.529,.018,ink,.529,16).rotation.x=PI/2
   for(let j=-4;j<=4;j++){
    const length=2*Math.sqrt(.542**2-(j*.109)**2)
    box(face,a,.954+j*.109,.136,length,.016,.018,steel)
   }
   for(const e of sides){
    box(face,a+.193*e,.954,.14,.026,1.026,.018,steel)
    box(face,a+.615*e,1.484,.053,.041,.044,.023,silverBolt)
   }
  }
  for(const a of sides){
   box(face,a*(d/2-.186),.988,.026,.097,1.287,.073,navy)
   for(let i=0;i<3;i++)box(face,a*(d/2-.186),.694+i*.257,.068,.096,.081,.017,brass)
  }
  decal(face,'danger',0,.867,.047,.273,.381)
  sign(face,x<0?'POPPA   •   02':'PRUA   •   01',0,1.319,.043,1.563,.282,x<0?'#47232c':'#163953','#ffc785')
 }
}
const silverBolt=0xb3c3be

// All eight fans share one indexed mesh and one draw call.
function motors(g,level){
 const slots=[]
 for(const {x,z,w,kind} of level.walls){
  if(kind!=='vent'||w>=2)continue
  for(const s of sides)for(const dz of [-1.704,1.704]){
   slots.push([x+s*(w/2+.088),z+dz,s])
  }
 }
 if(!slots.length)return ()=>{}
 const motor=models.rotore
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const group=add(g,new T.InstancedMesh(motor.geometry,material,slots.length))
 group.instanceMatrix.setUsage(T.DynamicDrawUsage)
 group.receiveShadow=true
 const part=new T.Object3D()
 const turn=t=>{
  for(let i=0;i<slots.length;i++){
   const [x,z,s]=slots[i]
   part.position.set(x,.954,z)
   part.rotation.set(0,s*PI/2,t*(x<0?2.846:-3.24)+i*.751,'YXZ')
   part.updateMatrix()
   group.setMatrixAt(i,part.matrix)
  }
  group.instanceMatrix.needsUpdate=true
 }
 turn(0)
 return turn
}

function deck(g,p){
 const {x,z,w,d,kind}=p
 if(kind==='sofa')return salon(g,p)
 if(kind==='boat'){
  const signZ=Math.sign(z)
  const q=add(g,new T.Group(),x,0,z)
  if(signZ<0)q.rotation.y=PI
  prop(q,'capsula',-.051,0,-.038,w-.04,height.boat,d-.035)
  for(const s of sides){
   box(q,-.051,.657,s*d*.403-.038,2.215,.442,d*.128,navy)
   decal(q,x<0?'boatNumber':'boatOne',-.051,.657,s*d*.469-.038,2.19,.416,s<0?PI:0)
  }
  return
 }
 if(kind==='vent'&&w>5)deckhouse(g,p)
 if(kind==='vent'&&w<2)motorFrames(g,p)
 g=add(g,new T.Group())
 g.scale.y=1.87/1.3
 if(kind==='vent'){
  box(g,x,.56,z,w,1.12,d,steel)
  box(g,x,.19,z,w+.02,.25,d+.02,navy)
  box(g,x,1.13,z,w,.16,d,white)
  for(const r of sides)box(g,x,.89,z+r*d/2,w,.15,.046,brass)
  if(w>5){
   // I rotori della base larga sono interamente chiusi dal rivestimento.
   // Restano visibili e animati i motori laterali nella presa d'aria stretta.
   sign(g,x<0?'VENTILAZIONE • 02':'VENTILAZIONE • 01',x,.712,z+d/2+.084,2.58,.346,'#152c35','#f0d47a')
   return
  }
  const n=Math.max(Math.floor(d/2.26),1)
  for(let j=0;j<n;j++){
   const tz=z+(j-(n-1)/2)*d/n
   const l=d/n-.33
   box(g,x,1.215,tz,w-.32,.045,l,navy)
   for(let z2=0;z2<l-.084;z2+=.186)box(g,x,1.26,tz-l/2+.09+z2,w-.28,.069,.083,steel)
  }
  return
 }

}

function shipSides(g,i,w,d){
 const h=i?height.bulkhead:height.wall
 box(g,0,-.35,0,w+.46,.68,d+.44,white)
 box(g,0,-.61,0,w+.52,.16,d+.48,navy)
 if(i===2){
  both(s=>{
   for(const y of [.15,.54,.96]){
    box(g,0,y,s*d/2,w,.072,.077,edgeColor(y))
    box(g,s*w/2,y,0,.077,.072,d,edgeColor(y))
   }
   for(let a=-w/2;a<=w/2;a+=2.25)box(g,a,.5,s*d/2,.089,1,.1,white)
   for(let z=-d/2;z<=d/2;z+=2)box(g,s*w/2,.5,z,.1,1,.089,white)
   for(const x of railLamps){
    prop(g,'bitta',x,0,s*(d/2-.19),.54,.59,.53)
    const pole=s*d/2
    box(g,x,1.17,pole,.124,2.34,.12,white)
    railLight(g,x,pole)
   }
   const route=add(g,new T.Group(),0,1.675,s*(d/2-.117))
   if(s>0)route.rotation.y=PI
   box(route,0,0,0,3.994,.666,.119,ink)
   box(route,0,-.303,.063,3.942,.048,.027,brass)
   sign(route,s<0?'POPPA  |  PRUA':'PRUA  |  POPPA',0,.018,.069,3.746,.541,'#103b53','#ffdfab')
   both(t=>box(route,t*1.719,-.434,0,.074,.586,.074,white))
   // Stern and bow markers, clear of the walking path.
   const end=add(g,new T.Group(),s*(w*.5-.064),0,s<0?3.47:.56)
   end.rotation.y=-s*PI/2
   both(t=>box(end,t*1.62,1.26,0,.079,2.52,.092,white))
   box(end,0,2.18,0,3.36,.653,.103,navy)
   sign(end,s<0?'POPPA':'PRUA',0,2.18,.061,2.96,.586)
   for(const x of [-38,-12,12,38]){
    prop(g,'anello',x,.68,s*(d/2-.133))
   }
  })
  return
 }
 // Build both broad sides facing inward. Keep all protrusions below
 // the player radius, so the third-person camera can hug the walls.
 both(s=>{
  const side=add(g,new T.Group(),0,0,s*d/2)
  if(s>0)side.rotation.y=PI
  const sideLabels=i===0?
   [[-49,'MUSICA DAL VIVO'],[-34,'SALONE'],[-18,'CABINE DI POPPA'],[0,s<0?'COSTANZA I di SICILIA':'SOLE  |  GARAGE'],[18,'CABINE DI PRUA'],[48,'CAFFÈ • BAR']]:
   [[s<0?-42:-41,'CARICO 01'],[-20,'POPPA'],[0,s<0?'GARAGE • PONTE 03':'↑   PONTE CABINE'],[22,'CARICO 02'],[40,'PRUA']]
  box(side,0,h/2,-.13,w,h,.28,i?steel:ivory)
  box(side,0,h-.108,.02,w,.22,.21,navy)
  if(i)box(side,0,.38,.034,w,.76,.10,navy)
  else{
   box(side,s*(w*.25+4),.38,.034,w*.5-8,.76,.10,burgundy)
   box(side,-s*(w*.25-4),.38,.034,w*.5+8,.76,.10,teal)
  }
  box(side,0,.794,.044,w,.084,.14,brass)
  box(side,0,.10,.043,w,.20,.14,navy)
  if(i===1){
   fireReels(side)
   if(s<0)garageBay(side)
   for(const x of [-47,-23,14,32,49])decal(side,'danger',x,1.76,.154,.551,.777)
  }
  for(let x=-54;x<=54;x+=6){
   if(i===0){
    box(side,x,h/2,.042,.118,h,.14,oak)
    for(const a of [x-1.5,x+1.5]){
     if((s<0&&Math.abs(a-34)<1.02)||Math.abs(a)>55.4||sideLabels.some(([sx])=>Math.abs(a+sx*s)<2.64))continue
     porthole(side,a,1.74,.026,.64)
    }
   }else if(s>0||x!==0){
    box(side,x,h/2,.08,.28,h,.18,slateColor)
    box(side,x,1.09,.169,.28,1.61,.045,0xffb935)
    for(let j=0;j<4;j++)box(side,x,.47+j*.39,.194,.283,.155,.026,ink)
    if(x>-54&&Math.abs(x)>1&&Math.abs(x+36)>.1&&(s>0||x!==6)){
     box(side,x-2.95,1.42,.022,4.7,2.75,.08,0x40525e)
     for(let j=0;j<9;j++)box(side,x-2.95,.36+j*.29,.064,4.65,.057,.086,steel)
    }
   }
   if(x+4>w/2)continue
   box(side,x+3,h-.44,.043,2.04,.29,.15,ink)
   box(side,x+3,h-.46,.122,1.85,.15,.058,i?0xc2ffe8:amber,false)
  }
  if(i===1){
   for(const [y,r,c] of [[3.23,.086,steel],[3.02,.054,rust]]){
    tube(side,0,y,.15,r,w,c,r,7).rotation.z=PI/2
    for(let x=-51;x<56;x+=6)tube(side,x,y,.15,r*1.27,.13,navy,r*1.27,8).rotation.z=PI/2
   }
   for(let x=-50;x<54;x+=12){
    if(s<0&&Math.abs(x)<5.4)continue
    box(side,x,.97,.113,.5,.75,.13,slateColor)
    box(side,x,1.17,.179,.34,.19,.037,0x88ffb6,false)
    box(side,x,.84,.176,.21,.15,.05,rust)
   }
  }
  for(const [x,title] of sideLabels){
   if(s>0&&x===-34)continue
   if(i===0&&s<0&&Math.abs(x)>46)alcove(side,x)
   if(i===0&&s<0&&x===0){
    shipRelief(side)
    sign(side,title,0,1.377,.224,3.8,.489,'#122e3d','#ffe3ad')
    continue
   }
   box(side,-x*s,1.72,.157,3.8,.74,.1,i?navy:oak)
   sign(side,title,-x*s,1.72,.212,3.66,.61,!i&&x<0?'#482731':'#15344e','#ffdea0')
   if(i===0&&s>0&&x===0){
    // Uscendo dalla 07 si guarda verso +Z: poppa (−X) rimane a destra.
    box(side,0,2.411,.157,3.8,.686,.1,oak)
    sign(side,'PRUA  |  POPPA',0,2.411,.212,3.66,.593,'#0e3346','#fff0bc')
   }
  }

  const end=add(g,new T.Group(),s*w/2,0,0)
  end.rotation.y=-s*PI/2
  box(end,0,h/2,-.15,d,h,.32,i?slateColor:ivory)
  box(end,0,.47,.03,d,.93,.12,i?steel:s<0?burgundy:teal)
  box(end,0,.95,.055,d,.10,.13,brass)
  for(const a of [-10,-6,6,10]){
   if(!i)porthole(end,a,1.79,.047,.59)
   else if(s>0||a<0)box(end,a,h/2,.031,.2,h,.21,navy)
  }
  const markerX=i===1?s<0?-8:3:0
  box(end,markerX,1.69,.06,3.68,.78,.08,navy)
  if(i===0)saloonEnd(end,s<0)
  if(i===1&&s<0)ramp(end,sign)
  sign(end,s>0?'PRUA   •   01':'POPPA   •   02',markerX,1.69,.113,3.56,.69)
 })
}

// Mechanical and electrical runs sit above the walkable volumes. The
// sun can therefore still cast directional shadows on the floor below.
function overhead(index,{w,d}){
 const g=new T.Group(),carDeck=index===1,h=carDeck?height.bulkhead:height.wall
 box(g,0,h+.062,0,w+.1,.12,d+.1,carDeck?0x52636c:0xb0a791)
 for(let z=-10;z<=10;z+=2)box(g,0,h-.02,z,w,.049,.067,carDeck?slateColor:0x968470)
 for(let x=-54;x<=54;x+=6){
  if(carDeck){
   box(g,x,h-.14,0,.2,.3,d,slateColor)
   box(g,x,h-.29,0,.38,.069,d,steel)
  }else{
   box(g,x,h-.044,0,.162,.094,d,oak)
  }
 }
 if(carDeck){
  for(const z of [-8,-1,8])for(const [r,mul,c] of [[.132,-1,steel],[.071,1,rust]]){
   const a=z+mul*.163
   tube(g,0,h-.48,a,r,w,c,r,8).rotation.z=PI/2
   for(let x=-54;x<=54;x+=6){
    tube(g,x,h-.48,a,r+.025,.11,navy,r+.025,8).rotation.z=PI/2
    box(g,x,h-.37,a,.111,.21,.068,navy)
   }
  }
 }
 for(const z of ceilingRows(index)){
  for(const x of ceilingColumns){
   if(index===0&&z===0&&x===0)continue
   const c=carDeck?0xbfeae1:amber
   box(g,x,h-.084,z,2.53,.168,.58,carDeck?navy:oak)
   box(g,x,h-.181,z,2.31,.062,.386,c,false)
   box(g,x,h-.211,z,2.32,.052,.045,steel)
   both(s=>box(g,x+.77*s,h-.221,z,.032,.072,.44,steel))
  }
 }
 if(!carDeck){
  // Raised coffer with a brass lip and two opal diffusers.
  box(g,0,3.131,0,4,.138,3.64,oak)
  box(g,0,3.048,0,3.72,.052,3.4,brass)
  box(g,0,3.004,0,3.55,.064,3.23,navy)
  both(s=>{
   box(g,0,2.955,s*.85,3.22,.058,.81,amber,false)
   for(let j=-2;j<=2;j++)box(g,j*.54,2.927,s*.85,.045,.04,.86,brass)
  })
 }
 return g
}

function wayfinding(g,index) {
 // Panels face the direction of approach. Lettering on the reverse side
 // flips left and right when the viewer walks the other way.
 function plaque(x,y,z,width,yaw,front,back,bg='#114455'){
  const p=add(g,new T.Group(),x,y,z)
  p.rotation.y=yaw
  box(p,0,0,0,width+.094,.525,.128,ink)
  box(p,0,-.262,0,width+.11,.032,.151,brass)
  sign(p,front,0,0,.071,width,.456,bg,'#ffeccc')
  sign(p,back,0,0,-.071,width,.456,bg,'#ffeccc',PI)
  const length=(index?4:3.2)-y
  both(s=>box(p,width*s*.4,length/2,0,.042,length,.057,ink))
 }
 if(index===0){
  plaque(-7.5,2.68,6.6,2.4,0,'↓  GARAGE','↓  GARAGE','#592d33')
  plaque(7.5,2.68,6.6,2.4,0,'↑  PONTE SOLE','↑  PONTE SOLE')
  plaque(-7.5,2.68,-3.3,3.17,0,'POPPA  |  CABINE','GARAGE   ↑','#592d33')
  plaque(7.5,2.68,-3.3,3.17,0,'CABINE  |  PRUA','PONTE SOLE   ↑')
  for(const z of [-8.7,8.25]){
   plaque(-13,2.68,z,2.86,PI/2,'↑  POPPA','↑  CABINA 07','#592d33')
   plaque(13,2.68,z,2.86,PI/2,'↑  CABINA 07','↑  PRUA')
  }
 }else{
  plaque(0,2.98,7.66,3.74,0,'↑  PONTE CABINE','↑  PONTE CABINE')
  plaque(0,3.03,-5.7,3.75,0,'POPPA  |  PRUA','PRUA  |  POPPA')
  for(const x of [-21,21])plaque(x,3.02,0,3.43,PI/2,
   x<0?'↑   POPPA':'↑   CABINE',x<0?'↑   CABINE':'↑   PRUA')
 }
}
const slateColor=0x465765
const edgeColor=y=>y<.2?navy:white

function reefer(g){
 // Cold room at the stern. The evaporators and pipes stay above head
 // height, the switchboard and warning labels sit flush with the wall.
 const q=add(g,new T.Group(),-52,0,5.88)
 q.rotation.y=PI
 box(q,0,2.97,.28,5.9,1.32,.56,white)
 box(q,0,2.37,.33,5.96,.133,.69,steel)
 for(const x of [-1.77,0,1.77]){
  tube(q,x,3,.563,.565,.103,navy,.565,16).rotation.x=PI/2
  for(let blade=0;blade<5;blade++){
   const a=blade*PI*.4
   box(q,x+.28*Math.sin(a),3+.28*Math.cos(a),.62,.17,.41,.026,steel).rotation.z=.38-a
  }
  tube(q,x,3,.648,.142,.08,brass).rotation.x=PI/2
  for(let j=-3;j<=3;j++)box(q,x,3+j*.128,.7,1.12,.032,.029,ink)
 }
 for(let j=0;j<2;j++)tube(q,-3.86,2.45+j*.24,3,.072,6,steel,.072,8).rotation.x=PI/2
 box(q,-1.53,1.52,.066,.53,.78,.112,slateColor)
 sign(q,'−18 °C',-1.53,1.673,.129,.45,.153,'#131d23','#9af3d9')
 for(const t of [-1,0,1])box(q,-1.53+t*.121,1.39,.14,.08,.08,.031,t?rust:brass)
 sign(q,'CELLA  FRIGO',.52,1.65,.066,2.52,.48,'#d7e8dc','#153237')
 sign(q,'ATTENZIONE   •   GELO',.52,1.29,.066,1.82,.19,'#ecb64e','#192937')
 // Electrical cabinet in the dark forward depot.
 const r=add(g,new T.Group(),55.97,0,-6.2)
 r.rotation.y=-PI/2
 for(const x of [-1.42,0,1.42]){
  box(r,x,1.26,.083,1.35,2.23,.1,navy)
  box(r,x,1.26,.151,1.237,2.08,.058,slateColor)
  for(let j=0;j<6;j++)box(r,x,.55+j*.053,.193,.86,.021,.029,ink)
  for(let j=0;j<4;j++)box(r,x-.365+j*.202,1.5,.197,.09,.19,.037,j===2?rust:steel)
  decal(r,'danger',x,2.025,.195,.298,.42)
 }
 sign(r,'QUADRO ELETTRICO   •   03',0,2.77,.122,3.85,.56,'#803324','#ffeabc')
 box(r,0,3.69,5.01,6.58,.27,10.12,steel)
 box(r,0,3.524,5.01,6.61,.14,10.11,slateColor)
 for(let j=0;j<8;j++)box(r,0,3.442,j*1.27+.32,6.25,.04,.055,brass)
}

export function architecture(index,level){
 const steps=prepareArchitecture(index,level)
 let item
 do item=steps.next();while(!item.done)
 return item.value
}
// A Lampedusa ritmo e durata della scena non dipendono dalla velocità del
// dispositivo. La costruzione della piazza avanza durante i sei secondi di scalo.
export function* prepareArchitecture(index,level){
 const g=new T.Group()
 g.name='Scena • '+level.name
 const floor=pavement(index,level)
 g.add(floor)
 if(index===0)cabinHeaders(g)
 if(index===1)reefer(g)
 if(index===2)upperDeck(g,level)
 let traffic
 if(index===3){
  yield
  traffic=yield* prepareSquare(g,level,sign)
  yield
 }
 else{
  shipSides(g,index,level.w,level.d)
  const furnish=[salon,garage,deck][index]
  for(const p of level.walls)furnish(g,p)
 }
 if(index<2)wayfinding(g,index)
 lettering(g)
 const windows=finishDecals(g,index<3)
 if(windows)g.userData.animate=windows
 if(traffic){
  yield
  yield* bakeParts(g,22000)
  yield
  yield* weatherParts(g,index,true,true)
  yield
  traffic(vehicle=>weather(bake(vehicle),index))
 }else weather(bake(g),index)
 if(index<2)g.add(weather(bake(overhead(index,level)),index,false))
 if(index<3){
  const daylight=illuminate(g,index,level,floor)
  if(index===2)navigation(g,level,daylight)
 }
 // Discard empty transform nodes left after merging the static batches.
 for(const child of [...g.children])if(!child.isMesh&&!child.children.length)child.removeFromParent()
 return g
}

// Both stations sit on sponsons beyond the railings. The camera and the
// marshalled passengers retain the whole walkable width of the deck.
function upperDeck(g,{w,d}){
 const stern=-w/2, bow=w/2
 signalLine(g)
 box(g,stern-.95,-.23,-1.82,2.56,.45,3.21,steel)
 box(g,stern-1.08,-.64,-1.82,1.46,.44,2.15,navy)
 prop(g,'fanale',stern-1.25,0,-1.82)
 box(g,stern+.011,1.349,-1.82,.043,.453,1.251,navy)
 both(s=>box(g,stern,1.07,-1.82+s*.424,.059,.241,.069,white))
 sign(g,'FARO',stern+.039,1.349,-1.82,1.14,.375,'#7b2c2d','#efcd9d',PI/2)
 box(g,bow+.83,-.21,-4.6,2.19,.42,6.19,steel)
 const pilot=prop(g,'plancia',bow+.48,0,-4.6)
 pilot.rotation.y=-PI/2
 bridge(pilot)
 sign(g,'PLANCIA',bow+.079,2.915,-4.6,1.98,.311,'#163044','#ffdab1',-PI/2)
 both(s=>{
  box(g,bow+.083,2.858,-4.6+s*2.08,.094,.084,1.357,amber,false)
 })
 // Cross-passage rails, radar foot and ladder face on the large intakes.
 prop(g,'traliccio',42,1.878,3.338)
 for(const x of [-42,42]){
  plant(g,x)
  for(const s of sides){
   const face=add(g,new T.Group(),x+2.012*s,0,0)
   face.rotation.y=s*PI/2
   for(const a of [-3.515,3.515])decal(face,'danger',a,1.14,.063,.425,.543)
   for(let j=0;j<7;j++)box(face,0,.672+j*.132,.018,3.7,.064,.043,navy)
   for(const z of [-2.212,2.212]){
    box(face,z,.962,.035,.159,1.774,.095,ivory)
    box(face,z,1.613,.083,.167,.116,.043,0xffac60,false)
   }
   const inside=x*s<0
   const dest=inside?x<0?'FARO   •   POPPA':'PLANCIA   •   PRUA':'↑   CABINE'
   sign(face,dest,0,1.663,.086,2.61,.393)
   if(x>0)sign(face,'ANTENNA',-s*2.91,1.101,.086,.929,.223)
  }
 }
 for(const s of sides){
  // Quarterdeck warning stripes, shadows from rail stanchions and tying lines.
  for(const x of [-49,-27,27,49]){
   const g2=add(g,new T.Group(),x,.51,(d/2-.066)*s)
   if(s>0)g2.rotation.y=PI
   box(g2,0,0,.012,2.15,.571,.093,navy)
   sign(g2,'COSTANZA   I',0,0,.063,2.038,.43)
  }
 }
}

function navigation(g,level,daylight){
 const spin=motors(g,level),flags=signalFlags(g)
 const beacon=glow(g,-55.25,4.059,-1.82,0xff5124,4.2)
 const aerial=prop(g,'antenna',42,7.284,3.338)
 const coast=['porto','linosa','lampedusa'].map(name=>{
  const m=prop(g,name,0,-2.7,-142)
  m.scale.setScalar(.43)
  m.traverse(o=>{o.receiveShadow=o.castShadow=false})
  return m
 })
 g.userData.animate=(t,day)=>{
  daylight(day)
  const atDock=Math.min(100,Math.max(0,t-1920))
  const travel=t-atDock
  spin(t)
  flags(t)
  beacon.visible=Math.cos(t*2.53)>.37
  aerial.rotation.y=t*1.38
  const distance=[t,Math.abs(travel-1920),Math.max(0,2720-travel)]
  coast.forEach((m,i)=>{
   const a=distance[i]
   m.visible=a<400
   if(!m.visible)return
   m.position.y=-2.7-.00083*Math.max(0,a-180)**2
   const side=i===1?1:-1
   m.rotation.y=side>0?PI:0
   m.position.z=side*(21+a*.89)
   m.position.x=(i===0?-1:i===1&&travel>1920?-1:1)*a*.77
  })
 }
}
