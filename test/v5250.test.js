'use strict';
// 5.25.0: the click isn't a note (learned from the count-in and taken out); the run's own delay; fingers named.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const R = 48000;
const N = Math.round(0.074 * R);
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const tone = (f, a, decay, phase = 0) => Float32Array.from({ length: N }, (_, i) => a * Math.exp(-(i / R) / decay) * Math.sin(2 * Math.PI * f * (i / R) + phase));
const add = (...xs) => Float32Array.from({ length: N }, (_, i) => xs.reduce((sum, x) => sum + x[i], 0));
const click = () => tone(1000, 0.125, 0.012, rand() * 6);   // the app's click: a 1000 Hz sine (playback-audio.js)
const before = new Float32Array(Math.round(0.06 * R));
const tuning = [50, 55, 59, 64];   // baritone D G B E

test('the click alone reads as the E string (1000 Hz: E4 x 3, B3 x 4); taken out, it is nothing', () => {
  const due = { string: 1, fret: 0 };   // the G string due
  const plain = PE.whichString({ before, after: click(), sampleRate: R, note: due, tuning });
  assert.equal(plain.verdict, 'wrong');
  assert.equal(plain.string, 3, 'E');
  assert.ok(plain.scores[2] > plain.scores[1] && plain.scores[0] < plain.scores[3] / 10, 'B next, D and G nothing: as in Mark\'s report');
  const learned = { windows: [click(), click(), click()], sampleRate: R };
  const out = PE.whichString({ before, after: click(), sampleRate: R, note: due, tuning, click: learned });
  assert.equal(out.string, null, 'nothing left: the click, not a note');
});

test('a soft G under the click is the G, once the click is taken out', () => {
  const learned = { windows: [click(), click(), click()], sampleRate: R };
  const g = add(tone(196, 0.001, 0.5), tone(392, 0.0005, 0.4), click());
  const plain = PE.whichString({ before, after: g, sampleRate: R, note: { string: 1, fret: 0 }, tuning });
  assert.equal(plain.verdict, 'wrong', 'without: the click wins');
  const out = PE.whichString({ before, after: g, sampleRate: R, note: { string: 1, fret: 0 }, tuning, click: learned });
  assert.equal(out.verdict, 'right');
  assert.ok(out.scores[3] < out.scores[1] / 5, 'E barely there');
});

test('clickAt: the middle of the learned clicks, cached', () => {
  const learned = { windows: [click(), click(), click()], sampleRate: R };
  const a = PE.clickAt(learned, 1000);
  assert.ok(a > 0.003);
  assert.equal(PE.clickAt(learned, 1000), a);
  assert.ok(PE.clickAt(learned, 196) < a / 100);
  assert.equal(PE.clickAt(null, 1000), 0);
});

test('delayFromCountIn: the run\'s own delay from the count-in clicks', () => {
  assert.equal(PE.delayFromCountIn([0.13]), null, 'one is not enough');
  assert.ok(Math.abs(PE.delayFromCountIn([0.131, 0.137, 0.134, 0.4]) - 0.134) < 0.002);
  assert.equal(PE.delayFromCountIn([0.05, 0.2, 0.35]), null, 'none agree');
});

test('the report says the run\'s delay, the click learned and the click setting', () => {
  const text = PE.pickReport({ head: { exercise: 'Single-string picking', instrument: 'Baritone', tempo: 40, perBeat: 2, delayMs: 62, runDelayMs: 134, clickLearned: 4, clickLevel: 'Quieter' }, segments: [], names: ['D', 'G', 'B', 'E'] });
  assert.match(text, /^Delay heard from the count-in clicks, used for this run: 134 ms · the click's own sound learned from 4 clicks and taken out$/m);
  assert.match(text, /^Click in your rounds: Quieter$/m);
});

test('the click setting, the finger in words, the trimmed board, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    assert.match(html, /id="prPickClick"/);
    assert.match(html, /Off after the count-in \(watch the count\)|Count-in only \(watch the count\)/);   // 5.40.0: My setup's Click
    assert.match(html, /id="prPcFinger"/);
  }
  const js = read('web/pr_js.js');
  assert.match(js, /PE\.delayFromCountIn\(state\.countErrs\)/);
  assert.match(js, /click: learned \|\| click|click(, nearFrets: prFretSlips\(\))? \}\);/);   // 5.30.0 adds nearFrets
  assert.match(js, /if \(onClick && which\.string === null\) \{/);   // 5.26.0: and counts it
  assert.match(js, /const pickTrim = Boolean\(prPickKind\(\)\)( && !prFretSlips\(\))?;/);
  assert.match(js, /finger\.textContent = note && !note\.hidden (?:&& !note\.rest )?(\? \(note\.rh \? (?:note\.rh|prRh\(note\))|&& note\.rh \? note\.rh)/);   // 5.30.0: or the fret
  assert.match(read('web/pr_css.css'), /\.practice\.pr-picking \.pr-finger-now \{ display: none !important; \}\n/);
  // Mark's run: no timing check on that device, so nothing listened and nothing said so. The count-in measures it now,
  // and a run that can't listen says why
  assert.match(js, /\(Boolean\(prDelay\(\)\) \|\| \$p\('prCountIn'\)\.checked\)/);
  assert.match(js, /\(prPickKind\(\) && !\$p\('prCountIn'\)\.checked\)/);
  assert.match(js, /'Not listening: tick Count in( one bar)?/);
  // the tab gives way to the count; on a wide screen the fretboard and the count with what was heard sit side by side
  assert.match(js, /\$p\('prTab'\)\.hidden = on \|\|/);
  assert.match(read('web/pr_css.css'), /\.practice(\[data-mode="notes"\]|:is\(\[data-mode="notes"\], \[data-mode="spider"\]\))\.pr-picking \.practice-stage \{ grid-template-columns:/);
});

test('5.25.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.ok(pkg.version.localeCompare('5.25.0', undefined, { numeric: true }) >= 0);
  assert.match(read('CHANGELOG.md'), /^## v5\.25\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.25\.0 \| 2026-12-08 \|.*test\/v5250\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5250\.test\.js/);
  assert.match(read('docs/user-guide.md'), /\*\*Click\*\* \(Normal, Quieter, Count-in only\)/); // 5.49: the click setting moved to My setup
});
