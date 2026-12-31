'use strict';
// 5.22.0: the microphone hears your picking (src/pick-ear.js, My Practice's picking exercises).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const SE = require('../src/strum-ear');
const F = require('../src/finger-exercises');
const NL = require('../src/note-exercises');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const RATE = 48000;
const UKE = [67, 60, 64, 69];   // g C E A
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// a plucked string: a few harmonics, dying away, with a 2 ms attack
function pluck(buf, at, midi, amp = 0.15, decay = 1.5) {
  const f = hz(midi);
  for (let i = Math.round(at * RATE); i < buf.length; i += 1) {
    const t = i / RATE - at;
    let v = 0;
    [1, 0.5, 0.3, 0.2, 0.1].forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * t); });
    buf[i] += amp * v * Math.exp(-t * decay) * Math.min(1, t / 0.002);
  }
}
let seed = 7;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 0.002; };
/** what the string check says: `ringing` an earlier note still sounding, `played` the string picked */
function judge({ due, played, shape = null, ringing = null }) {
  const buf = new Float32Array(RATE);
  const fret = (s) => (shape ? shape[s] : 0);
  if (ringing !== null) pluck(buf, 0, UKE[ringing] + fret(ringing), 0.3, 0.8);
  pluck(buf, 0.4, UKE[played] + fret(played));
  for (let i = 0; i < buf.length; i += 1) buf[i] += noise();
  const ring = PE.sampleRing(32768);
  ring.push(buf.subarray(0, Math.round(0.5 * RATE)), 0);
  return PE.whichString({ ...PE.noteWindows(ring, 0.4, RATE), sampleRate: RATE, note: { string: due, fret: fret(due), shape }, tuning: UKE });
}

test('the right string is heard as right, on open strings and in a chord shape, with another note still ringing', () => {
  assert.equal(judge({ due: 3, played: 3 }).verdict, 'right');
  assert.equal(judge({ due: 1, played: 1, ringing: 0 }).verdict, 'right');
  assert.equal(judge({ due: 3, played: 3, ringing: 3 }).verdict, 'right', 'the same string picked again');
  assert.equal(judge({ due: 2, played: 2, ringing: 1, shape: [0, 0, 0, 3] }).verdict, 'right');
  assert.equal(judge({ due: 1, played: 1, shape: [0, 0, 0, 3] }).verdict, 'right', 'C, with the C an octave up in the shape');
});

test('the wrong string is heard as wrong, and which string it was', () => {
  const a = judge({ due: 2, played: 1, ringing: 2 });
  assert.equal(a.verdict, 'wrong');
  assert.equal(a.string, 1);
  const b = judge({ due: 2, played: 3, ringing: 1, shape: [0, 0, 0, 3] });
  assert.deepEqual([b.verdict, b.string], ['wrong', 3]);
  const c = judge({ due: 0, played: 2, ringing: 0, shape: [2, 0, 0, 0] });
  assert.deepEqual([c.verdict, c.string], ['wrong', 2]);
});

test('two strings on the same note (Am: g string fret 2 and the open A) count as right; silence is unsure', () => {
  assert.equal(judge({ due: 0, played: 3, shape: [2, 0, 0, 0] }).verdict, 'right');
  assert.equal(PE.whichString({ before: new Float32Array(2880), after: new Float32Array(3840), sampleRate: RATE, note: { string: 0, fret: 0 }, tuning: UKE }).verdict, 'unsure');
  assert.equal(PE.whichString({ before: null, after: null, sampleRate: RATE, note: { string: 0, fret: 0 }, tuning: UKE }).verdict, 'unsure');
});

test('candidates: the shape held, or the same fret; a muted string in the shape is left out', () => {
  assert.deepEqual(PE.candidates({ string: 3, fret: 3, shape: [0, 0, 0, 3] }, UKE).map((c) => c.midi), [67, 60, 64, 72]);
  assert.deepEqual(PE.candidates({ string: 1, fret: 2 }, UKE).map((c) => c.midi), [69, 62, 66, 71]);
  assert.equal(PE.candidates({ string: 1, fret: 0, shape: [-1, 0, 0, 0] }, UKE)[0], null);
});

