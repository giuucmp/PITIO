"""Album di P.I.T.I.O 1.1. Dalla radice del progetto: python3 -B art/filmato/selezione.py

Richiede gli scatti locali, i caratteri e le licenze usati da album.py.
Non modifica le immagini, il modello HTML o l'archivio dell'edizione pubblicata.
"""
from hashlib import sha256
from os import link
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

from album import album


OUTPUT = Path(__file__).resolve().parents[2] / "output"
ARCHIVIO = OUTPUT / "album-definitivo/PITIO-schermate.zip"

APP = Path("playwright")
MENU = APP / "imbarco-formati"
VOLTI = APP / "attori-v2/primi-piani/finale"
REGIA = VOLTI / "integrazione/output/playwright"
PERSONAGGI = VOLTI / "integrazione/actor-batch-edge/dopo"
REAZIONI = VOLTI / "integrazione/reactions"
FOTO = REGIA / "cartoline"
VIAGGIO = APP / "naturale"
GIOCO = APP / "hud-v2/locale"
INTERNI = APP / "coperta-v2/finale-orizzontale"
MARE = APP / "mare-v2"
SQUADRA = APP / "fumio-v2"
PIAZZA = Path("film-piazza-v2/schermate")
COOP = Path("film-coop-v3")
STORIE = Path("film-storie")

# Titolo, originale completo e prefisso SHA-256 dello scatto visto.
# I due fotogrammi della cooperativa contengono già i quattro telefoni.
CAPITOLI = (
    ("Porto Empedocle", (
        ("P.I.T.I.O 1.1", MENU / "prima-390-844.png", "97db5daa4a04d4ae"),
        ("Quattro amici al molo", REGIA / "director-h-intro-5.9.png", "118f55ca027376bc"),
        ("Barbara cerca la cabina", VOLTI / "molo-8.5-844-nativo.png", "5468d414e06a550d"),
        ("Miky e la chiave 07", VOLTI / "molo-11.3-390-nativo.png", "3c6b499f9a01530f"),
        ("La domanda di Kate", VOLTI / "molo-16.3-844-nativo.png", "c55d2cffd9e6359c"),
        ("Tranquilla, Kate", VOLTI / "molo-21.5-390-nativo.png", "fb14db93aa752296"),
    )),
    ("Il fiuto di Rex", (
        ("La valigia rossa", VIAGGIO / "cinofila.png", "41d15271abf75387"),
        ("Il sequestro", VIAGGIO / "sequestro.png", "54b76b9cdd9635ef"),
        ("Quindici pezzi", REGIA / "director-h-intro-44.1.png", "e9a4092aca9f1c1a"),
        ("Il carrello perde i pezzi", REGIA / "director-v-intro-51.7.png", "24eb191c6ee5332b"),
        ("Tutti in cabina sette", VOLTI / "molo-55.2-844-nativo.png", "800ff9cccfdc6a2f"),
    )),
    ("A bordo", (
        ("La scia della Costanza I", REGIA / "director-v-intro-58.png", "8c1461c616f9fff3"),
        ("Il tavolo del briefing", GIOCO / "844x390-partenza.png", "b3995538b66b21a6"),
        ("Il cellulare di Giuseppe", APP / "telefono-v2/inizio-390.png", "2b611ff9e11622c1"),
        ("Schiferio in fuga", PERSONAGGI / "844x390-bagno-fuga.png", "52b76399b594bbac"),
        ("Una guardia al piano bar", INTERNI / "piano.png", "bba9e35b9a5610e9"),
    )),
    ("Segreti e ronde", (
        ("Un indizio fra i furgoni", INTERNI / "garage.png", "9f8add8c25a8078c"),
        ("La scala pieghevole", PERSONAGGI / "390x844-scala.png", "99d26cfa9a1a731a"),
        ("Una luce nel deposito", INTERNI / "deposito.png", "745d340c9bb93ee3"),
        ("Rex sulle tue tracce", GIOCO / "844x390-pericolo.png", "dc654fd6aaf3989d"),
        ("Beccati a Petrusa", PERSONAGGI / "844x390-petrusa-kate.png", "b83b883030951da0"),
    )),
    ("Quattro poteri", (
        ("Gli infrarossi di Giuseppe", VIAGGIO / "p11-prima.png", "132f00b52a2d1061"),
        ("Il fascino di Barbara", REAZIONI / "scena-barbara.png", "7184794d6ca32daa"),
        ("Miky spiega i Bitcoin", REAZIONI / "scena-miky.png", "ccdf1ea3df358cc9"),
        ("Le arancine di Kate", REAZIONI / "scena-kate.png", "3dede0254cbb4a3e"),
    )),
    ("In cooperativa", (
        ("Una partita su quattro schermi", COOP / "01-poteri.png", "d129e7e9bb5dbd35"),
        ("Quattro sigilli da aprire", COOP / "02-sigilli.png", "128a568ed8226e8f"),
        ("Il voto per lo sbarco", SQUADRA / "quattro/proposta-miky.png", "e68859eb1dda40cf"),
        ("Il diario dei recuperi", APP / "zaino-v2/squadra-844-390.png", "bd01e389fa65acb6"),
    )),
    ("Obiettivo Linosa", (
        ("Uno scatto di notte", MARE / "gioco-verticale/mirino-gioco.png", "e04f8849f1dd922a"),
        ("Le prime luci di Linosa", MARE / "gioco/linosaVicina.png", "862251e393ecf9ba"),
        ("Lo scalo delle sei e mezza", VIAGGIO / "scalo-linosa.png", "27cd22a5f809d5e7"),
        ("Le barche del porto", REGIA / "director-h-Linosa-4.7.png", "cb35dbdc7c149f35"),
    )),
    ("Storie di bordo", (
        ("Le avventure della cabina 07", STORIE / "01-Storie-di-bordo.png", "0fe5509d515104d5"),
        ("Una voce alla radio", STORIE / "02-Sintonia.png", "fcac3723e54d7aa5"),
        ("Il vestito della diva", STORIE / "03-Una-diva-in-stiva.png", "3e1abf57e3e13fa7"),
        ("Kate serve il tavolo 16", STORIE / "04-Ancora-calde.png", "ab1377b974910467"),
    )),
    ("Musica sul ponte", (
        ("Miky cerca il basso", STORIE / "05-Lato-B.png", "598972eb8390d4f6"),
        ("Lato B ai giradischi", APP / "storie-blender/gioco/25-mixer-390.png", "efd0e375b7e357cf"),
        ("Basso, mandola e ottoni", APP / "prove-fix/beat2-844.png", "a025831e173f9e29"),
        ("Il microfono sul mare", APP / "storie-blender/gioco/04-amp-390.png", "7aa94c0e3deeec55"),
    )),
    ("Lo sbarco", (
        ("Il primo sole sul ponte", MARE / "gioco-verticale/aurora.png", "9e46adb9efcd1263"),
        ("Arrivo alle otto e mezza", VIAGGIO / "scalo-lampedusa.png", "cd37715813d4f45b"),
        ("Il molo di Lampedusa", REGIA / "director-h-Lampedusa-4.7.png", "927b6b7242b803d6"),
    )),
    ("Piazza Brignone", (
        ("Mattina alla fontana", PIAZZA / "06-Mattina-in-piazza.png", "9e90cce05f2e9742"),
        ("Il passaparola di Sergio", Path("schermi-clienti/squadra-390x844.png"), "e2fea8130af2f8d2"),
        ("La fuga di Salvo Loco", Path("playwright/clienti-gesti/finale/390-rejected-0-3.png"), "3d80aa7a665ccf6e"),
        ("La resa dei conti", VIAGGIO / "fine.png", "c6aed663d79a3be2"),
    )),
    ("Ricordi di viaggio", (
        ("Il distintivo Occhio di mare", STORIE / "06-Occhio-di-mare.png", "d3eabe83b4e50675"),
        ("La squadra alla fontana", FOTO / "PITIO-Lampedusa-squadra.png", "e486072a44e55a47"),
    )),
)


