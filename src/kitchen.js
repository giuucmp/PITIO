import {icon} from './icons.js'
const flavours=['Ragù','Burro','Pistacchio','Norma']
const sauces=['#bd392d','#fff3b3','#9dbc52','#a569ac']
const contours=[
 'M11 45C9 38 22 17 28 8Q34 0 40 9C51 28 57 37 55 46C52 58 16 60 11 45Z',
 'M8 32A25 24 0 1 1 58 32A25 24 0 1 1 8 32Z',
 'M4 35Q3 24 12 19L39 8Q59 5 61 24Q65 40 52 47L26 56Q7 61 4 35Z',
 'M9 29Q24 4 33 4Q45 5 56 26Q63 43 47 54Q26 64 12 49Q4 40 9 29Z'
]
// Quattro sagome distinguibili anche senza il colore dell'etichetta.
const serving=i=>`<svg viewBox="0 0 66 64" aria-hidden="true">
 <ellipse cx="34" cy="51" rx="27" ry="7" fill="#652409" opacity=".27"/>
 <path d="${contours[i]}" fill="#bd5c18" stroke="#7c3614" stroke-width="2"/>
 <path d="${contours[i]}" transform="translate(2 2) scale(.91 .83)" fill="#f3a137"/>
 <path d="M16 28Q14 39 22 43L20 32L29 13Z" fill="#ffdb6f" opacity=".7"/>
 <path d="M29 22l1 2M42 35l-1 1M21 39l1 2M35 42l1 1M46 30l-1 1M31 49l2 -1M35 18l2 -1M34 33l1 2M24 28l2 -1" stroke="#914214" stroke-width="3.3" opacity=".65"/>
 <circle cx="49" cy="47" r="13" fill="${sauces[i]}" stroke="#fbdf9c" stroke-width="2"/>
 <text x="49" y="52" font-family="Barlow,sans-serif" font-weight="700" font-size="16" text-anchor="middle" fill="${i===0||i===3?'white':'#1f382c'}">${flavours[i][0]}</text></svg>`

export function kitchen({a,tray,report,win,schedule,play,controlsRow,button,find}){
 let k=0,stack=[],proof=[],mismatch=false
 tray.innerHTML='<div class="acKitchen"><section class="acTicket"><div><b>Martorana</b><span></span></div><div class="acOrder"></div></section>'+
  '<div class="acDish"></div><div class="acFood">'+Array.from({length:a.palette},(_,n)=>button('add'+n,serving(n)+'<span>'+flavours[n]+'</span>')).join('')+'</div></div>'
 controlsRow(button('review','Rileggi'),button('back',icon('back',16)+' Annulla'),button('serve','Servi','primary'))
 function paint(){
  const {items}=a.orders[k]
  find('.acDish').innerHTML=items.map((n,i)=>'<div class="'+(mismatch&&stack[i]!==n?'wrong':'')+'">'+
   (stack.length>i?serving(stack[i]):'<span>'+(i+1)+'</span>')+'</div>').join('')
  find('[data-act=serve]').disabled=items.length!==stack.length
  find('[data-act=back]').disabled=!stack.length
  for(const entry of tray.querySelectorAll('.acFood button'))entry.disabled=items.length===stack.length
  report(mismatch?'Controlla i posti segnati':stack.length===items.length?'Pronto da servire':'Comanda '+(k+1)+' / '+a.orders.length,
   k+stack.length/items.length,a.orders.length,mismatch?'bad':'')
 }
 function reveal(){
  const {items,seat}=a.orders[k]
  find('.acTicket span').textContent='Tavolo '+seat
  find('.acOrder').innerHTML=items.map((i,n)=>'<span><em>'+(n+1)+'</em>'+flavours[i]+'</span>').join('')
  if(a.difficulty>0)schedule(()=>{
   if(stack.length===items.length||mismatch)return
   find('.acOrder').innerHTML='<span class="covered">Ricordi l’ordine? Puoi rileggerlo.</span>'
  },a.difficulty===1?9500:7400)
 }
 reveal();paint()
 function press(raw){
  const {items}=a.orders[k]
  if(raw==='review'){reveal();play('phone');return}
  if(raw==='back'&&stack.length){stack.pop();play('click')}
  if(raw.startsWith('add')&&stack.length<items.length){
   stack.push(Number(raw.slice(3)))
   play('click')
  }
  mismatch=false
  if(raw==='serve'&&stack.length===items.length){
   if(items.every((v,n)=>stack[n]===v)){
    proof.push(...stack)
    stack=[];k++
    if(k===a.orders.length)return win(proof)
    play('safe')
    reveal()
   }else{
    mismatch=true;reveal();play('locked')
   }
  }
  paint()
 }
 return {press}
}
