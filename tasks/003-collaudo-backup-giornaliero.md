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

—
