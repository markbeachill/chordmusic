'use strict';

const { CE, fluxOnsets, soundWindow, round, finish, chordFromChroma } = require('../../common/analysis');

function amplitudeAt(samples, sampleRate, hz) {
  let re = 0; let im = 0; let weight = 0;
  const step = (2 * Math.PI * hz) / sampleRate;
  for (let i = 0; i < samples.length; i += 1) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, samples.length - 1));
    re += samples[i] * window * Math.cos(step * i);
    im -= samples[i] * window * Math.sin(step * i);
    weight += window;
  }
  return Math.hypot(re, im) / Math.max(1, weight);
}

function semitoneChroma(samples, sampleRate) {
  const chroma = new Array(12).fill(0);
  for (let midi = 38; midi <= 82; midi += 1) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const fundamental = amplitudeAt(samples, sampleRate, hz);
    const second = amplitudeAt(samples, sampleRate, hz * 2);
    const value = fundamental + second * 0.35;
    const pc = ((midi % 12) + 12) % 12;
    chroma[pc] += value / (1 + Math.max(0, midi - 50) * 0.015);
  }
  const top = Math.max(...chroma, 1e-12);
  return chroma.map((value) => value / top);
}

module.exports = {
  id: 'detect07', name: 'Flux Chroma', version: '1.0.0',
  capabilities: ['onsets', 'chords'], modes: ['offline', 'simulated-live'],
  analyse(audio, { onsets = fluxOnsets(audio), windowOptions = { size: 4096 } } = {}) {
    const started = process.hrtime.bigint();
    const observations = [];
    const events = [];
    for (const onset of onsets) {
      const samples = soundWindow(audio, onset.time, windowOptions);
      if (!samples) continue;
      const chroma = semitoneChroma(samples, audio.sampleRate);
      observations.push({ time: round(onset.time), ...chordFromChroma(chroma, CE.TEST_CHORDS, { minScore: 0.68, margin: 0.03 }), chroma: chroma.map((v) => round(v)) });
      events.push({ time: round(onset.time), type: 'flux-onset', flux: round(onset.flux), peak: round(onset.peak) });
    }
    return { observations, events, final: finish(observations, events, started), raw: { method: 'direct semitone filter bank with second-partial support', onsetSource: 'src/pick-ear.js fluxTracker' } };
  },
  semitoneChroma
};
