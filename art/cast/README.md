# Personaggi di P.I.T.I.O

Il modello del gioco è `public/models/cast.glb`. Il file `art/cast/cast.blend` contiene le stesse geometrie in posa di riposo e sette texture incorporate. Le quattro fotografie dei protagonisti restano nelle mappe UV originali. Per Schiferio c'è una quinta mappa. Le due tavole condivise contengono i volti delle comparse, gli abiti, il pelo di Rex, la panatura delle arancine e i due schermi dell'Ulefone.

I [sei clienti di Piazza Brignone](../clienti/README.md) hanno un file Blender e un GLB dedicati. I sei passeggeri da `civile` a `civile6` continuano a usare il cast di bordo.

## Ricostruzione

Comandi dalla radice del progetto, verificati con Blender 5.2 LTS. Per provare l'esportazione in una cartella separata si può usare questo blocco.

```sh
export PITIO_CAST_OUT="$(mktemp -d)"
export PITIO_REFERENCES="$PITIO_CAST_OUT/foto-esterne"
export PITIO_CAST_GLB="$PITIO_CAST_OUT/cast.glb"
export PITIO_PORTRAITS_OUT="$PITIO_CAST_OUT/portraits"
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" -b --python-exit-code 1 -P art/cast/cast.py
"$BLENDER" -b --python-exit-code 1 -P art/cast/ritratti.py
"$BLENDER" -b --python-exit-code 1 -P art/cast/provini.py -- "$PITIO_CAST_OUT/prove" front shoulder power crowd dog-front cameo-sit
node --test tests/attori-*.test.js
node art/cast/prova-runtime.mjs "$PITIO_CAST_GLB" "$PITIO_CAST_OUT/prove"
```

Per aggiornare i file del progetto, togliere le quattro variabili di ambiente e rieseguire `cast.py` e `ritratti.py`. I ritratti vengono esportati in WebP trasparente da 300 × 320 pixel. In assenza delle fotografie esterne, `cast.py` usa le mappe del file Blender. `mobile.py` verifica i quattro ritratti originali tramite SHA-256 e compatta le normali e le UV con formati supportati dal caricatore Three.js.

## Articolazioni

Ogni radice ha l'origine a terra e guarda verso +Z nel gioco. I figli hanno il prefisso della radice seguito da un trattino basso. Durante la creazione dell'attore, `src/graphics.js` collega testa e spalle al busto umano. La cinematica in `src/footwork.js` usa la distanza percorsa e il profilo inferiore della suola, dal tallone alla punta. L'appoggio rimane fermo anche in curva. Il piede libero completa il passo in frenata e aggira l'altro durante il dietrofront.

- `gambaL/R → tibiaL/R → piedeL/R` vale anche per le zampe posteriori di Rex.
- `braccioL/R → avambraccioL/R` termina in `zampaL/R` per le zampe anteriori di Rex.
- La mano destra di Giuseppe e il suo telefono ruotano insieme con `giuseppe_ulefone`. Il campo `userData.schermo` contiene gli estremi U del vetro e lo spostamento verso la versione termica nell'atlante. Durante la scansione, la sinistra sostiene il telefono.
- La mano sinistra di Kate sostiene `kate_vassoio`. Una delle sei arancine è il nodo `kate_arancina`. Passa alla destra, lascia la mano a 0,599 s e vola per 0,596 s. Il valore `userData.throwing` evita la doppia esca durante il lancio. La copia a terra usa la stessa geometria e si trova nel punto registrato da `s.decoy`, anche in cooperativa.
- Barbara fa una riverenza, lancia il bacio e saluta. Miky indica la spilla e traccia l'andamento del Bitcoin. In `src/reactions.js` i due seguono la guardia distratta più vicina sullo stesso ponte.
- Per la regia iniziale, `src/director.js` misura la scarpa rispetto al ginocchio e gestisce le pose umane direttamente. Rex usa le stesse quattro zampe del gioco. Al passo gli appoggi si alternano in quattro tempi e al trotto procedono a coppie diagonali.

