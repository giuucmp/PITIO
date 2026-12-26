import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, LINOSA, LAMPEDUSA, END, PRICE_MIN, PRICE_MAX} from '../src/game.js'

function setup({items = [], walls = [], patrols = [], market = [], save = null} = {}) {
  const decks = Array.from({length: 4}, (_, i) =>
    ({name:'Deck ' + i,w:40,d:40,items:[],walls:[],patrols:[]}))
  Object.assign(decks[0], {items,walls,patrols})
  decks[3].items = market
  return new Game(decks, save)
}
const item = (id, type, x=0, z=0, props={}) => ({id, type, label:id,x,z,...props})
const walk = (x,z=0,sneak=false) => ({x,z,sneak})
const patrol = (kind, ...route) => ({kind,route})
const collect = (g,n) => {g.s.pieces=Array.from({length:n},(_,i)=>'p'+(i+1))}

test('Collisioni, muri sottili, scorrimento e interazioni oltre il muro', ()=>{
  const g=setup({walls:[{x:1,z:0,w:.08,d:10}],items:[item('scala','gear',1.45,0)]})
  g.tick(1,walk(1))
  assert(g.player.x<1)
  assert.equal(g.near(),null)
  g.tick(1,walk(1,1))
  assert(g.player.z>1 && g.player.x<1)
  g.tick(20,walk(-1))
  assert(g.player.x > -20)
})

test('Chiave e ruolo, torcia, raccolta unica, note, quadri, nascondigli, cambio ponte', ()=>{
  const g=setup({items:[
    item('p1','piece',0,0,{hero:'kate',need:'scala'}),
    item('scala','gear',-3), item('p2','piece',3,0,{dark:true}),
    item('n','note',6,0,{hint:'Test'}),item('q','art',9),
    item('h','hide',12),item('up','portal',15,0,{to:2,tx:1,tz:3}),
  ]})
  g.interact()
  assert.equal(g.s.pieces.length,0)
  g.player.x=-3; g.interact()
  assert.deepEqual(g.s.gear,['scala'])
  g.call('kate'); g.player.x=g.player.z=0; g.interact()
  assert.equal(g.s.pieces.length,0)
  g.power(); g.interact(); g.interact()
  assert.deepEqual(g.s.pieces,['p1'])
  assert(g.s.decoy?.ttl>0)
  g.player.x=3;g.interact()
  assert.equal(g.s.pieces.length,1)
  g.toggleLight();g.interact()
  assert.equal(g.s.pieces.length,2)
  g.player.x=6;g.interact();g.interact()
  assert.deepEqual(g.s.notes,['n'])
  g.player.x=9;g.interact()
  assert.deepEqual(g.s.arts,['q'])
  g.player.x=12;g.interact()
  assert(g.s.hidden)
  g.tick(.1,walk(0,1))
  assert(!g.s.hidden)
  g.player.x=15;g.interact()
  assert.equal(g.player.level,2)
  assert(g.s.heroes.every(h=>h.level===2))
})

test('Poteri temporizzati, cambio personaggio, radar e riattivazione', ()=>{
  const g=setup()
  for (const id of ['barbara','miky','giuseppe','kate']){
    g.call(id); g.power()
    assert.equal(g.s.active,id)
    assert(g.player.fx>0)
    const {fx,cd}=g.player
    g.tick(fx+.5); g.power()
    assert.equal(g.player.fx,0)
    g.tick(cd-fx); g.power()
    assert(g.player.fx>0)
  }
  g.call('persona che non esiste')
  assert.equal(g.s.active,'kate')
  const radar=g.s.radar;g.toggleRadar()
  assert.notEqual(g.s.radar,radar)
})

test('Il cane rileva anche alle spalle, salvo in cabina o dietro muri', ()=>{
  const patrols=[patrol('cane',[5,0])]
  const g=setup({patrols})
  g.tick(30)
  assert.equal(g.s.heat,0)
  g.player.x=6; g.tick(30)
  assert.equal(g.s.phase,'caught')
  g.resume()
  assert.equal(g.s.phase,'ship')
  assert.equal(g.s.time,0)
  const h=setup({patrols,walls:[{x:6,z:0,w:.5,d:20}]})
  h.player.x=7
  h.tick(2)
  assert.equal(h.s.heat,0)
})

test('La pattuglia raggiunge la meta aggirando ostacoli', ()=>{
  const g=setup({patrols:[patrol('security',[-4,0],[4,0])],walls:[{x:0,z:0,w:1,d:5}]})
  let crossed=false
  for(let i=0;i<200;i++){
    g.tick(.1)
    const e=g.s.enemies[0]
    assert(Math.abs(e.x)>.5 || Math.abs(e.z)>2.5)
    if(e.x>3)crossed=true
  }
  assert(crossed)
})

