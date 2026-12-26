import {cast,site,caption} from './copione.mjs'
const ink='#071629',cream='#fff0cd',orange='#ff7237',aqua='#7be6d6'
const clamp=x=>Math.min(1,Math.max(0,x))
const out=x=>1-(1-clamp(x))**3
const {PI,sin,cos}=Math
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
const anchor=new Path2D('M12 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6v14M6 11h12M2 14q0 6 10 8 10-2 10-8m-20 0 3 2m17-2-3 2')
const fonts={title:'400 %px Anton',note:'700 %px "Barlow Condensed"',plain:'700 %px Barlow'}
export async function faces(){
 await Promise.all(Object.values(fonts).map(f=>document.fonts.load(f.replace('%',68))))
 await document.fonts.ready
}
export function artist(canvas,short,qr){
 const W=short?1080:1920,H=short?1920:1080,k=canvas.width/W
 const ctx=canvas.getContext('2d',{alpha:false})
 const bgs={},dial=make(132,132),c=dial.getContext('2d')
 for(let y=0;y<132;y+=11)for(let x=0;x<132;x+=11){
  c.beginPath();c.arc(x+5,y+5,2.4,0,PI*2);c.fillStyle='#061425';c.fill()
 }
 const dots=ctx.createPattern(dial,'repeat')
 const grain=make(320,270),gc=grain.getContext('2d')
 let seed=812
 function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<9600;i++){
  gc.fillStyle=random()>.48?'#120900':'#fff7dd'
  gc.fillRect(random()*320,random()*270,random()*2+.44,random()*1.7)
 }
 const paper=ctx.createPattern(grain,'repeat')
 const scan=make(16,6),cs=scan.getContext('2d')
 cs.fillStyle='#000810';cs.fillRect(0,0,16,2)
 const lines=ctx.createPattern(scan,'repeat')
 const stamp=make(qr.length*8,qr.length*8),b=stamp.getContext('2d')
 b.fillStyle='#fffbec';b.fillRect(0,0,stamp.width,stamp.height)
 b.fillStyle='#04142a'
 qr.forEach((row,j)=>row.forEach((on,i)=>{if(on)b.fillRect(8*i,8*j,8,8)}))
 const move=(x,y,r=0)=>{ctx.save();ctx.translate(x,y);ctx.rotate(r)}
 const end=()=>ctx.restore()
 function shape(fill,...p){
  ctx.fillStyle=fill;ctx.beginPath()
  for(let i=0;i<p.length;i+=2)i?ctx.lineTo(p[i],p[i+1]):ctx.moveTo(p[i],p[i+1])
  ctx.closePath();ctx.fill()
 }
 const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
 const circle=(x,y,r,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill()}
 const line=(x,y,z,t,color,width=2)=>{
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath()
  ctx.moveTo(x,y);ctx.lineTo(z,t);ctx.stroke()
 }
 const gradient=(x,y,r,h,stops)=>{
  const g=ctx.createLinearGradient(x,y,r,h)
  for(const [a,b] of stops)g.addColorStop(a,b)
  return g
 }
 const font=(size,type='title')=>ctx.font=fonts[type].replace('%',size)
 function write(str,x,y,size,color=cream,type='title',side='left',max=1e4,spacing=0,stroke=0){
  font(size,type)
  ctx.textAlign=side;ctx.textBaseline='middle'
  ctx.letterSpacing=spacing+'px'
  if(stroke){ctx.strokeStyle=ink;ctx.lineJoin='round';ctx.lineWidth=stroke;ctx.strokeText(str,x,y,max)}
  ctx.fillStyle=color;ctx.fillText(str,x,y,max)
  ctx.letterSpacing='0px'
 }
 function symbol(x,y,size,tint){
  move(x,y);ctx.scale(size/24,size/24);ctx.translate(-12,-12)
  ctx.strokeStyle=tint;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=2;ctx.stroke(anchor);end()
 }
 function logo(x,y,width,t){
  move(x,y,-.082)
  const scale=width/890
  ctx.scale(scale,scale);ctx.transform(1,0,-.093,1,0,0)
  const letters=[...'P.I.T.I.O']
  font(240)
  const sizes=letters.map(l=>ctx.measureText(l).width-3.1)
  symbol(0,-246,83,orange)
  for(const side of [-1,1]){
   move(side*56,-244);ctx.scale(side,1)
   shape(orange,0,-12,235,-5,235,5,0,12)
   for(let j=0;j<3;j++)rect(57+j*68,-15,4,30,ink)
   end()
  }
  ctx.save()
  const sum=sizes.reduce((a,b)=>a+b)
  ctx.scale(864/sum,1)
  for(const layer of [2,1,0]){
   let pen=-sum/2
   letters.forEach((l,i)=>{
    const u=out((t-.015*i)/.27)
    const col=layer===2?ink:layer===1?(l==='.'?'#a82e13':'#d19762'):l==='.'?orange:cream
    write(l,pen+layer*4,-38+layer*11+(1-u)*110,240,col,'title','left',1000,0,layer===2?24:layer===1?10:0)
    pen+=sizes[i]
   })
  }
  ctx.restore()
  write('PLAN OF ILLEGAL TRANSPORTATION',0,144,42,cream,'note','center',790,3.8,7)
  write('AND IMPORTATION OVERSEAS',0,194,42,cream,'note','center',790,3.8,7)
  end()
 }
 function location(tag,t,d){
  const [chapter,name]=({port:['22:58   /   IMBARCO','PORTO EMPEDOCLE'],linosa:['06:30   /   SCALO','LINOSA'],lampedusa:['08:30   /   SBARCO','LAMPEDUSA'],town:['LAMPEDUSA','PIAZZA BRIGNONE']})[tag]
  ctx.save()
  const fade=out(t/.31)*clamp((d-t)/.17)
  ctx.globalAlpha=fade
  const x=short?69:113,y=short?367:tag==='port'?210:850
  move(x-84*(1-fade),y,-.046);ctx.transform(1,0,-.087,1,0,0)
  font(short?39:33,'note')
  const w=ctx.measureText(chapter).width+67
  shape(orange,0,-111,w,-111,w-3,-59,0,-59)
  write(chapter,15,-86,short?38:33,ink,'note','left',w-29,2.4)
  write(name,2,18,short?108:103,ink,'title','left',short?856:904,-1.7,13)
  write(name,0,10,short?108:103,cream,'title','left',short?856:904,-1.7,7)
  end();end()
 }
 function portraitBg(entry){
  const [id,name,,,color,sub]=entry
  if(bgs[id]){ctx.drawImage(bgs[id],0,0,W,H);return}
  rect(0,0,W,H,ink)
  const x=W*(short?.48:.696),y=H*(short?.43:.47)
  const r=short?656:610
  const bg=gradient(0,0,W,H,[[0,'#142d44'],[.56,'#09162d'],[1,'#071625']])
  rect(0,0,W,H,bg)
  circle(x,y,r*1.013,sub);circle(x,y,r,color)
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.clip()
  for(let i=0;i<34;i++){
   const a=PI*i/17
   shape(sub+'36',x,y,x+cos(a)*r*1.1,y+sin(a)*r*1.1,x+cos(a+.079)*r*1.1,y+sin(a+.079)*r*1.1)
  }
  ctx.globalAlpha=.18;rect(0,0,W,H,dots);end()
  // Graduazione della bussola e onde sulle cartoline dei quattro personaggi.
  for(let i=0;i<120;i++){
   const a=i/60*PI,dx=cos(a),dy=sin(a)
   const z=r+(i%5===0?38:21)
   line(x+dx*(r+7),y+dy*(r+7),x+dx*z,y+dy*z,color+'b5',i%5===0?4:2)
  }
  ctx.save();ctx.globalAlpha=.28
  for(let i=0;i<8;i++){
   ctx.beginPath()
   for(let j=-80;j<=W+10;j+=5){
    const v=y+272+i*36+22*sin(j*.012+i*.33)+13*sin(j*.019+.5*i)
    if(j===-80)ctx.moveTo(j,v);else ctx.lineTo(j,v)
   }
   ctx.lineWidth=i%4?2:5;ctx.strokeStyle=cream;ctx.stroke()
  }
  end()
  ctx.save();ctx.globalAlpha=.07;rect(0,0,W,H,paper);end()
  if(!short){
   for(let i=0;i<3;i++)line(50*i-50,H,599+i*50,-15,color+'20',11)
   rect(83,0,2,H,color+'47')
  }
  const image=make(canvas.width,canvas.height);image.getContext('2d').drawImage(canvas,0,0);bgs[id]=image
 }
 function portrait(entry,t,img){
  const [,name,role,,color]=entry
  const count=cast.indexOf(entry)+1
  portraitBg(entry)
  const u=out(t/.36)
  const h=(short?H*(entry[0]==='kate'?.65:.68):H*1.07)*(1+.035*t)
  const x=W*(short?.477:.69)+(1-u)*148
  const y=short?119-19*t:10-8*t
  const width=h*img.width/img.height
  ctx.save()
  ctx.shadowOffsetX=21*k;ctx.shadowOffsetY=9*k;ctx.shadowColor='#071423cd';ctx.shadowBlur=1
  ctx.drawImage(img,x-width/2,y,width,h)
  end()
  if(short){
   shape(ink,-20,H*.667,W,H*.612,W,H,0,H)
   shape(color,-5,H*.659,W,H*.604,W,H*.619,-5,H*.674)
  }
  const ty=short?H*.764:H*.50
  move((short?80:151)-335*(1-u),ty,-.064)
  ctx.transform(1,0,-.087,1,0,0)
  const w=short?844:730
  const sx=out((t-.13)/.24)
  const n=short?191:195
  const tag='0'+count+'   /   CABINA 07'
  if(short){
   move(97,-1264,.021)
   shape(ink,-7,-43,429,-43,408,37,0,37)
   rect(5,-44,7,82,color)
   write(tag,37,-3,40,color,'note','left',368,4)
   end()
  }else{
   line(0,-218,88,-218,color,5)
   write(tag,111,-219,36,color,'note','left',490,4)
  }
  write(name,4,-32,n,ink,'title','left',w,-3,19)
  write(name,1,-42,n,cream,'title','left',w,-3,6)
  const str=role.toUpperCase()
  font(53,'note')
  const stampW=Math.max(300,ctx.measureText(str).width+137)
  ctx.save();ctx.translate(-(1-sx)*320,0);ctx.globalAlpha=sx
  shape(color,0,96,stampW,96,stampW-17,177,0,177)
  write(str,25,136,51,ink,'note','left',stampW-89,2.6)
  for(let j=0;j<3;j++)rect(stampW-57+j*9,108,4,57,ink)
  end();end()
  if(t<.11){
   const u=out(t/.11)
   shape(color,-10,-20,(1-u)*W*1.26,-20,(1-u)*W*1.26-335,H+20,-10,H+20)
  }
 }
 function rub(t,age,tail){
  // Il bordo è disegnato con un passaggio solo, a risoluzione di uscita.
  ctx.save();ctx.globalAlpha=.078
  rect(0,Math.floor(t*23)%6-6,W,H+12,lines)
  ctx.globalAlpha=.032
  rect(0,0,W,H,paper)
  end()
 }
 function pieces(t){
  const u=out(t/.225)
  rect(0,0,W,H,'#03142794')
  move(W*(short?.49:.5),H*(short?.48:.48),-.075-.055*(1-u))
  ctx.scale(1.13-.13*u+.025*t,1.13-.13*u+.025*t)
  ctx.transform(1,0,-.088,1,0,0)
  const x=short?0:-379,y=short?-209:0
  write('15',x+6,y+20,short?488:450,'#8e311b','title','center',630,-12,27)
  write('15',x,y,short?488:450,orange,'title','center',630,-12,8)
  const shift=short?0:249
  if(short){
   write('PEZZI',0,214,287,cream,'title','center',850,-5,15)
   rect(-385,405,764,13,orange)
  }else{
   write('PEZZI',shift,1,306,cream,'title','center',833,-3,17)
   rect(shift-371,212,750,14,orange)
  }
  end()
 }
 function team(t){
  ctx.save()
  const u=out(t/.32)
  const x=short?83:136,y=short?1327:774
  move(x-(1-u)*242,y,-.055);ctx.transform(1,0,-.09,1,0,0)
  write('IN SOLITARIA O IN',0,-16,short?60:54,cream,'note','left',745,2,9)
  write('COOPERATIVA',0,97,short?135:130,cream,'title','left',short?880:885,-2,15)
  shape(orange,0,187,438,187,426,248,0,248)
  write('FINO A 4 GIOCATORI',21,216,42,ink,'note','left',380,1.9)
  end();end()
 }
 function sub(text,rec,high=false){
  if(!text)return
  const size=short?59:51
  const max=short?834:1580
  font(size,'plain')
  const words=text.split(' '),rows=[]
  let row=''
  for(const w of words){
   const next=row?row+' '+w:w
   if(row&&ctx.measureText(next).width>max){rows.push(row);row=w}else row=next
  }
  rows.push(row)
  const y0=high?365:H-(short?357:rec?69:107)
  const h=size*1.14,cx=short?W*.468:W/2
  if(!high)rect(0,y0-rows.length*h-86,W,H,gradient(0,y0-h*rows.length-88,0,y0+100,[[0,'#02091a00'],[1,'#02091acf']]))
  rows.forEach((line,i)=>{
   const y=y0+(i+1-rows.length)*h
   write(line,cx+2,y+3,size,'#02091d','plain','center',max,0,9)
   write(line,cx,y,size,'#fff6de','plain','center',max,0,4)
  })
 }
 function final(t){
  const u=out(t/.42)
  if(short){
   rect(0,0,W,H,gradient(0,0,0,H,[[0,'#031426aa'],[.5,'#0314260a'],[.596,'#03142633'],[.7,'#06142be6'],[1,'#07182c']]))
  }else rect(0,0,W,H,gradient(0,0,W,0,[[0,'#031128e9'],[.3,'#051229ac'],[.57,'#05122916'],[1,'#05122900']]))
  const x=short?508:542,y=short?474:410
  logo(x-(1-u)*400,y,short?843:815,t)
  const c=out((t-.48)/.34)
  ctx.save()
  ctx.globalAlpha=c
  const ty=short?1286:799,w=short?637:623
  move(x,ty+(1-c)*97,-.03);ctx.transform(1,0,-.095,1,0,0)
  shape('#a63722',-w/2,17,w/2,17,w/2-7,71,-w/2-8,71)
  rect(-w/2,-56,w,113,orange)
  write('GIOCA ORA',-25,-4,short?74:77,ink,'title','center',w-150,1.8)
  for(let i=0;i<2;i++){
   const a=w/2-119+i*36+7*sin(4*t)
   shape(ink,a,-28,a+19,-28,a+44,0,a+19,28,a,28,a+24,0)
  }
  end()
  const bottom=short?1431:943
  write('DA 1 A 4 GIOCATORI   /   SU SMARTPHONE',x,bottom,short?40:35,cream,'note','center',short?870:797,2.8,6)
  write(new URL(site).host,x,bottom+(short?70:60),short?48:42,aqua,'plain','center',short?862:810,0,6)
  if(!short){
   const n=Math.floor(410*k/qr.length),w=n*qr.length/k
   const x0=Math.round((W-96-w)*k)/k,y0=Math.round((H-93-w)*k)/k
   ctx.imageSmoothingEnabled=false
   ctx.drawImage(stamp,x0,y0,w,w)
   ctx.imageSmoothingEnabled=true
   rect(x0,y0+w,w,51,ink)
   write('INQUADRA E GIOCA',x0+w/2,y0+w+24,29,cream,'note','center',w-23,2)
  }
  end()
 }
 function setup(t){
  ctx.setTransform(k,0,0,k,0,0);ctx.globalAlpha=1
  ctx.globalCompositeOperation='source-over';ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  rect(0,0,W,H,ink)
 }
 function footage(img){ctx.drawImage(img,0,0,W,H)}
 // Due aumenti da un gettone e conferma della proposta. I tre anelli
 // accompagnano i tocchi del telefono della cattura, alle stesse coordinate.
 function ripple(x,y,t){
  if(t<-.13||t>.49)return
  const touch=out(t/.49),strength=clamp(1+t/.13)*(1-clamp(t/.49)**1.5)
  ctx.save()
  ctx.globalAlpha=strength
  circle(x,y,26*(1-touch),'#fffbdd99')
  ctx.beginPath();ctx.arc(x,y,22+touch*64,0,PI*2)
  ctx.strokeStyle='#09152bba';ctx.lineWidth=9;ctx.stroke()
  ctx.strokeStyle=cream;ctx.lineWidth=5;ctx.stroke()
  end()
 }
 function game(img,scene){
  const h=W/2,t=scene.age
  if(scene.data!=='fumio'||t>=2)return ctx.drawImage(img,0,0,W,h)
  // Una lieve carrellata sulla cifra mentre Luna aspetta la controfferta.
  ctx.save()
  ctx.beginPath();ctx.rect(0,0,W,h);ctx.clip()
  const z=1+.075*t/2
  ctx.translate(W*.64*(1-z),h*.49*(1-z))
  ctx.scale(z,z)
  ctx.drawImage(img,0,0,W,h)
  ripple(1672,453,t-16/30);ripple(1672,453,t-26/30)
  ripple(1322,764,t-1.855)
  end()
 }
 function split(img){
  const h=W*img.height/img.width
  ctx.drawImage(img,0,(H-h)/2,W,h)
 }
 function finish(t,state){
  const {age,duration,type,tag}=state
  if(tag==='squad')team(age)
  else if(tag)location(tag,age,duration)
  if(type==='end')final(age)
  if(type==='pieces')pieces(age)
  if(type!=='end'&&type!=='rec')rub(t)
  sub(state.data==='fumio'?'Accetti o rilanci?':caption(short,t),type==='rec',short&&t>=18.91&&t<20.43)
  if(!short&&t<.42){ctx.save();ctx.globalAlpha=.29*(1-out(t/.42));rect(0,0,W,H,ink);end()}
  if(type==='end'&&age<.13){
   move((1-out(age/.13))*(W+520)-510,0)
   shape(orange,0,0,480,0,230,H,-250,H)
   end()
  }
 }
 return {setup,footage,portrait,game,split,finish}
}
