'use strict';
// 5.23.0: the timing check times the app's own clicks; playing along is for headphones.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../src/training');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('delayCheckSound: each click heard late, placed on the click before it', () => {
  const unit = 0.6;
  const at = (k, late) => T.delayCheckSound(k * unit + late, { unit, total: 12 });
  assert.equal(at(0, 0.086).slot, 0);
  assert.ok(Math.abs(at(0, 0.086).error - 0.086) < 1e-9);
  assert.equal(at(5, 0.25).slot, 5, 'Bluetooth: a quarter of a second late, still the same click');
  assert.equal(at(5, 0.45).slot, 5);
  assert.equal(at(5, -0.05).slot, 5, 'a hair early (clocks)');
  assert.equal(at(5, -0.2).slot, 4, 'well before a click is the one before, heard late');
  assert.equal(T.delayCheckSound(12 * unit + 0.05, { unit, total: 12 }), null, 'after the last click');
  assert.equal(T.delayCheckSound(-0.3, { unit, total: 12 }), null, 'before the first');
});

test('delayCheckSound: playing along counts beat 1 of bars 3 to 8 only', () => {
  const unit = 2.5;
  assert.equal(T.delayCheckSound(1 * unit + 0.08, { unit, total: 6, along: true }), null, 'a bar to get ready');
  assert.deepEqual(T.delayCheckSound(2 * unit + 0.1, { unit, total: 6, along: true }).slot, 2);
  assert.equal(T.delayCheckSound(7 * unit - 0.1, { unit, total: 6, along: true }).slot, 7);
  assert.equal(T.delayCheckSound(8 * unit, { unit, total: 6, along: true }), null);
  assert.equal(T.delayCheckSound(3 * unit + 1, { unit, total: 6, along: true }), null, 'mid-bar');
});

test('twelve clicks heard 86 ms late, with one stray sound, give 86 ms', () => {
  const unit = 0.6;
  const errors = [];
  const slots = new Set();
  const sounds = Array.from({ length: 12 }, (_, k) => k * unit + 0.086 + (k % 3 - 1) * 0.002);
  sounds.splice(4, 0, 2.0);   // someone coughs
  for (const pos of sounds) {
    const got = T.delayCheckSound(pos, { unit, total: 12 });
    if (!got || slots.has(got.slot)) continue;
    slots.add(got.slot);
    errors.push(got.error);
  }
  const result = T.delayFromStrums(errors, { min: 6 });
  assert.equal(Math.round(result.delay * 1000), 86);
});

test('the check plays clicks first; play along for headphones, in both apps', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    assert.match(html, /id="prDelayAlong"[^>]*>With headphones: play along</);
    assert.match(html, /id="prDelayAlongHow" hidden/);
    assert.match(html, /The app plays 12 clicks and times how late the microphone hears them/);
    assert.ok(!html.includes('20-second timing check'));
  }
  const js = read('web/pr_js.js');
  assert.match(js, /async function prDelayStart\(\{ along = false \} = \{\}\)/);
  assert.match(js, /T\.delayCheckSound\(pos,/);
  assert.match(js, /how: check\.along \? 'along' : 'clicks'/);
  assert.match(read('src/preload.js'), /delayCheckSound: \(p, o\) => training\.delayCheckSound\(p, o\)/);
});

test('5.23.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.23.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.23.0');
  assert.equal(lock.packages[''].version, '5.23.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.23\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.23\.0 \| 2026-12-08 \|.*test\/v5230\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5230\.test\.js/);
  assert.match(read('docs/user-guide.md'), /With headphones: play along/);
});
