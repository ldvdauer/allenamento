// Tutte le prove nel browser, una dopo l'altra. Alla fine dice quali sono state saltate (dati in private/ mancanti):
// una prova saltata non è una prova superata.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const res = ['e2e', 'e2e-real', 'e2e-import', 'e2e-timer-scroll', 'e2e-gestures', 'ui-audit'].map(name => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(name + '.mjs', import.meta.url))], { encoding: 'utf8', timeout: 600000 });
  const out = (r.stdout || '') + (r.stderr || ''), n = (out.match(/^ok /gm) || []).length;
  const esito = r.status !== 0 ? 'FALLITA' : /saltat[oa]/.test(out) && !n ? 'SALTATA' : 'superata';
  console.log(`${esito.padEnd(9)} ${name} (${n} controlli)`);
  if (esito === 'FALLITA') console.log(out.split('\n').filter(l => !/^ok /.test(l)).slice(-15).join('\n'));
  if (esito === 'SALTATA') console.log('          ' + out.trim().split('\n')[0]);
  return esito;
});
const c = x => res.filter(e => e === x).length;
console.log(`\n${c('superata')} superate, ${c('FALLITA')} fallite, ${c('SALTATA')} saltate`);
process.exit(c('FALLITA') ? 1 : 0);
