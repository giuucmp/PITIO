import {messageAt} from './story-messages.js'
import {episodes,routeFor,storyAt,storyDone,isStory,completedCount,storyPrize,storyTotal} from './stories.js'
import {names,levels,cast} from './world.js'
import {icon} from './icons.js'
import './stories.css'

const face=id=>'<span class="stFace"><img alt="" src="/portraits/'+id+'.webp"></span>'
const iconLabel=(key,str)=>icon(key,18)+'<span>'+str+'</span>'
const bounded=id=>isStory(id)?id:0
const stepName={pairs:'Coppie',wave:'Sintonia',menu:'Comande',beat:'Ritmo',choice:'Bivio',stop:'Consegna',grid:'Circuito'}
const kindName=a=>a.skill?names[a.skill]+' · '+cast[a.skill][1]:a.light?'Torcia':a.radar?'Radar':stepName[a.kind]
const status=(s,id)=>{
 const d=s.stories[id]
 if(storyDone(s,id))return 'Conclusa · +'+storyPrize(s,id)+' pt'
 if(!d.step)return 'Da iniziare'
 return 'Tappa '+(d.step+1)+(d.step<2?'':' di '+routeFor(id,d.path).length)
}

export function storiesPanel(g){
 const s=g.s,finished=s.phase!=='ship'
 return '<div class="stHeading"><span>'+icon('chat',18)+' Cabina 07 · '+completedCount(s)+'/4</span><h2>Storie di bordo</h2></div>'+
  '<div class="stIndex">'+episodes.map(({hero,title,icon:badge,color,teaser,perk},id)=>{
   const done=storyDone(s,id),selected=id===g.trackedStory&&!done&&!finished
   return '<button class="stThread'+(selected?' following':'')+'" data-do="episode:'+id+'" style="--ink:'+color+'">'+face(hero)+
    '<span class="stSender">'+names[hero]+'<small>'+(selected?'Segui · ':'')+(finished&&!done?'Tappa persa':status(s,id))+'</small></span>'+
    '<b>'+title+'</b><span class="stPreview">'+(done?perk:teaser)+'</span><span class="stStamp">'+icon(done?'check':badge,17)+'</span></button>'
  }).join('')+'</div><div class="stFoot">'+icon('anchor',17)+
  '<span>'+(finished?'Fine della traversata · '+storyTotal(s)+' punti dalle storie':g.net?'La squadra condivide le tappe. Ognuno può seguire una storia diversa.':'Facoltative fino a Lampedusa. Puoi cambiare storia quando vuoi.')+'</span></div>'
}

function progress(s,id){
 const {step,path}=s.stories[id],early=step<2,route=routeFor(id,path)
 const size=early?6:route.length
 return '<div class="stProgress" aria-label="'+status(s,id)+'">'+Array.from({length:size},(_,i)=>
  '<i class="'+(i<step?'past':i===step?'present':'')+'"></i>').join('')+(early?'<small>+</small>':'')+'</div>'
}

export function storyDetails(g,index){
 const id=bounded(index),s=g.s,e=episodes[id],d=s.stories[id],a=storyAt(s,id)
 const out=s.phase!=='ship',selected=g.trackedStory===id&&!out
 const last=d.step?routeFor(id,d.path)[d.step-1]:null
 const bank=storyPrize(s,id),reward=bank?bank+' pt':d.step<=1?'70 o 110 pt':d.path?'110 pt':'70 pt'
 const who=d.by?names[d.by]:'Squadra'
 const message=a&&a.line||e.ending
 const key=messageAt(s,id)
 const voice=key?'<button class="voiceNote" type="button" data-do="listen" data-note="'+key+'" aria-pressed="false" aria-label="Messaggio vocale di '+names[e.hero]+'">'+
  icon('play',19)+icon('pause',19)+icon('mute',19)+'</button>':''
 const route=d.step>=2?e.choices[d.path][0]:'Inizio'
 const ping=selected&&g.storyHint?.ready
 const hurry=a&&d.at&&d.at>s.time&&!out
 return '<div class="stDetail" style="--ink:'+e.color+'">'+
  '<div class="stIdentity">'+face(e.hero)+'<div><div class="stSender">'+names[e.hero]+' · '+status(s,id)+'</div><h2>'+e.title+'</h2></div></div>'+
  progress(s,id)+
  '<div class="stSplit"><div class="stTalk">'+
  (last?'<div class="stReceipt">'+icon('check',15)+' '+who+' · '+last.title+'</div>':'')+
  '<p class="stSpeech">'+voice+message+'</p>'+
  (a?'<div class="stObjective">'+icon('map',20)+'<div><b>'+a.title+'</b><span>'+levels[a.target.level].name+' · '+a.target.place+'</span></div></div>':'')+
  '</div><div class="stGo">'+
  (a&&a.start?'<div class="stRush">'+icon('clock',16)+' Dalla tappa successiva, +25 pt se arrivi in '+a.start+' s</div>':'')+
  (hurry?'<div class="stRush">'+icon('clock',16)+' Consegna rapida · <time data-story-clock="'+id+'">'+Math.ceil(d.at-s.time)+' s</time></div>':'')+
  '<div class="stBadge">'+icon(e.icon,24)+'<div><b>'+(a?kindName(a):route)+' · '+reward+'</b><span>'+(a?'Premio finale · ':'')+e.perk+'</span></div></div>'+
  (!a||out?'<button data-do="stories" class="yes">'+iconLabel('back','Altre storie')+'</button>':
   '<button data-do="'+(ping?'storyHere':'followStory:'+id)+'" class="yes">'+iconLabel(ping?'hand':'arrow',ping?g.storyHint.title:selected?'Continua la storia':'Segui la storia')+'</button>'+
   (selected?'<button class="stStop" data-do="leaveStory">Togli indicazioni</button>':''))+
  '</div></div></div>'
}

export function storyNotice(g,e){
 const a=episodes[e.id],rec=g.s.stories[e.id]
 if(e.done)return names[e.hero]+' · '+a.title+' · +'+e.points+' pt'
 const task=routeFor(e.id,rec.path)[e.step]
 const next=storyAt(g.s,e.id)
 const info=e.swift?'Consegna rapida · +25 al finale':task.kind==='choice'?a.choices[rec.path][0]:
  task.start?'Bonus +25 · Arriva entro '+task.start+' s':task.title+' ✓'
 const step=next?.target.place
 return names[e.hero]+' · '+info+(g.trackedStory===e.id&&step?' → '+step:'')
}
