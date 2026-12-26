import {tour,visible} from './viaggio-edge.mjs'
import assert from 'node:assert/strict'
const sizes=[[390,844],[844,390],[568,320],[320,568]]
await tour('mano-diretta',async({phone,shot})=>{
 const p=await phone()
 for(const [w,h] of sizes){
  await p.setViewportSize({width:w,height:h})
  await p.evaluate(()=>{
   qa.state.game=new qa.Game(qa.levels)
   const g=qa.g
   g.regroup(0,-36.5,5.67)
   Object.assign(g.s,{light:true,briefed:true,grace:20})
   qa.mode('game')
   Object.assign(qa.look.view,{yaw:Math.PI,pitch:.42})
  })
  await p.waitForTimeout(500)
  const frame=await p.evaluate(()=>({
   points:qa.points().map(v=>({...v,occluded:document.elementFromPoint(v.x,v.y)?.id})),
   chosen:qa.g.near()?.id
  }))
  console.log(w,h,frame)
  await shot(p,'doppio')
  assert.equal(frame.chosen,'n4')
  assert.equal(frame.points.length,2)
  const target=frame.points.find(p=>p.id==='p2')
  assert.equal(target.occluded,'screen')
  await p.evaluate(()=>{globalThis.fingers=[]
   for(const t of ['pointerdown','pointerup','click'])document.addEventListener(t,e=>fingers.push([e.target.id,e.target.tagName,e.clientX,e.clientY,t]),{capture:true,once:true})
  })
  await p.touchscreen.tap(Math.round(target.x),Math.round(target.y))
  console.log(await p.evaluate(()=>({fingers,state:qa.state.panel,near:qa.g.near()?.id,pieces:qa.g.s.pieces})))
  await p.waitForFunction(()=>qa.g.s.pieces.includes('p2'),undefined,{timeout:1600})
  assert.deepEqual(await p.evaluate(()=>qa.g.s.notes),[])
  await p.waitForTimeout(350)
  const note=await p.evaluate(()=>qa.points().find(p=>p.id==='n4'))
  assert.ok(note)
  await p.touchscreen.tap(note.x,note.y)
  await visible(p,'.panel .paper')
  await shot(p,'raccolta')
  assert.equal(await p.evaluate(()=>qa.g.s.pieces.length),1)
  await p.locator('[data-do="close"]:visible').first().tap()
 }
},'qa.points=()=>tappable.targets(innerWidth,innerHeight)')
