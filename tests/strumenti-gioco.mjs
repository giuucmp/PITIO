import {createAct} from '../src/activities.js'
// Soluzioni calcolate indipendentemente dal verificatore del gioco.
export function solveAct(stage,seed,path=0){
 const a=createAct(stage,seed)
 switch(a.kind){
  case 'stop':return []
  case 'choice': return [path]
  case 'wave':return a.channels.flatMap(b=>[b.freq,b.gain])
  case 'pairs':{
   const moves=[]
   for(const value of new Set(a.cards))for(const [i,n] of a.cards.entries())if(value===n)moves.push(i)
   return moves
  }
  case 'beat':return a.notes.map(n=>n.at*4+n.lane)
  case 'menu':return a.orders.flatMap(order=>order.items)
  case 'grid':{
   for(let answer=1;answer<(1<<a.count);answer++){
    let on=a.on
    const moves=[]
    for(let i=0;i<a.count;i++)if(answer&(1<<i)){
     moves.push(i)
     for(let j=0;j<a.count;j++){
      const d=Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))
      if(d<2)on^=1<<j
     }
    }
    if(on===(1<<a.count)-1)return moves
   }
   throw Error('Quadro irrisolvibile')
  }
 }
 throw Error('Prova sconosciuta')
}
