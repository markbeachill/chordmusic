// 5.43.0: the settings plan, step 1: a song's own values never overwrite an exercise's saved settings
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PP = require('../src/practice-progress');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.43.0: a song page opens its drills with the song as the context', () => {
  const js = read('web/pr_js.js');
  assert.match(js, /prOpen\('shape-drill', \{ song: \{ title: songTitle, key: 'shape-drill', values: \{ prDrillSet: chords\.join\(' '\), prDrillOrder: 'mix' \} \} \}\)/);
  assert.match(js, /prOpen\(exercise, \{ song: \{ title: songTitle, key: `\$\{exercise\}:\$\{change\.from\}>\$\{change\.to\}`, from: change\.from, to: change\.to \} \}\)/);
  assert.ok(!/prOpen\(exercise\);\s*prSetExerciseChange/.test(js), 'the change is set while restoring, not after (that saved it)');
  // saving: the song's own values with the song, the rest with the exercise
  assert.match(js, /kept\[ctx\.key\] = prPick\(all, ctx\.own\);/);
  assert.match(js, /pr\.progress\.preferences\[prPrefKey\(pr\.exId\)\] = ctx \? \{ \.\.\.saved, \.\.\.prOmit\(all, ctx\.own\) \} : all;/);
  assert.equal(read('index.html').includes("kept[ctx.key] = prPick(all, ctx.own);"), true, 'desktop has the same');
});

test('5.43.0: songSettings are kept, and sync as a choice', () => {
  const data = PP.normalise({ exercises: {}, days: {}, routines: [], songSettings: { 'A song': { 'shape-drill': { prDrillSet: 'G D' } } } });
  assert.deepEqual(data.songSettings, { 'A song': { 'shape-drill': { prDrillSet: 'G D' } } });
  assert.deepEqual(PP.normalise({ exercises: {}, days: {}, routines: [], songSettings: [1] }).songSettings, {});
  const a = PP.stampChanges({ ...data, songSettings: {} }, { ...data }, '2026-12-10T10:00:00Z');
  const b = { ...data, songSettings: { 'A song': {} }, stamps: { songSettings: '2026-12-10T09:00:00Z' } };
  assert.deepEqual(PP.mergeProgress(b, a).songSettings, data.songSettings, 'the later change wins');
});
