# P.I.T.I.O 1.1 · Registro di collaudo

## Edizione pubblicata

Il 26 dicembre 2026 la revisione `737cbe71e597c8a2248d` è stata pubblicata nel progetto Railway separato PITIO, su [pitio-production.up.railway.app](https://pitio-production.up.railway.app/). Il confronto sulla rete ha verificato il servizio, il manifest, il service worker e il contenuto delle 189 risorse del gioco. Le dimensioni prima della compressione sono 30.803.518 byte. Il server offre otto varianti Brotli. Il pacchetto contiene sei GLB e 142 battute italiane. I file dei trailer e i sorgenti di lavorazione restano fuori dal rilascio.

**425 test superati** con `npm test`. Nella build di produzione Vite avvisa che il file JavaScript principale, inclusa la grafica 3D, supera i 500 kB. Pesa circa 434 kB con gzip. La build sul computer e quella nel container Node 22 su OrbStack hanno restituito la stessa revisione.

### Controlli sul sito pubblico

- **Recuperi.** In verticale, da salvataggi posizionati a breve distanza, il giocatore ha raccolto i 15 pezzi e aperto i nove sigilli. Lo stesso controllo in orizzontale è riuscito sul container locale della versione finale. La prova verifica ogni interazione anche quando si deve cambiare personaggio. Le partite complete verificano i percorsi tra gli oggetti.
- **Mercato.** Sei salvataggi locali dello scalo caricati in Edge sul dominio pubblico. Per ciascun cliente sono stati controllati i sei ritratti, la prima battuta, la vendita e la risposta all’accordo. In locale sono stati provati anche la fuga di Salvo Loco all’ultima vendita, l’accesso immediato ai risultati e il finale con Sergio.
- **Cooperativa.** Quattro client WebSocket hanno viaggiato con i comandi ordinari. Una partita si è conclusa con 8 pezzi allo sbarco e quattro vendite, l’altra con 15 recuperi, entrambi gli scali e quattro vendite. Nessuna divergenza sui 360 e 1.238 stati comuni rispettivamente. Le sole accelerazioni sono i voti di viaggio disponibili ai giocatori. L’ultima squadra ha ripreso le due soste in coppia conservando 8 pezzi a Linosa e 15 a Lampedusa.
- **Votazioni e ripresa.** Verificati il rifiuto e poi l’unanimità sul cambio di turno e di contratto. Al primo accordo restavano 14 pezzi e 71 gettoni. Nessuna divergenza su 472 stati confrontati. Una coppia di finestre touch ha riaperto i salvataggi della precedente edizione dopo il cambio di ruolo del caposquadra. Il riavvio del server chiude le stanze in memoria. Per continuare si usa una nuova stanza dal salvataggio dello scalo.
- **Senza rete.** In Edge sono state memorizzate tutte le 189 risorse. Verificati il riavvio senza connessione, il recupero del salvataggio, i poteri, il mercato e la rimozione della copia. In locale è stato riprodotto il passaggio dalla revisione `706ad899585e2419cacf` della 1.0, con 124 risorse, alla 1.1. Dopo l’interruzione del download la copia precedente era ancora avviabile. Dopo l’aggiornamento restavano gli otto pezzi del salvataggio.

## Durata e percorsi

Le due sessioni a tempo naturale sono state eseguite su una versione locale 1.1 prima dell’ultima sostituzione dei clienti. Si tratta di prove automatiche. Il pilota conosce già il livello, può aspettare al riparo e non misura il tempo di apprendimento di una persona. Sulla versione con i sei clienti sono stati ripetuti i controlli mirati, i percorsi simulati e le due partite pubbliche a quattro.

| Prova | Durata effettiva | Risultato |
|---|---|---|
| Singolo touch emulato, con joystick e telecamera | 1 h 00 min 53 s | 15 recuperi, 9 sigilli, 8 indizi, chiave, badge, scala, 4 quadri, Schiferio, 1 staffetta e 12 contratti. 935 gettoni, 3 pezzi conservati e 1.730 punti. Nessuna cattura. |
| Quattro WebSocket con posizioni di prova preparate | 1 h 00 min 48 s | 15 recuperi, 12 contratti, 861 gettoni, 3 pezzi conservati e 1.361 punti. Due salvataggi e una riconnessione. Nessuna divergenza in 41.023 confronti. |
| Quattro WebSocket locali con movimento e comandi di gioco per le storie | 13 min 18 s compreso il prologo | 32 tappe, 8 a testa, 4 storie, 8 soccorsi e 540 punti. Nessuna divergenza in 8.326 confronti. Questa prova finisce dopo l’ultimo episodio. |

L’orologio segna Linosa dopo 1.920 secondi, Lampedusa dopo 2.820, la chiusura del mercato dopo 3.540. Prologo, due stacchi di sei secondi, menu e minigiochi in singolo spiegano lo scarto fra durata di gioco e durata reale. **Vai a Lampedusa** è facoltativo da 8/15. Si può terminare la piazza in anticipo o passare al contratto seguente dopo il bonus.

### Otto varianti della partita

Con i dati della versione pubblicata sono stati combinati percorso furtivo o misto, salti di tempo facoltativi e Passaparola. Il motore avanza a passi simulati di 1/30 di secondo. In tutte le varianti il pilota ha raccolto 15 pezzi e aperto nove sigilli, terminato le 32 tappe delle storie, le 29 tappe delle dodici staffette e i dodici contratti.

- Nel percorso furtivo senza salti e con tre pezzi conservati, 1.043 gettoni e 2.633 punti. Nei 59 minuti di simulazione il pilota ha impiegato circa 45 minuti e 19 secondi per movimenti e azioni. La maggior parte dell’attesa è in piazza tra i cambi dei contratti.
- Con i tre Passaparola lo stesso percorso ha venduto tutti i 15 pezzi per 1.315 gettoni e 2.815 punti. Usando anche i salti di tempo l’impegno simulato si è ridotto a 46 minuti e 26 secondi. Queste cifre descrivono itinerari precisi, non un massimo teorico.

## Grafica, audio e controlli

- Il menu è stato verificato in formati compatti e larghi con e senza un salvataggio. Sono stati corretti sovrapposizioni di indicatori e tocchi sulla posizione precedente di un cliente. Le indicazioni espandibili si possono ridurre in **Opzioni**. Lo zaino conserva fogli, attrezzi e quadri. Il totale dei pezzi è della squadra.
- Il caricamento della piazza ora distribuisce il lavoro grafico durante lo sbarco. In una prova locale di Edge il maggiore intervallo rilevato al ritorno dei comandi era 165,2 ms prima della modifica. In una prova con i nuovi sei clienti era 18,4 ms. Sono misure di quel computer, non una stima del frame rate su smartphone.
- In Blender 5.2 LTS sono stati aperti i sette file estratti dall’archivio in una cartella separata. Contati 763 oggetti e 632 mesh, con 27 immagini incorporate lette correttamente e nessuna risorsa mancante. Sui sei GLB sono stati confrontati nomi e numero di triangoli di 323 mesh con i rispettivi Blender. Il quartiere ha un proprio sorgente Blender e la scena del gioco assembla gli edifici a partire dalla planimetria. Vedere le [fonti della piazza](art/piazza/riferimenti.md).
- Tutti i 146 MP3 sono stati decodificati integralmente. Le dodici voci sono sintetiche originali. Delle 142 battute, 37 appartengono agli acquirenti e 16 alle storie. In Edge sono state provate le 37 registrazioni dei clienti con i modelli distribuiti e il movimento della bocca durante il parlato. Le frasi di gioco e i sottotitoli si possono regolare indipendentemente dal volume della musica e degli effetti.

## Materiale locale

I trailer hanno due montaggi dedicati da 72 e 30 secondi. Entrambi sono stati verificati con FFmpeg e riprodotti in Edge offline sia in alta risoluzione sia in copia per la chat. Sui quattro file, 6.120 fotogrammi in totale, nessuno perso o corrotto in quella prova. QR orizzontale decodificato anche a 640 × 360. Il film dei sei clienti dura 34 secondi e comprende sette battute. Le voci dei personaggi e la musica sono mixate nel file.

I filmati alternano scene allestite nel motore e riprese da posizioni predisposte. La cooperativa mostra quattro finestre della stessa stanza locale per 49 secondi. Le posizioni iniziali sono preparate e i partecipanti hanno già quattro pezzi. L’audio proviene dal giocatore che controlla Giuseppe. Il film in singolo include una trattativa con Sergio. Il giro di Piazza Brignone usa una telecamera dedicata.

Dopo l’estrazione degli archivi locali sono stati verificati il menu, il QR, i dieci filmati e l’album con 50 PNG distinti in sette formati da 320 × 568 a 1340 × 824. Gli MP4 dell’edizione estesa corrispondono agli originali. La versione per telefono conserva gli stessi 50 PNG. Il lettore locale non richiede un server. Il tasto per entrare nel gioco e il QR rimandano al sito pubblico.

## Riproduzione

Dalla radice del progetto, con Node.js 22.12 o successivo e Microsoft Edge installato, eseguire `npm ci`, `npm test` e `npm run build`. Per i test che usano il sito impostare `URL` sull’istanza locale servita da `npm start`. I test dei moduli grafici richiedono invece `npm run dev -- --port 5194 --strictPort`. Gli script preparano contesti browser temporanei e salvano gli screenshot in `output/playwright`.

| Cosa controllare | Comando |
|---|---|
| Avvio senza salvataggio, prologo, biglietto e potere | `URL=http://127.0.0.1:3000 node tests/first-steps.mjs` |
| Briefing, contatti e planimetria con Vite | `node tests/briefing.mjs`, `node tests/crew-touch.mjs`, `node tests/map-mobile.mjs` |
| Percorso a tempo naturale touch | `FULLTIME=1 node tests/adventure.mjs` |
| Percorso touch con scelta degli scali | `node tests/adventure.mjs` |
| Tutte le staffette e i contratti in sequenza | `node tests/itinerario.mjs` e `GESTO_MS=1000 node tests/itinerario.mjs` |
| Cambio turno, nuovo contratto e guardie | `node --test tests/pausa-rapida.mjs` |
| Trattative al cambio di ruolo | `node tests/coop-role-trade.mjs` |
| Recuperi con cambio contestuale, poi dalla rubrica | `URL=http://127.0.0.1:3000 CALL=direct node tests/collect.mjs` e `URL=http://127.0.0.1:3000 PORTRAIT=1 CALL=phone node tests/collect.mjs` |
| Staffette e ricerche, da posizioni predisposte | `node tests/staffette-mobile.mjs` e `RONDE=1 node tests/staffette-mobile.mjs` |
| Viaggio con quattro client e due nuove stanze | `node tests/team-journey.mjs --completo --riprendi` |
| Quattro schermate, sigilli simultanei e quattro clienti | `MIXED=1 node tests/coop-split.mjs` |
| Sessione lunga del server, quattro WebSocket | `node tests/coop-live.mjs` |
| Recapito di voci, distanze e canali stereo | `node tests/coop-voices.mjs` |
| Pausa, soccorso, sigillo interrotto e cambio di ruolo | `node tests/roster-mobile.mjs`, `node tests/seal-interrupt.mjs` e `node tests/coop-restore-mobile.mjs` |
| Interruzione grafica e cambio orientamento | `node tests/restore-screen.mjs` |
| Schermo a 30 Hz e frequenze simulate | `node tests/ritmo-display.mjs` e `TEMPI=simulati node tests/ritmo-display.mjs` |
| Copertura dei comandi e qualità automatica con Vite | `node tests/performance-hud.mjs`, `node tests/performance-mobile.mjs` e, su schermi sopra i 50 Hz, `THROTTLE=1 node tests/performance-mobile.mjs` |
| Quadri di bordo e lettore con Vite | `node tests/cornici.mjs` e `node tests/paintings-mobile.mjs` |
| Audio e sottotitoli | `URL=http://127.0.0.1:3000 node tests/audio.mjs` e `URL=http://127.0.0.1:3000 node tests/voice-caption.mjs` |
| Recupero dopo guasti audio simulati solo in locale | `URL=http://127.0.0.1:3000 node --test tests/audio-recovery.mjs` |
| Servizio offline e passaggio di versione | `FROM= node tests/offline-update.mjs` oppure `FROM=5270,5275,5276,5277 node tests/offline-update.mjs` con le copie locali precedenti avviate sulle rispettive porte |
| Quartiere e passeggeri con Vite | `node tests/piazza-edge.mjs`, `node tests/passeggeri.mjs` |
| Modalità aereo, compreso il riavvio a rete spenta | `node tests/offline.mjs` |
| Prestazioni, piazza, bus, cartoline e prigione con Vite | `node tests/performance-edge.mjs`, `node tests/bus-edge.mjs`, `node tests/postcards.mjs` e `node tests/detention.mjs` |
| Menu con e senza salvataggio | `PITIO_SWEEP=1 node tests/imbarco-tastiera.mjs` |
| Sbarco dopo la visita dei tre ponti | `PITIO_PONTI=1 node tests/approdo.mjs` |
| Storie, staffette, mercato e rapidità | `node tests/traversata-extra.mjs` con ciascuna combinazione di `--misto`, `--salta` e `--passaparola` |
| Tutte le storie a quattro, in locale | `node tests/traversata-extra-squadra.mjs --tutte` |
| Sei clienti da salvataggi di Lampedusa | `URL=http://127.0.0.1:3000 node tests/ospiti-online.mjs` |
| Ultimo acquirente e risultati | `node tests/ultima-vendita.mjs` |
| Voci e pose | `node tests/attori-voci-edge.mjs` e `node tests/clienti-modelli-parlato-edge.mjs` |
| Trailer, con i file MP4 separati | `node art/lancio/verifica.mjs h --edge` e `node art/lancio/verifica.mjs v --edge` |
| Edizione locale estratta | `node tests/edizione.mjs /percorso/PITIO --intera` |
| Confronto delle pose prima e dopo l’ottimizzazione | `node tests/actor-batch-edge.mjs` |

La prova WebSocket di percorso invia movimenti e comandi di gioco e risolve i sigilli dalla descrizione ricevuta, con prologo e timer ordinari. Alla fine confronta i quattro risultati. La prova di durata del server segue il tempo naturale con posizionamenti predisposti. I controlli delle singole situazioni ricostruiscono i punti di partenza tramite un salvataggio locale o il processo di prova. Il servizio pubblico accetta soltanto i comandi ordinari. I test su WebGL usano l’estensione di prova del browser. I misuratori audio sono a monte di un’uscita silenziosa.

## Controllo di un aggiornamento

Usare un servizio di test dedicato con chiave stabile. Un rilascio riavvia le stanze in memoria. I salvataggi dei giocatori restano sul singolo dispositivo.

```sh
export URL=http://127.0.0.1:3000
export PITIO_TEST_RECEIPTS="$(mktemp -d)/scali.json"
node tests/team-journey.mjs --sito="$URL"
# Dopo il riavvio del proprio servizio con la stessa chiave
node tests/deploy-restore.mjs
node tests/attesa-rete.mjs --sito="$URL"
node scripts/verifica.mjs
```

La prima prova salva soltanto le due ricevute della sua partita, fuori dal progetto. La seconda riprende ciascuno scalo in due da una stanza nuova, con un cambio di ruolo prima dell’ingresso del secondo telefono. La terza verifica i due voti in quattro, comprese le proposte respinte. L’ultima confronta il manifest locale, il service worker e il contenuto di ogni risorsa scaricata. Non distribuire ricevute, registrazioni private, chiavi o credenziali.

## Limiti

Edge ha emulato finestre mobili e tocchi su computer. La cooperativa è stata provata con più client controllati da script. Restano da misurare fluidità, temperatura, batteria e resa audio su telefoni fisici e il ritmo di una partita con quattro persone. Gli accenti sono interpretazioni sintetiche. La somiglianza dei modelli dipende dalle foto fornite, in particolare per Sergio e Il custanchiolo. Il porto, il traghetto e la piazza includono adattamenti di scala e di percorso per il gioco.
