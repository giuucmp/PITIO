import {tour} from './viaggio-edge.mjs'
import {routeFor} from '../src/stories.js'
import {objects} from '../src/world.js'
const tag=process.argv[2]||'spalla'
if(!/^[a-z0-9-]+$/.test(tag))throw Error('Nome cartella non valido')
const ordered=[
 ['cabina','hub',1.45,0,.175],['salottino','p1',1.57,-1.34,.235],['valigia',0,1.66,0,.22,1],
 ['tenda',0,1.73,.59,.22,3],['microfono',0,1.32,-1.16,.19,4],
 ['radio',1,1.61,.91,.24,0],['palco',2,1.45,1.4,.15,0],['arancine',3,1.56,-1.33,.26,0],
 ['buio','p2',1.4,Math.PI,.235],['plancia','p15',1.51,-.78,.21],['esca','p8',1.49,-1.65,.23],
 ['fotogramma','a1',1.32,.23,.09],['stiva','p7',1.57,-.56,.23],['frigo',3,1.44,-2.61,.215,3]
]
await tour(tag,async({phone,shot})=>{
 const p=await phone()
 for(const [w,h] of [[844,390],[390,844]]){
  await p.setViewportSize({width:w,height:h})
  for(const [label,which,distance,angle,pitch,step] of ordered){
   const story=Number.isInteger(which)
   const obj=story?routeFor(which,1)[step].target:objects[which]
   const summary=await p.evaluate(({label,distance,angle,pitch,story,which,obj,step})=>{
    const g=qa.g
    const s=g.s
    g.trackedStory=story?which:null
    if(story)s.stories[which]={step,path:1}
    const nav=g.nav[obj.level]
    let x,z,aim
    for(const delta of [0,.5,-.5,1.12,-1.12,2,-2.4,Math.PI]){
     aim=delta+angle
     x=obj.x+distance*Math.sin(aim);z=obj.z+distance*Math.cos(aim)
     if(nav.open(x,z)&&nav.clear({x,z},obj,.28))break
    }
    g.regroup(obj.level,x,z)
    g.player.yaw=aim+Math.PI
    Object.assign(qa.look.view,{yaw:-aim,pitch})
    Object.assign(s,{briefed:true,light:['stiva','frigo','buio'].includes(label),time:label==='plancia'?2630:85,grace:20})
    s.heroes.slice(1).forEach(h=>{h.x=x;h.z=z;h.mission=null;h.change=0})
    return {ok:nav.open(x,z),ready:story?g.storyHint?.ready:g.near()?.id===which}
   },{label,distance,angle,pitch,story,which,obj,step})
   await p.waitForTimeout(620)
   if(!summary.ok||!summary.ready)console.log(label,summary)
   await shot(p,label)
  }
 }
})
