'use strict';

const { CE, fluxOnsets, soundWindow, round, finish, chordFromChroma } = require('../../common/analysis');

const NAMES = CE.NOTE_NAMES;
function harmonicNotes(samples, sampleRate) {
  const mags = CE.spectrumOf(samples);
  const binHz = sampleRate / (2 * mags.length);
  const candidates = [];
  for (let midi = 38; midi <= 83; midi += 1) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    let score = 0;
    for (let harmonic = 1; harmonic <= 6 && hz * harmonic < 1800; harmonic += 1) {
      const bin = Math.round((hz * harmonic) / binHz);
      let peak = 0;
      for (let k = Math.max(1, bin - 1); k <= Math.min(mags.length - 1, bin + 1); k += 1) peak = Math.max(peak, mags[k]);
      score += peak / Math.sqrt(harmonic);
    }
    candidates.push({ midi, hz, score });
  }
  const top = Math.max(...candidates.map((item) => item.score), 1e-12);
  const selected = candidates.filter((item) => item.score >= top * 0.32).sort((a, b) => b.score - a.score).filter((item, _, kept) => {
    return !kept.some((lower) => lower.midi < item.midi && [2, 3, 4].some((h) => Math.abs(item.hz - lower.hz * h) / item.hz < 0.018));
  }).slice(0, 6);
  const chroma = new Array(12).fill(0);
  for (const item of selected) chroma[((item.midi % 12) + 12) % 12] = Math.max(chroma[((item.midi % 12) + 12) % 12], item.score / top);
  return {
    notes: selected.sort((a, b) => a.midi - b.midi).map((item) => `${NAMES[((item.midi % 12) + 12) % 12]}${Math.floor(item.midi / 12) - 1}`),
    chroma, candidates: selected.map((item) => ({ midi: item.midi, score: round(item.score / top) }))
  };
}

module.exports = {
  id: 'detect06', name: 'Flux Harmonic', version: '1.0.0',
  capabilities: ['onsets', 'notes', 'chords'], modes: ['offline', 'simulated-live'],
  analyse(audio, { onsets = fluxOnsets(audio) } = {}) {
    const started = process.hrtime.bigint();
    const observations = [];
    const events = [];
    for (const onset of onsets) {
      const samples = soundWindow(audio, onset.time);
      if (!samples) continue;
      const heard = harmonicNotes(samples, audio.sampleRate);
      observations.push({ time: round(onset.time), notes: heard.notes, ...chordFromChroma(heard.chroma, CE.TEST_CHORDS, { minScore: 0.65, margin: 0.03 }), chroma: heard.chroma.map((v) => round(v)), candidates: heard.candidates });
      events.push({ time: round(onset.time), type: 'flux-onset', flux: round(onset.flux), peak: round(onset.peak) });
    }
    return { observations, events, final: finish(observations, events, started), raw: { method: 'six-partial harmonic salience', onsetSource: 'src/pick-ear.js fluxTracker' } };
  },
  harmonicNotes
};
