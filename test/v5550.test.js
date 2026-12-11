// 5.55.0: Step by step (no timing) for the finger exercises, picking and scales (Mark's practice feedback)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalog = require('../src/practice-catalog');
const help = require('../src/practice-help');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('Sound has Step by step, and both apps have the Next note button', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    assert.match(html, /<option value="step">Step by step \(no timing\)<\/option>/, f);
    assert.match(html, /<button id="prStepNext" type="button" class="primary" hidden>Next note →<\/button>/, f);
  }
});

test('the beginner spider walk, single-string picking and C major scale start Step by step; old saved "once" moves on', () => {
  for (const id of ['spider-1234', 'single-string', 'c-major']) {
    assert.strictEqual(catalog.exercise(id).set.prSound, 'step', id);
    assert.match(help.forExercise(id).steps.join(' '), /Step by step/, id);
  }
  assert.strictEqual(catalog.exercise('spider-variations').set.prSound, undefined, 'the others stay in time');   // 5.60.0: the reverse spider starts Step by step too
  assert.match(js, /'spider-1234': \{ prSound: \['once'\] \}, 'c-major': \{ prSound: \['once'\] \}, 'single-string': \{ prPerBeat: \['2'\], prSound: \['once'\] \}/);
});

test('Start goes Step by step without the player: the first round, no listen or rest notes', () => {
  assert.match(js, /if \(!demo && ex\.kind === 'notes' && !ex\.ear && \$p\('prSound'\)\.value === 'step'\) \{ prStepStart\(ex\); return; \}/);
  assert.match(js, /filter\(\(\{ n \}\) => !n\.listen && !n\.rest && n\.round === \(first \? first\.round : 0\)\)/);
});

test('it moves on when it hears the right string, names a wrong one, or on Next note, Space, → or a tap', () => {
  assert.match(js, /const which = PE\.whichString\(\{ before: stroke\.before, after: stroke\.after, sampleRate: stroke\.rate, note, tuning/);
  assert.match(js, /if \(which\.verdict === 'right'\) \{ prStepAdvance\(\); return; \}/);
  assert.match(js, /That was the \$\{names\[which\.string\] \|\| 'other'\} string: try again/);
  assert.match(js, /\$p\('prStepNext'\)\.addEventListener\('click', \(\) => prStepAdvance\(\)\);/);
  assert.match(js, /if \(pr\.step\) \{ if \(!pr\.step\.done\) prStepAdvance\(\); return; \}/);
});

test('at the end: the same exercise in time; Stop and leaving end it', () => {
  assert.match(js, /if \(step\.done\) \{ prStepEnd\(\); \$p\('prSound'\)\.value = 'once'; prGoalShow\(\); prChanged\(\); prStart\(\); return; \}/);
  assert.match(js, /function prStop\(\) \{\n\s*if \(pr\.step\) \{ prStepEnd\(\);/);
  assert.match(js, /function prCancelAttempt\(\) \{\n\s*prStepEnd\(\);/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.55\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.55\.0 \|/m);
});
