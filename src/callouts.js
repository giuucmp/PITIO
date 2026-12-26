import {script,playLine,readyLine,voiceFree} from './dialogue.js'
import {LINOSA} from './game.js'
import {voicePosition} from './ambience.js'

const replies={miky:'bit',barbara:'heart',kate:'food'}
// L'esito riguarda chi ha trattato, la risposta può arrivare dalla squadra.
// Conservare sempre l'identità di chi parla nel file e nel sottotitolo.
const marketReplies={
 'kate-deal':['kate-thanks','giuseppe-deal'],
 'miky-deal':['miky-finish','giuseppe-deal'],
 'giuseppe-reject':['barbara-reject','miky-reject']
}
export function callouts(){
 let clock=0,nextLook=0,current=null,before=0,session
 const played=new Map()
 let stamp=new WeakMap()
 const reset=()=>{
  current=null;played.clear();nextLook=0;before=0;stamp=new WeakMap()
 }
 function checkSession(s){
  if(session&&(session!==s||s.time<before-2))reset()
  session=s
 }
 function queue(key,{priority=2,delay=.08,life=4,cooldown=35,source=null,phase=null}={}){
  if(!Object.hasOwn(script,key)||clock-(played.get(key)??-Infinity)<cooldown)return
  if(current&&current.priority>=priority&&current.until>clock)return
  current={key,priority,at:clock+delay,until:clock+life,source,phase}
  readyLine(key)
 }
 function observe(game,e){
  const s=game.s
  checkSession(s)
  if(e.voice&&Object.hasOwn(marketReplies,e.voice)){
   const key=marketReplies[e.voice].find(k=>clock-(played.get(k)??-Infinity)>=35)
   if(key&&s.phase==='market')queue(key,{life:5,phase:'market'})
  }else if(e.voice)queue(e.voice,{priority:e.voice.startsWith('capitano')?4:2,life:5})
  if(e.type==='piece'&&e.total===10&&s.time<LINOSA)queue('giuseppe-ready',{delay:.38,life:5})
  if(['lift','supply'].includes(e.type)&&e.id==='chiave')queue(e.hero+'-gear')
  if(e.type==='held'&&e.hero===s.active)queue('carabiniere-hold',{delay:.6,priority:5,cooldown:15})
 }
 function end(game){
  const {s}=game
  checkSession(s)
  current=null
  const tag=s.phase==='caught'?(game.score>500?'carabiniere-caught2':'carabiniere-caught'):
   s.phase==='lost'?'capitano-lost':s.cash>=300&&clock-(played.get('miky-finish')??-Infinity)>35?'miky-finish':'barbara-finish'
  queue(tag,{priority:6,delay:.72,life:7,cooldown:0,phase:s.phase})
 }
 function nearby(g){
  const {s,player:p}=g
  if(s.phase==='ship'&&before>0&&before<LINOSA-32&&s.time>=LINOSA-32&&s.time<LINOSA-19){
   queue(p.level===2?'barbara-ready':'miky-ready')
  }
  before=s.time
  for(const enemy of s.enemies){
   if(enemy.kind!=='carabiniere'&&enemy.kind!=='cane'||enemy.level!==p.level)continue
   const d=Math.hypot(p.x-enemy.x,p.z-enemy.z)
   if(d>11||!g.nav[p.level].clear(p,enemy))continue
   const key=enemy.kind==='cane'&&enemy.alert>65?'scent':enemy.kind==='carabiniere'?replies[enemy.diverted]:null
   if(key&&stamp.get(enemy)!==key)queue('carabiniere-'+key,{delay:.53,source:enemy,cooldown:50,life:4.65})
   stamp.set(enemy,key)
  }
 }
 function update(game,t,view,enabled){
  clock=t
  checkSession(game.s)
  if(!enabled)return
  if(game.playing&&clock>=nextLook){
   nearby(game)
   nextLook=clock+.18
  }
  if(!current||clock<current.at)return
  if(clock>current.until||current.phase&&game.s.phase!==current.phase){current=null;return}
  if(!voiceFree())return
  const {key,source}=current
  current=null
  const position=source?voicePosition(game,source,view):null
  if(source&&!position)return
  playLine(key,0,position)
  played.set(key,clock)
 }
 return {observe,queue,end,reset,update}
}
