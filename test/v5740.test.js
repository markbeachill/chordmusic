// 5.74.0: Ear training in the four sections on a PC: the shapes you heard, a word on each answer, a box a question
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const EQ = require('../src/ear-quiz');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
let seed = 5;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const shapes = new Proxy({}, { get: (_t, k) => (typeof k === 'string' && /^[A-G]/.test(k) ? [60, 64, 67, 72] : undefined) });
const sequence = ['C', 'Am', 'F', 'G7'];
const levels = (k) => (k.levels || ['']).map((_, i) => i + 1);

test('every question, at every level: shapes that are chords, a short answer, and a word and a tip, right or wrong', () => {
  for (const kind of EQ.KINDS) for (const level of levels(kind)) {
    const o = { level, rand, shapes, sequence, family: 'uke', chords: EQ.chordsFor('uke') };
    for (const q of EQ.makeRound(kind.id, o)) {
      const list = q.options || EQ.options(kind.id, o);
      const where = `${kind.id} ${level}`;
      const names = EQ.shapesOf(q);
      if (['updown', 'string', 'interval'].includes(kind.id)) assert.deepEqual(names, [], where);
      else { assert.ok(names.length >= 1 && names.length <= 4, `${where}: ${names}`); for (const n of names) assert.match(n, /^[A-G][#b]?m?7?$/, where); }
      if (!q.self) assert.ok(EQ.briefOf(q, list).length, where);
      const good = EQ.remark(q, q.blanks ? q.answers : q.answer, list, 3);
      assert.ok(good.word === 'Right: 3 in a row' || q.self, where);
      const other = list.find((x) => x.id !== q.answer).id;
      const bad = EQ.remark(q, q.blanks ? q.answers.map(() => other) : other, list);
      for (const r of [good, bad]) { assert.ok(r.word && r.tip, where); assert.doesNotMatch(r.word + r.tip, /undefined/, where); }
    }
  }
});

test('the word on an answer with gaps: swapped, or how many were right', () => {
  const q = { kind: 'progression', blanks: [0, 1, 2, 3], answers: ['1', '4', '5', '1'] };
  assert.equal(EQ.remark(q, ['1', '5', '4', '1']).word, 'Nearly: you swapped 4 and 5');
  assert.equal(EQ.remark(q, ['1', '4', '4', '4']).word, '2 of 4 gaps right');
  assert.equal(EQ.remark({ ...q, blanks: [1], answers: ['4'] }, ['5']).word, 'You said 5');
  assert.equal(EQ.remark({ kind: 'chord', answer: 'Am' }, 'F', [{ id: 'F', label: 'F' }]).word, 'You said: F');
});

test('only a wide screen has the new parts; the page has them in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) for (const id of ['prQuizShapes', 'prQuizSay']) assert.ok(read(f).includes(`id="${id}"`), `${id} in ${f}`);
  const css = read('web/pr_css.css');
  assert.match(css, /\.pr-quiz-shapes, \.pr-quiz-say, \.pr-quiz-dots span \{ display: none; \}/);
  const wide = css.slice(css.lastIndexOf('@media (min-width: 1180px)'));
  for (const c of ['.pr-quiz-shapes {', '.pr-quiz-say {', '.pr-quiz-dots span {']) assert.ok(wide.includes(c), c);
  assert.match(read('CHANGELOG.md'), /^## v5\.74\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.74\.0 \|/m);
});