test('sampleRing keeps the last samples by frame, and says when a stretch is gone', () => {
  const ring = PE.sampleRing(1024);
  ring.push(Float32Array.from({ length: 1500 }, (_, i) => i), 0);
  assert.equal(ring.end, 1500);
  assert.deepEqual([...ring.slice(1400, 1500)].slice(0, 4), [1400, 1401, 1402, 1403]);
  assert.equal(ring.slice(100, 300), null, 'overwritten');
  assert.equal(ring.slice(1490, 1600), null, 'too short once cut to what has arrived');
});

test('the onset tracker hears soft picked notes with picking\'s lower threshold', () => {
  const buf = new Float32Array(RATE * 2);
  [0.2, 0.7, 1.2, 1.7].forEach((t, i) => pluck(buf, t, UKE[i], 0.02));
  const hear = (minEdge) => { const tr = SE.onsetTracker({ sampleRate: RATE, minEdge }); const out = []; for (let i = 0; i < buf.length; i += 128) out.push(...tr.push(buf.subarray(i, i + 128), i / RATE)); return out.map((s) => Math.round(s.time * 10) / 10); };
  assert.deepEqual(hear(0.0012), [0.2, 0.7, 1.2, 1.7]);
  assert.match(PE.WORKLET_SOURCE, /registerProcessor\('uke-notes'/);
  // the worklet's source runs on its own: each note posted with the sound around it
  let Proc = null;
  const posted = [];
  const run = new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', 'frame', `let currentFrame = 0; ${PE.WORKLET_SOURCE}; return (p, block, f) => { currentFrame = f; p.process([[block]]); };`);
  const step = run(class { constructor() { this.port = { postMessage: (m) => posted.push(m) }; } }, (n, c) => { Proc = c; }, RATE);
  const proc = new Proc({ processorOptions: {} });
  for (let i = 0; i < buf.length; i += 128) step(proc, buf.subarray(i, i + 128), i);
  assert.deepEqual(posted.map((m) => Math.round(m.time * 10) / 10), [0.2, 0.7, 1.2, 1.7]);
  assert.ok(posted.every((m) => m.before?.length === Math.round(0.06 * RATE) && m.after?.length === Math.round(0.12 * RATE)));   // 5.69.0: 120 ms (was 80)
  assert.match(PE.WORKLET_SOURCE, /fluxTracker\(\{ sampleRate/);   // 5.22.1: the spectrum, not the edge
});

test('expectedNotes: every note, on its bar and slot; Hear it rounds left out', () => {
  const notes = NL.singleStringNotes({ strings: 4, rounds: 2, perString: 2 });
  const schedule = F.spiderSchedule(notes, { tuning: UKE, tempo: 60, notesPerBeat: 2, sound: 'demo' });
  const all = PE.expectedNotes(notes, schedule);
  assert.equal(all.length, 16);
  assert.deepEqual([all[0].time, all[1].time, all[8].bar, all[9].slot, all[9].slots], [4, 4.5, 1, 1, 8]);
  const yours = PE.expectedNotes(notes, schedule, { heard: (n) => n.round % 2 === 1 });
  assert.equal(yours.length, 8);
  assert.ok(yours.every((n) => n.round === 1));
});

test('graded with the strum ear: clean bars, bars in a row, the summary and tips', () => {
  const bar = (over) => Array.from({ length: 8 }, (_, i) => ({ string: i % 4, slot: i, slots: 8, result: 'hit', error: 0.01, pick: 'right', ...over(i) }));
  assert.equal(PE.cleanBar(bar(() => ({}))), true);
  assert.equal(PE.cleanBar(bar((i) => (i === 3 ? { pick: 'wrong', heardString: 1 } : {}))), false);
  assert.equal(PE.cleanBar(bar((i) => (i === 3 ? { error: 0.09 } : {}))), false);
  assert.equal(PE.cleanBar(bar((i) => (i === 3 ? { pick: 'unsure' } : {}))), true, 'unsure is given the benefit of the doubt');
  assert.deepEqual(PE.barsInRow(3, true, 5), { count: 4, done: false });
  assert.deepEqual(PE.barsInRow(4, true, 5), { count: 0, done: true });
  assert.deepEqual(PE.barsInRow(4, false, 5), { count: 0, done: false });
  const names = ['g', 'C', 'E', 'A'];
  const slips = bar((i) => (i % 4 === 2 ? { pick: 'wrong', heardString: 1 } : {}));
  assert.match(PE.pickAdvice(slips, { names }), /pick the C string when the E is due/);
  assert.equal(PE.pickSummary(slips, { names }), 'Heard 8 of 8 notes · 2 on the wrong string (mostly C for E) · evenly spaced');   // 5.22.1
  assert.match(PE.pickAdvice(bar(() => ({ error: 0.1 })), { names }), /behind the click/);   // 5.22.1: only a hint
  assert.match(PE.pickAdvice(bar((i) => (i % 2 ? { error: 0.05 } : { error: -0.01 })), { names }), /between the beats come late/);
  const gMissed = (i) => (i % 4 === 0 ? { result: 'missed', error: undefined } : {});
  assert.match(PE.pickAdvice([...bar(gMissed), ...bar(gMissed)], { names }), /g string are often missed/);
  assert.equal(PE.pickSummary([], { names }), 'No notes heard: is the microphone near the instrument?');
});

test('My Practice: the microphone row and Play the notes too for the picking kinds, both apps alike', () => {
  const markup = read('web/pr_markup.html');
  const js = read('web/pr_js.js');
  assert.match(markup, /<label class="pr-check pr-pick-extra" hidden><input id="prNotesToo" type="checkbox" \/> Play the notes too while it listens|<input id="prHeadphones" type="checkbox" \/> I use headphones/);   // 5.40.0: My setup's I use headphones
  for (const id of ['prInRow', 'prBand', 'prDelayRedo']) assert.match(markup, new RegExp(`pr-timing-extra"[^>]*hidden[^>]*>[^<]*(<select id="${id}"|Check the microphone)|id="${id}" class="[^"]*pr-timing-extra`));
  assert.match(js, /const PICK_KINDS = \['single', 'alternate', (?:'updown', )?'picking'(, 'scale', 'melody'(, 'ear')?)?\];/);   // 5.30.0 adds scales and tunes
  assert.match(js, /prPickListenShow\(\);   \/\/ 5\.22\n\s+(?:prSpeedRows\(\);   \/\/ 5\.40\.0\n\s+)?\}/, 'prKindRows shows the row for the kind chosen');
  assert.match(js, /pr\.pickOn = !demo && ex\.kind === 'notes' && prHearsPicking\(\);/);
  assert.match(js, /if \(!hearIt && !\$p\('(?:prNotesToo|prHeadphones)'\)\.checked\) events = events\.filter\(\(e\) => !\(e\.kind === 'strum' && e\.tabNote\)\);/);
  assert.match(js, /new AudioWorkletNode\(ctx, 'uke-notes'\)/);
  assert.match(js, /const prNeedsTiming = \(\) => pr\.exId === 'change-beat' \|\| \(?(?:pr\.mode === 'strum'|prRhythmMode\(\))[^|]*\|\| \(?prPickKind\(\)/);   // 5.25.0: only without a count-in
  assert.match(read('src/preload.js'), /pickEar: require\('\.\/pick-ear'\)/);
  assert.match(read('web/pr_css.css'), /\.practice(\[data-mode="notes"\]|:is\(\[data-mode="notes"\], \[data-mode="spider"\]\)):has\(\.pr-listen-row:not\(\[hidden\]\) #prListen:checked\) \.pr-area-heard \{ min-height:/);
  // rule 4: the desktop app's copy is the same
  const html = read('index.html');
  assert.ok(/const PICK_KINDS = \['single', 'alternate', (?:'updown', )?'picking'(, 'scale', 'melody'(, 'ear')?)?\];/.test(html));
  assert.ok(html.includes('id="prNotesToo"') || html.includes('id="prHeadphones"'));   // 5.40.0
});

test('5.22.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.match(read('CHANGELOG.md'), /^## v5\.22\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.22\.0 \| 2026-12-08 \|.*test\/v5220\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5220\.test\.js/);
  assert.match(read('docs/user-guide.md'), /\*\*Hearing your picking\*\*/);
});
