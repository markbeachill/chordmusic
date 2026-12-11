// 5.57.0: strumming checks the chord on beat 1 of each bar (Mark's practice feedback: the Island strum never said a chord was wrong)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const help = require('../src/practice-help');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('the stroke ear also takes the notes, and each stroke can check the chord', () => {
  assert.match(js, /ear\.chroma = \(\) => \{/);
  assert.match(js, /prStrumChordCheck\(state, time, stroke\.perf\);/);
  assert.match(js, /function prStrumChordCheck\(state, time, perf\)/);
});

test('only the first strum near beat 1, not on Listen bars or bars with nothing to strum, against the chords of the exercise', () => {
  assert.match(js, /pr\.rhythmListenBars\?\.has\(index\)\) return;/);
  assert.match(js, /if \(time - bar\.time > \(drill \? bar\.duration - DRILL_LATE : beat \* 0\.4\)\) return;/);   // 5.61.1: the drill, anywhere in its bar
  assert.match(js, /if \(state\.chords\.some\(\(c\) => c\.bar === index\)\) return;/);
  assert.match(js, /if \(!state\.expected\.some\(\(x\) => x\.bar === index\)\) return;/);
  assert.match(js, /CE\.identify\(heard\.chroma, listenFor\)/);
});

test('the chord heard shows in the first box (red when wrong) and as a line; timers stop with the ear', () => {
  assert.match(js, /if \(chordHeard\.right === false\) marks\[0\] = \{ text: chord, tone: 'miss' \};/);
  assert.match(js, /\$\{pr\.mode === 'drill' \? 'Chords heard' : 'Chords on beat 1'\}: \$\{right\} of \$\{list\.length\} right/);
  assert.match(js, /for \(const t of ear\.timers \|\| \[\]\) clearTimeout\(t\);/);
});

test('the microphone tooltip and the tour say so', () => {
  assert.match(js, /LISTEN_BARS = 'The microphone hears each strum and whether it was in time, and on beat 1 of each bar which chord you play\.'/);
  assert.match(JSON.stringify(help), /on beat 1 of each bar which chord you play/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /## v5\.57\.0 · /);
});
