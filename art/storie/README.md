# Attrezzeria delle storie

Apri [storie.blend](storie.blend) in Blender 5.2. Le quattro collezioni corrispondono al guardaroba, agli strumenti radio, al palco e al bar. Il sorgente dispone i 13 oggetti su due righe per confrontarli in scala reale.

In [storie.glb](../../public/models/storie.glb) ogni oggetto è una mesh alla radice, con perno a terra, centro in X e Z e fronte verso +Z. Unità in metri. Le mesh condividono un materiale opaco. Scritte, stemmi, copertine dei vinili e tracce sullo schermo sono disegnati in geometria. Le tinte includono l’occlusione locale calcolata in Blender.

## Rigenerazione

Dalla radice del progetto, con Blender 5.2 e le dipendenze Node del gioco già installate, esegui

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -t 2 -P art/storie/storie.py -- --tavola
node --test tests/props-storie.test.js
node art/storie/provini.mjs
node tests/props-storie-edge.mjs 844 390
node tests/props-storie-edge.mjs 390 844
node tests/props-storie-edge.mjs 844 390 --spalla
```

Per una prova isolata, sostituisci `-- --tavola` con `-- --prova bagagli`. Sono disponibili anche `radio`, `palco` e `bar`. Il provino scrive in `output/storie-blender` e si apre con `node art/storie/provini.mjs output/storie-blender/storie.glb`.

## Verifica

Le immagini sono in `output/playwright/storie-blender/`. Blender produce `laboratorio.png`. Edge genera `storie.png`, le viste frontali, i retri e i dettagli. La prova a bordo crea `a-bordo.png` in orizzontale e le singole foto in `gioco/`. Usa il caricatore, le luci e la fotocamera del gioco, escludendo le comparse. Per ogni postazione confronta i pixel con e senza l’oggetto. Con `--spalla` verifica anche che la mano sia attiva dal punto di osservazione e salva `alla-spalla.png` con i personaggi.

Il pacchetto contiene 30.105 triangoli e nessuna texture. Mantiene le posizioni in float32, i colori in RGBA8 e le normali in snorm8 con `KHR_mesh_quantization`. Le tre mesh con più triangoli richiedono insieme 8.150 triangoli e tre chiamate di disegno nella passata principale. La prova in Edge emula lo schermo del telefono.
