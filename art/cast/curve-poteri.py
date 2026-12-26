"""Ricava gli inviluppi vocali di riserva dai quattro MP3 del gioco.

Eseguire con Python 3 e ffmpeg. Stampa i valori da riportare in
src/voice-shape.js, senza riscrivere gli MP3 o il sorgente.
"""
from array import array
from math import log10, sqrt
from pathlib import Path
from subprocess import check_output
from sys import byteorder

voices = Path(__file__).resolve().parents[2] / "public" / "voices"


def curve(persona):
    source = voices / f"{persona}-power.mp3"
    audio = array("f", check_output([
        "ffmpeg", "-loglevel", "error", "-i", str(source),
        "-af", "highpass=f=110,lowpass=f=2800", "-ar", "16000",
        "-ac", "1", "-f", "f32le", "-"
    ]))
    if byteorder != "little":
        audio.byteswap()
    # Una finestra di 800 campioni a 16 kHz corrisponde a 50 ms.
    rms = [sqrt(sum(v*v for v in audio[i:i+800])/800)
           for i in range(0, len(audio), 800)]
    ref = sorted(rms)[int(len(rms)*.94)]
    if not ref:
        raise ValueError(f"Nessuna voce in {source.name}")
    levels = (round(9+20*log10(max(v/ref, 1e-5))/3.45) for v in rms)
    return "".join(str(min(9, max(0, x))) for x in levels)


if __name__ == "__main__":
    for who in ("barbara", "giuseppe", "miky", "kate"):
        print(f" {who}:'{curve(who)}',")
