"""Messaggi della Cabina 07. Il parametro è la cartella privata delle sessioni.
Il gioco e la compilazione pubblica utilizzano solo i sedici MP3 montati.
"""
import subprocess
import sys
import tempfile
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

base=Path(__file__).resolve().parents[2]
src=Path(sys.argv[1])
dst=base/'public/voices'
hz=48000
material={}
for folder in ('giuseppe','giuseppe2','kate','kate2','miky','barbara','barbara2'):
    rate,wav=wavfile.read(next((src/folder).glob('*.wav')))
    assert rate==hz and wav.dtype==np.int16
    material[folder]=wav.mean(axis=1)/32768.

def trim(x,fade=.016):
    y=x.copy()
    ramp=np.linspace(0,1,round(hz*fade))
    y[:len(ramp)]*=ramp
    y[-len(ramp):]*=ramp[::-1]
    return y

def meter(x,target):
    return x*(target/max(.000001,np.sqrt(np.mean(x*x))))

def cut(speaker,a,b):
    return trim(material[speaker][round(a*hz):round(b*hz)])

def air(t):
    return np.zeros(round(hz*t))

def radio():
    # Una dedica in filodiffusione si interrompe. Resta il rumore di
    # sintonia, poi si sente da vicino la risposta di Giuseppe.
    voice=cut('giuseppe',3.938,5.04)
    voice=signal.sosfilt(signal.butter(2,[430,2500],'bandpass',fs=hz,output='sos'),voice)
    line=meter(cut('giuseppe2',7.325,9.135),.105)
    noise=np.random.default_rng(706).standard_normal(len(voice)+int(.55*hz))
    noise=signal.sosfilt(signal.butter(2,[900,4300],'bandpass',fs=hz,output='sos'),noise)
    noise=trim(meter(noise,.018),.051)
    noise[:len(voice)]*=.23
    noise[5800:5800+len(voice)]+=meter(voice,.082)
    return np.concatenate([noise,air(.12),line])

# Le note vocali sono brevi estratti. Il telefono conserva il messaggio intero.
takes={
    'barbara':[cut('barbara',.26,8.703),cut('barbara2',.246,7.99),
               cut('barbara',17.225,21.59),cut('barbara',25.445,29.338)],
    'giuseppe':[radio(),cut('giuseppe',9.59,16.393),
                cut('giuseppe',17.32,24.88),cut('giuseppe',25.765,29.602)],
    'miky':[cut('miky',.239,7.50),np.concatenate([cut('miky',8.313,10.865),air(.26),cut('miky',11.184,16.293)]),
            cut('miky',17.142,24.332),np.concatenate([cut('miky',25.418,27.447),air(.42),cut('miky',27.909,29.39)])],
    'kate':[np.concatenate([cut('kate',.232,4.118),air(.108),cut('kate',6.265,8.022)]),
            cut('kate',8.666,16.642),cut('kate2',9.505,17.989),cut('kate2',18.83,23.536)]
}

with tempfile.TemporaryDirectory() as work:
    for name,clips in takes.items():
        for i,x in enumerate(clips):
            key=name+'-story'+str(i)
            filtered=signal.sosfiltfilt(signal.butter(2,75,'highpass',fs=hz,output='sos'),x)
            # Limita solo i picchi di consonanti, senza abbassare l'intera nota.
            data=meter(trim(filtered),.092)
            samples=np.abs(data)
            data=np.where(samples<.54,data,np.sign(data)*(.54+.29*np.tanh((samples-.54)/.29)))
            tmp=Path(work)/'note.wav'
            wavfile.write(tmp,hz,(data*32768).astype(np.int16))
            subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(tmp),'-map_metadata','-1',
                            '-c:a','libmp3lame','-ar','44100','-b:a','96k',str(dst/(key+'.mp3'))],check=True)
            print(key,round(len(data)/hz,2),round(10*np.log10(np.mean(data*data)),2))

