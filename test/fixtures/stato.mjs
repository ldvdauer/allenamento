// Stati salvati inventati per le prove nel browser. Hanno la forma dei dati dell'app, ma nessun valore è di una persona vera.
// Sono scritti a mano, senza passare da core.js: se le migrazioni o la lettura si rompono, le prove devono accorgersene.
//
//   stato({ v, fino })  programma in corso con giornate registrate; registrazioni e test solo fino alla data `fino`
//     v 21: forma di oggi
//     v 16: come si salvava a novembre: L/R contati per lato (6 round = 3 serie), nomi con parentesi o "A or B",
//           "Weighted pull-ups" separato, superfici "Indoor (gym)", audio "mix"
//   statoV7()           programma appena importato che apre con un giorno di riposo, senza viaggi né registrazioni

const MURO = 's-muro'; // superficie creata dall'utente

/** Fabbrica di esercizi e giornate con id progressivi e leggibili. */
function fabbrica(v) {
  const exercises = {}; let nEx = 0, nBl = 0;
  const base = { domain: 'other', intensity: 'moderate', risk: 'low', equipment: [], interval: null, load: null, surface: '' };
  /** Blocco: esercizio con i suoi parametri + minuti previsti. `x` sovrascrive i campi dell'esercizio, `note` va nel blocco. */
  const es = (std, name, slot, minutes, { note, ...x } = {}) => {
    const id = 'e' + (++nEx);
    exercises[id] = { ...base, id, std, name, slot, location: slot === 'wall' ? 'wall' : 'off_wall', ...x };
    return { id: 'b' + (++nBl), exId: id, minutes, ...(note ? { note } : {}) };
  };
  const giorno = (id, blocks, title) => ({ id, type: 'wall', period: 'base', blocks, ...(title ? { title } : {}) });
  return { exercises, es, giorno };
}
const tempo = (rounds, workSeconds, restSeconds) => ({ rounds, workSeconds, restSeconds, cues: [] });
const reps = (rounds, n, restSeconds) => ({ rounds, workSeconds: 45, restSeconds, cues: [], selfPaced: true, reps: n });
/** Serie L + R: fino alla v16 i round contavano i lati. */
const lati = (iv, v) => (v < 17 ? { ...iv, rounds: iv.rounds * 2, cues: ['L', 'R'] } : { ...iv, cues: ['L', 'R'], sides: 2, switchSeconds: 10 });

