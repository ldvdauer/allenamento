// Fase 2 UI (4 dic): gesti iOS con i dati reali di Leo (private/backup-2026-12-02.json, non versionato).
// Sheet: grabber, swipe giù per chiudere, modifiche non salvate. Cronologia: tab e segmented non la riempiono, "‹ More" torna indietro.
// Righe degli esercizi: swipe a sinistra → Move / Remove con Undo.
import { existsSync, readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const BK = fileURLToPath(new URL('../private/backup-2026-12-02.json', import.meta.url));
if (!existsSync(BK)) { console.log('E2E gesti saltato: manca ' + BK); process.exit(0); }
const SHOTS = process.env.SHOTS;
const ok = (c, msg) => { if (!c) throw new Error('FALLITO: ' + msg); console.log('ok  ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
async function page(reduced) {
  const pg = await b.newPage();
  await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (reduced) await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.evaluateOnNewDocument(() => { const RD = Date, t0 = new RD(2026, 11, 3, 10, 0, 0).getTime(), s = RD.now();
    class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; });
  await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(200);
  await pg.evaluate(s => localStorage.setItem('allenamento.v1', s), readFileSync(BK, 'utf8')); await pg.reload(); await sleep(500);
  return pg;
}
/** Trascina con il dito da (x0,y0) a (x1,y1) in `steps` passi, `ms` millisecondi in tutto. */
async function drag(pg, x0, y0, x1, y1, steps = 10, ms = 300) {
  await pg.touchscreen.touchStart(x0, y0);
  for (let i = 1; i <= steps; i++) { await sleep(ms / steps); await pg.touchscreen.touchMove(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); }
  await pg.touchscreen.touchEnd();
}
const rect = (pg, sel) => pg.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const overlays = pg => pg.$$eval('.overlay', l => l.length);
const tapBlk = (pg, name) => pg.evaluate(n => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n') && e.querySelector('.n').textContent.includes(n)).click(), name);

const pg = await page(false);
// ---------- Sheet ----------
await tapBlk(pg, 'Butterfly stretch'); await sleep(500);
ok(await pg.$('.sheet .grabber') !== null, 'sheet: c\'è il grabber');
let g = await rect(pg, '.sheet .grabber');
await drag(pg, 195, g.y + 2, 195, g.y + 60, 6, 240); await sleep(450);
ok(await overlays(pg) === 1 && await pg.$eval('.sheet', e => e.style.transform === '' || e.style.transform === 'none'), 'sheet: swipe corto e lento → torna su, resta aperto');
await drag(pg, 195, g.y + 2, 195, g.y + 420, 10, 260); await sleep(500);
ok(await overlays(pg) === 0, 'sheet: swipe lungo verso il basso → si chiude');
// Tocco fuori dal foglio
await tapBlk(pg, 'Butterfly stretch'); await sleep(500);
await pg.touchscreen.tap(195, 30); await sleep(500);
ok(await overlays(pg) === 0, 'sheet: un tocco sullo sfondo lo chiude');
// Contenuto scorso: lo swipe giù a metà foglio scorre il contenuto e non chiude
await tapBlk(pg, 'Flash set'); await sleep(500);
await pg.$eval('.sheet', e => { e.scrollTop = 200; });
const sh = await rect(pg, '.sheet');
await drag(pg, 195, sh.y + sh.h / 2, 195, sh.y + sh.h / 2 + 300, 10, 260); await sleep(500);
ok(await overlays(pg) === 1, 'sheet: con il contenuto scorso, trascinare giù in mezzo non lo chiude');
await pg.$eval('.sheet', e => { e.scrollTop = 0; });
// Modifiche non salvate: Keep editing → Discard → Save
await pg.evaluate(() => { const i = [...document.querySelectorAll('.sheet label.f')].find(x => x.firstChild.textContent === 'Rest (s)').querySelector('input'); i.value = '150'; i.dispatchEvent(new Event('input', { bubbles: true })); });
g = await rect(pg, '.sheet .grabber');
await drag(pg, 195, g.y + 2, 195, g.y + 420, 10, 260); await sleep(500);
ok(await overlays(pg) === 2 && (await pg.$eval('.overlay.mid .sheet', e => e.innerText)).includes('Unsaved changes'), 'modifiche non salvate: lo swipe chiede Save / Discard / Keep editing');
if (SHOTS) await pg.screenshot({ path: `${SHOTS}/g-unsaved.png` });
const clickIn = (sel, t) => pg.evaluate((sel, t) => [...document.querySelectorAll(sel + ' button')].find(x => x.textContent.trim() === t).click(), sel, t);
await clickIn('.overlay.mid', 'Keep editing'); await sleep(300);
ok(await overlays(pg) === 1 && await pg.evaluate(() => [...document.querySelectorAll('.sheet label.f')].find(x => x.firstChild.textContent === 'Rest (s)').querySelector('input').value) === '150', 'Keep editing: il foglio resta con la modifica');
await clickIn('.sheet', 'Close'); await sleep(300); await clickIn('.overlay.mid', 'Discard changes'); await sleep(500);
ok(await overlays(pg) === 0 && /rest 2'/.test(await pg.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.innerText.includes('Flash set')).innerText)), 'Discard: chiuso, il recupero resta 2\'');
await tapBlk(pg, 'Flash set'); await sleep(500);
await pg.evaluate(() => { const i = [...document.querySelectorAll('.sheet label.f')].find(x => x.firstChild.textContent === 'Rest (s)').querySelector('input'); i.value = '150'; i.dispatchEvent(new Event('input', { bubbles: true })); });
await pg.touchscreen.tap(195, 20); await sleep(300); await clickIn('.overlay.mid', 'Save'); await sleep(500);
ok(await overlays(pg) === 0 && /rest 2'30"/.test(await pg.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.innerText.includes('Flash set')).innerText)), 'Save dal dialogo: salvato (rest 2\'30")');

// ---------- Cronologia ----------
const hl = () => pg.evaluate(() => history.length);
const h0 = await hl();
for (const t of ['calendar', 'analytics', 'more', 'home']) { await pg.click(`#tabs a[href="#${t}"]`); await sleep(250); }
ok(await hl() === h0 && await pg.evaluate(() => location.hash) === '#home', 'tab bar: cambiare sezione non aggiunge voci alla cronologia');
await pg.evaluate(() => [...document.querySelectorAll('.seg button')].find(x => x.textContent === 'Week').click()); await sleep(250);
await pg.evaluate(() => [...document.querySelectorAll('.seg button')].find(x => x.textContent === 'Today').click()); await sleep(250);
ok(await hl() === h0, 'Today/Week: il segmented control non aggiunge voci');
await pg.click('#tabs a[href="#calendar"]'); await sleep(250);
for (const d of ['1', '2', '4']) { await pg.evaluate(d => [...document.querySelectorAll('.cal-d')].find(x => x.firstChild.textContent === d && !x.classList.contains('out')).click(), d); await sleep(200); }
ok(await hl() === h0 && await pg.evaluate(() => location.hash) === '#calendar-2026-12-04', 'calendario: cambiare giorno non aggiunge voci');
await pg.click('#tabs a[href="#more"]'); await sleep(250);
await pg.evaluate(() => document.querySelector('#more-profile').click()); await sleep(300);
ok(await hl() === h0 + 1 && await pg.evaluate(() => location.hash) === '#profile', 'Profile (dettaglio) si aggiunge alla cronologia: lo swipe dal bordo di iOS torna a More');
await pg.evaluate(() => [...document.querySelectorAll('#view button')].find(x => x.textContent === '‹ More').click()); await sleep(400);
ok(await pg.evaluate(() => location.hash) === '#more', '‹ More torna indietro nella cronologia');
ok(await hl() === h0 + 1, '‹ More non aggiunge una voce nuova (prima: More → Profile → More, e lo swipe indietro riapriva Profile)');

// ---------- Swipe sulle righe ----------
await pg.click('#tabs a[href="#home"]'); await sleep(300);
const rowSel = name => pg.evaluate(n => { const r = [...document.querySelectorAll('#view .blk.sw')].findIndex(e => e.querySelector('.n').textContent.includes(n)); return r; }, name);
const rowRect = async name => { const i = await rowSel(name); return pg.evaluate(i => { const r = document.querySelectorAll('#view .blk.sw')[i].getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, i); };
const n0 = await pg.evaluate(() => document.querySelectorAll('#view .blk.sw').length);
let rr = await rowRect('Side split');
await pg.evaluate(y => scrollTo(0, y + scrollY - 200), rr.y); await sleep(200); rr = await rowRect('Side split');
await drag(pg, rr.x + rr.w - 40, rr.y + rr.h / 2, rr.x + rr.w - 80, rr.y + rr.h / 2, 6, 300); await sleep(400);
ok(await pg.$$eval('#view .blk.sw-open', l => l.length) === 0, 'swipe corto (40px): la riga torna chiusa');
await drag(pg, rr.x + rr.w - 40, rr.y + rr.h / 2, rr.x + rr.w - 140, rr.y + rr.h / 2 + 90, 6, 300); await sleep(400);
ok(await pg.$$eval('#view .blk.sw-open', l => l.length) === 0, 'trascinamento in diagonale verso il basso: si scorre, nessuna azione');
await drag(pg, rr.x + rr.w - 40, rr.y + rr.h / 2, rr.x + rr.w - 220, rr.y + rr.h / 2, 8, 300); await sleep(400);
ok(await pg.$$eval('#view .blk.sw-open', l => l.length) === 1 && await overlays(pg) === 0, 'swipe a sinistra: compaiono Move e Remove, la scheda non si apre');
if (SHOTS) await pg.screenshot({ path: `${SHOTS}/g-swipe.png` });
ok(await pg.evaluate(() => { const a = document.querySelector('.blk.sw-open .sw-acts'); return [...a.querySelectorAll('button')].map(x => x.textContent).join(',') === 'Move,Remove' && [...a.querySelectorAll('button')].every(x => x.getBoundingClientRect().height >= 44); }), 'azioni Move e Remove, alte almeno 44');
await pg.touchscreen.tap(rr.x + 60, rr.y + rr.h / 2); await sleep(400);
ok(await pg.$$eval('#view .blk.sw-open', l => l.length) === 0 && await overlays(pg) === 0, 'tocco sulla riga aperta: si richiude e basta');
await drag(pg, rr.x + rr.w - 40, rr.y + rr.h / 2, rr.x + rr.w - 220, rr.y + rr.h / 2, 8, 300); await sleep(400);
const tapEl = async sel => { const r = await rect(pg, sel); await pg.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2); };
await tapEl('.blk.sw-open .sw-del'); await sleep(300);
ok(await pg.evaluate(() => document.querySelectorAll('#view .blk.sw').length) === n0 - 1 && (await pg.$eval('#toast', e => e.innerText)).includes('Side split removed'), 'Remove: esercizio tolto, avviso con Undo');
await tapEl('#toast .toast-act'); await sleep(300);
ok(await pg.evaluate(() => document.querySelectorAll('#view .blk.sw').length) === n0 && await rowSel('Side split') >= 0, 'Undo: l\'esercizio torna al suo posto');
rr = await rowRect('Side split');
await drag(pg, rr.x + rr.w - 40, rr.y + rr.h / 2, rr.x + rr.w - 220, rr.y + rr.h / 2, 8, 300); await sleep(400);
await tapEl('.blk.sw-open .sw-move'); await sleep(400);
ok((await pg.$eval('.sheet', e => e.innerText)).includes('Move to another day'), 'Move: apre la scelta del giorno');
await pg.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
await pg.close();

// ---------- Riduci movimento ----------
const pr = await page(true);
await tapBlk(pr, 'Butterfly stretch'); await sleep(200);
await pr.evaluate(() => [...document.querySelectorAll('.sheet button')].find(x => x.textContent === 'Close').click());
ok(await overlays(pr) === 0, 'Riduci movimento: il foglio si chiude subito, senza animazione');
await pr.close();
ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log('E2E GESTI OK');