def selezione():
    immagini = []
    for numero, (capitolo, scatti) in enumerate(CAPITOLI, 1):
        for titolo, fonte, impronta in scatti:
            dati = (OUTPUT / fonte).read_bytes()
            if sha256(dati).hexdigest()[:16] != impronta:
                raise ValueError(f"Scatto cambiato, da rivedere: {fonte}")
            nome = f"{numero:02} {capitolo}/{len(immagini) + 1:02} {titolo}.png"
            immagini.append((nome, dati))
    if len(immagini) != 50:
        raise ValueError("L'edizione richiede 50 schermate")
    return immagini


def verifica(percorso, contenuto):
    with ZipFile(percorso) as archivio:
        if archivio.namelist() != list(contenuto):
            raise ValueError(f"Indice ZIP inatteso in {percorso}")
        for nome, dati in contenuto.items():
            if archivio.read(nome) != dati:  # La lettura verifica anche il CRC.
                raise ValueError(f"Contenuto diverso in {percorso}: {nome}")


def main():
    immagini = selezione()
    contenuto = {"PITIO/" + nome: dati for nome, dati in immagini}
    contenuto["PITIO/Album.html"] = album(immagini).encode("utf-8")
    ARCHIVIO.parent.mkdir(exist_ok=True)
    if not ARCHIVIO.exists():
        with TemporaryDirectory(dir=ARCHIVIO.parent) as cartella:
            bozza = Path(cartella) / ARCHIVIO.name
            with ZipFile(bozza, "x") as archivio:
                for nome, dati in contenuto.items():
                    # Data dell'edizione per produrre lo stesso ZIP a ogni esecuzione.
                    archivio.writestr(ZipInfo(nome, (2026, 12, 26, 0, 0, 0)), dati)
            verifica(bozza, contenuto)
            link(bozza, ARCHIVIO)  # Pubblica solo lo ZIP integro, senza sovrascrivere.
    verifica(ARCHIVIO, contenuto)
    print(ARCHIVIO.relative_to(OUTPUT.parent), ARCHIVIO.stat().st_size, "byte")
    print(len(CAPITOLI), "capitoli,", len(immagini), "PNG e un indice HTML verificati")


if __name__ == "__main__":
    main()
