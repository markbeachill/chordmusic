'use strict';

const { finish, round } = require('../../common/analysis');
const version = require('../../../package.json').devDependencies['@markusstrasser/pitchplease'];
const model = 'fast';

async function pitchFrames(audio) {
  const { analyze } = await import('@markusstrasser/pitchplease');
  return analyze(audio.samples, audio.sampleRate, { model });
}

module.exports = {
  id: 'detect02', name: 'PitchPlease', version,
  capabilities: ['onsets', 'notes', 'chords'], modes: ['offline'],
  async analyse(audio) {
    const started = process.hrtime.bigint();
    const observations = [];
    const events = [];
    let active = new Set();
    for (const frame of await pitchFrames(audio)) {
      if (frame.time < 0 || frame.time > audio.durationSeconds) continue;
      const time = round(frame.time);
      const notes = frame.notes.map((note) => note.name);
      if (notes.length) {
        observations.push({ time, notes, chord: frame.chord?.full ?? null,
          candidates: frame.notes.map(({ midi, prob }) => ({ midi, score: round(prob) })) });
      }
      const newNotes = notes.filter((note) => !active.has(note));
      if (newNotes.length) events.push({ time, type: 'note-on', notes: newNotes });
      active = new Set(notes);
    }
    return { observations, events, final: finish(observations, events, started), raw: { model } };
  },
  pitchFrames
};
