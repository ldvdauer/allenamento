# TASK-005: la copia dell'app in pacchetti

Stato: **da approvare**. Assegnato a Dev, poi Test. Repository: `allenamento-backup`.

## Perché

GitHub non permette al lavoro giornaliero di copiare branch che contengono file in `.github/workflows/`. La PR #47 ne aggiunge uno: finché resta un branch fallisce solo la sua copia, ma una volta unita si fermerebbe anche quella di `main`. Visto il 2 gennaio 2027 nel primo lavoro dopo il task 003.

## Criteri

1. La copia riesce anche con file in `.github/workflows/`, in `main` e negli altri branch, senza token o chiavi in più.
2. Ogni pacchetto si verifica prima di salvarlo. Da soli, i pacchetti ricostruiscono l'originale: stessi commit su tutti i branch.
3. Si aggiunge e basta: nessun pacchetto si modifica o si cancella. Senza novità non si scrive nulla. Storia riscritta, branch cancellati o rinominati non perdono niente e non bloccano.
4. Un comando solo per il ripristino, `ripristina-app.sh`, descritto nel README.
5. I salvataggi dell'app che arrivano durante il lavoro non vanno persi, e il lavoro non tocca `allenamento-backup.json`.
6. Il lavoro gira davvero su GitHub, con la PR #47 aperta o unita.

## Piano

Al posto dei branch `app/*`, file `app/<data>-<commit>.bundle` su `main`: sono pacchetti standard di git. Il primo contiene tutta la storia, i successivi solo le novità, quindi restano piccoli. Il controllo dei dati non cambia. I branch `app/*` già copiati restano dove sono.

## Esito

—
