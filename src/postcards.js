import * as T from 'three'
import {add,actor} from './graphics.js'
import {shadows} from './video.js'
import {seascape} from './sea.js'
import {icon} from './icons.js'
import {views} from './piazza-views.js'
import './postcards.css'

// Le cinque inquadrature di dettaglio usano i punti di riscontro nel dossier
// della piazza. La foto di gruppo è un premio per chi arriva al mercato.
const shots=[
 {name:'La squadra',id:'squadra',size:[1440,810],pose:[.453,1.57,-5.24,.003,-.062,31.42],crew:true},
 ...Object.entries(views).map(([id,view])=>({id,...view}))
]
export const postcardCount=shots.length
export function postcardUI(n){
 const {name}=shots[n]
 return `<header>
  <button data-do="end" class="return">${icon('back',20)} Risultati</button>
  <div><small>Piazza Brignone</small><h2>Cartoline</h2></div>
  <a id="takePhoto" aria-disabled="true">${icon('download',20)} Salva<span> PNG</span></a>
 </header>
 <figure><img alt="${name} a Lampedusa" id="photo"></figure>
 <nav aria-label="Sfoglia le cartoline">
  <button data-do="card:-1" aria-label="Cartolina precedente">${icon('back')}</button>
  <div aria-live="polite">${name}<span>${n+1}/${shots.length}</span></div>
  <button data-do="card:1" aria-label="Cartolina successiva">${icon('arrow')}</button>
 </nav>`
}

function studio(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,16/9,.051,900)
 const light=shadows(add(scene,new T.DirectionalLight(0xfff6e8,2.1),2.82,13,6.42),19)
 scene.add(light.target)
 const sky=seascape(false)
 scene.add(sky.sky)
 sky.isola.value=sky.day.value=1
 sky.moon.value.set(.235,.385,.96).normalize()
 scene.fog=new T.FogExp2(0xcfdce9,.005)
 const fill=add(scene,new T.HemisphereLight(0xecf5ff,0xd4c4ae,1.84))
 const group=add(scene,new T.Group())
 // Istanti diversi delle animazioni degli stessi attori di gioco. Il
 // sorriso segue il bacio e il telefono è sollevato sotto il viso.
 for(const [id,x,z,yaw,fx,tilt] of [
  ['barbara',-.418,-8.15,.455,12.41,-.135],
  ['miky',.1,-8.39,.175,11.924,.056],
  ['giuseppe',.789,-8.39,-.128,21.13,-.062],
  ['kate',1.322,-8.08,-.32,0,.105]
 ]){
  const model=actor(group,id,x,z,yaw)
  model.pose(2.35,false,fx)
  const head=model.getObjectByName(id+'_testa')
  const chest=model.getObjectByName(id+'_busto')
  head.rotation.set(id==='miky'?-.084:.023,Math.atan2(.453-x,-5.24-z)-yaw-chest.rotation.y,tilt,'YXZ')
 }
 return {
  place(shot){
   const {pose:[x,eye,z,yaw,pitch,fov],size:[w,h],time=2900}=shot
   group.visible=!!shot.crew
   light.target.position.set(.56,0,-12.25)
   // Il gruppo è in piena luce. Le vedute scelgono la direzione che
   // lascia leggibili sia la parte anteriore sia la lunetta posteriore.
   const cloudy=shot.id==='retro'||shot.id==='fontana'
   const direction=shot.id==='orologio'?[-7.6,10.77,-11.286]:shot.crew?[1.1,7.4,15.2]:shot.id==='retro'?[8.5,12,-7.2]:shot.id==='bus'?[13.4,15,-9.6]:
    shot.id==='rosa'?[-12,14,-4.1]:[-5.7,11,14.4]
   sky.moon.value.set(...direction)
   light.position.copy(light.target.position).add(sky.moon.value)
   sky.moon.value.normalize()
   fill.intensity=shot.id==='orologio'?2.31:cloudy?2.36:shot.id==='rosa'?1.64:1.955
   light.intensity=cloudy?2.39:shot.id==='bus'?3.23:2.08
   sky.time.value=time
   camera.position.set(x,eye,z)
   camera.rotation.set(pitch,-yaw,0,'YXZ')
   camera.fov=fov;camera.aspect=w/h;camera.updateProjectionMatrix()
   return {scene,camera,light,mist:.0022}
  }
 }
}

// Esportazione dal WebGL del gioco. Riutilizza la piazza senza duplicare
// le texture. Il fotogramma finisce su un canvas privato, senza HUD o codici.
export function postcardPrinter(renderer,draw,getPlace){
 let deck,activeURL
 function clear(){
  if(activeURL)URL.revokeObjectURL(activeURL)
  activeURL=null
 }
 function expose(n,g,crt){
  clear()
  const image=document.getElementById('photo'),save=document.getElementById('takePhoto')
  if(!image||!save)return
  const shot=shots[n],{size:[w,h]}=shot
  const place=getPlace()
  if(!place)return
  deck??=studio()
  const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio()
  const parent=place.parent
  const frame=deck.place(shot)
  const card=document.createElement('canvas'),foot=116,border=19
  card.width=w+2*border;card.height=h+foot+2*border
  const ctx=card.getContext('2d',{alpha:false})
  ctx.fillStyle='#ffefd2';ctx.fillRect(0,0,card.width,card.height)
  try{
   renderer.setDrawingBufferSize(w,h,1)
   frame.scene.add(place)
   place.userData.animate?.(shot.time||2900,1)
   draw(frame,shot.time||2900,crt*.65)
   ctx.drawImage(renderer.domElement,border,border,w,h)
  }finally{
   parent.add(place)
   place.userData.animate?.(g.s.time,1)
   renderer.setDrawingBufferSize(size.x,size.y,ratio)
  }
  ctx.fillStyle='#0c2036'
  ctx.font='58px Anton, sans-serif'
  ctx.fillText('LAMPEDUSA',border+12,h+border+83)
  ctx.fillStyle='#cd4927'
  ctx.font='700 36px "Barlow Condensed",sans-serif'
  ctx.fillText('PIAZZA BRIGNONE',border+303,h+border+55)
  ctx.fillStyle='#1f4059'
  ctx.font='600 29px Barlow,sans-serif'
  ctx.fillText(shot.name,border+303,h+border+92)
  ctx.textAlign='right'
  ctx.font='42px Anton,sans-serif'
  ctx.fillStyle='#0c2036'
  ctx.fillText('P.I.T.I.O',w+border-16,h+border+56)
  ctx.fillStyle='#cb482a'
  ctx.font='700 28px "Barlow Condensed",sans-serif'
  ctx.fillText(g.score+' PT   /   '+g.s.pieces.length+' DI 15',w+border-16,h+border+92)
  card.toBlob(blob=>{
   if(!blob||!image.isConnected)return
   activeURL=URL.createObjectURL(blob)
   image.src=save.href=activeURL
   save.download='PITIO-Lampedusa-'+shot.id+'.png'
   save.removeAttribute('aria-disabled')
  },'image/png')
 }
 return {expose,clear}
}
