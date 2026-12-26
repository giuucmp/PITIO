"""Modello audio per la piazza. Passare le due prese originali Sound con
python3 art/suoni/piazza.py <bus.wav> <terrazza.wav> dopo prepara.py.
Vengono montati due ambienti in anello e quattro effetti. La posizione del
bus e la sua velocità arrivano dalla simulazione, non da questo montaggio.
"""
from pathlib import Path
import sys, json, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile
from prepara import HZ, OUT, cut, band, smooth_peak, level, wrap, encode

def source(path):
    hz, samples=wavfile.read(path)
    assert hz==48000 and samples.dtype==np.int16
    return signal.resample_poly(samples.astype(float)/32768,1,2,axis=0)

def loop(x,fade,hp):
    x=band(x,hp,10100)
    x=smooth_peak(x,5.1)
    return level(wrap(x,fade).mean(axis=1),.115,.75)

def effect(x,hp):
    y=level(band(x,hp,10400).mean(axis=1),.083,.72)
    ramp=np.linspace(0,1,int(HZ*.026))
    y[:len(ramp)]*=ramp
    y[-len(ramp):]*=ramp[::-1]
    return np.pad(y,int(HZ*.116))

bus, bar=map(source,sys.argv[1:3])
tracks={
    "terrazza":loop(cut(bar,.14,21.28),1.3,172),
    "motore":loop(cut(bus,.43,10.02),.72,54),
    "partenza":effect(cut(bus,11.02,15.92),62),
    "freno":effect(cut(bus,16.3,18.79),194),
    "porte":effect(cut(bus,19.92,23.05),158),
    "chiusura":effect(cut(bus,23.29,24.88),109)}
with tempfile.TemporaryDirectory() as work:
    idx=encode('centro',tracks,True,Path(work))
file=OUT / 'indice.json'
index=json.loads(file.read_text())
index['centro']=idx
file.write_text(json.dumps(index, ensure_ascii=False, indent=2)+'\n')
