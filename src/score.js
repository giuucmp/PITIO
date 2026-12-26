import {audioBank,bankFile} from './banks.js'
import {impact} from './director.js'
import {LINOSA} from './game.js'

// «Pelagie» • Partitura a scene. Note MIDI, tempi in sedicesimi.
// Le famiglie seguono l'ordine del banco stereo generato da art/musica/orchestra.py.
const instruments = {
  strings: [4.3, 38,45,50,57,62,69,74,81],
  short: [.61, 38,45,50,57,62,69,74],
  horns: [3.2, 50,57,62,67,72],
  brass: [2.65, 38,45,50],
  choir: [4.3, 50,57,62,69],
  lute: [1.6, 50,57,62,69,74,81],
  boom: [2.4,0], drum: [1.48,0], snare: [.81,0], crash: [3,0], swell: [3,0]
}
const bank = {}
let offset=0
for(const [part,[duration,...keys]] of Object.entries(instruments)){
  bank[part]=keys.map(key=>{
    const clip={key,start:offset+.021,duration}
    offset+=duration+.06
    return clip
  })
}

// Decodifica una volta a 32 kHz anche su dispositivi con DAC a 48 kHz.
// La scena 3D e gli effetti restano utilizzabili anche in caso di rete instabile.
let samples
export const prepareScore=audioBank(async()=>{
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
  if(!Offline)return
  const response=await bankFile('/music/pelagie.mp3')
  const data=await new Offline(2,1,32000).decodeAudioData(await response.arrayBuffer())
  if(Math.abs(data.duration-offset)>.12)throw Error('Banco musicale incompleto')
  samples=data
})

// Il piccolo complesso del minigioco usa gli stessi strumenti, senza
// richiedere un altro MP3 o una seconda copia decodificata.
export function scoreSample(voice,key){
  if(!samples)return null
  const clip=bank[voice].reduce((a,b)=>Math.abs(a.key-key)<=Math.abs(b.key-key)?a:b)
  return {data:samples,clip,rate:2**((key-clip.key)/12)}
}

const D=[38,50,57,62,65], B=[34,46,53,58,62], F=[41,48,53,57,60],
  C=[36,48,55,60,64], G=[31,43,50,58,62], A=[33,45,52,57,61],
  E=[40,48,55,60,64], P=[33,45,53,57,62]
const opening=[D,B,F,C,G,D,B,A]
const voyage=[D,C,B,P,G,B,E,A]
const coast=[F,C,D,B,G,D,A,D]
// Motivo di quinta ascendente. I corni lo espongono all'imbarco, poi
// passano il tema a viola e mandola durante la traversata.
const theme=[
  [[0,62,5],[6,69,5],[12,67,2],[14,65,2]],
  [[0,65,7],[8,62,4],[12,64,2],[14,65,2]],
  [[0,69,7],[8,72,5],[14,74,2]],
  [[0,67,9],[10,64,2],[12,65,2],[14,67,2]],
  [[0,70,6],[6,69,2],[8,67,5],[14,62,2]],
  [[0,69,7],[8,65,3],[12,62,2],[14,65,2]],
  [[0,67,5],[6,65,2],[8,64,4],[12,62,3]],
  [[0,61,6],[6,64,2],[8,69,6],[14,57,2]]
]
const reply=[
  [[0,65,7],[8,69,4],[12,67,2],[14,65,2]],
  [[0,64,12],[12,60,2],[14,62,2]],
  [[0,65,9],[10,62,2],[12,57,4]],
  [[0,62,12],[14,65,2]],
  [[0,67,7],[8,70,6],[14,69,2]],
  [[0,65,6],[6,64,2],[8,62,7]],
  [[0,61,7],[8,57,4],[12,64,4]],
  [[0,62,15]]
]
const tempi={menu:96,intro:96,game:83,dark:71,alarm:142,market:114,end:96,defeat:68,Linosa:80,Lampedusa:80}
const gains={menu:.92,intro:.98,game:.83,dark:.76,alarm:.97,market:.86,end:.93,defeat:.92,Linosa:.82,Lampedusa:.87}

