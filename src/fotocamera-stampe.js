import {subjects,prize,goal} from './fotocamera-obiettivi.js'
import {clock,levels} from './world.js'

// Piccole incisioni a due inchiostri. Nel rullino lasciano il posto allo
// scatto vero. Se la foto viene rimossa, resta solo il timbro del soggetto.
const drawings={
 oblo:[
  'M32 3a21 21 0 1 1 0 42 21 21 0 1 1 0-42 M32 9a15 15 0 1 1 0 30 15 15 0 1 1 0-30 M18 28q4-3 9 0t9 0 9 0',
  'M36 13a5 5 0 1 0 5 7q-6 0-5-7 M25 19h2m-1-1v2 M28 33h8'],
 linosa:[
  'M4 35l12-6 12-15 6 1 8 10 5-2 13 12H4 M10 40h29m6 0h8 M26 19l2 4 5-3 4 3',
  'M41 20a8 8 0 1 1 15 4 M31 10q5-4-1-7 M25 10q2-3-3-4 M8 18l4 2 4-2'],
 piano:[
  'M5 18h54v23H5z M14 19v21m9-21v21m9-21v21m9-21v21m9-21v21 M12 18v12h4V18m5 0v12h4V18m14 0v12h4V18m5 0v12h4V18',
  'M24 13V6l14-3v8m-14 2c-2-4-9 0-5 2q4 1 5-2m14-2c-2-4-9 0-5 2q4 1 5-2'],
 arancine:[
  'M3 32h58l-6 7H9z M8 31q-1-5 6-14 2-3 4 0l6 10m-1 4q-1-5 7-17 2-3 4 0 8 12 7 17m-1-4 6-10q2-3 4 0 7 9 6 14',
  'M15 10q4-3 0-6m17 4q3-3 0-6m15 9q4-3 1-7 M29 26l2-4m-17 5 1-2m32 2 1-2'],
 pelagie:[
  'M4 27h39l16-6-6 14H12z M11 26v-9h35v8 M17 17V9h23v8 M25 9V4h6v5 M6 41q5-4 10 0t10 0 10 0 10 0 10 0',
  'M16 21h2m5 0h2m5 0h2m5 0h2 M18 31h16'],
 targa:[
  'M7 11h50q3 0 3 3v20q0 3-3 3H7q-3 0-3-3V14q0-3 3-3 M11 12v24m42-24v24 M18 30V18h4a3 3 0 0 1 0 6h-4 M33 30V18l-3 3m9-3h9m-4 0v12',
  'M7.5 17v4m49 6v4'],
 agrumi:[
  'M23 15a14 14 0 1 1-1 0z M37 21a12 12 0 1 1-3 17 M23 15Q19 3 8 5q5 11 15 10 M26 14q4-12 17-10-6 11-17 10',
  'M14 26q1-5 6-6 M42 26q4-1 6 3 M24 36h.1m3-4h.1'],
 gelo:[
  'M32 3a21 21 0 1 1 0 42 21 21 0 1 1 0-42 M32 20a4 4 0 1 1 0 8 4 4 0 1 1 0-8 M29 20q-6-15 6-11 5 2-2 11 M36 23q15-6 11 6-2 5-11-2 M33 28q6 15-6 11-5-2 2-11 M28 25q-15 6-11-6 2-5 11 2',
  'M5 10v12m-5-9 10 6m-10 0 10-6m45 17v12m-5-9 10 6m-10 0 10-6'],
 camini:[
  'M6 42v-9h52v9z M12 33l2-20h13l2 20m6 0 2-20h13l2 20 M14 20h13m10 0h13',
  'M19 9q1-4-5-4t-7-3m36 7q1-4-5-4t-7-3 M17 26h8m15 0h8'],
 scialuppa:[
  'M4 26h56l-8 12H13z M10 26l9-10h24l10 10 M13 16V9h38v7 M32 16V9 M10 43h19m6 0h13',
  'M21 21h3m5 0h3m5 0h3 M26 32h12'],
 faro:[
  'M12 41h40 M21 41l5-25h12l5 25 M22 16h20 M26 16V9h12v7 M23 9l9-6 9 6',
  'M10 15l11-3m22 0 11 3 M23 31l16-9m-18 17 20-10'],
 plancia:[
  'M5 12h54l-5 22H10z M8 18h48M20 18l2 10m22-10-2 10M32 18v10 M10 28h44 M15 35v6h34v-6 M32 12V3m-7 3h14',
  'M15 22l-2 2m15-2-2 2m13-2-2 2m14-2-2 2'],
 rosa:[
  'M32 3l5 15 15 6-15 5-5 16-5-16-15-5 15-6z M32 3v42 M12 24h40 M17 9l10 9m10 11 10 10 M17 39l10-10m10-11 10-9',
  'M20 14a16 16 0 0 1 7-5m10 0q5 1 8 6m0 18q-3 5-8 6m-10 0q-5-2-7-6'],
 fontana:[
  'M7 36h50l-5 7H12z M19 36v-7h26v7 M23 29Q9 20 24 6h5v15q-6 0-6 8 M41 29q14-9-1-23h-5v15q6 0 6 8 M27 29l5-7 5 7',
  'M15 10q-4 3-4 8 M49 10q4 3 4 8 M26 32h12'],
 fermata:[
  'M32 42V31 M24 42h16 M12 6h40v25H12z M20 11v12h4q5-4 0-6 4-5-1-6z M20 17h4 M29 11v9q3 6 6 0v-9 M44 12q-6-3-6 2 0 2 4 3 5 3 0 6h-4',
  'M17 27h30'],
 autobus:[
  'M6 11q0-4 4-4h39q4 0 5 5l5 11v13H6z M6 22h52 M16 12v10m9-10v10m10-10v10 M44 12v24 M11 36a5 5 0 1 0 10 0 5 5 0 0 0-10 0m31 0a5 5 0 1 0 10 0 5 5 0 0 0-10 0',
  'M10 27h28 M53 28h3'],
 ceramiche:[
  'M5 41h54 M19 41q-15-15-2-24l-3-8h14l-3 8q13 9-2 24 M43 41q-13-10-3-17l-2-5h12l-2 5q10 7-3 17 M17 17h8 M40 24h8',
  'M13 25l4 4 4-4 4 4 4-4 M38 31h12 M41 35h6'],
 torre:[
  'M13 42h38 M16 42V9h32v33 M12 9V5h40v4z M32 14a11 11 0 1 1 0 22 11 11 0 0 1 0-22',
  'M32 18v7l6 4 M19 39h26'],
 premio:[
  'M32 3a21 21 0 1 1 0 42 21 21 0 1 1 0-42 M4 24Q32-4 60 24 32 52 4 24z M32 15a9 9 0 0 1 9 9H23a9 9 0 0 1 9-9',
  'M18 29q4-3 7 0t7 0 7 0 7 0 M28 34h8']
}

