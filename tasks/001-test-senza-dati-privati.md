# TASK-001: prove che girano senza dati privati

Stato: **approvato da Leo il 30 dicembre 2026**. Assegnato a Test. Nessuna modifica all'app.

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

—