test('Checkpoint, ripristino JSON, soglia 8 e disponibilità seconda tratta', ()=>{
  const items=[item('p11','piece',0,0,{after:true})]
  const g=setup({items})
  g.interact();assert.equal(g.s.pieces.length,0)
  collect(g,7)
  g.s.time=LINOSA-.1; g.tick(.2)
  assert.equal(g.save.time,LINOSA)
  g.interact();assert.equal(g.s.pieces.length,8)
  const h=setup({items,save:JSON.parse(JSON.stringify(g.save))})
  assert.equal(h.s.pieces.length,7)
  h.s.time=LAMPEDUSA-.1; h.tick(.2)
  assert.equal(h.s.phase,'lost')
  h.resume()
  assert.equal(h.s.time,LINOSA)
  g.s.time=LAMPEDUSA-.1;g.tick(.2)
  assert.equal(g.s.phase,'market')
  assert.equal(g.save.time,LAMPEDUSA)
  assert.equal(g.player.level,3)
  g.tick(END-LAMPEDUSA)
  assert.equal(g.s.phase,'end')
  assert.equal(g.s.time,END)
  g.resume();assert.equal(g.s.phase,'market')
})

test('Mercato, offerta locale, attesa, nessuna duplicazione, fine a merce esaurita', ()=>{
  const g=setup({market:[item('cliente','buyer')]})
  collect(g,8);g.s.time=LAMPEDUSA-.1;g.tick(.1)
  const {min,max}=g.offer('cliente')
  assert(min>=PRICE_MIN && max<=PRICE_MAX && max>=min)
  g.trade(NaN);g.trade(-1);g.trade(PRICE_MAX+1)
  assert.equal(g.s.sold,0)
  g.player.x=10;g.trade(PRICE_MIN)
  assert.equal(g.s.sold,0)
  g.player.x=0;g.interact();g.trade(PRICE_MIN);g.trade(PRICE_MIN)
  assert.equal(g.s.cash,PRICE_MIN)
  assert.equal(g.s.sold,1)
  assert(g.offer('cliente').wait>0)
  assert(g.score>0)
  for(let i=0;i<7;i++){
    g.tick(g.offer('cliente').wait+1)
    g.trade(PRICE_MIN)
  }
  assert.equal(g.s.sold,8)
  assert.equal(g.s.phase,'end')
  g.trade(PRICE_MIN)
  assert.equal(g.s.sold,8)
})

test('Bui, linea di vista, torcia, accovacciato, nascondiglio e rumore',()=>{
  const patrols=[patrol('security',[8,0])]
  for(const [z,sneak,light,expected] of [[6,false,false,true],[6,true,false,false],[8,false,false,false],[8,false,true,true]]){
    const g=setup({patrols})
    Object.assign(g.player,{x:8,z})
    if(light)g.toggleLight()
    g.tick(.2,walk(0,0,sneak))
    assert.equal(g.s.heat>0,expected)
  }
  const g=setup({patrols:[...patrols,patrol('civile',[8,5])],items:[item('h','hide',8,5)]})
  Object.assign(g.player,{x:8,z:5})
  g.tick(.05,walk(1))
  assert(g.s.noise>0)
  g.interact()
  g.tick(15)
  assert.equal(g.s.heat,0)
  assert(g.s.hidden)
})

test('Un alleato interviene una volta, mentre la telecamera ignora i diversivi',()=>{
  const g=setup({patrols:[patrol('security',[9,0])]})
  g.regroup(0,9,1)
  g.tick(6)
  assert(g.s.assist>0)
  assert.equal(g.s.phase,'ship')
  g.tick(15)
  assert.equal(g.s.phase,'caught')
  const h=setup({patrols:[patrol('camera',[8,0])]})
  h.call('barbara')
  Object.assign(h.player,{x:8,z:1})
  h.power()
  h.tick(4)
  assert.equal(h.s.phase,'caught')
})

test('Seduzione, repulsione e arancina influenzano le traiettorie',()=>{
  for(const [id,kind] of [['barbara','carabiniere'],['miky','security'],['kate','cane']]){
    const g=setup({patrols:[patrol(kind,[8,0])]})
    g.call(id)
    Object.assign(g.player,{x:8,z:4})
    g.power()
    g.tick(1)
    assert.equal(g.s.heat,0)
    assert(id==='miky' ? g.s.enemies[0].z<0 : g.s.enemies[0].z>0)
  }
})

