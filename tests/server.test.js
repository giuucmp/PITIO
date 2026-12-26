import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { request } from 'node:http'
import { cp, mkdtemp, mkdir, readdir, readFile, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, brotliDecompressSync, gunzipSync } from 'node:zlib'
import { createGameServer } from '../server.js'

const home = '<!doctype html><title>P.I.T.I.O</title>'
const script = 'console.log("Test");\n'.repeat(2000)
const model = Buffer.from('glTF\0\xff'.repeat(1200),'latin1')
const bundle = '/assets/index-Zf01x_Dj.js'
const porto = '/models/porto.glb'
const brName = data => createHash('sha256').update(data).digest('hex')+'.br'

async function fixture(t, {password = '', prepare} = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'pitio-http-'))
  const root = join(dir, 'dist')
  t.after(() => rm(dir, {recursive:true, force:true}))
  await mkdir(join(root, 'assets'), {recursive:true})
  await mkdir(join(root, 'models'))
  await mkdir(join(root, 'art'))
  await Promise.all([
    writeFile(join(root, 'index.html'), home),
    writeFile(join(root, bundle), script),
    writeFile(join(root, 'models', 'porto.glb'), model),
    writeFile(join(root, 'immagine test.png'), 'PNG'),
    writeFile(join(root, 'art', 'fe12ca41.webp'), 'Quadro'),
    writeFile(join(root, '.env'), 'private'),
    writeFile(join(dir, 'server.js'), 'private'),
    symlink(join(dir, 'server.js'), join(root, 'link.js')),
    symlink(dir, join(root, 'parent')),
  ])
  await prepare?.(root)
  const server = createGameServer({root, password})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const {port} = server.address()
  return (path, headers = {}, method = 'GET') => new Promise((resolve,reject) => {
    const req = request({hostname:'127.0.0.1', port, path, headers, method, agent:false}, res => {
      const chunks = []
      res.on('data', data => chunks.push(data))
      res.on('end', () => resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
      res.on('error', reject)
    })
    req.on('error', reject)
    req.end()
  })
}

async function withBrotli(root) {
  const dir = join(root,'.br')
  await mkdir(dir)
  await writeFile(join(dir,brName(model)),brotliCompressSync(model))
  await writeFile(join(dir,brName(script)),brotliCompressSync(script))
  await writeFile(join(dir,'interno.js'),'privato')
}

test('Build • il manifest descrive solo gli originali, Brotli resta privato anche al secondo passaggio', async t => {
  const cwd = await mkdtemp(join(tmpdir(),'pitio-pack-'))
  t.after(() => rm(cwd,{recursive:true,force:true}))
  const root = join(cwd,'dist')
  const dir = join(root,'.br')
  const css = 'body{color:red}\n'.repeat(2000)
  const pack = () => execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/pack.mjs',import.meta.url))],{cwd})
  await cp(new URL('../licenses/',import.meta.url),join(cwd,'licenses'),{recursive:true})
  await mkdir(join(root,'assets'),{recursive:true})
  await mkdir(join(root,'models'))
  await mkdir(join(root,'.interno'))
  await Promise.all([
    writeFile(join(root,'index.html'),home),
    writeFile(join(root,bundle),script),
    writeFile(join(root,'copia.js'),script),
    writeFile(join(root,porto),model),
    writeFile(join(root,'stile.css'),css),
    writeFile(join(root,'piccolo.js'),'x'.repeat(1024)),
    writeFile(join(root,'foto.png'),'p'.repeat(65536)),
    writeFile(join(root,'pitio-worker.js'),'w'.repeat(65536)),
    writeFile(join(root,'.interno','segreto.js'),'z'.repeat(65536)),
  ])
  pack()
  const manifest = await readFile(join(root,'viaggio.json'),'utf8')
  const {assets} = JSON.parse(manifest)
  assert.deepEqual(assets.map(a=>a.url).sort(),['/',bundle,'/copia.js','/foto.png','/licenze.html',porto,'/piccolo.js','/stile.css'])
  for (const asset of assets) {
    const data = await readFile(join(root,asset.url==='/'?'index.html':asset.url))
    assert.equal(asset.bytes,data.length)
    assert.equal(asset.integrity,'sha256-'+createHash('sha256').update(data).digest('base64'))
  }
  const expected = [model,script,css]
  assert.ok((await readdir(root)).includes('.br'),'Mancano le varianti Brotli della build')
  assert.deepEqual((await readdir(dir)).sort(),expected.map(brName).sort())
  for (const data of expected) {
    const br = await readFile(join(dir,brName(data)))
    assert.deepEqual(brotliDecompressSync(br),Buffer.from(data))
  }
  await writeFile(join(dir,brName('vecchio')),'scaduto')
  pack()
  assert.equal(await readFile(join(root,'viaggio.json'),'utf8'),manifest)
  assert.deepEqual((await readdir(dir)).sort(),expected.map(brName).sort())
})

