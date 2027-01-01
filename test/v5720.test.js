// 5.72.0: Ear training, a group of its own: the home chord, numbers, progressions, a song's changes, strums, singing
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const EQ = require('../src/ear-quiz');
const PL = require('../src/practice-catalog');
const PP = require('../src/practice-progress');
const PLN = require('../src/practice-plan');
const SP = require('../src/song-practice');
const help = require('../src/practice-help');
const pictures = require('../src/practice-pictures');

const parse = require('../src/parser');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// each chord's notes, different for each, as shapes on four strings
const ROOT = { C: 60, 'C#': 61, D: 62, Eb: 63, E: 64, F: 65, 'F#': 66, G: 67, 'G#': 68, A: 69, Bb: 70, B: 71 };
const SONG = ['Dm', 'G7', 'C', 'Am', 'F', 'E7', 'D7', 'C'];
function shapesFor(family) {
  const out = {};
  for (const name of new Set([...EQ.chordsNeeded(family, SONG), ...SONG])) {
    const [, root, tail] = name.match(/^([A-G][#b]?)(.*)$/);
    assert.ok(ROOT[root], `a root for ${name}`);
    const m = ROOT[root];
    out[name] = [m + 7, m, m + (tail.startsWith('m') ? 3 : 4), m + (tail.includes('7') ? 10 : 12)];
  }
  return out;
}
const SETS = [['uke', [67, 60, 64, 69]], ['baritone', [50, 55, 59, 64]], ['guitar', [40, 45, 50, 55, 59, 64]]].map(([family, tuning]) => ({
  family, tuning, chords: EQ.chordsFor(family), sequence: SONG,
  shapes: Object.fromEntries(Object.entries(shapesFor(family)).map(([n, s]) => [n, tuning.length === 6 ? [null, null, ...s] : s]))
}));
const NEW = ['home', 'number', 'progression', 'song', 'strum', 'sing'];
const levels = (id) => (EQ.kindOf(id).levels || ['']).map((_, i) => i + 1);
const nameOf = (shapes, notes) => Object.keys(shapes).find((n) => JSON.stringify(shapes[n]) === JSON.stringify(notes));
/** The chord that sounds in each bar of the strip */
const heard = (q, shapes) => { const bars = []; for (const s of q.sounds) if (s.bar !== undefined && s.notes) bars[s.bar] = nameOf(shapes, s.notes); return bars; };

test('every new question, at every level, on every instrument: the answer is what plays', () => {
  for (const set of SETS) for (const id of NEW) for (const level of levels(id)) for (let r = 0; r < 20; r += 1) {
    const o = { ...set, level, rand };
    const ids = EQ.options(id, o).map((x) => x.id);
    const round = EQ.makeRound(id, o);
    const where = `${set.family} ${id} ${level}`;
    assert.equal(round.length, 10, where);
    for (const q of round) {
      for (const a of q.answers || [q.answer]) assert.ok(ids.includes(a), `${where}: ${a} is a button`);
      for (const s of q.sounds) {
        assert.ok(s.at >= 0 && s.at < q.length, where);
        if (!s.click) assert.ok(s.notes.length === set.tuning.length && s.notes.some(Number.isFinite), `${where}: notes`);
      }
      const bars = id === 'strum' || id === 'sing' ? [] : heard(q, set.shapes);
      if (q.strip && id !== 'sing') assert.deepEqual(bars, q.strip.map((c) => (/^[1-6♭]/.test(c.text) ? c.sub : c.text)), `${where}: the strip is what plays`);
      if (q.blanks) { assert.equal(q.blanks.length, q.answers.length); q.blanks.forEach((bar, i) => assert.equal(q.strip[bar].text, q.answers[i])); assert.equal(q.blanks.length, id === 'song' ? 3 : [1, 2, 4, 2][level - 1]); }
      if (id === 'home' && level === 1) assert.equal(q.line.split(' ')[3] === '1' ? 'yes' : 'no', q.answer);
      if (id === 'home' && level === 2) assert.deepEqual(q.line.split(' ').map((n, i) => (n === '1' ? String(i + 1) : '')).filter(Boolean), [q.answer], 'home in one bar only');
      if (id === 'number') { assert.equal(bars[0], EQ.chordAt(q.answer, q.key)); assert.deepEqual(q.sounds.slice(0, 4).map((s) => nameOf(set.shapes, s.notes)), ['1', '4', '5', '1'].map((n) => EQ.chordAt(n, q.key)), 'the key first'); }
      if (id === 'song' && level === 1) assert.equal(q.answer, bars.every((c) => c === bars[0]) ? 'same' : String(bars.findIndex((c) => c !== bars[0]) + 1));
      if (id === 'song' && level === 2) assert.deepEqual(bars, [q.start, q.answer]);
      if (id === 'strum') {
        const slots = Array(16).fill('-');
        for (const s of q.sounds) if (!s.click) slots[Math.round(s.at / 0.3)] = s.up ? 'U' : 'D';
        assert.equal(slots.join(''), q.answer + q.answer);
        assert.equal(q.sounds.filter((s) => s.click).length, 8);
      }
      if (id === 'sing') { assert.equal(q.self, true); assert.equal(q.strip.length, q.sounds.length - 1); }
    }
    for (let i = 1; i < 10; i += 1) if (id === 'sing' || id === 'progression' || id === 'home') assert.notEqual(round[i].line, round[i - 1].line, `${where}: not the same twice running`);
  }
});

test('answers: written strums are eight half-beats and all different; the lines stay in 1 4 5 6m', () => {
  for (const level of EQ.STRUMS) { assert.equal(new Set(level.map(([s]) => s)).size, level.length); for (const [s] of level) assert.match(s, /^[DU-]{8}$/); }
  for (const l of EQ.LINES) assert.match(l, /^(1|4|5|6m)( (1|4|5|6m)){3}$/);
  for (const n of ['1', '4', '5', '6m']) assert.ok(EQ.LINES.some((l) => l.includes(n)));
  assert.equal(EQ.chordAt('5', 'C'), 'G');
  assert.equal(EQ.chordAt('6m', 'G'), 'Em');
  assert.deepEqual(EQ.chordsFor('baritone'), ['G', 'Em', 'C', 'D']);
});

test('a tune is the same in do re mi, numbers and letters, and do is the home note', () => {
  const q = (names) => { let s = 3; return EQ.question('sing', 'yes', { ...SETS[0], level: 2, names, rand: () => { s = (s * 16807) % 2147483647; return s / 2147483647; } }); };
  const [solfa, numbers, letters] = ['solfa', 'numbers', 'letters'].map(q);
  assert.deepEqual(solfa.sounds, numbers.sounds);
  const at = { do: '1', re: '2', mi: '3', so: '5', la: '6' };
  assert.deepEqual(numbers.strip.map((c) => c.text), solfa.strip.map((c) => at[c.text]));
  letters.strip.forEach((c, i) => { assert.match(c.text, /^[A-G]#?$/); if (solfa.strip[i].text === 'do') assert.equal(c.text, letters.key); });
});

test('a song\'s chords: known shapes only, six at most; with fewer than two, the beginner\'s four', () => {
  const set = SETS[0];
  const song = EQ.songChords('C C Dm G7 Zz9 C', set);
  assert.deepEqual(song.chords, ['C', 'Dm', 'G7']);
  assert.deepEqual(song.line, ['C', 'Dm', 'G7', 'C']);
  assert.ok(song.own && song.pairs.every(([a, b]) => a !== b));
  assert.equal(EQ.songChords(SONG, set).chords.length, 6);
  for (const text of ['', 'C', 'C C C', 'Zz9 Qq']) { const s = EQ.songChords(text, set); assert.equal(s.own, false); assert.deepEqual(s.chords, set.chords); }
  for (const sequence of ['C F', 'C Zz9', 'C F C']) for (const level of [1, 2, 3]) assert.equal(EQ.makeRound('song', { ...set, sequence, level, rand }).length, 10);
});

test('an answer button plays an example before Start', () => {
  for (const set of SETS) for (const kind of EQ.KINDS) for (const level of levels(kind.id)) for (const o of EQ.options(kind.id, { ...set, level })) {
    const q = EQ.example(kind.id, o.id, { ...set, level, rand });
    assert.ok(q.sounds.length && q.sounds.every((s) => s.click || s.notes.some(Number.isFinite)), `${kind.id} ${level} ${o.id}`);
  }
});

test('two rounds of 8 or more: the next level, then the next exercise; the last one has none', () => {
  const s = (label) => [{ count: 8, label }, { count: 9, label }];
  assert.deepEqual(EQ.nextUp(s('1 or 5'), 'number', 1), { level: 2, name: '1, 4 or 5' });
  assert.equal(EQ.nextUp(s('1 or 5'), 'number', 2), null, 'another level\'s scores don\'t count');
  assert.equal(EQ.nextUp(s('And 2m and ♭7'), 'number', 4).kind.ex, 'ear-progression');
  assert.equal(EQ.nextUp(s('The whole scale'), 'sing', 3), null);
  const all = EQ.KINDS.flatMap((k) => levels(k.id).map((l) => `${k.id}|${EQ.labelOf(k.id, l)}`));
  assert.equal(new Set(all).size, all.length);
});

test('the group: fifteen exercises (two in 5.73.0), a kind each, with pictures and help; 58 in all', () => {
  const ear = PL.EXERCISES.filter((e) => e.cat === 'ear');
  assert.equal(PL.EXERCISES.length, 58);
  assert.equal(ear.length, 15);
  assert.deepEqual(ear.filter((e) => e.mode === 'quiz').map((e) => e.quiz), EQ.KINDS.map((k) => k.id));
  for (const k of EQ.KINDS) { const e = PL.exercise(k.ex); assert.equal(e.title, k.name); assert.equal(Boolean(e.set.prQuizLevel), Boolean(k.levels)); assert.match(pictures.forExercise(e), /<svg/); assert.equal(help.slides(k.ex).length, 5, k.ex); }
  assert.equal(PL.exercise('what-you-hear'), null);
  assert.ok(PLN.COLOURS.ear);
  assert.equal(PL.exerciseFor(PL.exercise('ear-song'), 'baritone').set.prQuizChords, 'G Em C D');
});

test('What do you hear? scores, history and routine items go to the exercise of their kind, once', () => {
  const s = (date, count, label) => ({ date, count, label });
  const old = { ...PP.emptyProgress(), recent: ['what-you-hear', 'downs'],
    exercises: { 'what-you-hear': { seconds: 300, sessions: 3, last_date: '2026-12-31', clean: 0, scores: [s('2026-12-30', 6, 'Higher or lower?'), s('2026-12-31', 9, 'Which chord?'), s('2026-12-31', 9, 'Which chord?')] } },
    log: [{ date: '2026-12-31', id: 'what-you-hear', count: 9, label: 'Which chord?' }],
    myRoutine: [{ key: 'a', id: 'what-you-hear', minutes: 2, on: true }],
    routines: [{ name: 'Mine', steps: [{ id: 'what-you-hear', minutes: 2 }] }] };
  const now = PP.normalise(JSON.parse(JSON.stringify(old)));
  assert.equal(now.exercises['what-you-hear'], undefined);
  assert.equal(now.exercises['ear-updown'].scores.length, 1);
  assert.equal(now.exercises['ear-chord'].scores.length, 2);
  assert.equal(now.exercises['ear-chord'].seconds, 300);
  assert.equal(PP.bestScore(now, 'ear-chord', 'Which chord?'), 9);
  assert.doesNotMatch(JSON.stringify(now), /what-you-hear/);
  assert.equal(now.myRoutine[0].id, 'ear-chord');
  // a device still on 5.71 hands the old ones back: not counted twice
  const again = PP.normalise({ ...now, exercises: { ...now.exercises, ...old.exercises } });
  assert.deepEqual(again.exercises['ear-chord'].scores, now.exercises['ear-chord'].scores);
  assert.deepEqual(PP.normalise(now).exercises, now.exercises);
});

test('listening in Getting started, Today\'s practice and the routine\'s suggestions', () => {
  const day = '2027-01-01';
  const progress = PP.emptyProgress();
  const ids = PLN.PATH.map((s) => s.id);
  assert.equal(ids.indexOf('ear-chord'), ids.indexOf('chord-change') + 1);
  const ears = (p) => PLN.suggest(p, day).steps.filter((s) => PL.exercise(s.id).cat === 'ear');
  assert.equal(ears(progress).length, 0);
  PP.logClean(progress, 'down-up', { date: day, tempo: 70 });   // a later step, so that it's the one kept
  PP.logScore(progress, 'ear-chord', { date: day, count: 7, label: 'Which chord?' });
  assert.deepEqual(ears(progress).map((x) => [x.id, x.minutes]), [['ear-updown', 2]], 'then the first one not tried');
  PP.logScore(progress, 'ear-updown', { date: day, count: 7, label: 'Higher or lower?' });
  assert.equal(ears(progress)[0].id, 'ear-string');
});

test('Practise this song: Hear the changes, with the song\'s chords; old names still found', () => {
  const ir = parse('{D>DD}\n[C]one [F]two [G7]three [C]four');
  const step = SP.songPlan({ title: 'Test', ir, changes: [] }).steps.find((s) => s.id === 'ear-song');
  assert.equal(step.settings.prQuizChords, 'C F G7 C');
  assert.equal(SP.parsePlan('2 min  Hear the changes').steps[0].kind, 'hear');
  assert.equal(SP.parsePlan('2 min  hear changes').steps[0].kind, 'hear');
  assert.equal(SP.findExercise('Ear training: call and response').id, 'ear');
  assert.equal(SP.findExercise('What do you hear?').id, 'ear-updown');
  assert.equal(SP.songPlan({ title: 'One chord', ir: parse('[C]one [C]two'), changes: [] }).steps.some((s) => s.id === 'ear-song'), false);
});

test('settings are on the page and the release is recorded', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) for (const id of ['prQuizLevel', 'prQuizNames', 'prQuizChords']) assert.ok(read(f).includes(`id="${id}"`), `${id} in ${f}`);
  assert.match(read('web/pr_js.js'), /ITEM_IDS[^\n]*prQuizChords|prQuizChords[^\n]*ITEM_IDS/);
  assert.match(read('docs/user-guide.md'), /^### Ear training$/m);
  assert.match(read('CHANGELOG.md'), /^## v5\.72\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.72\.0 \|/m);
});

test('the answer buttons carry no data-kind, which the settings code hides by', () => {
  assert.doesNotMatch(read('web/pr_css.css'), /pr-quiz-answers\[data-kind/);
  const js = read('web/pr_js.js');
  const show = js.slice(js.indexOf('function prQuizShow('), js.indexOf('function prQuizPlay('));
  assert.ok(show.length > 500);
  assert.doesNotMatch(show, /dataset\.kind =/);
});
