# P.I.T.I.O · Trailer di lancio

I due montaggi sono indipendenti. Il filmato dedicato agli ospiti della piazza è un extra. Le copie con il suffisso `-chat` hanno lo stesso montaggio delle rispettive versioni grandi. La cartella `output` rimane locale ed è esclusa dal rilascio del gioco.

| File in `output` | Durata | Immagine | Contenuto |
|---|---|---|---|
| `PITIO-Trailer.mp4` | 72 s | 1920 × 1080 | Imbarco, sequestro, quattro poteri, cooperativa, scali, mercato e Rex. Il QR finale apre il menu del gioco. |
| `PITIO-Trailer-verticale.mp4` | 30 s | 1080 × 1920 | Montaggio per schermo verticale, inquadrature dedicate ai quattro protagonisti e una battuta finale. |
| `PITIO-Clienti.mp4` | 34 s | 1280 × 720 | Un incontro con ogni acquirente e la fuga di Salvo Loco. |

Le immagini sono prodotte con il motore e i modelli di P.I.T.I.O. Il montaggio lungo alterna scene di regia, riprese da partite preparate con l’interfaccia attiva e quattro punti di vista della stessa sessione. Le pose per il ritratto, i movimenti di macchina e la gag di Rex sono messi in scena appositamente. Il trailer verticale ha una sequenza propria. Il ritmo di montaggio è definito in [copione.mjs](copione.mjs), la scelta dei fotogrammi in [studio.mjs](studio.mjs).

I trailer sono codificati in H.264, 30 fotogrammi al secondo, colore BT.709 e audio stereo AAC a 48 kHz. I sottotitoli italiani sono già leggibili nell’immagine. I file `.it.srt` sono utili per un nuovo montaggio o una traduzione, non occorre attivarli durante la visione.

## Riproduzione dei controlli

Dopo `npm ci` dalla radice, servono Microsoft Edge, FFmpeg e ffprobe. Collocare i due trailer e le due copie leggere in `output`. La verifica con `--edge` riproduce i filmati per intero in un profilo temporaneo offline. Verifica ritmo dei fotogrammi, intervalli fermi o neri, livelli sonori, decodifica e presenza di segnale prima dell’uscita silenziosa.

```sh
mkdir -p output/lancio
node art/lancio/verifica.mjs h --edge
node art/lancio/verifica.mjs v --edge
node art/lancio/sottotitoli.mjs
```

## Rigenerazione nel progetto di montaggio

I moduli di regia sono inclusi nei sorgenti. Per riprodurre lo stesso identico taglio occorrono anche le bobine originali qui sotto e la traccia stereo di 72 secondi creata con Sound per il trailer. Questi materiali di lavoro restano nella postazione di montaggio. Il gioco, le prove del motore e la riproduzione dei file MP4 sono autonomi.

- `output/film-gioco-v2/estratti/` contiene `seduzione`, `termica` e `bitcoin` con un `fotogrammi.mjpg` ciascuno.
- `output/film-gioco-v2/alternativa/arancina/fotogrammi.mjpg` contiene la ripresa di Kate.
- `output/film-gioco-v3/mercato03/estratti/fumio/fotogrammi.mjpg` contiene la trattativa con Sergio.
- `output/lancio/fonti/coop.mjpg` contiene la vista simultanea dei quattro giocatori.

Il missaggio richiede Python 3 con NumPy e SciPy, la traccia musicale e le voci e gli effetti presenti nella cartella `public`. Per controllare pochi istanti prima di registrare il master si può usare `node art/lancio/registra.mjs h provino 3,23.5,59,68`. Le esportazioni complete sovrascrivono i file dei trailer e delle locandine in `output`.

```sh
python3 art/lancio/mix.py "$TRACCIA_STEREO"
node art/lancio/registra.mjs h HD
node art/lancio/registra.mjs v HD
node art/lancio/chiudi.mjs h
node art/lancio/chiudi.mjs v
```

Per il cortometraggio con i sei acquirenti si usano le voci e la musica del gioco. Il controllo finale genera anche i sottotitoli e il rapporto sui movimenti dei modelli.

```sh
node art/filmato/clienti-piazza.mjs tutto
node art/filmato/clienti-piazza-controllo.mjs tutto
cp output/film-clienti/PITIO-Clienti.mp4 output/PITIO-Clienti.mp4
node art/lancio/sottotitoli.mjs
```

Per la ripresa dei comandi e il menu locale con dieci video e cinquanta immagini vedere [Filmati di gioco](../filmato/README.md).
