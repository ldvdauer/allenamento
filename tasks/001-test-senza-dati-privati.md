# TASK-001: prove che girano senza dati privati

Stato: **approvato da Leo il 30 dicembre 2026**, svolto da Test il 1° gennaio 2027, in attesa dell'orchestratore. Nessuna modifica all'app.

## Perché

Quattro prove nel browser su sei dipendono da file personali in `private/`, che non possono stare in un repository pubblico. Un agente che parte da un clone pulito le salta e non può collaudare. La più ampia, `test/e2e.mjs`, non gira più nemmeno qui: il file del programma che usava è andato perso.

## Criteri

1. In un clone pulito, dopo `npm ci` e `npm run build`, `npm run test:browser` esegue tutte e sei le prove: nessuna saltata.
2. I dati di prova sono inventati e stanno in `test/`. Nessun valore viene dai backup di Leo.
3. I dati inventati coprono i casi che le prove già controllano: programma in corso con giornate registrate, L/R, serie raggruppate, carichi in % di un massimale, chip di presa e superficie, gradi in blocco e in via, uno stato di una versione vecchia da migrare.
4. Le prove restano severe: rompendo l'app apposta in almeno tre punti (chip, tabella del timer, eliminazione di un programma), quelle giuste falliscono.
5. Se in `private/` c'è un backup, una prova in più lo apre, visita tutte le schermate e controlla che le registrazioni non cambino.

## Piano

1. `test/fixtures/`: un programma YAML e uno stato salvato, scritti a mano da uno script leggibile.
2. Portare su questi dati `ui-audit`, `e2e-gestures` ed `e2e-real`, un file alla volta, con le stesse asserzioni.
3. Rimettere in funzione `e2e.mjs` sul programma di prova. Le asserzioni legate al vecchio programma si riscrivono; quelle superate si tolgono, elencandole qui sotto.
4. Prova sul backup privato, separata e facoltativa.

## Esito

Cinque criteri su cinque superati. Trovato un difetto dell'app, non corretto.

1. **Superato.** Clone pulito senza `private/`, `npm ci`, `npm run build`, `npm run test:browser`: 6 prove superate, 0 fallite, 0 saltate. Controlli: e2e 198, e2e-real 18, e2e-import 21, e2e-timer-scroll 12, e2e-gestures 34, ui-audit 79. Più 1 difetto noto, stampato a parte.
2. **Superato.** Dati in `test/fixtures/`: `programma.yaml` e `stato.mjs`. Confronto automatico con i backup: nessuna coincidenza in massimali, kg, percentuali, gradi con data, profilo, note, titoli e viaggi. In comune restano i nomi della libreria, la nota predefinita dei test e la superficie "Kilter HW", che era già nelle prove e serve al controllo del suo simbolo.
3. **Superato.** Lo stato esiste nella forma di oggi (v21), in quella di novembre (v16) e in una v7 senza viaggi. Gradi in blocco e in via compresi.
4. **Superato.** Nove rotture, una alla volta, in copie fuori dal repository:

| Rottura | Prove fallite |
|---|---|
| Chip della tacca tolto | ui-audit |
| Tabella del timer: le modifiche non passano alle serie dopo | e2e, ui-audit |
| Tabella del timer più larga della riga | ui-audit |
| Eliminare un programma perde le giornate registrate | e2e-real |
| Eliminare un programma cancella le registrazioni | e2e-real |
| Eliminare un programma non fa riprendere quello in pausa | e2e-import |
| Migrazione v17 tolta | e2e |
| Una migrazione cambia i kg registrati | e2e, e2e-real, ui-audit, backup-privato |
| Kg del timer con carattere più grande | ui-audit |

5. **Superato.** `test/backup-privato.mjs` su 5 backup (v7, v16, v20, v21, v21): 15 controlli. Registrazioni e test identici dopo apertura, visita delle schermate, salvataggio e riapertura. Dalle versioni vecchie cambiano solo nome e chiave di alcuni esercizi, per le migrazioni. In uscita niente valori. Senza backup la prova è segnata "facoltativa, non eseguita".

### Difetti dell'app

- **Medio. Nel timer i mezzi chili si leggono tagliati: "13.5" diventa "13.".** Passi: schermo largo 375 px, esercizio L/R con ripetizioni e kg (Overhead press), ultimo carico registrato 13,5 kg, ▶. Atteso: "13.5" intero. Ottenuto: "13." (36 px di testo in 29; a 320 px 32 in 20). A 390 px si legge. Il valore salvato è giusto. `src/style.css:402-404`. In `ui-audit.mjs` è un "DIFETTO NOTO": non conta come superato e non blocca; corretta l'app, si toglie `NOTI`.

### Asserzioni di `e2e.mjs`

- Tolte: nessuna.
- Riscritta perché superata: "Replace: il vecchio programma finisce oggi". Dalla PR #40 il vecchio riprende dopo il nuovo. Ora sono due controlli, "Use the new one" e "Replace the current one for good".
- Adattati ai dati nuovi: titolo del programma, kg, percentuali, nota, nomi dei progetti.

### Non verificato

- iPhone vero: tutto è provato in Chrome, compreso il difetto.
- `e2e-import.mjs` non è stato toccato: genera i suoi dati, ma titoli e date ricreano un caso reale, come dice la sua intestazione.

### Suggerimenti

- `Karma - Fase 1.yaml`, un programma vero nel repository pubblico, ora serve solo a `test/core.test.js:460`: portando quel test su `programma.yaml` si può togliere (resta nella storia di git).
- `README.md` e `PROGETTO.md` dicono ancora che le prove richiedono `private/`: da aggiornare.
