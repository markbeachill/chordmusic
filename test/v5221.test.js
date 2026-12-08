'use strict';
// 5.22.1: picking heard by the change in the spectrum, and graded by order and evenness
// (a first try on a real ukulele heard 24 of 128 notes).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const SE = require('../src/strum-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const RATE = 48000;
const UKE = [67, 60, 64, 69];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 3;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
// a picked string: harmonics dying away, and the pick's short click
function pluck(buf, at, midi, amp, decay = 0.6) {
  const f = hz(midi);
  for (let i = Math.round(at * RATE); i < buf.length; i += 1) {
    const t = i / RATE - at;
    let v = 0;
    [1, 0.5, 0.3, 0.2, 0.1].forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * t); });
    buf[i] += amp * v * Math.exp(-t * decay) * Math.min(1, t / 0.003) + (t < 0.004 ? amp * 0.3 * rnd() : 0);
  }
}
function hear(notes, { seconds = 12, noise = 0.001, tracker = (o) => PE.fluxTracker(o) } = {}) {
  const buf = new Float32Array(RATE * seconds);
  for (const n of notes) pluck(buf, n.t, n.m, n.a);
  for (let i = 0; i < buf.length; i += 1) buf[i] += noise * rnd() * 2;
  const tr = tracker({ sampleRate: RATE });
  const got = [];
  for (let i = 0; i < buf.length; i += 128) got.push(...tr.push(buf.subarray(i, i + 128), i / RATE));
  // each note: the strongest sound within 30 ms of it (as the grader takes the strongest near a note)
  const matched = notes.map((n) => got.filter((g) => Math.abs(g.time - n.t) < 0.03).sort((x, y) => (y.flux || 0) - (x.flux || 0))[0] || null);
  const errors = matched.map((g, i) => (g ? g.time - notes[i].t : null)).filter((e) => e !== null);
  return { got, hits: errors.length, extra: got.length - errors.length, errors };
}
// Four-string pattern on C (0003), soft, every string left ringing
const arpeggio = (bpm, amp, count = 32) => Array.from({ length: count }, (_, i) => ({ t: 0.5 + (i * 30) / bpm, m: UKE[i % 4] + [0, 0, 0, 3][i % 4], a: amp * (0.7 + 0.06 * ((i * 7) % 10)) }));

test('soft picked notes over ringing strings: the spectrum hears them, the strum ear\'s edge didn\'t', () => {
  const notes = arpeggio(90, 0.02, 30);
  const now = hear(notes);
  const before = hear(notes, { tracker: (o) => SE.onsetTracker({ ...o, minEdge: 0.0012 }) });
  assert.ok(now.hits >= 28, `heard ${now.hits} of 30`);
  assert.ok(before.hits <= 3, 'the 5.22.0 tracker missed nearly all of them (as on the real ukulele)');
  // (it also hears faint ghosts as strings ring on: the grader leaves those out, gradePicking below)
  assert.ok(now.errors.every((e) => Math.abs(e) < 0.012), 'each within 12 ms of when it was picked');
});

test('the same string picked again and again, a quick pattern, and a quiet room', () => {
  const same = Array.from({ length: 30 }, (_, i) => ({ t: 0.5 + i * 0.25, m: 60, a: 0.02 }));
  assert.equal(hear(same).hits, 30);
  assert.ok(hear(arpeggio(120, 0.015, 40)).hits >= 37, 'four a beat at 60, near enough');
  assert.equal(hear([], { noise: 0.003 }).got.length, 0, 'nothing in a quiet room with some hiss');
});

