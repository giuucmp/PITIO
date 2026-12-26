import './puzzles.css'
import {icon} from './icons.js'
import {sound} from './audio.js'

const trials = [
  ['Eco sonar', 'Guarda i segnali e ripetili nello stesso ordine.'],
  ['Alta marea', 'Ferma la lancetta dentro la fascia verde.'],
  ['Rotta', 'Ruota i tratti per collegare la nave all’ancora.'],
]
const shapes = ['anchor','star','ship','heart']
import {asAngle,turn,makeTrial} from './seals.js'

export function puzzle(host, piece, done, seed=Math.floor(Math.random()*4294967296),online=false) {
  const {num,kind,level}=makeTrial(piece.id,seed)
  let trial,attemptNumber=-1,proof=[]
  const [title,tip]=trials[kind]
  const root=document.createElement('section')
  root.className='pzl-shell'
  root.setAttribute('role','dialog')
  root.setAttribute('aria-modal','true')
  root.setAttribute('aria-label',title)
  root.innerHTML=`
    <div class="pzl-layout">
      <div class="pzl-lead">
        <div class="pzl-tag"><span>${icon('piece',17)} Sigillo ${String(num).padStart(2,'0')}</span><strong></strong></div>
        <div class="pzl-title">${title}</div>
        <div class="pzl-tip">${tip}</div>
      </div>
      <div class="pzl-stage"></div>
      <div class="pzl-controls">
        <div class="pzl-meter" aria-hidden="true"></div>
        <div class="pzl-state" role="status"></div>
        <div class="pzl-actions">
          <button type="button" class="pzl-action"></button>
          <button type="button" class="pzl-quit">${icon('close',18)}Rinuncia</button>
        </div>
      </div>
    </div>`
  host.replaceChildren(root)
  const find=s=>root.querySelector('.pzl-'+s)
  const stage=find('stage'), action=find('action'), state=find('state'), meter=find('meter')
  root.querySelector('strong').textContent=piece.label
  const listeners=new AbortController()
  let mode='ready', timer, frame, attempt, closed=false
  function phase(next) {
    mode=next
    root.dataset.phase=mode
  }
  const cancel=()=>{
    clearTimeout(timer)
    cancelAnimationFrame(frame)
  }
  function cleanup() {
    if (closed) return
    closed=true
    cancel()
    listeners.abort()
    root.remove()
  }
  // Un'interruzione non deve consumare un tentativo. Il sonar
  // ripete lo stesso codice, la lancetta riparte dall'ultimo angolo.
  let suspended=false
  cleanup.suspend=value=>{
    if(closed||value===suspended)return
    suspended=value
    attempt?.suspend?.(value)
  }
  function finish(won) {
    if (closed) return
    cleanup()
    done(won,{attempt:attemptNumber,moves:proof})
  }
  function report(msg,count,total) {
    state.textContent=msg
    if (meter.childElementCount!==total) meter.innerHTML='<i></i>'.repeat(total)
    Array.from(meter.children).forEach((el,i)=>el.classList.toggle('pzl-lit',i<count))
  }
  function control(label,sign='play') {
    action.hidden=!label
    if (label) action.innerHTML=icon(sign,18)+label
  }
  function result(won,msg='') {
    if (mode!=='active') return
    cancel()
    // La finestra di rete può essere più corta dell'animazione di conferma.
    // In squadra l'esito arriva dalla nave dopo il controllo della prova.
    if(won&&online)return finish(true)
    phase(won?'won':'failed')
    sound.play(won?'solved':'error')
    state.textContent=won?'Sigillo aperto!':msg
    if (won) {
      control('')
      find('quit').hidden=true
      timer=setTimeout(()=>finish(true),480)
    } else {
      control('Riprova')
      action.focus({preventScroll:true})
    }
  }

  function memory() {
    const {total,order}=trial
    let step=0
    stage.innerHTML='<div class="pzl-tiles">'+shapes.map((name,i)=>
      `<button type="button" class="pzl-pad" data-pad="${i}" aria-label="Segnale ${i+1}">${icon(name,48)}<b>${i+1}</b></button>`
    ).join('')+'</div>'
    const pads=Array.from(stage.querySelectorAll('button'))
    const enable=value=>pads.forEach(p=>p.disabled=!value)
    const show=()=>{
      if (step===total) {
        step=0
        phase('active')
        report('Tocca a te · 0 / '+total,0,total)
        enable(true)
        pads[0].focus({preventScroll:true})
        return
      }
      const pad=pads[order[step++]]
      report('Guarda · '+step+' / '+total,step,total)
      sound.play('pad'+pad.dataset.pad)
      pad.classList.add('pzl-on')
      timer=setTimeout(()=>{
        pad.classList.remove('pzl-on')
        timer=setTimeout(show,180)
      },590-level*55)
    }
    enable(false)
    report(total+' segnali',0,total)
    control('Comincia')
    return {
      start(){
        phase('show')
        control('')
        show()
      },
      suspend(value){
        if(mode!=='show')return
        cancel()
        for(const p of pads)p.classList.remove('pzl-on')
        step=0
        if(!value)show()
      },
      tap(button){
        if (button.dataset.pad===undefined) return
        if (+button.dataset.pad!==order[step]) {
          button.classList.add('pzl-wrong')
          pads[order[step]].classList.add('pzl-on')
          return result(false,'Ordine sbagliato')
        }
        proof.push(+button.dataset.pad)
        sound.play('pad'+button.dataset.pad)
        pads.forEach(p=>p.classList.remove('pzl-on'))
        button.classList.add('pzl-on')
        clearTimeout(timer)
        timer=setTimeout(()=>button.classList.remove('pzl-on'),180)
        step++
        report('Tocca a te · '+step+' / '+total,step,total)
        if (step===total) result(true)
      },
    }
  }

  function tide() {
    const {total,width,offsets}=trial
    let hits=0, angle=0, center=115, started
    const marks=Array.from({length:48},(_,i)=>
      `<path d="M100 9V${i%4?13:18}" transform="rotate(${i*7.5} 100 100)" />`
    ).join('')
    stage.innerHTML=`
      <button type="button" class="pzl-face" aria-label="Ferma la lancetta">
        <svg viewBox="0 0 200 200" fill="none" aria-hidden="true">
          <circle cx="100" cy="100" r="95" stroke="currentColor" opacity=".23"/>
          <g stroke="currentColor" stroke-width="1.6" opacity=".72">${marks}</g>
          <circle cx="100" cy="100" r="69" stroke="#203e57" stroke-width="18"/>
          <circle class="pzl-target" cx="100" cy="100" r="69" pathLength="360"
            stroke="var(--aqua)" stroke-width="18" stroke-dasharray="${width} 360"/>
          <path class="pzl-needle" d="M100 8L107 62 100 75 93 62Z" fill="var(--orange)"
            stroke="var(--navy)" stroke-width="2"/>
        </svg>
        <span class="pzl-counter">0</span>
      </button>`
    const target=find('target'),needle=find('needle'),counter=find('counter')
    const mark=()=>target.setAttribute('transform','rotate('+(center-width/2-90)+' 100 100)')
    const animate=now=>{
      started??=now
      angle=(now-started)*360/(2850-level*235)%360
      needle.setAttribute('transform','rotate('+angle+' 100 100)')
      frame=requestAnimationFrame(animate)
    }
    mark()
    report(total+' centri di fila',0,total)
    control('Comincia')
    return {
      start(){
        phase('active')
        control('Ferma','hand')
        report('Centri · 0 / '+total,0,total)
        frame=requestAnimationFrame(animate)
      },
      suspend(value){
        if(mode!=='active')return
        cancelAnimationFrame(frame)
        if(!value){
          started=performance.now()-angle*(2850-level*235)/360
          frame=requestAnimationFrame(animate)
        }
      },
      tap(){
        // Valuta l'ultima posizione effettivamente disegnata.
        if (Math.abs(turn(angle-center+180)-180)>width/2) return result(false,'Fuori dalla fascia')
        proof.push(angle)
        hits++
        counter.textContent=hits
        report('Centri · '+hits+' / '+total,hits,total)
        if (hits===total) return result(true)
        sound.play('tick')
        center=turn(angle+offsets[hits-1])
        mark()
      },
    }
  }

  function course() {
    const {path,tiles}=trial
    let moves=trial.limit
    const harbor=(sign,angle)=>`<div class="pzl-harbor"><span style="transform:rotate(${angle}deg)"></span>${icon(sign,36)}</div>`
    const elements=Array.from(tiles,(t,k)=>{
      if (k===0) return harbor('ship',asAngle(path[1]))
      if (k===8) return harbor('anchor',asAngle(path[7]-8))
      const line=t.straight?'M50 -2V102':'M50 -2V24Q50 50 76 50H102'
      return `<button type="button" class="pzl-tile" data-pad="${k}" aria-label="Ruota tratto ${k}">
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="${line}" stroke="currentColor" stroke-width="11"/></svg>
      </button>`
    })
    stage.innerHTML='<div class="pzl-chart">'+elements.join('')+'</div>'
    const cells=Array.from(find('chart').children)
    function draw() {
      let joined=0
      for(let i=1;i<path.length-1;i++) {
        const k=path[i], t=tiles[k], cell=cells[k]
        const connected=joined===i-1 && t.angle%(t.straight?180:360)===0
        if (connected) joined++
        cell.classList.toggle('pzl-joined',connected)
        cell.firstElementChild.style.transform='rotate('+(t.base+t.angle)+'deg)'
      }
      report('Mosse rimaste · '+moves,joined,7)
      if (joined===7) {
        cells[8].classList.add('pzl-joined')
        result(true)
      } else if (!moves) result(false,'Mosse finite')
    }
    phase('active')
    control('')
    draw()
    return {
      tap(button){
        if (button.dataset.pad===undefined) return
        tiles[button.dataset.pad].angle+=90
        proof.push(+button.dataset.pad)
        moves--
        sound.play('tick')
        draw()
      },
    }
  }

  function reset() {
    cancel()
    proof=[]
    trial=makeTrial(piece.id,seed+ ++attemptNumber)
    phase('ready')
    attempt=[memory,tide,course][kind]()
  }
  function click(e) {
    e.stopPropagation()
    const btn=e.target.closest('button')
    if (!btn || suspended || mode==='won') return
    if (btn===find('quit')) return finish(false)
    if (btn===action && mode==='failed') {
      reset()
      if (mode==='active') {
        stage.querySelector('button').focus({preventScroll:true})
        return
      }
    }
    if (mode==='ready' && (btn===action || kind===1)) {
      sound.play('tick')
      attempt.start()
    } else if (mode==='active') attempt.tap(btn)
  }
  const opts={signal:listeners.signal}
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchend','touchmove','keyup','contextmenu']) {
    root.addEventListener(type,e=>e.stopPropagation(),opts)
  }
  root.addEventListener('keydown',e=>{
    e.stopPropagation()
    if (e.key==='Escape' && mode!=='won') finish(false)
    if (e.key==='Tab') {
      const buttons=[...root.querySelectorAll('button:not(:disabled):not([hidden])')]
      const first=buttons[0],last=buttons.at(-1)
      if (buttons.length && e.target===(e.shiftKey?first:last)) {
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
    }
  },opts)
  root.addEventListener('click',click,opts)
  reset()
  const focus=action.hidden?stage.querySelector('button'):action
  focus.focus({preventScroll:true})
  return cleanup
}