// Ogni battuta viene preparata una volta. Si programmano soltanto gli eventi
// compresi nel breve intervallo successivo, su AudioContext.currentTime.
export function arrange(mode,bar,time=bar*240/tempi[mode]){
  const events=[]
  const n=(beat,voice,note,duration,velocity)=>events.push({beat,voice,note,duration,velocity})
  const hit=(beat,voice,v)=>n(beat,voice,0,40,v)
  const i=bar%8, phrase=Math.floor(bar/8)
  const danger=mode==='alarm',sneak=mode==='game'||mode==='dark'
  const dark=mode==='dark',market=mode==='market'
  const reprise=mode==='end'?phrase%4!==1:market||(!sneak&&!danger&&phrase%3===1)
  const variation=[0,2,1,3,2,4,0,1,4,2,3,1][phrase%12]
  const arc=phrase%10,crest=arc===2||arc===9
  const day=time>=LINOSA-195
  let passage=reprise?coast:opening
  if(sneak)passage=crest?(arc===2?opening:coast):[opening,voyage,coast][(phrase+Math.floor(phrase/12))%3]
  const [bass,low,fifth,mid,high]=passage[i]
  const line=passage===coast?reply:theme

  if(mode==='Linosa'||mode==='Lampedusa'){
    // Due battute di tre secondi. Linosa lascia la quinta sospesa, a
    // Lampedusa la risposta della mandola prepara la tonalità della piazza.
    if(bar>=2)return events
    const port=mode==='Linosa'
    const [root,tenor,alto,soprano,top]=(port?[D,B]:[C,F])[i]
    n(0,'strings',root,16,.22)
    n(0,'strings',alto,16,.14)
    n(1,'choir',soprano,15,port?.118:.15)
    if(!i)hit(0,'boom',.225)
    if(port){
      n(1,'horns',i?65:62,5,.244)
      n(7,'horns',i?62:69,8,.265)
      n(11,'lute',soprano+12,5,.118)
    }else{
      n(0,'horns',top,14,.218)
      const response=[tenor,alto,soprano,top,soprano]
      response.forEach((key,j)=>n([1,4,7,10,12][j],'lute',key+12,6,i?.25:.181))
      if(i)hit(0,'crash',.122)
    }
  }else if(mode==='defeat'){
    // Petrusa. La quinta del tema di partenza si rovescia sul basso
    // discendente. Lo spazio iniziale lascia in primo piano il cancello.
    const bottom=[38,36,34,33,31,34,33,38][i]
    const melody=[57,55,53,52,50,53,52,50][i]
    n(0,'strings',bottom,16,.39)
    n(i?0:4,'brass',bottom,8,i?.24:.42)
    n(1,'strings',melody,14,.2)
    if(i===0||i===4)hit(i?0:2,'boom',.37)
    if(phrase%2||i>2)n(2,'choir',melody+12,14,.145)
    if(i%2===0){
      n(5,'horns',melody,6,.32)
      n(12,'horns',melody-2,4,.21)
    }else if(i!==7){
      n(4,'lute',melody+12,8,.164)
      n(9,'lute',melody+7,6,.116)
    }
  }else if(danger){
    // Allarme • 3+3+2, pedale in Re, risposte in ottava.
    const pedal=i<4?38:bass
    const chase=phrase%2?[pedal,pedal+7,pedal,pedal+12,pedal,pedal+7,pedal+12,pedal]:
     [pedal,pedal,pedal+12,pedal,pedal+7,pedal,pedal+12,pedal+7]
    chase.forEach((key,j)=>n(j*2,'short',key,1.94,[0,3,6].includes(j)?.48:.27))
    n(0,'strings',mid+12,15,.16)
    n(0,'strings',fifth,15,.2)
    for(const beat of i%2?[0,6,12]:[0,6,10,12]){
      n(beat,'brass',beat===0?bass:low,beat===0?5:2.6,.37)
      hit(beat,'drum',.26)
    }
    if(i%2===0){
      hit(0,'boom',.55)
      n(0,'horns',mid,5,.36)
      n(6,'horns',high,3,.32)
      n(10,'horns',mid,5,.29)
    }else{
      n(0,'strings',high+12,10,.21)
      n(10,'short',mid+12,2,.19)
      n(12,'short',fifth+12,2,.26)
    }
    if(!i)hit(0,'crash',.14)
    for(const beat of i===7?[4,8,10,12,13,14,15]:[4,12])hit(beat,'snare',beat===4?.22:.15)
  }else if(market){
    // Giro di piazza. La mandola cede una frase al canto degli archi,
    // poi resta sola per sei battute. Le percussioni rientrano in levare.
    const dance=phrase%6,solo=dance===3&&i<6,turn=Math.floor(phrase/6)%3
    const bow=dance===5||dance===2&&i>=4
    n(0,'strings',low,12,solo?.102:.17)
    if(!solo){
      for(const beat of dance===4?[0,3,6,10,12]:[0,6,8,14])n(beat,'short',beat%8===0?bass:fifth,3,.26)
      for(const beat of turn===2&&i%2?[0,6,12]:[0,8])hit(beat,'drum',.17)
      for(const beat of turn===1?[4,11,14]:[4,12])hit(beat,'snare',.105)
    }
    for(const [beat,key,duration] of reply[i]){
      n(beat,bow?'strings':'lute',key+(solo?0:12),duration+(bow?.45:2),bow?.253:.37)
      if(duration>6)n(beat+4,'lute',key+(bow?0:12),4,.17)
      if(dance===1)n(beat,'strings',key,duration,.2)
    }
    const counter=dance===4?[mid,high,mid,fifth]:[fifth,mid,high,mid]
    counter.forEach((key,j)=>n(j*4+2,'lute',key+(solo?12:0),6,solo?.123:.16))
    if(dance===2)n(0,'horns',mid,12,.135)
  }else if(sneak&&crest&&!dark){
    // Due ritorni del tema in ogni arco di circa quattro minuti. I corni
    // lanciano la quinta a notte fonda, all'alba il coro apre la risposta.
    const horn=(arc===2)!==(i>=4)
    n(0,'strings',bass,16.9,.217)
    n(0,day?'choir':'strings',fifth,16,.146)
    if(i===0||i===4)hit(0,'boom',.312)
    if(i>=4)n(0,'brass',low,10,.17)
    if(!day&&i%2===0)n(1,'choir',mid,14,.126)
    for(const [beat,key,duration] of line[i]){
      n(beat,horn?'horns':'strings',key+(horn?0:12),duration+.34,horn?.29:.223)
      if(duration>=6)n(beat+2,horn?'strings':'lute',key+(horn?12:0),duration-1,horn?.1:.194)
    }
    if(i<4){
      hit(0,'drum',.134)
      hit(10,'drum',.104)
    }else{
      ;[low,fifth,mid,fifth].forEach((key,j)=>n([0,3,6,11][j],'short',key,2.54,j?.153:.233))
      hit(0,'drum',.171)
      hit(12,'drum',.133)
      if(i===7)hit(14,'snare',.098)
    }
  }else if(sneak){
    // Esplorazione • si alternano archi, richiami lontani, pizzicati e respiro.
    // Le stanze buie conservano il punto della partitura ma cambiano il timbro.
    const quiet=variation===3||variation===4
    if(!quiet||i<5||dark)n(0,'strings',bass,16.9,dark?.24:.19)
    if(i%2===0){
      hit(0,'boom',dark?.24:.19)
      if(!quiet||dark)n(0,'brass',low,10,.135)
    }
    if(dark){
      n(0,'choir',fifth,16,.115)
      if(i%2){
        n(1,'strings',mid+12,14,.095)
        n(5,'strings',mid+13,8,.045)
      }
      const pulse=[[0,3,10],[0,2.5,8],[0,6,12],[0,10],[0,3,11]][variation]
      for(const beat of pulse)hit(beat,'drum',beat?.076:.162)
      if(i%4===3)n(7,quiet?'horns':'lute',quiet?mid:high+12,10,.106)
    }else{
      if(!quiet||i<4){
        n(0,'strings',fifth,16.9,.132)
        n(1,'strings',high,14,.125)
      }
      if(variation===0||variation===1){
        const motif=variation===0?[low,fifth,mid,low,fifth,mid]:[mid,high,fifth,low,mid,fifth]
        motif.forEach((key,j)=>n([0,2,4,6,10,12][j],'short',key,2.1,j%3===0?.241:.126))
        hit(0,'drum',.124)
        hit(10,'drum',.098)
        if(variation===0&&i%2===0)n(1,day?'lute':'horns',day?mid+12:mid,12,day?.234:.18)
        if(variation===1)n(0,'choir',day?high:mid,16,.138)
      }else if(variation===2){
        for(const [beat,key,duration] of line[i]){
          const pitch=passage===voyage?(beat<7?mid:high):key
          n(beat,'lute',pitch+(day?12:0),duration+3,.22)
          if(beat===0)n(beat,'strings',pitch+12,11,.116)
        }
      }else if(variation===3){
        if(i%2===0)n(3,'lute',high+12,13,.131)
      }else{
        n(0,'choir',mid,16,.129)
        if(i<4)n(0,'horns',high,13,.18)
      }
    }
  }else{
    const full=!reprise
    const finale=phrase%3===2
    const rise=finale?1.09:1
    n(0,'strings',bass,17,.295)
    n(0,'strings',fifth,16,.18)
    n(.18,'strings',high,16,.19)
    n(0,'choir',mid,16,.158)
    if(full||i>=4){
      n(0,'brass',bass,10,.324)
      n(0,'brass',low,6,.182)
      const ostinato=[low,fifth,mid,low,low,fifth,mid,fifth]
      ostinato.forEach((k,j)=>n(j*2,'short',k,2.15,[0,3,6].includes(j)?.31:.173))
      if(finale)for(const beat of [0,6,12])n(beat,'short',high+12,2.9,.205)
      hit(0,'boom',i%2?.37:.56)
      for(const beat of [0,6,10,12])hit(beat,'drum',beat===0?.29:beat===10?.132:.22)
      if(i%2===1){
        hit(14,'drum',.137)
        hit(15,'drum',.16)
      }
      if(!i||i===4)hit(0,'crash',.186)
      if(i===3||i===7)hit(0,'swell',.168)
      if(finale)for(const beat of [4,12,14])hit(beat,'snare',.135)
    }else{
      ;[fifth,mid,high,mid,fifth,mid].forEach((key,j)=>n([0,3,6,8,11,14][j],'lute',key,6,.176))
      if(!i)hit(0,'crash',.123)
    }
    for(const [beat,key,duration] of line[i]){
      if(full){
        n(beat,'horns',key,duration+.36,.421*rise)
        n(beat,'strings',key+12,duration+.18,.135*rise)
        if(duration>3)n(beat,'horns',key-12,duration+.3,.2)
      }else{
        n(beat,'strings',key+12,duration+.27,.31)
        n(beat,'lute',key,duration+4,.22)
        if(i>3)n(beat,'horns',key,duration,.188)
      }
    }
  }
  if(mode==='intro'&&bar>=14&&bar<=17){
    // Si sente prima la cerniera, poi il colpo al contatto col ponte.
    // Il piatto rovesciato dura tre secondi e culmina con la rottura.
    const tick=15/tempi.intro,split=impact/tick-16*bar
    for(const event of events)if(event.beat<split)
      event.velocity*=bar<16?.71:['horns','strings','choir'].includes(event.voice)?.47:.125
    if(bar===16)hit(split-2.97/tick,'swell',.167)
    if(bar===17)hit(split-.018/tick,'boom',.352)
  }
  return events.sort((a,b)=>a.beat-b.beat)
}

