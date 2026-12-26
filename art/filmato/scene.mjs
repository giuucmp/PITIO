import assert from 'node:assert/strict'

async function sbarco({tap,wait,mark,hud,p}){
 await tap('phone')
 await wait(640)
 await tap('depart')
 await wait(620)
 await tap('sail:lampedusa')
 await p.locator('#film:visible').waitFor()
 await mark('sbarco')
 await hud()
 await mark('piazza')
 await wait(330)
}

async function mercato({tap,wait,mark,reach,move,camera,p,hud}){
 // I clienti possono rispondere anche con il timer della trattativa fermo.
 // Lascia terminare la battuta effettivamente partita prima di chiudere il pannello.
 const ascolta=async()=>{
  const secondi=await p.evaluate(()=>{
   const voce=ripresa.voci.at(-1)
   if(!voce?.path.startsWith('/voices/cliente')||voce.end)return 0
   return Math.max(0,voce.at+voce.duration-ripresa.master.context.currentTime+.09)
  })
  if(secondi)await wait(secondi*1000)
 }
 await move(1670,{x:.38,z:-.85,toYaw:.239,toPitch:.123})
 await mark('palme')
 await reach('b1',.88,1.64)
 await mark('cliente')
 await wait(465)
 await tap('interact')
 await p.locator('#price').waitFor()
 await mark('richiesta')
 await wait(945)
 await ascolta()
 // Sergio vuole parlare con Giuseppe. Il cambio passa dal tasto
 // della richiesta personale e lascia il compagno nella sua posizione.
 await tap('call:giuseppe')
 await hud()
 await mark('chiamata')
 await reach('b1',.88,1.54)
 await camera(-.295,.14,675)
 await wait(190)
 await tap('interact')
 await p.locator('[data-push]').waitFor()
 await mark('offerta')
 await wait(730)
 await p.locator('[data-push]').tap()
 await wait(570)
 await ascolta()
 await tap('trade')
 await p.locator('[data-counter]').waitFor()
 const counter=await mark('rilancio')
 assert.equal(counter.cliente,'Sergio')
 assert.equal(counter.prezzo,54)
 // Nel film si può rilanciare mentre Sergio parla. Il trailer raccoglie
 // invece i due tocchi e la conferma in un singolo estratto da 2,5 s.
 const trailer=process.env.RITMO==='trailer'
 if(trailer){await wait(720);await ascolta()}
 else await wait(1210)
 await p.locator('[data-delta="1"]').tap()
 await mark('aumento')
 await wait(trailer?280:470)
 await p.locator('[data-delta="1"]').tap()
 await p.locator('.fumAdvice.matched').waitFor()
 const even=await mark('pari')
 assert.equal(even.prezzo,56)
 await wait(1080)
 await ascolta()
 await tap('trade')
 await hud()
 const sale=await mark('vendita')
 assert.equal(sale.cash,87,'Vendita a Sergio con bonus contratto e richiesta personale')
 assert.equal(sale.sold,1)
 await wait(2880)
 if(await p.evaluate(()=>ripresa.voci.some(v=>v.path.endsWith('cliente1-sold.mp3'))))await wait(2300)
 await tap('phone')
 await wait(660)
 await tap('market')
 await mark('fumio')
 await wait(1320)
 await tap('confirmFinish')
 await wait(630)
 await tap('finish')
 await p.locator('.results').waitFor()
 await mark('punteggio')
 await wait(5400)
}

