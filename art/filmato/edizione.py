"""Monta i filmati già esportati con l'album e il biglietto per il telefono."""
from pathlib import Path
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
from json import loads
from shutil import copyfile
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_STORED

root=Path(__file__).resolve().parents[2]
out=root/'output'
args=ArgumentParser(description=__doc__)
args.add_argument('--mobile',action='store_true',help='Prepara la copia leggera per il telefono')
mobile=args.parse_args().mobile
timeline={'Trailer':51.78,'prologo':2,'in-gioco':3,'cooperativa':3.3,'Storie':31.2,'Piazza-Brignone':4,
          'Trailer-verticale':14.3,'personaggi':12.1,'Rex':6.2,'Clienti':9.2}
column='PITIO/Video/'
archive=out/('PITIO-Edizione-mobile.zip' if mobile else 'PITIO-Edizione.zip')
temporary=archive.with_suffix('.zip.tmp')

def video_info(path):
    data=run(['ffprobe','-v','error','-show_entries','stream=codec_type,codec_name,duration,nb_frames,width,height',
              '-of','json',str(path)],check=True,capture_output=True)
    return {s['codec_type']:s for s in loads(data.stdout)['streams']}

def compact(name,work):
    master=out/f'PITIO-{name}.mp4'
    if not mobile:
        return master
    if name.startswith('Trailer'):
        movie=out/f'PITIO-{name}-chat.mp4'
    elif master.stat().st_size<10_000_000:
        return master
    else:
        movie=Path(work)/master.name
        # Le scritte nella schermata a quattro sono piccole. Mantieni più pixel per quel filmato.
        width,rate=(1440,3550) if name=='cooperativa' else (1280,2600)
        run(['ffmpeg','-nostdin','-v','error','-threads','2','-i',str(master),'-map','0:v:0','-map','0:a:0?',
             '-vf',f'scale={width}:-2:flags=lanczos,setsar=1','-c:v','libx264','-preset','medium','-threads','4',
             '-crf','20','-maxrate',f'{rate}k','-bufsize',f'{rate*2}k','-g','60','-pix_fmt','yuv420p',
             '-c:a','copy','-movflags','+faststart',str(movie)],check=True)
    source,target=video_info(master),video_info(movie)
    assert source.keys()==target.keys() and target['video']['codec_name']=='h264'
    assert source['video']['nb_frames']==target['video']['nb_frames']
    assert all(abs(float(source[k]['duration'])-float(target[k]['duration']))<.05 for k in target)
    assert (source['video']['width']>source['video']['height'])==(target['video']['width']>target['video']['height'])
    if name=='Clienti':
        dest=out/'PITIO-Clienti-chat.mp4'
        copyfile(movie,dest.with_suffix('.tmp'))
        dest.with_suffix('.tmp').replace(dest)
    print(name,movie.stat().st_size,'byte',flush=True)
    return movie

with TemporaryDirectory() as work, ZipFile(temporary,'w',compression=ZIP_STORED) as kit:
    kit.write(Path(__file__).with_name('edizione.html'),'PITIO/Apri.html')
    kit.write(out/'PITIO-imbarco.png','PITIO/PITIO-imbarco.png')
    with ZipFile(out/'PITIO-schermate.zip') as album:
        assert len(album.namelist())==51 and album.testzip() is None
        for name in album.namelist():
            assert name.startswith('PITIO/') and '..' not in name.split('/')
            data=album.read(name)
            if name=='PITIO/Album.html':
                data=data.replace(b'<header>',b'<header><a href="Apri.html">&larr; VIDEO</a>')
            kit.writestr(name,data)
    for family,weight in [('anton',400),('barlow-condensed',700)]:
        path=root/'node_modules/@fontsource'/family/'files'
        kit.write(path/f'{family}-latin-{weight}-normal.woff2',column+family+'.woff2')
        kit.write(root/'licenses'/f'{family}.txt',column+family+'.txt')
    with ThreadPoolExecutor(max_workers=2) as pool:
        movies=list(pool.map(lambda name:compact(name,work),timeline))
    for (name,second),movie in zip(timeline.items(),movies):
        frame=Path(work)/f'{name}.png'
        run(['ffmpeg','-nostdin','-threads','1','-hide_banner','-v','error',
             '-ss',str(second),'-i',str(movie),*(['-vf','scale=640:-2'] if mobile else []),
             '-frames:v','1',str(frame)],check=True)
        kit.write(frame,column+frame.name)
        kit.write(movie,column+f'PITIO-{name}.mp4')
with ZipFile(temporary) as kit:
    assert kit.testzip() is None
    assert len(kit.namelist())==len(set(kit.namelist()))==57+len(timeline)*2
temporary.replace(archive)
print(archive.name,archive.stat().st_size,'byte')
