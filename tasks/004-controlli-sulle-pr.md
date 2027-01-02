# TASK-004: controlli automatici sulle PR

Scelto da Leo il 2 gennaio 2027, dopo l'analisi della configurazione di Claude Code: una pull request per repository con gli interventi prioritari.

## Perché

- Nessun test girava da solo sulle PR: il risultato dipendeva da ciò che riferiva l'agente.
- Questo repository e TaskValley avevano entrambi un agente di nome `test`. In una sessione con tutti e due se ne carica uno solo, e può essere quello sbagliato.

## Criteri

1. Ogni PR esegue `npm ci` e `npm run check` su una macchina pulita; se falliscono, la PR è rossa.
2. L'agente si chiama `test-allenamento`. Il file resta `.claude/agents/test.md`, così i rimandi valgono ancora; ruolo e istruzioni non cambiano.
3. Nessuna modifica al codice dell'app.

## Esito

- Criterio 1: si verifica sulla PR di questo task, la prima a eseguirlo. Su una copia pulita, prima delle modifiche, `npm run check` passava (58 test superati).
- Criterio 2: nome letto dal file. Il caricamento con entrambi i repository si prova dopo l'unione delle due PR: **non verificato**.
- Criterio 3: nessun file in `src/` modificato.

**Fuori da questo task:** il controllo segnala ma non blocca l'unione, perché `main` non è protetto. Le prove nel browser restano di Test.
