import * as T from 'three'
import {add,canvasTexture,glow} from './graphics.js'
import {names} from './world.js'

const shades={giuseppe:'#64efde',barbara:'#ff9d67',kate:'#efb4ff',miky:'#a3caff'}
const {sin,cos,PI}=Math
function label(scene,text,color,urgent=false){
 const map=canvasTexture(224,56,ctx=>{
  ctx.fillStyle='#06132cec'
  ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(224,0);ctx.lineTo(218,48);ctx.lineTo(124,48)
  ctx.lineTo(112,56);ctx.lineTo(100,48);ctx.lineTo(0,48);ctx.fill()
  ctx.fillStyle=color;ctx.fillRect(6,0,218,5)
  ctx.font='bold 33px "Barlow Condensed",sans-serif';ctx.textAlign='center'
  ctx.fillText(text.toUpperCase(),112,37,202)
 })
 const sprite=add(scene,new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false})))
 sprite.visible=false
 sprite.userData.urgent=urgent
 return sprite
}
function display(sprite,spot,y,camera){
 sprite.center.set(.5,.5)
 sprite.position.set(spot.x,y,spot.z)
 const distance=camera.position.distanceTo(sprite.position)
 const scale=distance*Math.tan(camera.fov*PI/360)
 const h=Math.min(.59,(camera.aspect>=1?.092:.051)*scale)
 sprite.scale.set(4*h,h,1)
 sprite.visible=distance>1.3&&distance<31
 sprite.material.opacity=Math.min(1,(31-distance)*.19)
}
export function partyMarkers(scene){
 const roster={},position=new T.Vector3(),vector=new T.Vector3()
 const labels=[]
 const signal=label(scene,'Qui','#fff380')
 const request=label(scene,'Aiuto','#ffb96a',true)
 const danger=label(scene,'Pericolo','#ff8470',true)
 const ring=add(scene,new T.Mesh(new T.RingGeometry(.62,.705,32),
  new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})))
 ring.rotation.x=-PI/2
 ring.visible=false
 let game,camera,clock
 function frame(g,view,t,photo=false){
  game=g;camera=view;clock=t
  labels.length=0
  for(const thing of Object.values(roster))thing.base.visible=thing.help.visible=thing.flash.visible=thing.cone.visible=false
  signal.visible=request.visible=danger.visible=ring.visible=false
  const p=g.ping
  // In piazza il cliente ha già nome, richiesta e biglietto in mano.
  if(photo||!p||p.buyer||p.expires<=t||p.level!==g.player.level)return
  const mark=p.kind==='here'?signal:p.kind==='danger'?danger:request
  display(mark,p,1.56+.07*cos(t*4),view)
  if(mark.visible)labels.push(mark)
  const k=t%1
  ring.position.set(p.x,.07,p.z);ring.scale.setScalar(.6+k)
  ring.material.color.set(p.kind==='danger'?0xff5634:0xffe682)
  ring.material.opacity=1-k;ring.visible=true
 }
 function prepare(h){
  const base=label(scene,names[h.id],shades[h.id])
  const help=label(scene,'+ '+names[h.id],'#ff9271',true)
  const flash=glow(scene,0,0,0,0xffe5ad,.45)
  const cone=add(scene,new T.Mesh(new T.ConeGeometry(.235,1,16,1,true).translate(0,-.5,0).rotateX(-PI/2),
   new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(1.,.88,.69,.048*v.y*smoothstep(.0,.32,1.-v.y));}'})))
  base.visible=help.visible=flash.visible=cone.visible=false
  return {base,help,flash,cone}
 }
 function hero(a,h){
  if(!game.net||!a.visible||h===game.player||!game.occupied(h.id))return
  const {base,help,flash,cone}=roster[h.id]??=prepare(h)
  const far=Math.hypot(game.player.x-h.x,game.player.z-h.z)>1.05
  if(far&&!h.fx||h.held){
   const mark=h.held?help:base
   display(mark,h,2.09-(h.sneak?.18:0)+.022*sin(clock*2),camera)
   if(mark.visible)labels.push(mark)
  }
  if(!h.light||h.hidden||h.held||h.fx)return
  const heading=a.rotation.y,pitch=h.pitch??.17
  const x=sin(heading),z=cos(heading)
  const arm=a.getObjectByName(h.id+'_avambraccioR')
  if(arm){
   arm.localToWorld(position.set(0,-.235,.018))
  }else position.set(h.x+.35*x,1.32,h.z+.35*z)
  flash.position.copy(position)
  flash.visible=far
  const nav=game.nav[h.level]
  let length=0
  for(let n=.55;n<=6;n+=.55){
   if(!nav.clear(h,{x:h.x+n*x,z:h.z+n*z}))break
   length=n
  }
  if(length<1.1)return
  length-=.45
  cone.position.copy(position)
  cone.quaternion.setFromUnitVectors(vector.set(0,0,1),new T.Vector3(x,-Math.tan(pitch),z).normalize())
  cone.scale.setScalar(length)
  cone.visible=far
 }
 return {frame,hero,labels}
}
