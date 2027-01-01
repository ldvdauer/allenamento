# TASK-002: mezzi chili interi nel timer

Stato: **approvato da Leo il 1 gennaio 2027**. Assegnato a Dev, poi collaudo di Test.

## Perché

Trovato da Test nel task 001. Su schermi larghi 375 px o meno, nella tabella del timer degli esercizi L/R "13.5" si legge "13.". Il valore salvato è giusto, ma chi si allena legge il carico sbagliato. Da 390 px in su si legge intero.

## Criteri

1. A 320, 375 e 390 px un carico con mezzo chilo fino a tre cifre ("102.5") si legge intero, nelle righe normali e nelle card L/R.
2. Nessuno scorrimento orizzontale; aree toccabili di almeno 44 pt; testo di almeno 12 px.
3. A 390 px l'aspetto non cambia in modo visibile.
4. In `test/ui-audit.mjs` il difetto noto torna un controllo normale (lo fa Test) e passa.

5. `Karma - Fase 1.yaml` non è più nel repository e il test che lo usava gira sui dati inventati, con le stesse asserzioni (lo fa Test).

## Piano

Dare più spazio al numero dei kg in `src/style.css` (regole della tabella, circa riga 402), prendendolo dai margini della riga sugli schermi stretti. Se non basta, ridurre un poco il carattere del solo numero, mai sotto 12 px.

## Esito

—
