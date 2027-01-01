// Prova facoltativa: apre ogni backup vero in private/ (mai versionato), visita tutte le schermate, salva e riapre.
// Le registrazioni e i test devono restare identici. In uscita solo conteggi e nomi di campi, mai valori: il repository è pubblico.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('../private/', import.meta.url));
const files = existsSync(DIR) ? readdirSync(DIR).filter(f => f.endsWith('.json')).sort() : [];
if (!files.length) { console.log('Backup privato: prova saltata, nessun file .json in private/'); process.exit(0); }
const ok = (c, msg) => { if (!c) throw new Error('FALLITO: ' + msg); console.log('ok  ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Percorsi dei campi diversi tra due valori (senza i valori). */
const diff = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => diff(a[k], b[k], path + '.' + (Array.isArray(a) ? '*' : k)));
  return a === b ? [] : [path];
};
// Le migrazioni possono cambiare solo le etichette con cui una registrazione si ricollega alla libreria, mai ciò che è stato fatto.
// `sid` e `bid` cambiano quando una registrazione rimasta senza giornata torna alla sua.
const ETICHETTE = /^\.\*\.(sid|blocks\.\*\.(name|key|label|sec|bid)|loads\.\*\.name)$/;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [i, f] of files.entries()) {
  const raw = readFileSync(DIR + f, 'utf8'), src = JSON.parse(raw), nome = `backup ${i + 1} di ${files.length} (v${src.v})`;
  const ctx = await b.createBrowserContext(), pg = await ctx.newPage(), errs = [];
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  // L'app crede che sia l'ultimo giorno registrato, così Home e Analytics hanno contenuto
  const oggi = src.logs.map(l => l.date).sort().pop() || (src.plans[0] && src.plans[0].startDate) || '2026-11-17';
  await pg.evaluateOnNewDocument(iso => { const RD = Date, [y, m, d] = iso.split('-').map(Number), t0 = new RD(y, m - 1, d, 20).getTime(), s = RD.now();
    class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; }, oggi);
  await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(200);
  // Senza le impostazioni del backup su GitHub: la prova non deve poter scrivere in rete
  const st = { ...src, settings: { ...src.settings, gh: null } };
  await pg.evaluate(s => localStorage.setItem('allenamento.v1', s), JSON.stringify(st)); await pg.reload(); await sleep(500);
  const leggi = () => pg.evaluate(() => ({ logs: __app.state.logs, tests: __app.state.tests }));
  const aperto = await leggi();
  const cambi = [...new Set([...diff(src.logs, aperto.logs), ...diff(src.tests, aperto.tests)])], vietati = cambi.filter(p => !ETICHETTE.test(p));
  ok(aperto.logs.length === src.logs.length && !vietati.length, `${nome}: aperto, ${src.logs.length} giornate e ${src.tests.length} test uguali al file` + (cambi.length ? ` (cambiano: ${cambi.join(', ')})` : ''));

  const viste = ['home', 'week', 'trips', 'more', 'library', 'profile', 'programmes', 'tests', 'notebook', 'diagnostics', ...src.logs.map(l => 'calendar-' + l.date), ...(src.trips || []).map(t => 'trip-' + t.id)];
  const guaste = [], vai = async h => { await pg.evaluate(h => { location.hash = h; }, h); await sleep(150); };
  const sana = async nomeVista => { const v = await pg.$eval('#view', e => e.innerText); if (!v.trim() || /Something went wrong/.test(v)) guaste.push(nomeVista); };
  for (const h of viste) { await vai(h); await sana(h.split('-')[0]); }
  await vai('analytics');
  for (const per of ['7', '30', '90', '365', '0']) { await pg.evaluate(p => { const s = document.querySelectorAll('#view .an-sel select')[1]; s.value = p; s.dispatchEvent(new Event('change', { bubbles: true })); }, per); await sleep(150); await sana('analytics ' + per); }
  ok(!guaste.length && !errs.length, `${nome}: ${viste.length + 5} schermate visitate, nessun errore` + (guaste.length ? ' — rotte: ' + guaste.join(', ') : '') + (errs.length ? ` — ${errs.length} errori JS` : ''));

  // Un cambio di impostazione fa salvare tutto lo stato; poi si riapre
  await vai('more'); await pg.evaluate(() => { const s = [...document.querySelectorAll('#view select')].find(x => [...x.options].some(o => o.value === 'solo')); s.value = 'solo'; s.dispatchEvent(new Event('change')); });
  await sleep(1200); await pg.reload(); await sleep(500); // Chrome scrive localStorage in modo asincrono
  const dopo = await leggi(), salvato = await pg.evaluate(() => JSON.parse(localStorage.getItem('allenamento.v1')));
  const d2 = [...new Set([...diff(aperto, dopo), ...diff(aperto, { logs: salvato.logs, tests: salvato.tests })])];
  ok(salvato.settings.audioMode === 'solo' && !d2.length, `${nome}: salvato e riaperto, registrazioni e test identici` + (d2.length ? ' — cambiano: ' + d2.join(', ') : ''));
  await ctx.close();
}
await b.close(); console.log('BACKUP PRIVATO OK');
