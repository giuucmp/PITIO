// FULLTIME=1 node tests/adventure.mjs
// Il controller riceve soltanto comandi touch e la lettura del percorso.
// Le attese usano l'orologio osservato in partita, anche in caso di rallentamenti.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {LINOSA,LAMPEDUSA,END} from '../src/game.js'

export async function natural({p,play,walk,tap,hud,read,wait,show,log,out,errors}){
 const journal=[],retries=[0,0,0]
 const started=Date.now()
 const wall=()=>Math.round((Date.now()-started)/10)/100
 const report=async(label,photo=false)=>{
  const s=await read()
  const at={label,wall:wall(),game:+s.time.toFixed(2),mode:s.mode,phase:s.phase,checkpoint:s.checkpoint,
   pieces:s.pieces.length,hero:s.id,hidden:s.hidden,area:s.level,heat:Math.round(s.heat),
   jobs:s.jobs,wc:s.wc,contracts:s.contracts,sold:s.sold,cash:s.cash,score:s.score}
  journal.push(at)
  log(label,JSON.stringify(at))
  await writeFile(join(out,'tempi.json'),JSON.stringify({started:new Date(started),retries,journal},null,2))
  if(photo)await show(label)
  return s
 }
 const until=async(target)=>{
  let heartbeat=0
  for(;;){
   const s=await read()
   assert.ok(s.time<wall()+.5,'L’orologio di gioco supera il tempo reale')
   if(['lost','caught'].includes(s.phase))throw Error(s.phase)
   if(s.time>=target-.0001)return s
   assert.equal(s.mode,'game','Attesa interrotta da una sequenza')
   assert.equal(s.overlay,'','Attesa interrotta da un pannello')
   assert.ok(s.hidden||s.level===0&&Math.hypot(s.x,s.z)<=4,'Attesa fuori dal riparo')
   if(s.time>=heartbeat){
    log('In navigazione',s.phase,Math.round(s.time)+'/'+target+' s',s.pieces.length+' pezzi',s.hidden?'riparo':'cabina')
    heartbeat=s.time+115
   }
   await wait(Math.max(28,Math.min(15000,(target-s.time)*1000-150)))
  }
 }
 const arrive=async(name,t)=>{
  const s=await until(t)
  assert.equal(s.checkpoint,t)
  assert.equal(s.mode,name)
  await wait(1850)
  await report('scalo-'+name.toLowerCase(),true)
  await hud()
  await report('ripresa-'+name.toLowerCase(),true)
 }
 async function firstLeg(){
  // Prima staffetta. Il radar va acceso sul telefono prima del giornale di bordo.
  await walk('hub')
  await tap('interact');await show('briefing');await tap('track')
  await tap('phone');await show('cellulare');await tap('radar')
  await hud()
  await play('a1 n1 n2')
  await report('staffetta-giornale',true)
  await play('call:miky chiave:12 n4 p2 call:barbara p4:13 h4')
  await until(90)
  await play('hub:34 call:miky')
  // Il diversivo di Miky resta attivo quando la squadra passa a Giuseppe.
  await walk('p1',9)
  await play('call:giuseppe p1:9')
  await report('staffetta-salottino',true)
  await play('call:kate a2:12 p3 n3 h3')
  await report('prua',true)
  await until(318)
  await play('hub:47')
  await until(485)
  await play('wc hub')
  await report('ritorno-in-cabina',true)
  // Luci di cortesia. Kate lascia il vassoio e passa il controllo al compagno.
  await play('call:miky down n5 badge:11 call:kate')
  await walk('p5',7)
  await play('call:giuseppe p5:12 a3 h7')
  await report('garage-poppa',true)
  await until(963)
  // Manutenzione delle telecamere, poi passaggio per il ponte scoperto.
  await play('call:kate n6:62 call:barbara scala p6:15 p7 h6')
  await report('garage-prua',true)
  await until(1050)
  await play('call:miky cab1:45 up n7 a4 call:kate p8:12 p10 h11')
  await report('ponte-sole',true)
  await until(1145)
  await play('n8:57 call:miky p9:12 cab2 hub')
  const s=await report('prima-del-primo-scalo',true)
  assert.ok(s.pieces.length>=8)
  await until(1650)
  await tap('phone');await tap('quests');await show('incarichi');await tap('phone');await tap('close')
  await hud()
  await arrive('Linosa',LINOSA)
 }
 async function secondLeg(){
  // Se un passaggio si rivela troppo pericoloso, dopo il nuovo imbarco a
  // Linosa tentiamo un percorso più corto conservando i pezzi del salvataggio.
  if(retries[1]<2){
   await play('call:barbara p12:12 hub call:kate')
   await walk('p11',28)
   await play('call:giuseppe p11:10 call:kate h3:16')
   await report('cassaforte',true)
   await until(LINOSA+119)
   await play('hub:47 down call:miky p14:12 h6')
   await report('vano-motore',true)
   await until(2405)
   if(!retries[1])await play('call:kate p13:36')
   await play('call:miky cab1:50 up call:barbara p15:36 h10')
   await report('ponte-del-mattino',true)
  }
  await arrive('Lampedusa',LAMPEDUSA)
 }
 async function market(){
  await play('call:miky')
  await tap('phone');await tap('market');await show('fum-io')
  await tap('phone');await tap('close');await hud()
  const stock=(await read()).pieces.length
  // Una trattativa per giro. Si conservano almeno tre pezzi e si aspetta
  // la scadenza del dodicesimo giro, senza il comando di chiusura anticipata.
  for(let turn=0;turn<Math.min(stock-3,12);turn++){
   const before=turn===0?await read():await until(LAMPEDUSA+turn*60+.4)
   const id=before.order
   const destination=['b1','b2','b3'].includes(id)?'h13':'h12'
   await walk(id,36)
   await tap('interact')
   await p.locator('[data-buyer="'+id+'"]').waitFor()
   await p.locator('[data-bid]').last().tap()
   if(turn===0||turn===5)await show('offerta-'+(turn+1))
   await tap('trade')
   if((await read()).overlay==='buyer'){
    if(turn<3)await show('controfferta-'+(turn+1))
    await tap('trade')
   }
   await hud()
   const sale=await report('contratto-'+(turn+1),turn<2||turn===11)
   assert.equal(sale.sold,before.sold+1)
   await play(destination)
  }
  await until(END)
  await p.locator('.results').waitFor()
 }
 await show('titolo')
 await tap('start')
 await report('partenza')
 for(const [second,title] of [[3,'porto'],[12,'squadra'],[27,'cinofila'],[42,'sequestro'],[51,'carrello']]){
  await p.waitForFunction(t=>watchPath().mode==='intro'&&watchPath().elapsed>=t,second,{timeout:25000})
  await show(title)
 }
 await hud()
 await report('cabina',true)
 for(const [idx,leg] of [firstLeg,secondLeg,market].entries()){
  for(;;){
   try{
    await leg()
    break
   }catch(error){
    const s=await read()
    if(s.phase!=='caught'||retries[idx]>=3)throw error
    retries[idx]++
    await report('petrusa-'+idx+'-'+retries[idx],true)
    await tap('retry');await hud()
    const back=await report('riprova-'+idx+'-'+retries[idx],true)
    assert.ok(Math.abs(back.time-[0,LINOSA,LAMPEDUSA][idx])<2)
   }
  }
 }
 await wait(700)
 const result=await report('fine',true)
 assert.deepEqual(errors,[])
 assert.equal(result.phase,'end')
 assert.equal(result.time,END)
 assert.ok(result.sold>=2&&result.pieces.length>=8)
 assert.ok(wall()>=END+59)
 log('Partita naturale completa',JSON.stringify({wall:wall(),retries,...result}))
}
