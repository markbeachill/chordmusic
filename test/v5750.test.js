// 5.75.0: noodling and the metronome in the four sections on a PC
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const PL = require('../src/practice-catalog');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const part = (from, to) => { const a = js.indexOf(from), b = js.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return js.slice(a, b); };
const strong = new Function('PL', 'NOTE_NAMES', `${part('const prStrong =', 'const prNoodlePage')}; return prStrong;`)(PL, NAMES);
const pageOf = new Function(`${part('const prNoodlePage =', '/** Noodling.')}; return prNoodlePage;`)();

test('the strong notes are the chord’s own notes that are among the dots', () => {
  assert.deepEqual(strong({ key: 'C', set: 'pent' }, 'G'), ['G', 'D']);
  assert.deepEqual(strong({ key: 'C', set: 'pent' }, 'Am'), ['A', 'C', 'E']);
  assert.deepEqual(strong({ key: 'C', set: 'three' }, 'F'), ['C']);
  assert.deepEqual(strong({ key: 'C', set: 'chord' }, 'G7'), ['G', 'B', 'D', 'F']);
  for (const p of PL.PROGRESSIONS) for (const c of PL.progressionChords(p.id, 'G')) assert.ok(strong({ key: 'G', set: 'major' }, c).length, `${p.id} ${c}`);
});

test('the boxes across: the whole progression, and never fewer than four bars', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 12].map(pageOf), [4, 4, 6, 4, 5, 12]);
});

test('both apps have the sections, shown on a wide window only', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) for (const id of ['prSoloTurn', 'prSoloBoxes', 'prSoloStrong', 'prSoloBpm', 'prSoloTap', 'prSoloSay']) assert.ok(read(f).includes(`id="${id}"`), `${id} in ${f}`);
  const css = read('web/pr_css.css');
  assert.match(css, /\.pr-solo-top\.pr-solo-top, \.pr-solo-strong, \.pr-solo-tempo, \.pr-solo-say \{ display: none; \}\n@media \(min-width: 1180px\)/);
  for (const line of css.split('\n')) if (line.includes('.pr-solo-') && !line.startsWith('  ')) assert.match(line, /display: none/);
});

test('the release is written up', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.75\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.75\.0 \|/m);
  assert.doesNotMatch(read('AGENTS.md'), /Not on it yet/);
});
