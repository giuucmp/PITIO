import {episodes,storyAt,isStory} from './stories.js'

// Sul telefono una nota può accompagnare un testo più esteso. Il frammento di
// dedica in «Onda corta» si interrompe con il fruscio del ricevitore.
const excerpts={
 'giuseppe-story0':'«Papà, buon…» Vediamo se si prende meglio da fuori.',
 'barbara-story2':'La cantante ha il mal di mare. O ragazzi, mi tocca fare anche la diva.',
 'kate-story0':'Un vassoio per quattro è diventato un ordine per tutto il ponte. Mi date una mano coi gusti?'
}
export const storyMessages=Object.fromEntries(episodes.flatMap(e=>{
 const route=e.routes[0]
 return [route[0].line,route[1].line,route.find(a=>a.skill===e.hero).line,e.ending].map((line,i)=>{
  const key=e.hero+'-story'+i
  return [key,excerpts[key]||line]
 })
}))

export function messageAt(s,id){
 if(!isStory(id)||!s.stories?.[id])return
 const task=storyAt(s,id),hero=episodes[id].hero
 const n=!task?3:task.skill===hero?2:task.kind==='choice'?1:s.stories[id].step===0?0:-1
 if(n>=0)return hero+'-story'+n
}