export function drawing(id){
 const [a,b]=drawings[id]
 return `<svg class="fc-drawing" viewBox="0 0 64 48" stroke-width="2.1" stroke="currentColor"
  fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <path d="${a}"/><path d="${b}" stroke="var(--honey)"/></svg>`
}

// Proponiamo uno scatto per luogo visitato. Per la stampa manuale si
// possono scegliere anche gli scatti liberi, nell'ordine che si preferisce.
export function printSelection({photos,found},chosen){
 if(chosen?.length===goal&&new Set(chosen).size===goal&&chosen.every(p=>photos.includes(p)))return chosen
 const byLevel=new Map(),distinct=new Map()
 for(const p of photos)if(p.subject&&!byLevel.has(p.level))byLevel.set(p.level,p)
 for(const p of [...byLevel.values(),...photos]){
  if(p.subject&&!distinct.has(p.subject))distinct.set(p.subject,p)
  if(distinct.size===goal)break
 }
 const result=[...distinct.values()].sort((a,b)=>photos.indexOf(b)-photos.indexOf(a))
 for(const subject of found)if(!distinct.has(subject)&&result.length<goal)result.push({subject})
 return result
}

export async function makePrint(roll,chosen){
 const entries=printSelection(roll,chosen)
 const vertical=entries.filter(p=>p.image).every(p=>p.portrait)&&entries.some(p=>p.image)
 const paper=document.createElement('canvas')
 paper.width=1600;paper.height=1200
 const ctx=paper.getContext('2d',{alpha:false})
 const ink='#0b2137',teal='#00635f',cream='#ffefcc',gold='#ffc060',orange='#d15429'
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function type(text,x,y,font,color,align='left',max=1400){
  ctx.font=font;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,x,y,max)
 }
 function mark(id,x,y,scale){
  ctx.save();ctx.translate(x-32*scale,y-24*scale);ctx.scale(scale,scale)
  ctx.lineWidth=2;ctx.lineCap=ctx.lineJoin='round'
  drawings[id].forEach((d,i)=>{ctx.strokeStyle=i?gold:cream;ctx.stroke(new Path2D(d))})
  ctx.restore()
 }
 rect(0,0,1600,1200,cream)
 rect(0,0,1600,167,ink)
 rect(0,167,1600,9,orange)
 mark('premio',112,85,2.4)
 type(prize.toUpperCase(),210,125,'92px Anton',cream)
 type('P.I.T.I.O',1550,92,'67px Anton',gold,'right')
 type('ALBUM DELLE PELAGIE',1550,136,'700 29px "Barlow Condensed"',cream,'right')
 ctx.imageSmoothingQuality='high'
 for(const [i,p] of entries.entries()){
  const id=p.subject
  const subject=subjects.find(s=>s.id===id)
  const x=vertical?42+i*384:42+i%2*778,y=vertical?212:212+Math.floor(i/2)*466
  const w=vertical?364:738,h=vertical?792:369
  rect(x,y,w,h,ink)
  let photo
  if(p.image)try{photo=await createImageBitmap(p.image)}catch{}
  if(photo){
   const k=Math.max(w/photo.width,h/photo.height)
   ctx.drawImage(photo,(photo.width-w/k)/2,(photo.height-h/k)/2,w/k,h/k,x,y,w,h)
   photo.close()
  }else mark(id||'premio',x+w/2,y+h/2,4.2)
  const label=levels[p.level??subject.level].name+(photo?' · '+clock(p.time):'')
  const title=subject?.title.toUpperCase()||'SCATTO LIBERO'
  rect(x,y+h,56,60,teal)
  type(id?String(subjects.indexOf(subject)+1).padStart(2,'0'):'F',x+28,y+h+42,'31px Anton',cream,'center')
  type(title,x+73,y+h+43,'34px Anton',ink,'left',vertical?w-75:410)
  type(label,vertical?x:x+w,y+h+(vertical?91:42),'700 27px "Barlow Condensed"',teal,vertical?'left':'right',245)
 }
 rect(0,1139,1600,61,ink)
 for(let i=0;i<42;i++)rect(16+38*i,1163,20,13,cream)
 return new Promise((ok,fail)=>paper.toBlob(blob=>{
  paper.width=paper.height=1
  if(blob?.size)ok(blob)
  else fail()
 },'image/png'))
}
