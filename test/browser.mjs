// Tutte le prove nel browser, una dopo l'altra. Usano dati inventati (fixtures/), quindi girano in un clone pulito.
// Se in private/ c'è un backup si aggiunge backup-privato. Una prova saltata non è una prova superata.
import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const PRIV = fileURLToPath(new URL('../private/', import.meta.url)), backup = existsSync(PRIV) && readdirSync(PRIV).some(f => f.endsWith('.json'));
let difetti = 0; // difetti dell'app già segnalati: stampati sempre, mai contati tra i controlli superati
const res = ['e2e', 'e2e-real', 'e2e-import', 'e2e-timer-scroll', 'e2e-gestures', 'ui-audit', ...(backup ? ['backup-privato'] : [])].map(name => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(name + '.mjs', import.meta.url))], { encoding: 'utf8', timeout: 600000 });
  const out = (r.stdout || '') + (r.stderr || ''), n = (out.match(/^ok /gm) || []).length;
  const esito = r.status !== 0 ? 'FALLITA' : /saltat[oa]/.test(out) && !n ? 'SALTATA' : 'superata';
  console.log(`${esito.padEnd(9)} ${name} (${n} controlli)`);
  if (esito === 'FALLITA') console.log(out.split('\n').filter(l => !/^ok /.test(l)).slice(-15).join('\n'));
  if (esito === 'SALTATA') console.log('          ' + out.trim().split('\n')[0]);
  const noti = out.split('\n').filter(l => l.startsWith('DIFETTO NOTO')); difetti += noti.length;
  for (const l of noti) console.log('          ' + l);
  return esito;
});
if (!backup) console.log('facoltativa backup-privato: non eseguita, nessun backup in private/');
const c = x => res.filter(e => e === x).length;
console.log(`\n${c('superata')} superate, ${c('FALLITA')} fallite, ${c('SALTATA')} saltate, ${difetti} difetti noti`);
process.exit(c('FALLITA') ? 1 : 0);
