// Quattro finestre Edge e una Room reale. Si prepara la posizione davanti
// alla postazione di ciascuno, poi tutte le azioni passano dal touch e da WS.
import {tour,tap,visible} from './viaggio-edge.mjs'
import {playAct} from './azioni-touch.mjs'
import assert from 'node:assert/strict'
import {episodes,routeFor,storyAt} from '../src/stories.js'

const sizes=[[844,390],[390,844],[568,320],[320,568]]
const ids=[1,0,2,3],at=Date.now(),log=(...a)=>console.log(Math.round((Date.now()-at)/1000)+'s',...a)
await tour('storie-online',async({phone,shot,server})=>{
 const players=await Promise.all(sizes.map(async([w,h])=>{
  const p=await phone(w,h,false)
  p.on('pageerror',err=>log(w,'errore pagina',err.message,err.stack))
  p.setDefaultTimeout(12500)
  return p
 }))
 const [leader,...others]=players
 const parallel=fn=>Promise.all(players.map((p,i)=>fn(p,ids[i],i)))
 let room
 try{
  await tap(leader,'online')
  await tap(leader,'host')
  await visible(leader,'.seat.me')
  room=server.hub.rooms.get(await leader.locator('.ticketCode b').innerText())
  for(const p of others){
   await tap(p,'online')
   await p.fill('#invite',room.code)
   await p.tap('#joinForm button')
   await visible(p,'.seat.me')
  }
  assert.equal(room.members.length,4)
  log('equipaggio pronto')
  await tap(leader,'departGroup')
  await parallel(async p=>visible(p,'#film'))
  if(process.env.STORIE_PROLOGO_BREVE==='1')room.update(60)
  await parallel(async p=>p.locator('#hud:visible').waitFor({timeout:84000}))
  log('entrati')
  await parallel(async (p,id,i)=>{
   assert.equal(room.members[i].hero,episodes[id].hero)
   await tap(p,'phone')
   await tap(p,'stories')
   await tap(p,'episode:'+id)
   await tap(p,'followStory:'+id)
   await visible(p,'#clue[data-do=storyGuide]')
  })
  const g=room.game
  for(let step=0;step<8;step++){
   for(const [i,id] of ids.entries()){
    const a=storyAt(g.s,id)
    assert.equal(a.title,routeFor(id,1)[step].title)
    const p=g.focus(room.members[i].hero),t=a.target
    const nav=g.nav[t.level];let placed=false
    for(const delta of [0,.5,-.5,1.12,-1.12,2,-2.4,Math.PI]){
     const heading=t.yaw+delta
     const x=t.x+Math.sin(heading)*1.48,z=t.z+Math.cos(heading)*1.48
     if(nav.open(x,z)&&nav.clear({x,z},t,.29)){
      Object.assign(p,{x,z,level:t.level,yaw:heading+Math.PI})
      g.s.grace=800
      placed=true
      break
     }
    }
    assert.ok(placed)
   }
   room.refresh(true)
   await parallel(async(p,id)=>{
    await p.waitForFunction(([id,step])=>qa.g.s.stories[id].step===step&&qa.g.storyHint?.ready,[id,step])
    const stage=storyAt(g.s,id)
    await p.evaluate(yaw=>{qa.look.view.yaw=-yaw},stage.target.yaw)
    for(let k=0;k<4;k++){
     // Una modalità già attiva all’inizio non è una risposta alla mano.
     const required=await p.evaluate(stage=>{
      const g=qa.g
      return stage.skill&&!g.player.fx?'power':stage.radar&&!g.s.radar?'radar':stage.light&&!g.s.light?'light':''
     },stage)
     await tap(p,'interact')
     const state=await p.waitForFunction(([id,step,kind])=>{
      const g=qa.g
      if(g.s.stories[id].step>step)return 'next'
      if(qa.state.panel==='puzzle')return 'test'
      if((kind==='power'&&g.player.fx>0)||(kind==='radar'&&g.s.radar)||(kind==='light'&&g.s.light))return 'again'
     },[id,step,required])
     if(await state.jsonValue()!=='again')break
    }
    if(stage.kind!=='stop')await visible(p,'.acFrame')
    if([0,1,4,7].includes(step))await shot(p,episodes[id].hero+'-'+step)
   })
   const count=ids.filter(id=>routeFor(id,1)[step].kind!=='stop').length
   assert.equal(g.locks.size,count)
   if(!step){
    log('quattro prove aperte')
    // Un controllo può rinunciare senza chiudere la sessione dei compagni.
    await leader.locator('[data-act=quit]').tap()
    await leader.waitForFunction(()=>!qa.g.player.busy)
    assert.equal(g.locks.size,3)
    await tap(leader,'interact')
    await visible(leader,'.acFrame')
    assert.equal(g.locks.size,4)
   }
   await parallel(async(p,id)=>{
    const a=routeFor(id,1)[step]
    if(a.kind!=='stop')await playAct(p,a,1)
    await p.waitForFunction(([id,step])=>qa.g.s.stories[id].step===step+1,[id,step])
   })
   await parallel(async p=>{
    await p.waitForFunction(step=>qa.g.s.stories.every(d=>d.step===step+1),step)
    assert.deepEqual(await p.evaluate(()=>qa.g.s.stories),g.s.stories)
   })
   assert.equal(g.locks.size,0)
   log('tappa',step+1,'punti',g.s.bonus)
  }
  await parallel(async (p,id)=>{
   await tap(p,'phone')
   await tap(p,'stories')
   await visible(p,'.stThreads')
   await p.evaluate(()=>Promise.all([...document.querySelectorAll('.stFace img')].map(img=>img.decode())))
   await shot(p,episodes[id].hero+'-esito')
   const state=await p.evaluate(()=>({prize:qa.g.s.bonus,journal:qa.g.s.stories,antenna:qa.g.antenna,hidden:qa.g.storyHint}))
   assert.equal(state.prize,540)
   assert.equal(state.hidden,null)
   assert.ok(state.antenna&&state.journal.every(r=>r.swift))
  })
  log('Tutte le storie sui quattro schermi. Nessuna prenotazione residua.')
 }catch(err){
  if(room)log('fine prova',room.mode,room.game.s.stories)
  await parallel(async (p,id)=>{
   log(id,await p.evaluate(()=>({panel:qa.state.panel,busy:qa.g.player.busy,access:qa.g.storyHint?.title,story:qa.g.trackedStory,text:document.querySelector('.acText')?.textContent})))
   await shot(p,'errore-'+id)
  })
  throw err
 }
})
