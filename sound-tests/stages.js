#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { loadAudio } = require('./common/audio-input');
const { productionOnsets, fluxOnsets, round, finish } = require('./common/analysis');
const { recording, nextRun, revision } = require('./runner');
const { select } = require('./registry');
const { NOTE_INDEX } = require('../src/chord-names');
const { pitchFrames } = require('./detectors/detect02/detector');

const toleranceSeconds = 0.05;
const recognitionIds = ['detect01', 'detect03', 'detect04', 'detect05', 'detect06', 'detect07'];
const onsetMethods = {
  production: productionOnsets,
  'flux-only': fluxOnsets,
  'edge-only': (audio) => productionOnsets(audio, { useFlux: false })
};

function pitchClass(note) {
  const spelling = note.replace(/-?\d+$/, '').replace('♯', '#').replace('♭', 'b');
  return Object.hasOwn(NOTE_INDEX, spelling) ? NOTE_INDEX[spelling] : spelling;
}

function readReference(source, duration) {
  const marks = source.referenceEvents ?? [];
  if (!Array.isArray(marks)) throw new Error('referenceEvents must be an array');
  let previous = -1;
  for (const mark of marks) {
    if (!Number.isFinite(mark?.time) || mark.time < 0 || mark.time >= duration || mark.time <= previous) {
      throw new Error('referenceEvents needs strictly increasing times in seconds inside the recording');
    }
    if (mark.chord !== undefined && typeof mark.chord !== 'string') throw new Error('Reference chord must be a string');
    if (mark.notes !== undefined && (!Array.isArray(mark.notes) ||
        !mark.notes.every((note) => typeof note === 'string' && typeof pitchClass(note) === 'number'))) {
      throw new Error('Reference notes must be an array of note names');
    }
    previous = mark.time;
  }
  return marks;
}

function compareOnsets(reference, attacks) {
  if (!reference.length) return null;
  let next = 0;
  const matches = [];
  for (const mark of reference) {
    while (next < attacks.length && attacks[next].time < mark.time - toleranceSeconds) next++;
    const attack = attacks[next];
    if (attack && attack.time <= mark.time + toleranceSeconds) {
      matches.push({ expected: mark.time, detected: attack.time, errorMs: round((attack.time - mark.time) * 1000, 2) });
      next++;
    }
  }
  return {
    matches, missed: reference.length - matches.length, extra: attacks.length - matches.length,
    meanAbsoluteErrorMs: matches.length
      ? round(matches.reduce((sum, match) => sum + Math.abs(match.errorMs), 0) / matches.length, 2)
      : null
  };
}

function compareRecognition(marks, observations, capabilities) {
  const byTime = new Map(observations.map((item) => [item.time, item]));
  const pitchClasses = (notes) => [...new Set(notes.map(pitchClass))].sort().join(',');
  const score = (key, matches) => {
    const labelled = marks.filter((mark) => mark[key] !== undefined);
    if (!labelled.length) return null;
    return { labelled: labelled.length, correct: labelled.filter((mark) => {
      const heard = byTime.get(round(mark.time));
      return heard && matches(heard[key], mark[key]);
    }).length };
  };
  return {
    chords: capabilities.includes('chords') ? score('chord', (heard, expected) => heard === expected) : null,
    pitchClasses: capabilities.includes('notes')
      ? score('notes', (heard, expected) => heard !== undefined && pitchClasses(heard) === pitchClasses(expected))
      : null
  };
}

function scoreCombination(reference, observations, capabilities, timingScore) {
  const referenceByAttack = new Map((timingScore?.matches ?? []).map(({ detected, expected }) =>
    [round(detected), round(expected)]));
  const matched = observations.filter(({ time }) => referenceByAttack.has(time))
    .map((observation) => ({ ...observation, time: referenceByAttack.get(observation.time) }));
  return compareRecognition(reference, matched, capabilities);
}

async function prepareRecognition(detector, audio) {
  if (detector.id === 'detect04') {
    const transcription = await detector.analyse(audio);
    return async (anchors) => anchors.map(({ time }) => {
      const probe = time + 0.06;
      const notes = transcription.events.filter((event) =>
        event.time <= probe && event.time + event.durationSeconds > probe).map((event) => event.note);
      return { time: round(time), notes: [...new Set(notes)] };
    });
  }
  const preparedFrames = detector.id === 'detect05' ? await pitchFrames(audio) : undefined;
  // The window-based recognizers all see 8192 samples starting 25 ms after the same attack.
  // PitchPlease keeps its native analysis and samples its first frame 25–75 ms after the attack.
  return async (anchors) => {
    const result = await detector.analyse(audio, {
      recording: {}, onsets: anchors, windowOptions: { size: 8192 }, preparedFrames
    });
    return result.observations.map(({ exerciseAwareChord, ...observation }) => observation);
  };
}

