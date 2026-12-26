import './paintings.css'
import {icon} from './icons.js'

export function paintingMarkup([file,title],count,fromBag,earned=false){
 return '<header class="artHeading"><small class="tag">Collezione · '+count+'/4'+(earned?' · +50 pt':'')+'</small><h2>'+title+'</h2></header>'+
  '<div class="artStage" role="region" tabindex="0" aria-label="Esplora il quadro" data-original="/art/'+file+'.webp">'+
   '<span class="artWait">Apertura in corso…</span>'+
   '<img hidden draggable="false" class="painting" alt="'+title+'" src="/art/'+file+'-cornice.webp"></div>'+
  '<div class="artTools"><div class="artZoom">'+
   '<button data-art="out" aria-label="Riduci" disabled>−</button>'+
   '<button data-art="fit" aria-label="Mostra il quadro intero" disabled>'+icon('full',17)+'Intero</button>'+
   '<button data-art="in" aria-label="Ingrandisci" disabled>+</button></div>'+
   '<div class="artTip" aria-live="polite"></div>'+
   '<button class="artRetry" hidden>Anteprima · Riprova</button>'+
   (fromBag?'<button class="artBag" data-do="inventory">'+icon('back',17)+' Zaino</button>':'')+'</div>'
}

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export function bindPainting(panel){
 const find=selector=>panel.querySelector(selector)
 const stage=find('.artStage'),retry=find('.artRetry'),wait=find('.artWait'),tip=find('.artTip')
 const out=find('[data-art="out"]'),fit=find('[data-art="fit"]'),plus=find('[data-art="in"]')
 const preview=find('.painting')
 find('.x').setAttribute('aria-label','Chiudi quadro')
 let photo=preview,zoom=1,fw=0,fh=0,left=0,top=0,w=0,h=0
 const max=6
 function move(){
  left=w<=fw?(fw-w)/2:clamp(left,fw-w,0)
  top=h<=fh?(fh-h)/2:clamp(top,fh-h,0)
  photo.style.transform='translate('+left+'px,'+top+'px)'
 }
 function draw(cx,cy){
  if(!photo.naturalWidth||!fw||!fh)return
  const factor=zoom*Math.min(fw/photo.naturalWidth,fh/photo.naturalHeight)
  w=photo.naturalWidth*factor
  h=photo.naturalHeight*factor
  if(cx!=null){left=fw/2-cx*w;top=fh/2-cy*h}
  photo.style.width=w+'px'
  photo.style.height=h+'px'
  move()
  photo.hidden=false
  wait.hidden=true
  stage.classList.toggle('magnified',zoom>1)
  fit.disabled=out.disabled=zoom===1
  plus.disabled=zoom===max
  const help=zoom>1?'Trascina per leggere':'Tocca per ingrandire'
  if(tip.textContent!==help)tip.textContent=help
 }
 // Le coordinate frazionarie conservano il dettaglio durante la rotazione
 // del telefono e il passaggio dall'anteprima all'originale.
 function layout(){
  if(!photo.naturalWidth)return
  const cx=w?(fw/2-left)/w:.5,cy=h?(fh/2-top)/h:.5
  fw=stage.clientWidth;fh=stage.clientHeight
  draw(cx,cy)
 }
 function magnify(amount,x=fw/2,y=fh/2,toX=x,toY=y){
  const next=clamp(amount,1,max)
  left=toX-(x-left)*next/zoom
  top=toY-(y-top)*next/zoom
  zoom=next
  draw()
 }
 fit.onclick=()=>magnify(1)
 out.onclick=()=>magnify(zoom/1.5)
 plus.onclick=()=>magnify(zoom*1.5)
 const points=new Map()
 let tap=null
 function point(e){
  const r=stage.getBoundingClientRect()
  return {x:e.clientX-r.left,y:e.clientY-r.top}
 }
 function pair(){
  const [a,b]=points.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 stage.onpointerdown=e=>{
  if(e.button!==0||points.size>=2||!w)return
  stage.setPointerCapture(e.pointerId)
  const start=point(e)
  points.set(e.pointerId,start)
  tap=points.size===1&&e.target===photo?start:null
 }
 stage.onpointermove=e=>{
  const last=points.get(e.pointerId)
  if(!last)return
  const prev=points.size===2?pair():null,p=point(e)
  points.set(e.pointerId,p)
  if(prev){
   const now=pair()
   magnify(zoom*now.d/prev.d,prev.x,prev.y,now.x,now.y)
  }else{
   if(tap&&Math.hypot(tap.x-p.x,tap.y-p.y)>6)tap=null
   left+=p.x-last.x;top+=p.y-last.y
   move()
  }
 }
 stage.onpointerup=e=>{
  if(points.delete(e.pointerId)&&tap){
   const {x,y}=tap
   magnify(zoom===1?3:1,x,y,fw/2,fh/2)
  }
  tap=null
 }
 stage.onpointercancel=stage.onlostpointercapture=e=>{
  if(points.delete(e.pointerId))tap=null
 }
 stage.onkeydown=e=>{
  const action={ArrowRight:[-50,0],ArrowLeft:[50,0],ArrowUp:[0,50],ArrowDown:[0,-50]}[e.key]
  if(action){e.preventDefault();left+=action[0];top+=action[1];move()}
 }
 const observer=new ResizeObserver(()=>{
  if(!stage.isConnected){observer.disconnect();return}
  layout()
 })
 observer.observe(stage)
 // Una richiesta fallita non deve mai sostituire la cornice già disponibile.
 preview.onload=()=>{
  if(photo===preview){
   retry.textContent='Anteprima · Riprova'
   layout()
  }
 }
 function load(){
  retry.hidden=true
  wait.textContent='Apertura in corso…'
  const high=new Image()
  high.className='painting';high.alt=preview.alt;high.draggable=false
  high.onload=()=>{
   if(!stage.isConnected)return
   photo=high
   preview.replaceWith(high)
   layout()
  }
  high.onerror=()=>{
   if(!stage.isConnected)return
   retry.hidden=false
   retry.textContent=preview.naturalWidth?'Anteprima · Riprova':'Riprova'
   wait.textContent='Quadro non disponibile'
  }
  high.src=stage.dataset.original
 }
 retry.onclick=load
 layout()
 load()
}
