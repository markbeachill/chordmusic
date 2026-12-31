const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalog = require('../src/practice-catalog');
const progress = require('../src/practice-progress');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('exercise settings follow the tuning and save under the tuning used to open the exercise', () => {
  const declaration = js.match(/const prPrefKey = [\s\S]*?\n {8}\};/)[0];
  const pr = { prefFamily: 'baritone' };
  const prefKey = new Function('pr', 'prFamily', `${declaration}\nreturn prPrefKey;`)(pr, () => 'uke');
  for (const id of ['shape-drill', 'chord-change', 'island', 'pick-patterns', 'blues']) {
    assert.equal(prefKey(id), `${id}@baritone-dgbe`);
    assert.equal(prefKey(id, 'uke'), id);
    assert.equal(prefKey(id, 'guitar'), `${id}@guitar`);
  }
  assert.match(js, /pr\.prefFamily = prFamily\(\);\s+const saved = pr\.progress\?\.preferences\?\.\[prPrefKey\(e\.id\)\];/);
  assert.doesNotMatch(js, /prMigrateFamilies|\$p\('prTempo'\)\.value = String\(last\)/);
  assert.equal(catalog.instrumentFamily('lowg'), catalog.instrumentFamily('soprano'));
  assert.equal(catalog.exerciseFor(catalog.exercise('metronome-strum'), 'baritone').set.prChords, 'G Em C D');
});

test('old baritone choices migrate without overwriting an existing choice or undoing a reset', () => {
  const shared = { prTempo: '90' };
  const legacy = { prTempo: '60' };
  const modern = { prTempo: '50' };
  const stamp = '2026-12-11T13:00:00Z';
  const old = {
    ...progress.emptyProgress(),
    preferences: { island: shared, 'island@baritone': legacy, 'downs@baritone': legacy, 'downs@baritone-dgbe': modern, 'blues@baritone': legacy },
    stamps: { 'preferences/island@baritone': stamp, 'preferences/blues@baritone-dgbe': stamp }
  };
  const current = progress.normalise(old);
  assert.deepEqual(current.preferences, { island: shared, 'island@baritone-dgbe': legacy, 'downs@baritone-dgbe': modern });
  assert.equal(current.stamps['preferences/island@baritone-dgbe'], stamp);
  assert.deepEqual(progress.normalise(current), current);
});

test('a song drill copied to Today keeps its chords and order away from the regular drill', () => {
  const itemIds = js.match(/const ITEM_IDS = [^\n]+/)[0];
  const save = js.match(/function prSaveSettings\(\) \{[\s\S]*?\n {8}\}/)[0];
  const item = { key: 'copy' };
  const regular = { prDrillSet: 'G Em C D', prDrillOrder: 'order', prTempo: '70' };
  const fromSong = { prDrillSet: 'F/G G Am7', prDrillOrder: 'mix', prTempo: '65' };
  const pr = { exId: 'shape-drill', progress: { preferences: { 'shape-drill@baritone-dgbe': { ...regular } } } };
  const run = new Function('pr', 'item', 'fromSong', `
    const CHANGE_IDS = [];
    ${itemIds}
    const prCaptureSettings = () => fromSong;
    const prMyItems = () => [item];
    const prPrefKey = () => 'shape-drill@baritone-dgbe';
    const prFamily = () => 'baritone';
    const prMigrate = (saved) => saved;
    const prPick = (settings, ids) => Object.fromEntries(Object.entries(settings).filter(([id]) => ids.includes(id)));
    const prOmit = (settings, ids) => Object.fromEntries(Object.entries(settings).filter(([id]) => !ids.includes(id)));
    const prSaveProgress = () => {};
    ${save}
    pr.ctx = { item: item.key, own: ITEM_IDS };
    prSaveSettings();
  `);
  run(pr, item, fromSong);
  assert.deepEqual(item.settings, { prDrillSet: fromSong.prDrillSet, prDrillOrder: fromSong.prDrillOrder });
  assert.deepEqual(pr.progress.preferences['shape-drill@baritone-dgbe'], { ...regular, prTempo: fromSong.prTempo });
});

test('an empty baritone drill uses the four starter chords while chosen chords stay available', () => {
  const block = js.match(/if \(mode === 'drill'\) \{[\s\S]*?\n {10}\}/)[0];
  const make = new Function('pr', 'PL', 'chordList', '$p', 'count', 'endless', 'mode', block);
  const pr = { exDef: catalog.exerciseFor(catalog.exercise('shape-drill'), 'baritone') };
  const PL = { drillChords: (chords, count, order) => catalog.drillChords(chords, count, Math.random, { order }) };
  const chordList = (text) => text.split(' ').filter(Boolean);
  const targets = (value) => make(pr, PL, chordList, (id) => ({ value: id === 'prDrillSet' ? value : 'order' }), 16, false, 'drill')
    .barList.filter((bar) => bar.label === 'form').map((bar) => bar.target);
  assert.deepEqual(targets(''), ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'D']);
  assert.deepEqual([...new Set(targets('F/G G'))], ['F/G', 'G']);
});

test('once (settings v5), baritone chords that 5.45-5.58 saved in a ukulele set come out of it', () => {
  const PL = catalog;
  const block = js.match(/const BARITONE_CHORD_IDS = [\s\S]*?\n {8}function prDropBaritoneChords\(out, exId\) \{[\s\S]*?\n {8}\}/)[0];
  const drop = new Function('PL', `${block}\nreturn prDropBaritoneChords;`)(PL);
  const bari = catalog.exerciseFor(catalog.exercise('shape-drill'), 'baritone').set.prDrillSet;
  const uke = catalog.exercise('shape-drill').set.prDrillSet;
  assert.notEqual(bari, uke);
  const leaked = { prDrillSet: bari, prTempo: '70' };
  drop(leaked, 'shape-drill');
  assert.deepEqual(leaked, { prTempo: '70' });
  const chosen = { prDrillSet: 'C G7', prTempo: '70' };
  drop(chosen, 'shape-drill');
  assert.deepEqual(chosen, { prDrillSet: 'C G7', prTempo: '70' });
  assert.match(js, /const SETTINGS_V = [56];/);
  assert.match(js, /if \(was < 5 && family === 'uke'\) prDropBaritoneChords\(out, exId\);/);
  assert.match(js, /if \(was < 4\) for \(const \[id, olds\] of Object\.entries\(SETTINGS_V4_OLD/);
  assert.doesNotMatch(js + read('src/preload.js'), /separateBaritone/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.59\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.59\.0 \|/m);
});
