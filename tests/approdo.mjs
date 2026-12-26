// Traversata da solo con scalo finale a freddo, registrazione degli intervalli
// tra due fotogrammi durante l'arrivo e la restituzione dei comandi.
import {tour,visible} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
import {LAMPEDUSA} from '../src/game.js'
const tag=process.env.PITIO_OUT||'approdo',suite=+(process.env.PITIO_PLAYERS||1)
const strict=process.env.PITIO_DIAG!=='1'
await tour(tag,async({phone,shot})=>{
 const screens=await Promise.all(Array.from({length:suite},(_,k)=>phone(k%2?390:844,k%2?844:390)))
 if(process.env.PITIO_PONTI==='1'){
  for(const idx of [1,2,0])await Promise.all(screens.map(p=>p.evaluate(level=>{
   qa.g.regroup(level)
   return new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  },idx)))
 }
 await Promise.all(screens.map(p=>p.waitForTimeout(280)))
 const audit=await Promise.all(screens.map(async(p,index)=>{
  const samples=await p.evaluate(stop=>new Promise(resolve=>{
   const g=qa.g
   const readings=[]
   let start,prev
   const observe=()=>{
    const now=performance.now()
    if(!start){
     start=now
     g.s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1))
     g.s.time=stop
     g.arrive()
     qa.events()
    }
    const e=(now-start)/1000
    readings.push({e,ms:prev?+(now-prev).toFixed(1):0,mode:qa.state.mode,phase:g.s.phase,area:g.player.level})
    prev=now
    if(e<6.85)return requestAnimationFrame(observe)
    resolve(readings)
   }
   requestAnimationFrame(observe)
  }),LAMPEDUSA)
  assert.ok(samples.every(x=>x.phase==='market'&&x.area===3))
  const game=samples.findIndex(x=>x.mode==='game')
  assert.ok(game>0)
  assert.ok(samples.slice(0,game).every(x=>x.mode==='Lampedusa'))
  await visible(p,'#hud')
  await shot(p,'piazza-'+index)
  const worst=xs=>xs.reduce((hi,v)=>v.ms>hi.ms?v:hi,xs[0])
  const peak=xs=>{let {e,ms}=worst(xs);return [+e.toFixed(2),ms]}
  const result={index,frames:samples.length,attesa:peak(samples.slice(3,game-2)),comandi:peak(samples.slice(game-1,game+6)),arrivo:samples[game].e}
  if(!strict)console.log('Passaggi',index,JSON.stringify(await p.evaluate(()=>window.qaSteps)))
  await p.close()
  return result
 }))
 console.log(JSON.stringify(audit))
 if(strict&&suite===1)assert.ok(audit[0].comandi[1]<150,'Interruzione alla restituzione dei comandi')
},'',source=>source.replace('prepared=arrival.next().done',`
 const before=performance.now()
 prepared=arrival.next().done
 ;(window.qaSteps??=[]).push([+state.elapsed.toFixed(3),+(performance.now()-before).toFixed(1)])
 `))
