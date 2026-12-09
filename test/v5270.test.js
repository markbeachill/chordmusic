'use strict';
// 5.27.0: the click told apart by its sound; evenness against your own steady pace; whose turn; the score explained.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const RATE = 48000;
const tone = (parts, secs, decay = 0) => Float32Array.from({ length: Math.round(secs * RATE) }, (_, i) => parts.reduce((a, [f, amp]) => a + amp * Math.exp(-decay * i / RATE) * Math.sin(2 * Math.PI * f * i / RATE), 0));
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const tuning = [50, 55, 59, 64];   // baritone D G B E
const silence = new Float32Array(Math.round(0.06 * RATE));

test('clickLike: the app\'s 1000 Hz click is the click; an E string picked (its 3rd harmonic near 1000 Hz) is not', () => {
  const midis = PE.stringNotes(tuning);
  const click = PE.clickLike({ before: silence, after: tone([[1000, 0.2]], 0.08, 60), sampleRate: RATE, midis });
  const e = PE.clickLike({ before: silence, after: tone([[hz(64), 0.3], [hz(64) * 2, 0.15], [hz(64) * 3, 0.08]], 0.08, 3), sampleRate: RATE, midis });
  const both = PE.clickLike({ before: silence, after: tone([[1000, 0.05], [hz(50), 0.3], [hz(50) * 2, 0.1]], 0.08, 3), sampleRate: RATE, midis });
  assert.ok(click > 5, `click ${click}`);
  assert.ok(e < 1, `E string ${e}`);
  assert.ok(both < 1, `a D picked on a quiet click ${both}`);
});

// Mark's 5.26 run, bar 23: every note a little earlier than the one before: 5% fast, but steady
const bar = (rel, off, wrong = []) => {
  const expected = rel.map((_, i) => ({ time: i * 0.75, index: i, bar: 0, string: 0, slot: i, slots: 8 }));
  const heard = rel.map((r, i) => ({ time: i * 0.75 + (r + off) / 1000, flux: 20, forIndex: i, pick: wrong.includes(i) ? 'wrong' : 'right', heardString: wrong.includes(i) ? 1 : 0, top: 0.8 }));
  return PE.gradePicking({ expected, heard, step: 0.75 });
};

test('steady at your own pace is even: Mark\'s bar 23 (was spread 165 ms, now within 40)', () => {
  const g = bar([165, 109, 60, 4, -31, -95, -100, -111], -259);
  assert.ok(g.bars[0].pace < -0.04 && g.bars[0].pace > -0.07, String(g.bars[0].pace));
  assert.ok(g.bars[0].spread < 0.04, String(g.bars[0].spread));
  assert.equal(PE.cleanBar(g.notes), true);
  assert.match(PE.barPrompt(g.bars[0]).text, /rushing/);
  assert.equal(PE.liveScore(g.notes).score, 10);
});

test('an uneven bar stays uneven, and a stray note doesn\'t tilt the line', () => {
  const g = bar([0, -60, 70, -45, 82, -45, 0, -2], -95);
  assert.ok(Math.abs(g.bars[0].pace) < 0.01);
  assert.ok(g.bars[0].spread > 0.07);
  const s = bar([-238, 260, 183, 109, -34, -57, -92, -131], 15, [0, 4]);
  assert.ok(s.notes.slice(1).filter((n) => n.pick !== 'wrong').every((n) => Math.abs(n.even) < 0.09));
  assert.ok(Math.abs(bar([0, 0, 0, 0, 0, 0, 0, 0], 0).bars[0].pace) < 1e-9);
  // too far off tempo to be steady playing: held at 12%
  assert.equal(bar([-350, -250, -150, -50, 50, 150, 250, 350], 0).bars[0].pace, 0.12);
});

