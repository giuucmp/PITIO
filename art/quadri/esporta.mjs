// Da radice, con libwebp e FFmpeg: node art/quadri/esporta.mjs [cartella-png]
// Senza i PNG di lavoro si possono rigenerare le cornici dai WebP lossless.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdtempSync,renameSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {posters} from '../../src/world.js'
const source=process.argv[2]||'art/quadri/originali'
const target='public/art'
const work=mkdtempSync(join(target,'.conversione-'))
const pixels=file=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-i',file,'-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:24*1024*1024})
const webp=(file,options,dest)=>execFileSync('cwebp',['-quiet',...options,file,'-o',dest])
const pending=[]
try{
 for(const [code,label] of Object.values(posters)){
  const png=join(source,code+'.png'),full=join(target,code+'.webp')
  const temp=join(work,code+'.png')
  if(existsSync(png)){
   const current=join(work,code+'.webp')
   webp(png,['-lossless','-exact','-z','6'],current)
   if(!pixels(current).equals(pixels(png)))throw Error('Pixel differenti in '+label)
   pending.push([current,full])
  }else if(!process.argv[2]&&existsSync(full)){
   execFileSync('dwebp',['-quiet',full,'-o',temp])
  }else throw Error('Manca il file '+png)
  const input=existsSync(png)?png:temp
  const height=Number(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=height','-of','csv=p=0',input]))
  const downscale=height>640?['-resize','0','640']:[]
  const frame=code+'-cornice.webp'
  webp(input,[...downscale,'-q','93','-m','6','-sharp_yuv'],join(work,frame))
  pending.push([join(work,frame),join(target,frame)])
  console.log(label,Math.min(height,640)+' px')
 }
 for(const [file,dest] of pending)renameSync(file,dest)
}finally{
 rmSync(work,{force:true,recursive:true})
}
