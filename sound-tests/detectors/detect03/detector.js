'use strict';

const { fluxOnsets, soundWindow, finish, round } = require('../../common/analysis');
const libraryVersion = require('@kretoffer/guitar-audio-kit/package.json').version;
const fftSize = 8192;

module.exports = {
  id: 'detect03', name: 'Guitar Audio Kit', version: `1.0.1 (library ${libraryVersion})`,
  capabilities: ['notes', 'chords'], modes: ['offline', 'simulated-live'],
  async analyse(audio, { onsets = fluxOnsets(audio) } = {}) {
    const started = process.hrtime.bigint();
    const { MultiPitchDetector, ChordDetector } = await import('@kretoffer/guitar-audio-kit');
    const buffer = new Float32Array(fftSize);
    const pitches = new MultiPitchDetector({
      getFftSize: () => fftSize,
      getSampleRate: () => audio.sampleRate,
      getTimeDomainData: () => buffer
    });
    const chords = new ChordDetector();
    const observations = [];
    const events = [];
    for (const onset of onsets) {
      const window = soundWindow(audio, onset.time, { size: fftSize });
      if (!window) continue;
      buffer.fill(0);
      buffer.set(window);
      const detected = pitches.detect();
      const time = round(onset.time);
      const notes = [...new Set(detected.map(({ noteName }) => noteName))];
      observations.push({ time, notes, chord: chords.detect(detected), candidates: detected });
      events.push({ time, type: 'flux-onset', flux: round(onset.flux) });
    }
    return { observations, events, final: finish(observations, events, started),
      raw: { onsetSource: 'ChordMusic FluxTracker; library supplies pitch and chord recognition', fftSize } };
  }
};
