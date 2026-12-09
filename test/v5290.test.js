'use strict';
// 5.29.0: strumming as picking: listens from the count-in (no timing check needed), judged against your own
// steady beat, a live score, a word after each bar, whose turn (Learn a strum), a copyable report.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const SE = require('../src/strum-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// eight down-strums a bar at 80 bpm (eighths 0.375 s), two bars
const expected = [];
for (let bar = 0; bar < 2; bar += 1) for (let k = 0; k < 8; k += 1) expected.push({ time: 2 + bar * 3 + k * 0.375, stroke: k % 2 ? 'U' : 'D', bar, slot: k, slots: 8, barTime: 2 + bar * 3, accent: false });

test('a steady bar 5% fast: every stroke played, and even (the old 70 ms window lost the last ones)', () => {
  const heard = expected.map((s) => ({ time: s.barTime + (s.time - s.barTime) * 0.95 + 0.02, peak: 0.1 }));
  const old = SE.gradeRhythm({ expected, heard, window: 0.07 });
  assert.ok(old.strokes.some((s) => s.result === 'missed'), 'with the 70 ms window, the bar\'s end is "missed"');
  const g = SE.gradeRhythm({ expected, heard, window: Math.min(0.18, 0.375 * 0.45) });
  assert.ok(g.strokes.every((s) => s.result === 'hit'));
  assert.ok(g.strokes.every((s) => Math.abs(s.even) < 0.01));
  assert.ok(g.bars[0].pace < -0.04);
  assert.match(SE.strumBarPrompt(g.bars[0]).text, /even, but rushing/i);
  assert.deepEqual(SE.strumScore(g.strokes), { strokes: 16, played: 100, even: 100, good: 16, score: 10 });
});

test('an uneven bar is uneven; nothing heard says so; an even bar in time is praised', () => {
  const wobble = [0, 0.07, -0.06, 0.08, -0.07, 0.05, -0.08, 0.06];
  const heard = expected.map((s) => ({ time: s.time + wobble[s.slot], peak: 0.1 }));
  const g = SE.gradeRhythm({ expected, heard, window: 0.168 });
  assert.ok(g.bars[0].spread > 0.06);
  assert.match(SE.strumBarPrompt(g.bars[0]).text, /^Uneven/);
  const none = SE.gradeRhythm({ expected, heard: [], window: 0.168 });
  assert.match(SE.strumBarPrompt(none.bars[0]).text, /^Nothing heard/);
  const fine = SE.gradeRhythm({ expected, heard: expected.map((s) => ({ time: s.time + 0.01, peak: 0.1 })), window: 0.168 });
  assert.equal(SE.strumBarPrompt(fine.bars[0]).text, 'Even and in time ✓');
});

test('strumScore: too light to hear doesn\'t count either way', () => {
  const s = [{ result: 'hit', even: 0.01 }, { result: 'hit', even: 0.09 }, { result: 'missed' }, { result: 'unheard' }];
  assert.deepEqual(SE.strumScore(s, { band: 0.06 }), { strokes: 3, played: 67, even: 50, good: 1, score: 3 });
  assert.equal(SE.strumScore([]), null);
});

test('strumReport: head, score, bar by bar against your own beat, pace, diagnostics', () => {
  const heard = expected.map((s) => ({ time: s.barTime + (s.time - s.barTime) * 0.95, peak: 0.1 }));
  const g = SE.gradeRhythm({ expected, heard: [...heard, { time: 2.2, peak: 0.02 }], window: 0.168 });
  const text = SE.strumReport({ head: { version: '5.29.0', exercise: 'Down-strums', runDelayMs: 74, diag: ['Count-in clicks heard at (raw, ms after each played): 74, 75'] }, segments: [{ tempo: 80, strokes: g.strokes, result: g, extra: g.extra }] });
  assert.match(text, /^ChordMusic 5\.29\.0: strumming heard by the microphone$/m);
  assert.match(text, /^Delay heard from the count-in clicks, used for this run: 74 ms$/m);
  assert.match(text, /^Score: 10\/10 = strokes played and even/m);
  assert.match(text, /^Bar 1: 8\/8 · .* · pace 5% fast · 1 extra sound: D✓/m);
  assert.match(text, /^Diagnostics:\n {2}Count-in clicks/m);
});

test('in the app: strumming listens from the count-in, and shows the turn, the word, the score, the report', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /\((?:pr\.mode === 'strum'|prRhythmMode\(\)) && !\$p\('prCountIn'\)\.checked\)/);
  assert.match(js, /return (?:pr\.mode === 'strum'|prRhythmMode\(\)) && \$p\('prListen'\)\.checked && \(Boolean\(prDelay\(\)\) \|\| \$p\('prCountIn'\)\.checked/);
  assert.match(js, /state\.countErrs\.push\(raw - c\);/);
  assert.match(js, /const time = raw - \(state\.runDelay \?\? delay\);\n {12}\/\/ a sound near a click/);
  assert.match(js, /window: Math\.min\(0\.18, eighth \* 0\.45\)/);
  assert.match(js, /function prStrumTurn\(state/);
  assert.match(js, /SE\.strumBarPrompt\(info, \{ band \}\)/);
  assert.match(js, /pr\.pickReportText = prStrumReport\(state\);/);
  assert.match(js, /if \(!pr\.rhythmOn && !demo && (?:pr\.mode === 'strum'|prRhythmMode\(\)) && \$p\('prListen'\)\.checked\)/);
  assert.match(read('src/preload.js'), /strumEar: require\('\.\/strum-ear'\),/);
});

test('5.29.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  const atLeast = (v) => assert.ok(v.localeCompare('5.29.0', undefined, { numeric: true }) >= 0, v);
  atLeast(pkg.version);
  const lock = JSON.parse(read('package-lock.json'));
  atLeast(lock.version);
  atLeast(lock.packages[''].version);
  assert.match(read('CHANGELOG.md'), /^## v5\.29\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.29\.0 \| 2026-12-08 \|.*test\/v5290\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5290\.test\.js/);
  assert.match(read("docs/user-guide.md"), /Played 100% · Even 90%/);
});
