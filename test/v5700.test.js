// 5.70.0: call and response waits for you: any note is told from the one due (higher or lower), and a
// phrase starts with two notes that never repeat
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const PE = require('../src/pick-ear');
const NL = require('../src/note-exercises');
const PL = require('../src/practice-catalog');
const help = require('../src/practice-help');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const RATE = 48000;
function sound(now, ringing = null, harmonics = [1, 0.5, 0.3, 0.2, 0.1]) {
  const buf = new Float32Array(Math.round(0.6 * RATE));
  const add = (midi, at, amp) => {
    const f = 440 * 2 ** ((midi - 69) / 12);
    for (let i = Math.round(at * RATE); i < buf.length; i += 1) {
      const t = i / RATE - at;
      harmonics.forEach((a, k) => { buf[i] += amp * a * Math.sin(2 * Math.PI * f * (k + 1) * t) * Math.exp(-1.5 * t) * Math.min(1, t / 0.002); });
    }
  };
  if (ringing !== null) add(ringing, 0, 0.2);
  add(now, 0.4, 0.15);
  const ring = PE.sampleRing(32768);
  ring.push(buf, 0);
  return PE.noteWindows(ring, 0.4, RATE);
}
const range = (tuning) => { const lo = Math.min(...tuning) - 2; return Array.from({ length: Math.max(...tuning) + 7 - lo + 1 }, (_, k) => lo + k); };

test('every note in reach is heard as itself, higher or lower than the one due', () => {
  for (const [tuning, due] of [[[67, 60, 64, 69], [60, 62, 64, 67, 69, 72]], [[50, 55, 59, 64], [55, 57, 59, 62, 64, 67]]]) {
    const midis = range(tuning);
    for (const now of due) {
      const w = sound(now, due[(due.indexOf(now) + 1) % due.length]);
      for (const want of due) {
        const out = PE.whichNote({ ...w, sampleRate: RATE, due: want, midis });
        assert.equal(out.verdict, now === want ? 'right' : now > want ? 'high' : 'low', `${now} for ${want}`);
        assert.equal(out.midi, now);
      }
    }
  }
});

test('a note whose octave is louder than itself is still that note; silence is no answer', () => {
  const midis = range([67, 60, 64, 69]);
  assert.equal(PE.whichNote({ ...sound(60, null, [0.4, 1, 0.3]), sampleRate: RATE, due: 60, midis }).verdict, 'right');
  assert.equal(PE.whichNote({ before: new Float32Array(2880), after: new Float32Array(5760), sampleRate: RATE, due: 60, midis }).verdict, 'unsure');
  assert.equal(PE.whichNote({ before: null, after: null, sampleRate: RATE, due: 60, midis }).verdict, 'unsure');
});

test('a phrase never stays on one note', () => {
  for (let k = 0; k <= 20; k += 1) {
    const you = NL.callResponseNotes({ tuning: [67, 60, 64, 69], length: 6, phrases: 1, rand: () => Math.min(0.999, k / 20) }).filter((n) => n.phase === 'you');
    you.forEach((n, i) => { if (i) assert.ok(n.string !== you[i - 1].string || n.fret !== you[i - 1].fret, `rand ${k / 20}`); });
  }
});

test('it starts with two notes and waits; a saved length of three from before moves on, your own stays', () => {
  const ear = PL.exercise('ear');
  assert.equal(ear.level, 'Beginner');
  assert.equal(ear.set.prEarPace, 'wait');
  assert.equal(ear.set.prEarLength, '2');
  assert.match(js, /const SETTINGS_V6_OLD = \{ ear: \{ prEarLength: \['3'\] \} \};/);
  assert.match(js, /if \(was < 6\) for/);
  assert.match(js, /if \(!demo && ex\.ear && prEchoMode\(\)\) \{ prEchoStart\(ex\); return; \}/);
  for (const f of ['web/pr_markup.html', 'index.html']) assert.match(read(f), /<select id="prEarPace"><option value="wait" selected>Waits for you<\/option><option value="time">In time<\/option><\/select>/, f);
  assert.match(help.forExercise('ear').steps.join(' '), /waits for you[\s\S]*try higher or try lower/);
});

test('leaving, Stop and another Start all end what was playing, and close the microphone', () => {
  assert.match(js, /function prCancelAttempt\(\) \{\n\s*prStepEnd\(\);[^\n]*\n\s*prEchoEnd\(\);/);
  assert.match(js, /if \(pr\.echo\) \{ prEchoEnd\(\); \$p\('prWhere'\)/);
  const end = js.match(/function prEchoEnd\(\) \{[\s\S]*?\n {8}\}\n/)[0];
  assert.match(end, /prEchoHush\(\);/);
  assert.match(end, /prStrokeEarStop\(echo\.ear\)/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.70\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.70\.0 \|/m);
});