export function stato({ v = 21, fino = '2026-12-31' } = {}) {
  const { exercises, es, giorno } = fabbrica(v), old = v < 19;
  const RIPOSO = null;
  const open = { type: 'open', edge: 20, hands: 2 };
  const test = (ref, name, grip) => es('test', 'Test: ' + name, 'strength', 11, { interval: tempo(4, 7, 180), load: { ref, mode: 'hang', pct: null, test: true }, grip, note: 'Carico crescente' });

  // Programma in corso: 4 settimane da lunedì 23 novembre 2026. Una funzione per giorno: ogni settimana ha esercizi propri.
  const lun = w => giorno(`lun${w}`, [
    es('max-hang', 'Max hang', 'strength', 10, { interval: tempo(4, 7, 180), load: { ref: 'oh', mode: 'hang', pct: 77, test: false }, grip: open }),
    es('pinch-lift', 'Pinch block', 'strength', 4, { interval: lati(tempo(3, 7, 75), v), load: { ref: 'pinch', mode: 'lift', pct: 63, test: false }, grip: { type: 'pinch', hands: 1 } }),
    es('limit', 'Limit bouldering', 'wall', 50, { surface: 'moonboard' }),
    es('press', 'Overhead press', 'strength', 9, { interval: lati(reps(3, 8, 120), v) }),
  ]);
  const mar = w => giorno(`mar${w}`, [
    ...(w === 1 ? [test('oh', 'Open hand', open), test('hc', 'Half-crimp', { type: 'half-crimp', edge: 20, hands: 2 })]
      : [es('outdoor-routes', 'Lead climbing', 'wall', 70, { surface: 'lead-gym' }), es('limit', 'Limit bouldering', 'wall', 40, { surface: MURO })]),
    es('press', 'Overhead press', 'strength', 9, { interval: lati(reps(3, 8, 120), v) }),
    es(old ? 'pushup' : 'dip', old ? 'Push-ups or dips' : 'Dips', 'strength', 6, { interval: reps(3, 7, 90) }),
    es('fly', v < 20 ? 'Flys (compression)' : 'Flys', 'strength', 6, { interval: reps(3, 9, 90) }),
    es(v < 21 ? 'pullup' : 'scapular-pull', v < 21 ? 'Scapular pull-up' : 'Scapular pull-ups', 'strength', 4, { interval: reps(2, 6, 90) }),
  ]);
  const mer = w => giorno(`mer${w}`, [
    es('flash', 'Flash set', 'wall', 57, { interval: { ...reps(18, 0, 120), roundsPerSet: 3, setRestSeconds: 300 }, surface: MURO }),
    es('hollow', 'Hollow body hold', 'strength', 3, { interval: tempo(3, 20, 60) }),
  ]);
  const gio = w => giorno(`gio${w}`, [
    es('flash', 'Flash set', 'wall', 57, { interval: { ...reps(18, 0, 120), roundsPerSet: 3, setRestSeconds: 300 }, surface: 'gym', note: 'Blocchi mai provati' }),
    es(v < 21 ? 'weighted-pullup' : 'pullup', v < 21 ? 'Weighted pull-ups' : 'Pull-ups', 'strength', 8, { interval: reps(3, 5, 150) }),
    es('leg-raise', 'Hanging leg raise', 'strength', 6, { interval: reps(3, 7, 90) }),
    es('pallof', 'Pallof press', 'strength', 7, { interval: lati(reps(3, 9, 45), v) }),
    es('nordic', 'Nordic curl', 'strength', 6, { interval: reps(3, 4, 120) }),
    es('butterfly', 'Butterfly stretch', 'mobility', 2, { interval: tempo(3, 30, 15) }),
    es('side-split', 'Side split', 'mobility', 2, { interval: tempo(3, 30, 15) }),
    es('frog', 'Frog stretch', 'mobility', 2, { interval: tempo(3, 30, 15) }),
    es('hips', 'Hip mobility', 'mobility', 10),
  ]);
  const dom = w => giorno(`dom${w}`, [es('volume', 'Volume', 'wall', 45, { surface: 'gym' })], 'Volume leggero');
  const settimana = w => [lun(w), mar(w), mer(w), gio(w), RIPOSO, RIPOSO, dom(w)].map(x => ({ sessions: x ? [x] : [] }));
  // Programma già finito: una settimana dal 16 novembre
  const prima = [RIPOSO, RIPOSO,
    giorno('avvio1', [es('warmup-fingers', 'Finger activation', 'strength', 6, { interval: tempo(5, 8, 60) }), es('volume', 'Volume', 'wall', 40, { surface: 'gym' })]), RIPOSO,
    giorno('avvio2', [es('limit', 'Limit bouldering', 'wall', 45, { surface: MURO })]), RIPOSO,
    giorno('avvio3', [es('limit', 'Limit bouldering', 'wall', 45, { surface: 'moonboard' })])].map(x => ({ sessions: x ? [x] : [] }));
  const weeks = [1, 2, 3, 4].map(settimana);
  const plans = [
    { id: 'p-avvio', title: 'Avvio di prova', startDate: '2026-11-16', weeks: [prima] },
    { id: 'p-prova', title: 'Programma di prova', startDate: '2026-11-23', weeks },
  ];
  // Giornata libera con un esercizio creato dall'utente
  const libera = { ...giorno('libera', [es(null, 'Salti sul gradone', 'strength', 12, { custom: 'c-salti', section: 'conditioning' })], 'Giornata libera'), date: '2026-11-27' };

  // Registrazioni. `r` collega la registrazione al suo blocco e ne copia nome e chiave, come fa l'app.
  const SEC = { 'max-hang': 'fingers', test: 'fingers', 'pinch-lift': 'fingers', 'warmup-fingers': 'fingers', limit: 'strength', flash: 'powerEndurance', volume: 'powerEndurance', 'outdoor-routes': 'endurance' };
  const r = (blk, minutes, x = {}) => {
    const e = exercises[blk.exId], g = e.grip;
    const name = { 'Push-ups or dips': 'Push-ups', 'Flys (compression)': 'Flys' }[e.name] || e.name;
    return { name, minutes, sec: SEC[e.std] || 'conditioning', key: (e.std || e.name) + '|' + (e.load ? e.load.ref : '') + (g ? '|' + [g.type || '', g.edge || '', g.hands || ''].join('/') : ''),
      label: name, mode: e.load ? e.load.mode : 'hang', bid: blk.id, ...x };
  };
  const serie = n => ({ sets: { done: n, of: n } });
  const muro = (blk, minutes, top, sends) => { const e = exercises[blk.exId]; return r(blk, minutes, { climb: { name: e.name, surface: e.surface, top, sends, minutes } }); };
  const perLato = (l, rr, n, rep) => ({ load: `L ${l > 0 ? '+' : ''}${l} kg · R ${rr > 0 ? '+' : ''}${rr} kg`, kgs: [{ side: 'L', kg: l }, { side: 'R', kg: rr }], ...serie(v < 17 ? n * 2 : n),
    rows: Array.from({ length: n * 2 }, (_, i) => ({ side: i % 2 ? 'R' : 'L', reps: rep, kg: i % 2 ? rr : l, done: true })) });
  const reg = (date, sess, blocks) => ({ id: 'reg-' + date, date, sid: sess.id, type: 'wall', title: sess.title || 'Training', minutes: blocks.reduce((t, b) => t + b.minutes, 0),
    rpe: null, feel: null, notes: '', loads: blocks.filter(b => b.load).map(b => ({ name: b.name, kg: b.load })), climbs: blocks.filter(b => b.climb).map(b => ({ ...b.climb })), blocks });
  const di = (w, d) => weeks[w - 1][d].sessions[0], b = (sess, i) => sess.blocks[i];
  const [a1, a2, a3] = [prima[2], prima[4], prima[6]].map(d => d.sessions[0]);
  const logs = [
    reg('2026-11-18', a1, [r(b(a1, 0), 6, serie(5)), muro(b(a1, 1), 38, '5+', 9)]),
    reg('2026-11-20', a2, [muro(b(a2, 0), 47, '6A+', 5)]),
    reg('2026-11-22', a3, [r(b(a3, 0), 41, { rows: ['5+', '6A', '6B+'].map(grade => ({ grade, done: true })), climb: { name: 'Limit bouldering', surface: 'moonboard', top: '6B+', sends: 3, minutes: 41, grades: ['5+', '6A', '6B+'] } })]),
    // 24 novembre: la giornata di e2e-real.mjs
    reg('2026-11-24', di(1, 1), [r(b(di(1, 1), 0), 3, { ...serie(4), testIds: ['t-oh'] }), r(b(di(1, 1), 1), 4, { ...serie(4), testIds: ['t-hc'] }),
      r(b(di(1, 1), 2), 8, { ...perLato(11, 13, 3, 8), rpe: 6 }), r(b(di(1, 1), 3), 5, { ...serie(3), note: 'ultima serie lenta' })]),
    reg('2026-11-25', di(1, 2), [{ ...muro(b(di(1, 2), 0), 61, '6C+', 15), ...serie(18) }]),
    reg('2026-11-27', libera, [r(b(libera, 0), 14)]),
    reg('2026-11-29', di(1, 6), [muro(b(di(1, 6), 0), 52, '6B', 8)]),
    // 1 dicembre: una via (scala francese) e blocchi sotto il record del muro
    reg('2026-12-01', di(2, 1), [muro(b(di(2, 1), 0), 75, '6b+', 4), muro(b(di(2, 1), 1), 33, '6B', 6), r(b(di(2, 1), 2), 9, perLato(12, 14, 3, 8))]),
  ].filter(l => l.date <= fino);
  const T = (id, key, date, value) => ({ id, key, date, value });
  const tests = [T('t-bw', 'bw', '2026-11-19', 64), T('t-pl', 'pinchL', '2026-11-19', 17), T('t-pr', 'pinchR', '2026-11-19', 18.5),
    T('t-oh0', 'oh', '2026-11-19', 27), T('t-oh', 'oh', '2026-11-24', 29), T('t-hc', 'hc', '2026-11-24', 23.5)].filter(t => t.date <= fino);

  const nomi = v < 20 ? ['Indoor (gym)', 'Outdoor (rock)', 'Lead (gym)', 'Lead (rock)'] : ['Gym', 'Rock', 'Indoor-Lead', 'Outdoor-Lead'];
  return {
    v, plans, activePlan: 'p-prova', exercises, logs, tests, extras: libera.date <= fino ? [libera] : [],
    surfaces: [{ key: 'moonboard', name: 'MoonBoard' }, { key: 'kilter', name: 'Kilter Board' }, { key: 'tension', name: 'Tension Board' }, { key: 'gym', name: nomi[0] }, { key: 'outdoor', name: nomi[1] },
      { key: MURO, name: 'Kilter HW' }, { key: 'lead-gym', name: nomi[2], kind: 'route' }, { key: 'lead-rock', name: nomi[3], kind: 'route' }],
    settings: { prep: 10, sound: true, audioMode: v < 18 ? 'mix' : 'duck', gradeScale: 'font', lastBackup: null },
    testDefs: [{ key: 'bw', name: 'Body weight', unit: 'kg', mode: 'value' }, { key: 'oh', name: 'Open hand', unit: 'kg', mode: 'hang', edge: 20, seconds: 7, hands: 2 }, { key: 'hc', name: 'Half-crimp', unit: 'kg', mode: 'hang', edge: 20, seconds: 7, hands: 2 },
      { key: 'pinchL', name: 'Pinch block L', unit: 'kg', mode: 'lift', seconds: 7, hands: 1 }, { key: 'pinchR', name: 'Pinch block R', unit: 'kg', mode: 'lift', seconds: 7, hands: 1 }],
    custom: [{ key: 'c-salti', name: 'Salti sul gradone', section: 'conditioning' }],
    notes: [{ id: 'n1', at: '2026-11-20T18:00:00.000Z', text: 'Nota di prova', where: 'home', version: '20261120.1700' }],
    trips: [{ id: 'v1', name: 'Viaggio di prova', place: 'Valle inventata', from: '2027-02', to: '', status: 'confirmed', notes: '', since: '2026-11-20',
      projects: [{ id: 'v1p', name: 'Blocco inventato', grade: '7A', sector: 'Settore uno', style: 'boulder', status: 'todo', sentOn: null, notes: '' }] }],
    ...(v >= 20 ? { profile: { height: 171, ape: 2 } } : {}),
  };
}

