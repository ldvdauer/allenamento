// Audit UI (fase 1 stile iOS, 4 dic): con i dati reali di Leo ogni schermata deve rispettare le regole minime HIG
// che abbiamo adottato: aree toccabili ≥ 44×44 pt, testo ≥ 12 px, niente scroll orizzontale, nessun errore JS.
// Usa private/backup-2026-12-02.json (non versionato); se manca il test si salta. SHOTS=<cartella> salva le schermate.
import { existsSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const BK = fileURLToPath(new URL('../private/backup-2026-12-02.json', import.meta.url));
if (!existsSync(BK)) { console.log('Audit UI saltato: manca ' + BK); process.exit(0); }
const SHOTS = process.env.SHOTS, MIN_TARGET = 44, MIN_FONT = 12;
const ok = (c, msg) => { if (!c) throw new Error('FALLITO: ' + msg); console.log('ok  ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const pg = await b.newPage();
await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.evaluateOnNewDocument(() => { const RD = Date, t0 = new RD(2026, 11, 3, 10, 0, 0).getTime(), s = RD.now();
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; });
await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(200);
await pg.evaluate(s => localStorage.setItem('allenamento.v1', s), readFileSync(BK, 'utf8')); await pg.reload(); await sleep(500);

const measure = () => pg.evaluate((MIN_TARGET, MIN_FONT) => {
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width && r.height && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  // Un controllo dentro una <label> si tocca su tutta la label: si misura quella (es. switch, checkbox).
  const box = e => { const l = e.matches('input,select,textarea') && e.closest('label'); return (l || e).getBoundingClientRect(); };
  const els = [...document.querySelectorAll('button, a, input:not([type=hidden]), select, textarea, [role=button], .tap, .pdot, .cal-d')].filter(vis);
  const small = els.filter(e => { const r = box(e); return r.height < MIN_TARGET - 0.5 || r.width < MIN_TARGET - 0.5; })
    .map(e => { const r = box(e); return `${(e.innerText || e.getAttribute('aria-label') || e.tagName).trim().split('\n')[0].slice(0, 24)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
  const tiny = [];
  for (const e of document.querySelectorAll('#view *, .sheet *, #player *, #tabs *')) {
    if (!vis(e) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const f = parseFloat(getComputedStyle(e).fontSize); if (f < MIN_FONT) tiny.push(`${e.tagName}.${e.className} ${f}px "${e.textContent.trim().slice(0, 16)}"`);
  }
  return { n: els.length, small: [...new Set(small)], tiny: [...new Set(tiny)], overflow: document.documentElement.scrollWidth - innerWidth };
}, MIN_TARGET, MIN_FONT);

const check = async name => {
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/ui-${name}.png` });
  const m = await measure();
  ok(m.small.length === 0, `${name}: ${m.n} elementi toccabili, tutti ≥ ${MIN_TARGET}px` + (m.small.length ? ' — troppo piccoli: ' + m.small.slice(0, 8).join(', ') : ''));
  ok(m.tiny.length === 0, `${name}: testo ≥ ${MIN_FONT}px` + (m.tiny.length ? ' — ' + m.tiny.slice(0, 6).join(', ') : ''));
  ok(m.overflow <= 0, `${name}: niente scroll orizzontale` + (m.overflow > 0 ? ` (+${m.overflow}px)` : ''));
};
for (const [hash, name] of [['home', 'home'], ['week', 'week'], ['calendar-2026-12-03', 'calendar'], ['analytics', 'analytics'], ['trips', 'trips'], ['more', 'more'], ['library', 'library'], ['profile', 'profile'], ['programmes', 'programmes'], ['tests', 'tests'], ['notebook', 'notebook'], ['diagnostics', 'diagnostics']]) {
  await pg.evaluate(h => { location.hash = h; }, hash); await sleep(400); await pg.evaluate(() => scrollTo(0, 0)); await check(name);
}
// Gradi come i massimali (7 dic): solo il record di sempre per superficie, con la data e la variazione dal record di inizio periodo
await pg.evaluate(() => { location.hash = 'analytics'; }); await sleep(400);
await pg.evaluate(() => { const s = [...document.querySelectorAll('#view select')].find(x => [...x.options].some(o => o.value === '7')); s.value = '7'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(400);
const rows = await pg.evaluate(() => [...document.querySelectorAll('#view .prog-r')].map(r => r.innerText.replace(/\s+/g, ' ')).filter(t => /grade ever/.test(t)));
console.log('    ' + rows.join(' | '));
ok(rows.length === 3 && rows.some(t => /Top grade ever · 26 Nov 7A no change/.test(t)) && rows.some(t => /MoonBoard Top grade ever · 24 Nov 6C$/.test(t)) && rows.some(t => /Top grade ever · 28 Nov 6C\+$/.test(t)),
  'Analytics: per ogni superficie il grado massimo di sempre con la data del record (nessun "top grade della settimana")');
ok(!/each week|per week/.test(await pg.$eval('#view', e => e.innerText)), 'Analytics: sparito il grado massimo settimanale');
await pg.evaluate(() => [...document.querySelectorAll('#view .prog-r')].find(r => /26 Nov/.test(r.innerText) && /grade ever/.test(r.innerText)).click()); await sleep(300);
ok(await pg.evaluate(() => { const sh = document.querySelector('.sheet'); return sh && /A new point each time you beat it/.test(sh.innerText) && /23 Nov/.test(sh.innerText) && /26 Nov/.test(sh.innerText) && !/30 Nov|2 Dec/.test(sh.innerText); }),
  'tocco: andamento del record (23 nov 6B+ → 26 nov 7A), senza i giorni in cui il record non è salito');
await pg.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
// Scheda dell'esercizio (parametri, switch L/R) e player del timer
await pg.evaluate(() => { location.hash = 'home'; }); await sleep(300);
await pg.evaluate(() => document.querySelector('#view .blk').click()); await sleep(300); await check('sheet');
await pg.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
// Serie raggruppate (Flash set 6 × 3): il primo campo è "Sets" = 6, non 18 round; salvando 5 serie → 15 round
await pg.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.innerText.includes('Flash set')).click()); await sleep(300);
const fs = await pg.evaluate(() => { const f = [...document.querySelectorAll('.sheet label.f')].find(x => x.firstChild.textContent === 'Sets'); return f ? f.querySelector('input').value : null; });
ok(fs === '6', 'Flash set: parametri mostrano "Sets" = 6 (non 18 round)');
await pg.evaluate(() => { const i = [...document.querySelectorAll('.sheet label.f')].find(x => x.firstChild.textContent === 'Sets').querySelector('input');
  i.value = '5'; i.dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('.sheet button')].find(x => x.textContent === 'Save').click(); });
await sleep(300);
ok(await pg.evaluate(() => { const t = [...document.querySelectorAll('#view .blk')].find(e => e.innerText.includes('Flash set')).innerText; return /5 sets × 3/.test(t) && !/6 sets/.test(t); }),
  'Flash set: 5 serie salvate come 15 round da 3 (timer e riepilogo coerenti)');
await pg.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
await pg.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.play')).querySelector('.play').click()); await sleep(400); await check('timer');
ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log('AUDIT UI OK');
