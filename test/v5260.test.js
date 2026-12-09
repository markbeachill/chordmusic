'use strict';
// 5.26.0: a live score; a bar played on the strings of the bar before is "lost your place"; report diagnostics.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// single-string picking, baritone: E B G D, 8 notes a bar; round 1 the app's (Hear it), round 2 yours
const notes = [];
for (let round = 0; round < 2; round += 1) for (const string of [3, 2, 1, 0]) for (let k = 0; k < 8; k += 1) notes.push({ string, fret: 0, round, rh: k % 2 ? 'm' : 'i' });
const schedule = { countInDuration: 6, step: 0.75, tempo: 40, beatsPerBar: 4 };
const expected = PE.expectedNotes(notes, schedule, { heard: (n) => n.round === 1 });
const names = ['D', 'G', 'B', 'E'];

test('expectedNotes: the strings a bar before and after', () => {
  const first = expected[0];
  assert.equal(first.string, 3);
  assert.equal(first.barBefore, 0, 'the app\'s last bar: the D string');
  assert.equal(first.barAfter, 2);
  assert.equal(expected[expected.length - 1].barAfter, null);
});

test('Mark\'s bars 29-32: every note the string of the bar before is a bar behind, not 32 wrong strings', () => {
  const heard = expected.map((n) => ({ time: n.time + 0.02, flux: 5, forIndex: n.index, pick: 'wrong', heardString: n.barBefore }));
  const g = PE.gradePicking({ expected, heard, step: 0.75 });
  assert.deepEqual(Object.values(g.bars).map((b) => b.place), ['behind', 'behind', 'behind', 'behind']);
  assert.ok(g.notes.every((n) => n.lost === 'behind'));
  const summary = PE.pickSummary(g.notes, { names });
  assert.match(summary, /4 bars a bar behind \(lost your place\)/);
  assert.doesNotMatch(summary, /wrong string/);
  assert.match(PE.pickAdvice(g.notes, { names }), /lost your place/);
  assert.match(PE.barPrompt(g.bars[4]).text, /^A bar behind/);
  const report = PE.pickReport({ head: { exercise: 'Single-string picking', version: '5.26.0', diag: ['Count-in clicks heard at (raw, ms after each played): 49, 51'] }, segments: [{ tempo: 40, notes: g.notes, result: g }], names });
  assert.match(report, /^ChordMusic 5\.26\.0: picking heard by the microphone$/m);
  assert.match(report, /^Diagnostics:\n {2}Count-in clicks heard at/m);
  assert.match(report, /^Bar 5: 8\/8 · .* · a bar behind \(lost place\): /m);
});

test('a bar ahead, and a few slips, are told apart', () => {
  const ahead = expected.filter((n) => n.barAfter !== null).map((n) => ({ time: n.time, flux: 5, forIndex: n.index, pick: 'wrong', heardString: n.barAfter }));
  const g = PE.gradePicking({ expected, heard: ahead, step: 0.75 });
  assert.equal(g.bars[4].place, 'ahead');
  const slips = expected.map((n) => ({ time: n.time, flux: 5, forIndex: n.index, pick: n.slot < 2 ? 'wrong' : 'right', heardString: n.slot < 2 ? n.barBefore : n.string }));
  const s = PE.gradePicking({ expected, heard: slips, step: 0.75 });
  assert.equal(s.bars[4].place, null, 'two notes out of eight: slips, not lost');
  assert.match(PE.pickSummary(s.notes, { names }), /on the wrong string/);
});

test('extra sounds are counted by bar', () => {
  const heard = expected.map((n) => ({ time: n.time, flux: 5, forIndex: n.index, pick: 'right', heardString: n.string }));
  heard.push({ time: expected[3].time + 0.3, flux: 2, forIndex: 3, pick: 'unsure', heardString: null });
  const g = PE.gradePicking({ expected, heard, step: 0.75 });
  assert.equal(g.bars[4].extras, 1);
  assert.equal(g.bars[5].extras, 0);
});

test('liveScore: right % and a score out of 10', () => {
  assert.equal(PE.liveScore([]), null);
  const graded = [
    { result: 'hit', pick: 'right', even: 0.01 }, { result: 'hit', pick: 'right', even: 0.09 },
    { result: 'hit', pick: 'wrong', even: 0 }, { result: 'missed' }, { result: 'hit', pick: 'right', even: -0.02 }
  ];
  const live = PE.liveScore(graded, { band: 0.06 });
  assert.deepEqual({ notes: live.notes, right: live.right, score: live.score }, { notes: 5, right: 60, score: 4 });   // 5.27.0 adds even and good
});

test('the live line, the app\'s round and the diagnostics, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) assert.match(read(f), /id="prPcStats"/);
  const js = read('web/pr_js.js');
  assert.match(js, /Score \$\{live\.score\}\/10/);   // 5.27.0 words it 'Right string n% · Even n% → Score n/10'
  assert.match(js, /My turn: listen/);   // 5.27.0: a banner says whose turn it is
  assert.match(js, /function prPickDiag\(state\)/);
  assert.match(js, /diag: prPickDiag\(state\)/);
});

test('5.26.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  const atLeast = (v) => assert.ok(v.localeCompare('5.26.0', undefined, { numeric: true }) >= 0, v);
  atLeast(pkg.version);
  const lock = JSON.parse(read('package-lock.json'));
  atLeast(lock.version);
  atLeast(lock.packages[''].version);
  assert.match(read('CHANGELOG.md'), /^## v5\.26\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.26\.0 \| 2026-12-08 \|.*test\/v5260\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5260\.test\.js/);
  assert.match(read('docs/user-guide.md'), /A bar behind/);
});
