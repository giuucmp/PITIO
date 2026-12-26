import {freshStories,storyDone,trackingHint,storyAccess,storyAt} from './stories.js'
import {marketOffer,submitTrade} from './market.js'
import {dispatch,recall,advanceSearch,initiative,searchTarget,leaveSpace,flank} from './squad.js'
import {darkRoomAt} from './world.js'
import {approach,describeAction,reachDistance} from './interaction.js'
// Tempo di partita in secondi, esclusa la sequenza iniziale.
export const LINOSA = 32 * 60, LAMPEDUSA = 47 * 60, END = 59 * 60
export const PRICE_MIN = 10, PRICE_MAX = 90
export const WC_DURATION = 9.6

// Lo stacco di uno scalo ha la precedenza sulla scena del bagno. Il timestamp
// originale resta valido anche se si carica uno scalo della versione precedente.
export function bathroomElapsed(s,now=s.time){
  if(!s.wc)return null
  const {start}=s.wc
  if((start<LINOSA&&s.time>=LINOSA)||(start<LAMPEDUSA&&s.time>=LAMPEDUSA))return WC_DURATION
  return now-start
}
export function watchingBathroom(s,hero){
  return !!s.wc&&(!hero||s.wc.hero===hero)&&bathroomElapsed(s)<WC_DURATION
}
const POWERS = {
  giuseppe: [24,36,'Ulefone • Termica attiva'],
  barbara: [16,46,'O grullo, ma ’un mi offri manco un caffè?'],
  miky: [14,42,'Mbare, ti spiego la blockchain dal principio…'],
  kate: [22,48,'Arancine di Martorana! Ancora calde!'],
}
// Portata, apertura (radianti), passo di ronda, allerta al secondo.
const SENSES = {
  carabiniere:[8,1.58,1.3,25], security:[7,1.8,1.12,21],
  cane:[5.5,Math.PI*2,1.65,38], camera:[9,1.12,0,24], civile:[0,0,1.08,0],
}
export function detectionRange(e,sneak,light,target=e){
  if(e.kind==='camera'&&e.diverted==='miky')return 0
  if(e.kind!=='cane'&&!light&&darkRoomAt(target))return e.range*(sneak?.22:.38)
  return e.range*(e.kind==='cane'?(sneak?.83:1):(light?1.38:1)*(sneak?.66:1))
}
const names = {giuseppe:'Giuseppe',barbara:'Barbara',miky:'Miky',kate:'Kate'}
const tricks = {giuseppe:'infrarossi',barbara:'seduzione',miky:'Bitcoin',kate:'arancina'}
const WARNINGS = [
  'Uè, guagliò! Addó vai a quest’ora?',
  'Brigadiè, venite a vedé chi c’è!',
  'Fermate nu poco! Chest’è zona riservata!',
]
const QUESTS = [
  {id:'giuseppe',label:'Trova chiave, badge e scala',field:'gear',total:3,reward:'Stima del margine su fum.io'},
  {id:'barbara',label:'Usa 3 nascondigli diversi',field:'shelters',total:3,reward:'Soccorso ogni 55 s'},
  {id:'miky',label:'Esamina i 4 quadri',field:'arts',total:4,reward:'Ricarica −25%'},
  {id:'kate',label:'Leggi 4 indizi',field:'notes',total:4,reward:'Arancine +8 s'},
]
// La seconda tratta ha turni più serrati. Ciascuna variazione agisce anche
// sui dati dei sensori letti dal radar, oltre che sulla simulazione.
const SHIFTS = [
  {name:'Guardia notturna',text:'Turno ordinario'},
  {name:'Cambio di guardia',text:'Le ronde invertono il giro',reverse:true},
  {name:'Luci di cortesia',text:'Le guardie vedono meno lontano',vision:.72},
  {name:'Controllo biglietti',text:'La security accelera',security:1.45},
  {name:'Manutenzione video',text:'Telecamere fuori servizio',camera:0},
  {name:'Ronda cinofila',text:'I cani fiutano più lontano',dog:1.23},
  {name:'Ore piccole',text:'Ronde più lente',pace:.75},
  {name:'Preparativi di scalo',text:'Alcuni migranti escono di corsa dall’area di accoglienza. Evita gli urti.',crowd:1.65},
  {name:'Scalo a Linosa',text:'Cambio di giro e più passeggeri in corsa',crowd:1.8,reverse:true},
  {name:'Secondo turno',text:'Guardie fresche e più rapide',pace:1.28},
  {name:'Vento di prua',text:'Il fiuto dei cani si indebolisce',dog:.65},
  {name:'Ultimo appello',text:'Controlli rinforzati prima dello sbarco',vision:1.2,pace:1.18},
]
const shiftIndex = t => Math.min(SHIFTS.length-1,Math.floor(t/240))
// Ogni turno ha una staffetta. Gli incarichi usano le posizioni originali
// anche se il pacchetto o l'oggetto che le identifica è già nello zaino.
const JOB_REWARD = 25
const JOBS = [
  ['Giro di ricognizione', ['n2','giuseppe','radar'], ['p1','giuseppe','power']],
  ['Cambio al bancone', ['p4','barbara','power'], ['p3','kate','light']],
  ['Salta la luce', ['p2','kate','light'], ['p5','giuseppe','power']],
  ['Contagiri', ['n5','miky','radar'], ['p6','miky','power']],
  ['Radio di bordo', ['n7','kate','sneak'], ['p9','miky','power']],
  ['A fiuto', ['p8','kate','power'], ['p10','giuseppe','power']],
  ['Guardiani del museo', ['a1','barbara','sneak'], ['a3','barbara','light']],
  ['Posta per Linosa', ['n6','kate','radar'], ['p3','barbara','power'], ['n1','miky','sneak']],
  ['Una firma allo scalo', ['n8','kate','sneak'], ['p14','miky','power'], ['p11','giuseppe','power']],
  ['Catena del freddo', ['p13','giuseppe','light'], ['p5','giuseppe','power'], ['p4','barbara','power']],
  ['Segnali nel vento', ['p8','kate','power'], ['p9','miky','radar'], ['p11','giuseppe','power']],
  ['Tutti in cabina', ['p15','barbara','power'], ['p12','kate','sneak'], ['hub','giuseppe','light']],
]
const prompts = {radar:'Accendi il radar',light:'Accendi la torcia',sneak:'Avvicinati in modalità furtiva'}
function planJobs(levels) {
  const landmarks=new Map()
  levels.forEach((l,level)=>{
    for (const {id,x,z,label} of l.items) landmarks.set(id,{level,x,z,label})
  })
  return JOBS.map(([title,...route])=>{
    if (!route.every(([id])=>landmarks.has(id))) return null
    const steps=route.map(([id,hero,mode])=>({
      hero,mode,target:landmarks.get(id),text:prompts[mode]||'Attiva '+tricks[hero],
    }))
    return {title,steps}
  })
}
const R = .29
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const bearing = (a,b) => Math.atan2(b.x-a.x,b.z-a.z)
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v))
const reduce = (v,dt) => v<=dt+1e-8?0:v-dt
const point = ([x,z]) => ({x,z})
const copy = v => JSON.parse(JSON.stringify(v))

