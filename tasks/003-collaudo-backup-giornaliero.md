# TASK-003: collaudo del backup giornaliero

Stato: **approvato da Leo il 2 gennaio 2027** ("anche il lavoro in allenamento-backup deve seguire lo stesso flusso"). Assegnato a Test. Repository: `allenamento-backup`.

## Perché

Il backup giornaliero è stato scritto e provato dall'orchestratore, senza Dev e senza un collaudo indipendente. Le prove erano usa e getta.

## Criteri

1. La copia dell'app coincide con l'originale: stesso commit su `app/main`, compresi i branch non ancora uniti.
2. Nessuna copia si perde: con storia riscritta, branch cancellato o originale vuoto o irraggiungibile, ciò che era copiato resta. Una ripetizione senza novità non scrive nulla.
3. Il controllo dei dati fallisce con un file illeggibile, con un file non valido e dopo 7 giorni, e passa negli altri casi. Un fallimento della copia non impedisce il controllo dei dati, e viceversa.
4. Il lavoro non tocca `allenamento-backup.json` e convive con l'app che salva nello stesso momento.
5. Il ripristino descritto nel README funziona: app riscaricata da `app/main` e avviata; dati reimportati nell'app con le registrazioni identiche.
6. Le prove restano nel repository, in `test/`, ripetibili con un comando, e non usano dati di Leo.

## Esito

### Test, 2 gennaio 2027

**Il backup funziona nei casi di tutti i giorni; il criterio 3 è superato solo in parte**, quindi per regola la consegna si ferma. La correzione è di una riga e il caso è improbabile: decide l'orchestratore.

1. **Superato nei casi normali.** Nell'unico lavoro girato su GitHub (avviato a mano) `app/main` e i 2 branch non uniti coincidono con l'originale di quel momento. Una prova a secco con l'originale di oggi copia anche il branch aperto dopo. Eccezioni: difetti 2 e 3.
2. **Superato.** Storia riscritta, branch cancellato o ricreato, `main` riportato indietro, originale vuoto, senza `main` o irraggiungibile: niente si perde. Una ripetizione senza novità non scrive nulla.
3. **Superato in parte.** Fallisce con un file troncato, vuoto, non JSON o senza registrazioni, e da 7 giorni esatti; passa a 6 giorni e 23 ore. Copia e controllo sono indipendenti. Restano i difetti 1 e 4.
4. **Superato.** 12 salvataggi durante la copia: tutti arrivati, l'ultimo intatto. Il lavoro non scrive mai sul branch dei dati.
5. **Superato.** App riscaricata da `app/main`, avviata dalla sua cartella `docs/`, 58 test unitari su 58. Con il file vero, in locale: 33 giornate e 16 test identici dopo il riavvio, sia da file sia da GitHub (rete simulata).
6. **Superato.** `test/prova.sh` nel repository del backup: 46 controlli superati, 0 falliti, 5 stampati come "DIFETTO NOTO". Solo repository finti e dati inventati. Cinque rotture apposta degli script, tutte scoperte.

### Difetti (ognuno riprodotto più volte)

1. **Il controllo accetta un file che l'app non sa ripristinare** (è ciò che manca al criterio 3). Passi: backup senza `tests` o senza `exercises`. Atteso: errore. Ottenuto: passa, ma l'app lo rifiuta come non valido. `controlla-dati.sh:8`; la regola dell'app è `validState` in `src/core.js`.
2. **Medio. Un branch che non si può copiare blocca anche `main`.** Passi: copiato il branch `x`, nell'originale si cancella `x` e si crea `x/y`. Atteso: `main` si copia lo stesso. Ottenuto: il lavoro fallisce su `x/y` e si ferma; i branch dopo, in ordine alfabetico, non si copiano più, `main` compreso. L'errore si ripete ogni giorno. `copia-app.sh:14-28`.
3. **Medio. Se la storia di `main` viene riscritta, `app/main` resta vecchio per sempre** e il lavoro risulta riuscito, con un solo avviso nel log. Le versioni nuove sono in `app-riscritta/main/…`, ma il README fa ripristinare da `app/main`. `copia-app.sh:20-24`.
4. **Medio. Se il file dei dati sparisce, il controllo passa** con l'avviso "non ha ancora salvato". Passi: file salvato, poi cancellato dal branch. Atteso: errore. `controlla-dati.sh:7`.
5. **Lieve. Possibile falso allarme.** L'app carica solo se c'è qualcosa di nuovo (`src/app.js:243`): dopo 7 giorni senza modifiche arriva l'errore, ogni giorno, anche se tutto funziona. Visto nel codice, non riprodotto con l'app.

