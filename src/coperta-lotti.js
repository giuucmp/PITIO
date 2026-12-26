import * as T from 'three'

// Un'unica chiamata per materiale. Raggruppando gli indici longitudinalmente
// possiamo escludere le sezioni ai due estremi che la camera non vede.
// Vale anche per sole e torcia, ciascuno col proprio volume di proiezione.
export function deckSections(mesh){
 const geo=mesh.geometry,positions=geo.attributes.position,indices=geo.index.array
 const length=4,sections=new Map(),point=new T.Vector3()
 for(let n=0;n<indices.length;n+=3){
  const a=indices[n],b=indices[n+1],c=indices[n+2]
  const k=Math.round((positions.getX(a)+positions.getX(b)+positions.getX(c))/(3*length))
  let part=sections.get(k)
  if(!part){
   part={k,faces:[],bounds:new T.Box3()}
   sections.set(k,part)
  }
  part.faces.push(a,b,c)
  // Il baricentro ordina il triangolo, ma il test conservativo include tutti
  // i suoi vertici, anche per paratie o tubazioni lunghe quanto il ponte.
  part.bounds.expandByPoint(point.fromBufferAttribute(positions,a))
  part.bounds.expandByPoint(point.fromBufferAttribute(positions,b))
  part.bounds.expandByPoint(point.fromBufferAttribute(positions,c))
 }
 if(sections.size<2)return
 const parts=[...sections.values()].sort((a,b)=>a.k-b.k)
 let offset=0
 for(const part of parts){
  part.start=offset
  indices.set(part.faces,offset)
  offset+=part.faces.length
  part.end=offset
  part.faces=null
  part.bounds.expandByScalar(.012)
 }
 geo.index.needsUpdate=true
 const clip=new T.Matrix4(),frustum=new T.Frustum()
 const trim=camera=>{
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
  frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
  let first=0,last=parts.length-1
  while(first<=last&&!frustum.intersectsBox(parts[first].bounds))first++
  while(last>first&&!frustum.intersectsBox(parts[last].bounds))last--
  if(first>last)geo.setDrawRange(0,0)
  else geo.setDrawRange(parts[first].start,parts[last].end-parts[first].start)
 }
 mesh.onBeforeRender=(renderer,scene,camera)=>trim(camera)
 mesh.onBeforeShadow=(renderer,mesh,camera,shadow)=>trim(shadow)
 // I raycast fuori dalle passate devono continuare a vedere l'intera nave.
 mesh.onAfterRender=mesh.onAfterShadow=()=>geo.setDrawRange(0,Infinity)
}
