import {guide,threatFor} from './guidance.js'
import {objects,names,levels} from './world.js'
import {activeMarketAlert} from './market-requests.js'

// Il puntatore appartiene alla partita locale, non al salvataggio di squadra.
// Guida, mano e radar devono accettarlo (o scartarlo) insieme.
export function storyHint(game){
 const h=game.storyHint,t=h?.target
 if(!t||!Number.isInteger(t.level)||!levels[t.level]||!Number.isFinite(t.x)||!Number.isFinite(t.z))return null
 if((game.player.level===3)!==(t.level===3)||typeof h.ready!=='boolean')return null
 if(h.direction!==undefined&&!Number.isFinite(h.direction))return null
 if(![h.title,h.detail,h.icon].every(value=>typeof value==='string'&&value.trim()))return null
 return h
}

function routeTo(player,target,view){
 const here=player.level===target.level
 const goal=here?target:player.level===1?objects.cab1:player.level===2?objects.cab2:target.level===1?objects.down:objects.up
 const a=Math.atan2(goal.x-player.x,player.z-goal.z)-(view?.yaw||0)
 return {here,goal,direction:Math.atan2(Math.sin(a),Math.cos(a))}
}
export function wayfinder(g,view,story=storyHint(g),near=g.playing?g.near():null){
 const {s,player:p,ping}=g
 const h=guide(g,view,near)
 if(h.priority||s.hidden||!g.playing)return h
 if(ping?.expires>s.time){
  if(ping.buyer){
   const request=activeMarketAlert(g,ping)
   if(!request||request.hero!==p.id)return h
   const target=objects[ping.buyer],arrived=target.id===near?.id
   const detail=names[ping.hero]+' ti segnala '+target.label+'. '+(arrived?'Tocca la mano.':'Segui la freccia.')
   const alert={title:target.label+' · +'+request.extra+' G',icon:'cash',detail}
   if(!arrived)alert.direction=routeTo(p,target,view).direction
   return alert
  }
  const {here,goal,direction}=routeTo(p,ping,view)
  const detail=here?levels[p.level].name+' · '+Math.ceil(Math.hypot(ping.x-p.x,ping.z-p.z))+' m':goal.label+' per raggiungere '+names[ping.hero]
  const reply=!ping.replied&&ping.kind!=='danger'&&Number.isInteger(ping.id)
  return {title:names[ping.hero]+' · '+(ping.replied?'In arrivo':ping.label),icon:'group',direction,
   reply:reply?ping.id:null,detail:detail+(reply?' · Tocca per dire «Arrivo»':'')}
 }
 // Il biglietto di Kate spiega le due direzioni al primo bivio.
 // Il suggerimento della staffetta torna dopo la lettura o lasciando il foglio.
 if(near?.id==='n1'&&!s.notes.includes('n1')&&h.title===objects.n1.label&&(!story||g.hints!==false&&!story.ready))return h
 if(story){
  const {title,detail,icon,target,ready}=story
  const {here,goal,direction}=routeTo(p,target,view)
  const deck=levels[target.level].name
  const route=here?deck+(ready?'':' · '+Math.ceil(Math.hypot(goal.x-p.x,goal.z-p.z))+' m'):
   goal.label+(goal.to===target.level?'':' → '+deck)
  return {title,detail,icon,pinned:true,story:true,route,direction:story.direction??direction}
 }
 const job=g.job
 if(g.trackedTurn===s.turn&&job&&!job.done){
  const {here,goal,direction}=routeTo(p,job.target,view)
  return {title:names[job.hero]+' · '+(job.step+1)+'/'+job.total+' · '+job.target.label,
   detail:here?job.text:goal.label+' per continuare',icon:'star',pinned:true,direction}
 }
 return h
}
export function threatDirection(g,view){
 const {s,player:p}=g
 if(s.hidden||s.heat<4)return null
 const threat=threatFor(g)
 if(!threat)return null
 return Math.atan2(threat.x-p.x,p.z-threat.z)-(view?.yaw||0)
}