test('Piazza, rifiuto, nuova finestra di domanda, vendita e ricarica checkpoint',()=>{
  const g=setup({market:[item('cliente','buyer')]})
  collect(g,8);g.s.time=LAMPEDUSA-.1;g.tick(.1)
  const initial=g.offer('cliente')
  g.trade(PRICE_MAX)
  assert(g.offer('cliente').wait>0)
  assert.equal(g.s.sold,0)
  g.tick(61)
  assert.notEqual(g.offer('cliente').min,initial.min)
  g.trade(PRICE_MIN)
  assert.equal(g.stock,7)
  g.finish()
  assert.equal(g.s.phase,'end')
  g.resume()
  assert.equal(g.stock,8)
  assert.equal(g.s.cash,0)
})

test('Mappa di produzione, tutti gli oggetti raggiungibili e ronde valide',async()=>{
  const {levels}=await import('../src/world.js')
  const g=new Game(levels)
  assert.equal(levels.flatMap(l=>l.items).filter(i=>i.type==='piece').length,15)
  for(const [i,l] of levels.entries()) {
    const nav=g.nav[i]
    for(const it of l.items){
      const actor={x:0,z:i===0 || i===3 ? 0:6}
      let attempts=0
      while (!nav.follow(actor,it,.1) && attempts++<2500) {
        assert(nav.open(actor.x,actor.z),it.id)
      }
      Object.assign(g.player,{level:i,x:actor.x,z:actor.z})
      assert.equal(g.near()?.id,it.id)
      if(it.type==='portal')assert(g.nav[it.to].open(it.tx,it.tz),it.id)
    }
    for(const {route,kind} of l.patrols){
      for(const [x,z] of route)assert(nav.open(x,z),l.name+' '+kind+' '+x+','+z)
    }
  }
})

test('Missioni dei compagni, premi distinti e persistenti al checkpoint',()=>{
  const items=[]
  for(let i=0;i<4;i++) {
    items.push(item('n'+i,'note',i*3,0))
    items.push(item('q'+i,'art',i*3,4))
    items.push(item('h'+i,'hide',i*3,8))
  }
  items.push(item('chiave','gear',0,12),item('badge','gear',3,12),item('scala','gear',6,12))
  const g=setup({items})
  const base=g.player.maxCd
  for (const it of items) {
    Object.assign(g.player,{x:it.x,z:it.z})
    g.interact();g.interact()
  }
  assert(g.quests.every(q=>q.done && q.count===q.total))
  assert(g.s.bonus>0)
  assert(g.player.maxCd<base)
  g.call('kate');g.power()
  assert(g.s.decoy.ttl>22)
  g.s.time=LINOSA-.1;g.tick(.1)
  const h=setup({save:g.save,items})
  assert.deepEqual(h.quests,g.quests)
  assert.equal(h.score,g.score)
})

test('Riposo in cabina quando tutti i pacchi della tratta sono recuperati',()=>{
  const g=setup({items:[item('hub','hub')]})
  collect(g,8);g.rest()
  assert.equal(g.s.time,0)
  collect(g,10);g.rest()
  assert.equal(g.s.time,LINOSA)
  g.rest()
  assert.equal(g.s.time,LINOSA)
  collect(g,15);g.rest()
  assert.equal(g.s.time,LAMPEDUSA)
})

test('Cambio turno, evento dopo Linosa e premio di un contratto minuto',async()=>{
  const {levels}=await import('../src/world.js')
  const g=new Game(levels)
  const first=g.duty
  g.tick(241)
  assert.notEqual(g.duty.name,first.name)
  const s=g.s
  s.time=LINOSA-.1;g.tick(.1)
  assert.notEqual(g.duty.name,first.name)
  collect(g,12);s.time=LAMPEDUSA-.1;g.tick(.1)
  const c=g.contract
  assert(c?.seconds===60)
  const target=levels[3].items.find(i=>i.id===c.id)
  Object.assign(g.player,{x:target.x,z:target.z})
  g.trade(c.min);g.trade(c.min)
  assert(g.contract.done)
  assert.equal(s.cash,c.min+c.bonus)
  assert.equal(s.contracts,1)
  s.time+=59.9;g.tick(.2)
  assert.notEqual(g.contract.id,c.id)
  assert(!g.contract.done)
  assert.equal(s.contracts,1)
})

