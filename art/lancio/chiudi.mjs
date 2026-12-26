// Consegna del trailer. node art/lancio/chiudi.mjs h|v [soloHD|compatto]
// I file sorgente rimangono in output/lancio. Nessun caricamento in rete.
import {spawnSync} from 'node:child_process'
import {readFileSync,openSync,readSync,closeSync,renameSync,statSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {decodeQR} from 'qr/decode.js'
import {encodeQR} from 'qr'
import assert from 'node:assert/strict'
import {fps,site,length,spot} from './copione.mjs'
const [axis='h',variant='']=process.argv.slice(2)
assert.ok(['h','v'].includes(axis)&&['','soloHD','compatto'].includes(variant))
const short=axis==='v',stem=short?'verticale':'lancio',out=resolve('output'),dir=join(out,'lancio')
const name='PITIO-Trailer'+(short?'-verticale':'')
const frames=length(short)*fps,secs=length(short)
const run=(exe,args)=>{
 const child=spawnSync(exe,args,{maxBuffer:24*1024*1024})
 if(child.error)throw child.error
 if(child.status!==0)throw Error(child.stderr.toString().slice(-1800))
 return child.stdout
}
const video=(...args)=>run('ffmpeg',['-hide_banner','-nostdin','-v','error','-y',...args])
const proof=JSON.parse(readFileSync(join(dir,stem+'-HD.json'),'utf8'))
assert.equal(proof.frames.length,frames)
assert.ok(proof.frames.every(([index,kind,bytes],i)=>i===index&&kind===spot(short,i/fps).type&&bytes>4000))
assert.equal(proof.fps,fps)
function qrCheck(path,width){
 // Cerca il segno nel quadrante intero, con il mare e il testo attorno.
 // Nessuna rigenerazione dei moduli durante la lettura.
 const side=encodeQR(site,'raw',{ecc:'high',border:4,optimize:true}).length
 const pixels=side*Math.floor(410/side)
 const w=2*Math.ceil(width*(pixels+142)/1920/2),h=w
 const raster=video('-ss','70.1','-i',path,'-vf','scale='+width+':-2:flags=lanczos,crop='+w+':'+h+':iw-ow:ih-oh','-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-')
 assert.equal(raster.length,w*h*4)
 return decodeQR({width:w,height:h,data:Uint8Array.from(raster)})
}
for(const light of variant==='soloHD'?[false]:variant==='compatto'?[true]:[false,true]){
 const base=name+(light?'-chat':''),path=join(out,base+'.mp4'),pending=join(dir,base+'.part.mp4')
 const resolution=light?720:1080
 const filter=light?['-vf',short?'scale=720:1280:flags=lanczos':'scale=1280:720:flags=lanczos','-c:v','libx264','-preset','slow','-threads','4','-g','60','-crf',short?'19':'20','-maxrate',short?'3040k':'1460k','-bufsize',short?'3600k':'2400k']:['-c:v','copy']
 video('-i',join(dir,stem+'-HD.mp4'),'-i',join(dir,'mix',stem+'.wav'),'-map','0:v:0','-map','1:a:0',
  ...filter,'-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
  '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-af','alimiter=limit=0.685:attack=3:release=60:level=false:latency=true','-c:a','aac','-b:a',light?'128k':'224k','-ar','48000','-movflags','+faststart',
  '-metadata','title=P.I.T.I.O • Trailer di lancio'+(short?' verticale':''),
  '-metadata:s:a:0','language=ita','-metadata','comment='+site,pending)
 const {streams,format}=JSON.parse(run('ffprobe',['-v','error','-show_format','-show_streams','-of','json',pending]))
 const [v,a]=streams
 assert.equal(streams.length,2)
 assert.equal(v.codec_name,'h264');assert.equal(v.pix_fmt,'yuv420p')
 assert.equal(v.width,short?resolution:resolution*16/9);assert.equal(v.height,short?resolution*16/9:resolution)
 assert.equal(v.r_frame_rate,fps+'/1');assert.equal(v.color_space,'bt709');assert.equal(v.color_primaries,'bt709');assert.equal(v.color_transfer,'bt709')
 assert.equal(+v.nb_frames,frames)
 assert.equal(a.codec_name,'aac');assert.equal(a.channels,2);assert.equal(a.sample_rate,'48000')
 assert.equal(a.tags.language,'ita')
 for(const d of [format,v,a]){assert.ok(Math.abs(+d.duration-secs)<.025);assert.ok(Math.abs(+d.start_time)<.002)}
 const chunk=Buffer.alloc(1024)
 const fd=openSync(pending,'r')
 try{readSync(fd,chunk)}finally{closeSync(fd)}
 assert.ok(chunk.includes('moov'))
 const bytes=statSync(pending).size
 if(light)assert.ok(bytes<16000000,'Supera 16 MB')
 const codes=[]
 if(!short)for(const w of [...new Set([+v.width,1280,960,640])]){
  let url
  try{url=qrCheck(pending,w)}catch{}
  codes.push([w,url===site])
  if(w>=960)assert.equal(url,site,'Verifica QR a '+w)
 }
 const audit={file:base+'.mp4',video:v.codec_name,audio:a.codec_name,width:v.width,height:v.height,frames,fps,duration:secs,bytes,codes}
 if(!light)video('-ss',short?'28.3':'68.8','-i',pending,'-frames:v','1',join(out,base+'.png'))
 renameSync(pending,path)
 writeFileSync(join(dir,base+'-riscontro.json'),JSON.stringify(audit,null,2))
 console.log(JSON.stringify(audit))
}