function hall(ctx,out){
  // Coda riverberata comune. Prime riflessioni già incorporate negli strumenti.
  const length=Math.floor(ctx.sampleRate*1.94)
  const room=ctx.createBuffer(2,length,ctx.sampleRate)
  for(let i=0;i<2;i++){
    const data=room.getChannelData(i)
    let prev=0
    for(let j=0;j<length;j++){
      prev=.58*prev+.42*(Math.random()*2-1)
      data[j]=prev*Math.min(1,j/(ctx.sampleRate*.038))*Math.exp(-5.65*j/length)
    }
  }
  const reverb=ctx.createConvolver()
  reverb.buffer=room
  const wet=ctx.createGain()
  wet.gain.value=.29
  reverb.connect(wet)
  wet.connect(out)
  return reverb
}

export function orchestra(ctx,out){
  let room,section='pause',track,active=new Map(),pending=[],bar=0,origin=0,tick=1
  const cursors={game:0,market:0}
  const cursor=key=>key==='dark'?'game':key
  let chase=0
  function cue(next,elapsed){
    const now=ctx.currentTime
    // Il film resta agganciato al tempo della stanza. La tolleranza lascia
    // scorrere le normali correzioni di rete senza riattaccare le note.
    if(next===section&&(!Number.isFinite(elapsed)||Math.abs(now-origin-elapsed)<.32))return
    const cross=cursor(next)==='game'&&cursor(section)==='game'
    if(track){
      const key=cursor(section)
      if(Object.hasOwn(cursors,key))cursors[key]=Math.max(0,(now-origin)/tick)
      track.gain.setTargetAtTime(0,now,cross?.09:.046)
      if(!active.size)track.disconnect()
      // Solo le note già udibili sfumano nella scena successiva.
      for(const [node,at] of active)node.stop(at>=now?now:now+(cross?.47:.254))
      active=new Map()
    }
    section=next
    track=null
    if(next==='pause')return
    // Un solo cursore in sedicesimi per il ponte e il locale al buio.
    // Non usare il numero della prossima battuta, già anticipata dal pump.
    tick=15/tempi[section]
    let beat=Number.isFinite(elapsed)?Math.max(0,elapsed)/tick:cursors[cursor(next)]??0
    if(next==='alarm')beat=16*[0,4,2,6][chase++%4]
    bar=Math.floor(beat/16)
    origin=now+.018-beat*tick
    pending=[]
    track=ctx.createGain()
    if(cross){
      track.gain.value=0
      track.gain.setTargetAtTime(gains[section],now,.076)
    }else track.gain.value=gains[section]
    track.connect(out)
    if(room)track.connect(room)
  }
  function play(event,at,late){
    // Rientrando fra due attacchi riprendono solo i suoni tenuti. Nessuna
    // raffica di percussioni se il banco è arrivato o il frame è saltato.
    const spent=late>.08?late:0
    if(spent&&!['strings','horns','choir','brass','swell'].includes(event.voice))return
    const {data,clip,rate}=scoreSample(event.voice,event.note)
    const duration=Math.min(clip.duration/rate,event.duration*tick)-spent
    if(duration<.072)return
    const src=ctx.createBufferSource(),env=ctx.createGain()
    src.buffer=data
    src.playbackRate.value=rate
    const release=Math.min(event.voice==='swell'?.052:.235,duration*.34)
    const amplitude=event.velocity*(.966+Math.random()*.067)
    env.gain.setValueAtTime(spent?0:amplitude,at)
    if(spent)env.gain.linearRampToValueAtTime(amplitude,at+.039)
    env.gain.setValueAtTime(amplitude,at+duration-release)
    env.gain.linearRampToValueAtTime(0,at+duration)
    src.connect(env)
    env.connect(track)
    const pool=active,group=track
    src.onended=()=>{
      pool.delete(src)
      if(!pool.size&&group!==track)group.disconnect()
    }
    pool.set(src,at)
    src.start(at,clip.start+spent*rate,clip.duration-spent*rate)
    src.stop(at+duration+.01)
  }
  function pump(time){
    if(!track||!samples||ctx.state!=='running')return
    if(!room){
      room=hall(ctx,out)
      track.connect(room)
    }
    const now=ctx.currentTime
    let start=origin+bar*16*tick
    if(start<now-16*tick){
      pending=[]
      bar=Math.floor((now-origin)/(16*tick))
      start=origin+bar*16*tick
    }
    while(start<now+.295){
      if(!pending.length)pending=arrange(section,bar,time)
      while(pending.length&&start+pending[0].beat*tick<now+.295){
        const event=pending.shift(),at=start+event.beat*tick
        play(event,Math.max(at,now+.004),now-at)
      }
      if(pending.length)return
      start+=16*tick
      bar++
    }
  }
  return {cue,pump}
}
