// 5.40.0: the settings review, step 1: picking, scales, tunes and the spider
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.40.0: Speed up, More and My setup in the markup, both apps alike', () => {
  for (const file of ['web/pr_markup.html', 'index.html']) {
    const html = read(file);
    assert.match(html, /<select id="prSpeedUp"><option value="each" selected>After each round<\/option><option value="clean">When it's clean<\/option><option value="off">Off<\/option><\/select>/);
    assert.match(html, /<select id="prSpeedStep"><option value="2">2 bpm<\/option><option value="5" selected>5 bpm<\/option>/);
    assert.match(html, /<details id="prMore" class="pr-more">/);
    assert.match(html, /<details id="prSetup" class="pr-setup">/);
    assert.match(html, /id="prHeadphones"/);
    assert.match(html, /<input id="prPickOpen" type="checkbox" \/> Start on open strings/);
    assert.ok(!html.includes('id="prNotesToo"'), 'Play the notes too is I use headphones now');
    assert.ok(!html.includes('>No sound: just watch<'));
  }
});

test('5.40.0: My setup is kept once, and old saved settings are moved on', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /\.filter\(\(el\) => !el\.closest\('#prSetup'\)\)/);   // 5.45.0: the instrument is at the top
  assert.match(js, /const SETTINGS_V = [2-5];/);   // 5.53.0: 3; 5.59.0: 5
  assert.match(js, /pr\.progress\.preferences\.setup = /);
  assert.match(js, /prApplySettings\(prMigrate\(pr\.ctx \? saved : settings \|\| saved, e\.mode(, e\.id(, pr\.prefFamily)?)?\)\)/);   // 5.53.0: and the exercise; 5.59.0: and the family
  // the migration itself, run on its own
  const m = js.match(/const SETTINGS_V2_DROP = (\[.*?\]);/);
  assert.ok(m);
  const drop = eval(m[1]);
  for (const id of ['prPickOpen', 'prAutoFaster', 'prLeftHanded', 'prPickClick']) assert.ok(drop.includes(id), id);
});

test('5.40.0: speeding up after each round', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /const prSpeedEach = \(ex\) => Boolean\(ex && !ex\.demo && !ex\.ear && !ex\.noodle && ex\.kind !== 'metro' && .*\$p\('prSpeedUp'\)\.value === 'each'\);/);
  assert.match(js, /else if \(note\.round !== pr\.tickRound\) \{ pr\.tickRound = note\.round; prSpeedStepUp\(\); \}/);
  assert.match(js, /\$p\('prSpeedUp'\)\.value !== 'clean'\) \{ state\.note/);
});

test('5.40.0: version, release notes, handover', () => {
  assert.ok(require('../package.json').version >= '5.40.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.40\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.40\.0 \| 2026-12-09 \|.*test\/v5400\.test\.js/m);
});
