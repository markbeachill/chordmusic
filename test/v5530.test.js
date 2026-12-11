// 5.53.0: easier first steps in My Practice (Mark's practice feedback, 2026-12-11)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalog = require('../src/practice-catalog');
const plan = require('../src/practice-plan');
const help = require('../src/practice-help');
const pictures = require('../src/practice-pictures');
const progress = require('../src/practice-progress');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('down-up starts on one chord at 60 bpm; the island strum at 70; single-string one note a beat; the drill twice round', () => {
  assert.deepStrictEqual([catalog.exercise('down-up').set.prChords, catalog.exercise('down-up').set.prTempo], ['C', 60]);
  assert.strictEqual(catalog.exerciseFor(catalog.exercise('down-up'), 'baritone').set.prChords, 'G');
  assert.strictEqual(catalog.exercise('island').set.prTempo, 70);
  assert.strictEqual(catalog.exercise('single-string').set.prPerBeat, '1');
  assert.strictEqual(catalog.exercise('shape-drill').set.prBars, '16');
});

test('Getting started: shapes before the first change, the island strum learnt in steps; an island strum already done still counts', () => {
  const ids = plan.PATH.map((s) => s.id);
  assert.ok(ids.indexOf('shape-drill') < ids.indexOf('chord-change'));
  assert.ok(ids.indexOf('chord-change') < ids.indexOf('down-up'));
  assert.ok(ids.includes('learn-strum') && !ids.includes('island'));
  const data = progress.emptyProgress();
  progress.logClean(data, 'island', { date: '2026-12-01', tempo: 80 });
  assert.strictEqual(plan.pathState(data).find((s) => s.id === 'learn-strum').state, 'done');
});

test('baritone and guitar get G-family chord sets with no barre chords; the drill picture and aim match the instrument', () => {
  assert.ok(catalog.chordChips('soprano').drill.includes('Dm Bb C F'));
  for (const id of ['baritone', 'guitar']) {
    const sets = catalog.chordChips(id);
    assert.strictEqual(sets.drill[0], 'G Em C D');
    for (const set of [...sets.chords, ...sets.drill]) assert.doesNotMatch(set, /\b(F|Bb|Dm)\b/, `${id}: ${set}`);
  }
  assert.match(pictures.forExercise(catalog.exerciseFor(catalog.exercise('shape-drill'), 'baritone'), 'baritone'), />Em</);
  assert.doesNotMatch(pictures.forExercise(catalog.exercise('shape-drill'), 'baritone'), />Am</);
  assert.match(help.slides('shape-drill', 'baritone')[0].text, /same shapes as C, Am, F and G on a ukulele/);
  assert.match(js, /function prRenderChips\(\)[\s\S]*PL\.chordChips\(prInstrument\(\)\)/);
  assert.match(read('src/preload.js'), /chordChips: \(instrumentId\) => practiceCatalog\.chordChips\(instrumentId\)/);
});

test('the microphone says what it hears: strokes in strumming, chords only where it checks them', () => {
  assert.match(js, /e\.id === 'change-beat' \|\| e\.mode === 'oneminute' \? LISTEN_CHORDS : STRUM4\.includes\(e\.mode\) \? LISTEN_BARS : LISTEN_STROKES/);   // 5.57.0: strumming checks beat 1
  assert.match(js, /It doesn’t check which chord you play/);
});

test('the tour no longer sends you to a That was clean button noodling doesn\'t have', () => {
  const tour = help.slides().find((s) => s.title === 'It listens, or you judge');
  assert.doesNotMatch(tour.text, /Noodling and the metronome don’t listen: there you’re the judge/);
  assert.match(tour.text, /a minute of either ticks its step/);
});

test('exercises play straight; a song keeps its feel', () => {
  assert.match(js, /const prSwing = \(\) => \(pr\.ctx && pr\.ctx\.song \? \(state\.config\?\.playback\?\.swing \|\| 'auto'\) : 'straight'\)/);
  assert.doesNotMatch(js, /beatsPerBar: ex\.beats, countIn, swing: state\.config/);
});

test('settings saved with an old default move to the new one', () => {
  assert.match(js, /const SETTINGS_V = [345];/);   // 5.60.0: 4; 5.59.0 fold-in: 5
  assert.match(js, /'down-up': \{ prChords: \['C Am F G', 'G Em C D'\], prTempo: \['70'\] \}/);
  assert.match(js, /prMigrate\(pr\.ctx \? saved : settings \|\| saved, e\.mode, e\.id(, pr\.prefFamily)?\)/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.53\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.53\.0 \|/m);
});
