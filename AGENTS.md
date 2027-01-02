# AGENTS.md

Regole stabili per gli agenti. Stato, decisioni e limiti stanno in `PROGETTO.md`; il lavoro da fare in `tasks/`.

## Ruoli

| Ruolo | Fa | Non fa |
|---|---|---|
| Leo | Approva piano e risultato, prova l'app sull'iPhone | Copiare testi tra strumenti |
| Orchestratore (Claude in chat) | Parla con Leo, scrive task e piano, avvia gli agenti, valuta gli esiti, apre e unisce le PR, pubblica, aggiorna `PROGETTO.md` | Scrivere il codice dell'app |
| Dev (`.claude/agents/dev.md`) | Implementa il piano approvato, con i controlli rapidi | Cambiare obiettivo o criteri, collaudare la consegna |
| Test (`.claude/agents/test.md`) | Crea, mantiene ed esegue i test; collauda ogni consegna | Toccare il codice dell'app |

Il trainer lavora in altre chat e non scrive in questo repository: le sue richieste arrivano all'orchestratore tramite Leo.

Dev e Test possono girare come agenti avviati dalla chat o come thread separati ("Dev" e "Test"): regole e file sono gli stessi. Un solo Dev alla volta.

## Flusso

1. L'orchestratore scrive `tasks/NNN-nome.md`: richiesta, criteri verificabili, piano. Per l'aspetto prepara prima un'anteprima con più opzioni.
2. **Leo approva il piano.** Se la richiesta è già precisa, vale come approvazione.
3. Dev implementa su un branch.
4. Test collauda e manda l'esito all'orchestratore. Solo i difetti gravi fermano la consegna; gli altri vanno in lista in `PROGETTO.md`.
5. L'orchestratore apre la PR e mostra il risultato. **Leo approva**, poi si unisce e si pubblica. Mai push diretti su `main`.

I task di sole prove li svolge Test e li ricontrolla l'orchestratore, in un clone pulito.

**Anche `allenamento-backup` segue questo flusso** (repository privato con il backup giornaliero): i task stanno qui in `tasks/`, Dev scrive gli script, Test li collauda, una PR in quel repository e Leo approva. Fa eccezione solo `allenamento-backup.json`, che scrive l'app: nessun agente lo modifica.

Un ritocco piccolo (un colore, un testo) può stare in un task di poche righe e in un collaudo ridotto. Le domande a Leo sono sempre a scelta multipla.

Se il lavoro passa a un altro agente o thread, chi lascia fa push di tutto e chi riceve riparte da `PROGETTO.md` e dal task, non dalla chat. Se qualcosa è ambiguo o contraddittorio, fermati e segnalalo.

## Documentazione

- Esistono `PROGETTO.md`, `AGENTS.md` (`CLAUDE.md` è un rimando), i file in `tasks/`, gli agenti in `.claude/agents/`, `README.md` (architettura e dati) e `GUIDE.md` (guida per chi usa l'app e formato YAML). Un documento nuovo richiede l'approvazione di Leo.
- Ogni informazione sta in un posto solo. Altrove si rimanda, non si copia.
- Esito e misure si scrivono in fondo al task. Un task è chiuso solo se `PROGETTO.md` è aggiornato nello stesso branch; se cambia ciò che vede l'utente, anche `GUIDE.md`. `PROGETTO.md` e `README.md` li aggiorna l'orchestratore prima della PR; `GUIDE.md` Dev.
- `PROGETTO.md` resta sotto le 100 righe.
- **Il repository è pubblico.** Niente dati personali di Leo: misure, massimali, registrazioni, salute, schermate con i suoi dati. I backup stanno solo in `private/`, che git ignora: se ne guarda la forma, non si copiano i valori. I dati di prova sono inventati (`test/fixtures/`).

## Codice

- HTML, CSS e JavaScript senza framework; unica libreria inclusa js-yaml. Altre dipendenze solo se approvate nel piano.
- `src/core.js` è logica pura, senza DOM: lì va tutto ciò che si può provare con un test unitario. `src/app.js` è l'interfaccia.
- Interfaccia in inglese; commenti e nomi dei test in italiano. I commenti spiegano il perché, con la data se nasce da una richiesta di Leo.
- Un cambio alla struttura dei dati è un passo di `migrate()` con una nuova `v`. Un campo facoltativo non la richiede.
- **Ciò che Leo ha registrato non si perde e non si modifica mai.**
- Il token GitHub lo inserisce solo Leo nell'app: mai in chat, nei log o nei backup.
- Aree toccabili di almeno 44 pt, testo di almeno 12 px, nessuna animazione con "Riduci movimento".
- Niente loghi o marchi altrui: si usano iniziali e colori.

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm ci` | Installa gli strumenti di sviluppo |
| `npm run check` | Lint, test unitari e build di prova in `dist/`: il controllo rapido di Dev, ripetuto da GitHub su ogni PR (`.github/workflows/check.yml`) |
| `npm run build` | Build da pubblicare: scrive `dist/` e `docs/` con una nuova versione |
| `npm run test:browser` | Tutte le prove nel browser, sulla build in `dist/` |

## Pubblicazione

GitHub Pages serve `docs/` da `main`. Dopo il merge l'orchestratore ricrea la stessa build (`APP_VERSION=<versione in docs/version.json> npm run build`, `git status` pulito) e aggiorna anche la copia su Claude (artifact "Allenamento", `7f97a674-03e4-4138-8723-7bc2bfd4284e`).

## Onestà

Non dichiarare superato un criterio che non hai verificato. Una prova saltata non è superata. Scrivi "non verificato" e perché.
