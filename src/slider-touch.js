// Su alcuni telefoni il range nativo si sposta già al contatto con la
// barra. Attendi che il gesto sia un tocco oppure uno spostamento laterale
// prima di applicare il nuovo livello al mixer o al prezzo proposto.
export function scrollingRanges(panel){
 const touches=new Map()
 const commit=({input,changed})=>{
  if(changed&&input.isConnected)input.dispatchEvent(new Event('input',{bubbles:true}))
 }
 panel.addEventListener('pointerdown',e=>{
  const input=e.target
  if(e.pointerType!=='touch'||!input.matches('input[type=range]'))return
  touches.set(e.pointerId,{input,initial:input.value,x:e.clientX,y:e.clientY})
 },true)
 panel.addEventListener('input',e=>{
  for(const entry of touches.values())if(entry.input===e.target){
   entry.changed=true
   e.stopImmediatePropagation()
   return
  }
 },true)
 panel.addEventListener('pointermove',e=>{
  const t=touches.get(e.pointerId)
  if(!t)return
  const dx=Math.abs(e.clientX-t.x),dy=Math.abs(e.clientY-t.y)
  if(Math.max(dx,dy)<6)return
  if(dx>dy&&!t.vertical){
   touches.delete(e.pointerId)
   commit(t)
  }else t.vertical=true
 },true)
 const finish=e=>{
  const entry=touches.get(e.pointerId)
  if(!entry)return
  touches.delete(e.pointerId)
  if(e.type==='pointerup'&&!entry.vertical)commit(entry)
  else entry.input.value=entry.initial
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(evt,finish,true)
 window.addEventListener('blur',()=>{
  for(const entry of touches.values())entry.input.value=entry.initial
  touches.clear()
 })
}
