import {chromium} from 'playwright-core'
import fs from 'node:fs/promises'
const out='output/playwright'
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const p=await browser.newPage({viewport:{width:1366,height:768},isMobile:true,hasTouch:true})
 p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,1000))})
 p.on('pageerror',e=>console.log(e))
 await p.goto(process.env.URL||'http://127.0.0.1:5194')
 await p.locator('#start:enabled').waitFor({timeout:8000})
 const shot=async(name,w,h)=>{
 if(w)await p.setViewportSize({width:w,height:h})
 await p.waitForTimeout(430)
 await p.screenshot({path:out+'/'+name+'.png'})
 }
 await shot('menu')
 await shot('mobile',390,844)
 await shot('landscape',844,390)
}finally{await browser.close()}
