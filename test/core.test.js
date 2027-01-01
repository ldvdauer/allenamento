const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const fs = require('node:fs');
const FIXTURE = fs.readFileSync(require.resolve('./fixture.yaml'), 'utf8');

// Come fa l'app all'import: la prima sessione cade nella data indicata dal file.
const imported = () => { const r = C.importYaml(FIXTURE); r.plan.startDate = C.startForFirst(r.plan, r.firstSession); return r; };
const exMapOf = r => Object.fromEntries(r.exercises.map(e => [e.id, e]));
const weekMinutes = w => w.reduce((t, d) => t + d.sessions.reduce((a, s) => a + C.sessionMinutes(s), 0), 0);
const errorsOf = (text, opts) => { try { C.importYaml(text, opts); return []; } catch (e) { return e.errors || [e.message]; } };

test('import YAML: struttura del piano di esempio', () => {
  const { plan, exercises } = imported();
  assert.equal(plan.title, 'Piano di esempio');
  assert.equal(plan.startDate, '2026-11-16');
  assert.equal(plan.weeks.length, 3);
  const blocks = plan.weeks.flat().flatMap(d => d.sessions.flatMap(s => s.blocks));
  assert.equal(exercises.length, blocks.length); // ogni esercizio di ogni sessione è un'istanza privata
  assert.equal(new Set(blocks.map(b => b.exId)).size, blocks.length);
  assert.deepEqual(plan.weeks.map(weekMinutes), [91, 91, 91]); // Overhead press: 1 serie L+R = 2 min
  assert.deepEqual(plan.weeks[0].map(d => d.sessions.length), [1, 0, 1, 1, 0, 1, 0]);
  assert.deepEqual(plan.weeks[0][0].sessions[0].blocks.map(b => b.minutes), [7, 30, 2]);
});

test('import YAML: parametri del timer, carico, lati, superficie, nota', () => {
  const r = C.importYaml(`title: T
weeks: 2
days:
  - week: all
    day: Tuesday
    title: Dita
    exercises:
      - name: Sloper hang
        sets: 4
        work: 7s
        rest: 3min
        load: 82.5% sloper
        note: margine 2-3"
      - name: Pinch block
        sets: 3
        work: 7
        rest: 1'15"
        sides: L/R
        load: 75% pinch
      - name: Set tecnici al flash
        sets: 6
        rounds: 3
        work: done
        rest: 2min
        set_rest: 5min
      - name: Board
        surface: MoonBoard
      - test: half-crimp
`);
  const ex = exMapOf(r), s = r.plan.weeks[1][1].sessions[0], [a, b, c, d, t] = s.blocks.map(x => ex[x.exId]);
  assert.equal(s.title, 'Dita');
  assert.equal(r.plan.weeks[0][1].sessions.length, 1); // "all" = tutte le settimane
  assert.deepEqual(a.interval, { rounds: 4, workSeconds: 7, restSeconds: 180, cues: [] });
  assert.deepEqual(a.load, { ref: 'sl', mode: 'hang', pct: 82.5, test: false });
  assert.equal(s.blocks[0].note, 'margine 2-3"');
  assert.equal(s.blocks[0].minutes, C.intervalMinutes(a.interval)); // minuti calcolati dal timer se non scritti
  assert.equal(a.std, 'sloper-hang');
  assert.deepEqual(b.interval.cues, ['L', 'R']);
  assert.equal(b.interval.restSeconds, 75);
  assert.deepEqual(b.load, { ref: 'pinch', mode: 'lift', pct: 75, test: false });
  assert.deepEqual(c.interval, { rounds: 18, workSeconds: 45, restSeconds: 120, selfPaced: true, roundsPerSet: 3, setRestSeconds: 300, cues: [] });
  assert.equal(C.describe(c), '6 sets × 3 · rest 2\' / 5\' between sets');
  assert.equal(d.surface, 'moonboard');
  assert.equal(s.blocks[3].minutes, C.STD.board.minutes); // senza timer: minuti predefiniti dell'esercizio standard
  assert.equal(t.name, 'Test: Half-crimp');
  assert.equal(t.load.test, true);
  assert.equal(s.blocks[4].note, 'Increasing load');
});

test('import YAML: tutti gli errori, con il punto esatto, e nessun risultato parziale', () => {
  const errs = errorsOf(`title: Prova
weeks: 3
days:
  - week: 1-4
    day: tue
    exercises:
      - name: Sloper hang
        sets: 4
        work: 7 secondi
        load: 80% slopr
  - week: 2
    day: lun
    exercises:
      - name: Board
        minutez: 30
  - week: 2
    day: wed
    exercises:
      - test: pinch
        load: 70% pinch
  - week: 2
    day: wed
    exercises:
      - name: Custom
`);
  const has = re => assert.ok(errs.some(e => re.test(e)), re + ' in\n' + errs.join('\n'));
  has(/day 1 .*week: "1-4" is not valid/);
  has(/exercise 1 "Sloper hang": work: "7 secondi" is not a duration/);
  has(/load: "80% slopr" should look like/);
  has(/day: "lun" is not valid/);
  has(/"Board": unknown field "minutez"/);
  has(/a test has no load/);
  has(/week 2, wed is already described/);
  has(/"Custom": minutes: required/);
  assert.equal(errs.length, 8);
  assert.match(errorsOf('title: x\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: X\n        minutes: 60\n        sets: 2\n        work: 7s')[0], /minutes: remove it, with a timer the minutes are calculated/);
  assert.match(errorsOf('title: x\nweeks: 2\ndays:\n  - week: 1\n   day: mon')[0], /^line \d+: /);
  for (const bad of ['', 'ciao', '[]', 'title: x', '{"title":"x","isForSelf":true,"weeks":[[]]}'])
    assert.ok(errorsOf(bad).length > 0, JSON.stringify(bad));
  assert.match(errorsOf('{"title":"x","isForSelf":true,"weeks":[[]]}')[0], /Blok Sessions plans are no longer supported/);
  assert.match(errorsOf('title: x\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: X\n        sets: 2\n        work: 7s\n        reps: 3')[0], /either work .* or reps/);
});

test('YAML: durate e settimane', () => {
  for (const [v, s] of [['7s', 7], ['45 s', 45], ['3min', 180], ['3 min', 180], ['1min30s', 90], ['1m30', 90], ["2'", 120], ['1\'30"', 90], [90, 90], ['7"', 7]]) assert.equal(C.parseDuration(v), s, v);
  for (const v of ['7 secondi', '-3', 'abc', 1.5, null]) assert.equal(C.parseDuration(v), null, String(v));
  assert.deepEqual(C.parseWeeks('1-2,4', 4), [1, 2, 4]);
  assert.deepEqual(C.parseWeeks(3, 4), [3]);
  assert.deepEqual(C.parseWeeks('all', 3), [1, 2, 3]);
  for (const v of ['0', '5', '3-1', 'x', '1-5']) assert.equal(C.parseWeeks(v, 4), null, v);
  assert.equal(C.fmtWeeks([1, 2, 3, 5]), '1-3,5');
  assert.equal(C.fmtWeeks([2]), 2);
});

test('YAML: export → import senza perdite, sessioni uguali raggruppate', () => {
  const a = imported(), text = C.exportYaml(a.plan, exMapOf(a));
  assert.match(text, /\ndays:\n/);
  assert.match(text, /\n  - week: 1-3\n    day: wed\n/); // la stessa giornata in tre settimane si scrive una volta
  assert.match(text, /first_session: "2026-11-16"/);
  const b = C.importYaml(text), shape = (r, m) => r.plan.weeks.map(w => w.map(d => d.sessions.map(s => [s.title || '', s.blocks.map(x => {
    const e = m[x.exId]; return [C.exName(e), e.std, x.minutes, x.note || '', e.interval, e.load, e.surface || ''];
  })])));
  assert.deepEqual(shape(b, exMapOf(b)), shape(a, exMapOf(a)));
  assert.equal(b.firstSession, '2026-11-16');
});

test('date: posizione nel piano, prima sessione in un giorno qualsiasi', () => {
  assert.equal(C.mondayOf('2026-11-14'), '2026-11-09');
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  const { plan } = imported();
  assert.equal(C.locate(plan, '2026-11-15'), null);
  assert.deepEqual(C.locate(plan, '2026-11-16'), { w: 0, d: 0 });
  assert.deepEqual(C.locate(plan, '2026-11-25'), { w: 1, d: 2 });
  assert.equal(C.locate(plan, '2026-12-07'), null);
  assert.equal(C.dateOf(plan, 2, 6), '2026-12-06');
  const rest = { startDate: '2026-11-16', weeks: [[{ sessions: [] }, { sessions: [{ blocks: [] }] }, ...Array.from({ length: 5 }, () => ({ sessions: [] }))]] };
  assert.equal(C.firstSessionDate(rest), '2026-11-17');
  assert.equal(C.startForFirst(rest, '2026-11-18'), '2026-11-17'); // prima sessione mercoledì 18
});

test('carichi: formula del foglio Google', () => {
  const maxes = { bw: 70, oh: 30, pinchL: 20, pinchR: 24, wrist: 22 };
  const oh = C.inferLoad('Open hand 20 mm 7"', '4 × 7" · 85% max · margine 2-3"');
  assert.deepEqual(oh, { ref: 'oh', mode: 'hang', pct: 85, test: false });
  assert.equal(C.loadKg(oh, '85% max', maxes), 15); // (70+30)*0.85-70
  const sl = C.inferLoad('Sloper BM2000 7"', '4 × 7" · 82,5% max');
  assert.equal(sl.pct, 82.5);
  assert.equal(C.loadKg(sl, '', maxes), null); // massimale sloper mancante
  const pinch = C.inferLoad('Pinch block 7"', '3 × 7" per mano · 75% max');
  assert.equal(C.loadKg(pinch, 'SX · 75% max', maxes), 15);
  assert.equal(C.loadKg(pinch, 'DX · 75% max', maxes), 18);
  const low = C.loadKg({ ref: 'oh', mode: 'hang', pct: 60 }, '', maxes);
  assert.equal(low, -10); // sotto il peso corporeo: scarico
  assert.equal(C.fmtKg(low), '-10 kg');
  assert.equal(C.fmtKg(12.5), '+12.5 kg');
  assert.equal(C.inferLoad('TEST open hand 20 mm 7"', 'TEST · Carico crescente').test, true);
  assert.equal(C.inferLoad('Nordic curl', '2 × 4'), null);
  assert.equal(C.loadKg(oh, '', { oh: 30 }), null); // senza peso corporeo
});