export const scene={
 trattativa:{
  id:'kate',level:3,pieces:[2,3,6,9,10,7,1,8],gear:['chiave','badge','scala'],subito:true,
  play:mercato
 },
 barbara:{
  id:'barbara',level:2,x:22.75,z:1.55,pieces:[2,3,6,9,10],gear:['chiave','badge','scala'],delay:1240,
  async play({tap,wait,move,mark,camera}){
   await move(1270)
   await mark('sguardo')
   await tap('power')
   await camera(-.34,.116,1710)
   await wait(730)
   await mark('cuore')
   await wait(730)
   await move(1890,{x:.275,z:-.945,toYaw:-.195,toPitch:.105})
   await mark('passaggio')
   await camera(-.93,.085,990)
   await wait(310)
  }
 },
 buio:{
  id:'giuseppe',level:1,x:39.25,z:-6.15,heroYaw:Math.PI*.5,pieces:[2,3,6,9,10],
  gear:['chiave','badge','scala'],radar:true,delay:8350,
  async setup({camera}){await camera(Math.PI*.5,.12,790)},
  async play({tap,wait,move,mark,camera,reach,solve}){
   await move(2930,{z:-.91,toPitch:.19})
   await mark('deposito')
   await wait(390)
   await tap('light')
   await wait(280)
   await camera(Math.PI*.5+.227,.343,775)
   await reach('p7',.73,1.31)
   await mark('trovato')
   await wait(355)
   await tap('interact')
   await mark('sigillo')
   await wait(555)
   await solve()
   await mark('raccolto')
   await wait(715)
   await camera(-1.9,.17,940)
   await wait(420)
  }
 },
 termica:{
  id:'giuseppe',level:1,x:51.89,z:-5.35,heroYaw:Math.PI*.5,pieces:[2,3,6,9,10,7],
  gear:['chiave','badge','scala'],radar:true,delay:20100,
  posa(g){
   g.s.light=true
   Object.assign(g.s.heroes.find(h=>h.id==='barbara'),{x:-8.77,z:-1.77})
  },
  async setup({camera,tap,hud,wait,read}){
   // Precarica il ponte cabine prima della chiamata registrata. Rientra
   // dal titolo con Continua per ripartire dallo stesso scalo sul ponte 1.
   for(const id of ['phone','crew','call:barbara'])await tap(id)
   await hud()
   await wait(550)
   for(const id of ['pause','confirmHome','home','start'])await tap(id)
   await hud()
   assert.equal((await read()).id,'giuseppe')
   await camera(-1.9,.17,850)
  },
  async play({tap,wait,move,camera,mark,hud,reach}){
   await wait(345)
   await tap('power')
   await mark('termica')
   await camera(-1.395,.128,950)
   await move(2050,{z:-.91,toPitch:.16})
   await mark('uscita')
   await wait(330)
   await tap('phone')
   await wait(910)
   await tap('crew')
   await wait(910)
   await tap('call:barbara')
   await hud()
   await mark('risposta')
   await camera(0,.175,895)
   await wait(345)
   await reach('wc',.8,1.41)
   await mark('soglia')
   await wait(395)
   await tap('interact')
   await mark('porta')
   await hud()
   await mark('corridoio')
   await wait(475)
  }
 },
 bitcoin:{
  id:'giuseppe',level:1,x:51.89,z:-5.35,pieces:[2,3,6,9,10,7],gear:['chiave','badge','scala'],delay:36600,
  posa(g){
   Object.assign(g.s.heroes.find(h=>h.id==='miky'),{x:14.2,z:-.05,level:0})
   Object.assign(g.s.heroes.find(h=>h.id==='kate'),{x:-19.1,z:-6.38,level:2})
   Object.assign(g.s.heroes.find(h=>h.id==='barbara'),{x:-21.8,z:4.7,level:2})
  },
  async setup({camera}){await camera(.685,.128,620)},
  async before({tap,wait,hud}){
   await tap('phone')
   await tap('crew')
   await tap('call:miky')
   await hud()
   await wait(2090)
  },
  async play({tap,wait,mark,move,camera,reach}){
   await move(970,{z:-.94,toYaw:.822})
   await tap('power')
   await mark('bitcoin')
   await camera(.664,.096,1060)
   await move(1060,{x:.43,z:-.51,toYaw:1.021,toPitch:.142})
   await mark('ritirata')
   await wait(655)
   await camera(-2.683,.303,1620)
   await reach('p1',.778,1.39)
   await mark('salottino')
   await wait(690)
   await tap('interact')
   await mark('bottino')
   await wait(2930)
  }
 },
 arancina:{
  id:'kate',level:2,x:-19.1,z:-6.04,heroYaw:-Math.PI*.5,pieces:[2,3,6,9,10,7,1],
  gear:['chiave','badge','scala'],at:62.56,radar:false,fromMarket:true,
  async setup({camera,tap,wait}){
   await camera(-Math.PI*.5,.135,750)
   await tap('phone');await tap('radar');await wait(480)
   await tap('phone');await tap('radar')
  },
  async play(tools){
   const {tap,wait,mark,move,camera,reach,solve}=tools
   // Lancia prima dell'arrivo di Rex e passa dal lato del parapetto.
   await move(1360,{x:.005,z:-.975,toPitch:.198})
   await tap('power')
   await mark('esca')
   await camera(-1.198,.248,415)
   await mark('lancio')
   await move(855,{x:.73,z:.21,toYaw:-2.18,toPitch:.275,accel:105,brake:124})
   await mark('scarto')
   await camera(-1.71,.258,446)
   await reach('p8',.8,1.46)
   await mark('scialuppa')
   await wait(375)
   await tap('interact')
   await mark('sigillo')
   await wait(250)
   await solve()
   await mark('otto')
   await wait(335)
   await camera(-2.635,.112,2090)
   await wait(1175)
   await sbarco(tools)
   if(!process.env.SOLO_SBARCHI)await mercato(tools)
  }
 }
}
