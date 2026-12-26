"""Seconda sessione di doppiaggio. Percorso alle prese private come unico
argomento. Per la riproduzione bastano gli MP3 già esportati. I file grezzi
e i riferimenti alle voci non sono inclusi nella distribuzione.
"""
import json, sys, tempfile, subprocess
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

base=Path(__file__).resolve().parents[2]
src=Path(sys.argv[1])
cuts=json.loads((base/'art/suoni/tagli.json').read_text())
dst=base/'public/voices'
catalog=json.loads((src/'takes.json').read_text())
with tempfile.TemporaryDirectory() as work:
    for take,entries in cuts.items():
        hz,data=wavfile.read(catalog[take]['wav'])
        samples=data.astype(float).mean(axis=1)/32768
        for key,a,b in entries:
            x=samples[round(a*hz):round(b*hz)]
            raw=signal.butter(2,70,'highpass',fs=hz,output='sos')
            x=signal.sosfiltfilt(raw,x)
            ramp=np.linspace(0,1,int(hz*.019))
            x[:len(ramp)]*=ramp
            x[-len(ramp):]*=ramp[::-1]
            x*=min(.112/np.sqrt(np.mean(x*x)),.833/np.max(abs(x)))
            tmp=Path(work)/'cue.wav'
            wavfile.write(tmp,hz,(x*32768).astype(np.int16))
            subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(tmp),'-map_metadata','-1',
                            '-c:a','libmp3lame','-ar','44100','-b:a','96k',str(dst/(key+'.mp3'))],check=True)
            print(key,round(b-a,2),round(10*np.log10(np.mean(x*x)),2))
