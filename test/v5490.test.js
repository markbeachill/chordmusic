// 5.49.0: My Practice help, the guides and the website match the app
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const help = require('../src/practice-help');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.49.0: How it works describes the screens as they are', () => {
  const src = read('src/practice-help.js');
  assert.ok(src.includes('Fifty-eight'), 'the tour counts 58 exercises');
  for (const old of ['highlighted bar in the 12-bar chart', 'dot on the lane', 'red dashed box']) assert.ok(!src.includes(old), 'no "' + old + '"');
  const ear = help.forExercise('ear');
  assert.ok(ear && ear.steps.length >= 3, 'ear training has its own steps');
});

test('5.49.0: the user guide explains how My Practice is laid out', () => {
  const guide = read('docs/user-guide.md');
  assert.ok(guide.includes('How My Practice is laid out'));
  assert.ok(!guide.includes('#free-practice'), 'no broken link');
  assert.ok(guide.includes('Songbook'));
  const phone = read('docs/user-guide-phone.md');
  assert.ok(!/iphone-F1[^0-9]|iphone-F14/.test(phone), 'phone guide uses the new pictures');
  assert.ok(phone.includes('phone-practice-today'));
});

test('5.49.0: the website and README use the ChordMusic name', () => {
  const site = read('site/index.html');
  assert.ok(!site.includes('ukemusic.app') && !site.includes('OWNER/ukemusic'));
  assert.ok(site.includes('xattr -cr /Applications/ChordMusic.app'));
  assert.ok(read('README.md').includes('io.github.markbeachill.chordmusic'));
  assert.ok(read('web/pages.js').includes('id="songbook"'));
});
