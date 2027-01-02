# Allenamento

Chi riprende il progetto, persona o agente, parte da qui. Regole di lavoro: `AGENTS.md`. Architettura e dati: `README.md`. Che cosa fa l'app, per chi la usa: `GUIDE.md`.

## Stato

- **Ora:** app in uso quotidiano da Leo, versione in `docs/version.json`. Ultima consegna: mezzi chili interi nel timer (task 002, 1 gennaio 2027)
- **Fase:** funzioni congelate. Si lavora su aspetto, comodità d'uso e difetti; una funzione nuova solo se la chiede Leo
- **Prossimo passo:** nessun task aperto; si parte dalla prossima richiesta di Leo
- **App:** https://ldvdauer.github.io/allenamento/

## Concept

1. **Personale, ma indipendente.** Nasce per Leo; il suo programma è solo un caso d'uso importato da file. Le funzioni non si pensano attorno al suo programma.
2. **Il giorno è l'unità.** "Sessione" è solo il nome di una giornata. Niente sessione da avviare: ogni esercizio di oggi ha il suo ▶.
3. **Registrare costa poco.** Il timer precompila, Leo conferma.
4. **I dati restano suoi.** Solo sul dispositivo, con backup su un repository privato o su file. Nessun account, nessun server.

## Decisioni

### Aspetto
- Stile iOS 26 con i colori di Leo: tema scuro, accento verde `#3df27c`. Interfaccia solo in inglese, niente "…" nei bottoni.
- Colori delle categorie scelti da Leo, anche se alcune coppie sono vicine: Fingers blu, Strength magenta, Power endurance viola, Endurance verde acqua, Technique rosa, Conditioning marrone, Mobility ocra, Other grigio. Accanto all'esercizio solo il colore, nessuna etichetta.
- Chip dei parametri sotto il nome e nel timer: tacca viola, presa blu, una mano arancione, superficie.
- Simboli delle superfici: MoonBoard M gialla, Kilter K verde, Kilter Homewall K fucsia-viola, Tension T legno, Gym presa viola, Campus Board tre listelli corallo, Rock e Lead montagna. Le superfici create si riconoscono dal nome.
- Navigazione da app iOS: tab, segmented e giorno del calendario non aggiungono passi indietro, le schermate di dettaglio sì.
- Calendario: un pallino per categoria, cerchietto = prevista, pieno = fatta, massimo tre e poi "+".
- Fogli che si chiudono con uno swipe; con modifiche non salvate chiedono Save / Discard / Keep editing. Swipe a sinistra su un esercizio per Move e Remove, con Undo.

### Esercizi e programmi
- Categorie = qualità allenate. Fingers è tutto ciò che è trave o lift. Il riscaldamento è dato per scontato: non è una categoria e non sta nei programmi.
- Un esercizio standard si mostra con il nome della libreria; niente parentesi e niente "A or B" nei nomi. I parametri stanno nel singolo giorno, non nell'esercizio.
- Esercizi creati da Leo nella loro categoria, senza segni particolari.
- Presa, tacca e mani sono parametri, non esercizi separati. Pull-ups è uno solo: la zavorra è un carico. Campus-3 Moves Max è distinto da Campus board, con storico separato.
- L/R: una serie = L + cambio lato + R, recupero dopo entrambi.
- Programmi in YAML, primo giorno libero. Due programmi si sovrappongono solo se hanno esercizi nella stessa data; il nuovo copre il suo periodo e poi l'altro riprende.
- Eliminare un programma non tocca mai le giornate registrate.

### Timer
- Deve sentirsi sempre se il volume non è a zero: di default abbassa la musica ("duck").
- Pause grande nei passi a tempo, Done grande in quelli a ripetizioni.
- Una riga per serie, una card per serie se L/R; reps e kg modificati valgono anche per le serie successive. Il campus si conta a ripetizioni, senza gradi.

### Registrazioni e analisi
- **Il registrato sostituisce il previsto ovunque**; in Analytics "Planned" resta il previsto, perché è il termine di confronto.
- Minuti calcolati dal timer; senza timer si propongono i previsti, mai 0.
- Kg calcolati dalla % del massimale. Nelle sospensioni la % è sul carico totale, con il peso corporeo preso da More → Profile, e si mostra il peso da aggiungere.
- Il grado massimo è un massimale: record di sempre per superficie. Blocchi in scala Font, vie in scala francese.

### Scartati, da non riproporre
Voto della giornata, proposta automatica del carico, riquadro Consistency, grado massimo settimanale, categoria Warm-up, due sedute nello stesso giorno, scheda progetto, formato .blokplan, legenda dei pallini, checklist e stati Possible/Dropped dei viaggi, swipe completo per eliminare, gesto "indietro" fatto da noi (lo fa già iOS), loghi veri delle board, audio in background per la schermata di blocco.

### Rimandati
- **Backup per altri utenti** (2 gennaio 2027): non si può chiedere a tutti un repository e un token. Per ora usano il file su iCloud. Se l'app verrà usata davvero da altri: codice di recupero, dati cifrati sul telefono e un piccolo server che conserva un file per utente, senza account. Un database solo per più dispositivi con lo stesso account o per dati condivisi.

Circuiti e superset, modelli di sessione, critical force e Tindeq, elenco delle vie con esito, chip nella vista Week, scala V, più profili, app nativa.

## Backup di Leo

Repository privato `ldvdauer/allenamento-backup`, dal 2 gennaio 2027: l'app ci salva i dati dopo ogni modifica, un lavoro giornaliero ci copia questo repository (pacchetti git in `app/`, perché GitHub vieta di copiare i branch con i file dei workflow) e avvisa se i dati non arrivano da 7 giorni. Ripristino: README di quel repository. Collaudato nei task 003 e 005; prove ripetibili con `test/prova.sh`. Non verificata l'email di errore. Le PR di questo repository non sono nel backup.

## Limiti noti

- iOS: niente timer a schermo spento né backup ad app chiusa. Togliere l'app dalla Home cancella i dati.
- Durante una transizione tra schermate (0,2–0,4 s) un tocco va perso.
- La categoria di un esercizio standard è fissa.
- Il ▶ c'è solo nella giornata di oggi.
- Il repository è pubblico: un programma vero di Leo, tolto il 1 gennaio 2027, resta nella storia di git.
- Un programma tagliato da una versione precedente alla PR #40 non riprende da solo: va eliminato e reimportato.

## Aperte

- Difetto lieve: nel timer, nelle righe con i pallini delle serie raggruppate più reps e kg, "102.5" si legge tagliato (`tasks/002-mezzi-chili-nel-timer.md`).
- Non verificati su iPhone: kg con mezzo chilo nel timer L/R, correzioni della PR #41 (fascia della barra di stato, scorrimento della tabella nel timer), switch nativi, sfocatura della barra, swipe dal bordo, audio con app di musica diverse da Spotify.

## Storia

Le decisioni nascono dall'uso: le PR spiegano ogni cambiamento con richiesta, modifiche e test. Fino alla #41 il lavoro è stato fatto direttamente in chat; dalla #42 segue `AGENTS.md` e `tasks/`; dal 2 gennaio 2027 `npm run check` gira su ogni PR (`tasks/004-controlli-sulle-pr.md`).