test('the worklet runs the new tracker and posts each note once the sound after it has come in', () => {
  assert.match(PE.WORKLET_SOURCE, /const fluxTracker = function fluxTracker|const fluxTracker = fluxTracker|const fluxTracker = /);
  assert.match(PE.WORKLET_SOURCE, /this\.waiting\.push\(s\)/);
  assert.doesNotMatch(PE.WORKLET_SOURCE, /onsetTracker\(/);
});

// grading: notes at 0.5 s, 2 a bar of 4 here for short lists
const expected = (count, perBar = 4) => Array.from({ length: count }, (_, i) => ({ time: 4 + i * 0.5, index: i, string: i % 4, fret: 0, bar: Math.floor(i / perBar), slot: i % perBar, slots: perBar, stroke: 'N', accent: false }));
const sound = (time, flux = 10, i = null, pick = 'right') => ({ time, flux, forIndex: i, pick, heardString: null });

test('gradePicking: by order within half a note, the strongest sound, ghosts left out', () => {
  const exp = expected(8);
  // 90 ms late throughout (a delay a little out): still every note, and even
  const late = exp.map((n) => sound(n.time + 0.09, 10, n.index));
  const a = PE.gradePicking({ expected: exp, heard: late, step: 0.5 });
  assert.equal(a.notes.filter((n) => n.result === 'hit').length, 8);
  assert.ok(Math.abs(a.bars[0].offset - 0.09) < 1e-9);
  assert.ok(a.bars[0].spread < 1e-9, 'even against its own beat');
  assert.equal(PE.cleanBar(a.notes.filter((n) => n.bar === 0), 0.06), true, 'clean: where the click is doesn\'t matter');
  // a string ringing on (a weak blip) next to a real note: the real one is taken; a weak blip alone is not a note
  const heard = [sound(4.02, 10, 0), sound(4.1, 1, 0), sound(4.52, 9, 1), sound(5.0, 1, 2), sound(5.51, 11, 3)];
  const b = PE.gradePicking({ expected: exp.slice(0, 4), heard, step: 0.5 });
  assert.deepEqual(b.notes.map((n) => n.result), ['hit', 'hit', 'missed', 'hit']);
  assert.equal(b.notes[0].heard.time, 4.02);
  assert.deepEqual([b.onNotes, b.missedNone, b.missedFaint, b.notes[2].near], [3, 0, 1, 'faint']);
  const d = PE.gradePicking({ expected: exp.slice(0, 4), heard: heard.slice(0, 3), step: 0.5 });
  assert.deepEqual([d.missedNone, d.missedFaint], [2, 0], 'nothing at all near the last two');
  // not yet due: half a note after its time
  assert.equal(PE.gradePicking({ expected: exp, heard: late, now: 4.6, step: 0.5 }).notes.length, 1);
  // uneven: one note 120 ms out
  const lumpy = late.map((h, i) => (i === 2 ? { ...h, time: h.time + 0.12 } : h));
  const c = PE.gradePicking({ expected: exp, heard: lumpy, step: 0.5 });
  assert.equal(PE.cleanBar(c.notes.filter((n) => n.bar === 0), 0.06), false);
  assert.equal(PE.cleanBar(c.notes.filter((n) => n.bar === 1), 0.06), true);
});

test('the summary says how even it was, and what the microphone heard', () => {
  const exp = expected(8);
  const r = PE.gradePicking({ expected: exp, heard: exp.map((n) => sound(n.time + 0.03, 10, n.index)), step: 0.5 });
  assert.equal(PE.pickSummary(r.notes, { names: ['g', 'C', 'E', 'A'] }), 'Heard 8 of 8 notes · evenly spaced');
  assert.equal(PE.soundsLine(r), null, 'nothing missed, nothing to say');
  assert.match(PE.soundsLine({ missedNone: 5, missedFaint: 0 }), /heard nothing: pick a little firmer, or move it nearer/);
  assert.match(PE.soundsLine({ missedNone: 0, missedFaint: 3 }), /only something faint/);
  assert.equal(PE.soundsLine({ missedNone: 6, missedFaint: 2 }), 'Of the 8 missed notes, the microphone heard nothing at 6 and only something faint at 2.');
});

test('whichString says how clearly a note stood out (a click lifts every string alike)', () => {
  const buf = new Float32Array(RATE);
  for (let i = 19200; i < 19400; i += 1) buf[i] = rnd() * 0.3;
  const ring = PE.sampleRing(32768);
  ring.push(buf, 0);
  const click = PE.whichString({ ...PE.noteWindows(ring, 0.4, RATE), sampleRate: RATE, note: { string: 1, fret: 0 }, tuning: UKE });
  const buf2 = new Float32Array(RATE);
  pluck(buf2, 0.4, 64, 0.05);
  const ring2 = PE.sampleRing(32768);
  ring2.push(buf2, 0);
  const note = PE.whichString({ ...PE.noteWindows(ring2, 0.4, RATE), sampleRate: RATE, note: { string: 2, fret: 0 }, tuning: UKE });
  assert.ok(click.clarity < 2, `click ${click.clarity}`);
  assert.ok(note.clarity > 5, `note ${note.clarity}`);
});

test('a whole Four-string pattern, played softly with a 60 ms delay and a human wobble, every seventh note on the next string', () => {
  const NL = require('../src/note-exercises');
  const F = require('../src/finger-exercises');
  const chords = [{ name: 'C', frets: [0, 0, 0, 3] }, { name: 'Am', frets: [2, 0, 0, 0] }, { name: 'F', frets: [2, 0, 1, 0] }, { name: 'G', frets: [0, 2, 3, 2] }];
  const notes = NL.pickingNotes({ chords, patternId: 'up', rounds: 1, perBar: 8 });
  const schedule = F.spiderSchedule(notes, { tuning: UKE, tempo: 80, notesPerBeat: 2, sound: 'click' });
  const exp = PE.expectedNotes(notes, schedule);
  const buf = new Float32Array(Math.ceil((schedule.duration + 1) * RATE));
  const wrong = exp.map((n, i) => i % 7 === 3);
  exp.forEach((n, i) => {
    const s = wrong[i] ? (n.string + 1) % 4 : n.string;
    pluck(buf, n.time + 0.06 + rnd() * 0.03, UKE[s] + n.shape[s], 0.012 + Math.abs(rnd()) * 0.02, 0.7);
  });
  for (let i = 0; i < buf.length; i += 1) buf[i] += 0.0015 * rnd() * 2;
  // the worklet, as the browser runs it
  let Proc = null;
  const posted = [];
  const run = new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', `let currentFrame = 0; ${PE.WORKLET_SOURCE}; return (p, block, f) => { currentFrame = f; p.process([[block]]); };`);
  const step = run(class { constructor() { this.port = { postMessage: (m) => posted.push(m) }; } }, (n, c) => { Proc = c; }, RATE);
  const proc = new Proc({ processorOptions: {} });
  for (let i = 0; i < buf.length; i += 128) step(proc, buf.subarray(i, i + 128), i);
  // as My Practice hears them (prPickListen): this device's delay off, the note within half a note, which string
  const half = schedule.step / 2;
  const heard = [];
  for (const m of posted) {
    const time = m.time - 0.06;
    const due = exp.filter((n) => Math.abs(n.time - time) < half).sort((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time))[0];
    if (!due) continue;
    const w = PE.whichString({ before: m.before, after: m.after, sampleRate: RATE, note: due, tuning: UKE });
    heard.push({ time, flux: m.flux, forIndex: due.index, pick: w.verdict, heardString: w.string });
  }
  const r = PE.gradePicking({ expected: exp, heard, step: schedule.step });
  assert.ok(r.onNotes >= 30, `heard ${r.onNotes} of ${exp.length}`);
  const found = r.notes.filter((n, i) => wrong[i] && n.pick === 'wrong').length;
  const falseAlarms = r.notes.filter((n, i) => !wrong[i] && n.pick === 'wrong').length;
  assert.ok(found >= 4, `found ${found} of ${wrong.filter(Boolean).length} wrong strings`);
  assert.ok(falseAlarms <= 2, `${falseAlarms} right notes called wrong`);
  assert.match(PE.pickSummary(r.notes, { names: ['G', 'C', 'E', 'A'] }), /evenly spaced/);
});

test('My Practice: graded by order, the microphone\'s count at the end, both apps alike', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /PE\.gradePicking\(\{ expected: state\.expected, heard: state\.heard, now, step: state\.step \}\)/);
  assert.match(js, /PE\.soundsLine\(state\.result\)/);
  assert.match(js, /const tracker = PE\.fluxTracker\(\{ sampleRate: ctx\.sampleRate \}\);/);
  assert.match(js, /which\.clarity < 2/);
  assert.doesNotMatch(js.slice(js.indexOf('function prPickGrade'), js.indexOf('function prPickInRow')), /gradeRhythm/);
  assert.ok(read('index.html').includes('PE.soundsLine(state.result)'));
});

test('5.22.1: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.22.1');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.22.1');
  assert.equal(lock.packages[''].version, '5.22.1');
  assert.match(read('CHANGELOG.md'), /^## v5\.22\.1 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.22\.1 \| 2026-12-08 \|.*test\/v5221\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5221\.test\.js/);
  assert.match(read('docs/user-guide.md'), /evenly spaced/);
});
