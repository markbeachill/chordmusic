// 5.63.0: isolated, modular sound detection experiments with the real production baseline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.join(__dirname, '..');
const registry = require('../sound-tests/registry');
const { validateResult } = require('../sound-tests/common/result-schema');
const { parseArgs, recording } = require('../sound-tests/runner');
const { compareOnsets, compareRecognition, readReference, scoreCombination } = require('../sound-tests/stages');
const RATE = 48000;
// 5.63.1: the outside libraries are development dependencies; without them only detect01, 06 and 07 run
const available = (id) => registry.detectors.find((item) => item.id === id).available;

test('stage scores match attacks one to one and compare labels at the shared reference times', () => {
  const marks = [{ time: 1, chord: 'G', notes: ['G4', 'B3', 'D4'] }, { time: 2, chord: 'D' }];
  assert.deepEqual(readReference({ referenceEvents: marks }, 3), marks);
  assert.throws(() => readReference({ referenceEvents: marks.slice().reverse() }, 3), /increasing/);
  assert.equal(compareOnsets([], [{ time: 1 }]), null);
  assert.deepEqual(compareOnsets(marks, [{ time: 0.99 }, { time: 1.01 }, { time: 2.1 }]), {
    matches: [{ expected: 1, detected: 0.99, errorMs: -10 }], missed: 1, extra: 2, meanAbsoluteErrorMs: 10
  });
  assert.deepEqual(compareRecognition(marks, [{ time: 1, chord: 'G', notes: ['D', 'G', 'B'] }], ['chords', 'notes']), {
    chords: { labelled: 2, correct: 1 }, pitchClasses: { labelled: 1, correct: 1 }
  });
  const timing = compareOnsets(marks, [{ time: 0.99 }, { time: 2.1 }]);
  assert.deepEqual(scoreCombination(marks, [{ time: 0.99, chord: 'G' }, { time: 2.1, chord: 'D' }], ['chords'], timing), {
    chords: { labelled: 2, correct: 1 }, pitchClasses: null
  });
});

test('the window recognizers use the supplied attacks even when the signal has no new attacks', async () => {
  const audio = { samples: new Float32Array(RATE), sampleRate: RATE, durationSeconds: 1 };
  const onsets = [{ time: 0.25 }, { time: 0.5 }];
  for (const detector of registry.select(['detect01', 'detect03', 'detect06', 'detect07'].filter(available))) {
    const result = await detector.analyse(audio, { recording: {}, onsets });
    assert.deepEqual(result.observations.map(({ time }) => time), [0.25, 0.5], detector.id);
  }
});

function madeUpG() {
  const samples = new Float32Array(RATE * 2);
  for (const time of [0.3, 0.8, 1.3]) {
    const at = Math.round(time * RATE);
    for (const hz of [196, 246.94, 293.66, 392]) {
      for (let i = 0; i < RATE * 0.45 && at + i < samples.length; i += 1) {
        const t = i / RATE;
        samples[at + i] += 0.05 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-t * 7);
      }
    }
  }
  return { samples, sampleRate: RATE, durationSeconds: 2, sourceChannels: 1 };
}

test('the registry follows the seven detector IDs in the original design', () => {
  assert.deepEqual(registry.detectors.map(({ id, name }) => [id, name]), [
    ['detect01', 'ChordMusic production baseline'],
    ['detect02', 'PitchPlease'],
    ['detect03', 'Guitar Audio Kit'],
    ['detect04', 'Basic Pitch'],
    ['detect05', 'Flux Neural'],
    ['detect06', 'Flux Harmonic'],
    ['detect07', 'Flux Chroma']
  ]);
  assert.deepEqual(registry.select(null, 'simulated-live').map(({ id }) => id),
    ['detect01', 'detect03', 'detect06', 'detect07'].filter(available));
});

test('all seven detectors return timestamped common results on the same made-up sound', async () => {
  const audio = madeUpG();
  const context = { mode: 'offline', recording: { expected: { chords: ['G'] } } };
  for (const detector of registry.select()) {
    const body = await detector.analyse(audio, context);
    assert.ok(body.events.length >= 2, `${detector.id}: ${body.events.length} events`);
    assert.ok(body.observations.length, detector.id);
    if (detector.id === 'detect03') {
      const notes = body.observations.flatMap(({ notes }) => notes);
      assert.ok(notes.length);
      assert.ok(notes.every((note) => /^[A-G][#b]?[0-9]$/.test(note)));
    }
    assert.ok(body.events.every((item) => Number.isFinite(item.time)));
    validateResult({ schemaVersion: 1, detector: { id: detector.id }, recording: {}, run: {}, ...body });
  }
});

test('detect01 requires production modules instead of copying their implementations', () => {
  const source = fs.readFileSync(path.join(ROOT, 'sound-tests/detectors/detect01/detector.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(source, /productionOnsets/);
  assert.match(fs.readFileSync(path.join(ROOT, 'sound-tests/common/analysis.js'), 'utf8'), /require\('\.\.\/\.\.\/src\/strum-ear'\)/);
  assert.doesNotMatch(source, /function (onsetTracker|fluxTracker|chromaOf|identify)\s*\(/);
});

test('sound001 and the runner interface are registered without feeding labels to every detector', () => {
  const item = recording('sound001');
  assert.equal(item.expected.strokeCount, 85);
  assert.deepEqual(item.expected.chords, ['G']);
  assert.match(item.file, /sound002\.m4a$/);
  assert.deepEqual(parseArgs(['sound001', '--detector', 'detect01,detect03', '--mode', 'simulated-live']), {
    detectors: ['detect01', 'detect03'], mode: 'simulated-live', list: false, recording: 'sound001'
  });
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'sound-tests/detectors/detect02/detector.js'), 'utf8'), /expected/);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'sound-tests/detectors/detect03/detector.js'), 'utf8'), /expected/);
});

test('5.63.0: version, release notes, handover and test command', () => {
  const [maj, min] = require('../package.json').version.split('.').map(Number);
  assert.ok(maj > 5 || (maj === 5 && min >= 63));
  const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  assert.match(read('CHANGELOG.md'), /^## v5\.63\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.63\.0 \|/m);
  assert.match(require('../package.json').scripts.test, /node test\/v5630\.test\.js/);
});
