"""Prepara i due banchi di P.I.T.I.O da otto registrazioni originali Sound.

Uso: python3 art/suoni/prepara.py <cartella-sorgenti>
Occorrono NumPy, SciPy, ffmpeg e gli originali WAV ambienti, dettagli,
molo, onda, passi, piazza, gag, rottura. Le sorgenti restano fuori dalla distribuzione.
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile

HZ = 24000
OUT = Path(__file__).resolve().parents[2] / 'public' / 'sound'


def cut(data, start, end):
    return data[round(start*HZ):round(end*HZ)].copy()


def band(x, lo, hi=None):
    sos = signal.butter(3, [lo, hi] if hi else lo,
                        btype='bandpass' if hi else 'highpass', fs=HZ, output='sos')
    return signal.sosfiltfilt(sos, x, axis=0)


def rms(x):
    return np.sqrt(np.mean(x*x))


def level(x, target, peak):
    return x * min(target / rms(x), peak / np.max(np.abs(x)))


def smooth_peak(x, limit):
    """Contiene colpi di vento e schizzi isolati, lasciando intatte le pause."""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    peak = maximum_filter1d(np.max(abs(x), axis=1), round(.085*HZ))
    gain = uniform_filter1d(np.minimum(1, limit*rms(x) / (peak+1e-8)), round(.059*HZ))
    return x * gain[:, None]


def wrap(x, seconds):
    """Giunta a potenza costante. La coda entra sul principio del campione."""
    n = round(seconds*HZ)
    phase = (.5*np.pi*np.arange(n)/n)[:, None]
    return np.vstack([np.cos(phase)*x[-n:] + np.sin(phase)*x[:n], x[n:-n]])


def ambienti(wav):
    raw = wav['ambienti']
    # Le vibrazioni sotto i 40 Hz costano headroom senza aiutare i telefoni.
    # Resta il dettaglio dei tubi, più il soffio lontano oltre i finestrini.
    pipes = band(cut(raw, 23.55, 42.38), 64, 3400)
    air = band(cut(raw, 1.22, 20.05), 100, 4300)
    hull = level(pipes, .117, .68) + level(air, .061, .31)
    wind = band(cut(raw, 43.76, 60.51), 93, 9200)
    diesel = band(cut(wav['dettagli'], .73, 12.22), 57, 5800)
    birds = band(cut(wav['piazza'], .17, 18.06), 250, 7960)
    water = band(cut(wav['onda'], .23, 21.42), 96, 8900)
    sounds = {}
    for key, x, crossfade, ratio in [
        ('hull', hull, 1.72, 4.65), ('water', water, 2.77, 5.85),
        ('wind', wind, 1.57, 5.3), ('engine', diesel, 1.32, 4.7),
        ('birds', birds, 1.88, 6.85)
    ]:
        # Richiami e acqua sono più larghi del motore. Manteniamo il centro
        # quando i due canali sono sommati dall'unico diffusore del telefono.
        if key in ['water', 'birds']:
            x = x*.77 + x.mean(axis=1, keepdims=True)*.23
        x = wrap(smooth_peak(x, ratio), crossfade)
        sounds[key] = level(x, .12 if key != 'birds' else .083, .71)
    return sounds


def rumori(wav):
    sounds = {}

    def add(key, origin, lo, hi, hp=56, lp=9900, peak=.74):
        x = band(cut(wav[origin], lo, hi).mean(axis=1), hp, lp)
        n = min(len(x)//5, round(.044*HZ))
        x[:96] *= np.sin(np.linspace(0, np.pi/2, 96))**2
        x[-n:] *= np.cos(np.linspace(0, np.pi/2, n))**2
        # I transitori restano naturali anche per colpi molto brevi.
        energy = np.max(np.convolve(x*x, np.ones(512)/512, mode='valid'))
        sounds[key] = x * min(.225/np.sqrt(energy), peak/np.max(abs(x)))

    for kind, starts, length in [
        ('carpet', [.614, 1.287, 2.024, 2.732, 3.525, 4.318, 5.051, 7.096], .34),
        ('steel', [8.62, 10.34, 12.34, 13.986, 15.728], .415),
        ('stone', [17.879, 19.119, 19.811, 20.988, 22.193, 23.233], .351),
        ('scuff', [18.765, 20.354, 21.533, 24.452], .253),
    ]:
        for i, t in enumerate(starts):
            add(kind+str(i), 'passi', t, t+length, 94 if kind=='scuff' else 50)
    for i, (start, end) in enumerate([(0,.49),(.494,.915),(.922,1.58),(2.28,2.733),(2.733,3.54)]):
        add('bark'+str(i), 'molo', start, end, 98)
    for i, (start, end) in enumerate([(14.246,14.438),(14.568,14.786),(14.911,15.137),(15.37,15.59)]):
        add('paw'+str(i), 'dettagli', start, end, 150)
    add('horn', 'molo', 5.26, 10.522, 46, 3600)
    add('latch', 'molo', 11.124, 11.79, 78)
    add('door', 'molo', 12.854, 14.81, 64)
    add('cart', 'molo', 15.115, 19.997, 86)
    add('parcel0', 'molo', 20.407, 20.986, 76)
    add('parcel1', 'molo', 21.951, 22.534, 79)
    add('parcel2', 'molo', 23.566, 24.18, 75)
    add('tags', 'dettagli', 16.245, 16.87, 190)
    add('rustle', 'dettagli', 17.57, 18.257, 165)
    add('zip', 'dettagli', 19.485, 20.385, 88)
    add('keys', 'dettagli', 21.58, 23.775, 370)
    add('buzz', 'dettagli', 28.351, 29.567, 74)
    add('creak', 'gag', .818, 2.502, 178, 8500)
    add('plop', 'gag', 3.318, 3.884, 120)
    add('flush', 'gag', 5.753, 10.035, 86)
    add('heels', 'gag', 12.421, 16.02, 178)
    add('clasps', 'gag', 17.254, 17.754, 250)
    add('lid', 'gag', 18.151, 18.749, 88)
    add('break', 'rottura', .498, 2.123, 108)
    return sounds


def encode(name, sounds, loop, work):
    # La giunta sta al centro di materiale ripetuto e non sul bordo MP3.
    # Questo mantiene l'anello continuo anche con decoder che conservano
    # i campioni iniziali di ritardo di libmp3lame.
    pieces, clips, pos = [], {}, 0
    pad = round(HZ*(.112 if loop else .058))
    for label, x in sounds.items():
        silence = np.zeros(pad, dtype=float)
        pieces.extend([x[-pad:] if loop else silence, x, x[:pad] if loop else silence])
        clips[label] = [round((pos+pad)/HZ, 6), round(len(x)/HZ, 6)]
        pos += len(x)+2*pad
    file = work / (name+'.wav')
    wavfile.write(file, HZ, np.concatenate(pieces).astype(np.float32))
    dest = OUT / (name+'.mp3')
    quality = ['-b:a', '96k'] if loop else ['-q:a', '2']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(file), '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', *quality, str(dest)], check=True)
    print(f'{name}   {pos/HZ:.2f} s   {len(clips)} campioni   {dest.stat().st_size/1024:.0f} KiB')
    return {'duration':round(pos/HZ, 6), 'clips':clips}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sorgenti', type=Path)
    folder = parser.parse_args().sorgenti
    wav = {}
    for name in ['ambienti', 'molo', 'passi', 'piazza', 'onda', 'dettagli', 'gag', 'rottura']:
        fs, src = wavfile.read(folder / (name+'.wav'))
        assert fs == 48000 and src.ndim == 2 and src.dtype == np.int16
        wav[name] = signal.resample_poly(src.astype(float) / 32768, 1, 2, axis=0)
    OUT.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as work:
        index = {'rumori':encode('rumori', rumori(wav), False, Path(work)),
                 'ambienti':encode('ambienti', ambienti(wav), True, Path(work))}
    (OUT / 'indice.json').write_text(json.dumps(index, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
