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

- Criterio 1: superato sulla PR 47 il 2 gennaio 2027, in 8 secondi. Il caso rosso non è stato provato.
- Criterio 2: con entrambi i repository nella stessa sessione, sui branch delle due PR, compaiono sia `test-taskvalley` sia `test-allenamento`; `test` non c'è più.
- Criterio 3: nessun file in `src/` modificato.

**Fuori da questo task:** il controllo segnala ma non blocca l'unione, perché `main` non è protetto. Le prove nel browser restano di Test.
