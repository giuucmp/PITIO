# Quadri di bordo

Il gioco usa due risorse per ciascuna immagine. Sulle pareti carica la texture `-cornice.webp` alta al massimo 640 pixel. Il telefono usa la stessa anteprima e richiede il file `.webp` senza perdita soltanto quando il giocatore apre il quadro. Se la richiesta si interrompe, la cornice resta leggibile. Il file grande conserva risoluzione e colori dei quattro allegati di partenza.

## Preparare le risorse

Dalla radice del progetto, con Node, FFmpeg e libwebp installati, `node art/quadri/esporta.mjs` prepara le cornici. Funziona anche dopo aver estratto l’archivio sorgente, che contiene i WebP completi. Per ricostruire gli originali senza perdita a partire da quattro PNG esterni usa `node art/quadri/esporta.mjs cartella-png`. I nomi dei PNG devono corrispondere al primo campo di ciascuna voce in `posters` in `src/world.js`, seguito da `.png`.

Il convertitore confronta i byte RGBA prima di installare i nuovi WebP. Ad ogni aggiornamento verifica anche la leggibilità dei testi nel telefono.

## Controllare le proporzioni

Con Vite attivo sulla porta 5194, `node tests/cornici.mjs` visita tutti e tre i ponti, verifica l’orientamento e le proporzioni di ogni quadro nella scena e salva quattro schermate. Con `PNG_DIR=cartella-png node tests/cornici.mjs` confronta anche ogni pixel decodificato in Edge con i PNG di partenza.

La prova `node tests/paintings-mobile.mjs` include apertura dallo zaino, rete interrotta, riapertura, trascinamento e zoom a due dita.
