'use strict';
// 5.37.0 (Mark's UI checklist, step 3): the 12-bar blues in the four sections, with the microphone,
// and the next chord shape is the next change (as the strip shows it).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const css = read('web/pr_css.css');
const js = read('web/pr_js.js');

test('the blues shares the four-part layout and the strum ear', () => {
  assert.match(js, /const STRUM4 = \['strum', 'change', 'drill', 'blues'\];/);
  assert.match(js, /blues: \['shapes', 'steps'\],/, 'no 12-box grid or beat dots: the strip and band say it');
  assert.match(js, /grid\.hidden = pr\.mode !== 'blues' \|\| STRUM4\.includes\(pr\.mode\);/);
  assert.match(css, /\[data-mode="drill"\], \[data-mode="blues"\]\) \.practice-stage \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.3fr\);/, 'fixed columns, so the heard text cannot move the chords');
});

test('the band says where you are in the 12 bars, short enough for a phone', () => {
  const src = js.match(/const prBluesShort = [^\n]+/)[0];
  const short = new Function(`${src}; return prBluesShort;`)();
  assert.equal(short({ barList: new Array(24), endless: false }, 16), 'Bar 5 of 12 · round 2/2');
  assert.equal(short({ barList: new Array(48), endless: true }, 0), 'Bar 1 of 12 · round 1');
});

test('the next chord shape is the next change', () => {
  const src = js.slice(js.indexOf('function prNextChange'), js.indexOf('function prShowChords'));
  const make = (mode) => new Function('STRUM4', 'pr', `${src}; return prNextChange;`)(['strum', 'change', 'drill', 'blues'], { mode });
  const ex = { barList: ['C7', 'C7', 'C7', 'C7', 'F7', 'F7', 'C7'].map((c) => ({ chords: [c] })) };
  assert.equal(make('blues')(ex, 1), 'F7');
  assert.equal(make('blues')(ex, 4), 'C7');
  assert.equal(make('blues')({ barList: [{ chords: ['C'] }, { chords: ['C'] }] }, 0), '', 'one chord all through: no next');
  assert.equal(make('noodle')(ex, 1), 'C7', 'other screens: the next bar, as before');
  assert.match(js, /schedule\.bars\.slice\(index \+ 1\)\.find\(\(b\) => b\.chord !== slot\.chord\)/);
});
