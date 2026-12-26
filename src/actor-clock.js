// La cooperativa invia il tempo del gioco a 12 Hz e i poteri in decimi
// di secondo. Il pilota si muove invece a ogni fotogramma. Ricostruiamo
// solo il tempo delle pose, senza anticipare azioni o modificare la partita.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const horizon=2/12

export function actorClock(){
 const effects=new Map()
 const view={
  time:0,delta:0,
  effect(hero){return effects.get(hero.id)?.remaining??hero.fx}
 }
 let room,epoch,level,stamp,last,received
 return (game,t,dt)=>{
  const net=game.net
  if(!net){
   if(room){effects.clear();room=null}
   view.time=t;view.delta=dt
   return view
  }
  const now=performance.now()*.001
  const pause=net.paused||net.offline||net.mode!=='game'||game.playing===false
  const fresh=t!==stamp
  const cut=room!==net||net.epoch!==epoch||level!==game.player?.level||
    t<stamp||t-stamp>.4||now<last||(!pause&&fresh&&now-last>.4)
  if(cut){
   effects.clear()
   view.time=t;view.delta=0
  }else if(pause){
   view.delta=0
  }else{
   const elapsed=now-last
   if(fresh)received=now
   const target=t+clamp(now-received,0,horizon)
   const correction=.17*(target-view.time-elapsed)
   const next=Math.min(t+horizon,view.time+elapsed+clamp(correction,-elapsed*.42,elapsed*.36))
   view.delta=Math.max(0,next-view.time)
   view.time+=view.delta
  }
  if(cut||pause)received=now
  room=net;epoch=net.epoch;level=game.player?.level;last=now;stamp=t
  for(const hero of game.s.heroes){
   const {id,fx}=hero,previous=effects.get(id)
   if(!fx){effects.delete(id);continue}
   if(!previous||fx>previous.report+.25||previous.report-fx>.4){
    effects.set(id,{remaining:fx,report:fx})
    continue
   }
   if(!view.delta)continue
   let remaining=previous.remaining-view.delta
   if(fresh){
    // I decimi vengono arrotondati per eccesso. Correggiamo con gradualità
    // solo se siamo usciti dall'intervallo implicito nell'ultimo messaggio.
    const delta=clamp(remaining,fx-.1,fx)-remaining
    remaining+=clamp(delta,-view.delta*.48,view.delta*.48)
   }
   previous.report=fx
   previous.remaining=Math.max(.001,remaining)
  }
  return view
 }
}
