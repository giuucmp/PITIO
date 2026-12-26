import {tour,tap,visible} from './viaggio-edge.mjs'
import {routeFor,episodes} from '../src/stories.js'
import {playAct} from './azioni-touch.mjs'
import assert from 'node:assert/strict'
const sizes=[[320,568],[360,780],[390,844],[412,916],[568,320],[667,375],[780,360],[844,390],[932,430],[1024,768],[768,1024],[1440,900]]
const focus=process.env.CONTROLLO==='solo'
const play=process.env.CONTROLLO!=='schermi',visual=process.env.CONTROLLO!=='percorso'
const fails=[],record=new Set(),props=new Set()
const pusher=(p,b)=>p.locator('[data-act="'+b+'"]').tap()
async function measure(p,shot,label){
 for(const [width,height] of sizes){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(72)
  const errors=await p.evaluate(()=>{
   const errors=[],frame=document.querySelector('.acFrame')
   if(!frame)return ['prova sparita']
   if(frame.scrollWidth-frame.clientWidth>1)errors.push('troppo largo '+(frame.scrollWidth-frame.clientWidth))
   if(frame.scrollHeight-frame.clientHeight>2)errors.push('troppo alto '+(frame.scrollHeight-frame.clientHeight))
   const boxes=[]
   for(const e of frame.querySelectorAll('button,input')){
    const r=e.getBoundingClientRect()
    if(!r.width||!r.height)continue
    const id=e.dataset.act||e.dataset.dial
    if(r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1)errors.push('fuori '+id)
    const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    if(!center||!e.contains(center))errors.push('coperto '+id)
    for(const [b,j] of boxes)if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>3&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>3)errors.push('tocchi '+id+'/'+j)
    if(r.height<38||r.width<38)errors.push('tasto piccolo '+id+':'+r.width+'×'+r.height)
    boxes.push([r,id])
   }
   return errors
  })
  if(errors.length){fails.push([label,width,height,errors]);console.log('RIVEDERE',label,width,height,errors.join(' '))}
  if([844,390,568,320].includes(width)||errors.length)await shot(p,label)
 }
 await p.setViewportSize({width:844,height:390})
}
await tour(process.env.PITIO_OUT||'attivita',async({phone,shot,errors})=>{
 const p=await phone()
 p.on('pageerror',err=>console.error('ERRORE',err.message,err.stack))
 const ids=process.env.STORIA!=null?[+process.env.STORIA]:[0,1,2,3]
 for(const id of ids){
  const paths=focus?[1]:[1,0]
  for(const path of paths){
   const route=routeFor(id,path)
   await p.evaluate(id=>{qa.state.game=new qa.Game(qa.levels);qa.mode('game');qa.g.trackedStory=id},id)
   for(const [step,a] of route.entries()){
    const name=episodes[id].hero+'-'+path+'-'+step
    if(focus&&record.has(a.kind)&&a.difficulty!==2)continue
    if(!play&&record.has(a.kind)&&a.difficulty!==2)continue
    const target=a.target
    const info=await p.evaluate(({target,id,path,step,stub})=>{
     const g=qa.g
     if(stub)g.s.stories[id]={step,path}
     const p=g.player,nav=g.nav[target.level]
     const angle=target.yaw
     for(const a of [angle,angle-.5,angle+.5,angle-.9,angle+.9,0,Math.PI,1.57,-1.57]){
      const x=target.x+Math.sin(a)*1.62,z=target.z+Math.cos(a)*1.62
      if(nav.open(x,z)&&nav.clear({x,z},target,.29)){
       g.regroup(target.level,x,z);g.s.grace=550
       p.yaw=a+Math.PI
       qa.look.view.yaw=-a;qa.look.view.pitch=.28
       break
      }
     }
     return {hint:g.storyHint,actor:{x:p.x,z:p.z,level:p.level}}
    },{target,id,path,step,stub:!play||focus})
    if(!info.hint?.ready)throw Error('Non si raggiunge '+name+' '+JSON.stringify(info))
    await p.waitForTimeout(190)
    if(visual&&!props.has(target.asset)){props.add(target.asset);await shot(p,'3d-'+target.asset)}
    console.log(name,a.title,a.kind)
    for(let i=0;i<4;i++){
     await tap(p,'interact')
     const {panel,count}=await p.evaluate(id=>({panel:qa.state.panel,count:qa.g.s.stories[id].step}),id)
     if(count!==step||panel==='puzzle')break
    }
    if(a.kind!=='stop'){
     await visible(p,'.acFrame')
     const seen=record.has(a.kind)
     if(visual&&(!seen||a.difficulty===2&&!record.has(a.kind+'2'))){
      await measure(p,shot,a.kind+(seen?'2':''))
      record.add(a.kind+(seen?'2':''))
     }
     if(!play){await pusher(p,'quit');continue}
     await playAct(p,a,path,visual?shot:null,record)
    }
    await p.waitForFunction(({id,step})=>qa.g.s.stories[id].step===step+1,{id,step})
    if(step===route.length-1){
     assert.equal(await p.evaluate(()=>qa.state.panel),'episode')
     if(visual)await shot(p,'esito-'+id)
     await tap(p,'stories')
     await tap(p,'phone')
     await tap(p,'close')
    }
   }
  }
 }
 console.log('Inventario',props.size,'modelli,',record.size,'stati,',fails.length,'difetti',JSON.stringify(errors))
 assert.deepEqual(fails,[])
})
