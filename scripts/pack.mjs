import {createHash} from 'node:crypto'
import {mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {brotliCompressSync,constants} from 'node:zlib'

const root=resolve('dist')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const libs={three:'Three.js',ws:'ws',qr:'qr',anton:'Anton',barlow:'Barlow','barlow-condensed':'Barlow Condensed'}
const entries=await Promise.all(Object.entries(libs).map(async([path,title])=>{
 const license=await readFile('licenses/'+path+'.txt','utf8')
 return '<h2>'+title+'</h2><pre lang="en">'+escape(license)+'</pre>'
}))
await writeFile(root+'/licenze.html','<!doctype html><html lang="it"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<title>P.I.T.I.O · Licenze</title><style>body{background:#0b1c2f;color:#fdf0dd;max-width:48rem;margin:2rem auto;padding:0 1rem;font:16px/1.48 sans-serif}h2,a{color:#7fe4cf}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.5 monospace}</style><main><h1>P.I.T.I.O · Licenze</h1>'+
 '<p>Dati cartografici © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Riferimenti visivi della piazza nel manuale di bordo.</p>'+
 entries.join('')+'</main></html>')
// Le varianti sono solo per il trasporto HTTP. Ricostruirle da zero elimina
// anche quelle dei file cambiati se si rilancia pack senza passare da Vite.
const brDir=resolve(root,'.br')
await rm(brDir,{recursive:true,force:true})
await mkdir(brDir)
const names=(await readdir(root,{recursive:true,withFileTypes:true}))
 .filter(f=>f.isFile()&&!['viaggio.json','pitio-worker.js'].includes(f.name))
 .map(f=>resolve(f.parentPath,f.name).slice(root.length).replaceAll('\\','/'))
 .filter(name=>!name.includes('/.')).sort()
const assets=[],variants=new Set()
// Un solo compressore alla volta per limitare la memoria durante la build.
for(const name of names){
 const data=await readFile(root+name)
 const digest=createHash('sha256').update(data).digest()
 assets.push({url:name==='/index.html'?'/':name,bytes:data.length,integrity:'sha256-'+digest.toString('base64')})
 const largeBundle=data.length>=16*1024&&/\.(js|css)$/i.test(name)
 if(!largeBundle&&!/\.glb$/i.test(name))continue
 const file=digest.toString('hex')+'.br'
 if(variants.has(file))continue
 const br=brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:11}})
 if(br.length>=data.length)continue
 await writeFile(resolve(brDir,file),br)
 variants.add(file)
}
const revision=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,20)
await writeFile(root+'/viaggio.json',JSON.stringify({revision,assets}))
console.log('P.I.T.I.O · '+assets.length+' risorse per la modalità aereo · '+variants.size+' varianti Brotli')
