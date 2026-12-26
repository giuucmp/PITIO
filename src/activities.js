// Stessa simulazione sul telefono e in sala. Il client online manda un
// elenco di mosse intere, il server ricostruisce la prova dal proprio seme.
const clamp=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i))
export function toggleLights(state,i,count){
 const col=i%3
 state^=1<<i
 if(col!==0)state^=1<<(i-1)
 if(col!==2)state^=1<<(i+1)
 if(i>=3)state^=1<<(i-3)
 if(i+3<count)state^=1<<(i+3)
 return state
}
function generator(seed){
 let x=seed>>>0
 return n=>{
  x=(Math.imul(x,1664525)+1013904223)>>>0
  return Math.floor(n*x/4294967296)
 }
}
export function createAct({kind,difficulty=0},seed){
 const rand=generator(seed)
 const take=n=>{
  const deck=list(n,i=>i)
  return ()=>deck.splice(rand(deck.length),1)[0]
 }
 const a={kind,difficulty}
 switch(kind){
  case 'grid':{
   const count=difficulty?9:6,goal=(1<<count)-1
   const index=take(count)
   let on=goal
   for(let i=0;i<2+difficulty;i++)on=toggleLights(on,index(),count)
   if(on===goal)on=toggleLights(on,rand(count),count)
   return {...a,on,goal,count}
  }
  case 'pairs':{
   const n=[3,4,6][difficulty],draw=take(n*2)
   const cards=list(n*2,()=>draw()%n)
   return {...a,cards}
  }
  case 'wave':{
   // I canali non coincidono con frequenze radio reali.
   const channels=list(2+difficulty,i=>({freq:7+i*19+rand(14),gain:17+rand(67)}))
   return {...a,channels,tolerance:4-difficulty}
  }
  case 'menu':{
   const palette=3+(difficulty>0)
   const numbers=take(18)
   const orders=list(difficulty+2,k=>({seat:11+numbers(),items:list(3+(k%2)+Math.floor(difficulty/2),()=>rand(palette))}))
   return {...a,palette,orders}
  }
  case 'beat':{
   const beat=[660,540,435][difficulty],window=[225,197,173][difficulty]
   const notes=[]
   let lane=rand(3)
   for(let i=0;i<8+difficulty*4;i++){
    if(i===0)lane=0
    else lane=(lane+1+rand(2))%3
    notes.push({lane,at:beat*(i+3)})
   }
   return {...a,beat,window,notes}
  }
  default:return a
 }
}
export const isTuned=(a,k,freq,gain)=>{
 const target=a.channels[k]
 return Math.abs(freq-target.freq)<=a.tolerance&&Math.abs(gain-target.gain)<=a.tolerance
}
export function checkAct(stage,seed,moves){
 if(!stage||!Array.isArray(moves)||moves.length>100||!Number.isInteger(seed))return false
 for(const value of moves)if(!clamp(value,100000))return false
 const a=createAct(stage,seed)
 switch(a.kind){
  case 'stop':return moves.length===0
  case 'choice':return moves.length===1&&moves[0]<2
  case 'wave':return moves.length===a.channels.length*2&&a.channels.every((_,i)=>
   isTuned(a,i,moves[2*i],moves[2*i+1]))
  case 'beat':return moves.length===a.notes.length&&a.notes.every(({at,lane},i)=>{
   const tick=moves[i]
   return lane===tick%4&&Math.abs(Math.floor(tick/4)-at)<=a.window
  })
  case 'menu':{
   const all=a.orders.flatMap(order=>order.items)
   return moves.length===all.length&&all.every((item,i)=>item===moves[i])
  }
  case 'grid':{
   let on=a.on
   for(const x of moves){
    if(x>=a.count)return false
    on=toggleLights(on,x,a.count)
   }
   return on===a.goal
  }
  case 'pairs':{
   const seen=new Set()
   if(moves.length!==a.cards.length)return false
   for(let i=0;i<moves.length;i++){
    if(seen.has(moves[i])||moves[i]>=a.cards.length)return false
    seen.add(moves[i])
    if(i%2&&a.cards[moves[i]]!==a.cards[moves[i-1]])return false
   }
   return true
  }
  default:return false
 }
}
