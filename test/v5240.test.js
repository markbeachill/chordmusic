'use strict';
// 5.24.0: picking: when to play: the bar counted out, the chord coming, a word after each bar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('countLabels: one label a note', () => {
  assert.equal(PE.countLabels(1).join(' '), '1 2 3 4');
  assert.equal(PE.countLabels(2).join(' '), '1 & 2 & 3 & 4 &');
  assert.equal(PE.countLabels(3, 2).join(' '), '1 & a 2 & a');
  assert.equal(PE.countLabels(4, 1).join(' '), '1 e & a');
});

test('chordCue: the chord now, the next, lit from the last beat of the bar', () => {
  const notes = Array.from({ length: 24 }, (_, i) => ({ chord: i < 8 ? 'C' : i < 16 ? 'Am' : 'Am' }));
  assert.deepEqual(PE.chordCue(notes, 0, 8, 2), { chord: 'C', next: 'Am', soon: false });
  assert.equal(PE.chordCue(notes, 5, 8, 2).soon, false, 'beat 3');
  assert.equal(PE.chordCue(notes, 6, 8, 2).soon, true, 'beat 4');
  assert.equal(PE.chordCue(notes, 7, 8, 2).soon, true);
  assert.deepEqual(PE.chordCue(notes, 14, 8, 2), { chord: 'Am', next: null, soon: false }, 'the same chord again: nothing to change');
  assert.equal(PE.chordCue(notes, 23, 8, 2).next, null, 'the end');
  assert.equal(PE.chordCue([{ string: 1 }], 0, 8, 2), null, 'no chords (single-string picking)');
});

test('barPrompt: a word after each bar', () => {
  const bar = (o) => ({ done: true, asked: 8, hits: 8, missed: 0, wrong: 0, offset: 0, spread: 0.02, ...o });
  assert.equal(PE.barPrompt(bar({ done: false })), null, 'not finished');
  assert.deepEqual(PE.barPrompt(bar()), { text: 'Even and in time ✓', tone: 'good' });
  assert.match(PE.barPrompt(bar({ offset: 0.12 })).text, /^Behind the click/);
  assert.match(PE.barPrompt(bar({ offset: -0.12 })).text, /^Ahead of the click/);
  assert.equal(PE.barPrompt(bar({ offset: 0.07 })).tone, 'good', 'within 80 ms of the click is fine: evenness is what counts');
  assert.match(PE.barPrompt(bar({ spread: 0.09 })).text, /^Uneven/);
  assert.deepEqual(PE.barPrompt(bar({ hits: 6, missed: 2 })), { text: '2 missed', tone: 'miss' });
  assert.equal(PE.barPrompt(bar({ wrong: 1, offset: 0.2 })).text, 'Behind the click: push on a little · 1 on the wrong string');
  assert.equal(PE.barPrompt(bar({ hits: 0, missed: 8 })).tone, 'miss');
  assert.equal(PE.barPrompt(bar({ spread: 0.05 }), { band: 0.04 }).tone, 'timing', 'the tighter setting');
});

test('the count, the chord coming and the words, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    for (const id of ['prPickCount', 'prPcNow', 'prPcNext', 'prPcCells', 'prPcSay', 'prSayChord']) assert.match(html, new RegExp(`id="${id}"`), `${f} ${id}`);
    assert.match(html, /Say the next chord, a beat before it comes/);
  }
  const js = read('web/pr_js.js');
  assert.match(js, /function prDrawCount\(ex, i/);
  assert.match(js, /prDrawCount\(ex, i\);/);
  assert.match(js, /PE\.chordCue\(/);
  assert.match(js, /PE\.barPrompt\(/);
  assert.match(js, /\$p\('prBeats'\)\.hidden = on \|\|/);
  assert.match(read('web/pr_css.css'), /\.practice\.pr-picking \.pr-finger-now \{ display: none !important; \}/);
});

test('5.24.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.24.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.24.0');
  assert.equal(lock.packages[''].version, '5.24.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.24\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.24\.0 \| 2026-12-08 \|.*test\/v5240\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5240\.test\.js/);
  assert.match(read('docs/user-guide.md'), /Say the next chord/);
});
