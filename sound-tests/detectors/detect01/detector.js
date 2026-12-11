'use strict';

const { CE, productionOnsets, soundWindow, round, finish, chordFromChroma } = require('../../common/analysis');

module.exports = {
  id: 'detect01',
  name: 'ChordMusic production baseline',
  version: require('../../../package.json').version,
  capabilities: ['onsets', 'notes', 'chords'],
  modes: ['offline', 'simulated-live'],
  analyse(audio, context) {
    const started = process.hrtime.bigint();
    const onsets = context.onsets ?? productionOnsets(audio);
    const expected = context.recording.expected?.chords || [];
    const observations = [];
    const events = [];
    for (const onset of onsets) {
      const samples = soundWindow(audio, onset.time);
      if (!samples) continue;
      const mags = CE.spectrumOf(samples);
      const chroma = CE.chromaOf(mags, audio.sampleRate);
      const open = chordFromChroma(chroma);
      const aware = expected.length ? chordFromChroma(chroma, expected, { minScore: 0.6, margin: 0 }) : null;
      observations.push({
        time: round(onset.time), notes: CE.notesHeard(chroma), ...open,
        exerciseAwareChord: aware?.chord || null,
        chroma: chroma.map((value) => round(value))
      });
      events.push({ time: round(onset.time), type: 'onset', peak: round(onset.peak), flux: round(onset.flux || 0), decay: onset.decay === null ? null : round(onset.decay) });
    }
    return {
      observations, events,
      final: {
        ...finish(observations, events, started),
        exerciseAwareChordCounts: expected.length
          ? observations.reduce((counts, item) => { if (item.exerciseAwareChord) counts[item.exerciseAwareChord] = (counts[item.exerciseAwareChord] || 0) + 1; return counts; }, {})
          : null
      },
      raw: { onsetSettings: { source: 'src/strum-ear.js', flux: require('../../../src/strum-ear').STRUM_FLUX }, chordSource: 'src/chord-ear.js' }
    };
  }
};
