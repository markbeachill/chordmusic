'use strict';
// 5.39.0 (Mark's UI checklist, step 5): a small tidy. Whose turn said once; one-minute's heard row one row;
// Question and answer coloured by whose turn.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const css = read('web/pr_css.css');

test('picking: the app\'s round is said in the band, not again under the board', () => {
  assert.doesNotMatch(js, /Listen to this, then it’s all yours/);
  assert.match(js, /appsRound \? \(lastWords \|\| ''\)/);
  assert.match(js, /note\.listen \? 'Listen bar \(not counted\)'/);
});

test('one-minute changes: the chords heard are one row', () => {
  assert.match(js, /const list = om\.heard\.slice\(-8\);/);
});

test('question and answer: whose turn, in the band\'s colours', () => {
  assert.match(js, /planBar\.label === 'question' \? 'app' : planBar\.label === 'answer' \? 'you' : ''/);
  assert.match(js, /\$p\('prFingerNow'\)\.dataset\.turn = ''; \$p\('prFingerNow'\)\.textContent = `Backing:/);
  assert.match(css, /\[data-mode="noodle"\] #prFingerNow\[data-turn="you"\] \{ background: #16a34a; color: #fff; \}/);
});
