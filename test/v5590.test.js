const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const PL = require('../src/practice-catalog');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('the baritone keeps its own saved exercise settings, as the guitar does', () => {
  assert.match(js, /const prSaveFamily = \(family = prFamily\(\)\) => \(family === 'guitar' \|\| family === 'baritone' \? family : 'uke'\);/);
  assert.match(js, /return PL\.separateBaritone\(progress\?\.preferences\);/);
  assert.match(read('src/preload.js'), /separateBaritone: \(preferences\) => practiceCatalog\.separateBaritone\(preferences\)/);
});

test('settings shared by every ukulele are split once: the baritone\'s chords leave the ukulele\'s', () => {
  const prefs = {
    instrument: 'soprano',
    setup: { prHeadphones: false },
    'shape-drill': { prDrillSet: 'G Em C D', prTempo: '65', _v: 3 },   // saved on a baritone
    barre: { prFromRoot: 'C', prToRoot: 'F', prTempo: '55' },
    blues: { prBluesKey: 'E', prTempo: '85' },
    'down-up': { prChords: 'G', prTempo: '60' },
    'chord-change': { prFromRoot: 'A', prToRoot: 'D' },   // your own choice: kept
    'downs@guitar': { prChords: 'G Em C D' },
    'island@baritone': { prTempo: '66' }   // kept from before 5.45
  };
  assert.equal(PL.separateBaritone(prefs), true);
  assert.deepEqual(prefs['shape-drill'], { prTempo: '65', _v: 3 });
  assert.deepEqual(prefs['shape-drill@baritone'], { prTempo: '65', _v: 3 });
  assert.deepEqual(prefs.barre, { prTempo: '55' });
  assert.deepEqual(prefs.blues, { prTempo: '85' });
  assert.deepEqual(prefs['down-up'], { prTempo: '60' });
  assert.deepEqual(prefs['chord-change'], { prFromRoot: 'A', prToRoot: 'D' });
  assert.deepEqual(prefs['chord-change@baritone'], {});
  assert.deepEqual(prefs['island@baritone'], { prTempo: '66' });
  assert.deepEqual(prefs['downs@guitar'], { prChords: 'G Em C D' });
  assert.equal(prefs.setup.prHeadphones, false);
  assert.equal(prefs['instrument@baritone'], undefined);
  // only once
  prefs.barre.prToRoot = 'F';
  assert.equal(PL.separateBaritone(prefs), false);
  assert.equal(prefs.barre.prToRoot, 'F');
  assert.equal(PL.separateBaritone(undefined), false);
});

test('a fresh start counts as split already', () => {
  assert.match(js, /if \(progress && !progress\.preferences\) progress\.preferences = \{\};/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.59\.0 · .+\n\*11 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.59\.0 \|/m);
});