export function statoV7() {
  const { exercises, es, giorno } = fabbrica(7);
  const mar = w => giorno(`v7mar${w}`, [es('limit', 'Limit bouldering', 'wall', 35, { surface: 'moonboard' }), es('press', 'Overhead press', 'strength', 9, { interval: reps(3, 8, 120) })]);
  const gio = w => giorno(`v7gio${w}`, [es('pullup', 'Pull-ups', 'strength', 7, { interval: reps(3, 5, 120) }), es('plank', 'Plank', 'strength', 4, { interval: tempo(3, 40, 60) }), es('hips', 'Hip mobility', 'mobility', 10)]);
  const weeks = [1, 2, 3, 4].map(w => [null, mar(w), null, gio(w), null, null, null].map(x => ({ sessions: x ? [x] : [] })));
  return { v: 7, plans: [{ id: 'p7', title: 'Programma v7 di prova', startDate: '2026-11-16', weeks }], activePlan: 'p7', exercises, logs: [], tests: [], extras: [],
    surfaces: [{ key: 'moonboard', name: 'MoonBoard' }, { key: 'gym', name: 'Indoor (gym)' }], settings: { prep: 10, sound: true, lastBackup: null }, live: null,
    testDefs: [{ key: 'bw', name: 'Body weight', unit: 'kg', mode: 'value' }], custom: [], notes: [] };
}
