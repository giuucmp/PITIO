"""Genera un archivio dei sorgenti e delle risorse finite del gioco.
Dalla radice del progetto: python3 scripts/consegna.py
"""
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parents[1]
output=root/'output'
output.mkdir(exist_ok=True)
target=output/'PITIO-1.1-multiplayer-Blender.zip'
staging=target.with_suffix('.zip.tmp')
files=['.gitignore','.dockerignore','.railwayignore','Dockerfile','railway.json',
       'package.json','package-lock.json','index.html','server.js','vite.config.js','README.md','COLLAUDO.md']
include={
    'src':{'.css','.js'}, 'net':{'.js'}, 'scripts':{'.mjs','.py'},
    'art':{'.blend','.py','.mjs','.md'},'licenses':{'.txt'},
    'tests':{'.js','.mjs'},'public':{'.glb','.png','.webp','.svg','.webmanifest','.mp3','.js'}
}
files.extend(['art/filmato/edizione.html','art/suoni/tagli.json','public/sound/indice.json',
              'art/piazza/prospetti.csv','art/piazza/controlli-fotografici.csv'])
for part,suffixes in include.items():
    for path in (root/part).rglob('*'):
        rel=path.relative_to(root)
        if path.is_symlink() or not path.is_file() or path.suffix not in suffixes:
            continue
        if any(s.startswith('.') or s in {'__pycache__','node_modules','private-voices'} for s in rel.parts):
            continue
        files.append(rel.as_posix())
assert len(files)==len(set(files))
assert sum(f.endswith('.blend') for f in files)==7
assert sum(f.endswith('.glb') for f in files)==6
assert sum(f.startswith('public/voices/') for f in files)==142

def portable_blend(path):
    """Omette la home dell'autore dal selettore di salvataggio della copia."""
    data=path.read_bytes()
    compressed=data[:4]==bytes.fromhex('28b52ffd')
    raw=check_output(['zstd','-qdc'],input=data) if compressed else data
    assert raw.startswith(b'BLENDER')
    label=b'Save As Blender File\0'
    index=raw.find(label)
    if index<0:
        return data
    # FileSelectParams di Blender 5.2 in questi sette sorgenti. Non si
    # sostituiscono percorsi di texture, librerie o altri dati di scena.
    start=index+96
    end=raw.index(b'\0',start,start+768)
    if not raw[start:end].startswith((b'/Users/',b'/home/')):
        return data
    cleaned=raw[:start]+b'//'.ljust(end-start,b'\0')+raw[end:]
    assert len(cleaned)==len(raw) and raw[start:end] not in cleaned
    return check_output(['zstd','-q','-3','-c'],input=cleaned) if compressed else cleaned

with ZipFile(staging,'w',compression=ZIP_DEFLATED,compresslevel=7) as package:
    for name in sorted(files):
        path=root/name
        assert path.is_file() and not path.is_symlink() and root in path.resolve().parents,name
        if path.suffix=='.blend':
            package.writestr('PITIO/'+name,portable_blend(path))
        else:
            package.write(path,'PITIO/'+name)
with ZipFile(staging) as package:
    assert package.testzip() is None
staging.replace(target)
checksum=sha256(target.read_bytes()).hexdigest()
target.with_suffix('.zip.sha256').write_text(checksum+'  '+target.name+'\n')
print(f'{target.name} · {len(files)} file · {target.stat().st_size} byte · SHA256 {checksum}')
