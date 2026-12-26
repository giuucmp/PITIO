# Piazza Brignone nel gioco

## Scala e orientamento

Un’unità corrisponde a un metro. Il riferimento locale è il centro del perimetro pedonale, circa 35,502935° N e 12,608760° E. Il lato corto misura circa 25,9 m e quello lungo 50,3 m. L’asse X aumenta verso nord-est, l’asse Z verso sud-est. Dal punto di partenza si guarda in direzione del monumento e del capolinea.

Il perimetro e gli ingombri di gioco sono definiti in `src/piazza-map.js`. Il disegno delle superfici, delle case e degli incroci è in `src/piazza.js`. I modelli del monumento, dell’arredo in marmo e delle piante si generano in Blender con `art/ambienti/piazza.py`. Il bus è in `art/ambienti/autobus.py`.

| Elemento | X locale in m | Z locale in m | Riferimento |
| --- | ---: | ---: | --- |
| Centro della vasca | 0,64 | −15,60 | Ortofoto e fotografia assiale |
| Centro della rosa dei venti | 0,52 | 6,52 | Ortofoto e fotografia assiale |
| Panche senza schienale, lato SO | −6,39 | −6,76 e 2,02 | Ortofoto |
| Panche senza schienale, lato NE | 7,56 | −17,83, −8,00 e 2,31 | Ortofoto |
| Sedute con schienale | −2,36 e 3,55 | −22,64 | Ortofoto e foto del capolinea |
| Palme principali | −7,18 e 8,46 | −23,77 | Foto e ortofoto |
| Capolinea, margine della strada | circa 0 | circa −25 | Ortofoto e mappa |
| Palina | 6,67 | −21,22 | Fotografia della fermata |
| Mezzeria del bus in sosta | −7,98 | −26,58 | Fotografia della fermata e segnaletica a terra |
| Via Vittorio Emanuele, asse | da 16,6 a 17,4 | longitudinale | Mappa |
| Imbocco di via Abramo Lincoln | −12,9 | −2,5 | Mappa |
| Imbocco di via Zanardelli | 16,9 | −1,5 | Mappa |
| Isolato affacciato su via Roma | da −12,9 a 12,9 | da 25,1 a 39,4 | Mappa |

Le cifre sono coordinate interne della scena. Le posizioni degli oggetti a terra hanno un’incertezza di alcuni decimetri. Le quote in altezza e le parti in ombra hanno incertezze maggiori.

## Fonti cartografiche

- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), dati Open Database License. [Area pedonale 264070105](https://www.openstreetmap.org/way/264070105), [via Vittorio Emanuele](https://www.openstreetmap.org/way/264463492), [strada davanti alla fermata](https://www.openstreetmap.org/way/187709705), [capolinea](https://www.openstreetmap.org/node/10942031307) e sagome visibili nella [zona](https://www.openstreetmap.org/#map=19/35.502935/12.608760).
- Regione Siciliana, SITR, [ortofoto AGEA 2019 a 20 cm](https://map.sitr.regione.sicilia.it/gis/rest/services/ortofoto/ortofoto_2019_20cm_sicilia/ImageServer). La [vista di dettaglio](https://map.sitr.regione.sicilia.it/gis/rest/services/ortofoto/ortofoto_2019_20cm_sicilia/ImageServer/exportImage?bbox=1403540,4232380,1403660,4232500&bboxSR=3857&imageSR=3857&size=1000,1000&format=jpg&f=image) consente di verificare le due fasce di porfido, il cerchio, il filare e gli arredi. Il servizio 2022 restituiva una scacchiera sulla zona.
- [Ortofoto regionale 2013](https://map.sitr.regione.sicilia.it/gis/rest/services/ortofoto/ortofoto_2013_25cm_sicilia/MapServer) e [Esri World Imagery, dettaglio a livello 19](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/206772/280506), controlli incrociati di planimetria. Non è stato possibile attribuire una data precisa alla ripresa Esri.

L’ortofoto è stata letta in coordinate Web Mercator e riportata a metri al suolo alla latitudine di Lampedusa. Per scostamenti locali E verso est e S verso sud, la trasformazione approssimata è X = 0,81 E − 0,586 S e Z = 0,586 E + 0,81 S. Il punto turistico pubblicato da Visit Lampedusa ricade nella zona della scultura, arretrata rispetto al centro della vasca.

## Altezze e profilo degli isolati

Abbiamo confrontato i volumi del [foglio 6359212 del SITR](https://map.sitr.regione.sicilia.it/gis/rest/services/ctn_2000/cart2000_dbtrs/MapServer/40) con le immagini del luogo. Il foglio appartiene al lotto 2 della [Carta Tecnica Numerica regionale 1∶2.000, edizione 2006/2007](https://www.sitr.regione.sicilia.it/geoportale/it/Metadata/Details/132). Per ciascuna [unità volumetrica civile](https://map.sitr.regione.sicilia.it/gis/rest/services/ctn_2000/cart2000_dbtrs/MapServer/30) l’altezza di riferimento è la differenza tra quota di gronda e quota del terreno. Abbiamo usato la [CTR 2013](https://map.sitr.regione.sicilia.it/gis/rest/services/ctr_10000/ctr_2013_dbtrs/MapServer/35) come ulteriore riscontro sulle sagome.

Le due basi cartografiche presentano uno scarto sistematico. Una traslazione locale di +1,5 m lungo entrambi gli assi della CTN lascia una distanza mediana di circa 46 cm sui venti spigoli confrontati con OpenStreetMap. Questa distanza misura l’accordo fra le carte. La precisione delle singole facciate dipende anche dalle foto e dalle semplificazioni del modello. Nella [scheda dei prospetti](prospetti.csv) sono distinti il valore della CTN, l’intervallo valutato per la scena piana e l’attendibilità. Le [letture fotografiche](controlli-fotografici.csv) documentano i punti alti e bassi dei fronti.

Il fabbricato bianco della fermata mostra due livelli nelle foto successive al rilievo. La sua quota deriva perciò dalla prospettiva. A sud-est i piani della casa grigia sono arretrati rispetto ai balconi e lasciano visibile la torre del Municipio. Il centro della torre è circa X 25,27 e Z 63,96. A sud-ovest abbiamo tenuto libero il cortile fra [via Abramo Lincoln](https://www.openstreetmap.org/way/187709712) e [via Roma](https://www.openstreetmap.org/way/264060712). I muretti, gli orti e i tetti oltre il cortile seguono l’ortofoto. Gli interni delle case, le vie laterali e il tratto oltre il capolinea restano fuori dall’area giocabile.

Il test `tests/piazza-edge.mjs` controlla il profilo urbano a 360° da 24 punti a quota 1,58 m con la geometria renderizzata in Edge. Per questo test vengono esclusi i passanti e l’autobus. Le nuove sagome cambiano la vista da via Lincoln e verso via Zanardelli senza alterare percorsi o contratti.

## Fonti fotografiche

- [Visit Lampedusa Today, Fontana Cascella](https://visit.lampedusa.today/fare/luoghi-dinteresse/fontana-cascella/). La [vista lungo l’asse](https://b2j4v4i4.delivery.rocketcdn.me/wp-content/uploads/2017/11/fontanacascella-2-1024x896.jpg) mostra la rosa dei venti, le panche e le facciate. La [vista di fianco](https://b2j4v4i4.delivery.rocketcdn.me/wp-content/uploads/2017/11/fontanacascella-3-1024x739.jpg) mostra i fabbricati di via Vittorio Emanuele, il segnale di senso vietato e il motorino.
- [Lampedusa Isola di Pace, Le statue in omaggio ai pescatori](https://www.isoladipace.it/place/le-statue-in-omaggio-ai-pescatori-di-lampedusa/). Il [fronte](https://www.isoladipace.it/wp-content/uploads/statue_4.jpg) guida la forma della vasca, i colori delle tre case dietro la fermata e le porte verdi della facciata NE. Il [retro](https://www.isoladipace.it/wp-content/uploads/statue_1.jpg) guida la modellazione delle curve, del portello, dei cipressi e della testata su via Lincoln.
- [VacanzeLampedusa, autobus sull’isola](https://www.vacanzelampedusa.it/blog/autobus-lampedusa-linee-orari-e-prezzi-per-visitare-lisola-in-liberta), [foto della banchina](https://www.vacanzelampedusa.it/uploaded/uIkQFvLsW1mJ.jpg). Orientamento del mezzo, livrea, cartello, dissuasori e sedute posteriori.
- [B&B del Centro Lampedusa](https://www.bbdelcentrolampedusa.it/), [scatto serale](https://www.bbdelcentrolampedusa.it/assets/images/b2a085ee-6bd8-4e05-b9a8-d4ed4839b7cf.jpeg), per il muro basso, le aperture e gli apparecchi di illuminazione.
- [Un’anima in viaggio](https://www.unanimainviaggio.it/le-spiagge-di-lampedusa-e-il-resto-non-perdere/), [scatto del 2021](https://www.unanimainviaggio.it/wp-content/uploads/2021/11/20210722_191008-Medium.jpg), per il profilo della scultura sul lato del capolinea.
- [Lampedusa Artigianato](https://www.tripadvisor.it/Attraction_Review-g262047-d12849020-Reviews-Lampedusa_Artigianato-Lampedusa_Islands_of_Sicily_Sicily.html) indica il laboratorio davanti al capolinea. La dicitura sul prospetto è generica.

Le fotografie e le mappe sono state consultate come riferimento. Il pacchetto del gioco contiene geometrie e texture realizzate per questa scena.

## Adattamenti di gioco

Le fonti mostrano anni e orari diversi. La scena rappresenta il mattino. Il bus arancione è alla fermata allo sbarco. Parte dopo 84 secondi di mercato e rientra al quinto minuto con la manovra in retromarcia. Il percorso e le portiere sono animati in `src/bus.js`. I tempi seguono il minigioco. Sfiati e rumore del motore seguono il punto di ascolto. Il test `tests/bus.test.js` campiona la carrozzeria, le ruote, le porte e gli ostacoli a 60 passi per secondo nella fase di manovra. Le facciate meno visibili, il numero esatto di infissi e dissuasori, le tonalità, le auto, le piante e i corpi di fabbrica lontani sono stime stilizzate. Targa e scritte del bus sono illustrative. Il bordo basso intorno alla vasca è ridotto a pochi centimetri per evitare un dislivello sulle animazioni a piedi. La vasca è rappresentata senza zampilli, come nelle fotografie. La posizione dei clienti, dei nascondigli e delle ronde è una scelta di gioco. Le strade esterne restano scenografia.

## Come sono state ricavate le viste

In `art/piazza/posa.py` sono annotate le corrispondenze tra pixel della fotografia e punti 3D. La stima ai minimi quadrati ricava posizione dell’osservatore, orientamento e campo verticale con un peso ridotto per i punti incerti. Per ripetere il calcolo servono NumPy e SciPy. Le immagini esterne non servono al programma. Le pose finali in `src/piazza-views.js` hanno qualche correzione manuale per compensare lente, cornice CRT, foglie e altezza del punto di vista. Il gioco usa queste pose nell’album dei risultati.

| Veduta | Posizione X, Y, Z in metri | Campo verticale | Riferimento |
| --- | --- | --- | --- |
| Fontana | −7,22 / 1,40 / −4,11 | 46,31° | Lampedusa Isola di Pace, fronte |
| Rosa | 0,51 / 0,51 / 8,07 | 52,73° | Visit Lampedusa Today, asse |
| Capolinea | 9,24 / 1,28 / −26,91 | 61° | VacanzeLampedusa, bus |
| Retro | 4,83 / 1,27 / −21,52 | 46,67° | Lampedusa Isola di Pace, retro |
| Orologio | −5,47 / 1,33 / −19,77 | 44,24° | Visit Lampedusa Today, fianco |

La rosa ha otto punte bicolori in una cornice circolare distinta dalla fascia di pietra che attraversa la piazza. L’intarsio è in `src/intarsio.js`. La venatura è generata all’ingresso nella scena, con grana a più scale e riflesso radente. Si distinguono i blocchetti in diagonale della fermata e il porfido dei corridoi ai lati della vasca. La scultura ha due calotte, una prua scolpita e il portello posteriore. Le due palme condividono un modello Blender da 39 fronde. Sul lato strada le punte si alzano per lasciare libero il passaggio dell’autobus. La facciata di via Lincoln segue l’alternanza di corpi a un piano e due piani visibile dietro il monumento.

## Riproduzione delle viste

Dal progetto, con le dipendenze già presenti e il server Vite sulla porta 5194, lo script avvia solo Microsoft Edge in modalità headless.

```sh
python3 art/piazza/posa.py
node art/ambienti/prove.mjs /tmp/riscontri-piazza riscontro,riscontro-retro 1152 648
node art/ambienti/prove.mjs /tmp/riscontri-piazza cartolina-rosa 1024 896
node art/ambienti/prove.mjs /tmp/riscontri-piazza cartolina-bus 960 640
node art/ambienti/prove.mjs /tmp/piazza-giocata piazza,fontana,capolinea,viaRoma,viale,cipressi 390 844
node art/ambienti/prove.mjs /tmp/riscontri-piazza riscontro-orologio 1024 739
node tests/piazza-edge.mjs /tmp/riscontri-orizzonte
node tests/postcards.mjs
```

Le cinque viste di riscontro isolano la scenografia nel renderer del gioco. Le inquadrature di gioco mantengono il gruppo, i passanti e gli elementi interattivi in 3D. I comandi touch sono esclusi da questo test grafico. La prova delle cartoline attraversa il menu dei risultati e scarica i sei PNG dal motore di gioco con la loro cornice, la luce fotografica e il punteggio.

L’incertezza cresce sulle quote, in prospettiva e dietro gli alberi. Non disponiamo di un rilievo della piazza in tutte le direzioni. I colori sono adattati alla resa da console e la vegetazione cambia fra le fotografie. Il confronto non costituisce una certificazione metrica di identità.

## Scena Blender completa

Apri [Piazza-Brignone.blend](Piazza-Brignone.blend) in Blender 5.2. Una unità corrisponde a un metro. In Blender, X coincide con X nel gioco, Y con −Z e Z con la quota. La scena riunisce piazza, fermata, monumento, verde, arredi, veicoli e isolati. Contiene 309 mesh e 13 immagini incorporate. I materiali con colori ai vertici e le mappe diffuse provengono dal gioco. Le collezioni raggruppano le parti per lato o funzione. Gli elementi di una casa con più materiali condividono un genitore. Muovere insieme anche le insegne e i particolari del relativo settore quando si sposta un’intera facciata.

I contrassegni ai fotogrammi 1, 61, 121, 181 e 241 cambiano la camera. Il formato di ciascuna foto di riferimento è nelle proprietà della camera. Il render predefinito è 16∶9, con l’angolo di campo verticale conservato. Il file usa Cycles, un sole e un cielo graduato. L’animazione dei passeggeri e del bus, il CRT, il suono e le risposte degli abitanti sono nel motore del gioco.

Per ricostruire il file, avvia Vite sulla porta 5194, poi esegui da un altro terminale nella radice del progetto.

```sh
piazza=$(mktemp -d)
node art/piazza/esporta.mjs "$piazza"
blender -b --factory-startup --python-exit-code 1 -t 4 -P art/piazza/quartiere.py -- "$piazza"
```

Gli intermedi sono locali. Lo script di esportazione usa Microsoft Edge per suddividere le stesse geometrie prima dell’unione ottimizzata per il telefono. Il modello risultante è una copia modificabile della scena. Le modifiche al file non si propagano automaticamente al gioco. Per aggiornare il livello bisogna intervenire sui generatori della scena o sulle risorse Blender di `art/ambienti`.

Con Vite attivo, `node art/piazza/ripresa.mjs /tmp/visita-piazza` realizza il filmato di 67 secondi con Edge, Web Audio e FFmpeg. Le inquadrature distano fra loro nel tempo per mostrare in un minuto la partenza e il ritorno del bus. Nella partita i tempi seguono il cronometro del mercato.
