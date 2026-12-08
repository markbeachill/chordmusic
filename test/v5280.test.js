'use strict';
// 5.28.0 (Mark: the timing check is "not very visual"): a dot a click, the microphone's level, a lane of
// where each was heard with the result on it, a circle to chuck on; picking's count-in shows its clicks heard.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('the timing check is drawn, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    for (const id of ['prDelayViz', 'prDelayDots', 'prDelayMeter', 'prDelayBeat', 'prDelayTicks', 'prDelayLine', 'prDelayResult']) assert.match(html, new RegExp(`id="${id}"`), `${f}: ${id}`);
  }
  const js = read('web/pr_js.js');
  assert.match(js, /function prDelayViz\(check, \{ total, unit, along \}\)/);
  assert.match(js, /prDelayMark\(check, slot, error\);/);
  assert.match(js, /prDelayVizDone\(result\);/);
  assert.match(js, /ear\.level = level;/);
  assert.match(js, /beat\.textContent = slot < 0 \? `Get ready… \$\{-slot\}` : yours \? 'Chuck now' : 'Done';/);
  // a spread-out result stays open to try again; a solid one carries on to the exercise
  assert.match(js, /result\.spread <= 0\.04\) pr\.delayResume = setTimeout/);
  assert.match(js, /'▶ Check again'/);
});

test('the lane: 0 at a fifth of the way, 300 ms at four fifths', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /const DELAY_LANE = \{ from: -100, to: 400 \};/);
  const html = read('web/pr_markup.html');
  assert.match(html, /left:20%">0</);
  assert.match(html, /left:80%">300 ms</);
});

test('picking: the count-in band shows the clicks heard and the delay found', () => {
  assert.match(read('web/pr_js.js'), /text \+= ` · 🎤 \$\{'●'\.repeat\(Math\.min\(heard, countIn\)\)\}/);
});

test('5.28.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  const atLeast = (v) => assert.ok(v.localeCompare('5.28.0', undefined, { numeric: true }) >= 0, v);
  atLeast(pkg.version);
  const lock = JSON.parse(read('package-lock.json'));
  atLeast(lock.version);
  atLeast(lock.packages[''].version);
  assert.match(read('CHANGELOG.md'), /^## v5\.28\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.28\.0 \| 2026-12-08 \|.*test\/v5280\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5280\.test\.js/);
  assert.match(read('docs/user-guide.md'), /a dot for each click/);
});
