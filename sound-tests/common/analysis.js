'use strict';

const CE = require('../../src/chord-ear');
const PE = require('../../src/pick-ear');
const SE = require('../../src/strum-ear');

function productionOnsets(audio, { useFlux = true } = {}) {
  const tracker = SE.onsetTracker({
    sampleRate: audio.sampleRate,
    hop: 128,
    flux: useFlux ? PE.fluxTracker({ sampleRate: audio.sampleRate, ...SE.STRUM_FLUX }) : null
  });
  const out = [];
  for (let at = 0; at < audio.samples.length; at += 128) {
    out.push(...tracker.push(audio.samples.subarray(at, Math.min(at + 128, audio.samples.length)), at / audio.sampleRate));
  }
  return out;
}

function fluxOnsets(audio) {
  const tracker = PE.fluxTracker({ sampleRate: audio.sampleRate, ...SE.STRUM_FLUX });
  const out = [];
  for (let at = 0; at < audio.samples.length; at += 128) {
    out.push(...tracker.push(audio.samples.subarray(at, Math.min(at + 128, audio.samples.length)), at / audio.sampleRate));
  }
  return out;
}

function soundWindow(audio, time, { delay = 0.025, size = 8192 } = {}) {
  const start = Math.max(0, Math.round((time + delay) * audio.sampleRate));
  const end = Math.min(audio.samples.length, start + size);
  if (end - start < 256) return null;
  return audio.samples.slice(start, end);
}

// 5.63.1: the chord check as the app makes it (web/pr_js.js, prRhythmListen's chord on beat 1): the browser's
// AnalyserNode (fftSize 8192, smoothingTimeConstant 0, a Blackman window) read 200 ms after the stroke began,
// so it holds the 8192 samples before that moment. Only the window is the browser's; the rest is src/chord-ear.js.
const APP_CHORD_DELAY = 0.2;
const APP_FFT_SIZE = 8192;
function appWindow(audio, time) {
  const end = Math.min(audio.samples.length, Math.round((time + APP_CHORD_DELAY) * audio.sampleRate));
  const start = end - APP_FFT_SIZE;
  if (start < 0) return null;
  return audio.samples.slice(start, end);
}
function appSpectrum(samples) {
  const n = samples.length;
  const re = new Float64Array(n); const im = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const x = i / n;   // the Web Audio specification's Blackman window (alpha 0.16)
    re[i] = samples[i] * (0.42 - 0.5 * Math.cos(2 * Math.PI * x) + 0.08 * Math.cos(4 * Math.PI * x));
  }
  CE.fft(re, im);
  const mags = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k += 1) mags[k] = Math.hypot(re[k], im[k]) / n;
  return mags;
}

function round(value, places = 4) {
  return Number(Number(value).toFixed(places));
}

function nameCounts(observations, key) {
  const counts = {};
  for (const item of observations) {
    const values = Array.isArray(item[key]) ? item[key] : [item[key]];
    for (const value of values) if (value) counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function mostCommon(counts) {
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || null;
}

function finish(observations, events, started) {
  const chordCounts = nameCounts(observations, 'chord');
  const noteCounts = nameCounts(observations, 'notes');
  const gaps = events.slice(1).map((event, i) => event.time - events[i].time).sort((a, b) => a - b);
  return {
    observationCount: observations.length,
    eventCount: events.length,
    dominantChord: mostCommon(chordCounts),
    chordCounts,
    noteCounts,
    medianEventGapSeconds: gaps.length ? round(gaps[Math.floor(gaps.length / 2)]) : null,
    processingMilliseconds: round(Number(process.hrtime.bigint() - started) / 1e6, 2)
  };
}

function chordFromChroma(chroma, names = CE.TEST_CHORDS, options) {
  const heard = CE.identify(chroma, names, options);
  return { chord: heard.name, chordGuess: heard.guess || null, confidence: round(heard.score || 0), sure: heard.sure };
}

module.exports = { CE, APP_CHORD_DELAY, APP_FFT_SIZE, appWindow, appSpectrum, productionOnsets, fluxOnsets, soundWindow, round, finish, chordFromChroma };