test('massimali: vale l\'ultimo test per data', () => {
  const m = C.latestMaxes([{ key: 'oh', date: '2026-11-16', value: 30 }, { key: 'oh', date: '2026-12-07', value: 32 }, { key: 'bw', date: '2026-11-01', value: 70 }]);
  assert.deepEqual(m, { oh: 32, bw: 70 });
});

test('player: passi per hang a tempo, ripetizioni e serie raggruppate', () => {
  const ex = {
    hang: { id: 'hang', name: 'Hang', interval: { rounds: 3, workSeconds: 7, restSeconds: 180, cues: ['85% max'] } },
    reps: { id: 'reps', name: 'Press', interval: { rounds: 2, workSeconds: 45, restSeconds: 120, selfPaced: true, reps: 6, cues: ['L', 'R'] } },
    free: { id: 'free', name: 'Limit', prescription: 'qualità', interval: null },
    sets: { id: 'sets', name: 'Set', interval: { rounds: 6, workSeconds: 60, restSeconds: 120, selfPaced: true, roundsPerSet: 3, setRestSeconds: 300, cues: ['a', 'b', 'c'] } },
  };
  const s = C.buildSteps([{ exId: 'free', minutes: 20 }, { exId: 'hang', minutes: 10 }, { exId: 'reps', minutes: 4 }], ex, 10);
  assert.deepEqual(s.map(x => x.kind + (x.prep ? '*' : '')), ['free', 'rest*', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work']);
  assert.equal(s[0].seconds, 1200);
  assert.equal(s[1].seconds, 10);
  assert.equal(s[7].afterBlock, true); // recupero prima dell'esercizio successivo
  assert.equal(s[8].cue, 'L');
  assert.equal(s[10].cue, 'R');
  assert.equal(s[10].selfPaced, true);
  // l'ultimo passo della sessione non è un recupero
  assert.equal(s[s.length - 1].kind, 'work');
  const g = C.buildSteps([{ exId: 'sets', minutes: 30 }], ex, 10);
  assert.deepEqual(g.filter(x => x.kind === 'rest').map(x => x.seconds), [120, 120, 300, 120, 120]);
  assert.equal(C.buildSteps([{ exId: 'manca', minutes: 5 }], ex).length, 0);
  assert.equal(C.intervalMinutes(ex.hang.interval), 7); // 21" + 360" → 7 min
});

test('validazione di un backup', () => {
  const r = imported();
  assert.equal(C.validState({ plans: [r.plan], exercises: {}, logs: [], tests: [] }), true);
  assert.equal(C.validState({ plans: [{}], exercises: {}, logs: [], tests: [] }), false);
  assert.equal(C.validState(null), false);
});

test('sessioni: id stabili, copie con id nuovi, superficie dedotta dal nome', () => {
  const { plan, exercises } = imported();
  const all = plan.weeks.flatMap(w => w.flatMap(d => d.sessions));
  assert.equal(new Set(all.map(s => s.id)).size, all.length);
  const copy = C.cloneSession(all[0]);
  assert.notEqual(copy.id, all[0].id);
  assert.deepEqual(copy.blocks.map(b => b.exId), all[0].blocks.map(b => b.exId));
  assert.equal(exercises.find(e => e.std === 'limit').surface, 'moonboard');
  assert.equal(exercises.find(e => e.std === 'press').surface, '');
  assert.equal(C.inferSurface('Volume Kilter Board'), 'kilter');
  assert.equal(C.inferSurface('Tension 40°'), 'tension');
  assert.equal(C.inferSurface('Blocchi su roccia'), 'outdoor');
});

test('date: validISO rifiuta formati e date inesistenti', () => {
  assert.equal(C.validISO('2026-11-14'), '2026-11-14');
  for (const bad of ['2026-02-30', '2026-13-01', '14/11/2026', '', null, undefined]) assert.equal(C.validISO(bad), null);
});

test('assi: estremi e passi puliti', () => {
  assert.deepEqual(C.niceRange(0, 413), { min: 0, max: 600, step: 200 });
  assert.deepEqual(C.niceRange(0, 10), { min: 0, max: 10, step: 5 });
  assert.deepEqual(C.niceRange(12.5, 18), { min: 12, max: 18, step: 2 });
  assert.deepEqual(C.niceRange(15, 15), { min: 14, max: 16, step: 1 }); // un solo valore
  assert.deepEqual(C.niceRange(0, 0), { min: 0, max: 1, step: 0.5 });
  const r = C.niceRange(-10, 4.5);
  assert.ok(r.min <= -10 && r.max >= 4.5);
});

test('analisi: settimane, carico sRPE e aderenza al piano', () => {
  const { plan } = imported();
  const extras = [{ id: 'x1', date: '2026-11-17', type: 'wall', period: 'base', blocks: [{ id: 'b', exId: 'e', minutes: 45 }] },
    { id: 'x2', date: '2026-11-18', type: 'wall', period: 'base', blocks: [] }];
  const sched = C.scheduled(plan, extras);
  assert.equal(sched.length, 13); // 4 a settimana × 3 + 1 extra (quella senza esercizi non conta)
  const mon = plan.weeks[0][0].sessions[0], wed = plan.weeks[0][2].sessions[0];
  const logs = [
    { date: '2026-11-16', sid: mon.id, type: 'wall', minutes: 60, rpe: 8, feel: 4 },
    { date: '2026-11-19', sid: wed.id, type: 'skills', minutes: 50, rpe: 6, feel: 2 }, // fatta il giorno dopo: conta lo stesso
    { date: '2026-11-17', sid: 'x1', type: 'wall', minutes: 40, rpe: null, feel: null },
    { date: '2026-11-24', type: 'nonesiste', minutes: 30, rpe: 5, feel: null }, // registrazione manuale
    { date: '2026-11-10', type: 'wall', minutes: 99, rpe: 9 }, // prima del periodo
    { date: '2026-12-01', type: 'wall', minutes: 99, rpe: 9 }, // dopo il periodo
  ];
  const wk = C.weeklyStats(logs, sched, '2026-11-16', '2026-11-29');
  assert.deepEqual(wk, [
    { week: '2026-11-16', sessions: 3, minutes: 150, load: 780, rpe: 7, feel: 3, plannedMinutes: 136, plannedSessions: 5 },
    { week: '2026-11-23', sessions: 1, minutes: 30, load: 150, rpe: 5, feel: null, plannedMinutes: 91, plannedSessions: 4 },
  ]);
  // al 19 nov erano in programma 4 sessioni (lun, extra di martedì, mer, gio) e 3 hanno una registrazione
  const sum = C.summary(logs, sched, '2026-11-16', '2026-11-29', '2026-11-19');
  assert.deepEqual(sum, { sessions: 4, minutes: 180, rpe: 19 / 3, rpeN: 3, feel: 3, due: 4, dueDone: 3 });
  assert.deepEqual(C.weeklyStats([], [], '2026-11-20', '2026-11-10'), []);
  assert.deepEqual(C.summary([], [], '2026-11-16', '2026-11-29', '2026-11-19'), { sessions: 0, minutes: 0, rpe: null, rpeN: 0, feel: null, due: 0, dueDone: 0 });
});

test('analisi: carichi per esercizio e lato', () => {
  assert.deepEqual(C.parseLoads('SX 15 kg · DX 18,5 kg'), [{ side: 'L', kg: 15 }, { side: 'R', kg: 18.5 }]);
  assert.deepEqual(C.parseLoads('L 15 kg · R 18.5 kg'), [{ side: 'L', kg: 15 }, { side: 'R', kg: 18.5 }]);
  assert.deepEqual(C.parseLoads('-10 kg'), [{ side: null, kg: -10 }]);
  assert.deepEqual(C.parseLoads('a sensazione'), []);
  assert.deepEqual(C.parseLoads(null), []);
  const logs = [
    { date: '2026-11-23', loads: [{ name: 'Pinch', kg: 'SX 15 kg · DX 18 kg' }] },
    { date: '2026-11-16', loads: [{ name: 'Pinch', kg: 'SX 14 kg · DX 17,5 kg' }, { name: 'Open hand', kg: '+4,5 kg' }] },
    { date: '2026-11-30', loads: [{ name: 'Open hand', kg: '+9 kg' }] }, // fuori periodo
    { date: '2026-11-20' },
  ];
  assert.deepEqual(C.loadSeries(logs, '2026-11-16', '2026-11-29'), [
    { name: 'Open hand', points: [{ date: '2026-11-16', kg: 4.5 }] },
    { name: 'Pinch L', points: [{ date: '2026-11-16', kg: 14 }, { date: '2026-11-23', kg: 15 }] },
    { name: 'Pinch R', points: [{ date: '2026-11-16', kg: 17.5 }, { date: '2026-11-23', kg: 18 }] },
  ]);
});

test('analisi: superfici, blocchi chiusi e grado massimo per settimana', () => {
  const logs = [
    { date: '2026-11-16', climbs: [{ surface: 'moonboard', minutes: 30, top: '7A', sends: 4 }, { surface: 'moonboard', minutes: 10, top: '7A+', sends: 1 }, { surface: 'gym', minutes: 20, top: null, sends: null }] },
    { date: '2026-11-25', climbs: [{ surface: 'moonboard', minutes: 40, top: '6C+', sends: 6 }, { surface: '', minutes: 5, top: '8A' }] },
    { date: '2026-11-02', climbs: [{ surface: 'kilter', minutes: 60, top: '7B', sends: 2 }] }, // fuori periodo
    { date: '2026-11-18' },
  ];
  assert.deepEqual(C.surfaceStats(logs, '2026-11-16', '2026-11-29'), [
    { surface: 'moonboard', minutes: 80, sessions: 2, sends: 11, top: '7A+' },
    { surface: 'gym', minutes: 20, sessions: 1, sends: 0, top: null },
  ]);
  assert.equal(C.GRADES[C.gradeIdx('7C+')], '7C+');
  assert.equal(C.gradeIdx('V10'), -1);
  assert.equal(C.gradeIdx(null), -1);
  assert.equal(C.fmtGrade('7A+', 'font'), '7A+');
});

test('backup: la validazione rifiuta strutture incomplete', () => {
  const { plan } = imported();
  const ok = { plans: [plan], exercises: {}, logs: [], tests: [] };
  assert.equal(C.validState(ok), true);
  assert.equal(C.validState({ ...ok, plans: [{ ...plan, weeks: [[{ sessions: 'no' }]] }] }), false);
  assert.equal(C.validState({ ...ok, plans: [{ ...plan, weeks: [[{ sessions: [{ type: 'wall' }] }]] }] }), false);
  assert.equal(C.validState({ ...ok, logs: null }), false);
});

test('libreria standard: voci valide, versioni e abbinamento dei nomi', () => {
  assert.ok(C.LIBRARY.length >= 48 && C.LIBRARY.length <= 56);
  assert.equal(new Set(C.LIBRARY.map(x => x.key)).size, C.LIBRARY.length);
  for (const x of C.LIBRARY) {
    assert.ok(C.SECTIONS[x.section], x.key);
    assert.ok(x.minutes > 0, x.key);
    if (x.interval) assert.deepEqual(C.normInterval(x.interval), x.interval, x.key); // già in forma normalizzata
  }
  assert.deepEqual(C.STD['max-hang'].interval, { rounds: 4, workSeconds: 7, restSeconds: 180, cues: [] });
  assert.deepEqual(C.STD.flash.interval, { rounds: 18, workSeconds: 45, restSeconds: 120, selfPaced: true, roundsPerSet: 3, setRestSeconds: 300, cues: [] });
  const v = C.stdVariant('limit');
  assert.deepEqual([v.std, v.base, v.name, v.slot, v.interval, v.minutes], ['limit', true, 'Limit bouldering', 'wall', null, 40]);
  C.stdVariant('max-hang').interval.rounds = 9;
  assert.equal(C.STD['max-hang'].interval.rounds, 4); // le versioni non toccano lo standard
  assert.equal(C.stdVariant('nonesiste'), null);
  const cases = { 'Limit Karma': 'limit', 'Limit MoonBoard': 'limit', 'Limit sloper/compressione': 'limit', 'Compressione su sloper': 'technique', 'Tallone su strapiombo': 'technique',
    'Open hand 20 mm 7"': 'max-hang', 'Half-crimp 20 mm 7"': 'max-hang', 'Sloper BM2000 7"': 'sloper-hang', 'Pinch block 7"': 'pinch-lift', 'TEST open hand 20 mm 7"': 'test',
    'Trazioni zavorrate': 'pullup', 'KB press 1 braccio': 'press', 'Croci isometriche': 'iso-fly', 'Croci ai cavi (compressione)': 'fly', 'Push-up zavorrati o dip': 'pushup',
    'Karma a Bleau': 'outdoor', 'Mobilità anche': 'hips', 'Riscaldamento': null, 'Falesia: vie di resistenza': 'outdoor-routes', 'Lead outdoor': 'outdoor-routes', 'Set tecnici al flash': 'flash', 'Technical Triples': 'flash', 'Leg raise alla sbarra': 'leg-raise', 'Croci agli anelli': 'fly', 'Pallof press': 'pallof', 'Qualcosa di mio': null };
  for (const [name, std] of Object.entries(cases)) assert.equal(C.matchStd(name), std, name);
  assert.equal(imported().exercises.find(e => /^Limit/.test(e.name)).std, 'limit');
});

test('test: modelli con parametri propri, senza "zavorra max" nel nome', () => {
  assert.equal(new Set(C.TEST_TEMPLATES.map(t => t.key)).size, C.TEST_TEMPLATES.length);
  for (const t of C.TEST_TEMPLATES) assert.ok(!/zavorra max|· max|\d"/.test(t.name), t.name);
  assert.equal(C.testLabel(C.TEST_TEMPLATES.find(t => t.key === 'oh')), '20 mm · 7" · added weight');
  assert.equal(C.testLabel(C.TEST_TEMPLATES.find(t => t.key === 'onearm')), '22 mm · one hand');
  assert.equal(C.testLabel({ name: 'x', unit: 'kg' }), '');
});

test('progressione e serie per esercizio standard: hang a due mani, lift per lato', () => {
  const rule = { step: 2.5, rpe: 8 };
  assert.deepEqual(C.nextLoad(10, 7, rule, 'hang', 70), { kg: 12, dir: 1 }); // (70+10)×1,025−70 = 12
  assert.deepEqual(C.nextLoad(10, 8.5, rule, 'hang', 70), { kg: 10, dir: 0 });
  assert.deepEqual(C.nextLoad(10, 9.5, rule, 'hang', 70), { kg: 8, dir: -1 });
  assert.deepEqual(C.nextLoad(40, 8, rule, 'lift', 70), { kg: 41, dir: 1 }); // sollevamento: % sul carico, il peso corporeo non c'entra
  assert.deepEqual(C.nextLoad(40, null, rule, 'lift'), { kg: 40, dir: 0 });
  assert.deepEqual(C.nextLoad(10, 7, rule, 'hang', null), { kg: 10.5, dir: 1 }); // senza peso corporeo: % sulla sola zavorra
  assert.equal(C.nextLoad(null, 7, rule, 'lift'), null);
  assert.deepEqual(C.refKeys('lift'), ['liftL', 'liftR']);
  assert.deepEqual(C.refKeys('oh'), ['oh']);
  assert.equal(C.loadKey({ ref: 'lift' }, 'DX · 90%'), 'liftR');
  assert.equal(C.loadKey({ ref: 'lift' }, 'SX'), 'liftL');
  assert.equal(C.loadKey({ ref: 'lift' }, 'R · 90%'), 'liftR');
  assert.equal(C.loadKey({ ref: 'lift' }, 'L'), 'liftL');
  assert.equal(C.loadKg({ ref: 'lift', mode: 'lift', pct: 90 }, 'DX', { liftL: 40, liftR: 50 }), 45);
  assert.equal(C.matchStd('Max lift 20 mm'), 'block-lift');
  assert.deepEqual(C.inferLoad('Max lift 20 mm', '3 × 7" · 90% max'), { ref: 'lift', mode: 'lift', pct: 90, test: false });
  assert.equal(C.STD['max-hang'].interval.cues.length, 0); // sospensioni: due mani, nessun lato
  assert.deepEqual(C.STD['block-lift'].interval.cues, ['L', 'R']);
  const logs = [
    { date: '2026-11-16', blocks: [{ name: 'Half-crimp 85%', key: 'max-hang|hc', label: 'Max hang · Half-crimp', kgs: [{ side: null, kg: 10 }], rpe: 7, mode: 'hang' },
      { name: 'Lift', key: 'block-lift|lift', label: 'Max lift', kgs: [{ side: 'L', kg: 38 }, { side: 'R', kg: 42 }], rpe: 8, mode: 'lift' }, { name: 'Riscaldamento', minutes: 20 }] },
    { date: '2026-11-23', blocks: [{ name: 'Half-crimp 90%', key: 'max-hang|hc', label: 'Max hang · Half-crimp', kgs: [{ side: null, kg: 12 }], rpe: 9, mode: 'hang' }] },
    { date: '2026-11-20', loads: [{ name: 'Open hand 20 mm 7"', kg: '+8 kg' }] },
  ];
  const ls = C.loadSeries(logs, '2026-11-01', '2026-11-30');
  assert.deepEqual(ls.map(x => [x.name, x.points.map(p => p.kg)]), [['Max hang · Half-crimp', [10, 12]], ['Max lift L', [38]], ['Max lift R', [42]], ['Open hand 20 mm 7"', [8]]]);
  assert.deepEqual([C.lastRecord(logs, 'max-hang|hc').date, C.lastRecord(logs, 'max-hang|hc').rpe], ['2026-11-23', 9]);
  assert.equal(C.lastRecord(logs, 'max-hang|oh').kgs[0].kg, 8); // log vecchio ricondotto allo standard dal nome
  assert.equal(C.lastRecord(logs, 'nessuno'), null);
});

test('parametri → riga descrittiva; dalle prescrizioni importate resta solo la nota', () => {
  assert.equal(C.describe({ interval: { rounds: 4, workSeconds: 7, restSeconds: 180, cues: [] }, load: { ref: 'hc', pct: 87.5 } }), '4 × 7" · rest 3\' · 87.5%');
  assert.equal(C.describe({ interval: { rounds: 3, workSeconds: 45, restSeconds: 90, selfPaced: true, reps: 8, cues: [] } }), '3 × 8 reps · rest 1\'30"');
  assert.equal(C.describe({ interval: { rounds: 18, workSeconds: 60, restSeconds: 120, selfPaced: true, roundsPerSet: 3, setRestSeconds: 300, cues: [] } }), '6 sets × 3 · rest 2\' / 5\' between sets');
  assert.equal(C.describe({ interval: { rounds: 2, workSeconds: 30, restSeconds: 45, selfPaced: true, cues: [] } }), '2 round · rest 45"');
  assert.equal(C.describe({ interval: null, load: null }), '');
  assert.equal(C.leftoverNote('4 × 7" · 85% max · margine 2-3"'), 'margine 2-3"');
  assert.equal(C.leftoverNote('2 × 6-8 · rec. 2\''), '');
  assert.equal(C.leftoverNote('6 sets × 3 · rest 2\' / 5\' between sets · slow feet'), 'slow feet');
  assert.equal(C.leftoverNote('3 × 7" per mano · 75% max'), '');
  assert.equal(C.leftoverNote('6 blocchi × 3 rip. · rec. 2\' / 5\' tra blocchi'), '');
  assert.equal(C.leftoverNote('3 serie per lato · singolo movimento'), 'singolo movimento');
  assert.equal(C.leftoverNote('≥ 3 tentativi per problema · stop quando cala la qualità'), '≥ 3 tentativi per problema · stop quando cala la qualità');
  assert.equal(C.leftoverNote('TEST · Carico crescente'), 'Carico crescente');
  assert.equal(C.leftoverNote(''), '');
});

test('cue importati → interruttore SX/DX + nota', () => {
  assert.deepEqual(C.splitCues(['SX · 75% max', 'DX · 75% max']), { sided: true, note: '' });
  assert.deepEqual(C.splitCues(['SX · carico crescente', 'DX · carico crescente']), { sided: true, note: 'carico crescente' });
  assert.deepEqual(C.splitCues(['Lato SX', 'Lato DX']), { sided: true, note: '' });
  assert.deepEqual(C.splitCues(['L · 75% max', 'R · 75% max']), { sided: true, note: '' });
  assert.deepEqual(C.splitCues(['Left', 'Right']), { sided: true, note: '' });
  assert.deepEqual(C.splitCues(['Lato Karma', 'Lato opposto']), { sided: true, note: 'Lato Karma → Lato opposto' });
  assert.deepEqual(C.splitCues(['85% max']), { sided: false, note: '' });
  assert.deepEqual(C.splitCues(['6-8 rip. per braccio']), { sided: false, note: '6-8 rip. per braccio' });
  assert.deepEqual(C.splitCues(['Lettura (flash)', 'Piedi e tecnica', 'Lentezza e controllo']), { sided: false, note: 'Lettura (flash) → Piedi e tecnica → Lentezza e controllo' });
  assert.deepEqual(C.splitCues(['Tieni in compressione']), { sided: false, note: 'Tieni in compressione' });
  assert.deepEqual(C.splitCues([]), { sided: false, note: '' });
  assert.deepEqual(C.splitCues(undefined), { sided: false, note: '' });
});

test('categorie per qualità: libreria, tempo per categoria, volume settimanale', () => {
  // Il riscaldamento non è una categoria e non ha esercizi generici in libreria
  assert.equal(C.SECTIONS.warmup, undefined);
  assert.equal(C.STD['warmup-wall'], undefined);
  assert.deepEqual(Object.keys(C.SECTIONS), ['fingers', 'strength', 'powerEndurance', 'endurance', 'technique', 'conditioning', 'mobility', 'other']);
  for (const [k, sec] of [['max-hang', 'fingers'], ['pinch-lift', 'fingers'], ['warmup-fingers', 'fingers'], ['wrist-curl', 'conditioning'], ['pullup', 'conditioning'], ['ab-wheel', 'conditioning'],
    ['limit', 'strength'], ['campus', 'strength'], ['outdoor', 'strength'], ['flash', 'powerEndurance'], ['volume', 'powerEndurance'], ['four-by-four', 'powerEndurance'],
    ['circuit', 'endurance'], ['outdoor-routes', 'endurance'], ['technique', 'technique'], ['butterfly', 'mobility'], ['visualize', 'other']])
    assert.equal(C.STD[k].section, sec, k);
  // Sul muro (superficie, gradi) solo le categorie di arrampicata
  assert.equal(C.stdVariant('volume').slot, 'wall');
  assert.equal(C.stdVariant('max-hang').slot, 'strength');
  assert.equal(C.stdVariant('stretch').slot, 'mobility');
  const logs = [
    { date: '2026-11-16', minutes: 100, blocks: [{ name: 'Half-crimp', key: 'max-hang|hc', minutes: 10 }, { name: 'Limit Karma', key: 'limit|', minutes: 50 }, { name: 'Nordic curl', minutes: 5 }, { name: 'Mio', sec: 'mobility', minutes: 20 }] },
    { date: '2026-11-18', minutes: 60 }, // registrata a mano: nessun esercizio
    { date: '2026-11-24', minutes: 30, blocks: [{ name: 'Test: Half-crimp', key: 'test|hc', minutes: 10 }, { name: 'Volume', key: 'volume|', minutes: 30 }] },
    { date: '2026-10-01', minutes: 500, blocks: [{ name: 'Volume', key: 'volume|', minutes: 500 }] },
  ];
  assert.equal(C.blockSection({ name: 'Qualcosa di mio' }), 'other');
  assert.equal(C.blockSection({ name: 'x', sec: 'core' }), 'other'); // vecchia sezione non migrata: non classificabile qui
  const t = C.timeBySection(logs, '2026-11-16', '2026-11-29');
  // ordine fisso delle categorie, non per minuti
  assert.deepEqual(t.rows, [{ section: 'fingers', minutes: 20 }, { section: 'strength', minutes: 50 }, { section: 'powerEndurance', minutes: 30 }, { section: 'conditioning', minutes: 5 }, { section: 'mobility', minutes: 20 }]);
  assert.deepEqual([t.classified, t.unclassified], [125, 15 + 60]);
  const w = C.weeklyGroups(logs, '2026-11-16', '2026-11-29');
  assert.deepEqual([w[0].fingers, w[0].strength, w[0].conditioning, w[0].mobility, w[0].unclassified], [10, 50, 5, 20, 75]);
  assert.deepEqual([w[1].fingers, w[1].powerEndurance, w[1].unclassified], [10, 30, 0]); // se gli esercizi superano il totale, il non classificato resta 0
});


test('nomi: la libreria è in inglese, i nomi italiani delle versioni precedenti restano riconosciuti', () => {
  assert.equal(C.STD['wrist-curl'].name, 'Wrist curl');
  assert.equal(C.LEGACY_NAMES['Flessione polso'], 'Wrist curl');
  assert.equal(C.matchStd('Flessione polso'), 'wrist-curl');
  assert.equal(C.matchStd('Finger activation'), 'warmup-fingers'); // nome esatto prima delle regole
  assert.equal(C.matchStd('Attivazione dita'), 'warmup-fingers');
  for (const x of C.LIBRARY) assert.equal(C.matchStd(x.name), x.key, x.name);
  for (const [old, now] of Object.entries(C.LEGACY_NAMES)) assert.notEqual(old, now);
  assert.equal(C.normSide('DX'), 'R');
  assert.equal(C.normSide('sx'), 'L');
});

test('guida: l\'esempio del formato nella guida si importa senza errori', () => {
  const guide = fs.readFileSync(require.resolve('../GUIDE.md'), 'utf8');
  const example = guide.split('```yaml\n')[1].split('```')[0];
  const r = C.importYaml(example);
  assert.equal(r.firstSession, '2026-11-18');
  assert.equal(r.plan.weeks.flat().filter(d => d.sessions.length).length, 3); // week: 1-3, un giorno
});

test('programma di prova: fixtures/programma.yaml è valido', () => {
  const r = C.importYaml(fs.readFileSync(require.resolve('./fixtures/programma.yaml'), 'utf8'));
  assert.equal(r.plan.weeks.length, 4);
});

test('libreria: esercizi di stretching e riconoscimento dei nomi', () => {
  for (const [n, k] of [['Butterfly passivo', 'butterfly'], ['Side split', 'side-split'], ['Spaccata laterale', 'side-split'], ['Frog', 'frog'], ['Biceps stretch', 'biceps-stretch'],
    ['Allungamento bicipiti', 'biceps-stretch'], ['Attivazione dita open hand 20 mm', 'warmup-fingers'], ['Attivazione', 'activation'], ['Mobilità generale', 'stretch']])
    assert.equal(C.matchStd(n), k, n);
  for (const k of ['butterfly', 'side-split', 'frog', 'biceps-stretch']) assert.equal(C.STD[k].section, 'mobility');
  assert.equal(C.matchStd('Biceps curl'), null);
});

test('YAML: "sessions" (nome precedente) resta valido, ma non insieme a "days"', () => {
  const body = '\n  - week: 1\n    day: mon\n    exercises:\n      - name: Board\n';
  assert.equal(C.importYaml('title: x\nweeks: 1\nsessions:' + body).plan.weeks[0][0].sessions.length, 1);
  assert.match(errorsOf('title: x\nweeks: 1\ndays:' + body + 'sessions:' + body)[0], /either days or sessions/);
});

test('nomi: un esercizio standard si mostra con il nome della libreria', () => {
  assert.equal(C.exName({ std: 'wrist-curl', name: 'Flessione polso (manubri)' }), 'Wrist curl');
  assert.equal(C.exName({ std: null, name: 'Circuito spray' }), 'Circuito spray');
  assert.equal(C.exName({ std: 'test', name: 'Test: Open hand' }), 'Test: Open hand');
  const r = C.importYaml('title: x\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: Flessione polso (manubri)\n        sets: 3\n        reps: 6\n');
  assert.match(C.exportYaml(r.plan, Object.fromEntries(r.exercises.map(e => [e.id, e]))), /name: Wrist curl\n/);
});

test('presa: grip, edge e hands negli esercizi Fingers, testo e YAML', () => {
  const r = C.importYaml('title: x\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: Max hang\n        sets: 4\n        work: 7s\n        rest: 3min\n        grip: F3 open\n        edge: 20\n      - name: One-arm hang\n        sets: 6\n        work: 7s\n        rest: 2min\n        sides: L/R\n        grip: half crimp\n        edge: 22\n        hands: 1\n');
  const [a, b] = r.exercises;
  assert.deepEqual(a.grip, { type: 'f3-open', edge: 20 });
  assert.equal(C.gripText(a), '20 mm · Open hand 3 fingers');
  assert.equal(C.gripText(b), '22 mm · Half crimp · one hand');
  assert.deepEqual(C.gripParts(b), [{ k: 'edge', label: '22 mm' }, { k: 'grip', label: 'Half crimp' }, { k: 'hands', label: 'One hand' }], 'chip della presa: tacca, presa, mani');
  assert.deepEqual(C.gripParts({}), []);
  for (const [v, k] of [['Half crimp', 'half-crimp'], ['half-crimp', 'half-crimp'], ['F3 half crimp', 'f3-half'], ['open', 'open'], ['2 fingers front', 'f2-front'], ['boh', null]]) assert.equal(C.gripKey(v), k, v);
  const text = C.exportYaml(r.plan, Object.fromEntries(r.exercises.map(e => [e.id, e])));
  assert.match(text, /grip: Open hand 3 fingers\n {8}edge: 20\n/);
  assert.match(text, /grip: Half crimp\n {8}edge: 22\n {8}hands: 1\n/);
  assert.deepEqual(C.importYaml(text).exercises.map(e => e.grip), [a.grip, b.grip]);
  const bad = t => { try { C.importYaml('title: x\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n' + t); return []; } catch (e) { return e.errors; } };
  assert.match(bad('      - name: Pull-ups\n        sets: 3\n        reps: 6\n        grip: half crimp\n')[0], /only for Fingers exercises/);
  assert.match(bad('      - name: Max hang\n        sets: 3\n        work: 7s\n        grip: boh\n')[0], /grip: "boh" is not known/);
  assert.match(bad('      - name: Max hang\n        sets: 3\n        work: 7s\n        edge: 300\n')[0], /edge depth in mm/);
});

test('analisi: serie completate, massimali e gradi per periodo', () => {
  const logs = [
    { date: '2026-11-02', blocks: [{ sets: { done: 3, of: 4 } }], climbs: [{ surface: 'moon', top: '7A' }] },
    { date: '2026-11-20', blocks: [{ sets: { done: 4, of: 4 } }, { load: 10 }], climbs: [{ surface: 'moon', top: '7B' }, { surface: 'moon', top: '7A+' }, { surface: 'gym', top: '?' }] },
  ];
  assert.deepEqual(C.setsCompletion(logs, '2026-11-15', '2026-11-30'), { done: 4, of: 4, share: 1 });
  assert.equal(C.setsCompletion([], '2026-11-01', '2026-11-30').share, null, 'nessuna serie → nessuna percentuale');
  const g = C.gradeRecords(logs, '2026-11-15', '2026-11-30');
  assert.equal(g.length, 1, 'gradi non riconosciuti ignorati');
  assert.equal(C.GRADES[g[0].top], '7B'); assert.equal(g[0].date, '2026-11-20'); assert.equal(g[0].delta, 2, '7A → 7B: due gradi sopra il record precedente');
  const tests = [{ key: 'oh', date: '2026-10-01', value: 20 }, { key: 'oh', date: '2026-11-20', value: 25 }, { key: 'pinch', date: '2026-11-18', value: 30 }, { key: 'oh', date: '2026-12-10', value: 99 }];
  const p = Object.fromEntries(C.testProgress(tests, '2026-11-15', '2026-11-30').map(r => [r.key, r]));
  assert.equal(p.oh.latest, 25, 'valori dopo la fine del periodo esclusi'); assert.equal(p.oh.delta, 5); assert.equal(p.oh.points.length, 2);
  assert.equal(p.pinch.delta, null, 'un solo valore → nessuna variazione');
  const d = C.dailyGroups([], '2026-11-01', '2026-11-03');
  assert.deepEqual(d.map(x => x.date), ['2026-11-01', '2026-11-02', '2026-11-03']);
});

test('viaggi: pulizia di dati rotti, date approssimative, fasi e gruppi', () => {
  const t = C.cleanTrips([null, 'x', { name: '', from: '2027-02-30', to: 'boh', status: 'boh', projects: [null, { grade: 'Z', status: 'sent', sentOn: 'ieri', style: 'x' }], checklist: [{ text: '  ' }, { text: 'Pads', done: 1 }] }]);
  assert.equal(t.length, 1, 'voci non oggetto scartate');
  assert.deepEqual([t[0].name, t[0].from, t[0].to, t[0].status], ['Trip', '', '', 'idea'], 'data inesistente e stato sconosciuto ripuliti');
  assert.deepEqual([t[0].projects.length, t[0].projects[0].grade, t[0].projects[0].style, t[0].projects[0].sentOn], [1, '', 'boulder', ''], 'progetto con grado e data non validi');
  assert.equal(t[0].notes, 'Checklist:\n[x] Pads', 'checklist tolta: le voci passano nelle note, vuote scartate');
  assert.equal(C.cleanTrips([{ notes: 'Gîte', checklist: [{ text: 'Pads' }] }])[0].notes, 'Gîte\n\nChecklist:\n[ ] Pads', 'in fondo alle note esistenti');
  assert.equal('checklist' in t[0], false);
  assert.deepEqual(C.cleanTrips([{ status: 'possible' }, { status: 'dropped' }, { status: 'confirmed' }]).map(x => x.status), ['idea', 'idea', 'confirmed'], 'stati tolti: Possible e Dropped diventano Idea');
  assert.equal(C.cleanTrips([{ from: '2027-03', to: '2027-02' }])[0].to, '', 'fine prima dell\'inizio: resta solo l\'inizio');
  assert.deepEqual(C.cleanTrips(undefined), [], 'backup precedente ai viaggi');
  assert.equal(C.tripLast('2028-02'), '2028-02-29', 'un mese copre fino all\'ultimo giorno (anno bisestile)');
  const mk = (name, status, from, to) => C.cleanTrips([{ name, status, from, to }])[0];
  const today = '2026-11-25';
  const font = mk('Font', 'confirmed', '2027-03-14', '2027-03-28'), now = mk('Now', 'confirmed', '2026-11', ''), old = mk('Old', 'confirmed', '2026-10-01', '2026-10-05');
  const idea = mk('Idea', 'idea', '', ''), done = mk('Done', 'done', '2026-09', ''), maybe = mk('Maybe', 'idea', '2027-06', '');
  assert.equal(C.daysTo(font, today), 109); assert.equal(C.daysTo(now, today), 0, 'mese in corso: il viaggio è in corso');
  assert.equal(C.daysTo(old, today), null); assert.equal(C.daysTo(idea, today), null);
  assert.equal(C.nextTrip([font, now, old, maybe], today).name, 'Now', 'prossimo: quello in corso prima di quelli futuri');
  assert.equal(C.nextTrip([font, maybe], today).name, 'Font', 'il più vicino');
  assert.equal(C.nextTrip([maybe, idea, done], today).name, 'Maybe', 'anche i possibili; mai idee o conclusi');
  const soon = mk('Soon', 'idea', '2027-01-10', ''), same = mk('Same', 'idea', '2027-03-14', '');
  assert.equal(C.nextTrip([font, soon], today).name, 'Soon', 'un possibile più vicino passa davanti al confermato');
  assert.equal(C.nextTrip([same, font], today).name, 'Font', 'a parità di data, il confermato');
  assert.equal(C.nextTrip([idea, old], today), null);
  const g = C.groupTrips([idea, done, font, old, maybe, now], today);
  assert.deepEqual(g.upcoming.map(x => x.name), ['Now', 'Font']);
  assert.deepEqual(g.ideas.map(x => x.name), ['Maybe', 'Idea'], 'idee datate prima, senza date in fondo');
  assert.deepEqual(g.archive.map(x => x.name), ['Old', 'Done'], 'confermato già finito in archivio, dal più recente');
  assert.deepEqual(C.tripProgress(C.cleanTrips([{ projects: [{ status: 'sent', sentOn: '2027-03-20' }, {}] }])[0]), { sent: 1, total: 2 });
});

test('countdown: anello che si riempie da quando il viaggio è confermato, giorno corrente durante il viaggio', () => {
  const mk = (from, to, since) => C.cleanTrips([{ status: 'confirmed', from, to, since }], '2026-11-25')[0];
  const f = C.tripCountdown(mk('2027-03-14', '2027-03-28', '2026-09-25'), '2026-11-25');
  assert.equal(f.days, 109); assert.equal(f.now, false); assert.ok(Math.abs(f.fill - (1 - 109 / 170)) < 1e-9);
  assert.equal(C.tripCountdown(mk('2027-03-14', '', ''), '2026-11-25').fill, 0, 'confermato oggi: anello vuoto');
  assert.equal(mk('2027-03-14', '', '').since, '2026-11-25', 'senza data di conferma vale da oggi');
  const m = C.tripCountdown(mk('2027-03', '', '2026-11-25'), '2026-11-25');
  assert.equal(m.approx, true); assert.equal(m.days, 96, 'solo il mese: si conta dal primo del mese');
  const n = C.tripCountdown(mk('2026-11-20', '2026-11-29', '2026-10-01'), '2026-11-25');
  assert.deepEqual([n.now, n.day, n.length, n.fill], [true, 6, 10, 0.6]);
  assert.equal(C.tripCountdown(mk('2026-10-01', '2026-10-05', ''), '2026-11-25'), null, 'viaggio finito');
  assert.equal(C.tripCountdown(C.cleanTrips([{ status: 'idea' }])[0], '2026-11-25'), null, 'senza date');
});

test('lead: scala francese separata dal boulder, per superficie', () => {
  assert.equal(C.gradeIdx('7a'), C.ROUTE_GRADES.indexOf('7a')); assert.equal(C.gradeIdx('7A'), C.GRADES.indexOf('7A'));
  assert.equal(C.gradeIdx('7a+') > C.gradeIdx('6c+'), true); assert.equal(C.gradeIdx('boh'), -1);
  assert.deepEqual(C.gradeList(true), C.ROUTE_GRADES); assert.deepEqual(C.gradeList(false), C.GRADES);
  assert.ok(C.DEFAULT_SURFACES.some(s => s.key === 'lead-gym' && s.kind === 'route') && C.DEFAULT_SURFACES.some(s => s.key === 'lead-rock' && s.kind === 'route'));
  const logs = [{ date: '2026-11-20', climbs: [{ surface: 'lead-gym', top: '6c+', sends: 4 }, { surface: 'moonboard', top: '7A' }] },
    { date: '2026-11-22', climbs: [{ surface: 'lead-gym', top: '7a', sends: 2 }, { surface: 'lead-gym', top: '6b' }] }];
  const st = Object.fromEntries(C.surfaceStats(logs, '2026-11-01', '2026-11-30').map(x => [x.surface, x]));
  assert.equal(st['lead-gym'].top, '7a', 'grado massimo in lead in scala francese'); assert.equal(st.moonboard.top, '7A');
  const g = Object.fromEntries(C.gradeRecords(logs, '2026-11-21', '2026-11-30').map(x => [x.surface, x]));
  assert.equal(C.ROUTE_GRADES[g['lead-gym'].top], '7a'); assert.equal(g['lead-gym'].delta, C.gradeIdx('7a') - C.gradeIdx('6c+'), 'lead: record in scala francese');
  assert.equal(C.STD['outdoor-routes'].name, 'Lead climbing'); assert.equal(C.matchStd('Outdoor routes'), 'outdoor-routes', 'vecchio nome riconosciuto');
  assert.equal(C.cleanTrips([{ projects: [{ style: 'route', grade: '7b+' }] }])[0].projects[0].grade, '7b+', 'progetti di via in scala francese');
});

test('programmi sovrapposti: finestra visibile e controllo della sovrapposizione', () => {
  const wk = () => Array.from({ length: 7 }, (_, i) => ({ sessions: i % 2 ? [] : [{ id: C.uid(), blocks: [{ id: C.uid(), minutes: 10 }] }] }));
  const mk = (start, weeks) => ({ id: C.uid(), startDate: start, weeks: Array.from({ length: weeks }, wk) });
  const a = mk('2026-11-16', 4), today = '2026-11-25';
  assert.equal(C.planEnd(a), '2026-12-13');
  assert.deepEqual(C.locate(a, '2026-11-18'), { w: 0, d: 2 });
  a.shownUntil = '2026-11-25';
  assert.equal(C.locate(a, '2026-11-26'), null, 'dopo shownUntil non compare'); assert.ok(C.locate(a, '2026-11-25'));
  assert.equal(C.scheduled(a, []).some(x => x.date > '2026-11-25'), false, 'né nelle giornate previste (Analytics)');
  delete a.shownUntil;
  const b = mk('2026-11-23', 2); b.shownFrom = today;
  assert.equal(C.locate(b, '2026-11-23'), null, 'prima di shownFrom non compare'); assert.ok(C.locate(b, '2026-11-25'));
  assert.equal(C.planShownStart(b), today);
  assert.deepEqual(C.overlapping([a], b, today).map(p => p.id), [a.id], 'si sovrappone da oggi in poi');
  const c = mk('2026-12-14', 2);
  assert.deepEqual(C.overlapping([a], c, today), [], 'dopo la fine: nessuna sovrapposizione');
  const old = mk('2026-10-01', 2);
  assert.deepEqual(C.overlapping([old], b, today), [], 'un programma già finito non conta');
  a.shownUntil = '2026-11-24';
  assert.deepEqual(C.overlapping([a], b, today), [], 'sostituito fino a ieri: non si sovrappone più');
});

test('programma di una sola giornata: finisce quel giorno, non a fine settimana', () => {
  const day = has => ({ sessions: has ? [{ id: C.uid(), blocks: [{ id: C.uid(), minutes: 30 }] }] : [] });
  const p = { id: 'a', startDate: '2026-11-16', weeks: [[day(), day(), day(true), day(), day(), day(), day()]] };
  assert.equal(C.lastSession(p), '2026-11-18'); assert.equal(C.planEnd(p), '2026-11-22');
  const n = { id: 'n', startDate: '2026-11-22', weeks: [[day(true), day(), day(), day(), day(), day(), day()]] };
  assert.deepEqual(C.overlapping([p], n, '2026-11-22'), [], 'finito il 18: non si sovrappone a un programma che parte il 22');
  assert.equal(C.lastSession({ id: 'e', startDate: '2026-11-16', weeks: [[day(), day(), day(), day(), day(), day(), day()]] }), null);
});

test('stretching della libreria: tenute a tempo, non 5 minuti di durata', () => {
  for (const k of ['butterfly', 'side-split', 'frog']) assert.deepEqual([C.STD[k].interval.rounds, C.STD[k].interval.workSeconds, C.STD[k].interval.restSeconds], [3, 30, 15]);
  const b = C.STD['biceps-stretch'].interval;
  assert.deepEqual([b.rounds, b.workSeconds, b.cues, b.sides], [3, 30, ['L', 'R'], 2]); // 3 serie L+R
  const e = { id: 'x', ...C.stdVariant('biceps-stretch') };
  const st = C.buildSteps([{ exId: 'x', minutes: 4 }], { x: e });
  assert.equal(st.filter(x => x.kind === 'work').length, 6); assert.ok(st.every(x => x.kind !== 'free'), 'nessun timer unico da minuti');
  assert.equal(st.find(x => x.kind === 'work').seconds, 30);
});

/* ---- Esercizi alternati L/R: una serie = L + cambio lato + R, poi il recupero della serie ---- */
const sidedYaml = extra => C.importYaml(`title: S
weeks: 1
days:
  - week: 1
    day: mon
    exercises:
      - name: Pinch block
        sets: 3
        work: 7s
        rest: 1min15s
        sides: L/R
${extra || ''}`);

test('lati: sets conta le serie L+R, switch predefinito 10 s', () => {
  const r = sidedYaml();
  const iv = exMapOf(r)[r.plan.weeks[0][0].sessions[0].blocks[0].exId].interval;
  assert.equal(iv.rounds, 3); assert.equal(iv.sides, 2); assert.equal(iv.switchSeconds, 10); assert.equal(iv.restSeconds, 75);
  assert.equal(C.describe({ interval: iv }), '3 × 7" L/R · rest 1\'15"');
});

test('lati: parsing di switch (valore, formato, solo con sides)', () => {
  const one = y => { const r = C.importYaml(y); return exMapOf(r)[r.plan.weeks[0][0].sessions[0].blocks[0].exId].interval; };
  const y = sw => `title: S\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: Pinch block\n        sets: 2\n        work: 7s\n        rest: 2min\n        sides: L/R\n        switch: ${sw}\n`;
  assert.equal(one(y('5s')).switchSeconds, 5);
  assert.equal(one(y('20')).switchSeconds, 20);
  assert.equal(one(y('0s')).switchSeconds, 0);
  assert.throws(() => one(y('tanto')), /switch: "tanto" is not a duration/);
  assert.throws(() => C.importYaml('title: S\nweeks: 1\ndays:\n  - week: 1\n    day: mon\n    exercises:\n      - name: Max hang\n        sets: 2\n        work: 7s\n        switch: 10s\n'), /switch needs sides/);
});

test('lati: durata calcolata', () => {
  const iv = { rounds: 3, workSeconds: 7, restSeconds: 75, cues: ['L', 'R'], sides: 2, switchSeconds: 10 };
  // 3 × (7 + 10 + 7) + 2 × 75 = 222 s → 4 min
  assert.equal(C.intervalMinutes(iv), 4);
  assert.equal(C.intervalMinutes({ ...iv, switchSeconds: 30 }), 5); // 3 × (7 + 30 + 7) + 150 = 282 s
  assert.equal(C.intervalMinutes({ ...iv, rounds: 1 }), 1); // 24 s
  // a ripetizioni il lavoro vale 45 s per lato: 2 × (45 + 10 + 45) + 120 = 320 s
  assert.equal(C.intervalMinutes({ rounds: 2, workSeconds: 45, restSeconds: 120, selfPaced: true, reps: 6, cues: ['L', 'R'], sides: 2, switchSeconds: 10 }), 6);
});

test('lati: sequenza del timer work L → switch → work R → rest', () => {
  const ex = { p: { id: 'p', name: 'Pinch', interval: { rounds: 2, workSeconds: 7, restSeconds: 75, cues: ['L', 'R'], sides: 2, switchSeconds: 10 } },
    r: { id: 'r', name: 'Press', interval: { rounds: 2, workSeconds: 45, restSeconds: 120, selfPaced: true, reps: 6, cues: ['L', 'R'], sides: 2, switchSeconds: 10 } },
    n: { id: 'n', name: 'Next', interval: null } };
  const seq = st => st.map(x => (x.prep ? 'prep' : x.switch ? 'switch' : x.kind) + (x.kind === 'work' ? ':' + x.cue : '') + ':' + x.seconds + '@' + x.round + '/' + x.rounds);
  assert.deepEqual(seq(C.buildSteps([{ exId: 'p' }, { exId: 'n', minutes: 1 }], ex, 10)),
    ['prep:10@1/2', 'work:L:7@1/2', 'switch:10@1/2', 'work:R:7@1/2', 'rest:75@1/2', 'work:L:7@2/2', 'switch:10@2/2', 'work:R:7@2/2', 'rest:75@2/2', 'free:60@1/1']);
  // a ripetizioni: dopo il Done di L parte il cambio lato (a tempo), poi R, poi il recupero della serie
  const r = C.buildSteps([{ exId: 'r' }], ex, 10);
  assert.deepEqual(seq(r), ['work:L:45@1/2', 'switch:10@1/2', 'work:R:45@1/2', 'rest:120@1/2', 'work:L:45@2/2', 'switch:10@2/2', 'work:R:45@2/2']);
  assert.ok(r.filter(x => x.kind === 'work').every(x => x.selfPaced && x.reps === 6));
  assert.ok(!r.find(x => x.switch).selfPaced, 'il cambio lato scorre da solo');
  // switch 0: niente passo di cambio lato
  assert.ok(!C.buildSteps([{ exId: 'p' }], { p: { ...ex.p, interval: { ...ex.p.interval, switchSeconds: 0 } } }, 0).some(x => x.switch));
});

test('lati: migrazione v17 (round = lati → serie), log invariati', () => {
  const old = { rounds: 6, workSeconds: 7, restSeconds: 75, cues: ['L', 'R'] };
  assert.deepEqual(C.toSeries(old), { ...old, rounds: 3, sides: 2, switchSeconds: 10 });
  assert.equal(C.toSeries(C.toSeries(old)).rounds, 3, 'una seconda volta non cambia nulla');
  const plain = { rounds: 4, workSeconds: 7, restSeconds: 180, cues: [] };
  assert.equal(C.toSeries(plain), plain);
  const log = { date: '2026-11-20', blocks: [{ exId: 'a', minutes: 9, sets: { done: 6, of: 6 } }], minutes: 9 };
  const state = { exercises: { a: { id: 'a', interval: { ...old }, minutes: 16 }, b: { id: 'b', interval: { ...plain } } },
    plans: [{ weeks: [[{ sessions: [{ blocks: [{ exId: 'a', minutes: 16 }, { exId: 'b', minutes: 10 }] }] }]] }], extras: [{ blocks: [{ exId: 'a', minutes: 16 }] }], logs: [log] };
  const before = JSON.stringify(state.logs);
  const done = C.sidesToSeries(state);
  assert.deepEqual([...done], ['a']);
  assert.equal(state.exercises.a.interval.rounds, 3); assert.equal(state.exercises.a.interval.switchSeconds, 10);
  assert.equal(state.exercises.a.minutes, 4);
  assert.deepEqual(state.plans[0].weeks[0][0].sessions[0].blocks.map(b => b.minutes), [4, 10]);
  assert.equal(state.extras[0].blocks[0].minutes, 4);
  assert.equal(JSON.stringify(state.logs), before, 'log non toccati');
  assert.equal(C.normInterval(state.exercises.a.interval).sides, 2);
});

test('lati: esportazione YAML con sets = serie e switch solo se diverso da 10 s', () => {
  const r = sidedYaml();
  const ex = exMapOf(r);
  const y = C.exportYaml(r.plan, ex);
  assert.match(y, /sets: 3\n\s+work: 7s\n\s+rest: 1min15s\n\s+sides: L\/R/);
  assert.doesNotMatch(y, /switch:/);
  for (const e of Object.values(ex)) e.interval.switchSeconds = 5;
  assert.match(C.exportYaml(r.plan, ex), /switch: 5s/);
  const back = C.importYaml(C.exportYaml(r.plan, ex));
  assert.equal(Object.values(exMapOf(back))[0].interval.switchSeconds, 5);
});

test('libreria: esercizi alternati in serie L+R', () => {
  for (const k of ['pinch-lift', 'block-lift', 'one-arm-hang', 'press', 'lockoff', 'pallof', 'technique', 'biceps-stretch', 'one-arm-pull']) {
    const iv = C.STD[k].interval;
    assert.equal(iv.sides, 2, k); assert.equal(iv.switchSeconds, 10, k); assert.equal(iv.rounds, 3, k);
  }
});

/* ---- Eliminare un programma non toglie mai ciò che è registrato (bug del 24 nov) ---- */
const mkState = () => {
  const ex = { a: { id: 'a', std: 'max-hang', name: 'Max hang', load: { ref: 'hc' } }, b: { id: 'b', std: 'pullup', name: 'Pull-ups', load: null } };
  const day = (sid, ids) => ({ sessions: [{ id: sid, type: 'wall', title: '', blocks: ids.map((e, i) => ({ id: sid + '-b' + i, exId: e, minutes: 10 })) }] });
  const rest = () => ({ sessions: [] });
  const plan = { id: 'P', title: 'Karma', startDate: '2026-11-23', weeks: [[day('s1', ['a', 'b']), day('s2', ['a']), rest(), day('s4', ['b']), rest(), rest(), rest()]] };
  const logs = [{ id: 'L1', date: '2026-11-23', sid: 's1', blocks: [{ bid: 's1-b0', key: C.exKey(ex.a), minutes: 10 }, { bid: 's1-b1', key: C.exKey(ex.b), minutes: 8 }] },
    { id: 'L2', date: '2026-11-24', sid: 's2', blocks: [{ bid: 's2-b0', key: C.exKey(ex.a), minutes: 12 }] }];
  return { plans: [plan], activePlan: 'P', exercises: ex, logs, tests: [{ id: 'T1', date: '2026-11-24' }], extras: [] };
};

test('eliminare un programma: le giornate registrate restano (giornate singole, log collegati), le altre spariscono', () => {
  const s = mkState(), logs = JSON.stringify(s.logs);
  assert.equal(C.deletePlan(s, s.plans[0]), 2);
  assert.equal(s.plans.length, 0); assert.equal(s.activePlan, null);
  assert.deepEqual(s.extras.map(x => [x.id, x.date, x.blocks.length, !!x.kept]), [['s1', '2026-11-23', 2, true], ['s2', '2026-11-24', 1, true]]);
  assert.equal(JSON.stringify(s.logs), logs, 'log invariati');
  const sd = C.sessionDates(s);
  assert.ok(s.logs.every(l => sd.get(l.sid) && sd.get(l.sid).date === l.date), 'ogni log ha la sua giornata');
  assert.equal(C.relinkLogs(s), 0, 'senza un programma nuovo non cambia nulla');
});

test('programma eliminato e reimportato: i log tornano sulle sue giornate e le copie tenute spariscono', () => {
  const s = mkState(), plan = JSON.parse(JSON.stringify(s.plans[0]));
  C.deletePlan(s, s.plans[0]);
  // reimport: nuovi id per giornate, blocchi ed esercizi (come fa l'import)
  plan.id = 'P2';
  plan.weeks.flat().forEach(d => d.sessions.forEach(x => { x.id = 'n' + x.id; x.blocks.forEach(b => { b.id = 'n' + b.id; s.exercises['n' + b.exId] = { ...s.exercises[b.exId], id: 'n' + b.exId }; b.exId = 'n' + b.exId; }); }));
  s.plans.push(plan);
  assert.equal(C.relinkLogs(s), 2);
  assert.deepEqual(s.logs.map(l => l.sid), ['ns1', 'ns2']);
  assert.deepEqual(s.logs[0].blocks.map(b => b.bid), ['ns1-b0', 'ns1-b1']);
  assert.equal(s.extras.length, 0, 'le copie tenute non servono più');
  assert.equal(C.relinkLogs(s), 0, 'idempotente');
});

test('registrazione senza giornata: si ricollega alla giornata della stessa data solo se ha tutti gli esercizi', () => {
  const s = mkState();
  s.logs[1].sid = 'sparito';
  assert.equal(C.relinkLogs(s), 1); assert.equal(s.logs[1].sid, 's2');
  const t = mkState();
  t.logs[1].sid = 'sparito'; t.logs[1].blocks.push({ bid: 'x', key: 'altro|', minutes: 1 });
  assert.equal(C.relinkLogs(t), 0, 'esercizio registrato che la giornata non ha: non si forza');
  assert.equal(t.logs[1].sid, 'sparito');
});

test('ripristino da backup: si aggiunge solo ciò che manca, la giornata originale torna dal backup', () => {
  const backup = mkState();
  const s = mkState();
  s.plans = []; s.logs = [s.logs[0]]; s.tests = []; s.activePlan = null; s.exercises = {}; // situazione dopo il bug: programma e log di oggi spariti
  const r = C.mergeLogs(s, backup);
  assert.deepEqual([r.logs, r.tests], [1, 1]);
  assert.equal(r.relinked, 2, 'entrambi i log tornano visibili con la giornata del backup');
  const sd = C.sessionDates(s);
  assert.ok(s.logs.every(l => sd.get(l.sid) && sd.get(l.sid).date === l.date));
  assert.ok(s.exercises.a && s.exercises.b, 'esercizi della giornata copiati dal backup');
  assert.deepEqual(C.mergeLogs(s, backup), { logs: 0, tests: 0, relinked: 0 }, 'una seconda volta non aggiunge nulla');
});

test('libreria: niente esercizi "A or B" (Push-ups / Dips, Squat / Pistol squat)', () => {
  assert.ok(!C.LIBRARY.some(x => / or /i.test(x.name)), C.LIBRARY.filter(x => / or /i.test(x.name)).map(x => x.name).join());
  assert.deepEqual(['Push-ups', 'Dips', 'Squat', 'Pistol squat'].map(n => C.matchStd(n)), ['pushup', 'dip', 'squat', 'pistol']);
  assert.equal(C.matchStd('Push-ups or dips'), 'dip', 'i programmi scritti col vecchio nome diventano Dips');
  assert.equal(C.matchStd('Weighted dips'), 'dip');
  assert.equal(C.STD.pistol.interval.sides, 2, 'pistol squat per gamba');
});

test('libreria: nomi senza parentesi', () => {
  assert.ok(!C.LIBRARY.some(x => /[()]/.test(x.name)), C.LIBRARY.filter(x => /[()]/.test(x.name)).map(x => x.name).join());
  assert.deepEqual(['Flys (compression)', 'Front lever (progression)', 'One-arm pull-up (progression)', 'Croci (compressione)'].map(n => C.matchStd(n)), ['fly', 'front-lever', 'one-arm-pull', 'fly']);
});

test('kg previsti: dalla % o scritti a mano; % dai kg', () => {
  const m = { bw: 70, oh: 20, pinch: 40 };
  const oh = { ref: 'oh', mode: 'hang', pct: 82.5 };
  assert.equal(C.planKg(oh, '', m), 4.5);
  assert.equal(C.planKg({ ...oh, kg: 9 }, '', m), 4.5, 'con il massimale vince la %');
  assert.equal(C.planKg({ ...oh, kg: 9 }, '', { oh: 20 }), 9, 'senza peso corporeo: i kg scritti');
  assert.equal(C.planKg({ ref: 'oh', mode: 'hang', pct: null, kg: 7 }, '', m), 7);
  assert.equal(C.planKg(oh, '', {}), null);
  assert.equal(C.pctFor(oh, 4.5, '', m), 82.5);
  assert.equal(C.pctFor(oh, 11, '', m), 90);
  assert.equal(C.pctFor({ ref: 'oh', mode: 'lift' }, 15, '', m), 75);
  assert.equal(C.pctFor(oh, 4.5, '', { oh: 20 }), null);
});

test('Pull-ups: un solo esercizio (weighted = carico), Scapular pull-ups separato; migrazione v21', () => {
  assert.ok(!C.STD['weighted-pullup'] && C.STD.pullup.name === 'Pull-ups' && C.STD['scapular-pull'].name === 'Scapular pull-ups');
  assert.deepEqual(['Weighted pull-ups', 'Pull-ups', 'Trazioni zavorrate', 'Scapular pull-up'].map(n => C.matchStd(n)), ['pullup', 'pullup', 'pullup', 'scapular-pull']);
  const state = { exercises: { w: { id: 'w', std: 'weighted-pullup', name: 'Weighted pull-ups', load: { ref: 'pull', mode: 'hang', pct: 80 } }, s: { id: 's', std: 'pullup', name: 'Scapular pull-up', load: null } },
    plans: [{ id: 'P', startDate: '2026-11-30', weeks: [[{ sessions: [{ id: 'd1', blocks: [{ id: 'b1', exId: 'w' }, { id: 'b2', exId: 's' }] }] }, { sessions: [] }, { sessions: [] }, { sessions: [] }, { sessions: [] }, { sessions: [] }, { sessions: [] }]] }],
    extras: [], logs: [{ id: 'L', date: '2026-11-30', sid: 'd1', blocks: [{ bid: 'b1', key: 'weighted-pullup|pull', name: 'Weighted pull-ups', kgs: [{ kg: 16 }] }, { bid: 'b2', key: 'pullup|', name: 'Pull-ups' }] }, { id: 'O', date: '2026-10-01', sid: 'x', blocks: [{ bid: 'zz', key: 'weighted-pullup|pull', name: 'Weighted pull-ups' }] }] };
  state.testDefs = [{ key: 'pull', name: 'Weighted pull-up' }];
  C.pullupsMerge(state);
  assert.equal(state.testDefs[0].name, 'Pull-up max');
  assert.equal(C.TEST_TEMPLATES.find(t => t.key === 'pull').name, 'Pull-up max');
  assert.deepEqual([state.exercises.w.std, state.exercises.s.std], ['pullup', 'scapular-pull']);
  assert.deepEqual(state.exercises.w.load, { ref: 'pull', mode: 'hang', pct: 80 }, 'il carico resta: weighted è un attributo');
  assert.deepEqual(state.logs[0].blocks.map(b => b.key + '/' + b.name), ['pullup|pull/Pull-ups', 'scapular-pull|/Scapular pull-ups']);
  assert.deepEqual(state.logs[0].blocks[0].kgs, [{ kg: 16 }]);
  assert.equal(state.logs[1].blocks[0].key, 'pullup|pull', 'anche i log senza giornata seguono la chiave');
});

test('serie raggruppate: ogni passo sa serie e ripetizione (6 × 3)', () => {
  const ex = { f: { id: 'f', name: 'Flash set', interval: { rounds: 18, workSeconds: 45, restSeconds: 120, selfPaced: true, roundsPerSet: 3, setRestSeconds: 300, cues: [] } } };
  const w = C.buildSteps([{ exId: 'f' }], ex, 0).filter(x => x.kind === 'work');
  assert.equal(w.length, 18);
  assert.deepEqual(w.slice(0, 4).map(x => `${x.set}/${x.sets}:${x.rep}/${x.per}`), ['1/6:1/3', '1/6:2/3', '1/6:3/3', '2/6:1/3']);
  assert.deepEqual(w[17].set + '/' + w[17].rep, '6/3');
  const rests = C.buildSteps([{ exId: 'f' }], ex, 0).filter(x => x.kind === 'rest').map(x => x.seconds);
  assert.deepEqual(rests.slice(0, 3), [120, 120, 300], 'recupero tra le ripetizioni, poi tra le serie');
});

test('top grade come un massimale: solo il record assoluto, non il massimo settimanale (7 dic)', () => {
  const logs = [
    { date: '2026-12-01', climbs: [{ surface: 'moonboard', top: '7A' }] },
    { date: '2026-10-05', climbs: [{ surface: 'moonboard', top: '7B' }] }, // record vecchio, fuori dal periodo e fuori ordine
    { date: '2026-11-20', climbs: [{ surface: 'moonboard', top: '7A+' }, { surface: 'moonboard', top: '7B+' }] },
    { date: '2026-11-25', climbs: [{ surface: 'moonboard', top: '7B+' }, { surface: 'kilter', top: '6C' }] }, // pari al record: non è un record nuovo
    { date: '2026-12-20', climbs: [{ surface: 'moonboard', top: '8A' }] }, // dopo la fine del periodo: escluso
  ];
  const r = Object.fromEntries(C.gradeRecords(logs, '2026-11-15', '2026-12-10').map(x => [x.surface, x]));
  assert.equal(C.GRADES[r.moonboard.top], '7B+', 'il record vale anche se la settimana scorsa ho chiuso solo 7A');
  assert.equal(r.moonboard.date, '2026-11-20', 'data in cui il record è stato chiuso la prima volta');
  assert.equal(r.moonboard.delta, 1, '7B (prima del periodo) → 7B+');
  assert.deepEqual(r.moonboard.points.map(p => C.GRADES[p.value]), ['7B', '7B+'], 'scala dei record, senza i gradi più bassi né quelli pari');
  assert.equal(r.kilter.delta, null, 'primo grado registrato: nessun record precedente con cui confrontare');
  const old = Object.fromEntries(C.gradeRecords(logs, '2026-12-01', '2026-12-10').map(x => [x.surface, x]));
  assert.equal(old.moonboard.delta, 0, 'arrampicato nel periodo senza battere il record: nessun cambiamento, il record resta 7B+');
  assert.equal(C.GRADES[old.kilter.top], '6C', 'il record resta anche senza arrampicare nel periodo');
  assert.equal(old.kilter.delta, null, 'nessun grado nel periodo: nessuna variazione (come un test senza valori nuovi)');
  assert.deepEqual(C.gradeRecords([], '2026-11-01', '2026-11-30'), []);
});

test('una volta registrato, il valore registrato sostituisce il previsto (7 dic)', () => {
  const s = { blocks: [{ id: 'a', minutes: 90 }, { id: 'b', minutes: 10 }, { id: 'c', minutes: 5 }] };
  assert.equal(C.sessionMinutesLogged(s, null), 105, 'niente registrato: i previsti');
  const l = { blocks: [{ bid: 'a', minutes: 120 }, { bid: 'b', minutes: 0 }, { bid: 'x', minutes: 7 }] };
  assert.equal(C.blockMinutes(s.blocks[0], l), 120, 'limit bouldering previsto 90, registrato 120 → 120');
  assert.equal(C.blockMinutes(s.blocks[1], l), 10, 'registrato senza minuti: restano i previsti');
  assert.equal(C.blockMinutes(s.blocks[2], l), 5, 'non registrato: previsti');
  assert.equal(C.sessionMinutesLogged(s, l), 120 + 10 + 5 + 7, 'giornata: 120 al posto di 90, più un esercizio registrato e poi tolto (7)');
});

test('Campus-3 Moves Max: esercizio standard distinto da Campus board, 4 serie da 3 movimenti', () => {
  // Anche scritto in altri modi non deve finire sotto "Campus board": mescolerebbe due storici diversi
  for (const n of ['Campus-3 Moves Max', 'campus 3 moves max', 'Campus - 3 moves', 'Campus 3-move max']) assert.equal(C.matchStd(n), 'campus-3-moves', n);
  for (const n of ['Campus board', 'Campus', 'Campus 1-4-7', 'Campus 3 sets']) assert.equal(C.matchStd(n), 'campus', n);
  const v = C.stdVariant('campus-3-moves');
  assert.deepEqual([C.exName(v), C.STD[v.std].section, v.slot], ['Campus-3 Moves Max', 'strength', 'wall']);
  assert.deepEqual([v.interval.rounds, v.interval.reps, v.interval.restSeconds, v.interval.selfPaced], [4, 3, 180, true]);
  assert.equal(C.intervalMinutes(v.interval), v.minutes); // i minuti della libreria coincidono con quelli del timer
});

/* Import sovrapposto (24 dic). Date del caso reale: Karma - Fase 2 da mar 29 dic (lunedì 28 vuoto), Finger recovery 24-28 dic. */
const planOn = (id, startDate, weeks, dates) => {
  const p = { id, title: id, startDate, weeks: Array.from({ length: weeks }, () => Array.from({ length: 7 }, () => ({ sessions: [] }))) };
  for (const iso of dates) { const n = C.diffDays(iso, startDate); p.weeks[Math.floor(n / 7)][n % 7].sessions.push({ id: id + iso, blocks: [{ id: id + iso + 'b', minutes: 10 }] }); }
  return p;
};
const FASE2 = () => planOn('fase2', '2026-12-28', 5, ['2026-12-29', '2026-12-31', '2027-01-02', '2027-01-05', '2027-01-07', '2027-01-30']);
const RECOVERY = () => planOn('recovery', '2026-12-21', 2, ['2026-12-24', '2026-12-26', '2026-12-28']);

test('import: sovrapposti solo se hanno esercizi nella stessa data, non per la settimana in comune (24 dic)', () => {
  const today = '2026-12-24';
  assert.deepEqual(C.overlapping([FASE2()], RECOVERY(), today), [], 'Fase 2 già importata, poi Finger recovery');
  assert.deepEqual(C.overlapping([RECOVERY()], FASE2(), today), [], 'ordine inverso');
  const clash = planOn('recovery', '2026-12-21', 2, ['2026-12-24', '2026-12-29']);
  assert.deepEqual(C.overlapping([FASE2()], clash, today).map(p => p.id), ['fase2'], 'mar 29 in entrambi: sovrapposti');
  assert.deepEqual(C.sharedDays(FASE2(), clash, today), ['2026-12-29']);
  assert.deepEqual(C.overlapping([FASE2()], clash, '2026-12-30'), [], 'la data in comune è già passata: non conta');
});

test('import: il nuovo sostituisce solo il suo periodo, poi il vecchio riprende (24 dic)', () => {
  const today = '2026-12-24', old = FASE2(), nw = planOn('recovery', '2026-12-28', 1, ['2026-12-29', '2027-01-02']), state = { plans: [old, nw], extras: [], logs: [] };
  C.pausePlan(old, nw, today);
  assert.deepEqual(C.sessionDays(old), ['2027-01-05', '2027-01-07', '2027-01-30'], 'nascosto dal 29 dic al 2 gen (anche il 31, riposo nel nuovo), poi riprende');
  assert.deepEqual(C.overlapping([old], nw, today), [], 'dopo la scelta nessun doppione');
  assert.equal(C.scheduled(old, []).length, 3, 'i giorni in pausa non contano come previsti');
  // il nuovo si sposta: la pausa lo segue
  nw.startDate = '2027-01-04'; C.movePauses(state, nw, today);
  assert.deepEqual(C.sessionDays(old), ['2026-12-29', '2026-12-31', '2027-01-02', '2027-01-30']);
  // il nuovo si elimina prima di cominciare: il vecchio torna intero
  C.endPauses(state, nw, today); assert.equal(C.sessionDays(old).length, 6); assert.ok(!old.pauses);
  // eliminato a metà, con il 29 registrato: resta nascosto fino al 29 (niente doppioni né giorni passati "saltati"), poi riprende
  nw.startDate = '2026-12-28'; C.pausePlan(old, nw, today); state.logs = [{ sid: 'recovery2026-12-29', date: '2026-12-29' }];
  C.endPauses(state, nw, '2026-12-29');
  assert.deepEqual(C.sessionDays(old), ['2026-12-31', '2027-01-02', '2027-01-05', '2027-01-07', '2027-01-30']);
});
