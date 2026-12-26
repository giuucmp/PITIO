import * as T from 'three'
import {actor,loadModels} from '../../src/graphics.js'
import {cinema} from '../../src/intro.js'
import {video} from '../../src/video.js'
import {mezzoBusto} from './volti.mjs'
import {azione} from './azione.mjs'
import {cameo} from './rex.mjs'
import {artist,faces} from './grafica.mjs'
import {spot,cast,fps} from './copione.mjs'

const source={seduzione:33,termica:8,bitcoin:21,arancina:0,fumio:0,coop:0}
const picture=async (name,frame)=>{
 const image=await fetch('/lancio-fotogramma/'+name+'/'+frame)
 if(!image.ok)throw Error('Manca '+name+' '+frame)
 return createImageBitmap(await image.blob())
}

export async function make({width,height,qr,short}){
 const screen=document.querySelector('canvas')
 screen.width=width;screen.height=height
 const lens=width/height
 const painter=artist(screen,short,qr)
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.setSize(width,height,false)
 const portraits=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 portraits.setClearColor(0,0)
 const side=short?.795:.955
 portraits.setSize(Math.round(side*(short?height*.81:height*1.07)),Math.round(short?height*.81:height*1.07),false)
 const loaded=T.DefaultLoadingManager
 let waiting
 loaded.onStart=()=>{waiting=new Promise(resolve=>loaded.onLoad=resolve)}
 await Promise.all([loadModels(),faces()])
 const view=cinema(),campaign=azione(),punchline=cameo(),draw=video(renderer)
 const players={}
 for(const [id] of cast)players[id]=mezzoBusto(T,actor,id,{background:null,duration:2.33})
 for(let i=1;i<=4;i++)campaign(i,0,lens)
 await waiting
 const game=(shot,t)=>{
  draw(shot,t,.76)
  painter.footage(renderer.domElement)
 }
 return async frame=>{
  const t=frame/fps
  const scene=spot(short,t)
  const {age,duration,type,data,rate}=scene
  painter.setup(t)
  if(type==='intro'||type==='Linosa'||type==='Lampedusa'||type==='pieces'||type==='end'){
   const sec=data+age*rate,mode=type==='pieces'?'intro':type==='end'?'menu':type
   const cam=view(lens,sec+2.6,mode,sec)
   game(cam,t)
  }else if(type==='portrait'){
   const entry=cast.find(e=>e[0]===data)
   const play=age*(data==='kate'?.75:1)+({giuseppe:.12,miky:.16,barbara:.34,kate:-.16})[data]
   const {scene:studio,camera}=players[data].frame(play,side)
   portraits.render(studio,camera)
   painter.portrait(entry,age,portraits.domElement)
  }else if(type==='action'){
   game(campaign(data,age*rate,lens),t)
  }else if(type==='cameo')game(punchline(data+age,lens),t)
  else if(type==='rec'||type==='split'){
   const name=type==='rec'?data:'coop'
   const img=await picture(name,source[name]+Math.round(age*fps))
   if(type==='rec')painter.game(img,scene)
   else painter.split(img)
   img.close()
  }else throw Error('Ripresa assente')
  painter.finish(t,scene)
  return [scene.type,scene.tag,age,duration]
 }
}