test('Partita simulata completa, 15 pezzi, 3 missioni, 12 contratti, 59 minuti',async()=>{
  // Il bot sceglie la direzione con la stessa griglia degli NPC e usa i comandi
  // di un giocatore. Nessun teletrasporto, oggetto iniettato o orologio alterato.
  // Il parametro numerico accanto a un oggetto attiva il potere a quella distanza.
  const {levels}=await import('../src/world.js')
  const g=new Game(levels)
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  function go(id,walkPower) {
    const p=g.player, l=p.level,nav=g.nav[l]
    const dest=levels[l].items.find(i=>i.id===id)
    assert(dest,'Oggetto assente '+id+' in '+l)
    let tries=0
    while(g.near()?.id!==id) {
      assert(g.playing && ++tries<1200,'Percorso interrotto per '+id+' a '+g.s.time+' s')
      if(walkPower && !p.cd && distance(dest,p)<walkPower) g.power()
      const direct=nav.clear(p,dest,.29)
      const target=direct?dest:nav.path(p,dest).find(c=>nav.clear(p,c,.29))
      assert(target,'Nessun percorso per '+id)
      const d=distance(p,target)
      const dt=Math.max(.00001,Math.min(.1,d/3.72))
      g.tick(dt,{x:(target.x-p.x)/d,z:(target.z-p.z)/d})
    }
    if(dest.hero && !p.fx) g.power()
    if(dest.dark && !g.s.light) g.toggleLight()
    g.interact()
    if(dest.type==='buyer') {
      assert.equal(g.contract.id,id)
      g.trade(g.contract.min)
    }
    if(dest.dark && g.s.light) g.toggleLight()
    if(dest.type==='piece') assert(g.s.pieces.includes(id),id)
    if(dest.type==='gear') assert(g.s.gear.includes(id),id)
  }
  function route(commands){
    for(const cmd of commands.split(/\s+/).filter(Boolean)){
      const [target,d]=cmd.split(':')
      if(target==='call') g.call(d)
      else if(target==='wait')g.tick(+d)
      else if(target==='time')g.tick(+d-g.s.time)
      else go(target,+d)
    }
  }
  route(`
    a1 n1 n2 call:miky chiave:12 n4 p2 call:barbara p4:13 h4 wait:50 hub
    call:miky p1:10 call:kate a2:12 p3 n3 h3 wait:55 hub
    down n5 badge call:giuseppe p5:12 a3 h7 wait:50 call:kate n6:62 call:barbara scala p6:15 p7 h6 wait:50 cab1
    up n7 a4 call:kate p8:12 p10 h11 wait:50 call:miky n8 p9:12 cab2 hub time:1920
  `)
  assert.equal(g.save.time,LINOSA)
  assert.equal(g.s.pieces.length,10)
  assert(g.quests.every(q=>q.done))
  route(`
    call:barbara p12:12 hub call:giuseppe p11:10 call:kate h3:16 wait:65 hub:47
    down call:miky p14:12 h6 wait:40 call:kate p13:36 call:miky cab1:50
    up call:barbara p15:16 cab2 hub time:2820
  `)
  assert.equal(g.save.time,LAMPEDUSA)
  assert.equal(g.s.pieces.length,15)
  assert.equal(g.s.notes.length,8)
  assert.equal(g.s.phase,'market')
  for(let lap=0;lap<2;lap++) {
    const start=LAMPEDUSA+lap*360
    route(`
      call:miky b1:12 h13 time:${start+60} call:barbara b0:25 h12 time:${start+120}
      call:kate b5:25 h13 time:${start+180} call:miky b4:24 h12 time:${start+240}
      call:barbara b3:25 h12 time:${start+300} call:miky b2:28 h13 time:${start+360}
    `)
  }
  assert.equal(g.s.contracts,12)
  assert.equal(g.s.sold,12)
  assert.equal(g.stock,3)
  assert(g.s.cash>0)
  assert.equal(g.s.time,3540)
  assert.equal(g.s.phase,'end')
})

test('Scadenze esatte a un cambio turno e dopo un intero viaggio',()=>{
  const g=setup()
  g.tick(240)
  assert.equal(g.s.turn,1)
  assert.equal(g.duty.seconds,240)
  collect(g,8)
  g.tick(LAMPEDUSA-240)
  assert.equal(g.s.time,LAMPEDUSA)
})

test('Un checkpoint locale incompleto non impedisce di avviare una nuova partita',()=>{
  const save={version:1,time:LINOSA}
  const g=setup({save})
  assert.equal(g.save,null)
  assert.equal(g.s.time,0)
})

test('Il riposo fa scadere poteri, esche e ricariche anche nel checkpoint',()=>{
  const g=setup({items:[item('hub','hub')]})
  collect(g,10)
  g.call('kate');g.power()
  assert(g.s.decoy)
  g.rest()
  assert.equal(g.s.decoy,null)
  assert.equal(g.player.fx,0)
  assert.equal(g.player.cd,0)
  g.resume()
  assert.equal(g.s.time,LINOSA)
  assert.equal(g.s.decoy,null)
})