test('HTTP • index, HEAD, metodi e file pubblici', async t => {
  const get = await fixture(t)
  const index = await get('/?partita=1')
  assert.equal(index.status, 200)
  assert.equal(index.body.toString(), home)
  assert.match(index.headers['content-type'], /^text\/html/)
  assert.match(index.headers['cache-control'], /no-cache/)
  const head = await get('/index.html', {}, 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(+head.headers['content-length'], Buffer.byteLength(home))
  assert.equal(head.body.length, 0)
  const png = await get('/immagine%20test.png', {'accept-encoding':'gzip'})
  assert.equal(png.headers['content-type'], 'image/png')
  assert.equal(png.headers['content-encoding'], undefined)
  const post = await get('/', {}, 'POST')
  assert.equal(post.status, 405)
  assert.match(post.headers.allow, /HEAD/)
})

test('HTTP • una scheda con la vecchia collezione può riaprire un quadro dopo il rilascio', async t => {
  const get=await fixture(t)
  const old=await get('/art/fe12ca41.png')
  assert.equal(old.status,302)
  assert.equal(old.headers.location,'/art/fe12ca41.webp')
  const art=await get(old.headers.location)
  assert.equal(art.headers['content-type'],'image/webp')
  assert.equal(art.body.toString(),'Quadro')
  assert.equal((await get('/art/fe12ca42.png')).status,404)
})

test('HTTP • gzip per script e GLB, cache dei bundle e rivalidazione', async t => {
  const get = await fixture(t)
  const plain = await get(bundle, {'accept-encoding':'gzip;q=0, *;q=1'})
  assert.equal(plain.body.toString(), script)
  assert.match(plain.headers['cache-control'], /immutable/)
  const zip = await get(bundle, {'accept-encoding':'br, gzip'})
  assert.equal(zip.headers['content-encoding'], 'gzip')
  assert.match(zip.headers.vary, /Accept-Encoding/)
  assert.equal(gunzipSync(zip.body).toString(), script)
  assert.notEqual(zip.headers.etag, plain.headers.etag)
  const cached = await get(bundle, {'if-none-match':'W/'+plain.headers.etag})
  assert.equal(cached.status, 304)
  assert.equal(cached.body.length, 0)
  const glb = await get('/models/porto.glb', {'accept-encoding':'gzip'})
  assert.equal(glb.headers['content-type'], 'model/gltf-binary')
  assert.doesNotMatch(glb.headers['cache-control'], /immutable/)
  assert.deepEqual(gunzipSync(glb.body), model)
})

test('HTTP • preferenze br, gzip e identity, con pesi espliciti e wildcard', async t => {
  const get = await fixture(t,{prepare:withBrotli})
  for (const [header,encoding] of [
    ['',undefined], ['identity',undefined], ['br','br'], ['gzip, deflate, br','br'],
    ['BR ; Q = 0.4, gzip;q=0.9','gzip'], ['br;q=.6, gzip;q=0.2','br'],
    ['*','br'], ['br;q=0, *;q=0.7','gzip'], ['*;q=0, gzip','gzip'],
    ['gzip;q=0.2, *;q=0.8','br'], ['gzip;q=0, br;q=0, *;q=1',undefined],
    ['br;q=0.3, identity;q=1',undefined], ['identity;q=0, br;q=0.1','br'],
    ['br;q=2, gzip;q=0.4','gzip'], ['*;q=0, identity;q=1',undefined],
  ]) {
    const res = await get(porto,{'accept-encoding':header})
    assert.equal(res.status,200,header)
    assert.equal(res.headers['content-encoding'],encoding,header)
    assert.equal(res.headers.vary,'Accept-Encoding')
    assert.equal(res.headers['content-type'],'model/gltf-binary')
    assert.equal(+res.headers['content-length'],res.body.length)
    const bytes = encoding==='br'?brotliDecompressSync(res.body):encoding==='gzip'?gunzipSync(res.body):res.body
    assert.deepEqual(bytes,model,header)
  }
})

test('HTTP • nessun formato accettabile restituisce 406 senza memorizzare l’errore', async t => {
  const get = await fixture(t)
  for (const header of ['identity;q=0, br','*;q=0','gzip;q=0, identity;q=0']) {
    const res = await get(bundle,{'accept-encoding':header})
    assert.equal(res.status,406,header)
    assert.match(res.headers['cache-control'],/no-store/)
    assert.equal(res.headers.vary,'Accept-Encoding')
  }
})

test('HTTP • GET, HEAD e 304 usano le varianti caricate all’avvio e un ETag per codifica', async t => {
  let dir
  const get = await fixture(t,{prepare:async root=>{
    await withBrotli(root)
    dir=join(root,'.br')
  }})
  await rm(dir,{recursive:true})
  const tags = new Set()
  for (const encoding of ['br','gzip','identity']) {
    const headers = {'accept-encoding':encoding}
    const res = await get(bundle,headers)
    assert.equal(res.headers['content-encoding'],encoding==='identity'?undefined:encoding)
    assert.match(res.headers['cache-control'],/immutable/)
    assert.ok(res.headers.etag)
    for (const tag of tags) assert.equal((await get(bundle,{...headers,'if-none-match':tag})).status,200)
    tags.add(res.headers.etag)
    const head = await get(bundle,headers,'HEAD')
    assert.equal(head.status,200)
    assert.equal(+head.headers['content-length'],res.body.length)
    const cached = await get(bundle,{...headers,'if-none-match':'W/'+res.headers.etag})
    assert.equal(cached.status,304)
    const cachedHead = await get(bundle,{...headers,'if-none-match':'*'},'HEAD')
    assert.equal(cachedHead.status,304)
    for (const response of [head,cached,cachedHead]) {
      assert.equal(response.body.length,0)
      for (const key of ['etag','vary','content-encoding','cache-control']) {
        assert.equal(response.headers[key],res.headers[key],key)
      }
    }
  }
  assert.equal(tags.size,3)
})

test('HTTP • varianti Brotli errate, incomplete o estranee lasciano disponibili gzip e originale', async t => {
  const valid = brotliCompressSync(model)
  for (const bad of [valid.subarray(0,-1),brotliCompressSync(Buffer.alloc(model.length)),
    brotliCompressSync(Buffer.alloc(model.length+1)),Buffer.concat([valid,Buffer.from('extra')])]) {
    const get = await fixture(t,{prepare:async root=>{
      await withBrotli(root)
      await writeFile(join(root,'.br',brName(model)),bad)
    }})
    assert.equal((await get(bundle,{'accept-encoding':'br'})).headers['content-encoding'],'br')
    const zip = await get(porto,{'accept-encoding':'br, gzip'})
    assert.equal(zip.headers['content-encoding'],'gzip')
    assert.deepEqual(gunzipSync(zip.body),model)
    assert.deepEqual((await get(porto,{'accept-encoding':'br'})).body,model)
  }
})

test('HTTP • la lettura delle varianti non segue link simbolici a file o directory esterni', async t => {
  for (const linkDir of [false,true]) {
    const get = await fixture(t,{prepare:async root=>{
      const dir = join(root,'.br')
      const outside = join(root,'..','esterno')
      await mkdir(outside)
      await writeFile(join(outside,brName(model)),brotliCompressSync(model))
      if (linkDir) await symlink(outside,dir,'dir')
      else {
        await mkdir(dir)
        await symlink(join(outside,brName(model)),join(dir,brName(model)))
      }
    }})
    const res = await get(porto,{'accept-encoding':'br, gzip'})
    assert.equal(res.headers['content-encoding'],'gzip')
    assert.deepEqual(gunzipSync(res.body),model)
  }
})

test('HTTP • sorgenti, link simbolici e percorsi non validi restano fuori dal sito', async t => {
  const get = await fixture(t,{prepare:withBrotli})
  for (const path of ['/server.js','/../server.js','/..%2fserver.js','/link.js','/parent/server.js','/.env','/models/','/niente',
    '/.br/'+brName(model),'/%2ebr/interno.js','/.br/interno.js']) {
    assert.equal((await get(path)).status,404,path)
  }
  assert.equal((await get('/%ZZ')).status,400)
})

test('HTTP • con password solo il controllo salute è pubblico', async t => {
  const password = randomUUID()
  const get = await fixture(t,{password,prepare:withBrotli})
  const auth = (name, value) => ({authorization:'Basic '+Buffer.from(name+':'+value).toString('base64')})
  assert.equal((await get('/healthz')).status,200)
  assert.equal((await get('/healthz?check=1',{},'HEAD')).status,200)
  for (const path of ['/', '/index.html', bundle, '/models/porto.glb', '/healthz/altro']) {
    const missing = await get(path)
    assert.equal(missing.status,401)
    assert.match(missing.headers['www-authenticate'], /^Basic /)
    assert.match(missing.headers['cache-control'], /no-store/)
  }
  assert.equal((await get('/',auth('altro',password))).status,401)
  assert.equal((await get('/',auth('pitio',''))).status,401)
  const ok = await get(bundle,auth('pitio',password))
  assert.equal(ok.status,200)
  assert.match(ok.headers['cache-control'], /private/)
  assert.match(ok.headers['cache-control'], /no-store/)
  assert.equal((await get(bundle,{'if-none-match':ok.headers.etag})).status,401)
  const br = await get(bundle,{...auth('pitio',password),'accept-encoding':'br, gzip'})
  assert.equal(br.headers['content-encoding'],'br')
  assert.equal(br.headers['cache-control'],'private, no-store')
  assert.equal((await get(bundle,{'accept-encoding':'br','if-none-match':br.headers.etag})).status,401)
})
