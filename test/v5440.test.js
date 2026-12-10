// 5.44.0: the settings plan, step 2: Today and song steps read and write the exercise's last-used settings
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('5.44.0: a routine item keeps its chords; the rest is the exercise\'s', () => {
  const m = js.match(/const ITEM_IDS = \[\.\.\.CHANGE_IDS, (.*?)\];/);
  assert.ok(m);
  for (const id of ['prChords', 'prDrillSet', 'prPickChords', 'prBluesKey']) assert.ok(m[1].includes(`'${id}'`), id);
  assert.ok(!m[1].includes('prTempo'), 'tempo follows the exercise');
  assert.match(js, /if \(item\) item\.settings = prPick\(all, ctx\.own\);/);
  assert.match(js, /prOpen\(item\.id, \{ item: item\.key \}\);/);
  assert.match(js, /settings: prPick\(saved, ITEM_IDS\)/, '+ Add keeps the chords only');
});

test('5.44.0: song steps are the song\'s context; nothing is skipped in a run', () => {
  assert.match(js, /if \(songTitle\) prOpen\(step\.id, \{ keepGoing: true, song: \{ title: songTitle, key: prSongStepKey\(step\), values: step\.settings \|\| \{\}, from: step\.from, to: step\.to, strum: step\.strum/);
  assert.ok(!/pr\.restoring \|\| pr\.routine \|\| pr\.editItem\) return;/.test(js), 'a run saves too');
  const key = require('../src/practice-plan').practisesKey;   // 5.47.0: shared with a step's switch
  assert.equal(key({ id: 'one-minute', label: 'G → D (3 times)', from: 'G', to: 'D' }), 'one-minute:G>D');
  assert.equal(key({ id: 'shape-drill', label: 'x', settings: { prDrillSet: 'G D' } }), 'shape-drill:G D');
});

test('5.44.0: Speed up and Keep going aren\'t kept', () => {
  assert.match(js, /if \(pr\.baseTempo\) all\.prTempo = String\(pr\.baseTempo\);/);
  assert.match(js, /if \(ctx && ctx\.bars !== undefined\) all\.prBars = ctx\.bars;/);
  assert.match(js, /if \(el\.id === 'prTempo'\) el\.addEventListener\('change', \(\) => \{ pr\.baseTempo = prTempo\(\); \}\);/);
  // the automatic rises set the value without the change event
  assert.match(js, /function prSpeedStepUp[\s\S]*?\$p\('prTempo'\)\.value = String\(next\);\n\s*if \(restart\) prChanged\(\); else prSaveSettings\(\);/);
});

test('5.44.0: the routine wording', () => {
  for (const file of ['web/pr_js.js', 'index.html', 'docs/user-guide.md']) {
    const text = read(file);
    assert.ok(!text.includes('Save these settings to my routine'), file);
    assert.ok(!text.includes('your routine isn’t changed.'), file);
  }
  assert.match(js, /say\.textContent = '✓ In my routine';/);
  assert.match(js, /const values = \{ \.\.\.prExerciseFor\(e\)\.set, \.\.\.saved, \.\.\.prPick\(settings, ITEM_IDS\) \};/);
});
