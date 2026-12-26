// Posizioni delle prove, non modifiche al gioco. Ogni puzzle si risolve
// leggendo i suggerimenti visibili (lancetta, scontrino, carte e note).
import assert from 'node:assert/strict'
import {subjects} from '../../src/fotocamera-obiettivi.js'

async function wave({p,act,drag,mark,screen,wait}){
 await wait(680)
 for(let channel=0;channel<2;channel++){
  for(const name of ['freq','gain']){
   const dial=p.locator('[data-dial="'+name+'"]')
   const {x,y,end}=await dial.evaluate(e=>{
    const f=e.closest('label'),bar=f.querySelector('i').getBoundingClientRect()
    const tick=f.querySelector('u').getBoundingClientRect()
    return {x:bar.x+bar.width*Number(e.value)/100,y:bar.y+bar.height/2,end:tick.x+tick.width/2}
   })
   if(Math.abs(x-end)>2)await drag({x,y},{x:end,y},Math.min(860,285+Math.abs(x-end)*2.1))
   await wait(140)
   assert(await dial.evaluate(e=>e.closest('label').classList.contains('locked')),'Indice fuori bersaglio')
  }
  await mark('canale'+(channel+1))
  if(channel===0)await screen('frequenza')
  await wait(400)
  await act('tune')
  await wait(290)
 }
}
async function orders({p,mark,act,screen,wait}){
 await wait(810)
 const buttons=await p.locator('.acFood button span').allTextContents()
 for(let n=0;n<2;n++){
  const order=(await p.locator('.acOrder span').allTextContents()).map(s=>s.replace(/^\d+/,''))
  assert.equal(order.length,n+3)
  for(const [i,item] of order.entries()){
   assert(buttons.includes(item))
   await act('add'+buttons.indexOf(item))
   await wait([312,401,297,330][i])
  }
  await mark('vassoio'+(n+1))
  if(n)await screen('comanda')
  await wait(205)
  await act('serve')
  if(!n)await wait(630)
 }
}
async function band({p,act,step,wait,mark,screen}){
 const count=await p.locator('.acRiff i').count()
 await wait(630)
 await act('start')
 await mark('attacco')
 for(let i=0;i<count;i++){
  // La fascia del gioco è all'80% della pista. L'anticipo compensa
  // esclusivamente il tempo di invio del tocco al compositore di Edge.
  const pad=await step(()=>{
   const note=document.querySelector('.acGem.ready:not([hidden])')
   if(!note||parseFloat(note.style.top)<78.6)return
   const b=note.closest('.acTrack').querySelector('button.ready')
   if(!b)return
   const r=b.getBoundingClientRect()
   return {x:r.x+r.width/2,y:r.y+r.height/2}
  },undefined,i?1700:3800)
  const {x,y}=await pad.jsonValue()
  await p.touchscreen.tap(x,y)
  if(i===4){
   await mark('ritmo')
   await screen('orchestra')
  }
  if(i<count-1)assert.equal(await p.locator('.acRiff i.played').count(),i+1)
 }
 await mark('accordo')
}
async function pairs({p,act,wait,mark,screen}){
 await wait(460)
 await act('peek')
 await wait(530)
 const faces=await p.locator('.acTag.face').evaluateAll(a=>a.map(e=>e.getAttribute('aria-label')))
 assert(faces.length>=6)
 await mark('carte')
 await screen('memoria')
 await p.locator('.acTag.face').first().waitFor({state:'hidden'})
 for(const label of new Set(faces)){
  const a=faces.indexOf(label),b=faces.lastIndexOf(label)
  assert.notEqual(a,b)
  await wait(274)
  await act('tag'+a)
  await wait(236)
  await act('tag'+b)
 }
}
async function endNote({step,visible,mark,wait,screen}){
 await visible('.stOpen')
 await step(()=>!!watchShot().memo)
 await mark('premio')
 await wait(1080)
 await screen('finale')
 await step(()=>!watchShot().speaking&&!watchShot().memo,null,12000)
 await mark('saluto')
 await wait(570)
}
const runway=[-8,2,0,0]
const trio=[-8,2,5,1]

