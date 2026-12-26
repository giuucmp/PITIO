// Verifica l'avvio compatto, il ritorno a bordo e la priorità del focus.
import {tour,visible,check} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
const sizes=[[280,280],[280,344],[280,550],[320,320],[320,344],[320,420],[320,568],[339,354],[340,340],[352,340],[360,380],[375,395],[390,417],[390,480],[390,844],[430,430],[480,440],[512,512],[540,480],[561,535],[568,320],[640,560],[720,720],[720,780],[844,390],[932,430],[768,1024],[1366,768]]
if(process.env.PITIO_SWEEP) {
 for(const h of [278,302,320,344,396,406,428,461,491,520,531,551,598,615,656,683,707,800,1024]){
  for(const ratio of [.56,.765,.93,.94,.948,1,1.07,1.26,1.63,2.1,2.83]){
   const w=Math.max(280,Math.round(h*ratio))
   if(w<=1920&&!sizes.some(v=>v[0]===w&&v[1]===h))sizes.push([w,h])
  }
 }
}
await tour(process.env.PITIO_OUT||'imbarco-tastiera',async({phone,shot})=>{
 const p=await phone(390,844,false),failures=[]
 await p.evaluate(()=>document.fonts.ready)
 for(const saved of [false,true]){
  await p.evaluate(saved=>{
   document.getElementById('restart').hidden=!saved
   if(saved)document.getElementById('startLabel').textContent='Continua'
  },saved)
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))
   const errors=await check(p,'#menu button,#tools button')
   const overlap=await p.evaluate(()=>{
    let issues=[]
    const b=id=>document.querySelector(id).getBoundingClientRect()
    const cut=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2
    for(const a of ['#brand','.strap','#menu footer']) {
     const box=b(a)
     if(!box.width||!box.height)continue
     if(box.left<-.75||box.top<-.75||box.right>innerWidth+.75||box.bottom>innerHeight+.75)issues.push(a+' tagliato')
     for(const sel of ['#tools','.actions'])if(cut(box,b(sel)))issues.push(a+' × '+sel)
    }
    for(const button of document.querySelectorAll('#menu button'))if(button.scrollWidth>button.clientWidth+1)issues.push(button.id+' testo')
    return issues
   })
   errors.push(...overlap)
   if(errors.length)failures.push([saved,width,height,errors])
   if(errors.length||[280,320,375,390,512,568,720,844].includes(width))await shot(p,(saved?'rientro-':'prima-')+height)
  }
 }
 console.log('Interfaccia',sizes.length*2,'casi',JSON.stringify(failures))
 await p.setViewportSize({width:844,height:390})
 await p.evaluate(()=>qa.mode('game'))
 await visible(p,'#hud')
 const reached=async()=>p.evaluate(()=>document.activeElement?.dataset.do==='phone')
 for(let i=0;i<24&&!await reached();i++)await p.keyboard.press('Tab')
 assert.ok(await reached(),'Il telefono non riceve il focus')
 await p.keyboard.press('Space')
 await visible(p,'.panel.phone')
 assert.equal(await p.evaluate(()=>qa.g.s.thermal||0),0)
 console.log('Il tasto spazio ha aperto il telefono senza attivare il potere')
 assert.deepEqual(failures,[])
})

