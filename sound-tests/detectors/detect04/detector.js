'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { CE, finish, round } = require('../../common/analysis');
const version = require('../../../package.json').devDependencies['@spotify/basic-pitch'];
const modelRate = 22050;

function resample(audio) {
  if (audio.sampleRate === modelRate) return audio.samples;
  const ratio = audio.sampleRate / modelRate;
  const output = new Float32Array(Math.floor(audio.samples.length / ratio));
  for (let i = 0; i < output.length; i += 1) {
    const start = i * ratio;
    const end = (i + 1) * ratio;
    let sum = 0;
    for (let j = Math.floor(start); j < end && j < audio.samples.length; j += 1) {
      sum += audio.samples[j] * (Math.min(end, j + 1) - Math.max(start, j));
    }
    output[i] = sum / ratio;
  }
  return output;
}

async function loadModel() {
  const entry = require.resolve('@spotify/basic-pitch');
  const tf = createRequire(entry)('@tensorflow/tfjs');
  const directory = path.resolve(path.dirname(entry), '../model');
  const model = JSON.parse(fs.readFileSync(path.join(directory, 'model.json'), 'utf8'));
  const manifest = model.weightsManifest;
  const data = Buffer.concat(manifest.flatMap(({ paths }) => paths.map((file) => fs.readFileSync(path.join(directory, file)))));
  return tf.loadGraphModel(tf.io.fromMemory({
    modelTopology: model.modelTopology,
    weightSpecs: manifest.flatMap(({ weights }) => weights),
    weightData: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  }));
}

module.exports = {
  id: 'detect04', name: 'Basic Pitch', version,
  capabilities: ['notes', 'note timing'], modes: ['offline'],
  async analyse(audio) {
    const started = process.hrtime.bigint();
    const { BasicPitch, outputToNotesPoly, noteFramesToTime } = require('@spotify/basic-pitch');
    const model = await loadModel();
    const frames = [];
    const onsets = [];
    try {
      const detector = new BasicPitch(Promise.resolve(model));
      await detector.evaluateModel(resample(audio), (frameBatch, onsetBatch) => {
        frames.push(...frameBatch);
        onsets.push(...onsetBatch);
      }, () => {});
    } finally {
      model.dispose();
    }
    const events = noteFramesToTime(outputToNotesPoly(frames, onsets))
      .filter(({ startTimeSeconds }) => startTimeSeconds >= 0 && startTimeSeconds < audio.durationSeconds)
      .sort((a, b) => a.startTimeSeconds - b.startTimeSeconds)
      .map(({ startTimeSeconds, durationSeconds, pitchMidi, amplitude }) => ({
        time: round(startTimeSeconds), type: 'note-on', midi: pitchMidi,
        note: `${CE.NOTE_NAMES[pitchMidi % 12]}${Math.floor(pitchMidi / 12) - 1}`,
        durationSeconds: round(Math.min(durationSeconds, audio.durationSeconds - startTimeSeconds)),
        amplitude: round(amplitude)
      }));
    const observations = events.map(({ time, note, midi, amplitude }) =>
      ({ time, notes: [note], candidates: [{ midi, score: amplitude }] }));
    return { observations, events, final: finish(observations, events, started), raw: { modelRate } };
  }
};