async function runStages(recordingId, stage = 'both') {
  if (!['onsets', 'recognition', 'matrix', 'both'].includes(stage)) {
    throw new Error('Choose onsets, recognition, matrix, or both');
  }
  const source = recording(recordingId);
  const audio = await loadAudio(source.audioPath);
  const reference = readReference(source, audio.durationSeconds);
  const result = {
    schemaVersion: 1, timestamp: new Date().toISOString(), stage,
    recording: { id: source.id, sha256: audio.sha256, sampleRate: audio.sampleRate, durationSeconds: audio.durationSeconds },
    chordMusicVersion: require('../package.json').version, revision: revision(),
    referenceEvents: reference
  };
  if (stage !== 'recognition') {
    result.onsets = { toleranceSeconds, referenceTimes: reference.map(({ time }) => time), methods: {} };
    for (const [name, detect] of Object.entries(onsetMethods)) {
      const started = process.hrtime.bigint();
      const attacks = detect(audio);
      result.onsets.methods[name] = {
        attacks, count: attacks.length, processingMilliseconds: round(Number(process.hrtime.bigint() - started) / 1e6, 2),
        score: compareOnsets(reference, attacks)
      };
      console.log(`Onsets / ${name}: ${attacks.length} candidate attacks`);
    }
  }
  const compareRecognitionAlone = stage === 'recognition' || stage === 'both';
  const compareMatrix = stage === 'matrix' || stage === 'both';
  let sharedAnchors;
  if (compareRecognitionAlone) {
    sharedAnchors = reference.length ? reference.map(({ time }) => ({ time }))
      : result.onsets?.methods.production.attacks ?? productionOnsets(audio);
    result.recognition = { anchorSource: reference.length ? 'referenceEvents' : 'production candidates',
      anchors: sharedAnchors.map(({ time }) => time), methods: {} };
  }
  if (compareMatrix) result.combinations = {};
  if (compareRecognitionAlone || compareMatrix) {
    for (const detector of select(recognitionIds)) {
      const prepareStarted = process.hrtime.bigint();
      const recognise = await prepareRecognition(detector, audio);
      const preparationMilliseconds = round(Number(process.hrtime.bigint() - prepareStarted) / 1e6, 2);
      const outcomes = new Map();
      const evaluate = async (anchors) => {
        if (!outcomes.has(anchors)) {
          const started = process.hrtime.bigint();
          const observations = await recognise(anchors);
          outcomes.set(anchors, { name: detector.name, version: detector.version, observations,
            final: finish(observations, [], started), preparationMilliseconds });
        }
        return outcomes.get(anchors);
      };
      if (compareRecognitionAlone) {
        const row = await evaluate(sharedAnchors);
        result.recognition.methods[detector.id] = { ...row,
          score: compareRecognition(reference, row.observations, detector.capabilities) };
      }
      if (compareMatrix) {
        for (const [name, timing] of Object.entries(result.onsets.methods)) {
          const row = await evaluate(timing.attacks);
          result.combinations[name] ??= {};
          result.combinations[name][detector.id] = { ...row,
            score: scoreCombination(reference, row.observations, detector.capabilities, timing.score) };
          console.log(`${name} + ${detector.name}: ${row.observations.length} observations; top chord ${row.final.dominantChord ?? '—'}`);
        }
      }
    }
  }
  const slot = nextRun(source.id);
  fs.mkdirSync(slot.directory);
  const output = path.join(slot.directory, 'stages.json');
  fs.writeFileSync(output, `${JSON.stringify({ id: slot.id, ...result }, null, 2)}\n`, { flag: 'wx' });
  console.log(`Stored ${path.relative(process.cwd(), output)}`);
  return output;
}

if (require.main === module) {
  const [, , id, stage, extra] = process.argv;
  if (!/^sound\d+$/.test(id ?? '') || extra !== undefined) {
    console.error('Usage: node sound-tests/stages.js sound003 [onsets|recognition|matrix|both]');
    process.exitCode = 1;
  } else {
    runStages(id, stage).catch((error) => {
      console.error(`Stage test failed: ${error.message}`);
      process.exitCode = 1;
    });
  }
}

module.exports = { runStages, compareOnsets, compareRecognition, readReference, scoreCombination };
