"""Impacchettamento glTF per smartphone, senza decoder esterni.

Posizioni e perni rimangono float32. Le normali usano il formato snorm8
di KHR_mesh_quantization (4 byte per vertice, con padding). Le coordinate
UV usano unorm16 nel formato glTF nativo. Il colore resta a 16 bit per
componente per conservare le ombre sui tessuti scuri. Le immagini non si
ricodificano, compresi i quattro ritratti originali.
"""
import json
from hashlib import sha256
from pathlib import Path
from struct import iter_unpack, pack, pack_into, unpack_from

ORIGINAL={
 'barbara':'442332c50cd9adbb3b33dd61f902e48ebda0bcb9239978506c0e689dc3413d90',
 'giuseppe':'3a2d4a9844775c95159d17d2da3eb76c8ca8f19625b7326204962d3db2127a05',
 'miky':'963cb4c85aff4e67699ad94693d6e262c64244a02b30de0a6c01870de5583a7a',
 'kate':'741324eae9611c13a52ae017e071e0ccbb9571b0f8adb1ef5e546b4eea81b237',
}

def read(glb):
    raw=Path(glb).read_bytes()
    signature,version,size,offset,name=unpack_from('<4sIII4s',raw)
    assert (signature,version,size,name)==(b'glTF',2,len(raw),b'JSON')
    payload=json.loads(raw[20:20+offset])
    length,kind=unpack_from('<I4s',raw,20+offset)
    assert kind==b'BIN\x00' and length+offset+28==size
    data=raw[offset+28:]
    parts=[]
    for view in payload['bufferViews']:
        p=view.get('byteOffset',0)
        assert p%4==0 and view['buffer']==0
        assert p+view['byteLength']<=len(data)
        parts.append(data[p:p+view['byteLength']])
    return payload,parts

def write(path,payload,parts):
    binary=bytearray()
    for view,block in zip(payload['bufferViews'],parts):
        view.update(byteLength=len(block),byteOffset=len(binary))
        binary.extend(block)
        binary.extend(b'\x00'*(-len(binary)%4))
    payload['buffers'][0]['byteLength']=len(binary)
    table=json.dumps(payload,separators=(',',':'),ensure_ascii=False).encode()
    table+=b' '*(-len(table)%4)
    header=pack('<4sIII4s',b'glTF',2,len(table)+len(binary)+28,len(table),b'JSON')
    Path(path).write_bytes(header+table+pack('<I4s',len(binary),b'BIN\x00')+binary)

def check_portraits(payload,parts):
    photos={m['name']:parts[m['bufferView']] for m in payload['images']}
    for name,digest in ORIGINAL.items():
        key='Ritratto_'+name
        assert sha256(photos[key]).hexdigest()==digest,f'Texture originale modificata: {key}'

def quantize(source,target,validate=check_portraits):
    payload,parts=read(source)
    validate(payload,parts)
    views=payload['bufferViews']
    converted=set()
    for mesh in payload['meshes']:
        for primitive in mesh['primitives']:
            for key,idx in primitive['attributes'].items():
                if key not in ('NORMAL','TEXCOORD_0') or idx in converted:continue
                acc=payload['accessors'][idx]
                j=acc['bufferView']
                view=views[j]
                assert acc['componentType']==5126 and acc.get('byteOffset',0)==0
                assert not view.get('byteStride') and view['target']==34962
                count=acc['count']
                data=bytearray(count*4)
                if key=='NORMAL':
                    assert acc['type']=='VEC3' and len(parts[j])==count*12
                    for i,(x,y,z) in enumerate(iter_unpack('<fff',parts[j])):
                        q=[max(-127,min(127,round(v*127))) for v in (x,y,z)]
                        pack_into('<bbbx',data,i*4,*q)
                    acc.update(componentType=5120,normalized=True)
                    view['byteStride']=4
                else:
                    assert acc['type']=='VEC2' and len(parts[j])==count*8
                    for i,(u,v) in enumerate(iter_unpack('<ff',parts[j])):
                        assert 0<=u<=1 and 0<=v<=1,(u,v)
                        pack_into('<HH',data,i*4,round(u*65535),round(v*65535))
                    acc.update(componentType=5123,normalized=True)
                parts[j]=data
                converted.add(idx)
    for key in ('extensionsUsed','extensionsRequired'):
        payload.setdefault(key,[]).append('KHR_mesh_quantization')
    write(target,payload,parts)
    validate(*read(target))

if __name__=='__main__':
    import sys
    quantize(*sys.argv[1:3])
