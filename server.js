import {attachHub} from './net/hub.js'
import { createHash, timingSafeEqual } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { brotliDecompressSync, gzipSync } from 'node:zlib'

const dist = fileURLToPath(new URL('./dist', import.meta.url))
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.wasm':'application/wasm',
  '.glb':'model/gltf-binary', '.gltf':'model/gltf+json', '.bin':'application/octet-stream',
  '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.jpeg':'image/jpeg', '.jpg':'image/jpeg', '.avif':'image/avif',
  '.woff':'font/woff', '.woff2':'font/woff2', '.mp3':'audio/mpeg', '.ogg':'audio/ogg',
}
const compressible = new Set(['.html','.js','.css','.json','.svg','.glb','.gltf','.wasm','.bin'])
const hash = data => createHash('sha256').update(data).digest()
const variant = (body,digest=hash(body)) => ({body, etag:'"'+digest.toString('base64url')+'"'})

function readBrotli(root,digest,data) {
  try {
    const dir = join(root,'.br')
    if (!lstatSync(dir,{throwIfNoEntry:false})?.isDirectory()) return
    const path = join(dir,digest.toString('hex')+'.br')
    const stat = lstatSync(path,{throwIfNoEntry:false})
    if (!stat?.isFile() || !stat.size || stat.size>=data.length) return
    const body = readFileSync(path)
    const {buffer,engine} = brotliDecompressSync(body,{info:true,maxOutputLength:data.length})
    if (engine.bytesWritten===body.length && buffer.equals(data)) return variant(body)
  } catch {
    // Una variante assente o danneggiata non deve impedire l'avvio del gioco.
  }
}

// Il bundle del gioco è piccolo. Preparare i file una volta evita compressioni
// concorrenti e lascia il filesystem fuori dal percorso delle richieste HTTP.
function readBundle(root) {
  const files = new Map()
  function scan(dir, prefix) {
    for (const entry of readdirSync(dir, {withFileTypes:true})) {
      if (entry.name.startsWith('.')) continue
      const path = join(dir,entry.name)
      const key = prefix+'/'+entry.name
      if (entry.isDirectory()) {
        scan(path,key)
        continue
      }
      const ext = extname(entry.name).toLowerCase()
      if (!entry.isFile() || !types[ext]) continue
      const data = readFileSync(path)
      const digest = hash(data)
      const file = {type:types[ext], plain:variant(data,digest)}
      if (['.glb','.js','.css'].includes(ext)) file.br=readBrotli(root,digest,data)
      if (compressible.has(ext) && data.length>=512) {
        const zip = gzipSync(data)
        if (zip.length<data.length) file.gzip=variant(zip)
      }
      files.set(key,file)
    }
  }
  if (!lstatSync(root).isDirectory()) throw new Error('Cartella dist non valida')
  scan(root,'')
  if (!files.has('/index.html')) throw new Error('Build incompleta, manca dist/index.html')
  return files
}

function chooseEncoding(file,header) {
  if (!header) return 'plain'
  const weights = new Map()
  for (const part of header.toLowerCase().split(',')) {
    const [name,param] = part.split(';')
    const q = param===undefined ? 1 : Number(param.trim().match(/^q\s*=\s*([\d.]+)$/)?.[1])
    weights.set(name.trim(),q>=0 && q<=1 ? q : 0)
  }
  const wildcard = weights.get('*')
  // Senza peso esplicito, identity è il ripiego tranne quando *;q=0 lo esclude.
  const identity = weights.get('identity') ?? (wildcard===0 ? 0 : undefined)
  let choice = identity===0 ? null : 'plain'
  let best = identity ?? 0
  for (const name of ['gzip','br']) {
    const q = weights.get(name) ?? wildcard ?? 0
    if (file[name] && q>0 && q>=best) {
      choice=name // A parità di peso preferiamo Brotli.
      best=q
    }
  }
  return choice
}

export function createGameServer({root=dist,password=process.env.PITIO_PASSWORD}={}) {
  const files = readBundle(root)
  const expected = password ? hash(Buffer.from('pitio:'+password).toString('base64')) : null
  const authorized=req=>{
    if(!expected)return true
    const match=/^Basic\s+(\S+)$/i.exec(req.headers.authorization||'')
    return !!match&&timingSafeEqual(hash(match[1]),expected)
  }
  const server=createServer((req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Robots-Tag','noindex, nofollow')
    res.setHeader('Cache-Control','no-store')
    function reply(status,text) {
      res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8'})
      res.end(text)
    }
    if (req.method!=='GET' && req.method!=='HEAD') {
      res.setHeader('Allow','GET, HEAD')
      return reply(405,'Metodo non consentito')
    }
    const raw = req.url.split('?',1)[0]
    if (raw==='/healthz') return reply(200,'ok')
    if (!authorized(req)) {
        res.setHeader('WWW-Authenticate','Basic realm="P.I.T.I.O", charset="UTF-8"')
        return reply(401,'Accesso riservato')
    }
    let key
    try { key = raw==='/' ? '/index.html' : decodeURIComponent(raw) }
    catch { return reply(400,'Percorso non valido') }
    const file = files.get(key)
    // Anche una partita già aperta prima della conversione può leggere i quadri.
    if (!file && /^\/art\/[a-f0-9]{8}\.png$/.test(key)) {
      const current = key.slice(0,-4)+'.webp'
      if (files.has(current)) {
        res.writeHead(302,{Location:current})
        return res.end()
      }
    }
    if (!file) return reply(404,'File non trovato')

    const encoding = chooseEncoding(file,req.headers['accept-encoding'])
    if (file.br || file.gzip || !encoding) res.setHeader('Vary','Accept-Encoding')
    if (!encoding) return reply(406,'Nessuna codifica accettabile')
    const hashed = /^\/assets\/[^/]+-[\w-]{8,}\.[a-z0-9]+$/i.test(key)
    const cache = hashed ? 'public, max-age=31536000, immutable' : 'no-cache'
    res.setHeader('Cache-Control',expected?'private, no-store':cache)
    const {body,etag} = file[encoding]
    if (encoding!=='plain') res.setHeader('Content-Encoding',encoding)
    res.setHeader('ETag',etag)
    const tags = req.headers['if-none-match']?.split(',') ?? []
    if (tags.some(t=>t.trim()==='*' || t.trim().replace(/^W\//,'')===etag)) {
      res.writeHead(304)
      return res.end()
    }
    res.setHeader('Content-Type',file.type)
    res.setHeader('Content-Length',body.length)
    res.end(req.method==='HEAD' ? undefined : body)
  })
  server.hub=attachHub(server,{authorized})
  return server
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const server = createGameServer()
  server.listen(Number(process.env.PORT || 3000),'0.0.0.0',()=>{
    console.log('P.I.T.I.O in ascolto sulla porta '+server.address().port)
  })
  process.once('SIGTERM',()=>{server.hub.stop();server.close()})
}
