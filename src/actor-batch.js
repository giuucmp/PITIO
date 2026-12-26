import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const bodies=new WeakMap()
const limit=16
const inverse=new T.Matrix4(),local=new T.Matrix4()

function bodyGeometry(key,joints){
 if(bodies.has(key))return bodies.get(key)
 const geometry=mergeGeometries(joints.map(p=>p.geometry))
 if(!geometry)return
 // Il cast esporta RGB a 16 bit con un quarto canale sempre opaco.
 // Togliamo solo quell'eventuale costante, senza ridurre la precisione.
 const {position,color}=geometry.attributes
 if(color?.itemSize===4&&color.normalized&&color.array instanceof Uint16Array&&
    color.array.every((v,i)=>i%4!==3||v===65535)){
  const rgb=new Uint16Array(position.count*3)
  for(let i=0,k=0;i<color.array.length;i++)if(i%4!==3)rgb[k++]=color.array[i]
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3,true))
 }
 const indices=new Uint8Array(position.count)
 let offset=0
 for(const [i,p] of joints.entries()){
  const end=offset+p.geometry.attributes.position.count
  // I perni conservano geometrie locali leggibili (suole e polsi), ma
  // ciascun attributo usa una vista del buffer unico anziché una copia.
  for(const [name,a] of Object.entries(geometry.attributes)){
   const data=a.array.subarray(offset*a.itemSize,end*a.itemSize)
   p.geometry.setAttribute(name,new T.BufferAttribute(data,a.itemSize,a.normalized))
  }
  indices.fill(i,offset,end)
  offset=end
 }
 geometry.setAttribute('joint',new T.BufferAttribute(indices,1))
 bodies.set(key,geometry)
 return geometry
}

function skin(material,pose){
 const key=material.customProgramCacheKey(),base=material.onBeforeCompile
 material.customProgramCacheKey=()=>key+'-rigid'
 material.onBeforeCompile=function(shader,renderer){
  base.call(this,shader,renderer)
  shader.uniforms.joints={value:pose}
  shader.vertexShader='attribute float joint;\nuniform mat4 joints['+limit+'];\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal=mat3(joints[int(joint)])*objectNormal;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=(joints[int(joint)]*vec4(transformed,1.)).xyz;')
 }
 material.needsUpdate=true
 return material
}

export function batchActor(model,parts,source){
 // La scena del bagno sfuma i singoli pezzi in trasparenza.
 if(model.name==='schiferio')return
 // I volti hanno morph nel prologo. Gli oggetti in mano e i due
 // avambracci di Giuseppe e Kate restano indipendenti anche a Petrusa,
 // dove un polso viene sostituito con l'altro specchiato.
 const free=!parts.vassoio&&!parts.ulefone
 const joints=[parts.busto,parts.braccioL,parts.braccioR,
  free&&parts.avambraccioL,free&&parts.avambraccioR,
  parts.gambaL,parts.gambaR,parts.tibiaL,parts.tibiaR,parts.piedeL,parts.piedeR,
  parts.zampaL,parts.zampaR,parts.coda,parts.mandibola].filter(Boolean)
 const material=parts.busto?.material
 if(!material?.isMeshStandardMaterial||material.transparent||joints.length>limit||
    joints.some(p=>!p.isMesh||p.material!==material||p.morphTargetInfluences?.length))return
 const geometry=bodyGeometry(source,joints)
 if(!geometry)return
 const body=new T.Mesh(geometry,material.clone()),pose=new Float32Array(limit*16)
 body.castShadow=parts.busto.castShadow
 body.receiveShadow=parts.busto.receiveShadow
 // Usa le sfere originali anche per luci e riflessi. I vertici aggregati
 // sono locali ai rispettivi perni e non hanno una sfera statica valida.
 body.intersectsFrustum=frustum=>{
  for(const p of joints)if(frustum.intersectsObject(p))return true
  return false
 }
 // Le correzioni di regia, scala e torcia arrivano dopo pose(). Leggi i
 // perni al disegno e riusa le matrici tra sole, torcia e passata colore.
 let frame=-1
 function update(renderer){
  if(frame===renderer.info.render.frame)return
  frame=renderer.info.render.frame
  inverse.copy(body.matrixWorld).invert()
  for(let i=0;i<joints.length;i++)local.multiplyMatrices(inverse,joints[i].matrixWorld).toArray(pose,16*i)
 }
 body.customDepthMaterial=skin(new T.MeshDepthMaterial(),pose)
 body.onBeforeShadow=update
 // La nave prima clona il materiale per aggiungere il buio e la torcia.
 body.onBeforeRender=renderer=>{
  skin(body.material,pose)
  body.onBeforeRender=update
  update(renderer)
 }
 // Il livello di un perno non esclude i suoi figli dalla scena.
 for(const p of joints)p.layers.disableAll()
 model.add(body)
}
