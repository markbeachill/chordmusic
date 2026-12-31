const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const PL = require('../src/practice-catalog');
const help = require('../src/practice-help');
const pictures = require('../src/practice-pictures');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const markup = read('web/pr_markup.html');
const set = (id) => PL.EXERCISES.find((e) => e.id === id).set;

test('Step by step works on a phone: Next note is in the phone bar, in Start\'s place', () => {
  assert.match(markup, /<button id="prMobileStepNext" type="button" class="primary" hidden>Next note →<\/button>/);
  assert.match(js, /\$p\('prMobileStepNext'\)\.addEventListener\('click', \(\) => prStepAdvance\(\)\);/);
  assert.match(js, /\$p\('prMobileStart'\)\.hidden = stepping;/);
  assert.match(js, /\$p\('prClean'\)\.hidden = true;   \/\/ 5\.60\.0/);
  assert.match(js, /\$p\('prClean'\)\.hidden = step\.cleanWas;/);
  assert.match(js, /No clock: take your time\./);
});

test('beginner exercises start simply', () => {
  assert.equal(set('island').prChords, 'C');
  assert.equal(set('downs').prChords, 'C');
  assert.equal(set('downs').prTempo, 60);
  assert.equal(set('alternating').prSound, 'step');
  assert.equal(set('alternating').prPerBeat, '1');
  assert.equal(set('spider-4321').prSound, 'step');
  assert.equal(set('spider-warmup').prTempo, 60);
  assert.equal(PL.exerciseFor(PL.EXERCISES.find((e) => e.id === 'island'), 'baritone').set.prChords, 'G');
  assert.match(js, /const SETTINGS_V = [4-6];/);   // 5 since the baritone chords clean-up (v5590)
  assert.match(js, /island: \{ prChords: \['C Am F G', 'G Em C D'\] \}/);
  assert.match(js, /if \(was < 3\) for/);
});

test('the blues has a Listen bar, and a song\'s passage counts in two bars', () => {
  assert.match(js, /\['strum', 'change', 'blues'\]\.includes\(pr\.mode\)/);
  assert.doesNotMatch(js, /!ex\.chart/);
  assert.match(js, /\.\.\.\(countIn \? \{ countInBars: 2, countInAnds: pattern\.length >= 8 \} : \{\}\)/);
});

test('noodling says what a phrase is, and the strum slide says what happens', () => {
  const noodle = help.slides('noodle-three').map((s) => s.text).join(' ');
  assert.match(noodle, /backing track/);
  assert.match(noodle, /A phrase is a short musical sentence/);
  assert.match(pictures.named('three'), /only C, D and E/);
  const strum = help.slides('down-up').map((s) => s.text).join(' ');
  assert.match(strum, /strums one bar for you to hear/);
  assert.doesNotMatch(strum, /plays only the click/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.60\.0 · .+\n\*11 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.60\.0 \|/m);
});
