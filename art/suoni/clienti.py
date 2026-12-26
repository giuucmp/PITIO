"""Tagli e mix dei sei interpreti della piazza, senza originali in distribuzione.
python3 art/suoni/clienti.py <cartella WAV delle sessioni> [cartella MP3]
"""
from pathlib import Path
import sys, subprocess, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

base=Path(__file__).resolve().parents[2]
src=Path(sys.argv[1])
dst=Path(sys.argv[2]) if len(sys.argv)>2 else base/'public/voices'
dst.mkdir(parents=True,exist_ok=True)
hz=48000
material={}
for folder in ('b0','b1','b2','b2bis','b3','b4bis','b5','b5bis'):
    rate,wav=wavfile.read(next((src/folder).glob('*.wav')))
    assert rate==hz and wav.dtype==np.int16
    material[folder]=wav.mean(axis=1)/32768.

def cut(key,a,b):
    x=material[key][round(a*hz):round(b*hz)].copy()
    env=np.linspace(0,1,round(.011*hz))
    x[:len(env)]*=env
    x[-len(env):]*=env[::-1]
    return x
def join(key,*ranges):
    return np.concatenate([cut(key,*r) for r in ranges])

sessions=[
 [('0',cut('b0',1.52,4.14)),('1',cut('b0',4.72,7.1)),('sold',cut('b0',9.27,11.63)),
  ('rejected',cut('b0',13.83,16.06)),('again0',join('b0',(18.47,19.92),(20.49,21.94))),
  ('again1',join('b0',(23.04,24.39),(25.23,26.36)))],
 [('0',cut('b1',.10,2.50)),('1',cut('b1',4.16,7.01)),('2',cut('b1',8.28,10.36)),
  ('sold',cut('b1',12.39,14.4)),('rejected',cut('b1',16.43,18.64)),
  ('again0',cut('b1',20.61,23.13)),('again1',cut('b1',24.64,27.50))],
 [('0',cut('b2bis',.15,3.04)),('1',cut('b2bis',3.56,6.51)),('2',cut('b2bis',6.9,9.34)),
  ('sold',cut('b2bis',10.47,12)),('rejected',cut('b2bis',13.91,15.92)),
  ('again0',cut('b2bis',17.27,20.23)),('again1',cut('b2',24.7,28.09))],
 [('0',cut('b3',.18,3.02)),('1',cut('b3',4.73,8.20)),('sold',cut('b3',9.46,11.69)),
  ('rejected',cut('b3',14.15,16.31)),('again0',join('b3',(19.13,20.29),(20.79,22.53)))],
 [('0',cut('b4bis',.14,1.22)),('1',cut('b4bis',3.52,5.25)),('2',cut('b4bis',10.47,12.15)),
  ('sold',cut('b4bis',7,8.30)),('rejected',cut('b4bis',13.89,15.09)),
  ('again0',cut('b4bis',17.31,18.51)),('again1',cut('b4bis',20.76,22.77))],
 [('0',cut('b5bis',.17,3.09)),('1',cut('b5',4.79,7.65)),('sold',cut('b5',9.3,11.53)),
  ('rejected',cut('b5',14.78,16.37)),('again0',join('b5',(18.92,20.08),(21.31,22.83)))]
]

def encode(i,key,voice):
    # La piazza ha un livello ambiente più alto rispetto alla cabina. Si
    # bilanciano solo i tratti pronunciati lasciando le pause al loro posto.
    y=signal.sosfilt(signal.butter(2,[75,14300],'band',fs=hz,output='sos'),voice)
    weight=(np.convolve(np.abs(y[::48]),np.ones(41)/41,'same')>.007)
    rms=np.sqrt((y[::48][weight]**2).mean())
    assert rms>.003,(i,key,rms)
    y=.82*np.tanh(y*.124/(.82*rms))
    y=np.pad(y,(round(.028*hz),round(.045*hz)))
    path=dst/f'cliente{i}-{key}.mp3'
    with tempfile.TemporaryDirectory() as work:
        wav=Path(work)/'voce.wav'
        wavfile.write(wav,hz,(y*32767).astype('<i2'))
        filters=['aresample=44100']
        if i==5 and key in ('0','sold'):filters=['asetrate=40100','aresample=44100','atempo=1.2']
        tmp=Path(work)/'out.mp3'
        subprocess.run(['ffmpeg','-nostdin','-v','error','-n','-i',str(wav),'-af',','.join(filters),
                        '-codec:a','libmp3lame','-q:a','2','-map_metadata','-1',str(tmp)],check=True)
        data=subprocess.check_output(['ffmpeg','-v','error','-i',str(tmp),'-ac','1','-ar',str(hz),'-f','f32le','-'])
        x=np.frombuffer(data,dtype=np.float32)
        assert np.isfinite(x).all() and abs(len(x)-len(y))<hz*.07 and max(abs(x))<1.005
        path.write_bytes(tmp.read_bytes())
        print(path.name,round(len(x)/hz,3),round(float(abs(x).max()),3))

for i,parts in enumerate(sessions):
    for key,voice in parts:
        encode(i,key,voice)

