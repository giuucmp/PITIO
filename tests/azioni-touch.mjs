import {createAct} from '../src/activities.js'
import {solveAct} from './strumenti-gioco.mjs'
const pusher=(p,b)=>p.locator('[data-act="'+b+'"]').tap()
export async function playAct(p,stage,path,shot,record=new Set()){
 const seed=await p.evaluate(()=>qa.state.detail)
 const a=createAct(stage,seed),moves=solveAct(stage,seed,path)
 switch(a.kind){
  case 'pairs':
   if(shot&&!record.has('peek')){
    record.add('peek');await pusher(p,'peek')
    await shot(p,'memoria')
    await p.waitForFunction(()=>!document.querySelector('.acTag.face'))
   }
   for(const n of moves)await pusher(p,'tag'+n)
   break
  case 'grid':
   if(shot&&!record.has('hint')){
    record.add('hint');await pusher(p,'hint');await shot(p,'aiuto')
   }
   for(const n of moves)await pusher(p,'switch'+n)
   break
  case 'choice':await pusher(p,'route'+path);break
  case 'menu':
   for(const order of a.orders){
    for(const n of order.items)await pusher(p,'add'+n)
    if(shot&&!record.has('plate')){record.add('plate');await shot(p,'piatto')}
    await pusher(p,'serve')
   }
   break
  case 'wave':
   for(const channel of a.channels){
    for(const key of ['freq','gain']){
     const slider=p.locator('[data-dial="'+key+'"]')
     const r=await slider.boundingBox()
     await p.touchscreen.tap(Math.round(r.x+8+(r.width-16)*channel[key]/100),Math.round(r.y+r.height/2))
    }
    if(shot&&!record.has('tuned')){record.add('tuned');await shot(p,'segnale')}
    await pusher(p,'tune')
   }
   break
  case 'beat':
   if(!await p.locator('.guided').count())await pusher(p,'guide')
   await pusher(p,'start')
   for(const [index,note] of a.notes.entries()){
    if(shot&&!record.has('soundcheck')&&index===3){record.add('soundcheck');await shot(p,'dal-vivo')}
    await p.locator('[data-act="lane'+note.lane+'"].ready').tap()
   }
   break
 }
}
