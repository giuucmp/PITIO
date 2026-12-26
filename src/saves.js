import {Game,LINOSA,LAMPEDUSA} from './game.js'

// 'checkpoint' rimane compatibile con le prime versioni. Il suo contenuto
// preferisce sempre lo scalo più avanzato della traversata in corso.
export function soloSaves(store,levels){
 function read(slot){
  const record=store.read(slot)
  return record?new Game(levels,record).save:null
 }
 let latest=read('checkpoint')
 let earlier=latest?.time===LINOSA?latest:read('linosa')
 if(earlier?.time!==LINOSA)earlier=null
 if(!latest)latest=earlier
 return {
  get earlier(){return latest?.time===LAMPEDUSA?earlier:null},
  start(key){
   const record=key==='linosa'?earlier:latest
   const game=new Game(levels,record)
   if(game.save?.time===LAMPEDUSA&&earlier)game.linosa=earlier
   return game
  },
  write(game){
   if(!game.save)return false
   let saved=true
   if(game.linosa){
    earlier=game.linosa
    saved=store.set('linosa',earlier)
   }
   if(game.save.time===LAMPEDUSA||latest?.time!==LAMPEDUSA){
    latest=game.save
    saved=store.set('checkpoint',latest)&&saved
   }
   return saved
  },
  reset(){
   earlier=latest=null
   store.set('checkpoint',null)
   store.set('linosa',null)
  }
 }
}

// Se manca spazio il dispositivo conserva la ricevuta solo per la tab
// corrente. Un checkpoint più vecchio sul disco non deve oscurarne uno nuovo.
export function teamSaves(store){
 const pending=new Map()
 const key=at=>'cooperativa.'+at
 return {
  read(at){return pending.get(at)||store.read(key(at))},
  write(data){
   const ok=store.set(key(data.at),data)
   if(ok)pending.delete(data.at)
   else pending.set(data.at,data)
   return ok
  },
  temporary(at){return pending.has(at)}
 }
}