// Stesso ingombro per giocatore, compagni e ronde. I segmenti di visibilità
// usano pareti senza margine, quelli di navigazione includono il raggio.
class Navigation {
  constructor(level) {
    this.x = level.w/2 - R
    this.z = level.d/2 - R
    this.boxes = level.walls.map(({x,z,w,d}) => ({
      l:x-w/2, r:x+w/2, b:z-d/2, t:z+d/2,
    }))
    this.plans = new WeakMap()
    this.scents = new WeakMap()
  }
  open(x,z) {
    if (Math.abs(x)>this.x || Math.abs(z)>this.z) return false
    for (const w of this.boxes) {
      if (x>w.l-R && x<w.r+R && z>w.b-R && z<w.t+R) return false
    }
    return true
  }
  clear(a,b,pad = 0) {
    const dx=b.x-a.x, dz=b.z-a.z
    const l=Math.min(a.x,b.x)-pad, r=Math.max(a.x,b.x)+pad
    const bot=Math.min(a.z,b.z)-pad, top=Math.max(a.z,b.z)+pad
    for (const w of this.boxes) {
      if (r<=w.l || l>=w.r || top<=w.b || bot>=w.t) continue
      const x0=dx>0?w.l-pad:w.r+pad, x1=dx>0?w.r+pad:w.l-pad
      const z0=dz>0?w.b-pad:w.t+pad, z1=dz>0?w.t+pad:w.b-pad
      const enter=Math.max(dx ? (x0-a.x)/dx : 0,dz ? (z0-a.z)/dz : 0,0)
      const exit=Math.min(dx ? (x1-a.x)/dx : 1,dz ? (z1-a.z)/dz : 1,1)
      if (enter<exit) return false
    }
    return true
  }
  move(a,dx,dz) {
    const x=a.x, z=a.z
    if (this.open(a.x+dx,a.z)) a.x+=dx
    if (this.open(a.x,a.z+dz)) a.z+=dz
    a.moving=a.x!==x || a.z!==z
    if (a.moving) a.yaw=Math.atan2(a.x-x,a.z-z)
  }
  grid() {
    // Con celle da 50 cm due vicini liberi sono sempre collegati (2R > 0.5).
    // Centri simmetrici in metri interi o mezzi metri. Un waypoint
    // tangente a una parete può lasciar fermo un agente che la sfiora.
    this.baseX=Math.floor(this.x*2)*.5
    this.baseZ=Math.floor(this.z*2)*.5
    const cols=this.cols=this.baseX*4+3, rows=this.baseZ*4+3
    this.cells=Array(cols*rows)
    this.prev=new Int32Array(cols*rows)
    this.queue=new Int32Array(cols*rows)
    for (let j=1;j<rows-1;j++) for (let i=1;i<cols-1;i++) {
      const x=(i-1)/2-this.baseX, z=(j-1)/2-this.baseZ
      if (this.open(x,z)) this.cells[i+j*cols]={x,z}
    }
  }
  nearest(a) {
    const col=Math.round((a.x+this.baseX)*2)+1, row=Math.round((a.z+this.baseZ)*2)+1
    let best=-1, d=Infinity
    for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
      const k=col+i+(row+j)*this.cols, c=this.cells[k]
      if (!c) continue
      const dd=dist(c,a)
      if (dd<d && this.clear(a,c,R)) {d=dd; best=k}
    }
    return best
  }
  path(a,b) {
    if (!this.cells) this.grid()
    const start=this.nearest(a), goal=this.nearest(b)
    if (start<0 || goal<0) return []
    const {queue,prev,cols,cells}=this
    prev.fill(-1)
    queue[0]=start
    prev[start]=start
    let head=0, tail=1
    const steps=[1,-1,cols,-cols]
    while (head<tail && prev[goal]<0) {
      const current=queue[head++]
      for (const delta of steps) {
        const next=current+delta
        if (!cells[next] || prev[next]>=0) continue
        prev[next]=current
        queue[tail++]=next
      }
    }
    if (prev[goal]<0) return []
    const path=[]
    for (let i=goal;i!==start;i=prev[i]) path.push(cells[i])
    path.push(cells[start])
    return path
  }
  smell(a,b,range=13){
    if(dist(a,b)>range)return false
    if(this.clear(a,b))return true
    // Il fiuto percorre corridoi e porte aperte. Una parete senza accesso
    // non trasmette odore. Memorizza il risultato per la cella corrente.
    const last=this.scents.get(a)
    if(last?.bait===b&&last.range===range&&dist(last,a)<.48)return last.ok
    const path=this.path(a,b)
    let length=0,from=b
    for(let i=0;i<path.length;i++){
      if(this.clear(from,path[i],R))continue
      const prev=path[i-1]
      if(!prev)break
      length+=dist(from,prev)
      from=prev
    }
    const ok=path.length>0&&length+dist(from,a)<range+1.5
    this.scents.set(a,{bait:b,x:a.x,z:a.z,range,ok})
    return ok
  }
  follow(a,b,step) {
    if (dist(a,b)<.08) { a.moving=false; return true }
    let next=b
    if (!this.clear(a,b,R)) {
      let plan=this.plans.get(a)
      if (!plan || dist(plan,b)>.6) {
        plan={x:b.x,z:b.z,path:this.path(a,b)}
        this.plans.set(a,plan)
      }
      const path=plan.path
      if (!path.length) { a.moving=false; return true }
      // Il cammino è memorizzato al contrario. Taglia i vertici già visibili.
      while (path.length>1 && this.clear(a,path[path.length-2],R+.001)) path.pop()
      next=path[path.length-1]
      if (dist(a,next)<.035) {
        path.pop()
        if (!path.length) { this.plans.delete(a); return true }
        next=path[path.length-1]
      }
    } else this.plans.delete(a)
    const amount=Math.min(1,step/(dist(a,next)||1))
    this.move(a,(next.x-a.x)*amount,(next.z-a.z)*amount)
    if (!a.moving) this.plans.delete(a)
    return false
  }
}

