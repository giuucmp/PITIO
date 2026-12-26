import {messageAt,storyMessages} from './story-messages.js'
import {sound} from './audio.js'
import {url} from './dialogue.js'

// La nota appartiene alla pagina che la presenta. In rete l'aggiornamento
// dei pezzi può ricostruire il pannello anche durante la riproduzione.
export function voiceNotes(state,toast){
 const listened=new WeakMap()
 let pending=null,last=null
 const key=()=>state.panel==='episode'?messageAt(state.game.s,Number(state.detail)):null
 const disabled=()=>state.muted||!state.voiceVolume
 function stop(){
  if(pending||sound.memo)sound.stopVoice()
  pending=last=null
 }
 function paint(){
  if(state.panel!=='episode')return
  const b=document.querySelector('.voiceNote')
  if(!b)return
  const memo=sound.memo,active=memo?.url===url(b.dataset.note)
  if(b!==last||b.getAttribute('aria-pressed')!==String(active)){
   b.setAttribute('aria-pressed',String(active))
   b.classList.toggle('silent',disabled())
   last=b
  }
  if(active)b.style.setProperty('--progress',Math.round(100*memo.progress)+'%')
  else if(b.style.getPropertyValue('--progress'))b.style.removeProperty('--progress')
 }
 async function listen(manual=false){
  const k=key()
  if(!k||!Object.hasOwn(storyMessages,k)){stop();return}
  if((pending&&pending.key!==k)||(sound.memo&&sound.memo.url!==url(k)))stop()
  paint()
  const heard=listened.get(state.game)||new Set()
  listened.set(state.game,heard)
  if(pending||sound.memo){if(manual){stop();paint()}return}
  if(disabled()){
   if(manual)toast(state.muted?'Audio disattivato · Telefono → Opzioni':'Voci a zero · Telefono → Opzioni')
   return
  }
  if(!manual&&(heard.has(k)||state.net&&(state.game.s.heat>=25||state.game.player.held)))return
  const session=pending={key:k}
  const played=await sound.playVoice(url(k),{persona:k.split('-')[0],memo:true})
  if(pending!==session)return
  pending=null
  if(played)heard.add(k)
  else if(manual&&key()===k&&!disabled())toast('Vocale non disponibile · Leggi il messaggio')
  paint()
 }
 return {listen,stop,paint}
}
