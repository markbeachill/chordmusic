'use strict';
// 5.30.0: the microphone for scales, tunes, sequences and the spider: the picking ear, with a check for a
// note a fret out (right string, wrong note), the fret and left-hand finger in the count, and "Right note".
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const RATE = 48000;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const pluck = (midi, secs = 0.08) => Float32Array.from({ length: Math.round(secs * RATE) }, (_, i) => [1, 0.5, 0.3].reduce((a, w, k) => a + w * 0.2 * Math.exp(-3 * i / RATE) * Math.sin(2 * Math.PI * hz(midi) * (k + 1) * i / RATE), 0));
const before = new Float32Array(Math.round(0.06 * RATE));
const tuning = [67, 60, 64, 69];   // G C E A

test('whichString with nearFrets: the right note is right; a fret out is wrong, with the fret heard', () => {
  const note = { string: 2, fret: 3 };   // E string fret 3: G4 (67)
  const right = PE.whichString({ before, after: pluck(67), sampleRate: RATE, note, tuning, nearFrets: true });
  assert.equal(right.verdict, 'right');
  const up = PE.whichString({ before, after: pluck(68), sampleRate: RATE, note, tuning, nearFrets: true });
  assert.equal(up.verdict, 'wrong');
  assert.equal(up.string, 2);
  assert.equal(up.fret, 4);
  const down = PE.whichString({ before, after: pluck(65), sampleRate: RATE, note, tuning, nearFrets: true });
  assert.equal(down.fret, 1);
  // without it (picking a held chord), the string check only, as before
  assert.equal(PE.whichString({ before, after: pluck(67), sampleRate: RATE, note, tuning }).verdict, 'right');
});

test('a fret out is its own line and tip, not "the wrong string"', () => {
  const graded = Array.from({ length: 10 }, (_, i) => ({ result: 'hit', index: i, string: 2, fret: 3, pick: i < 3 ? 'wrong' : 'right', heardString: 2, ...(i < 3 ? { heardFret: 4 } : {}), error: 0, even: 0 }));
  const summary = PE.pickSummary(graded);
  assert.match(summary, /3 a fret out \(the wrong note on the right string\)/);
  assert.doesNotMatch(summary, /wrong string/);
  assert.match(PE.pickAdvice(graded), /a fret out: one finger per fret/);
  const expected = [{ time: 1, index: 0, string: 2, fret: 3, bar: 0, slot: 0, slots: 4 }];
  const g = PE.gradePicking({ expected, heard: [{ time: 1, flux: 5, forIndex: 0, pick: 'wrong', heardString: 2, heardFret: 4 }], step: 1 });
  assert.equal(g.notes[0].heardFret, 4);
  const report = PE.pickReport({ head: {}, segments: [{ tempo: 60, notes: g.notes, result: g }], names: ['G', 'C', 'E', 'A'] });
  assert.match(report, /E3✗E4/);
});

test('in the app: scales, tunes and the spider listen, show the fret and finger, keep the hand', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /const PICK_KINDS = \['single', 'alternate', (?:'updown', )?'picking', 'scale', 'melody'(, 'ear')?\];/);
  assert.match(js, /const prPickKind = \(\) => pr\.mode === 'spider' \|\| /);
  assert.match(js, /const prFretSlips = \(\) => pr\.mode === 'spider' \|\| /);
  assert.match(js, /nearFrets: prFretSlips\(\)/);
  assert.match(js, /heardFret: which\.fret/);
  assert.match(js, /const pickTrim = Boolean\(prPickKind\(\)\)( && !prFretSlips\(\))?;/);   // 5.34.0: the hand goes in every picking exercise (the finger is on the dot and under the tab)
  assert.match(js, /\$\{prFretSlips\(\) \? 'Right note' : 'Right string'\}/);
  assert.match(js, /practiceEl\.classList\.remove\('pr-picking'\);/);   // other exercises drop the picking layout
  assert.match(read('web/pr_css.css'), /\.practice:is\(\[data-mode="notes"\], \[data-mode="spider"\]\)\.pr-picking \.practice-stage/);
  assert.doesNotMatch(read('web/pr_css.css'), /\.practice\[data-mode="notes"\]/);
});

test('5.30.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  const atLeast = (v) => assert.ok(v.localeCompare('5.30.0', undefined, { numeric: true }) >= 0, v);
  atLeast(pkg.version);
  const lock = JSON.parse(read('package-lock.json'));
  atLeast(lock.version);
  atLeast(lock.packages[''].version);
  assert.match(read('CHANGELOG.md'), /^## v5\.30\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.30\.0 \| 2026-12-08 \|.*test\/v5300\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5300\.test\.js/);
  assert.match(read('docs/user-guide.md'), /a fret out/);
});
