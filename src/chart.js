import './chart.css'
import {levels} from './world.js'
import {chartScale,markerColor} from './hud.js'
import {storyHint} from './wayfinder.js'
import {icon} from './icons.js'

function key(kind,symbol,label){
 return '<span><b style="background:'+markerColor[kind]+'">'+symbol+'</b>'+label+'</span>'
}

export function chartMarkup(index,here){
 const square=index===3
 const axis=square?'':'<div class="chartAxis">'+
  '<button data-chart="aft" aria-label="Vai a poppa">'+icon('back',17)+'Poppa</button>'+
  '<span class="chartRail" aria-hidden="true"><i></i></span>'+
  '<button data-chart="bow" aria-label="Vai a prua">Prua'+icon('arrow',17)+'</button></div>'
 const controls='<div class="chartControls">'+
  '<button data-chart="out" aria-label="Riduci mappa">−</button>'+
  '<button data-chart="fit" aria-label="Mostra tutta la mappa">'+icon('full',16)+'Tutto</button>'+
  '<button data-chart="center" aria-label="'+(here?'Centra sul personaggio':'Centra sulla mappa')+'">'+(here?'▲ Tu':'Centro')+'</button>'+
  '<button data-chart="in" aria-label="Ingrandisci mappa">+</button></div>'
 const legend=(here?'<span>▲ Tu</span>':'')+(square?key('buyer','$','Cliente')+key('hide','H','Riparo'):
  (index===0?key('hub','★','Briefing'):'')+(index!==2?key('gear','+','Attrezzo'):'')+
  key('note','!','Indizio')+key('art','Q','Quadro')+key('hide','H','Riparo')+
  (index===0?key('portal','G','Garage')+key('portal','S','Ponte sole'):key('portal','C','Cabine')))
 return '<div class="chartFrame'+(square?' chartSquare':'')+'">'+axis+
  '<div class="chartWindow" tabindex="0" role="region" aria-label="Mappa scorrevole di '+levels[index].name+'">'+
  '<div class="chartSurface"><canvas id="chart" width="'+(square?480:900)+'" height="'+(square?650:228)+'"></canvas></div></div>'+
  controls+'</div><div class="chartHelp"></div><div class="chartKey">'+legend+'</div>'
}

// Lo zoom cambia solo la finestra. Gli aggiornamenti in diretta continuano
// a disegnare sulla stessa tela alle coordinate originali.
export function bindChart(canvas,g,index,previous){
 const box=canvas.closest('.chartWindow'),frame=box.closest('.chartFrame')
 const rail=frame.querySelector('.chartRail i'),button=id=>frame.querySelector('[data-chart="'+id+'"]')
 const help=frame.parentElement.querySelector('.chartHelp')
 const legend=frame.parentElement.querySelector('.chartKey')
 if(storyHint(g)?.target.level===index){
  legend.insertAdjacentHTML('beforeend',
   '<span><b style="color:'+markerColor.story+'" aria-hidden="true">◇</b>Storia</span>')
 }
 if(index!==3&&g.s.radar&&g.player.level===index&&g.antenna){
  legend.insertAdjacentHTML('beforeend',key('piece','?',g.player.id==='giuseppe'&&g.player.fx>0?'Pezzo':'Pezzo entro 10 m'))
 }
 const {width:w,height:h}=canvas,k=chartScale(w,h,levels[index])
 function focus(){
  const p=g.player
  return p.level===index?{x:.5+p.x*k/w,y:.5+p.z*k/h}:{x:.5,y:.5}
 }
 let zoom=previous?.index===index?previous.zoom:1
 function remember(){
  const {clientWidth,clientHeight,scrollWidth,scrollHeight,scrollLeft,scrollTop}=box
  if(!clientWidth||!clientHeight)return
  box.view={index,zoom,x:(scrollLeft+clientWidth/2)/scrollWidth,y:(scrollTop+clientHeight/2)/scrollHeight}
  if(rail){
   rail.style.width=100*clientWidth/scrollWidth+'%'
   rail.style.left=100*scrollLeft/scrollWidth+'%'
  }
 }
 const initial=previous?.index===index?previous:focus()
 function show(target=initial){
  if(!box.clientWidth||!box.clientHeight)return
  const fit=Math.min(box.clientWidth/w,box.clientHeight/h)
  const scale=[fit,Math.max(.9,Math.min(1,box.clientHeight/h)),1.35,1.8][zoom]
  canvas.style.width=Math.floor(w*scale)+'px'
  canvas.style.height=Math.floor(h*scale)+'px'
  box.scrollLeft=target.x*box.scrollWidth-box.clientWidth/2
  box.scrollTop=target.y*box.scrollHeight-box.clientHeight/2
  button('out').disabled=zoom===0
  button('in').disabled=zoom===3
  button('fit').setAttribute('aria-pressed',zoom===0)
  box.classList.toggle('chartOverview',zoom===0)
  help.textContent=zoom===0?'Tocca la zona da ingrandire':'Trascina la mappa per scorrere'
  remember()
 }
 frame.addEventListener('click',e=>{
  if(zoom===0&&e.target===canvas){
   const r=canvas.getBoundingClientRect()
   zoom=1
   show({x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height})
   return
  }
  const action=e.target.closest('button')?.dataset.chart
  if(!action)return
  remember()
  const target={...box.view}
  if(action==='center'){zoom=1;show(focus());return}
  if(action==='fit')zoom=0
  if(action==='in')zoom=Math.min(3,zoom+1)
  if(action==='out')zoom=Math.max(0,zoom-1)
  if(action==='aft'||action==='bow'){
   zoom=Math.max(1,zoom)
   target.x=action==='aft'?0:1
  }
  show(target)
 })
 box.addEventListener('scroll',remember,{passive:true})
 // Su telefono lo scorrimento è nativo. Anche col mouse si può trascinare.
 let drag
 box.addEventListener('pointerdown',e=>{
  if(!zoom||e.pointerType!=='mouse'||e.button!==0)return
  box.setPointerCapture(e.pointerId)
  drag={x:e.clientX+box.scrollLeft,y:e.clientY+box.scrollTop}
 })
 box.addEventListener('pointermove',e=>{
  if(!drag||!box.hasPointerCapture(e.pointerId))return
  box.scrollLeft=drag.x-e.clientX
  box.scrollTop=drag.y-e.clientY
 })
 box.addEventListener('lostpointercapture',()=>{drag=null})
 show()
 const resize=new ResizeObserver(()=>{
  if(!box.isConnected){resize.disconnect();return}
  show(box.view)
 })
 resize.observe(box)
}
