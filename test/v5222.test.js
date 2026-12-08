'use strict';
// 5.22.2: a copyable report of a picking run; another string's own note isn't counted as a harmonic.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const exp = Array.from({ length: 16 }, (_, i) => ({ time: 4 + i * 0.5, index: i, string: i % 4, fret: i % 4 === 0 ? 2 : 0, chord: i < 8 ? 'C' : 'Am', bar: Math.floor(i / 8), slot: i % 8, slots: 8, stroke: 'N', accent: false }));
const heard = exp.filter((n) => n.index !== 5 && n.index !== 13).map((n) => ({ time: n.time + 0.08 + (n.index === 7 ? 0.09 : 0), flux: 8, forIndex: n.index, pick: n.index === 11 ? 'wrong' : 'right', heardString: n.index === 11 ? 0 : n.string, scores: n.index === 11 ? [0.0123, 0.001, 0.002, 0.0041] : [] }));
heard.push({ time: exp[13].time + 0.05, flux: 1, forIndex: 13, pick: 'unsure', heardString: null, scores: [] });   // something faint where note 14 was due

test('pickReport: the head, the result, each bar note by note, and the wrong strings with their scores', () => {
  const result = PE.gradePicking({ expected: exp, heard, step: 0.5 });
  const text = PE.pickReport({
    head: { exercise: 'Four-string pattern (G C E A)', instrument: 'Baritone ukulele (DGBE)', tuning: 'D G B E', tempo: 60, perBeat: 2, chords: 'C Am', delayMs: 86, delayDate: '2026-12-08', sound: 'Click only: you play the notes', notesToo: false, bandMs: 60, when: '08/12/2026, 17:20' },
    segments: [{ tempo: 60, notes: result.notes, result }],
    names: ['D', 'G', 'B', 'E']
  });
  const lines = text.split('\n');
  assert.equal(lines[0], 'ChordMusic: picking heard by the microphone');
  assert.equal(lines[1], 'Four-string pattern (G C E A) · Baritone ukulele (DGBE) (D G B E)');
  assert.match(text, /^Tempo: 60 bpm, two notes a beat · chords C Am$/m);
  assert.match(text, /^This device's delay \(timing check\): 86 ms, measured 2026-12-08$/m);
  assert.match(text, /^Result: Heard 14 of 16 notes · 1 on the wrong string \(D for E\) · 2 missed · /m);
  assert.match(text, /^Of the 2 missed notes, the microphone heard nothing at 1 and only something faint at 1\.$/m);
  const bar1 = lines.find((l) => l.startsWith('Bar 1 (C)'));
  assert.match(bar1, /^Bar 1 \(C\): 7\/8 · \+\d+ ms against the click · spread \d+ ms: D2✓/);
  assert.match(bar1, / G–· /, 'note 6, on the G string: nothing heard');
  const bar2 = lines.find((l) => l.startsWith('Bar 2 (Am)'));
  assert.match(bar2, / E✗D[+−]\d+/, 'note 12: the E string due, the D heard');
  assert.match(bar2, / G–~ /, 'note 14: only something faint');
  assert.match(text, /^Bar 2 note 4: E string due, heard D · D 12\.3, G 1\.0, B 2\.0, E 4\.1$/m);
});

test('pickReport: a run whose tempo moved lists each tempo; nothing measured says so', () => {
  const r = PE.gradePicking({ expected: exp.slice(0, 8), heard, step: 0.5 });
  const text = PE.pickReport({ head: { exercise: 'Single-string picking', instrument: 'Ukulele', tempo: 60, perBeat: 2, delayMs: null }, segments: [{ tempo: 60, notes: r.notes, result: r }, { tempo: 64, notes: r.notes, result: r }], names: ['G', 'C', 'E', 'A'] });
  assert.match(text, /^Tempo: 60 → 64 bpm/m);
  assert.match(text, /^At 60 bpm:$/m);
  assert.match(text, /^At 64 bpm:$/m);
  assert.match(text, /timing check\): not measured/);
});

test('whichString: a string an octave below, ringing in sympathy, doesn\'t take the note\'s own sound as its harmonic', () => {
  const RATE = 48000;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const buf = new Float32Array(RATE);
  const add = (midi, amp, harmonics) => { const f = hz(midi); for (let i = Math.round(0.4 * RATE); i < buf.length; i += 1) { const t = i / RATE - 0.4; let v = 0; harmonics.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * t); }); buf[i] += amp * v * Math.exp(-t * 0.7) * Math.min(1, t / 0.003); } };
  // the E string picked (E4); the D string, fretted at 2 (E3), answers mostly on its second harmonic
  add(64, 0.02, [1, 0.3, 0.1]);
  add(52, 0.02, [0.2, 1.2]);
  const ring = PE.sampleRing(32768);
  ring.push(buf, 0);
  const w = PE.whichString({ ...PE.noteWindows(ring, 0.4, RATE), sampleRate: RATE, note: { string: 3, fret: 0, shape: [2, 0, 1, 0] }, tuning: [50, 55, 59, 64] });
  assert.equal(w.verdict, 'right');
  assert.match(read('src/pick-ear.js'), /if \(k > 0 && skip\.some\(\(g\) => Math\.abs\(at \/ g - 1\) < 0\.03\)\) return;/);
});

test('My Practice: Copy a detailed report after a run, both apps alike', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /data-copy-report>Copy a detailed report<\/button>/);
  assert.match(js, /navigator\.clipboard\.writeText\(text\)/);
  assert.match(js, /return PE\.pickReport\(\{ head, segments:/);
  assert.match(js, /scores: which\.scores\.map/);
  assert.ok(read('index.html').includes('data-copy-report>Copy a detailed report</button>'));
});

test('5.22.2: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.22.2');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.22.2');
  assert.equal(lock.packages[''].version, '5.22.2');
  assert.match(read('CHANGELOG.md'), /^## v5\.22\.2 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.22\.2 \| 2026-12-08 \|.*test\/v5222\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5222\.test\.js/);
  assert.match(read('docs/user-guide.md'), /Copy a detailed report/);
});
