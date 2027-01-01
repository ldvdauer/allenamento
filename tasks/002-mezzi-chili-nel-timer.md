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

### Dev, 1 gennaio 2027 (criteri 1-3)

**Che cosa è cambiato.** In `src/style.css` lo spazio va prima ai kg: quando manca, si stringe lo stepper delle reps, fino a due cifre. Sotto i 390 px la tabella si allarga verso i bordi (a 375 px da 18 a 10 px per lato, a 320 px 8 px). A 320 px i numeri di reps e kg scendono da 16 a 15 px.

Spazio per il numero dei kg, in px. Tra parentesi la larghezza di "102.5"; "13.5" ne chiede 36 a 18 px di carattere.

| Schermo | L/R prima | L/R dopo | Righe normali prima | Righe normali dopo |
|---|---|---|---|---|
| 320 | 20 (43) | 44 (41) | 30 (43) | 52 (41) |
| 375 | 28 (49) | 52 (49) | 44 (49) | 52 (49) |
| 390 | 36 (49) | 52 (49) | 44 (49) | 52 (49) |

A tutte e tre le larghezze, nella tabella del timer: nessuno scorrimento orizzontale, pulsanti −/+ 44 × 44. `npm run check` e `npm run test:browser` passano.

**Scostamenti.**
- "102.5" era tagliato anche a 390 px, quindi la correzione vale a ogni larghezza. A 390 px lo stepper dei kg è più largo di 8 px nelle righe normali e di 16 nelle card L/R, dove quello delle reps si stringe di 12; il resto è uguale.
- Una riga in `src/app.js`: lo stepper dei kg ha la classe `stp-kg`, per distinguerlo da quello delle reps.
- Le regole per schermi stretti valgono sotto i 375 px, non più fino a 360.
- A 320 px il carattere scende anche per le reps, così i due numeri della riga restano uguali.

**Resta aperto.** Righe con ripetizioni, pallini delle serie raggruppate e kg insieme (provato 3 × 3 da 12 reps): "102.5" resta tagliato a 320, 375 e 390 px e "13.5" a 320. Era così anche prima, in misura maggiore.

**Non verificato.** iPhone vero: il carattere di iOS può essere più largo di quello di Chrome, e a 320 px il margine è di 3 px.

**Per Test.** `ui-audit` segnala che il difetto noto è risolto: si può togliere `NOTI`.

### Test, 1 gennaio 2027

**Consegna superata, 5 criteri su 5.** Nessun difetto grave o medio.

1. **Superato.** "13.5" e "102.5" interi a 320, 375 e 390 px, con reps a due cifre, in card L/R e righe normali. Spazio per "102.5" (49 px; 41 a 320): L/R 52, 52, 44 a 390, 375, 320; righe normali 52 ovunque. Interi anche a 360, 374, 389 e 430 px.
2. **Superato.** Nessuno scorrimento orizzontale, pulsanti 44 × 44, numeri da almeno 15 px.
3. **Superato, a giudizio dalle schermate prima e dopo.** A 390 px i numeri hanno lo stesso carattere; nelle card L/R lo stepper delle reps è più stretto di 12 px.
4. **Superato.** `NOTI` del task 001 tolto: 13.5 e 102.5 sono controlli normali. La prova fallisce sulla versione di prima e se lo stepper dei kg torna a 132 px.
5. **Superato.** `Karma - Fase 1.yaml` tolto (resta nella storia di git). Il test usa `test/fixtures/programma.yaml`, stessa asserzione.

`npm run check`: 58 test. `npm run test:browser`: 7 prove superate, 0 saltate, compreso il backup privato (registrazioni identiche). `docs/` corrisponde al codice.

**Lieve, già presente prima: kg tagliati nelle righe con i pallini.** Passi: esercizio a serie raggruppate con ripetizioni e kg (3 × 3 da 12 reps), ▶, scrivere 102.5. Atteso: "102.5". Ottenuto: l'ultima cifra è tagliata a 390 e 375 px (49 px in 42-43); a 320 px si legge "10" (41 in 18), e anche "13.5" è tagliato (30 in 18). Il valore nel campo resta giusto; il salvataggio in questo caso non è verificato. `src/style.css:408-409`. Prima lo spazio era minore (31, 24 e 9 px). In `ui-audit` è un "DIFETTO NOTO" con questo task.

**Da provare a Leo:** su iPhone, un carico con mezzo chilo nel timer di un esercizio L/R.