Il tempo delle pose in `src/actor-clock.js` segue il gioco in singolo. In cooperativa ricostruisce i fotogrammi fra i messaggi a 12 Hz e si ferma dopo due intervalli senza aggiornamenti. Durante gli ultimi istanti di predizione locale, le gambe seguono ancora il movimento effettivo del pilota. Pausa e perdita della connessione fermano il tempo visivo.

## Espressioni

`src/voice-shape.js` condivide fra prologo, gioco e cartoline le deformazioni di mandibola, palpebre e punte dei capelli. Ogni attore ha pesi indipendenti. L'ombra fra le labbra usa tre byte per vertice. Le texture WebGL delle espressioni occupano un texel RGBA32F per forma e per vertice, più l'eventuale completamento dell'ultima riga.

Nei primi piani il materiale dei quattro protagonisti recupera il dettaglio di occhi e bocca dai livelli di risoluzione della stessa fotografia. La zona centrale del viso usa un secondo campione per il contrasto locale. Il filtro sfuma fino a spegnersi sui bordi del viso e quando il personaggio si allontana. Le mappe di capelli e pelle restano incorporate nel GLB. Per Giuseppe e Miky la curva del collo e l'ombra sotto la mandibola sono modellate nel busto, così la testa può ruotare sul perno originale.

In partita `src/actor-voice.js` legge il primo canale della registrazione Web Audio quando il volto del protagonista che parla entra in campo. Conserva un byte ogni 50 ms e riusa la curva se il file è già nella cache. Il movimento segue l'ora di avvio e l'eventuale posizione di ripresa della battuta. Il prologo ha una regia separata. La voce sintetica di emergenza non fornisce un buffer da analizzare.

Le quattro battute dei poteri conservano una curva anche a volume zero. Dopo aver sostituito un file `public/voices/*-power.mp3`, eseguire `python3 art/cast/curve-poteri.py` con FFmpeg disponibile e riportare i valori in `powerVoices` in `src/voice-shape.js`. Una cifra rappresenta 50 ms di voce filtrata fra 110 e 2800 Hz.

## Verifiche

`node --test tests/attori-*.test.js` usa il GLB distribuito oppure il file indicato da `PITIO_CAST_GLB`. Verifica anche le cuciture delle spalle e dei pantaloni, le svolte di Rex, i gesti dei poteri e le interruzioni di rete.

`node art/cast/prova-runtime.mjs` apre Microsoft Edge in modalità headless e carica i sei GLB col caricatore del gioco. Controlla struttura, texture, memoria delle espressioni, appoggio durante la corsa e il passo furtivo, movimenti laterali, inclinazione del vassoio e del telefono, entrambe le durate del potere di Kate e posa seduta. Nel prologo verifica anche il guinzaglio di Rex, le zampe, la mandibola ai due richiami e la distanza del muso dalla valigia. In piazza misura il passo dei sei clienti e le chiamate di disegno di corpo, testa e ombra.

`node tests/attori-voci-edge.mjs` confronta su Edge quattro MP3 reali e i movimenti delle labbra a 32, 44,1 e 48 kHz. Include la ripresa di due battute a metà e il rientro di un volto prima nascosto. Il contesto Web Audio offline lascia gli altoparlanti silenziosi.

`node tests/attori-volti-edge.mjs` confronta il materiale originale del GLB con quello del gioco in Edge. Misura il contrasto fra pixel adiacenti su occhi e labbra a due ingrandimenti e controlla che da lontano l'immagine resti identica. `node --test tests/attori-lineamenti.test.js` verifica il raccordo fra collo e mento e la posizione di camicia e maglietta.

Con il server Vite locale del progetto attivo, la variabile `URL` indica l'indirizzo del server per queste prove su Edge.

- `node tests/intro.mjs` verifica le inquadrature e le prese del prologo.
- `node tests/reactions.mjs` e `node tests/reactions-lift.mjs` verificano le reazioni e la raccolta.
- `node tests/attori-rientro-edge.mjs` confronta il rientro di Kate a 21,5 s residui per entrambi i lanci. L'esca da 22 s è ancora in mano, quella da 30 s è già a terra. Impostando `OUT` si salvano le due foto.
- `node tests/actor-batch-edge.mjs` confronta le immagini con e senza aggregazione dei corpi. Controlla che il mare aggiorni la texture del riflesso in entrambi gli orientamenti.