### Non verificato

- L'avvio programmato: finora c'è stato un solo lavoro, a mano, quando i dati non erano ancora arrivati. Il controllo su GitHub non ha mai visto il file vero.
- L'email di errore. GitHub la manda a chi ha scritto il workflow per ultimo, e quel commit non è firmato con l'indirizzo di Leo: va provata.
- Un file in `.github/workflows/` nel repository dell'app: il token del lavoro potrebbe non avere il permesso di copiarlo, e si ricadrebbe nel difetto 2. Oggi non ce ne sono.
- Il ripristino da GitHub con un token vero e su iPhone; la pubblicazione di `docs/` con GitHub Pages.

### Suggerimenti

- Copiare `main` per primo, e gli altri branch anche se uno fallisce, segnalando l'errore alla fine.
- Le PR non sono nel backup, ma `PROGETTO.md` rimanda a loro per la storia delle decisioni.

### Orchestratore, 2 gennaio 2027: correzioni assegnate a Dev

- **Difetto 1:** il controllo usa le stesse regole di `validState` dell'app.
- **Difetto 2:** `main` si copia per primo; un branch che fallisce non ferma gli altri, e il lavoro fallisce alla fine elencandoli.
- **Difetto 3:** quando arriva una versione riscritta mai vista, la copia si salva e il lavoro fallisce, così arriva l'avviso. Il README spiega da quale branch ripristinare.
- **Difetto 4:** se il file dei dati c'è stato e ora manca, errore.
- **Difetto 5:** resta. Leo ha scelto l'avviso a 7 giorni sapendo che può scattare durante una pausa.

### Dev, 2 gennaio 2027: difetti 1-4

In `allenamento-backup`, branch `collaudo-003`. Il workflow non cambia.

- **1:** `controlla-dati.sh` applica le regole di `validState`. Confrontate con l'app su 17 file inventati, validi e rotti: stesso esito. Il campo `v` non si controlla più, perché l'app non lo chiede. Il file vero passa.
- **2:** `copia-app.sh` copia `main` per primo, prosegue dopo un errore e alla fine fallisce con l'elenco. Un `x/y` che si scontra con una vecchia copia `x` resta non copiato, e l'errore torna ogni giorno finché quel branch esiste.
- **3:** una versione riscritta mai vista si salva in `app-riscritta/` e fa fallire il lavoro, una volta per versione. Vale per ogni branch, non solo `main`. Il README dice da quale branch ripristinare.
- **4:** file dei dati presente nella cronologia ma assente ora: errore.

`test/prova.sh`: 51 controlli superati, 0 falliti. I 5 "DIFETTO NOTO" risultano risolti: Test può farne controlli normali.

**Non verificato:** il lavoro su GitHub con gli script nuovi e l'email di errore.

### Test, 2 gennaio 2027: ricontrollo delle correzioni

**Consegna superata.** I difetti 1-4 sono corretti e il criterio 3 ora è superato per intero. Nessuna regressione trovata.

`test/prova.sh`: 61 controlli superati, 0 falliti, 0 prove saltate, 0 difetti noti. I cinque "DIFETTO NOTO" sono controlli normali. Aggiunti:

- **Dati:** controllo e app danno lo stesso verdetto su 24 varianti del file, valide e rotte.
- **Copia:** `main` per primo; un errore su `main` o su un altro branch non ferma gli altri, e `main` si recupera al giro dopo; una versione riscritta dà errore una volta sola.
- **Mai forzare, mai cancellare:** ricerca nei comandi di script e workflow, più una spia che in tutte le prove annota i push che riscrivono o cancellano un branch. Nessuno.

Cinque rotture apposta degli script corretti, tutte scoperte.

**Da sapere:** in un clone senza storia il controllo vede la data dell'ultimo commit qualsiasi e non si accorge di un file sparito. Il workflow scarica tutta la storia, e ora una prova lo pretende.

**Non verificato:** il lavoro su GitHub con gli script nuovi, l'avvio programmato e l'email di errore.
