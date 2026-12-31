// 5.69.0: the picking ear listens for 120 ms (a fret out on a low string isn't taken as right), and
// Step by step takes either string of a pinch and says when you were a fret out
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const PE = require('../src/pick-ear');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const RATE = 48000;
const UKE = [67, 60, 64, 69];
const BARITONE = [50, 55, 59, 64];
// a plucked string, whose upper harmonics die sooner than the note
function pluck(midi, { amp = 0.15, tilt = 0 } = {}) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const buf = new Float32Array(RATE);
  for (let i = Math.round(0.4 * RATE); i < buf.length; i += 1) {
    const t = i / RATE - 0.4;
    let v = 0;
    [1, 0.5, 0.3, 0.2, 0.1].forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * t + tilt * k) * Math.exp(-t * (1.5 + 2 * k)); });
    buf[i] = amp * v * Math.min(1, t / 0.002);
  }
  const ring = PE.sampleRing(32768);
  ring.push(buf.subarray(0, Math.round(0.6 * RATE)), 0);
  return PE.noteWindows(ring, 0.4, RATE);
}
const judge = (w, note, tuning, seconds = 0.12) => PE.whichString({ before: w.before, after: PE.shortWindow(w.after, RATE, seconds), sampleRate: RATE, note, tuning, nearFrets: true });

test('the open string played for the note a fret up is a fret out, on every string of both instruments', () => {
  for (const tuning of [UKE, BARITONE]) tuning.forEach((open, string) => {
    for (const tilt of [0, 1, 2]) {
      const w = pluck(open, { tilt });
      const out = judge(w, { string, fret: 1 }, tuning);
      assert.equal(out.verdict, 'wrong', `string ${string} of ${tuning}`);
      assert.deepEqual([out.string, out.fret], [string, 0]);
      assert.equal(judge(w, { string, fret: 0 }, tuning).verdict, 'right');
    }
  });
});

test('120 ms where the next note is far enough off, 80 where it is close', () => {
  assert.equal(PE.listenFor(1), 0.12);
  assert.equal(PE.listenFor(0.3), 0.12);   // two a beat at 100
  assert.equal(PE.listenFor(0.25), 0.08);
  const w = pluck(60);
  assert.equal(w.after.length, Math.round(0.12 * RATE));
  assert.equal(PE.shortWindow(w.after, RATE, 0.08).length, Math.round(0.08 * RATE));
  assert.equal(PE.shortWindow(w.after, RATE, 0.12), w.after);
  assert.equal(PE.shortWindow(null, RATE, 0.12), null);
  assert.match(js, /const listen = PE\.listenFor\(state\.step\);/);
  assert.match(js, /after: PE\.shortWindow\(heard\.after, heard\.rate, listen\)/);
  assert.match(js, /c - time < listen \+ 0\.01/);
  for (const src of [js, PE.WORKLET_SOURCE]) assert.match(src, /waiting\[0\]\.time \+ 0\.13\)/);
});

// the app's own prStepHeard, with the screen left out
function stepHeard(note, which) {
  const body = js.match(/function prStepHeard\(step, stroke\) \{[\s\S]*?\n {8}\}\n/)[0];
  const said = [];
  const step = { ex: { tuning: UKE }, wrong: 0, quietUntil: 0 };
  const run = new Function('pr', 'performance', 'prStepNote', 'prTuning', 'PE', 'prSoundShift', 'prFretSlips', 'prStepAdvance', 'F', 'prStepShow', `${body} return prStepHeard;`)(
    { step }, { now: () => 1000 }, () => note, () => UKE, { whichString: () => ({ ...which }) }, () => 0, () => true, () => said.push('next'), { stringNames: () => ['G', 'C', 'E', 'A'] }, (s) => said.push(s));
  run(step, { after: new Float32Array(1), rate: RATE });
  return said;
}

test('Step by step: either string of a pinch moves on; a fret out says which fret', () => {
  const pinch = { string: 0, fret: 0, with: [{ string: 3, fret: 0 }] };
  assert.deepEqual(stepHeard(pinch, { verdict: 'wrong', string: 3 }), ['next']);
  assert.match(stepHeard(pinch, { verdict: 'wrong', string: 2 })[0], /That was the E string: try again on the G string/);
  assert.deepEqual(stepHeard({ string: 1, fret: 2 }, { verdict: 'wrong', string: 1, fret: 1 }), ['That was fret 1: try again at fret 2']);
  assert.deepEqual(stepHeard({ string: 1, fret: 0 }, { verdict: 'wrong', string: 1, fret: 1 }), ['That was fret 1: try again with the string open']);
  assert.deepEqual(stepHeard({ string: 1, fret: 1 }, { verdict: 'wrong', string: 1, fret: 0 }), ['That was the open string: try again at fret 1']);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.69\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.69\.0 \|/m);
});
