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

### Dev, 2 gennaio 2027

In `allenamento-backup`, branch `pacchetti-005`: `copia-app.sh` riscritto, identità git in `backup.yml`, README aggiornato. Il controllo dei dati non cambia.

- **Verifica:** prima del commit il pacchetto si clona e i suoi branch si confrontano con l'originale, commit per commit.
- **Novità:** confronto con l'ultimo pacchetto aggiunto secondo la storia di git. Se nello stesso giorno cambia solo un altro branch, il nome finisce in `-2`, `-3`.
- **Salvataggi dell'app:** se il push è respinto, il commit del pacchetto si rimette dopo quello dell'app e si riprova, cinque volte in tutto. Poi errore.
- **Branch:** si salva su quello da cui gira il lavoro, `main` ogni giorno. Avviato da `pacchetti-005`, non scrive su `main`.

Provato con repository finti: file in `.github/workflows/` in `main` e in un branch, storia riscritta, `x` rinominato `x/y`, due salvataggi durante il push, originale vuoto o irraggiungibile, push sempre respinto, nome già occupato. Tutto come previsto. Provato anche con l'app vera, in una destinazione finta: `git clone` del pacchetto apre `main`.

**Scostamento:** un pacchetto pesa 1 MB, non 748 KB: con il ritmo del piano sono circa 270 MB l'anno.

**Per Test:** `test/prova.sh` dà 27 falliti su 56, perché molti controlli cercano i branch `app/*`: vanno riscritti.

**Non verificato:** il lavoro su GitHub (criterio 6).

### Test, 2 gennaio 2027

**Consegna superata, 6 criteri su 6.** Un solo difetto, lieve.

1. **Superato.** Copia riuscita con file in `.github/workflows/` in `main` e in un branch, su una destinazione finta che li rifiuta come GitHub. Nessun token in più.
2. **Superato.** Ogni pacchetto, da solo, ricostruisce tutti i branch sugli stessi commit. Un pacchetto troncato o senza un branch non si salva e il lavoro fallisce.
3. **Superato.** Storia riscritta, branch cancellati o rinominati da `x` a `x/y`: niente si perde e niente si blocca. I pacchetti di prima restano identici; senza novità non si scrive nulla, neanche dopo una PR unita.
4. **Superato.** Dal pacchetto vero, scaricato da GitHub: `git clone`, `npm ci`, 58 test su 58. L'app si avvia e reimporta il backup vero, in locale, con 33 giornate e 16 test identici.
5. **Superato.** 14 salvataggi, 2 prima del push e 12 durante la copia: tutti nella storia, l'ultimo intatto. Il file dei dati non viene mai toccato.
6. **Superato con la PR #47 aperta.** Lavoro 53318511547 su GitHub: riuscito, un pacchetto salvato. I suoi 49 branch coincidono con l'originale; uno solo è andato avanti di un commit dopo la copia.

Altri casi provati: push sempre respinto (errore, destinazione invariata, pacchetto completo al giro dopo); ultimo pacchetto rimosso o illeggibile (se ne fa un altro); dati di 8 giorni fa con un pacchetto di oggi (il controllo fallisce comunque: i pacchetti non ringiovaniscono i dati).

`test/prova.sh`, riscritto per i pacchetti: 68 controlli superati, 0 falliti, 1 "DIFETTO NOTO". Otto rotture apposta di script e workflow, tutte scoperte. Una spia controlla in ogni prova che la copia aggiunga soltanto pacchetti.

**Lieve: un pacchetto rovinato può passare per buono.** Passi: accorciare di qualche byte l'ultimo pacchetto e rilanciare senza novità nell'app. Atteso: pacchetto nuovo. Ottenuto: "Nessuna novità", finché l'app non cambia. Si confronta solo l'intestazione: `copia-app.sh:21`. Può succedere solo se qualcuno modifica il file a mano, e la versione buona resta nella cronologia.

**Non verificato:** il lavoro da `main` e quello programmato; il caso con la PR #47 unita, provato solo in locale; l'email di errore; un salvataggio dell'app nell'istante esatto del push su GitHub. Ora i due scrivono sullo stesso branch: GitHub potrebbe respingere quello dell'app, che in quel caso mostra l'errore e riprova più tardi.
