// 5.47.0: the settings plan, step 5: per-exercise sync, steps known by what they practise, fresh song plans
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PP = require('../src/practice-progress');
const PLN = require('../src/practice-plan');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const copy = (x) => JSON.parse(JSON.stringify(x));

test('5.47.0: two devices changing two exercises both keep their change', () => {
  const base = PP.normalise({ exercises: {}, days: {}, routines: [], preferences: { a: { t: 1 }, b: { t: 1 } }, songSettings: { S: { k: { prTempo: '60' } } } });
  const pc = PP.stampChanges(base, { ...copy(base), preferences: { a: { t: 2 }, b: { t: 1 } } }, '2026-12-10T10:00:00Z');
  const phone = PP.stampChanges(base, { ...copy(base), preferences: { a: { t: 1 }, b: { t: 3 } }, songSettings: {} }, '2026-12-10T11:00:00Z');
  const merged = PP.mergeProgress(pc, phone);
  assert.deepEqual(merged.preferences, { a: { t: 2 }, b: { t: 3 } });
  assert.deepEqual(merged.songSettings, {}, 'a song reset on the phone');
  assert.deepEqual(PP.mergeProgress(merged, pc).preferences, merged.preferences, 'merging again changes nothing');
  assert.deepEqual(PP.mergeProgress(phone, pc).preferences, merged.preferences, 'either way round');
  // a reset (a key taken away) is a change too
  const reset = PP.stampChanges(merged, { ...copy(merged), preferences: { b: { t: 3 } } }, '2026-12-10T12:00:00Z');
  assert.deepEqual(PP.mergeProgress(phone, reset).preferences, { b: { t: 3 } });
  // a copy from before 5.47.0: its block's stamp stands for each key
  const older = { ...copy(base), preferences: { a: { t: 9 } }, stamps: { preferences: '2026-12-10T13:00:00Z' } };
  assert.deepEqual(PP.mergeProgress(merged, older).preferences, { a: { t: 9 } });
});

test('5.47.0: a song\'s step is known by what it practises', () => {
  const steps = [{ id: 'one-minute', label: 'G → D', from: 'G', to: 'D' }, { id: 'shape-drill', label: 'x', settings: { prDrillSet: 'G D' } }, { id: 'one-minute', label: 'again', from: 'G', to: 'D' }];
  assert.deepEqual(steps.map((st, i) => PLN.stepKey(st, i, steps)), ['one-minute:G>D', 'shape-drill:G D', 'one-minute:G>D#2']);
  const progress = { songPlans: [{ title: 'S', off: ['shape-drill:G D', 'again'], routine: { steps } }] };
  assert.deepEqual(PLN.songPlanOf(progress, 'S').steps.map((s) => s.label), ['G → D'], 'new and old keys both switch off');
  assert.match(read('web/pr_js.js'), /const prSongStepKey = \(st\) => PLN\.practisesKey\(st\);/);
});

test('5.47.0: the kept plan is made again from the open song', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /if \(pr\.openSong\) prRefreshSongPlan\(pr\.openSong\);/);
  assert.match(js, /now\.routine = fresh;/);
  assert.match(read('index.html'), /window\.ukemusicFreshSongPlan = async \(song\) => \{\n\s*if \(!song \|\| !state\.song \|\| song\.folder !== state\.song\.folder\) return null;/);
  assert.match(read('web/app.html'), /window\.ukemusicFreshSongPlan = async \(song\) => \(song && view\.song && song\.id === view\.song\.id \? songPlanFor\(\) : null\);/);
});
