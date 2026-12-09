'use strict';
// 5.36.0 (Mark's UI checklist, step 2): the chord changes (Chord switching, Barre chords, Changes on the beat,
// the Chord shapes drill) in the four sections, with the microphone on all four.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const css = read('web/pr_css.css');
const js = read('web/pr_js.js');

test('the chord changes share the strumming layout', () => {
  assert.match(js, /const STRUM4 = \['strum', 'change', 'drill'(, 'blues')?\];/);
  assert.match(js, /const strum4 = STRUM4\.includes\(pr\.mode\);/);
  assert.match(js, /change: \['shapes', 'steps'\],\n\s*drill: \['shapes', 'steps'\],/, 'the beat is in the strip');
});

test('the microphone: the strum ear for switching, barre and the drill; the chord ear for Changes on the beat', () => {
  assert.match(js, /const prRhythmMode = \(\) => STRUM4\.includes\(pr\.mode\) && pr\.exId !== 'change-beat';/);
  assert.match(js, /return prRhythmMode\(\) && \$p\('prListen'\)\.checked/);
  assert.match(js, /listenRow\.hidden = !\(e\.mode === 'oneminute' \|\| STRUM4\.includes\(e\.mode\)\)/);
  assert.match(js, /\.pr-rhythm-extra'\)\) row\.hidden = !STRUM4\.includes\(e\.mode\) \|\| e\.id === 'change-beat'/, 'Play the strum too, wherever the strum ear listens');
});

test('Changes on the beat: the chord and its timing under the strum box', () => {
  const src = js.slice(js.indexOf('function prBeatHeardRow'), js.indexOf('// ── 5.5: hearing your strum'));
  const cells = Array.from({ length: 2 }, () => ({ textContent: '', dataset: {} }));
  const pr = { schedule: { countInDuration: 4, tempo: 60 }, ex: { beats: 4 } };
  const $p = () => ({ children: cells });
  const draw = new Function('$p', 'pr', 'prSongTimeAt', 'performance', 'prTempo', `${src}; return prBeatHeardRow;`)($p, pr, () => 9, { now: () => 0 }, () => 60);
  draw({ list: [
    { name: 'C', right: true, verdict: 'on', clean: true, error: 0.01, at: 8.01 },
    { name: 'F', right: true, verdict: 'late', error: 0.09, at: 10.09 },
    { name: 'F', right: true, verdict: 'on', clean: true, error: 0, at: 4 }   // an earlier bar: not shown
  ] });
  assert.deepStrictEqual(cells.map((c) => c.textContent), ['C ✓', 'F +90']);
  assert.deepStrictEqual(cells.map((c) => c.dataset.tone), ['ok', 'off']);
  assert.match(js, /if \(!STRUM4\.includes\(pr\.mode\)\) html \+= `<div class="pr-lane"/, 'no lane in the four sections');
});

test('the shape drill: form it now, and the next chord in the form bar', () => {
  assert.match(js, /Form it now: \$\{name\(list\[at\]\.target\)\} · don’t strum/);
  assert.match(js, /ex\.barList\[pr\.from \+ barNo \+ \(forming \? 2 : 1\)\]\?\.target/);
  assert.match(js, /const chord = b\.target \|\| b\.chords\?\.\[0\] \|\| '';/);
});

test('the chord now keeps its place whatever its caption', () => {
  assert.match(css, /\.practice\.pr-strum4 \.pr-shapes figure\.pr-now \{ width: 240px; \}/);
});
