import {tour,visible} from './viaggio-edge.mjs'
import {objects} from '../src/world.js'
import assert from 'node:assert/strict'

await tour('mano-scale',async({phone,shot})=>{
 const page=await phone(844,390)
 const failures=[]
 for(const [w,h] of [[844,390],[812,375],[568,320],[390,844]]){
  await page.setViewportSize({width:w,height:h})
  for(const [id,yaw] of [['p10',-Math.PI/2],['p6',Math.PI/2],['n4',Math.PI+.46]]){
   const item=objects[id],note=id==='n4'
   await page.evaluate(({item,yaw,note})=>{
    if(qa.state.panel)qa.close()
    const g=qa.state.game=new qa.Game(qa.levels)
    const x=note?-36.5:item.x-1.48*Math.sin(yaw),z=note?5.67:item.z+1.48*Math.cos(yaw)
    g.regroup(item.level,x,z)
    Object.assign(g.s,{light:true,briefed:true,grace:20,gear:['scala','badge','chiave']})
    qa.mode('game')
    Object.assign(qa.look.view,{yaw:note&&innerHeight>innerWidth?Math.PI:yaw,pitch:note?(innerHeight>innerWidth?.42:-.36):.175})
   },{item,yaw,note})
   await page.waitForTimeout(500)
   const tapId=async id=>{
    const point=await page.evaluate(id=>qa.points().find(v=>v.id===id),id)
    if(!point){failures.push([w,h,id,'fuori quadro']);return false}
    await page.touchscreen.tap(Math.round(point.x),Math.round(point.y))
    return true
   }
   if(note){
    if(!await tapId('p2'))continue
    await page.waitForFunction(()=>qa.g.s.pieces.includes('p2'),undefined,{timeout:1600})
    await page.waitForTimeout(300)
    await tapId('n4')
    await page.waitForTimeout(180)
    if(await page.evaluate(()=>qa.state.panel!=='note'))failures.push([w,h,id,'click sulla nuova finestra'])
    else{
     await visible(page,'.panel .paper')
     await page.locator('[data-do="close"]:visible').first().tap()
    }
   }else{
    await shot(page,'scala-'+id)
    if(await tapId(id)){
     const selected=await page.evaluate(()=>({target:qa.g.near()?.id,panel:qa.state.panel}))
     console.log(w,id,selected)
     if(selected.panel!=='puzzle'||selected.target!==id)failures.push([w,h,id,'non selezionato'])
    }
   }
  }
 }
 assert.deepEqual(failures,[])
},'qa.points=()=>tappable.targets(innerWidth,innerHeight)')
