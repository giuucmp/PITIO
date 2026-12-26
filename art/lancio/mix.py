"""Mix del trailer. Argomento: WAV stereo originale della colonna sonora.
Doppiaggio ed effetti sono quelli inclusi nella distribuzione del gioco.
"""
from pathlib import Path
import sys,subprocess,json
from functools import lru_cache
import numpy as np
from scipy import signal
from scipy.io import wavfile

base=Path(__file__).resolve().parents[2]
render=base/'output/lancio/mix'
render.mkdir(exist_ok=True,parents=True)
index=json.loads((base/'public/sound/indice.json').read_text())
hz=48000
def n(t): return round(hz*t)
def db(v):return 10**(v/20)
def audio(name):
    out=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(name),'-ac','2','-ar',str(hz),'-f','f32le','-'])
    return np.frombuffer(out,dtype=np.float32).reshape(-1,2).copy()
def ramp(data,a=.015,b=.03):
    x=data.copy()
    for end,sec in [(False,a),(True,b)]:
        k=min(len(x)//2,n(sec))
        if k:
            w=.5-.5*np.cos(np.linspace(0,np.pi,k))
            if end:x[-k:]*=w[::-1,None]
            else:x[:k]*=w[:,None]
    return x
def level(data,rms):
    target=db(rms)
    return data*(target/(np.sqrt(np.mean(data**2))+.0000001))
score=audio(sys.argv[1])
assert abs(len(score)/hz-72)<.01
fx={name:audio(base/'public/sound'/(name+'.mp3')) for name in index if 'clips' in index[name]}
@lru_cache(maxsize=40)
def get(clip):
    for bank,bankdata in fx.items():
        block=index[bank]['clips'].get(clip)
        if block:
            start,duration=block
            return bankdata[n(start):n(start+duration)]
    return audio(base/'public/voices'/(clip+'.mp3'))

def compose(short):
    length=30 if short else 72
    counters=np.arange(n(length),dtype=np.float32)/hz
    vo=np.zeros((n(length),2),np.float32)
    room=np.zeros_like(vo)
    bed=np.zeros_like(vo)
    gain=np.ones((len(vo),1),np.float32)
    def place(track,x,t):
        i=n(t)
        if i<0:x=x[-i:];i=0
        take=min(len(x),len(track)-i)
        if take>0:track[i:i+take]+=x[:take]
    def music(t,source,span,volume):
        x=ramp(score[n(source):n(source+span)],.006,.052)
        place(bed,x*db(volume),t)
    def duck(t,duration,amount=6):
        a,b=n(t),n(t+duration)
        start=max(0,a-n(.113));end=min(b+n(.26),len(gain))
        m=ramp(np.ones((end-start,1),np.float32),(a-start)/hz,(end-b)/hz)
        gain[start:end]=np.minimum(gain[start:end],1-(1-db(-amount))*m)
    def voice(key,t,cut=0,limit=None,pa=False,duckBy=6.3,vol=-19.2):
        x=get(key)[n(cut):n(limit) if limit else None]
        x=signal.sosfilt(signal.butter(2,[80,13200],'band',fs=hz,output='sos'),x,axis=0)
        if pa:
            x=signal.sosfilt(signal.butter(2,[245,4300],'band',fs=hz,output='sos'),x,axis=0)
            x[n(.094):]+=x[:-n(.094)]*.138
        x=level(ramp(x,.005,.014),vol)
        duck(t,len(x)/hz,duckBy)
        place(vo,x,t)
        # Riflessioni del molo e della coperta, brevi e appena percettibili.
        place(vo,x*[.059,.028],t+.054)
        place(vo,x*[.022,.052],t+.071)
    def sound(key,t,vol=-29,pan=0,rate=1,span=0,fade=.025,cut=0):
        x=get(key)[n(cut):]
        if key in ['water','birds']:vol-=7
        if key in ['keys','buzz','tags','cart','break','heels','latch']:vol-=4
        if key.startswith(('paw','parcel')):vol-=3
        if rate!=1:x=signal.resample_poly(x,100,round(rate*100),axis=0)
        if span:x=x[:n(span)]
        x=level(ramp(x,min(.012,fade),fade),vol)*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])
        place(room,x,t)
    if short:
        for i,k,d,v in [(0,7,4.5,2),(4.5,17,4.5,0),(9,21.5,8,-2.4),(17,45.5,6,-2),(23,62.2,3.8,1),(26.8,66,3.2,-2.6)]:
            music(i,k,d,v)
        voice('giuseppe-intro',0,duckBy=4)
        sound('water',0,-32,span=4.5,fade=.2)
        sound('tags',3.24,-32,-.4)
        sound('bark1',3.48,-21,.14)
        sound('bark4',3.91,-23,.25,1.05)
        voice('carabiniere-take',4.53,0,2.1,vol=-17.5)
        sound('clasps',4.49,-31,-.34)
        sound('lid',4.9,-28,.15)
        sound('break',6.62,-25,0,.98)
        voice('miky-reply',6.53,1.66,vol=-17.8)
        sound('tags',10.87,-28,-.35)
        sound('buzz',11.5,-31,.2,.9)
        sound('plop',15.74,-30,.22)
        sound('latch',16.96,-24)
        voice('giuseppe-reply',17.27,2.01)
        sound('bark0',18.73,-26,-.32)
        sound('horn',19.98,-32,-.37,1,1.56,.29)
        sound('terrazza',21.46,-31,span=1.6,fade=.27)
        sound('plop',23.09,-28,.24)
        voice('carabiniere-food',23.78,vol=-19.2,duckBy=3.1)
        sound('bark1',26.14,-23,.06,1.12)
        sound('clasps',26.71,-29)
        sound('water',26.91,-32,span=3.06,fade=.47)
    else:
        music(0,0,72,-2)
        # Respira il porto anche nello spazio lasciato fra due accenti del tema.
        bed[:n(14)]*=db(3.2)
        bed[n(60.9):n(65.93)]*=db(3.0)
        voice('capitano-start',.02,pa=True,duckBy=3.0,vol=-20.8)
        voice('kate-intro',4.51,duckBy=3.6)
        voice('giuseppe-intro',8.974,duckBy=3.1)
        voice('carabiniere-take',14.31,vol=-18.7)
        voice('miky-reply',18.81,1.60,vol=-17.7)
        for i,who in enumerate(['barbara','giuseppe','miky','kate']):
            voice(who+'-power',21.83+4*i,vol=-18.8,duckBy=6.3)
        voice('giuseppe-reply',39.12,vol=-18.9,duckBy=4.4)
        voice('carabiniere-food',62.35,vol=-19.7,duckBy=2)
        sound('water',0,-31,-.19,1,11.02,.37)
        sound('hull',0,-33,.21,1,10.8,.33)
        sound('horn',.05,-28,-.32,1,4.22,.55)
        sound('wind',3.86,-36,.19,1,7.23,.23)
        sound('rustle',5.81,-35,-.32)
        sound('cart',7.29,-34,.44,.89,2,.36)
        sound('tags',12.15,-29,.32)
        sound('bark2',12.36,-23,-.16)
        sound('bark0',13.05,-21,-.19)
        sound('water',13.34,-34,.36,1,6.65,.24)
        sound('clasps',14.56,-30,-.3)
        sound('lid',15.40,-28,.14)
        sound('rustle',16.00,-32)
        sound('cart',17.52,-32,-.3,1,2.47,.31)
        sound('break',18.71,-24,0,.99)
        for i in range(5):sound('parcel'+str(i%3),18.81+.16*i,-31,.26*(i-2),1+i*.054)
        sound('parcel0',20.09,-25,.18,.84)
        sound('heels',21.62,-36,-.35,.96,2.19,.25)
        sound('tags',23.53,-31,-.36,1.18)
        sound('buzz',25.6,-34,.23,1.12)
        sound('buzz',27.5,-31,.3,.86)
        sound('keys',31.6,-36,.08,1.34,.94,.13)
        sound('plop',36.82,-29,-.18,.92)
        sound('door',37.54,-28,.32,.94)
        sound('latch',38.34,-25,-.2,1.13)
        sound('engine',37.55,-32,-.34,1,4,.27)
        sound('wind',41.47,-33,.2,1,4.4,.32)
        sound('horn',43.52,-33,-.18,1,1.96,.15)
        sound('bark3',45.56,-22,-.43)
        sound('bark1',46.29,-25,-.33,1.06)
        for i in range(13):
            sound('carpet'+str(i%8),45.58+i*.21,-28,.2,.95+(i%4)*.045)
            sound('paw'+str(i%4),45.61+i*.205,-29,-.3,.96+(i%3)*.06)
        sound('bark4',47.75,-25,.13)
        sound('water',50.45,-28,.1,1,6.27,.27)
        for i in range(11):sound('steel'+str(i%5),50.66+i*.215,-31,.4*(-1)**i)
        sound('birds',53.43,-32,.29,1,5.84,.5)
        sound('terrazza',56.38,-31,-.2,1,4.48,.21)
        sound('freno',56.48,-34,.33,1,1.4,.21)
        sound('parcel1',58.54,-31,.23)
        sound('keys',60.05,-29,.19,1.36,.98,.17)
        sound('hull',61,-38,0,1,5.2,.19)
        sound('tags',61.22,-30,-.27,.94)
        sound('plop',61.69,-31,.33)
        sound('bark1',64.81,-24,.06,1.12)
        sound('clasps',65.81,-31,-.28)
        sound('water',66.12,-32,-.16,1,5.74,.65)
        sound('horn',67.45,-34,.25,.93,3.8,.68)
    master=ramp(bed*gain+vo+room,.002,.45)
    # I transienti oltre la soglia entrano gradualmente nel limite.
    amp=abs(master)
    master=np.where(amp<.49,master,np.sign(master)*(.49+.345*np.tanh((amp-.49)/.345)))
    assert np.isfinite(master).all()
    name='verticale' if short else 'lancio'
    wavfile.write(render/(name+'.wav'),hz,(master*32767).astype('<i2'))
    print(name,len(master)/hz,round(10*np.log10(np.mean(master**2)),2))
for short in (False,True):compose(short)