function initialState(levels) {
  const starts=[[0,0],[-1.3,.8],[1.3,.8],[0,1.75]]
  const heroes=Object.keys(POWERS).map((id,i)=>({
    id,...point(starts[i]),level:0,yaw:Math.PI,moving:false,cd:0,fx:0,maxCd:POWERS[id][1],
  }))
  const enemies=levels.flatMap(({patrols},level)=>patrols.map(({kind,route},i)=>{
    const [range,fov]=SENSES[kind]
    const spawn=point(route[0]), yaw=route.length>1?bearing(spawn,point(route[1])):0
    return {kind,...spawn,level,yaw,range,fov,alert:0,moving:false,patrol:i,
      target:route.length>1?1:0,scan:yaw,pause:0,memory:0,trail:null}
  }))
  return {
    version:1,phase:'ship',time:0,active:'giuseppe',heroes,enemies,
    gear:[],pieces:[],foundBy:{},notes:[],arts:[],shelters:[],light:false,radar:false,hidden:false,
    bonus:0,contracts:0,order:null,turn:0,jobs:0,jobStep:0,links:0,relay:null,
    decoy:null,heat:0,cash:0,sold:0,buyers:{},grace:0,assist:0,noise:0,
  }
}

// Il salvataggio è locale e può appartenere a una mappa precedente. In caso
// di dati parziali evita che una ronda o un eroe blocchino l'avvio del gioco.
function validCheckpoint(s,levels) {
  if (s?.version!==1 || ![LINOSA,LAMPEDUSA].includes(s.time)) return false
  if (s.phase!==(s.time===LINOSA?'ship':'market') || !SHIFTS[s.turn]) return false
  const arrays=['heroes','enemies','gear','pieces','notes','arts','shelters']
  if (!arrays.every(key=>Array.isArray(s[key])) || !s.buyers) return false
  const positioned=a=>a && levels[a.level] && Number.isFinite(a.x) && Number.isFinite(a.z)
  if (!s.heroes.some(h=>h?.id===s.active) || s.heroes.length!==4) return false
  if (!Object.keys(POWERS).every(id=>s.heroes.some(h=>h?.id===id && positioned(h)))) return false
  if (s.enemies.length!==levels.reduce((sum,l)=>sum+l.patrols.length,0)) return false
  return s.enemies.every(e=>{
    const route=positioned(e) && levels[e.level].patrols[e.patrol]
    return route && route.kind===e.kind && route.route[e.target]
  })
}

