// 5.71.0: What do you hear?: the questions, their sounds, the round and what comes next
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const EQ = require('../src/ear-quiz');
const PL = require('../src/practice-catalog');
const PP = require('../src/practice-progress');
const PLN = require('../src/practice-plan');
const help = require('../src/practice-help');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
let seed = 11;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const triad = (root, third) => [root + 7, root, root + third, root + 12];
const shapes = {};
[['C', 60], ['D', 62], ['E', 64], ['F', 65], ['G', 67], ['A', 69]].forEach(([n, m]) => { shapes[n] = triad(m, 4); shapes[`${n}m`] = triad(m, 3); });
const SETS = [
  { tuning: [67, 60, 64, 69], chords: EQ.chordsFor('uke'), shapes },
  { tuning: [50, 55, 59, 64], chords: EQ.chordsFor('baritone'), shapes },
  { tuning: [40, 45, 50, 55, 59, 64], chords: EQ.chordsFor('guitar'), shapes: Object.fromEntries(Object.entries(shapes).map(([n, notes]) => [n, [null, null, ...notes]])) }
];
const sounded = (s) => s.notes.filter((m) => m !== null);

test('a round is ten questions whose answer is what plays, on every instrument', () => {
  for (const set of SETS) for (const kind of EQ.KINDS) for (let r = 0; r < 20; r += 1) {
    const round = EQ.makeRound(kind.id, { ...set, rand });
    assert.equal(round.length, 10);
    for (const q of round) {
      const list = q.options || EQ.options(kind.id, set);
      assert.ok(list.some((o) => o.id === q.answer), `${kind.id}: ${q.answer} is a button`);
      for (const s of q.sounds) {
        assert.equal(s.notes.length, set.tuning.length);
        assert.ok(sounded(s).length && sounded(s).every(Number.isFinite));
        assert.ok(s.at < q.length);
      }
      const [a, b] = q.sounds.map((s) => sounded(s)[0]);
      if (kind.id === 'updown') assert.equal(b > a ? 'high' : 'low', q.answer);
      if (kind.id === 'interval') assert.equal(String(b - a), q.answer);
      if (kind.id === 'string') assert.equal(a, set.tuning[Number(q.answer)]);
      if (kind.id === 'quality') assert.equal(/m$/.test(q.chords[0]) ? 'minor' : 'major', q.answer);
      if (kind.id === 'chord') assert.deepEqual(q.sounds[0].notes, set.shapes[q.answer]);
      if (kind.id === 'change') {
        assert.deepEqual(q.sounds[0].notes, set.shapes[q.start]);
        assert.deepEqual(q.sounds[7].notes, set.shapes[q.answer]);
        assert.match(q.ask, new RegExp(`starts on ${q.start}\\.`));
        assert.equal(q.options.find((o) => o.note === 'no change').id, q.start);
      }
      for (const d of q.dots || []) assert.ok(d.fret >= 0 && d.fret <= 5, 'on the picture');
    }
  }
});

test('the answers are mixed: no long runs, each one comes up; some bars don\'t change', () => {
  let same = 0;
  for (let r = 0; r < 50; r += 1) {
    const two = EQ.makeRound('updown', { ...SETS[0], rand }).map((q) => q.answer).join(' ');
    assert.doesNotMatch(two, /(high ?){4}|(low ?){4}/);
    const four = EQ.makeRound('chord', { ...SETS[0], rand }).map((q) => q.answer);
    assert.equal(new Set(four).size, 4);
    same += EQ.makeRound('change', { ...SETS[0], rand }).filter((q) => q.start === q.answer).length;
  }
  assert.ok(same > 100 && same < 250, `${same} of 500 stay the same`);
});

test('Higher or lower? starts far apart and comes closer', () => {
  const round = EQ.makeRound('updown', { ...SETS[0], rand });
  assert.ok(round.slice(0, 4).every((q) => q.gap >= 7));
  assert.ok(round.slice(7).every((q) => q.gap <= 2));
});

test('two rounds running of 8 or more offer the next kind; the last has none', () => {
  const s = (count, label = 'Higher or lower?') => ({ count, label });
  assert.equal(EQ.nextKind([s(8)], 'updown'), null);
  assert.equal(EQ.nextKind([s(8), s(7)], 'updown'), null);
  assert.equal(EQ.nextKind([s(3), s(8), s(9, 'Which string?'), s(10)], 'updown').id, 'string');
  assert.equal(EQ.nextKind([s(10, 'How far apart?'), s(10, 'How far apart?')], 'interval'), null);
});

test('it is an exercise like the others: catalog, help, done when scored, no microphone', () => {
  const e = PL.exercise('what-you-hear');
  assert.equal(e.mode, 'quiz');
  assert.equal(PL.EXERCISES.length, 45);
  const progress = PP.emptyProgress();
  assert.equal(PLN.done(progress, 'what-you-hear'), false);
  PP.logScore(progress, 'what-you-hear', { date: '2026-12-31', count: 8, label: 'Higher or lower?' });
  assert.equal(PLN.done(progress, 'what-you-hear'), true);
  assert.equal(help.slides('what-you-hear').length, 5);
  const block = js.slice(js.indexOf('5.71.0: What do you hear? (src/ear-quiz.js)'), js.indexOf('function prQuizStop()'));
  assert.doesNotMatch(block, /prNoteEar|getUserMedia/);
  for (const f of ['web/pr_markup.html', 'index.html']) for (const id of ['prQuizKind', 'prQuizAsk', 'prQuizPic', 'prQuizAnswers', 'prQuizAgain', 'prQuizNext', 'prQuizDots', 'prQuizScore']) assert.ok(read(f).includes(`id="${id}"`), `${id} in ${f}`);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.71\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.71\.0 \|/m);
});
