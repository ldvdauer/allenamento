// Giornata lunga (bug del 30 dic, iPhone): il contenuto scorreva sotto la barra di stato e, scorrendo la tabella delle
// serie del timer, scorreva anche la pagina sotto, mostrando l'elenco degli esercizi. Non richiede file privati.
// SHOTS=<cartella> salva le schermate.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const SHOTS = process.env.SHOTS, dir = mkdtempSync(join(tmpdir(), 'scr-'));
const ok = (c, msg) => { if (!c) throw new Error('FALLITO: ' + msg); console.log('ok  ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 16 esercizi a ripetizioni nello stesso giorno (oggi = mar 29 dic 2026): la giornata è più alta dello schermo
const names = ['Dips', 'Wrist curl', 'Nordic curl', 'Hollow body hold', 'Hanging leg raise', 'Pallof press', 'Plank', 'Push-ups',
  'Rows', 'Squat', 'Deadlift', 'Flys', 'Isometric flys', 'Overhead press', 'External rotations', 'Pistol squat'];
const f = join(dir, 'long.yaml');
writeFileSync(f, 'title: Long day\nweeks: 1\nfirst_session: "2026-12-29"\ndays:\n  - week: 1\n    day: tue\n    exercises:\n' +
  names.map(n => `      - name: ${n}\n        sets: 3\n        reps: 8\n        rest: 1min\n`).join(''));

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const ctx = await b.createBrowserContext(), pg = await ctx.newPage();
await pg.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await pg.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.evaluateOnNewDocument(() => { const RD = Date, t0 = new RD(2026, 11, 29, 10, 0, 0).getTime(), s = RD.now();
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; });
await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(300);
await pg.evaluate(() => localStorage.clear()); await pg.reload(); await sleep(300);
await pg.evaluate(() => { location.hash = 'programmes'; }); await sleep(250);
await (await pg.$('#view input[type=file]')).uploadFile(f); await sleep(300);
await pg.evaluate(() => { const x = [...document.querySelectorAll('.overlay')].pop(); [...x.querySelectorAll('button')].find(b => b.textContent.startsWith('Import')).click(); });
await sleep(300);
await pg.evaluate(() => { location.hash = 'home'; }); await sleep(300);

// 1) Barra di stato: la fascia fissa esiste ed è sopra l'elenco ma sotto fogli e timer
const cover = await pg.evaluate(() => { const s = getComputedStyle(document.body, '::before'); return { pos: s.position, top: s.top, z: +s.zIndex, bg: s.backgroundColor, body: getComputedStyle(document.body).backgroundColor }; });
ok(cover.pos === 'fixed' && cover.top === '0px' && cover.bg === cover.body, 'fascia della barra di stato fissa in alto, del colore di fondo');
ok(cover.z > 5 && cover.z < 15, 'fascia sopra elenco e tab bar, sotto timer e fogli');

// 2) Pagina scorsa in fondo, avvio dell'ultimo esercizio: il documento si blocca
const plays = await pg.$$('button.play');
ok(plays.length === names.length, `${names.length} esercizi con ▶ nella giornata di oggi`);
await pg.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(150);
const y0 = await pg.evaluate(() => window.scrollY);
ok(y0 > 300, `giornata più alta dello schermo (scrollY ${y0})`);
await pg.evaluate(() => [...document.querySelectorAll('button.play')].pop().click()); await sleep(400);
const open = await pg.evaluate(() => { const r = document.getElementById('player').getBoundingClientRect();
  return { locked: document.documentElement.classList.contains('locked'), top: r.top, bottom: r.bottom, h: innerHeight, pos: getComputedStyle(document.body).position }; });
ok(!(await pg.$eval('#player', p => p.hidden)), 'timer aperto');
ok(open.locked && open.pos === 'fixed', 'documento bloccato con il timer aperto');
ok(open.top === 0 && open.bottom === open.h, 'il timer copre tutto lo schermo');
if (SHOTS) await pg.screenshot({ path: join(SHOTS, 'timer-open.png') });

// 3) Gesti di scorrimento sul timer e sulla tabella: la pagina sotto non si muove e il timer resta al suo posto
await pg.mouse.move(195, 600); await pg.mouse.wheel({ deltaY: 2000 }); await sleep(200);
await pg.mouse.move(195, 300); await pg.mouse.wheel({ deltaY: 2000 }); await sleep(200);
const after = await pg.evaluate(() => { const r = document.getElementById('player').getBoundingClientRect(); return { y: window.scrollY, top: r.top, bottom: r.bottom, h: innerHeight }; });
ok(after.top === 0 && after.bottom === after.h, 'dopo lo scorrimento il timer copre ancora tutto lo schermo');
ok(after.y === 0, 'la pagina sotto non scorre (documento fermo)');
if (SHOTS) await pg.screenshot({ path: join(SHOTS, 'timer-scrolled.png') });

// 4) Chiusura: sblocco e ritorno alla stessa posizione dell'elenco
await pg.evaluate(() => document.getElementById('p-quit').click()); await sleep(400);
const closed = await pg.evaluate(() => ({ locked: document.documentElement.classList.contains('locked'), y: window.scrollY, top: document.body.style.top }));
ok(!closed.locked && closed.top === '', 'chiuso il timer, documento sbloccato');
ok(Math.abs(closed.y - y0) <= 2, `posizione dell'elenco ripristinata (${closed.y} ≈ ${y0})`);
ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log('E2E TIMER SCROLL OK');