test('a "wrong string" that hardly sounded (a left-over click) is unsure, not wrong', () => {
  const expected = [0, 1, 2, 3, 4, 5].map((i) => ({ time: i * 0.75, index: i, bar: 0, string: 0, slot: i, slots: 8 }));
  const heard = expected.map((n, i) => ({ time: n.time, flux: 20, forIndex: i, pick: i === 2 ? 'wrong' : 'right', heardString: i === 2 ? 3 : 0, top: i === 2 ? 0.019 : 0.8 }));
  const g = PE.gradePicking({ expected, heard, step: 0.75 });
  assert.equal(g.notes[2].pick, 'unsure');
  assert.equal(g.notes[2].weak, true);
  heard[2].top = 0.5;
  assert.equal(PE.gradePicking({ expected, heard, step: 0.75 }).notes[2].pick, 'wrong', 'a real slip is still a slip');
});

test('liveScore explains itself: right %, even %, and the notes behind the score', () => {
  const graded = [
    { result: 'hit', pick: 'right', even: 0.01 }, { result: 'hit', pick: 'right', even: 0.09 },
    { result: 'hit', pick: 'wrong', even: 0 }, { result: 'missed' }, { result: 'hit', pick: 'right', even: -0.02 }
  ];
  assert.deepEqual(PE.liveScore(graded, { band: 0.06 }), { notes: 5, right: 60, even: 75, good: 2, score: 4 });
});

test('the report: the score explained, each bar\'s pace, and every sound in the untidiest bars', () => {
  const g = bar([165, 109, 60, 4, -31, -95, -100, -111], -259);
  const messy = bar([-228, -286, 33, 216, 171, 71, 37, -13], -57);
  const extra = { time: 0.3, flux: 3, heardString: null };
  const report = PE.pickReport({ head: { version: '5.27.0' }, segments: [{ tempo: 40, notes: g.notes, result: g, heard: g.notes.map((n) => n.heard) }, { tempo: 44, notes: messy.notes, result: messy, heard: [...messy.notes.map((n) => n.heard), extra] }], names: ['D', 'G', 'B', 'E'] });
  assert.match(report, /^Score: \d+\/10 = notes on the right string and even/m);
  assert.match(report, /pace [56]% fast/);
  assert.match(report, /^Every sound heard in the untidiest bars/m);
  assert.match(report, /^ {2}Bar 1: .*\* 20 D \| 300 3 \? \| .*\* 20 D/m);
});

test('in the app: the click told by its sound, whose turn, and the score line, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    assert.match(read(f), /id="prPcTurn"/);
    assert.match(read(f), /id="prPcWhy"/);
  }
  const js = read('web/pr_js.js');
  assert.match(js, /PE\.clickLike\(\{ before: stroke\.before, after: stroke\.after, sampleRate: stroke\.rate, midis: PE\.stringNotes\(tuning, shift\) \}\)/);
  assert.match(js, /if \(like >= 2\.5\) \{ state\.ignoredClicks/);
  assert.match(js, /top: Math\.max\(0, \.\.\.which\.scores\)/);
  assert.match(js, /function prDrawTurn\(/);
  assert.match(js, /🔊 My turn: listen/);
  assert.match(js, /🎸 Your turn: play/);
  assert.match(js, /\$\{live\.right\}% · Even \$\{live\.even\}% → Score \$\{live\.score\}\/10/);   // 5.30.0: 'Right note' for scales
  assert.match(js, /heard: state\.heard \|\| \[\] \}\]/);
});

test('5.27.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  const atLeast = (v) => assert.ok(v.localeCompare('5.27.0', undefined, { numeric: true }) >= 0, v);
  atLeast(pkg.version);
  const lock = JSON.parse(read('package-lock.json'));
  atLeast(lock.version);
  atLeast(lock.packages[''].version);
  assert.match(read('CHANGELOG.md'), /^## v5\.27\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.27\.0 \| 2026-12-08 \|.*test\/v5270\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5270\.test\.js/);
  assert.match(read('docs/user-guide.md'), /My turn: listen/);
});
