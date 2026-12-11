// 5.56.0: Chord switching starts with two bars on each chord at 60 bpm (Mark's practice feedback: more time to get there)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalog = require('../src/practice-catalog');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('Chord switching opens every 2 bars at 60; Barre chords stays every bar', () => {
  const set = catalog.exercise('chord-change').set;
  assert.strictEqual(set.prEvery, 'two');
  assert.strictEqual(set.prTempo, 60);
  assert.match(catalog.exercise('chord-change').aim, /two bars on each/);
  assert.strictEqual(catalog.exercise('barre').set.prEvery, 'bar');
});

test('both apps offer every 2 bars first in the Change list', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) {
    assert.match(read(f), /<select id="prEvery"[^>]*>\s*<option value="two">every 2 bars<\/option>/, f);
  }
});

test('every 2 bars plays two bars of each chord; Changes on the beat never uses it', () => {
  assert.match(js, /\(every === 'two' \? Math\.floor\(i \/ 2\) : i\) % 2 \? to : from/);
  assert.match(js, /if \(everyTwo\) everyTwo\.hidden = e\.id === 'change-beat'/);
  assert.match(js, /if \(e\.id === 'change-beat' && \$p\('prEvery'\)\?\.value === 'two'\) \$p\('prEvery'\)\.value = 'bar'/);
});

test('an untouched old Chord switching setting moves to the new start', () => {
  assert.match(js, /'chord-change': \{ prEvery: \['bar'\], prTempo: \['70'\] \}/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /## v5\.56\.0 · /);
  assert.strictEqual(JSON.parse(read('package.json')).version, '5.56.0');
});
