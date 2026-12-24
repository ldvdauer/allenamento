// Import di programmi vicini o sovrapposti (bug del 24 dic). Non richiede file privati: i due YAML ricreano le date del caso reale,
// Karma - Fase 2 (prima giornata mar 29 dic, lunedì 28 vuoto) e Finger recovery (24-28 dic). SHOTS=<cartella> salva le schermate.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const SHOTS = process.env.SHOTS, dir = mkdtempSync(join(tmpdir(), 'imp-'));
const ok = (c, msg) => { if (!c) throw new Error('FALLITO: ' + msg); console.log('ok  ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let nf = 0;
const yaml = (title, weeks, first, days) => { const f = join(dir, title.replace(/\W+/g, '_') + (++nf) + '.yaml');
  writeFileSync(f, `title: ${title}\nweeks: ${weeks}\nfirst_session: "${first}"\ndays:\n` + days.map(([w, d]) => `  - week: ${w}\n    day: ${d}\n    exercises:\n      - name: Long hangs\n        sets: 3\n        work: 30s\n        rest: 1min\n`).join('')); return f; };
const FASE2 = yaml('Karma - Fase 2', 5, '2026-12-29', [['all', 'tue'], ['all', 'thu'], ['all', 'sat']]);
const RECOVERY = yaml('Finger recovery', 2, '2026-12-24', [[1, 'thu'], [1, 'sat'], [2, 'mon']]);
const CLASH = yaml('Finger recovery', 2, '2026-12-24', [[1, 'thu'], [1, 'sat'], [2, 'tue'], [2, 'sat']]); // 29 dic e 2 gen anche nella Fase 2

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
async function fresh() {
  const ctx = await b.createBrowserContext(), pg = await ctx.newPage();
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.evaluateOnNewDocument(() => { const RD = Date, t0 = new RD(2026, 11, 24, 10, 0, 0).getTime(), s = RD.now();
    class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; });
  await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(300);
  await pg.evaluate(() => localStorage.clear()); await pg.reload(); await sleep(300);
  return pg;
}
const go = async (pg, h) => { await pg.evaluate(h => { location.hash = h; }, h); await sleep(200); };
const sheet = pg => pg.evaluate(() => { const l = [...document.querySelectorAll('.sheet')].pop(); return l ? l.innerText : ''; });
const click = async (pg, t) => { await pg.evaluate(t => { const x = [...document.querySelectorAll('.overlay')].pop(); [...x.querySelectorAll('button')].find(b => b.textContent.startsWith(t)).click(); }, t); await sleep(200); };
const load = async (pg, f) => { await go(pg, 'programmes'); await (await pg.$('#view input[type=file]')).uploadFile(f); await sleep(300); const s = await sheet(pg); await click(pg, 'Import'); return s; };
const days = pg => pg.evaluate(() => Object.fromEntries(__app.state.plans.map(p => [p.title, Core.sessionDays(p)])));
const F2 = 15, REC = ['2026-12-24', '2026-12-26', '2026-12-28'];

// 1) I due file nei due ordini: nessuna domanda, tutto visibile
for (const [first, second, name] of [[FASE2, RECOVERY, 'Fase 2, poi Finger recovery'], [RECOVERY, FASE2, 'Finger recovery, poi Fase 2']]) {
  const pg = await fresh();
  await load(pg, first); const s = await load(pg, second);
  if (second === RECOVERY) ok(/3 training days · Thu 24 Dec – Mon 28 Dec/.test(s), 'import: mostra giorni e date vere (3 giornate, 24-28 dic)');
  const d = await days(pg);
  ok(await sheet(pg) === '' && d['Karma - Fase 2'].length === F2 && d['Karma - Fase 2'][0] === '2026-12-29' && String(d['Finger recovery']) === String(REC), name + ': nessuna sovrapposizione, entrambi i programmi interi');
  await go(pg, 'week-2026-12-28'); ok((await pg.$eval('#view', e => e.innerText)).includes('Karma - Fase 2'), name + ': la settimana del 28 dic è della Fase 2');
  await go(pg, 'programmes'); const v = await pg.$eval('#view', e => e.innerText);
  ok(/In progress[\s\S]*Finger recovery[\s\S]*Upcoming[\s\S]*Karma - Fase 2/i.test(v) && !/partly shown|paused/.test(v), name + ': elenco con Finger recovery in corso e Fase 2 futura' + (process.env.DBG ? v : ''));
  await pg.close();
}
// 2) Data in comune: il nuovo copre il suo periodo, poi la Fase 2 riprende
let pg = await fresh();
await load(pg, FASE2); await load(pg, CLASH);
let s = await sheet(pg);
if (SHOTS) { await pg.screenshot({ path: `${SHOTS}/import-overlap.png` }); }
ok(s.includes('both have training on Tue 29 Dec, Sat 2 Jan') && s.includes('Use the new one from 24 Dec to 2 Jan') && s.includes('“Karma - Fase 2” resumes on Tue 5 Jan') && s.includes('Replace the current one for good') && s.includes('12 training days after 2 Jan will be hidden'), 'data in comune: il foglio dice quali giorni e che cosa succede a ogni scelta');
ok(await pg.evaluate(() => [...document.querySelectorAll('.sheet button')].every(b => b.getBoundingClientRect().height >= 43.5)) && await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'foglio: pulsanti ≥ 44, niente scroll orizzontale');
await click(pg, 'Use the new one');
let d = await days(pg);
ok(d['Karma - Fase 2'].length === 12 && d['Karma - Fase 2'][0] === '2027-01-05' && d['Finger recovery'].length === 4, 'Use the new one: Fase 2 nascosta fino al 2 gen, riprende il 5 con 12 giornate');
await pg.reload(); await sleep(300); ok((await days(pg))['Karma - Fase 2'].length === 12, 'resta così dopo il riavvio');
await go(pg, 'programmes'); ok((await pg.$eval('#view', e => e.innerText)).includes('paused 24 Dec – 2 Jan'), 'elenco programmi: pausa indicata');
// eliminare Finger recovery fa tornare la Fase 2
await pg.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.innerText.includes('Finger recovery')).click()); await sleep(200);
await click(pg, 'Delete programme'); await click(pg, 'Delete');
d = await days(pg); ok(d['Karma - Fase 2'].length === F2 && !d['Finger recovery'], 'eliminato Finger recovery: la Fase 2 torna intera');
await pg.close();
// 3) Le altre scelte
pg = await fresh(); await load(pg, FASE2); await load(pg, CLASH); await click(pg, 'Replace the current one for good');
d = await days(pg); ok(!d['Karma - Fase 2'].length && d['Finger recovery'].length === 4, 'Replace for good: la Fase 2 non riprende'); await pg.close();
pg = await fresh(); await load(pg, FASE2); await load(pg, CLASH); await click(pg, 'Keep the current one');
d = await days(pg); ok(d['Karma - Fase 2'].length === F2 && d['Finger recovery'][0] === '2027-01-31', 'Keep: la Fase 2 resta intera, il nuovo parte il giorno dopo la sua fine'); await pg.close();
pg = await fresh(); await load(pg, FASE2); await load(pg, CLASH); await click(pg, 'Don\'t import');
d = await days(pg); ok(d['Karma - Fase 2'].length === F2 && !d['Finger recovery'], 'Don\'t import: niente cambia'); await pg.close();
// 4) Ordine inverso con data in comune: il nuovo (Fase 2) finisce dopo, quindi non c'è niente da riprendere; i giorni prima restano
pg = await fresh(); await load(pg, CLASH); await load(pg, FASE2); s = await sheet(pg);
ok(s.includes('Use the new one from 29 Dec') && !s.includes('for good') && s.includes('it has no training after the new one'), 'ordine inverso: due scelte, nessuna ripresa');
await click(pg, 'Use the new one'); d = await days(pg);
ok(String(d['Finger recovery']) === '2026-12-24,2026-12-26' && d['Karma - Fase 2'].length === F2, 'Finger recovery resta fino al 28 dic, poi la Fase 2 (prima spariva già da oggi)'); await pg.close();
// 5) Oggi già registrato: oggi resta al programma attuale
pg = await fresh(); await load(pg, CLASH);
await pg.evaluate(() => { const S = __app.state, x = S.plans[0].weeks[0][3].sessions[0]; S.logs.push({ id: 'l1', date: '2026-12-24', sid: x.id, minutes: 5, loads: [], climbs: [], blocks: [{ bid: x.blocks[0].id, name: 'Long hangs', minutes: 5 }] }); });
await load(pg, RECOVERY); s = await sheet(pg);
ok(s.includes('Use the new one from 26 Dec to 28 Dec') && s.includes('Today stays as you logged it'), 'oggi già registrato: il nuovo comincia dalla sua prima giornata successiva');
await click(pg, 'Use the new one');
const r = await pg.evaluate(() => __app.state.plans.map(p => Core.sessionDays(p).join()));
ok(r[0] === '2026-12-24,2026-12-29,2027-01-02' && r[1] === '2026-12-26,2026-12-28' && await pg.evaluate(() => __app.state.logs.length) === 1, 'oggi e la registrazione restano, poi il nuovo, poi il vecchio riprende'); await pg.close();
ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log('E2E IMPORT OK');