export const shots={
 titolo:{title:true,start:[-19.75,5.51],async play({pressStart,wait,screen}){
  await wait(1480)
  await screen('titolo')
  await wait(1220)
  await pressStart()
  await wait(580)
 }},
 partenza:{start:[-19.75,5.51],yaw:1.28,pitch:.073,
  async play(a){
   const {run,mark,wait,look,screen,phone,threads,episode}=a
   await run(-10.54,5.9,1.876,.096)
   await mark('coperta')
   await wait(230)
   await screen('coperta')
   await phone(1060)
   await threads(1230)
   await screen('storie')
   await wait(540)
   await episode(1)
   await look(2.31,.158,890)
   await wait(340)
  }
 },
 radio:{level:0,start:[17.4,3.15],yaw:-.32,pitch:.124,track:1,
  async play(a){
   await a.run(14.68,-2.91,-1.23,.335)
   await a.mark('radio')
   await a.wait(390)
   await a.screen('radio')
   await a.wait(390)
   await a.enter('wave')
   await wave(a)
   await a.won(1,1)
   await a.look(-.75,.215,950)
   await a.wait(625)
  }
 },
 bivio:{start:[-29.22,9.3],yaw:-1.67,pitch:.064,track:1,steps:[0,1,0,0],
  async play(a){
   await a.run(-37.12,8.59,-.94,.298)
   await a.mark('parabola')
   await a.wait(360)
   await a.screen('parabola')
   await a.wait(480)
   await a.enter('choice')
   await a.wait(860)
   await a.screen('scelta')
   await a.wait(1220)
   await a.act('route0')
   await a.won(1,2)
   await a.look(-1.88,.078,1180)
   await a.wait(530)
  }
 },
 abito:{hero:'barbara',start:[.45,4.23],yaw:-.37,pitch:.108,track:0,steps:[-3,2,0,0],
  async play(a){
   await a.run(-2.75,-.53,-1.13,.263)
   await a.mark('vestito')
   await a.wait(485)
   await a.screen('abito')
   await a.wait(520)
   await a.enter('pairs')
   await pairs(a)
   await a.won(0,4)
   await a.look(-.61,.14,830)
   await a.wait(550)
  }
 },
 diva:{hero:'barbara',level:0,start:[-43.1,-.28],yaw:-1.51,pitch:.124,track:0,steps:[-7,2,0,0],
  async play(a){
   await a.run(-50.24,.68,-2.78,.289)
   await a.mark('palco')
   await a.wait(535)
   await a.screen('palco')
   await a.hit('power')
   await a.mark('potere')
   // Dal microfono al brigadiere che accorre al richiamo di Barbara.
   await a.look(1.055,.128,2050)
   await a.screen('sguardi')
   await a.wait(430)
   await a.look(.818,.162,1280)
   await a.screen('cuori')
   await a.step(()=>!watchShot().speaking)
   await a.wait(610)
   await a.hit('interact')
   await a.won(0,8)
   await endNote(a)
  }
 },
 cucina:{hero:'kate',level:0,start:[8.34,4.26],yaw:-.13,pitch:.139,steps:runway,crewAway:true,
  async play(a){
   await a.phone(760)
   await a.threads(910)
   await a.episode(3)
   await a.run(7.4,-1.03,.67,.342)
   await a.mark('carrello')
   await a.wait(425)
   await a.screen('carrello')
   await a.wait(456)
   await a.enter('menu')
   await orders(a)
   await a.won(3,1)
   await a.look(.25,.125,930)
   await a.wait(715)
  }
 },
 basso:{hero:'miky',start:[9.65,4.23],yaw:1.38,pitch:.097,track:2,steps:[-8,2,2,1],
  async play(a){
   await a.run(14.92,4.05,2.104,.263)
   await a.mark('basso')
   await a.wait(450)
   await a.screen('basso')
   await a.wait(570)
   await a.enter('beat')
   await band(a)
   await a.won(2,3)
   await a.look(1.607,.09,1410)
   await a.wait(425)
  }
 },
 disco:{hero:'miky',level:0,start:[-10.81,5.98],yaw:.61,pitch:.145,track:2,steps:trio,crewAway:true,
  async play(a){
   await a.run(-6.58,3.80,-.95,.328)
   await a.mark('mixer')
   await a.wait(530)
   await a.screen('mixer')
   await a.wait(510)
   await a.enter('beat')
   await band(a)
   await a.won(2,6)
   await endNote(a)
  }
 }
}

// Le quattro immagini si scattano nel gioco, in ordine e nello stesso
// profilo effimero. Il gioco stesso scrive il rullino e compone il ricordo.
const itinerary=[
 ['agrumi',22.3,1,1,2],['arancine',49.87,1.41,2],['piano',-51.32,1.11,1],['faro',-47.46,-4.67,1]
]
for(const [index,[id,x,z,zoom,spot=0]] of itinerary.entries()){
 const obj=subjects.find(s=>s.id===id),[px,y,pz]=obj.spots[spot]
 const yaw=Math.atan2(px-x,z-pz),pitch=Math.atan2(1.6-y,Math.hypot(px-x,pz-z))
 const last=index===itinerary.length-1
 shots[id]={
  start:[x,z],level:obj.level,yaw:yaw+(last?.621:-.324),pitch:pitch+.115,
  hero:['giuseppe','kate','miky','barbara'][index],steps:[-8,2,6,1],
  async before(a){
   if(index===0)return
   await a.hit('phone');await a.hit('camera')
   await a.visible('.fc-live')
   await a.step(n=>Number(document.querySelector('.fc-gallery b').textContent)===n,index)
  },
  async play(a){
   if(index===0){
    await a.phone(715);await a.hit('camera');await a.idle();await a.visible('.fc-live')
    await a.wait(325)
   }
   await a.mark('mirino')
   await a.look(yaw,pitch,last?1030:590)
   if(zoom!==1){await a.wait(125);await a.fc('zoom:'+zoom)}
   await a.step(label=>document.querySelector('.fc-mark.is-ready span')?.textContent===label,obj.title,2500)
   await a.mark('centrato')
   await a.wait(last?510:335)
   await a.screen('mirino')
   await a.fc('shutter')
   await a.mark('scatto')
   await a.step(n=>Number(document.querySelector('.fc-album small').textContent.split('/')[0])===n,index+1)
   await a.mark('salvata')
   await a.wait(last?1530:970)
   await a.screen('scatto')
   if(last){
    await a.fc('album');await a.visible('.fc-reward.is-won')
    await a.mark('album')
    await a.wait(1090)
    await a.fc('reward')
    await a.visible('.fc-save')
    await a.mark('ricordo')
    await a.wait(960)
    await a.screen('ricordo')
    await a.wait(2390)
   }
  }
 }
}
