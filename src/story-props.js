import * as T from 'three'
import {add,models,prop,shadow,canvasTexture} from './graphics.js'
import {storyAt,isStory} from './stories.js'
import {markerSize} from './deposits.js'

// Un solo segnale diegetico alla volta. I simboli della storia appaiono
// quando il giocatore decide di seguire il messaggio sul telefono.
function routeMarker(){
 const map=canvasTexture(128,144,ctx=>{
  ctx.lineWidth=7;ctx.lineJoin='round'
  ctx.beginPath();ctx.moveTo(64,5);ctx.lineTo(120,60);ctx.lineTo(64,116);ctx.lineTo(8,60);ctx.closePath()
  ctx.fillStyle='#061d2ce3';ctx.fill();ctx.strokeStyle='#72ffdc';ctx.stroke()
  ctx.lineWidth=8;ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(46,119);ctx.lineTo(64,136);ctx.lineTo(82,119);ctx.stroke()
  ctx.fillStyle='#fff9ce'
  ctx.beginPath();ctx.roundRect(35,40,58,39,9);ctx.moveTo(46,72);ctx.lineTo(46,91);ctx.lineTo(65,73);ctx.closePath();ctx.fill()
  ctx.fillStyle='#102236'
  for(const x of [49,64,79]){ctx.beginPath();ctx.arc(x,60,4.2,0,Math.PI*2);ctx.fill()}
 })
 return new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
}

export function storyProps(scene,lighting){
 const root=add(scene,new T.Group()),marker=add(root,routeMarker())
 const mesh=new T.RingGeometry(.69,.725,40)
 const foot=add(root,new T.Mesh(mesh,new T.MeshBasicMaterial({color:0x5ff2cc,transparent:true,depthWrite:false})),0,.045,0)
 foot.rotation.x=-Math.PI*.5
 const stock=new Map()
 let selected
 function prepare(asset){
  const g=new T.Group()
  add(root,g)
  const model=prop(g,asset)
  model.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}})
  const box=new T.Box3().setFromObject(model)
  g.userData.top=box.max.y
  shadow(g,0,0,.61,.41)
  lighting.shade(g)
  stock.set(asset,g)
  return g
 }
 return function update(game,camera,front,t,photo,gag){
  root.visible=false
  const {s,player:p,trackedStory:id}=game
  if(s.phase!=='ship'||!isStory(id)||gag)return
  const a=storyAt(s,id)
  if(!a||a.target.level!==p.level)return
  const {x,z,asset,yaw}=a.target
  const d=Math.hypot(p.x-x,p.z-z)
  if(d>45)return
  if(selected)selected.visible=false
  selected=stock.get(asset)||(models[asset]&&prepare(asset))
  root.visible=true
  root.position.set(x,0,z)
  let height=1.48
  if(selected){
   height=selected.userData.top+.38
   selected.rotation.y=yaw
   const gap=Math.hypot(camera.position.x-x,camera.position.z-z)
   // Quando si stringe la visuale a ridosso di un muro, evita di infilare
   // il telefono nella custodia o nell’amplificatore.
   selected.visible=gap>.5||camera.position.y>height
  }
  foot.visible=marker.visible=!photo
  if(photo)return
  foot.material.opacity=.53+.19*Math.sin(t*4)
  marker.position.y=height+.075*Math.cos(t*2.7)
  const size=markerSize(camera,front,x,marker.position.y,z,Math.min(.85,.38+.045*d),d<2)
  marker.scale.set(size,size*1.125,1)
  marker.visible=size>0
  marker.material.depthTest=d>1.91;marker.renderOrder=d>1.91?0:6
  return marker
 }
}
