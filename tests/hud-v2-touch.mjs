// Vite su 127.0.0.1:5279. Eventi touch reali in Edge senza modificare la partita.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
const url='http://127.0.0.1:5279/',out='output/hud-v2'
const b=await chromium.launch({channel:'msedge',headless:true})
const measures=[],errors=[]
await mkdir(out,{recursive:true})
try{
 const p=await b.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2})
 p.on('pageerror',e=>errors.push(e.message))
 const c=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5279\/\?/,()=>{})
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <canvas id="screen"></canvas><div id="hud"></div><div id="host" hidden></div>`}))
 await p.goto(url)
 await p.evaluate(async()=>{
  await import('/src/style.css')
  const {hud,radar,$,markerColor,chartScale}=await import('/src/hud.js')
  const {chartMarkup,bindChart}=await import('/src/chart.js')
  const {Game,LINOSA}=await import('/src/game.js'),{levels,objects}=await import('/src/world.js')
  const g=new Game(levels),ui=hud(),draw=()=>ui.update(g,{yaw:0})
  g.hints=false
  g.s.radar=true
  const story={title:'Apri la valigia',detail:'Cerca la targhetta di ottone.',icon:'bag',target:{level:0,x:5,z:3},ready:false}
  g.trackedStory=0
  Object.defineProperty(g,'storyHint',{value:story,writable:true})
  const base=g.player
  window.stick=()=>({...ui.input(),transform:$('#joy b').style.transform})
  window.useSneak=()=>{ui.toggle();draw()}
  window.startAgain=()=>{ui.reset();draw()}
  window.hold=value=>{g.player.held=value;draw()}
  window.mutations=()=>{
   g.s.hidden=false
   draw()
   const observer=new MutationObserver(()=>{})
   observer.observe($('#hud'),{attributes:true,childList:true,subtree:true})
   for(let i=0;i<15;i++)draw()
   const mutations=observer.takeRecords().map(m=>[m.target.id,m.attributeName])
   observer.disconnect()
   return mutations
  }
  window.scout=()=>{
   const game=new Game(levels),s=game.s
   s.enemies=[]
   game.scout('miky')
   ui.update(game,{yaw:0})
   const active=$('#crewTask')?.textContent
   for(let j=0;j<600&&!s.pieces.length;j++)game.tick(.1)
   ui.update(game,{yaw:0})
   const idle=$('#crewTask')?.hidden
   const mine=$('#who .heroName small').textContent
   game.call('miky')
   ui.update(game,{yaw:0})
   return {active,idle,mine,his:$('#who .heroName small').textContent,total:$('#who .loot b').textContent.trim()}
  }
  window.pulse=()=>{
   const before=[base.x,base.z]
   g.s.hidden=true
   g.tick(.25,ui.input())
   return {still:g.s.hidden,dx:base.x-before[0],dz:base.z-before[1]}
  }
  window.routeCheck=(x,z,index,mini=true)=>{
   g.s.hidden=false
   g.storyHint=x==null?null:story
   Object.assign(story.target,{x,z})
   draw()
   let canvas=$('#sonar canvas')
   if(!mini){
    $('#host').innerHTML=chartMarkup(index,index===base.level)
    canvas=$('#chart')
    bindChart(canvas,g,index)
    radar(canvas,g,false,index)
   }
   const w=canvas.width,h=canvas.height,k=mini?w/31:chartScale(w,h,levels[index])
   const px=canvas.getContext('2d').getImageData(0,0,w,h).data
   const color=parseInt(markerColor.story.slice(1),16)
   let n=0,sx=0,sy=0
   for(let j=0;j<px.length;j+=4){
    if(((px[j]<<16)+(px[j+1]<<8)+px[j+2])!==color)continue
    sx+=(j/4)%w+.5;sy+=Math.floor(j/4/w)+.5;n++
   }
   return {n,x:sx/n,y:sy/n,x0:w/2+(x-(mini?base.x:0))*k,y0:h/2+(z-(mini?base.z:0))*k,
    key:!mini&&$('.chartKey').textContent.includes('Storia')}
  }
  window.actions=()=>{
   const read=()=>{draw();return {prompt:$('#prompt').textContent,hand:$('.interact').getAttribute('aria-label'),
    act:$('#clue').dataset.do,pinned:$('#clue').classList.contains('pinned'),clue:$('#clueText b').textContent,
    expanded:$('#clue').getAttribute('aria-expanded'),icon:$('#clueText path').getAttribute('d')}}
   g.storyHint=story;story.ready=true;story.title='Apri <i>la valigia</i>'
   const on=read()
   g.s.hidden=true
   const hidden=read()
   g.s.hidden=false;g.player.held=12
   const held=read()
   g.player.held=0;g.trackedTurn=g.s.turn;g.storyHint=null
   const off=read()
   return {on,off,hidden,held}
  }
  window.checkAntenna=()=>{
   const game=new Game(levels),s=game.s,canvas=document.createElement('canvas')
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   Object.defineProperty(game,'antenna',{value:true,writable:true})
   s.enemies=[]
   function visible({id='p1',distance=10,hero='kate',mini=false,enabled=true,on=true,other=false,after=false,taken=false,thermal=false}){
    canvas.width=mini?236:900;canvas.height=mini?162:228
    const item=objects[id],{width:w,height:h}=canvas,k=mini?w/31:chartScale(w,h,levels[item.level])
    game.antenna=enabled
    s.time=after?LINOSA:0;s.radar=on;s.active=hero;s.pieces=taken?[id]:[]
    for(const h of s.heroes)h.level=2
    Object.assign(game.player,{x:item.x-distance,z:item.z,level:other?1:0,fx:thermal?10:0})
    radar(canvas,game,mini,item.level)
    const x=w/2+(mini?distance:item.x)*k,y=h/2+(mini?0:item.z)*k
    const pixels=ctx.getImageData(Math.round(x)-6,Math.round(y)-6,12,12).data
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]===255&&pixels[i+1]===125&&pixels[i+2]===67)return true
    return false
   }
   return [true,false].flatMap(mini=>[
    ...s.heroes.map(h=>visible({mini,hero:h.id})),
    visible({mini,distance:10.01}),visible({mini,distance:9.99}),visible({mini,on:false}),
    visible({mini,other:true}),visible({mini,enabled:false}),visible({mini,taken:true}),
    visible({mini,id:'p11'}),visible({mini,id:'p11',after:true}),
    visible({mini,hero:'giuseppe',enabled:false,thermal:true,distance:12,on:false})
   ])
  }
  draw()
  await document.fonts.ready
 })
 // Edge può accorpare più pointermove nel medesimo fotogramma.
 const input=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(window.stick())))))
 const released=async()=>{
  const {x,z,transform}=await input()
  assert.deepEqual([x,z,transform],[0,0,'none'])
 }
 for(const [width,height] of [[320,460],[320,568],[568,249],[568,284],[390,844],[844,390],[1024,768]]){
  await p.setViewportSize({width,height})
  const pad=await p.locator('#joy').boundingBox()
  const at=(x,z,id=0)=>({x:pad.x+pad.width*(.5+x),y:pad.y+pad.height*(.5+z),id})
  await touch('touchStart',at(0,0))
  const speeds=[]
  for(const d of [0,.03,.10,.15,.2,.26,.31,.4,.75]){
   await touch('touchMove',at(d,0))
   const {x,z}=await input()
   assert.ok(Math.abs(z)<.002,'deriva verticale '+z)
   speeds.push(+x.toFixed(3))
   if(d===.03)assert.deepEqual(await p.evaluate(()=>window.pulse()),{still:true,dx:0,dz:0},'microspostamento a riposo')
  }
  assert.equal(speeds[1],0)
  assert.ok(speeds[2]>.06&&speeds[2]<.25)
  assert.ok(speeds[3]>.22&&speeds[3]<.45)
  assert.ok(speeds[4]>.43&&speeds[4]<.69)
  assert.ok(speeds[6]>.99&&speeds[8]===1)
  assert.deepEqual([...speeds].sort((a,b)=>a-b),speeds)
  await touch('touchMove',at(.3,-.3))
  const diag=await input()
  assert.ok(Math.abs(Math.hypot(diag.x,diag.z)-1)<1e-5&&Math.abs(diag.x+diag.z)<.002)
  await touch('touchStart',at(.3,-.3),at(-.18,0,1))
  assert.ok((await input()).x>.69,'il secondo dito ha spostato lo stick')
  await touch('touchCancel')
  await released()
  await p.keyboard.down('w')
  await touch('touchStart',at(.31,0))
  await touch('touchEnd')
  assert.equal((await input()).z,-1,'il rilascio del pollice ha annullato la tastiera')
  await p.keyboard.up('w')
  await released()
  await touch('touchStart',at(0,-.35))
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await released()
  await touch('touchEnd')
  await touch('touchStart',at(.32,0))
  await p.evaluate(()=>window.hold(12))
  await released()
  await p.evaluate(()=>window.hold(0))
  await touch('touchMove',at(.37,0))
  await released()
  await touch('touchEnd')
  await p.evaluate(()=>window.useSneak())
  assert.equal((await input()).sneak,true)
  await touch('touchStart',at(.28,0))
  await p.evaluate(()=>window.startAgain())
  await released()
  assert.equal((await input()).sneak,false)
  assert.equal(await p.locator('.sneak').getAttribute('aria-pressed'),'false')
  await touch('touchEnd')
  await touch('touchStart',at(.32,0))
  await p.setViewportSize({width:height,height:width})
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await released()
  await touch('touchEnd')
  measures.push({width,height,pad:pad.width,speeds})
 }
 const mutations=await p.evaluate(()=>window.mutations())
 assert.equal(mutations.length,0,'HUD fermo con scritture ridondanti '+JSON.stringify(mutations.slice(0,8)))
 const mark=(x,z,index=0,mini=true)=>p.evaluate(args=>window.routeCheck(...args),[x,z,index,mini])
 for(const mini of [true,false]){
  const m=await mark(5,3,0,mini)
  assert.ok(m.n>50&&Math.abs(m.x-m.x0)<1&&Math.abs(m.y-m.y0)<1,'rombo non centrato '+JSON.stringify(m))
  assert.equal(m.key,!mini)
  assert.equal((await mark(null,null,0,mini)).n,0)
 }
 const edge=await mark(48,6)
 assert.ok(edge.n>50&&edge.x>210&&edge.x<232&&edge.y>81&&edge.y<110)
 const elsewhere=await mark(5,3,1,false)
 assert.equal(elsewhere.n,0)
 assert.equal(elsewhere.key,false)
 const {on,off,hidden,held}=await p.evaluate(()=>window.actions())
 assert.equal(on.act,'storyGuide')
 assert.equal(on.expanded,'true')
 assert.ok(!on.pinned)
 assert.equal(on.prompt,'Storia · Apri <i>la valigia</i>')
 assert.equal(on.hand,on.prompt)
 assert.equal(on.clue,'Apri <i>la valigia</i>')
 assert.equal(hidden.prompt,'Esci dal riparo')
 assert.equal(held.prompt,'Chiedi soccorso')
 assert.ok(off.pinned)
 for(const state of [off,hidden,held])assert.equal(state.act,undefined)
 const wanted=[true,true,true,true,false,true,false,false,false,false,false,true,true]
 assert.deepEqual(await p.evaluate(()=>window.checkAntenna()),[...wanted,...wanted],'portata antenna su radar e mappa')
 assert.deepEqual(await p.evaluate(()=>window.scout()),{active:'Miky cerca',idle:true,mine:'Tu · 0 pz',his:'Tu · 1 pz',total:'1/15'})
 assert.deepEqual(errors,[])
 console.log('Edge • direzione, secondo dito, rilascio, tastiera, rotazione, radar, mappa e azioni OK',measures)
 await writeFile(out+'/stick.json',JSON.stringify(measures,null,2))
}finally{await b.close()}
