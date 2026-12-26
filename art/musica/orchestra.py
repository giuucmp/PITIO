"""Orchestra di P.I.T.I.O • genera /music/pelagie.mp3 senza campioni esterni.
Requisiti: Python 3, NumPy, SciPy e ffmpeg con libmp3lame.
Durate e ordine degli strumenti sono condivisi con src/score.js.
"""
from pathlib import Path
import tempfile, subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile

base=Path(__file__).resolve().parents[2]
rng=np.random.default_rng(7441)
sr=32000
tau=2*np.pi
rngf=rng.uniform
bank=[]

def timeline(length):
    return np.arange(round(sr*length))/sr

def tonal_noise(t,lo,hi):
    return signal.sosfilt(signal.butter(2,(lo,hi),btype='bandpass',fs=sr,output='sos'),rng.normal(size=t.shape))

def bell(f,mid,w):
    return np.exp(-.5*((f-mid)/w)**2)

def edge(a):
    x=np.clip(a,0,1)
    return x*x*(3-2*x)

def stereo(a,pan):
    return a[:,None]*np.sqrt([[1-pan,1+pan]])

def store(name,key,a,t,peak=.77):
    # Code e attacchi si chiudono sempre prima dello strumento successivo.
    # Il primissimo margine evita il pre-eco dei transienti in MP3.
    a*=edge((t[-1]-t)/.084)[:,None]*edge(t/.001)[:,None]
    a=signal.sosfilt(signal.butter(2,27,btype='high',fs=sr,output='sos'),a,axis=0)
    # Prime riflessioni tra palcoscenico e galleria
    room=a.copy()
    for ms,s in [(13,.18),(27,-.11),(34,.12),(52,.09),(63,-.09),(81,.075),(122,.052)]:
        n=int(sr*ms/1000)
        room[n:,0]+=a[:-n,1]*s
        room[n+54:,1]+=a[:-n-54,0]*s
    mean_square=signal.fftconvolve(np.mean(room**2,axis=1),np.ones(sr//10)*10/sr,'same')
    gain=min(.97/np.max(abs(room)),peak/np.sqrt(np.max(mean_square))*.34)
    bank.append(np.pad((room*gain).astype(np.float32),((int(sr*.03),int(sr*.03)),(0,0))))
    print(f'{name} {key} {len(t)/sr:.2f} {gain:.3f}',flush=True)

def section(name,key,length,voices):
    # Un'onda periodica per esecutore, con due diverse intensità di pressione.
    # Piccole irregolarità del passo, vibrato e attacchi sono indipendenti.
    note=440*2**((key-69)/12)
    t=timeline(length)
    mix=np.zeros((len(t),2))
    brass=name in ('corni','ottoni')
    choir=name=='coro'
    short=name=='staccato'
    strings=name in ('archi','staccato')
    for j in range(voices):
        pan=np.linspace(-.9,.9,voices)[j]
        attack=rngf(.027,.074) if brass else rngf(.08,.26) if choir else rngf(.009,.027) if short else rngf(.035,.12)
        age=np.maximum(0,t-rngf(0,min(.065,attack*.64)))
        amp=edge(age/attack)
        depth=rngf(.001,.0035) if brass else rngf(.003,.008)
        pitch=1+rngf(-.006,.006)
        vibrato=np.sin(age*tau*rngf(4.5,6.2)+rngf(0,tau))*edge(age/.35)
        pitch+=vibrato*depth+np.interp(t,np.arange(0,length+.12,.12),rng.normal(0,.0013,len(np.arange(0,length+.12,.12))))
        pitch-=np.exp(-age/.043)*(.053 if brass else .009)
        phase=np.cumsum(pitch)*(note/sr)+rngf(0,1)
        if short:
            amp*=np.exp(-np.power(age/rngf(.128,.207),1.75))*(1+.35*np.exp(-age/.04))
        else:
            amp*=.78+.22*edge(age/.45)+.046*vibrato+.045*np.sin(age*tau*rngf(.45,1.3)+rngf(0,tau))
            amp*=edge((length-age)/.26)
        k=np.arange(1,min(108,int(12800/note)))
        f=note*k*rngf(.97,1.03)
        if strings:
            # Cassa dello strumento e fascia di presenza degli archi.
            body=.56+.62*bell(f,268,69)+.79*bell(f,530,99)+.64*bell(f,872,156)+1.2*bell(f,2910,816)
            harmonics=k**(-1.07)*body*abs(np.sin(np.pi*k*rngf(.16,.29)))**.58
            soft=harmonics*np.exp(-f/2500)
            loud=harmonics*np.exp(-f/(5600 if short else 4900))
            change=(.44+.48*np.exp(-age/.105)) if short else .36+.42*edge(age/.78)
        elif brass:
            horn=name=='corni'
            harmonics=(.45+1.12*bell(f,420 if horn else 260,235)+1.34*bell(f,800,291)+.89*bell(f,1340,390))/k**.64
            loud=harmonics*np.exp(-f/(1370 if horn else 2190))
            soft=harmonics*np.exp(-f/(528 if horn else 680))
            change=.18+.49*edge(age/.19)+.34*np.exp(-age/.19)
        else:
            # Vocale corale da o ad a.
            def vowel(a,b):
                return (.34+1.22*bell(f,a,110)+1.61*bell(f,b,156)+.86*bell(f,2620,195)+.67*bell(f,3440,348))/k**1.05
            soft=vowel(425,810)
            loud=vowel(750,1120)
            change=.13+.63*edge(age/1.26)+.06*vibrato
        gain=rngf(.8,1.22,len(k))*np.exp(1j*rngf(-.5,.5,len(k)))
        def osc(level):
            partials=np.r_[0,-1j*gain*level]
            table=np.fft.irfft(partials,2048)*1024
            index=(phase*2048)%2048
            return np.interp(index,np.arange(2049),np.r_[table,table[0]])
        sig=osc(soft)*(1-change)+osc(loud)*change
        breath=tonal_noise(t,1800,6000)
        sig+=breath*(.004 if choir else .008 if brass else .026)*(.31+np.exp(-age/.12))
        mix+=stereo(sig*amp,pan)
    store(name,key,mix,t)

def lute(key):
    t=timeline(1.6)
    note=440*2**((key-69)/12)
    mix=np.zeros((len(t),2))
    for j in range(3):
        h=np.maximum(0,t-j*.006)
        f=note*rngf(.996,1.004)
        z=tonal_noise(t,2800,9200)*.17*np.exp(-h/.014)
        for k in range(1,min(30,int(11000/f))):
            z+=np.sin(tau*f*k*(1+k*k*.000125)*h+.73)*np.sin(.71*k)/k**.96*np.exp(-h*(2.5+.91*k))
        mix+=stereo(z*edge(h/.003),-.45+.45*j)
    store('mandola',key,mix,t)

def impact(kind,root,length):
    t=timeline(length)
    mix=np.zeros((len(t),2))
    for k in range(4):
        h=np.maximum(0,t-rngf(.0,.04))
        f=root*rngf(.91,1.09)
        z=np.zeros_like(h)
        for ratio,g in [(1,1),(1.54,.48),(2.21,.34),(2.84,.22),(4.13,.14),(6.72,.083)]:
            v=f*ratio
            z+=np.sin(tau*v*(h+.034*(1-np.exp(-h/.035))))*g*np.exp(-h*(3*ratio**.55+1)/length)
        z+=tonal_noise(t,315,1670)*.79*np.exp(-h/.16)
        z+=tonal_noise(t,1270,6020)*.49*np.exp(-h/.026)
        if kind=='rullante':
            z=z*.5+tonal_noise(t,2100,11000)*.89*np.exp(-h/.142)
        mix+=stereo(np.tanh(z)*edge(h/.0015),-.54+k*.36)
    store(kind,0,mix,t,1.1)

def cymbal():
    t=timeline(3)
    mix=np.zeros((len(t),2))
    for j in [-1,1]:
        a=tonal_noise(t,5320,13500)*np.exp(-t/1.06)
        a+=tonal_noise(t,2200,4850)*np.exp(-t/.58)
        a+=tonal_noise(t,800,1550)*np.exp(-t/.29)
        for k in range(20):
            a+=np.sin(tau*t*rngf(1800,12000))*np.exp(-t/rngf(.28,1.19))*.135
        mix+=stereo(a*edge(t/.016),j*.85)
    store('piatto',0,mix,t)
    store('onda',0,mix[::-1].copy(),t)

for name,keys,length,count in (
    ('archi',[38,45,50,57,62,69,74,81],4.3,9),
    ('staccato',[38,45,50,57,62,69,74],.61,8),
    ('corni',[50,57,62,67,72],3.2,5),
    ('ottoni',[38,45,50],2.65,4),
    ('coro',[50,57,62,69],4.3,11),
):
    for key in keys: section(name,key,length,count)
for key in [50,57,62,69,74,81]: lute(key)
impact('gran cassa',47,2.4)
impact('tamburo',104,1.48)
impact('rullante',181,.81)
cymbal()
dest=base/'public/music/pelagie.mp3'
dest.parent.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory() as work:
    src=Path(work)/'pelagie.wav'
    wavfile.write(src,sr,np.concatenate(bank))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(src),'-codec:a','libmp3lame','-b:a','112k','-metadata','title=P.I.T.I.O - Pelagie','-metadata','genre=Soundtrack',str(dest)],check=True)