test('Battute con voce dei protagonisti e avvisi della ronda con pausa',()=>{
  const g=setup({patrols:[patrol('carabiniere',[8,0])]})
  g.power()
  assert.equal(g.events.at(-1).speaker,'giuseppe')
  Object.assign(g.player,{x:8,z:2})
  g.tick(8)
  const lines=g.events.filter(e=>e.speaker==='carabiniere')
  assert.equal(lines.length,1)
  assert(lines[0].text.length>0)
})

test('Incarichi facoltativi, ruolo, distanza, radar, scadenza e raccolta indipendente',async()=>{
  const {levels}=await import('../src/world.js')
  const g=new Game(levels)
  const {target,hero}=g.job
  assert.equal(g.job.step,0)
  assert.equal(g.job.total,2)
  g.call('kate')
  g.regroup(target.level,target.x,target.z)
  g.toggleRadar()
  g.tick(.1)
  assert.equal(g.job.step,0)
  g.call(hero)
  g.regroup(target.level,target.x+2.01,target.z)
  g.tick(.1)
  assert.equal(g.job.step,0)
  g.toggleRadar()
  g.player.x=target.x+1.85
  g.tick(.1)
  assert.equal(g.job.step,0)
  g.toggleRadar()
  g.tick(.1)
  assert.equal(g.job.step,1)
  const next=g.job.target
  g.s.pieces.push('p1')
  assert.deepEqual(g.job.target,next)
  g.regroup(0)
  g.tick(240-g.s.time)
  assert.equal(g.job.step,0)
  assert.equal(g.s.jobs,0)
  assert.equal(g.s.bonus,0)
})

test('I dodici incarichi hanno mete navigabili, assegnano il premio una volta e terminano in piazza',async()=>{
  const {levels}=await import('../src/world.js')
  const g=new Game(levels.map(l=>({...l,patrols:[]})))
  // Tutti i pacchi sono già stati raccolti. La traccia deve restare visibile.
  collect(g,15)
  const titles=new Set()
  for(let turn=0;turn<12;turn++) {
    assert.equal(g.s.turn,turn)
    const {title,total}=g.job
    titles.add(title)
    assert(total>=2)
    for(let i=0;i<total;i++) {
      const {hero,target,step,text}=g.job
      const {level,x,z}=target
      assert.equal(step,i)
      assert(text && target.label)
      assert(level>=0 && level<3)
      assert(g.nav[level].path({x:0,z:level===0?0:6},target).length>0)
      g.call(hero)
      g.regroup(level,x,z)
      if(!g.s.radar)g.toggleRadar()
      if(!g.player.fx)g.power()
      if(!g.s.light)g.toggleLight()
      g.tick(.1,walk(0,0,true))
      assert.equal(g.job.step,i+1,title)
      assert.equal(g.job.done,i+1===total)
    }
    g.tick(.5,walk(0,0,true))
    assert.equal(g.s.jobs,turn+1)
    assert.equal(g.s.bonus,25*(turn+1))
    g.tick(Math.min((turn+1)*240,LAMPEDUSA)-g.s.time)
  }
  assert.equal(titles.size,12)
  assert.equal(g.job,null)
  assert.equal(g.s.phase,'market')
  assert.equal(g.save.jobs,12)
})

test('Linosa conserva la tappa in corso al riavvio e non duplica punti o inventario',async()=>{
  const {levels}=await import('../src/world.js')
  const g=new Game(levels)
  g.tick(LINOSA)
  g.s.gear.push('chiave')
  const advance=game=>{
    const {target,hero}=game.job
    game.call(hero)
    game.regroup(target.level,target.x,target.z)
    game.power()
    if(!game.s.light)game.toggleLight()
    if(!game.s.radar)game.toggleRadar()
    game.tick(.1,walk(0,0,true))
  }
  advance(g)
  const progress=g.job
  assert.equal(progress.step,1)
  assert(g.events.some(event=>event.type==='autosave'))
  g.resume()
  assert.deepEqual(g.job,progress)
  assert.equal(g.s.time,LINOSA)
  assert.deepEqual(g.s.gear,[])
  const h=new Game(levels,JSON.parse(JSON.stringify(g.save)))
  assert.deepEqual(h.job,progress)
  for(let i=1;i<progress.total;i++)advance(h)
  assert(h.job.done)
  h.resume()
  assert(h.job.done)
  assert.equal(h.s.jobs,1)
  assert.equal(h.s.bonus,25)
  h.tick(.1)
  h.resume()
  assert.equal(h.s.bonus,25)
})
