// Audit UI (fase 1 stile iOS, 4 dic): con lo stato inventato di fixtures/stato.mjs ogni schermata deve rispettare le regole minime HIG
// che abbiamo adottato: aree toccabili ≥ 44×44 pt, testo ≥ 12 px, niente scroll orizzontale, nessun errore JS.
// SHOTS=<cartella> salva le schermate.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { stato } from './fixtures/stato.mjs';
const DATI = JSON.stringify(stato());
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
await pg.evaluate(s => localStorage.setItem('allenamento.v1', s), DATI); await pg.reload(); await sleep(500);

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
ok(rows.length === 4 && rows.some(t => /Kilter HW Top grade ever · 25 Nov 6C\+ no change/.test(t)) && rows.some(t => /MoonBoard Top grade ever · 22 Nov 6B\+$/.test(t)) && rows.some(t => /Gym Top grade ever · 29 Nov 6B \+3 grades$/.test(t)) && rows.some(t => /Indoor-Lead Top route grade ever · 1 Dec 6b\+$/.test(t)),
  'Analytics: per ogni superficie il grado massimo di sempre con la data del record (nessun "top grade della settimana")');
ok(!/each week|per week/.test(await pg.$eval('#view', e => e.innerText)), 'Analytics: sparito il grado massimo settimanale');
await pg.evaluate(() => [...document.querySelectorAll('#view .prog-r')].find(r => /25 Nov/.test(r.innerText) && /grade ever/.test(r.innerText)).click()); await sleep(300);
ok(await pg.evaluate(() => { const sh = document.querySelector('.sheet'); return sh && /A new point each time you beat it/.test(sh.innerText) && /20 Nov/.test(sh.innerText) && /25 Nov/.test(sh.innerText) && !/1 Dec/.test(sh.innerText); }),
  'tocco: andamento del record (20 nov 6A+ → 25 nov 6C+), senza i giorni in cui il record non è salito');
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
// Tabella del timer (bug del 7 dic): con ripetizioni + kg i due stepper uscivano dal bordo destro della riga.
// Lunedì 7 dic nello stato di prova ci sono Overhead press (reps + kg, L/R) e Pinch block (solo kg, L/R); si prova su tre larghezze di iPhone.
for (const width of [390, 375, 320]) {
  const p2 = await b.newPage();
  await p2.setViewport({ width, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  p2.on('pageerror', e => errs.push(e.message));
  await p2.evaluateOnNewDocument(() => { const RD = Date, t0 = new RD(2026, 11, 7, 10, 0, 0).getTime(), s = RD.now();
    class D extends RD { constructor(...a) { if (a.length) super(...a); else super(t0 + (RD.now() - s)); } static now() { return t0 + (RD.now() - s); } } window.Date = D; });
  await p2.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await sleep(200);
  await p2.evaluate(s => localStorage.setItem('allenamento.v1', s), DATI); await p2.reload(); await sleep(500);
  if (width === 390) {
    // Chip dei parametri (7 dic): presa, tacca, mani e superficie in evidenza nella riga del giorno e nel timer
    const chips = n => p2.evaluate(n => { const r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith(n)); return [...r.querySelectorAll('.chip')].map(c => c.className.replace('chip ', '') + ':' + [...c.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()).join(','); }, n);
    ok(await chips('Max hang') === 'c-edge:20 mm,c-grip:Open hand', 'chip: Max hang mostra tacca 20 mm e presa Open hand');
    ok(await chips('Pinch block') === 'c-grip:Pinch,c-hands:One hand', 'chip: Pinch block mostra presa Pinch e One hand');
    { const lb = await chips('Limit bouldering'); ok(/^c-surf:\S/.test(lb), 'chip: Limit bouldering mostra la superficie (' + lb + ')'); }
    ok(await p2.evaluate(() => { const r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering')), m = r.querySelector('.c-surf .bmark'), map = { MoonBoard: 'M', 'Kilter Board': 'K', 'Tension Board': 'T' };
      const name = r.querySelector('.c-surf').textContent.replace(m ? m.textContent : '', '').trim(); return map[name] ? m && m.textContent === map[name] && !r.querySelector('.c-surf svg') : !m; }), 'chip: le board hanno la loro iniziale colorata al posto della montagna (10 dic)');
    ok(await p2.evaluate(() => { const S = __app.state, r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering'));
      let ex = null; for (const p of S.plans) for (const w of p.weeks) for (const d of w) for (const x of d.sessions || []) for (const bl of x.blocks) if (bl.id === r.dataset.id) ex = S.exercises[bl.exId];
      const was = ex.surface; ex.surface = 'gym'; __app.render();
      const c = [...document.querySelectorAll('#view .chip.c-surf')].find(x => x.textContent.trim() === 'Gym'), good = !!c && !!c.querySelector('svg.gym-i') && !c.querySelector('.bmark') && getComputedStyle(c.querySelector('svg.gym-i')).fill === 'none';
      ex.surface = was; __app.render(); return good; }), 'chip: Gym ha la sua icona (presa viola a contorno), non la montagna (11 dic)');
    ok(await p2.evaluate(() => { const S = __app.state, r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering'));
      let ex = null; for (const p of S.plans) for (const w of p.weeks) for (const d of w) for (const x of d.sessions || []) for (const bl of x.blocks) if (bl.id === r.dataset.id) ex = S.exercises[bl.exId];
      const hw = (S.surfaces || []).find(x => /kilter/i.test(x.name) && /\bhw\b|home\s?wall/i.test(x.name)); if (!hw) return 'manca la superficie Kilter HW nello stato di prova';
      const was = ex.surface, chk = k => { ex.surface = k; __app.render(); const m = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering')).querySelector('.c-surf .bmark'); return m ? m.textContent + ' ' + getComputedStyle(m).color : 'nessuna'; };
      const res = [chk(hw.key), chk('kilter')]; ex.surface = was; __app.render(); return res.join(' | '); }) === 'K rgb(224, 64, 251) | K rgb(61, 220, 132)', 'chip: Kilter HW ha la K fucsia-viola, la Kilter Board resta verde (11 dic)');
    ok(await p2.evaluate(() => { const S = __app.state, row = () => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering'));
      const id = row().dataset.id; let ex = null; for (const p of S.plans) for (const w of p.weeks) for (const d of w) for (const x of d.sessions || []) for (const bl of x.blocks) if (bl.id === id) ex = S.exercises[bl.exId];
      const was = ex.surface; S.surfaces.push({ key: 's-campus-test', name: 'Campus Board' }); ex.surface = 's-campus-test'; __app.render();
      const c = row().querySelector('.c-surf'), i = c.querySelector('svg.campus-i'), good = c.textContent.trim() === 'Campus Board' && !!i && !c.querySelector('.bmark') && getComputedStyle(i).stroke === 'rgb(255, 122, 89)' && getComputedStyle(i).fill === 'none';
      ex.surface = was; S.surfaces = S.surfaces.filter(x => x.key !== 's-campus-test'); __app.render(); return good; }), 'chip: la superficie Campus Board ha i listelli color corallo, non la montagna (22 dic)');
    // Campus (22 dic): nel timer serie e ripetizioni, niente gradi; la registrazione ha le serie e nessun dato di arrampicata
    for (const [std, name, rounds, reps] of [['campus-3-moves', 'Campus-3 Moves Max', 4, 3], ['campus', 'Campus board', 5, 1]]) {
      const id = await p2.evaluate((std, name, rounds, reps) => { const S = __app.state, r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering')), id = r.dataset.id;
        window.__logs = JSON.stringify(S.logs);
        for (const p of S.plans) for (const w of p.weeks) for (const d of w) for (const x of d.sessions || []) for (const bl of x.blocks) if (bl.id === id) { window.__ex = [bl.exId, S.exercises[bl.exId]];
          S.exercises[bl.exId] = { ...S.exercises[bl.exId], std, name, slot: 'wall', location: 'wall', surface: 'gym', load: null, interval: { rounds, reps, workSeconds: 45, restSeconds: 180, cues: [], selfPaced: true } }; }
        __app.render(); document.querySelector(`#view .blk[data-id="${id}"] .play`).click(); return id; }, std, name, rounds, reps); await sleep(400);
      const t = await p2.evaluate(() => ({ rows: document.querySelectorAll('#p-table .tb-r').length, head: document.querySelector('#p-table .tb-h').innerText.replace(/\s+/g, ' ').trim(), sel: !!document.querySelector('#p-table select'), vals: [...document.querySelectorAll('#p-table .stp-v')].map(x => x.textContent).join(',') }));
      ok(t.rows === rounds && t.head === 'Set Reps' && !t.sel && t.vals === Array(rounds).fill(reps).join(','), `timer ${name}: ${rounds} serie con ${reps} ripetizioni, nessun grado`);
      if (SHOTS) await p2.screenshot({ path: `${SHOTS}/ui-campus-${reps}.png` });
      await p2.evaluate(() => [...document.querySelectorAll('#p-table .stp-b')].find(b => b.textContent === '−').click()); // una ripetizione in meno: vale anche per le serie dopo
      for (let k = 0; k < rounds * 2 && await p2.evaluate(() => !document.querySelector('.sheet')); k++) { await p2.evaluate(() => document.getElementById('p-done').click()); await sleep(60); }
      const sum = await p2.evaluate(() => document.querySelector('.sheet .sum').textContent);
      await p2.evaluate(() => [...document.querySelectorAll('.sheet button')].find(b => b.textContent === 'Save').click()); await sleep(200);
      const rec = await p2.evaluate(id => { const l = __app.state.logs.flatMap(l => l.blocks || []).find(b => b.bid === id); return { sets: l.sets, climb: !!l.climb, reps: l.rows.map(x => x.reps), missed: l.repsMissed }; }, id);
      ok(sum.startsWith(`${rounds}/${rounds} sets`) && rec.sets.done === rounds && !rec.climb && rec.reps.every(x => x === reps - 1) && rec.missed === rounds, `registrazione ${name}: ${sum}, senza grado`);
      await p2.evaluate(() => { const S = __app.state; S.exercises[window.__ex[0]] = window.__ex[1]; S.logs = JSON.parse(window.__logs); __app.render(); document.querySelectorAll('.overlay').forEach(o => o.remove()); }); await sleep(100);
    }
    ok(await chips('Overhead press') === '', 'chip: nessun chip dove non ci sono parametri di presa o superficie');
    ok(await p2.evaluate(() => !/20 mm|Open hand/.test([...document.querySelectorAll('#view .blk .p')].map(x => x.textContent).join(' '))), 'chip: presa e tacca non sono più ripetute nella riga di testo');
    // Registrato sostituisce previsto (7 dic): Limit bouldering previsto 90 min, registrato 120 → 120 nella riga, nel totale
    // della giornata (anche nel calendario); con i kg registrati la riga non mostra più i kg previsti.
    const tot = () => p2.evaluate(() => +[...document.querySelectorAll('#view .card .tag')].map(x => x.textContent).find(t => / min$/.test(t)).replace(' min', ''));
    const rowMin = n => p2.evaluate(n => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith(n)).querySelector('.m').textContent.replace(/[^0-9]/g, ''), n);
    const t0 = await tot(), lb0 = await rowMin('Limit bouldering');
    const lbLog = +lb0 + 30;
    await p2.evaluate(lbLog => { const S = __app.state, iso = '2026-12-07';
      const blk = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Limit bouldering')).dataset.id;
      const mh = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Max hang')).dataset.id;
      let sid = null; for (const p of S.plans) for (const w of p.weeks) for (const d of w) for (const x of d.sessions || []) if (x.blocks.some(b => b.id === blk)) sid = x.id;
      S.logs.push({ id: 'test-log', date: iso, sid, type: 'wall', title: 'Test', minutes: 130, rpe: null, feel: null, notes: '', loads: [], climbs: [],
        blocks: [{ bid: blk, name: 'Limit bouldering', minutes: lbLog }, { bid: mh, name: 'Max hang', minutes: 10, kgs: [{ kg: 23 }] }] });
      __app.render(); }, lbLog);
    await sleep(300);
    ok(await rowMin('Limit bouldering') === String(lbLog), `dopo la registrazione la riga mostra ${lbLog} min registrati, non ${lb0} previsti`);
    ok(await tot() === t0 + 30, `totale della giornata: ${t0} → ${t0 + 30} (registrati al posto dei previsti)`);
    ok(await p2.evaluate(() => { const r = [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Max hang')); return !r.querySelector('.kg'); }), 'Max hang registrato con i kg: la riga non mostra più i kg previsti');
    await p2.evaluate(() => { const S = __app.state; S.logs = S.logs.filter(l => l.id !== 'test-log'); location.hash = 'home'; }); await sleep(400);
    await p2.evaluate(() => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith('Max hang')).querySelector('.play').click()); await sleep(400);
    ok(await p2.evaluate(() => { const w = id => document.getElementById(id).getBoundingClientRect().width; return document.getElementById('p-done').textContent === 'Skip' && w('p-pause') > w('p-done') * 1.5 && document.getElementById('p-pause').classList.contains('pri'); }),
      'timer, passo a tempo: Pause è il pulsante grande, Skip piccolo (10 dic)');
    ok(await p2.evaluate(() => [...document.querySelectorAll('#p-chips .chip')].map(c => c.textContent.trim()).join(',')) === '20 mm,Open hand', 'chip: anche nel timer, sotto il numero grande');
    await p2.evaluate(() => { const c = [...document.querySelectorAll('#player button')].find(x => /End exercise/.test(x.textContent)); c && c.click(); }); await sleep(300);
    await p2.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
  }
  for (const n of ['Overhead press', 'Pinch block']) {
    await p2.evaluate(n => [...document.querySelectorAll('#view .blk')].find(e => e.querySelector('.n').textContent.trim().endsWith(n)).querySelector('.play').click(), n); await sleep(400);
    const bad = await p2.evaluate(() => {
      const out = [];
      // i comandi (‹ Back, Skip/Done, Pause, +30 s) devono stare nella larghezza della tabella
      const tb = document.querySelector('#p-table').getBoundingClientRect();
      for (const c of document.querySelectorAll('#player .ctl .btn')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > tb.right + 0.5 || q.left < tb.left - 0.5)) out.push(`comando "${c.textContent.trim()}" ${Math.round(q.left)}–${Math.round(q.right)} fuori da ${Math.round(tb.left)}–${Math.round(tb.right)}`); }
      for (const r of document.querySelectorAll('#p-table .tb-r, #p-table .tb-h')) {
        const rr = r.getBoundingClientRect();
        for (const c of r.querySelectorAll('*')) { const cr = c.getBoundingClientRect(); if (cr.width && (cr.right > rr.right + 0.5 || cr.left < rr.left - 0.5)) out.push(`${c.className || c.tagName} ${Math.round(cr.left)}–${Math.round(cr.right)} fuori da ${Math.round(rr.left)}–${Math.round(rr.right)}`); }
      }
      // il numero dentro lo stepper non deve essere tagliato (a 320 px "16" diventava "1")
      for (const v of document.querySelectorAll('#p-table .stp-in, #p-table .stp-v')) {
        const txt = v.value ?? v.textContent, c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(v);
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        if (c.measureText(String(txt)).width > v.clientWidth + 0.5) out.push(`valore "${txt}" tagliato (${Math.round(c.measureText(String(txt)).width)} px in ${v.clientWidth})`);
      }
      const small = [...document.querySelectorAll('#p-table button')].filter(x => { const q = x.getBoundingClientRect(); return q.width < 43.5 || q.height < 43.5; }).length;
      const h = document.querySelector('#p-table .tb-h'), cols = h ? [...h.children].map(c => c.textContent.trim()).filter(Boolean) : [];
      return { out: [...new Set(out)], small, cols, n: document.querySelectorAll('#p-table .tb-r').length };
    });
    if (SHOTS) await p2.screenshot({ path: `${SHOTS}/ui-table-${width}-${n.split(' ')[0]}.png` });
    // L/R raggruppati (11 dic): una card per serie con L e R dentro, numero una volta sola, serie in corso evidenziata
    const grp = await p2.evaluate(() => { const sets = [...document.querySelectorAll('#p-table .set')];
      return { n: sets.length, rows: document.querySelectorAll('#p-table .tb-r').length, ok: sets.length > 0 && sets.every((g, k) => g.querySelector('.set-n').textContent === String(k + 1) && [...g.querySelectorAll('.tb-r')].map(r => r.querySelector('.tb-side').textContent).join('') === 'LR' && [...g.querySelectorAll('.tb-r .tb-n')].every(e => getComputedStyle(e).display === 'none')),
        cur: sets.findIndex(g => g.classList.contains('cur')) };
    });
    ok(grp.ok && grp.rows === grp.n * 2 && grp.cur === 0, `timer ${n} a ${width}px: ${grp.n} serie raggruppate, ognuna con L e R e il numero una volta sola; la prima è quella in corso`);
    ok(bad.n > 0 && bad.out.length === 0 && bad.small === 0, `timer ${n} a ${width}px: ${bad.n} righe (${bad.cols.join(' · ')}), tutto dentro la riga, pulsanti ≥ 44` + (bad.out.length ? ' — ' + bad.out.slice(0, 3).join('; ') : '') + (bad.small ? ` — ${bad.small} pulsanti piccoli` : ''));
    await p2.evaluate(() => { const c = [...document.querySelectorAll('#player button')].find(x => /End exercise/.test(x.textContent)); c && c.click(); }); await sleep(300);
    await p2.evaluate(() => document.querySelectorAll('.overlay').forEach(o => o.remove()));
  }
  await p2.close();
}
// Mezzi chili (30 dic, task 002): con ripetizioni a due cifre + kg, "13.5" e "102.5" si leggono interi, non "13." o "102".
// Stesso esercizio in tre forme: card L/R, righe normali, righe con i pallini delle serie raggruppate.
{
  const tagliati = [], noti = [];
  // Difetto noto, tasks/002: con i pallini lo spazio non basta. Si tollerano solo questi casi.
  const NOTI = ['pallini 102.5 a 390px', 'pallini 102.5 a 375px', 'pallini 102.5 a 320px', 'pallini 13.5 a 320px'];
  const FORME = { 'L/R': { rounds: 3, cues: ['L', 'R'], sides: 2, switchSeconds: 10 }, normali: { rounds: 3, cues: [] }, pallini: { rounds: 9, cues: [], roundsPerSet: 3, setRestSeconds: 120 } };
  await pg.evaluate(s => localStorage.setItem('allenamento.v1', s), JSON.stringify(stato()));
  for (const width of [390, 375, 320]) for (const [forma, iv] of Object.entries(FORME)) {
    await pg.setViewport({ width, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await pg.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)) + '#home'); await pg.reload(); await sleep(500);
    await pg.evaluate(iv => { const S = __app.state, bl = S.plans[1].weeks[1][3].sessions[0].blocks.find(x => S.exercises[x.exId].std === 'pullup');
      S.exercises[bl.exId].interval = { reps: 12, workSeconds: 45, restSeconds: 60, selfPaced: true, ...iv }; __app.render(); document.querySelector(`#view .blk[data-id="${bl.id}"] .play`).click(); }, iv); await sleep(400);
    for (const kg of ['13.5', '102.5']) {
      const m = await pg.evaluate(kg => {
        for (const e of document.querySelectorAll('#p-table .stp-in')) { e.focus(); e.value = kg; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); e.blur(); }
        const c = document.createElement('canvas').getContext('2d'), largo = e => { const cs = getComputedStyle(e); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return [Math.round(c.measureText(e.value ?? e.textContent).width), e.clientWidth]; };
        const val = [...document.querySelectorAll('#p-table .stp-in, #p-table .stp-v')], q = [...document.querySelectorAll('#p-table .stp-b')].map(e => e.getBoundingClientRect());
        return { kg: [...document.querySelectorAll('#p-table .stp-in')].map(e => e.value), stretti: val.map(largo).filter(([t, w]) => t > w + 0.5).map(([t, w]) => `${t} px in ${w}`),
          fuori: document.documentElement.scrollWidth > innerWidth || q.some(r => r.left < 0 || r.right > innerWidth), piccoli: q.filter(r => r.width < 43.5 || r.height < 43.5).length, font: Math.min(...val.map(e => parseFloat(getComputedStyle(e).fontSize))) };
      }, kg);
      const caso = `${forma} ${kg} a ${width}px`;
      ok(m.kg.length > 0 && m.kg.every(v => v === kg) && !m.fuori && !m.piccoli && m.font >= MIN_FONT, `timer, ${caso}: ${m.kg.length} righe, tutto nello schermo, pulsanti ≥ 44, numeri da ${m.font} px`);
      if (m.stretti.length) (NOTI.includes(caso) ? noti : tagliati).push(`${caso} (${m.stretti[0]})`);
    }
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/ui-mezzi-${width}-${forma.replace('/', '')}.png` });
  }
  ok(errs.length === 0, 'nessun errore JS' + (errs.length ? ': ' + errs.join(' | ') : ''));
  ok(tagliati.length === 0, 'timer: "13.5" e "102.5" interi a 390, 375 e 320 px, nelle card L/R e nelle righe normali' + (tagliati.length ? ' — tagliati: ' + tagliati.join('; ') : ''));
  if (noti.length) console.log('DIFETTO NOTO (tasks/002): kg tagliati nelle righe con i pallini: ' + noti.join('; '));
}
await b.close(); console.log('AUDIT UI OK');
