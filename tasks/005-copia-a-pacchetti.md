# TASK-005: la copia dell'app in pacchetti

Stato: **approvato da Leo il 2 gennaio 2027**. Assegnato a Dev, poi Test. Repository: `allenamento-backup`.

## Perché

GitHub non permette al lavoro giornaliero di copiare branch che contengono file in `.github/workflows/`. La PR #47 ne aggiunge uno: finché resta un branch fallisce solo la sua copia, ma una volta unita si fermerebbe anche quella di `main`. Visto il 2 gennaio 2027 nel primo lavoro dopo il task 003.

## Criteri

1. La copia riesce anche con file in `.github/workflows/`, in `main` e negli altri branch, senza token o chiavi in più.
2. Ogni pacchetto si verifica prima di salvarlo. Da solo, ogni pacchetto ricostruisce l'originale di quel giorno: stessi commit su tutti i branch.
3. Si aggiunge e basta: nessun pacchetto si modifica o si cancella. Senza novità non si scrive nulla. Storia riscritta, branch cancellati o rinominati non perdono niente e non bloccano.
4. Il ripristino è un comando solo, `git clone` del pacchetto, descritto nel README.
5. I salvataggi dell'app che arrivano durante il lavoro non vanno persi, e il lavoro non tocca `allenamento-backup.json`.
6. Il lavoro gira davvero su GitHub, con la PR #47 aperta o unita.

## Piano

Al posto dei branch `app/*`, file `app/<data>-<commit di main>.bundle` su `main`: sono pacchetti standard di git. Ognuno contiene tutti i branch con tutta la storia, quindi per ripristinare ne basta uno qualsiasi. Misurato: 748 KB l'uno, circa 200 MB l'anno con una novità quasi ogni giorno lavorativo. Il confronto con l'ultimo pacchetto dice se c'è qualcosa di nuovo. Il controllo dei dati non cambia. I branch `app/*` già copiati restano dove sono.

Cambiato dall'orchestratore dopo l'approvazione, per semplificare: la prima versione aveva pacchetti con le sole novità, da ricomporre in ordine.

## Esito

—
