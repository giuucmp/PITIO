// Posizioni in centimetri, angoli in centesimi di radiante, effetti in decimi.
// Le parti lente dello stato viaggiano solo al cambio o al nuovo collegamento.
// La v2 conosce le prove di squadra. La firma dei vecchi scali in
// archivio rimane v1 e le partite già salvate sono tuttora leggibili.
export const PROTOCOL=2
export const CODE_PATTERN=/^[A-HJ-NP-Z2-9]{6}$/
export const HEROES=['giuseppe','barbara','miky','kate']
const reactions=[null,'kate','barbara','miky','assist']
const qty=x=>Math.round(x*100)
const deci=x=>Math.ceil(x*10)
export const metaKeys=['phase','gear','pieces','foundBy','notes','arts','shelters','bonus','contracts','jobs','jobStep','order','turn','cash','sold','buyers','deals','briefed','wc','links','relay','stories']

export function inventory(g){
 const data=Object.fromEntries(metaKeys.map(k=>[k,g.s[k]??null]))
 data.checkpoint=g.save?.time||0
 data.locks=[...(g.locks?.keys()||[])]
 return data
}
export function motion(g,hero,wide=false){
 const s=g.s,hs=s.heroes.map(h=>{
  const v=g.views[h.id]
  const flags=+h.moving+2*(+v.light)+4*(+v.radar)+8*(+v.hidden)+16*(+h.sneak)+32*(h.busy?1:0)
  return [qty(h.x),qty(h.z),h.level,qty(h.yaw),flags,deci(h.cd),deci(h.fx),Math.ceil(v.heat),deci(h.held),h.mission?.id||0,h.maxCd,deci(v.grace),qty(h.pitch??.175)]
 })
 const es=[]
 for(let i=0;i<s.enemies.length;i++){
  const e=s.enemies[i]
  if(!wide&&e.level!==hero.level)continue
  es.push([i,qty(e.x),qty(e.z),qty(e.yaw),+e.moving,Math.ceil(e.alert),qty(e.range),deci(e.memory),deci(e.aid||0),reactions.indexOf(e.diverted||null),HEROES.indexOf(e.pursuit),HEROES.indexOf(e.helper)])
 }
 const d=s.decoy
 return {time:Math.round(s.time*1000),noise:deci(g.views[hero.id].noise),h:hs,e:es,d:d?[d.level,qty(d.x),qty(d.z),deci(d.ttl)]:null,assist:deci(s.assist)}
}
export function applyInventory(g,data){
 for(const key of metaKeys)g.s[key]=data[key]??undefined
 g.save=data.checkpoint?{time:data.checkpoint}:null
 g.locks=new Map((data.locks??[]).map(id=>[id,true]))
}
export function readMotion(g,body,id){
 const s=g.s
 s.active=id;s.time=body.time/1000;s.assist=body.assist/10;s.noise=(body.noise??0)/10
 s.decoy=body.d?{level:body.d[0],x:body.d[1]/100,z:body.d[2]/100,ttl:body.d[3]/10}:null
 body.h.forEach(([x,z,level,yaw,f,cd,fx,heat,held,mission,maxCd,grace,pitch=17],i)=>{
  const h=s.heroes[i]
  Object.assign(h,{x:x/100,z:z/100,level,yaw:yaw/100,moving:!!(f&1),light:!!(f&2),radar:!!(f&4),hidden:!!(f&8),sneak:!!(f&16),busy:!!(f&32),cd:cd/10,fx:fx/10,maxCd,heat,held:held/10,pitch:pitch/100,mission:mission?{id:mission}:null})
  if(h.id===id)Object.assign(s,{light:h.light,radar:h.radar,hidden:h.hidden,heat,grace:grace/10})
 })
 for(const [i,x,z,yaw,moving,alert,range,memory,aid,diverted,pursuit,helper] of body.e){
  Object.assign(s.enemies[i],{x:x/100,z:z/100,yaw:yaw/100,moving:!!moving,alert,range:range/100,memory:memory/10,aid:aid/10,diverted:reactions[diverted]||null,pursuit:HEROES[pursuit],helper:HEROES[helper]})
 }
}