export class Game {
  constructor(levels,save=null) {
    this.levels=levels
    this.nav=levels.map(l=>new Navigation(l))
    this.gear=new Map(levels.flatMap(l=>l.items.filter(i=>i.type==='gear').map(i=>[i.id,i.label])))
    this.clients=levels[3].items.filter(i=>i.type==='buyer')
    this.assignments=planJobs(levels)
    this.save=validCheckpoint(save,levels) ? copy(save) : null
    this.linosa=this.save?.time===LINOSA?this.save:null
    this.events=[]
    this.resume()
  }
  get player() {return this.s.heroes.find(h=>h.id===this.s.active)}
  get storyHint() {return trackingHint(this)}
  get antenna() {return storyDone(this.s,1)}
  // La squadra riceve i punti vicini sul radar mentre l'Ulefone è attivo.
  // La visione della scena in infrarossi rimane esclusiva di Giuseppe.
  get sharedRadar() {
    const p=this.player
    if(p.id==='giuseppe'||this.s.phase!=='ship'||!this.s.radar)return false
    const h=this.s.heroes.find(h=>h.id==='giuseppe')
    return !!(h?.fx>0&&!h.held&&!this.parked?.has(h.id)&&h.level===p.level&&reachDistance(h,p)<=10)
  }
  get stock() {return this.s.pieces.length-this.s.sold}
  get score() {return this.s.cash+this.stock*30+this.s.pieces.length*20+this.s.arts.length*25+this.s.bonus}
  get quests() {
    return QUESTS.map(({id,label,field,total,reward})=>{
      const count=Math.min(this.s[field].length,total)
      return {id,label,count,total,reward,done:count===total}
    })
  }
  get duty() {
    const {name,text}=SHIFTS[this.s.turn]
    return {name,text,seconds:Math.max(0,Math.ceil(Math.min(LAMPEDUSA,(this.s.turn+1)*240)-this.s.time))}
  }
  get job() {
    const s=this.s, plan=this.assignments[s.turn]
    if (s.phase!=='ship' || !plan) return null
    const total=plan.steps.length, step=s.jobStep, done=step>=total
    const {hero,target,text}=plan.steps[Math.min(step,total-1)]
    return {title:plan.title,hero,target,step,total,done,text:done?'Completato · +'+JOB_REWARD+' punti':text}
  }
  get contract() {
    const order=this.s.order
    if (!order || this.s.phase!=='market') return null
    return {...order,seconds:Math.ceil(order.until-this.s.time)}
  }
  breakCrew(){
    if(!this.net?.peers)return [{player:this.player,hidden:this.s.hidden}]
    return this.net.peers.filter(a=>a.online).map(({hero})=>{
      const player=this.s.heroes.find(h=>h.id===hero)
      return {player,hidden:player.hidden}
    })
  }
  // Una sosta breve vale solo fino a quando torna disponibile l’ultimo
  // potere già speso. Niente salti oltre un turno o oltre un checkpoint.
  get recharge(){
    const s=this.s
    if(s.phase!=='ship'||s.heroes.some(h=>h.busy||h.held>0)||watchingBathroom(s))return null
    const delay=Math.max(...s.heroes.map(h=>h.cd))
    if(delay<=0||!Number.isFinite(delay)||delay>49)return null
    const until=Math.ceil((s.time+delay)*1000-1e-6)/1000
    if(until>=Math.min((s.turn+1)*240,LAMPEDUSA)||until<=s.time)return null
    const crew=this.breakCrew()
    const safe=crew.filter(({player:p,hidden})=>hidden||(p.level===0&&Math.hypot(p.x,p.z)<=4)).length
    return {kind:'ricarica',until,seconds:Math.ceil(delay),ready:!!safe&&safe===crew.length,safe,count:crew.length}
  }
  get nextBreak(){
    const s=this.s
    if(s.phase==='market'){
      const until=s.order?.until
      return s.order?.done&&until<END&&until>s.time&&this.stock>0?
        {kind:'contratto',until,ready:true}:null
    }
    if(!this.job?.done)return null
    const until=(s.turn+1)*240
    // Gli scali richiedono la decisione di sbarco già prevista per gli 8 pezzi.
    if(until<=s.time||until>=LAMPEDUSA||until===LINOSA)return null
    const crew=this.breakCrew()
    const safe=crew.filter(({player:p,hidden})=>hidden||(p.level===0&&Math.hypot(p.x,p.z)<=4)).length
    return {kind:'turno',until,safe,count:crew.length,ready:safe>0&&safe===crew.length}
  }
  advanceBreak(until,kind){
    const next=kind==='ricarica'?this.recharge:this.nextBreak,s=this.s
    if(!next?.ready||until!==next.until||watchingBathroom(s)||s.heroes.some(h=>h.held>0||h.busy))return false
    const elapsed=until-s.time
    // Nessun recupero fuori campo. La squadra riposa e le ronde proseguono
    // sui ponti occupati, come nell'attesa normale dentro un armadietto.
    const decks=new Set(this.breakCrew().map(h=>h.player.level))
    for(const h of s.heroes){h.mission=null;h.goal=null}
    const patrols=s.enemies.filter(e=>decks.has(e.level))
    this.cooldowns(elapsed)
    if(patrols.length){
      for(const e of patrols){
        e.alert=e.memory=e.aid=0;e.pursuit=e.trail=e.diverted=e.helper=null
      }
      while(s.time<until){
        const dt=Math.min(.25,until-s.time)
        s.time=Math.min(until,s.time+dt)
        for(const e of patrols)this.patrol(e,this.nav[e.level],dt)
      }
    }
    s.time=until;s.heat=0
    if(next.kind==='turno')this.changeShift()
    else if(next.kind==='contratto')this.newContract()
    return true
  }
  get playing() {return this.s.phase==='ship'||this.s.phase==='market'}
  toast(text,speaker,only,voice,clientReply) {
    this.events.push({type:'toast',text,speaker,...(only?{only}:null),...(voice?{voice}:null),...(clientReply?{clientReply}:null)})
  }
  discover(field,id) {
    const s=this.s, list=s[field]
    if (list.includes(id)) return
    list.push(id)
    const q=QUESTS.find(q=>q.field===field && q.total===list.length)
    if (!q) return
    s.bonus+=50
    if (q.id==='miky') {
      for (const h of s.heroes) {
        h.maxCd=POWERS[h.id][1]*.75
        h.cd=Math.max(h.fx,h.cd*.75)
      }
    } else if (q.id==='barbara') s.assist=Math.min(s.assist,55)
    const message=names[q.id]+' • '+q.reward+' • +50 punti'
    if(field!=='arts'&&field!=='notes')this.toast(message)
    return message
  }
  changeShift() {
    const s=this.s
    if (s.turn!==shiftIndex(s.time)) s.jobStep=0
    s.turn=shiftIndex(s.time)
    const shift=SHIFTS[s.turn]
    for (const e of s.enemies) {
      if (e.level===3) continue
      const dog=e.kind==='cane', camera=e.kind==='camera', crowd=e.kind==='civile'
      const range=dog ? shift.dog : camera ? shift.camera : shift.vision
      const speed=crowd ? shift.crowd : e.kind==='security' ? shift.security??shift.pace : shift.pace
      e.range=SENSES[e.kind][0]*(range??1)
      e.pace=speed??1
      if (!camera && shift.reverse) e.reversed=s.time<LINOSA
    }
    if (s.time!==LINOSA) this.toast(shift.name+' • '+shift.text,null,null,'capitano-shift'+s.turn)
  }
  checkJob(p,nav,sneak) {
    const s=this.s
    if (s.phase!=='ship' || s.hidden || s.time>=LAMPEDUSA || s.turn!==shiftIndex(s.time)) return
    const plan=this.assignments[s.turn], goal=plan?.steps[s.jobStep]
    if (!goal || p.id!==goal.hero || p.level!==goal.target.level) return
    if (reachDistance(p,goal.target)>1.95 || !nav.clear(p,goal.target)) return
    const ready=goal.mode==='power' ? p.fx>0 : goal.mode==='sneak' ? sneak : s[goal.mode]
    if (!ready) return
    const next=plan.steps[++s.jobStep]
    if (next) {
      this.toast('Prossima tappa · '+names[next.hero]+' → '+next.target.label)
    } else {
      s.jobs++
      s.bonus+=JOB_REWARD
      this.toast(plan.title+' • +'+JOB_REWARD+' punti')
    }
    // Durante lo scalo conserva solo la staffetta e i suoi punti. Riprovare
    // non sposta il checkpoint né anticipa oggetti acquisiti dopo Linosa.
    if (this.save?.time===LINOSA && this.save.turn===s.turn) {
      this.save.jobStep=s.jobStep
      this.save.jobs=s.jobs
      if (!next) this.save.bonus+=JOB_REWARD
      this.events.push({type:'autosave'})
    }
  }
  resume() {
    this.trackedStory=this.focusedItem=null
    this.s=this.save ? copy(this.save) : initialState(this.levels)
    this.s.foundBy??={}
    this.s.stories=freshStories(this.s.stories)
    this.s.links??=0
    this.s.jobs??=0
    this.s.jobStep??=0
    this.events.length=0
    // Sul telefono di un compagno in un altro ponte non devono scattare
    // né la voce né l'attesa tra due avvertimenti. In singolo basta un canale.
    const solo={scouted:new Set(),hintTime:0,warningTime:0}
    this.channels=Object.fromEntries(this.s.heroes.map(h=>[h.id,this.occupied?
      {scouted:new Set(),hintTime:0,warningTime:0}:solo]))
    for (const hero of this.s.heroes) {
      const nav=this.nav[hero.level]
      // Anche un salvataggio della prima versione può cadere su una nuova parete.
      if(!nav.open(hero.x,hero.z)){
        const offsets=[.5,1,1.5,2,2.5].flatMap(d=>[[d,0],[-d,0],[0,d],[0,-d]])
        const free=offsets.find(([dx,dz])=>nav.open(hero.x+dx,hero.z+dz))
        if(free){hero.x+=free[0];hero.z+=free[1]}
        else {hero.x=0;hero.z=0}
      }
    }
    for(const enemy of this.s.enemies){
      if(!this.nav[enemy.level].open(enemy.x,enemy.z)){
        const route=this.levels[enemy.level].patrols[enemy.patrol].route
        Object.assign(enemy,point(route[0]),{memory:0,trail:null})
      }
    }
  }
  scout(id){return dispatch(this,id)}
  canScout(id){return !!searchTarget(this,this.s.heroes.find(a=>a.id===id))}
  recall(id){return recall(this,id)}
  nearby(){return approach(this)}
  near(){
    const choices=this.nearby()
    if(this.focusedItem){
      const selected=choices.find(it=>it.id===this.focusedItem)
      if(selected&&!this.s.hidden)return selected
      this.focusedItem=null
    }
    return choices[0]||null
  }
  pointAt(id){
    if(this.s.hidden||this.player.held||!this.nearby().some(it=>it.id===id))return false
    this.focusedItem=id
    return true
  }
  interaction(item=this.near()){return describeAction(this,item,LINOSA)}
  contribution(hero){
    return this.s.pieces.filter(id=>this.s.foundBy[id]===hero).length
  }
  collectPiece(item,hero=this.player,automatic=false){
    const s=this.s
    if(s.pieces.includes(item.id))return false
    s.pieces.push(item.id)
    s.foundBy[item.id]=hero.id
    s.nextScout=s.time+240
    const link=!!(s.relay&&s.time<=s.relay.by&&s.relay.hero!==hero.id)
    if(link){
      s.links++
      s.bonus+=10
      for(const h of s.heroes)h.cd=Math.max(h.fx,h.cd-8)
    }
    s.relay={hero:hero.id,by:s.time+120}
    this.events.push({type:'piece',id:item.id,hero:hero.id,automatic,total:s.pieces.length,...(link?{link}:null)})
    return true
  }
  interact(target=null){
    if (!this.playing) return
    const s=this.s,p=this.player
    if (s.hidden) {s.hidden=false;this.toast('Fuori dal nascondiglio');return}
    const item=target?this.nearby().find(i=>i.id===target):this.near()
    if (!item) return this.toast('Avvicinati a un oggetto')
    const {type,id,label,hint}=item
    const action=this.interaction(item)
    if(['gear','call','request','power','light','cooldown','later','busy','parked'].includes(action.kind)){
      return this.toast([action.label,action.hint].filter(Boolean).join(' • '))
    }
    switch(type) {
      case 'piece':
        this.collectPiece(item)
        break
      case 'gear':
        this.events.push({type:'lift',hero:p.id,id})
        this.toast(label+' • '+(hint||'Aggiunto allo zaino'))
        this.discover('gear',id)
        break
      case 'note':
      case 'art': {
        const unlock=this.discover(type==='note'?'notes':'arts',id)
        this.events.push({type,id,text:hint||label,...(unlock?{unlock}:{})})
        break
      }
      case 'hide':
        s.hidden=true;s.light=false;p.moving=false
        this.toast('Al riparo • Muoviti per uscire',null,p.id,p.id+'-hide')
        this.discover('shelters',id)
        break
      case 'portal':
        this.regroup(item.to,item.tx,item.tz)
        this.toast(this.levels[item.to].name)
        break
      case 'wc':
        s.wc={hero:p.id,start:s.time}
        p.moving=false;s.grace=Math.max(11,s.grace)
        this.events.push({type:'wc',hero:p.id})
        break
      case 'hub': s.briefed=true;this.events.push({type,id});break
      case 'buyer': {
        const wait=this.offer(id).wait
        if (wait) return this.toast('Torna tra '+wait+' s')
        this.events.push({type,id})
        break
      }
    }
  }
  regroup(level,x=0,z=0) {
    const s=this.s, nav=this.nav[level]
    s.hidden=false;s.grace=3.5;s.heat=0
    let pos=0
    for (const h of s.heroes) {
      h.mission=null;h.busy=false;h.held=0
      const a=pos++*Math.PI*.5
      const goal={x:x+Math.cos(a),z:z+Math.sin(a)}
      const away=h!==this.player && nav.open(goal.x,goal.z) && nav.clear({x,z},goal,R)
      Object.assign(h,away?goal:{x,z},{level,moving:false,goal:null})
    }
    for (const enemy of s.enemies) {enemy.alert=enemy.memory=0;enemy.trail=null}
  }
  call(id,story=this.trackedStory) {
    if (!this.playing || !this.s.heroes.some(h=>h.id===id) || id===this.s.active) return
    const previous=this.player, next=this.s.heroes.find(h=>h.id===id)
    recall(this,id,true)
    const target=this.near()
    // Sul luogo del ritrovamento la squadra si dà il cambio sul posto.
    // Una telefonata ordinaria mantiene invece la posizione del compagno.
    if(target?.hero===id||storyAccess(this,story).hero===id){
      const before={level:previous.level,x:previous.x,z:previous.z,yaw:previous.yaw}
      const after={level:next.level,x:next.x,z:next.z,yaw:next.yaw}
      Object.assign(next,before,{goal:null,moving:false})
      Object.assign(previous,after,{goal:null,moving:false})
      this.s.grace=Math.max(this.s.grace,2)
    }
    this.s.active=id
    this.s.hidden=false
    this.toast(names[id]+' • '+tricks[id])
  }
  toggleLight() {
    if (!this.playing) return
    if (this.s.hidden) return this.toast('Esci dal nascondiglio')
    this.s.light=!this.s.light
    this.toast(this.s.light?'Torcia accesa • Sei più visibile':'Torcia spenta')
  }
  toggleRadar() {
    if (!this.playing) return
    this.s.radar=!this.s.radar
    this.toast(this.s.radar?'Radar attivo':'Radar spento')
  }
  power() {
    if (!this.playing) return
    const h=this.player
    if (this.s.hidden) return this.toast('Esci dal nascondiglio')
    if (h.cd>0) return this.toast('Ricarica • '+Math.ceil(h.cd)+' s')
    this.activatePower(h)
  }
  supportStatus(id) {
    const s=this.s,p=this.player,h=s.heroes.find(h=>h.id===id)
    if(!this.playing||!h||h===p||this.occupied?.(id)||this.parked?.has(id))return null
    if(p.held||p.busy||h.held||h.busy||h.mission||watchingBathroom(s))return null
    if(s.hidden)return 'Esci dal riparo'
    if(h.level!==p.level||reachDistance(h,p)>10)return 'Troppo lontano'
    if(h.fx>0)return 'Attivo · '+Math.ceil(h.fx)+' s'
    if(h.cd>0)return 'Pronto fra '+Math.ceil(h.cd)+' s'
    return ''
  }
  support(id) {
    const reason=this.supportStatus(id)
    if(reason!==''){
      this.toast(reason||'Compagno non disponibile',null,this.player.id)
      return false
    }
    const h=this.s.heroes.find(h=>h.id===id)
    this.activatePower(h)
    return true
  }
  activatePower(h) {
    const [fx,,text]=POWERS[h.id]
    const requested=h!==this.player
    h.fx=fx+(h.id==='kate' && this.s.notes.length>=4?8:0)
    h.cd=h.maxCd
    if (h.id==='kate') this.s.decoy={x:h.x,z:h.z,level:h.level,ttl:h.fx}
    if (h.id==='giuseppe') {
      if(requested)this.s.radar=true
      else this.s.light=false
    }
    const notice=h.id==='giuseppe'&&requested?'Ulefone • Radar condiviso':requested?names[h.id]+' • '+text:text
    this.events.push({type:'toast',text:notice,speaker:h.id,only:this.player.id,ability:true})
  }
  rest() {
    if (this.s.phase!=='ship' || this.near()?.type!=='hub') return
    const available=this.s.time<LINOSA?10:15
    if (this.s.pieces.length<available) return this.toast('Per riposare recupera '+available+' pezzi')
    const until=this.s.time<LINOSA?LINOSA:LAMPEDUSA
    this.cooldowns(until-this.s.time)
    this.s.time=until
    this.arrive()
  }
  sail(destination=LAMPEDUSA){
    const s=this.s
    if(s.phase!=='ship'||s.pieces.length<8||![LINOSA,LAMPEDUSA].includes(destination)||s.time>=destination)return false
    for(const h of s.heroes){h.mission=null;h.goal=null}
    for(const stop of [LINOSA,LAMPEDUSA]){
      if(stop<=s.time||stop>destination)continue
      this.cooldowns(stop-s.time)
      s.time=stop
      this.arrive()
      // Un solo stacco visivo anche saltando le due tratte assieme.
      if(stop!==destination&&this.events.at(-1)?.type==='checkpoint')this.events.pop()
    }
    return true
  }
  arrive() {
    const s=this.s
    if (s.time===END) return this.finish()
    if (s.time===LAMPEDUSA) {
      if (s.pieces.length<8) {s.phase='lost';return}
      this.trackedStory=null
      s.phase='market';s.light=false;s.decoy=null
      this.regroup(3)
      for (const h of s.heroes) h.cd=h.fx=0
      this.newContract()
    } else this.changeShift()
    s.grace=8;s.heat=s.noise=0
    for (const e of s.enemies) {e.alert=e.memory=0;e.trail=null}
    this.save=copy(s)
    if(s.time===LINOSA)this.linosa=this.save
    this.events.push({type:'checkpoint',text:s.time===LINOSA?'Linosa':'Lampedusa'})
  }
  finish() {
    if (this.s.phase==='market') this.s.phase='end'
  }
  newContract() {
    const s=this.s, n=this.clients.length
    if (!n) return
    const slot=Math.floor((s.time-LAMPEDUSA)/60)
    const first=(1+(n-1)*slot)%n
    // Evita di assegnare un ordine a un cliente che resterà indisponibile.
    let target=this.clients[first]
    for (let i=0;i<n;i++) {
      const candidate=this.clients[(first+i)%n]
      if (this.offer(candidate.id).wait<this.offer(target.id).wait) target=candidate
    }
    const {id,label}=target
    const min=this.offer(id).min+5, bonus=20+(slot%3)*5
    s.order={id,label,min,bonus,done:false,until:LAMPEDUSA+(slot+1)*60}
    if (slot>0) this.toast('fum.io • '+label+' • Da '+min+' per un bonus di '+bonus)
  }
  offer(id){return marketOffer(this,id)}
  trade(price,quote){return submitTrade(this,price,quote)}
  tick(dt,input={}) {
    if (!Number.isFinite(dt) || dt<=0) return
    const s=this.s, end=Math.min(END,s.time+dt)
    // Un passo massimo limita lo spostamento a meno del diametro dell'attore,
    // anche su dispositivi che saltano diversi fotogrammi.
    while (this.playing && end>s.time) {
      const stop=s.time<LINOSA ? LINOSA : s.time<LAMPEDUSA ? LAMPEDUSA : END
      const step=Math.min(.1,end-s.time,stop-s.time)
      s.time+=step
      if (Math.abs(end-s.time)<1e-8) s.time=end
      else if (Math.abs(s.time-Math.round(s.time))<1e-8) s.time=Math.round(s.time)
      this.step(step,input)
      if (s.time>=stop-1e-8 && this.playing) {
        s.time=stop
        this.arrive()
      } else if (s.phase==='ship' && shiftIndex(s.time)!==s.turn) {
        this.changeShift()
      } else if (s.phase==='market' && s.order && s.time>=s.order.until-1e-8) {
        s.time=Math.max(s.time,s.order.until)
        this.newContract()
      }
    }
  }
  cooldowns(dt) {
    const s=this.s
    s.noise=reduce(s.noise,dt)
    s.assist=reduce(s.assist,dt)
    s.grace=reduce(s.grace,dt)
    if (s.decoy) {
      s.decoy.ttl=reduce(s.decoy.ttl,dt)
      if (s.decoy.ttl===0) s.decoy=null
    }
    for (const h of s.heroes) {
      h.cd=reduce(h.cd,dt)
      h.fx=reduce(h.fx,dt)
      h.moving=false
    }
  }
  step(dt,{x=0,z=0,sneak=false}) {
    const s=this.s, p=this.player, nav=this.nav[p.level]
    this.cooldowns(dt)
    const magnitude=Math.hypot(x,z)
    if (magnitude>.06 && Number.isFinite(magnitude)) {
      s.hidden=false
      const speed=(sneak?1.48:3.72)*dt/Math.max(1,magnitude)
      nav.move(p,x*speed,z*speed)
    }
    this.companions(dt,p,nav)
    const safe=s.hidden || s.grace>0 || (p.level===0 && Math.hypot(p.x,p.z)<=4)
    let top=null
    for (const e of s.enemies) {
      if (e.level!==p.level) continue
      this.watch(e,p,nav,dt,safe,sneak)
      if (!top || top.alert<e.alert) top=e
    }
    // Un intervento autonomo non consuma il potere manuale del compagno.
    if (top && top.alert>=72 && !s.assist && !safe && top.kind!=='camera') {
      const helper=s.heroes.find(h=>h!==p && h.level===p.level && dist(h,p)<6 && nav.clear(h,p))
      if (helper) {
        s.assist=s.shelters.length>=3 ? 55:100
        top.alert=29;top.memory=0;top.pause=2.2
        top.aid=3;top.helper=helper.id
        this.toast(names[helper.id]+' • Lo distraggo io, muoviti!',helper.id)
      }
    }
    s.heat=0
    for (const e of s.enemies) if (e.level===p.level) s.heat=Math.max(s.heat,e.alert)
    if (s.heat>=100) s.phase='caught'
    else this.checkJob(p,nav,sneak)
  }
  companions(dt,p,nav,follow=()=>true) {
    initiative(this)
    const s=this.s,channel=this.channels[p.id]
    const station=s.phase==='ship'?storyAt(s,this.trackedStory)?.target:null
    const space=leaveSpace(this,p,nav,channel,station)
    for (let i=0;i<s.heroes.length;i++) {
      const h=s.heroes[i]
      if (h===p || h.level!==p.level || !follow(h)) continue
      if (h.mission && advanceSearch(this,h,nav,dt))continue
      // I compagni mantengono la loro posizione durante il diversivo.
      if (h.fx>0 && (h.id==='barbara'||h.id==='miky')) continue
      const d=dist(h,p)
      if (!h.goal || space.changed || dist(h.goal,p)>4 || s.time>=h.change) {
        const a=i*Math.PI*.5+Math.floor(s.time/7)*.67
        const reach=1.5+(i%2)*.7
        const goal={x:p.x+Math.cos(a)*reach,z:p.z+Math.sin(a)*reach}
        const side=space.target&&flank(this,p,h,space.target,nav,a,reach)
        h.goal=side||(nav.open(goal.x,goal.z) && nav.clear(p,goal,R) ? goal : {x:p.x,z:p.z})
        h.change=s.time+6+i
      }
      if (d>1 || dist(h.goal,p)>1) nav.follow(h,h.goal,dt*(d>6?4.6:d>3?3.4:1.55))
      if (!h.moving && d>1) h.yaw=bearing(h,p)
      if (s.phase!=='ship' || s.time<channel.hintTime || s.heat>30 || s.hidden || d>5) continue
      for (const it of this.levels[h.level].items) {
        if (!['piece','gear','note'].includes(it.type) || (it.after && s.time<LINOSA)) continue
        if (channel.scouted.has(it.id) || this.locks?.has(it.id) || s.pieces.includes(it.id) || s.gear.includes(it.id) || s.notes.includes(it.id)) continue
        if (dist(it,h)>3.8 || dist(it,p)<1.9 || !nav.clear(h,it) || it.dark) continue
        channel.scouted.add(it.id)
        channel.hintTime=s.time+18
        h.yaw=bearing(h,it)
        this.toast(names[h.id]+' • Qui vicino! '+it.label,h.id,p.id)
        break
      }
    }
  }
  patrol(e,nav,dt) {
    const route=this.levels[e.level].patrols[e.patrol].route
    if (route.length===1 || e.pause>0) {
      e.yaw=e.scan+Math.sin(this.s.time*.8+e.patrol)*.85
      e.pause=reduce(e.pause,dt)
      return
    }
    if (nav.follow(e,point(route[e.target]),dt*SENSES[e.kind][2]*(e.pace??1))) {
      e.target=(e.target+(e.reversed?-1:1)+route.length)%route.length
      e.pause=e.kind==='civile'?.2:1.65
      e.scan=e.yaw
    }
  }
  divert(e,nav,dt) {
    const {heroes,decoy}=this.s
    e.diverted=null
    if (e.aid>0) {
      e.diverted='assist'
      e.aid=reduce(e.aid,dt)
      return true
    }
    e.helper=null
    const scent=decoy&&storyDone(this.s,3)?18:13
    if (decoy && decoy.level===e.level && dist(e,decoy)<scent && (e.kind==='cane'?nav.smell(e,decoy,scent):nav.clear(e,decoy))) {
      e.diverted='kate'
      // Mentre qualcuno copre il vassoio, Rex può annusarlo da un passo
      // più indietro. Una volta libero lo spazio, torna sulla briciola.
      const covered=e.kind==='cane'&&heroes.some(h=>h.level===e.level&&dist(h,decoy)<.48)
      const left=dist(e,decoy)-(covered?1.03:.55)
      // Vicinanza in linea d'aria e contatto con l'esca non coincidono se
      // tra i due c'è una paratia. Il fiuto mantiene il percorso verso la porta.
      const turn=e.kind==='cane'&&left<=dt*2.7&&!nav.clear(e,decoy,R)
      if (turn||left>.001) nav.follow(e,decoy,turn||e.kind!=='cane'?dt*2.7:Math.min(dt*2.7,left))
      else {e.moving=false;e.yaw=bearing(e,decoy)}
      return true
    }
    if (e.kind==='cane') return false
    for (const h of heroes) {
      if (h.fx<=0 || h.level!==e.level || (h.id!=='miky' && h.id!=='barbara')) continue
      const d=dist(h,e)
      if (d>(h.id==='barbara'?(storyDone(this.s,0)?13:9):10) || !nav.clear(h,e)) continue
      e.diverted=h.id
      if (h.id==='barbara') {
        if (d>2.2) nav.follow(e,h,1.35*dt)
        e.yaw=bearing(e,h)
      } else {
        const a=bearing(h,e)
        nav.move(e,Math.sin(a)*dt*2.9,Math.cos(a)*dt*2.9)
      }
      return true
    }
    return false
  }
  watch(e,p,nav,dt,safe,sneak) {
    const s=this.s, dog=e.kind==='cane', camera=e.kind==='camera'
    const d=dist(e,p)
    e.moving=false
    if (e.kind==='civile') {
      this.patrol(e,nav,dt)
      if (!safe && !s.noise && !sneak && p.moving && d<.95 && nav.clear(e,p)) {
        s.noise=3.5
        this.toast('Urto nella folla • Le guardie hanno sentito',null,p.id)
      }
      return
    }
    if (camera) {
      e.yaw=e.scan+Math.sin(s.time*.58+e.patrol)*1.12
      const miky=storyDone(s,2)&&s.heroes.find(h=>h.id==='miky')
      // Il tecnico fa partire il video del concerto su tutti i monitor vicini.
      if(miky&&miky.fx>0&&miky.level===e.level&&dist(miky,e)<=10&&nav.clear(miky,e)){
        e.diverted='miky';e.alert=reduce(e.alert,dt*40);e.memory=0
        return
      }
      e.diverted=null
    }
    else if (this.divert(e,nav,dt)) {
      e.alert=reduce(e.alert,dt*40)
      e.memory=0
      return
    }
    const visibleRange=detectionRange(e,sneak,s.light,p)
    const clear=!safe && d<=Math.max(visibleRange,s.noise?12:5) && nav.clear(e,p)
    const seen=clear && visibleRange>0 && d<=visibleRange && (dog || d<1.6 || Math.cos(bearing(e,p)-e.yaw)>Math.cos(e.fov/2))
    const heard=!camera && clear && (s.noise>0 || (!sneak && p.moving && d<4.2))
    if (seen) {
      const intensity=d<2?1.55:1
      e.alert=Math.min(100,e.alert+dt*SENSES[e.kind][3]*intensity*(sneak&&!dog?.75:1))
      if (e.alert>=32 && e.alert<65 && s.time>=this.channels[p.id].warningTime && (dog || e.kind==='carabiniere')) {
        this.channels[p.id].warningTime=s.time+25
        const line=dog?'Brigadiè! Rex ha fiutato quacche cosa!':WARNINGS[Math.floor(s.time)%WARNINGS.length]
        this.toast(line,'carabiniere',p.id)
      }
    } else e.alert=reduce(e.alert,dt*(safe?38:14))
    if (camera) return
    if (seen || heard) {
      e.trail={x:p.x,z:p.z}
      e.memory=seen?3.7:1.65
    } else e.memory=reduce(e.memory,dt)
    if (e.memory>0) {
      if (dist(e,e.trail)>.75) nav.follow(e,e.trail,dt*(dog?3.98:seen?2.75:1.82))
      else if (seen) e.yaw=bearing(e,p)
      else e.yaw+=dt*1.7
    } else this.patrol(e,nav,dt)
  }
}
