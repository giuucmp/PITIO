// Provini del GLB reale, senza server o collegamenti esterni.
// node art/storie/provini.mjs [file.glb] [bagagli,radio,palco,bar,...]
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {inEdge,out,tavola} from './edge.mjs'

const source=process.argv[2]&&resolve(process.argv[2])
const filter=process.argv[3]?.split(',')
await inEdge({source},async p=>{
 const report=await p.evaluate(async()=>{
  const T=await import('three')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {models,prop}=await import('/src/graphics.js')
  const gltf=await new GLTFLoader().loadAsync('/models/storie.glb')
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  const scene=new T.Scene(), set=new T.Group()
  scene.add(set)
  const camera=new T.PerspectiveCamera()
  const geometry=new T.PlaneGeometry(250,250)
  const floor=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x344c5c,roughness:.9}))
  floor.rotation.x=-Math.PI*.5
  floor.receiveShadow=true
  floor.position.y=-.0002
  scene.add(floor)
  scene.background=new T.Color(0x101f2a)
  scene.fog=new T.Fog(0x111f2a,7.8,14)
  const hemi=new T.HemisphereLight(0xfffaf2,0xa0b2c8,1.56)
  const key=new T.DirectionalLight(0xffe6c6,2.38)
  key.position.set(-4.2,6,4)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-3,right:3,bottom:-2.7,top:2.7,near:.1,far:16})
  key.shadow.mapSize.set(2048,2048)
  key.shadow.bias=-.00016
  key.shadow.normalBias=.0025
  const rim=new T.DirectionalLight(0x97e9fd,2.25)
  rim.position.set(1,2,-4)
  const fill=new T.DirectionalLight(0xd2e6ff,.83)
  fill.position.set(4,2,4)
  scene.add(hemi,key,rim,fill)
  const modelsInfo=[]
  for(const o of gltf.scene.children){
   if(!o.isMesh||o.children.length||!o.material.vertexColors)throw Error('Modello non clonabile '+o.name)
   models[o.name]=o
   const size=new T.Box3().setFromObject(o).getSize(new T.Vector3())
   const {attributes,index}=o.geometry
   const bytes=Object.values(attributes).reduce((n,a)=>n+a.array.byteLength,index.array.byteLength)
   modelsInfo.push({name:o.name,width:size.x,height:size.y,depth:size.z,triangles:index.count/3,bytes})
  }
  function place([key,x=0,z=0,yaw=0]){
   const o=prop(set,'st_'+key,x,0,z)
   o.castShadow=o.receiveShadow=true
   o.rotation.y=yaw
   return o
  }
  // Il conteggio esclude il pavimento e le eventuali passate delle ombre.
  floor.visible=false
  const biggest=[...modelsInfo].sort((a,b)=>b.triangles-a.triangles).slice(0,3)
  biggest.forEach(({name},i)=>place([name.slice(3),(i-1)*1.32]))
  camera.position.set(0,1.6,4.2)
  camera.lookAt(0,.64,0)
  camera.aspect=844/390
  camera.fov=55
  camera.updateProjectionMatrix()
  renderer.setSize(844,390)
  renderer.render(scene,camera)
  const {calls,triangles}=renderer.info.render
  if(calls!==biggest.length||triangles!==biggest.reduce((s,o)=>s+o.triangles,0))throw Error('Draw call o triangoli inattesi')
  floor.visible=true
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  window.scatta=({items,w=1600,h=800,width=3.6,height=.59,pitch=.22,dist=5.5,x=0,z=0,retro=false,deck=false,fit=false})=>{
   set.clear()
   for(const item of items){
    const o=place(item)
    if(retro)o.rotation.y+=Math.PI
   }
   camera.aspect=w/h
   camera.fov=2*Math.atan(width/(2*dist*camera.aspect))*180/Math.PI
   camera.position.set(x,height+dist*Math.sin(pitch),z+dist*Math.cos(pitch))
   camera.lookAt(x,height,z)
   camera.zoom=1
   camera.updateProjectionMatrix()
   if(fit){
    // Verifica l'ingombro prospettico, inclusi i piedi dei treppiedi.
    set.updateMatrixWorld(true)
    camera.updateMatrixWorld(true)
    const point=new T.Vector3()
    let extent=0
    for(const obj of set.children){
     const a=obj.geometry.attributes.position
     for(let i=0;i<a.count;i++){
      point.fromBufferAttribute(a,i).applyMatrix4(obj.matrixWorld).project(camera)
      extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y))
     }
    }
    camera.zoom=.906/extent
    camera.updateProjectionMatrix()
   }
   scene.fog.near=dist+.45
   scene.fog.far=dist+5
   hemi.intensity=deck?1.38:1.56
   hemi.color.set(deck?0xc0eafa:0xfffaf2)
   hemi.groundColor.set(deck?0x6a6774:0xa0b2c8)
   key.intensity=deck?1.44:2.38
   key.color.set(deck?0xffdfb8:0xffe6c6)
   rim.visible=fill.visible=!deck
   renderer.setSize(w,h)
   renderer.render(scene,camera)
   return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
  const mostBytes=[...modelsInfo].sort((a,b)=>b.bytes-a.bytes).slice(0,3).reduce((n,o)=>n+o.bytes,0)
  return {modelsInfo,calls,triangles,mostBytes}
 })
 console.log(JSON.stringify(report))
 const bags=[['bagRed',-.67,0,.33],['bagBlue',0,-.055,-.11],['bagGreen',.67,.022,-.36]]
 const wardrobe=[['bagRed',-1.11,0,.35],['bagBlue',-.38,.04,.16],['bagGreen',.35,-.05,-.28],['dress',1.14,-.12,-.18]]
 const radio=[['radio',-1.08,.04,.29],['aerial',0,-.18,-.21],['meter',1.035,.04,-.26]]
 const stage=[['mixer',-1.13,.06,.17],['fuses',.025,-.13,-.04],['amp',1.11,.04,-.15]]
 const bar=[['food',-1.015,.01,.3],['bell',.1,-.09,-.22],['ice',1.064,.065,-.3]]
 const sets={
  bagagli:{items:wardrobe,width:3.58,height:.758,pitch:.176,h:886},
  trolley:{items:bags,width:2.19,height:.405,pitch:.211,h:812},
  radio:{items:radio,width:3.62,height:.719,pitch:.208,h:856},
  palco:{items:stage,width:3.95,height:.646,pitch:.363,h:816},
  bar:{items:bar,width:3.45,height:.434,pitch:.399,h:754},
  'trolley-844':{items:bags,width:3.07,height:.43,pitch:.421,h:390,w:844,dist:2.72,deck:true},
 }
 const details={
  bagRed:[.53,.81,.41,.154,808,1024],
  bagBlue:[-.49,.81,.41,.154,808,1024],
  bagGreen:[.52,.81,.41,.154,808,1024],
  dress:[-.27,1.42,.817,.124,996,1350],
  radio:[.36,1.04,.49,.30],
  aerial:[-.46,1.42,.782,.24,996,1270],
  meter:[-.38,1.22,.526,.21],
  mixer:[.15,1.37,.819,.72,1440,842],
  fuses:[-.34,1,.617,.13,878,1210],
  amp:[.235,1.57,.711,.256,1120,1190],
  food:[-.29,1.22,.72,.602,1400,982],
  bell:[.32,.914,.501,.408],
  ice:[.34,1.3,.28,.435,1200,900],
 }
 for(const [key,[yaw,width,height,pitch,w=1050,h=1170]] of Object.entries(details)){
  sets['dettaglio-'+key]={items:[[key,0,0,yaw]],width,height,pitch,w,h,dist:3.4,fit:!['food','mixer'].includes(key)}
 }
 for(const key of ['bagagli','radio','bar','palco'])sets['retro-'+key]={...sets[key],retro:true}
 for(const [name,settings] of Object.entries(sets)){
  if(filter&&!filter.includes(name))continue
  if(!settings.items.every(([n])=>report.modelsInfo.find(o=>o.name==='st_'+n)))continue
  const data=await p.evaluate(s=>window.scatta(s),settings)
  const png=Buffer.from(data,'base64')
  assert(png.length>12000,'Provino vuoto '+name)
  await writeFile(join(out,name+'.png'),png)
  console.log(name)
 }
 if(!filter&&report.modelsInfo.length===13){
  const frames=[]
  for(const key of ['bagagli','radio','palco','bar']){
   frames.push(await p.evaluate(s=>window.scatta(s),{...sets[key],w:960,h:518,fit:true}))
  }
  await tavola(p,'storie.png',frames,960,518)
 }
})
