// Le prove usano la stessa sequenza sul client e sul server. L'esito dipende
// dalle mosse registrate, mai da una bandiera "vinto" inviata dal telefono.
const routeA=[0,1,2,5,4,3,6,7,8]
const routeB=[0,3,6,7,4,1,2,5,8]
export const asAngle=delta=>({'-3':0,'1':90,'3':180,'-1':270})[delta]
export const turn=a=>(a+360)%360

export function makeTrial(id,seed){
 const num=Number(id.slice(1)),kind=(num-1)%3,level=Math.floor((num-4)/3)
 let state=seed>>>0
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const trial={kind,level,num,total:3+level}
 if(kind===0){
  const order=[]
  while(order.length<trial.total){
   const next=Math.floor(random()*4)
   if(next!==order.at(-1))order.push(next)
  }
  return {...trial,order}
 }
 if(kind===1){
  const offsets=Array.from({length:trial.total},()=>118+random()*88)
  return {...trial,width:88-level*11,offsets}
 }
 const path=random()<.5?routeA:routeB
 const tiles=Array(9),available=path.slice(1,-1)
 for(let i=1;i<path.length-1;i++){
  const k=path[i],a=asAngle(path[i-1]-k),b=asAngle(path[i+1]-k)
  const straight=turn(a-b)===180
  tiles[k]={straight,angle:0,base:straight||turn(b-a)===90?a:b}
 }
 for(let n=0;n<Math.min(3+2*level,7);n++){
  const [k]=available.splice(Math.floor(random()*available.length),1)
  const tile=tiles[k]
  tile.angle=tile.straight?90:360-90*(1+Math.floor(random()*(level?2:1)))
 }
 return {...trial,path,tiles,limit:7+level*3}
}

export function validMoves(id,seed,moves){
 if(!/^p(?:[4-9]|1[0-2])$/.test(id)||!Array.isArray(moves)||!Number.isInteger(seed))return false
 const t=makeTrial(id,seed)
 if(t.kind===0)return moves.length===t.total&&t.order.every((v,i)=>moves[i]===v)
 if(t.kind===1){
  if(moves.length!==t.total)return false
  let center=115
  for(let i=0;i<t.total;i++){
   const angle=moves[i]
   if(!Number.isFinite(angle)||angle<0||angle>=360||Math.abs(turn(angle-center+180)-180)>t.width/2)return false
   center=turn(angle+t.offsets[i])
  }
  return true
 }
 if(moves.length>t.limit)return false
 for(const k of moves){
  if(!Number.isInteger(k)||!t.tiles[k])return false
  t.tiles[k].angle+=90
 }
 return t.tiles.every(tile=>tile.angle%(tile.straight?180:360)===0)
}
