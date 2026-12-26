# Clienti di Piazza Brignone

Il file `clienti.blend` si apre sulla formazione dei sei personaggi con la stessa scala relativa usata in piazza. Le luci, la camera e la disposizione di gruppo restano nel file Blender. Il gioco carica `public/models/clienti.glb`, che contiene i sei personaggi con l'origine a terra, dodici parti ciascuno, sei ritagli fotografici e una trama condivisa per i tessuti.

| Radice | Personaggio | Dettagli |
|---|---|---|
| `cliente0` | Salvo Loco | Ricci, piercing blu al sopracciglio e giacca bianca chiusa |
| `cliente1` | Sergio | Ciuffo alto e maglietta scura a maniche corte |
| `cliente2` | La chiwawa | Capelli ramati, sciarpa nera con frange e giacca bordeaux |
| `cliente3` | Pepè | Auricolare bianco, riga laterale e giubbotto nero |
| `cliente4` | Il Nano | Capelli a punte, giacca viola e pugno destro chiuso |
| `cliente5` | Il custanchiolo | Sorriso, barba, ricci scuri e felpa bianca con cappuccio |

Il gioco applica la scala 0,87 al gruppo del Nano. Il GLB mantiene tutti i perni in scala unitaria. I gesti della compravendita e gli oggetti in mano sono gestiti da `src/clienti.js` e `src/clienti-gesti.js`.

## Ricostruzione e prove

Eseguire dalla radice con Blender 5.2 LTS. Questi comandi creano una copia temporanea dei due file e la confrontano con la versione in gioco. La verifica in Microsoft Edge produce anche i provini del gruppo.

```sh
export PITIO_CLIENTI_OUT="$(mktemp -d)"
export PITIO_CLIENTI_GLB="$PITIO_CLIENTI_OUT/clienti.glb"
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
PITIO_REFERENCES="" "$BLENDER" -b --factory-startup --python-exit-code 1 -P art/clienti/clienti.py
cmp "$PITIO_CLIENTI_GLB" public/models/clienti.glb
node --test tests/clienti-modelli.test.js
node tests/clienti-modelli-parlato-edge.mjs
node art/cast/prova-runtime.mjs public/models/cast.glb "$PITIO_CLIENTI_OUT/prove"
```

Il generatore riusa le mappe incorporate in `art/clienti/clienti.blend`. Per aggiornare queste mappe si può indicare a `PITIO_REFERENCES` la cartella esterna degli allegati. Per ogni fotografia disponibile, `fotografie.py` proietta il viso sulle fasce UV del cranio e raccorda guance e tempie alla pelle del modello. Nel ritaglio del Nano un limite lungo il profilo esclude il secondo volto in basso a sinistra. Le fotografie complete non vengono copiate nel progetto.

Il controllo in Node verifica il ritaglio assegnato a ciascuna testa tramite l’impronta SHA-256 del PNG. Se una mappa viene sostituita intenzionalmente, prima di aggiornare l’impronta verificare il relativo provino. Senza `PITIO_CLIENTI_OUT` il generatore aggiorna direttamente i due file del progetto.

La prova del parlato decodifica in memoria le 37 registrazioni dei clienti, senza usare gli altoparlanti. Confronta la posizione di un vertice sotto il labbro con le pause e gli accenti della registrazione e verifica che gli altri cinque personaggi restino in silenzio.
