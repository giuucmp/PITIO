import {tour} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
import {episodes,routeFor} from '../src/stories.js'
const steps=episodes.map((e,id)=>{
 const route=routeFor(id,1)
 return [0,1,route.findIndex(a=>a.skill===e.hero),route.length]
})
await tour('vocali-compatti',async({phone,shot})=>{
 let failures=[]
 const a=await phone(390,844)
 const cdp=await a.context().newCDPSession(a)
 await a.evaluate(()=>qa.mode('game'))
 for(const [w,h,notch=0] of [[320,454],[375,552],[390,564,47],[320,568],[393,655,47],[390,844,47],[568,249],[667,276],[812,295,44],[844,390,47],[852,393,59],[932,430,59],[1440,900]]){
  await a.setViewportSize({width:w,height:h})
  const insets=!notch?{top:0,bottom:0,left:0,right:0}:w>h?{left:notch,right:notch,top:0,bottom:21}:{top:notch,bottom:34,left:0,right:0}
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
  const data=await a.evaluate(steps=>{
   const out=[]
   for(const [id,path] of steps.entries()){
    for(const [idx,step] of path.entries()){
     qa.g.s.stories[id]={step,path:1,by:'giuseppe'}
     qa.open('episode',id)
     const panel=document.querySelector('#overlay .panel'),voice=panel.querySelector('.voiceNote'),cta=panel.querySelector('.stGo .yes')
     if(!voice||!cta){out.push({id,step,bad:true});continue}
     const r=voice.getBoundingClientRect(),box=panel.getBoundingClientRect(),go=cta.getBoundingClientRect()
     const on=!!voice.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
     out.push({id,step,on,scroll:panel.scrollHeight-panel.clientHeight,width:panel.scrollWidth-panel.clientWidth,cta:Math.round(go.bottom-box.bottom),size:Math.min(r.width,r.height)})
    }
   }
   return out
  },steps)
  const max=k=>Math.max(...data.map(x=>x[k]))
  console.log(w,h,JSON.stringify({noPlay:data.filter(x=>x.bad||!x.on).map(x=>[x.id,x.step]),hidden:data.filter(x=>x.cta>4).length,size:Math.min(...data.map(x=>x.size)),scroll:max('scroll'),width:max('width'),cta:max('cta')}))
  if(data.some(x=>x.bad||!x.on||x.cta>1||x.width>1||x.size<40)){
    failures.push({w,h,data:data.filter(x=>x.bad||!x.on||x.cta>1||x.width>1||x.size<40)})
    const row=data.sort((a,b)=>b.cta-a.cta)[0]
    await a.evaluate(({id,step})=>{qa.g.s.stories[id]={step,path:1,by:'giuseppe'};qa.open('episode',id)},row)
    await shot(a,'memo-'+h)
  }
 }
 assert.deepEqual(failures,[])
})
