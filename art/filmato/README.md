# P.I.T.I.O in gioco

Montaggio di cinque riprese dell’app mobile in Microsoft Edge. Ogni ripresa parte da un checkpoint preparato per la scena. I gesti sul joystick e i tocchi sui comandi passano dal protocollo di Edge. Il sigillo si risolve osservando gli indizi mostrati dal gioco.

Servono le dipendenze del progetto, Microsoft Edge, Node.js 22, FFmpeg con libx264 e ffprobe. Dalla radice del progetto si può registrare una nuova bobina con questi comandi.

```sh
bobina=$(mktemp -d "${TMPDIR:-/tmp}/pitio-filmato.XXXXXX")
node art/filmato/ripresa.mjs "$bobina" barbara cuore
node art/filmato/ripresa.mjs "$bobina" buio sonar
node art/filmato/ripresa.mjs "$bobina" termica telefono
node art/filmato/ripresa.mjs "$bobina" bitcoin bit
node art/filmato/ripresa.mjs "$bobina" arancina luna
node art/filmato/montaggio.mjs "$bobina" montaggio
node art/filmato/controllo.mjs "$bobina/montaggio"
```

La prima ripresa costruisce una copia dell’app nella cartella temporanea. La copia espone in lettura posizione, ora e stato delle azioni. Ogni registrazione usa un server limitato al computer locale e un profilo temporaneo di Edge. La partenza da Lampedusa seguita da «Riprendi a Linosa» prepara la piazza prima dell’ultima ripresa.

Il registratore legge l’uscita stereo del gioco con AudioWorklet. Il ramo del dispositivo resta silenzioso e il microfono resta escluso. Il montaggio allinea i campioni ai tempi di presentazione dei fotogrammi, applica una regolazione comune del volume e raccorda i tagli. Ogni immagine viene dalla superficie del browser, con l’interfaccia originale.

I tempi dei sigilli possono cambiare fra partite. Verificare le giunzioni indicate in `tagli.mjs` e il rapporto prodotto sul disco prima della consegna. Per provare un nuovo montaggio con le stesse riprese basta scegliere una diversa cartella di destinazione.

Il file da consegnare è `PITIO-in-gioco.mp4` nella cartella del montaggio. Il resto della bobina è materiale di lavorazione locale.


## Biglietto per il telefono

Con `node art/filmato/biglietto.mjs` si ottiene `output/PITIO-imbarco.png`. L’immagine usa la scena del titolo, il logo e i caratteri del gioco. Il simbolo porta al menu pubblico. Il codice dello script rilegge l’immagine completa e una copia ridotta al 50% per verificare la destinazione. Gli inviti a stanze di amici si generano soltanto dal menu Cooperativa.

## Cooperativa

Il video della cooperativa viene da quattro finestre touch di Edge aperte contemporaneamente sulla stessa stanza locale. Dalla radice di una copia isolata del progetto con le dipendenze installate si può generare una nuova ripresa.

```sh
partita=$(mktemp -d "${TMPDIR:-/tmp}/pitio-cooperativa.XXXXXX")
node art/filmato/cooperativa.mjs "$partita"
```

Per ripetere soltanto il montaggio esegui lo stesso comando con `MIX=1`. Il video `PITIO-cooperativa.mp4` viene scritto nella cartella della ripresa.

I quattro riquadri mostrano in tempo reale la stessa partita. Si parte con quattro recuperi, un breve periodo di protezione e posizioni predisposte sulla nave e in piazza. I giocatori azionano le quattro abilità, aprono i sigilli, votano, concludono le vendite e vedono lo stesso conto finale. I gesti sono automatizzati. L’audio stereo viene dalla finestra di Giuseppe. Il video di consegna dura 49 secondi e comprende nove battute intere, incluse tre di Sergio.


## Edizione locale

Il comando `python3 art/filmato/edizione.py` riunisce in `output/PITIO-Edizione.zip` dieci filmati, le anteprime ricavate dai fotogrammi, il QR, i caratteri con le licenze e l’album delle schermate. È sufficiente estrarre lo ZIP e aprire `PITIO/Apri.html` con un browser che legge i video MP4 H.264 e AAC dallo spazio locale. Gli stessi filmati sono accessibili direttamente nella cartella `Video`. Il collegamento al gioco e il QR aprono il dominio pubblico. Non è previsto un server per la presentazione.

Per ricostruire l’edizione da un archivio sorgente estratto, installa le dipendenze con `npm ci` e colloca questi file nella cartella `output` prima di eseguire il comando.

- `PITIO-Trailer.mp4`
- `PITIO-Trailer-verticale.mp4`
- `PITIO-prologo.mp4`
- `PITIO-in-gioco.mp4`
- `PITIO-cooperativa.mp4`
- `PITIO-Piazza-Brignone.mp4`
- `PITIO-Clienti.mp4`
- `PITIO-Storie.mp4`
- `PITIO-personaggi.mp4`
- `PITIO-Rex.mp4`
- `PITIO-schermate.zip`
- `PITIO-imbarco.png`

Per aggiornare l’indice delle schermate nella cartella estratta dell’album, esegui `python3 art/filmato/album.py /percorso/PITIO`. Per controllare la presentazione completa esegui `node tests/edizione.mjs /percorso/PITIO` nella radice del progetto, indicando la cartella che contiene `Apri.html`. Il controllo verifica la riproduzione, la finestra QR, il passaggio all’album e il ritorno al menu in sette formati di Edge.


### Copia per smartphone

Con `python3 art/filmato/edizione.py --mobile` si genera `output/PITIO-Edizione-mobile.zip`. Oltre ai file elencati sopra servono `PITIO-Trailer-chat.mp4` e `PITIO-Trailer-verticale-chat.mp4`. Le riprese più pesanti vengono ricodificate in H.264 mantenendo la frequenza e il numero di fotogrammi. La ripresa a quattro conserva una larghezza di 1440 pixel per lasciare leggibile il listino. Le 50 schermate sono identiche alle originali. La copia `PITIO-Clienti-chat.mp4` viene scritta anche separatamente in `output`.

Per la verifica completa su Edge usare `node tests/edizione.mjs /percorso/PITIO --intera` dopo aver estratto l’archivio. Il test esegue i controlli in sette formati e riproduce anche i dieci filmati per intero a velocità normale nel formato 844 × 390, ruotando la finestra per il trailer verticale. Un telefono che impedisce ai file HTML di aprire altri file locali può riprodurre direttamente gli MP4 dalla cartella `Video`.
