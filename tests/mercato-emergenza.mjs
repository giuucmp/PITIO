import {tour,tap,visible} from './viaggio-edge.mjs'
import {objects} from '../src/world.js'
import {LAMPEDUSA} from '../src/game.js'
import assert from 'node:assert/strict'
await tour('fumio-allerta',async({phone,shot,server})=>{
 const [b,a]=await Promise.all([phone(844,390,false),phone(375,552,false)])
 await tap(b,'online');await tap(b,'host');await visible(b,'.seat.me')
 const room=server.hub.rooms.get(await b.locator('.ticketCode b').innerText())
 const g=room.game
 await tap(a,'online');await a.fill('#invite',room.code);await a.tap('#joinForm button')
 await visible(a,'.seat.me')
 await tap(b,'departGroup');await visible(a,'#film');room.update(60)
 await Promise.all([a,b].map(p=>visible(p,'#hud')))
 const failures=[]
 const cdp=await a.context().newCDPSession(a)
 const h=g.focus('barbara')
 g.s.pieces=Array.from({length:15},(_,i)=>'p'+(1+i))
 g.s.gear=['badge','chiave','scala']
 assert(g.sail())
 room.flush()
 await a.locator('#film').waitFor()
 room.update(6.1)
 await Promise.all([a,b].map(p=>p.locator('#hud:visible').waitFor()))
 server.hub.rooms.delete(room.code)
 const refresh=setInterval(()=>room.refresh(),129)
 const sizes=[[320,454],[375,552],[390,564,47],[320,568],[393,655,47],[390,844,47],[568,249],[667,276],[812,295,44],[844,390,47],[852,393,59],[932,430,59],[1024,768],[768,1024],[1440,900],[320,500],[350,500],[375,520],[375,567],[390,670,47],[412,670,47],[430,760,59],[480,320],[540,270],[520,300],[600,280],[640,260],[640,320],[712,322,35],[740,320,35],[600,600],[600,690]]
 try{
 for(const [client,pass] of [['b2',false],['b1',false],['b3',true]]){
  const {x,z}=objects[client]
  Object.assign(h,{x,z,level:3})
  if(pass){
   Object.assign(g.s.order,{done:true,pass:{id:'b3',hero:'barbara'}})
   g.s.sold=1
  }
  g.stash();room.refresh(true)
  await a.waitForFunction(id=>qa.g.near()?.id===id,client)
  await tap(a,'interact')
  await a.locator('#price').waitFor()
  for(const [stage,heat,vote] of [['regular',0,false],['vote',0,true],['warning',78,false],['both',78,true]]){
   g.focus(h.id);g.s.heat=heat;g.stash();room.refresh()
   await a.locator('#danger').waitFor({state:heat?'visible':'hidden'})
   if(vote){await tap(b,'pause');await tap(b,'pauseGroup');await a.locator('#teamVote:visible').waitFor()}
   for(const [w,h,notch=0] of sizes){
    const insets=!notch?{top:0,bottom:0,left:0,right:0}:w>h?{left:notch,right:notch,top:0,bottom:21}:{top:notch,bottom:34,left:0,right:0}
    await a.setViewportSize({width:w,height:h})
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
    const values=await a.evaluate(async()=>{
      const find=q=>document.querySelector(q),p=find('#overlay .panel')
      p.scrollTop=0
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const rect=q=>find(q)?.getBoundingClientRect()
      const box=p.getBoundingClientRect(),submit=rect('[data-do="trade"]'),price=rect('#price'),out=rect('#offer'),bonus=rect('.fumRequest')
      const layers=['#danger','#teamVote'].filter(q=>find(q)?.offsetWidth>0)
      const collision=layers.filter(q=>{
        const r=rect(q);return Math.round(r.bottom)>Math.round(box.y)
      })
      const x=price.x+price.width/2
      const center=()=>[price,out,submit].map(r=>r.y+r.height/2<=box.bottom&&r.y+r.height/2>=box.top)
      const visible=center()
      p.scrollTop=p.scrollHeight
      const newPrice=rect('#price'),newOut=rect('#offer'),t=rect('[data-do="trade"]')
      const grouped=newPrice.y>=box.top&&newOut.y>=box.top&&t.bottom<=box.bottom+1
      p.scrollTop=0
      return {scroll:p.scrollHeight-p.clientHeight,trade:Math.round(submit.bottom-box.bottom),dial:Math.round(price.bottom-box.bottom),gap:Math.round(price.y-out.bottom),visible,grouped,collision}
    })
    if(values.trade>1||values.collision.length||!values.grouped||values.visible.some(v=>!v))
     failures.push({client,stage,w,h,notch,...values})
    if(stage==='both'&&client==='b1'&&[320,375,390,568,667,812].includes(w))await shot(a,'segnali-'+h)
   }
   if(vote){await tap(a,'voteNo');await a.locator('#teamVote').waitFor({state:'hidden'})}
  }
  await tap(a,'close')
 }
  console.log(12*sizes.length,'scene, anomalie',failures.length)
  for(const f of failures)console.log(f.client,f.stage,f.w,f.h,f.trade,f.collision)
  assert.equal(failures.length,0)
 }finally{clearInterval(refresh);server.hub.rooms.set(room.code,room)}
})

