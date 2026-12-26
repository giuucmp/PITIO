// Le prove lunghe usano lo stesso contesto isolato di ascolto-edge.mjs.
// ASCOLTO_ORA=1 ASCOLTO_ESTRATTO=1 node --test tests/ascolto-edge.mjs
import {LINOSA,LAMPEDUSA,END} from '../src/game.js'

// Un minuto per volta per non trattenere in memoria 925 MB di PCM.
// Conserva il punto della partitura, non le code di riverbero fra finestre.
export async function traversata(page){
 const result=[]
 for(const [mode,start,length] of [
  ['intro',0,60],['game',0,LINOSA],['Linosa',0,6],
  ['game',LINOSA,LAMPEDUSA-LINOSA],['Lampedusa',0,6],['market',0,END-LAMPEDUSA]
 ]){
  const movement={mode,start,length,notes:0,peak:0,quiet:0,maxLive:0}
  for(let second=0;second<length;second+=60){
   const excerpt=await page.evaluate(async({mode,offset,seconds})=>{
    const ctx=context(seconds),master=ctx.createGain()
    master.gain.value=.85
    master.connect(ctx.destination)
    const score=orchestra(ctx,master)
    let notes=0,live=0,maxLive=0,seed=1+offset
    Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
    const make=ctx.createBufferSource.bind(ctx)
    ctx.createBufferSource=()=>{
     const n=make()
     notes++
     maxLive=Math.max(maxLive,++live)
     n.addEventListener('ended',()=>live--)
     return n
    }
    score.cue(mode,offset)
    const audio=await render(ctx,t=>score.pump(offset+t),.18)
    let quiet=0,low=0,peak=0
    for(let i=0;i<seconds;i++){
     const m=levelsOf(audio,i,i+1)
     low=m.mono<.0005?low+1:0
     quiet=Math.max(quiet,low)
     peak=Math.max(peak,m.peak)
    }
    Math.random=()=>.492
    return {notes,maxLive,quiet,peak}
   },{mode,offset:start+second,seconds:Math.min(length-second,60)})
   movement.notes+=excerpt.notes
   movement.peak=Math.max(movement.peak,excerpt.peak)
   movement.quiet=Math.max(movement.quiet,excerpt.quiet)
   movement.maxLive=Math.max(movement.maxLive,excerpt.maxLive)
   if(second%600===540)await page.requestGC()
  }
  result.push(movement)
 }
 return result
}

// Montaggio esclusivamente strumentale con i movimenti e il riverbero
// della partita. L'ultima battuta lascia esaurire la coda della sala.
export async function suite(page){
 return page.evaluate(async()=>{
  let total=0,seed=252913
  const program=[
   ['menu',96,0,16],['game',83,0,8],['dark',71,8,8],['alarm',142,0,8],
   ['Linosa',80,0,2],['game',83,712,8],['Lampedusa',80,0,2],
   ['market',114,0,16],['end',96,0,8]
  ].map(([mode,bpm,bar,bars])=>{
   const item={mode,at:total,offset:bar*240/bpm}
   total+=bars*240/bpm
   return item
  })
  const ctx=context(total+2.4),master=ctx.createGain()
  master.gain.value=.91
  master.connect(ctx.destination)
  const score=orchestra(ctx,master)
  Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
  let current
  const audio=await render(ctx,t=>{
   if(t>=total){score.cue('pause');return}
   const item=program.findLast(p=>p.at<=t)
   const elapsed=item.offset+t-item.at
   if(item!==current){
    current=item
    score.cue(item.mode,elapsed)
   }
   score.pump(elapsed)
  })
  Math.random=()=>.492
  window.recorded=audio
  return {seconds:audio.duration,...levelsOf(audio)}
 })
}
