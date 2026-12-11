'use strict';

const { fluxOnsets, finish, round } = require('../../common/analysis');
const { pitchFrames, version } = require('../detect02/detector');

module.exports = {
  id: 'detect05', name: 'Flux Neural', version: `1.0.0 (PitchPlease ${version})`,
  capabilities: ['onsets', 'notes', 'chords'], modes: ['offline'],
  async analyse(audio, { onsets = fluxOnsets(audio), preparedFrames } = {}) {
    const started = process.hrtime.bigint();
    const frames = preparedFrames ?? await pitchFrames(audio);
    const observations = [];
    const events = [];
    let firstFrame = 0;
    for (const onset of onsets) {
      const time = round(onset.time);
      while (firstFrame < frames.length && frames[firstFrame].time < onset.time + 0.025) firstFrame++;
      // Look at one frame after the strings have started to ring.
      const frame = frames[firstFrame];
      const heard = frame && frame.time <= onset.time + 0.075 ? frame : null;
      observations.push({
        time, pitchFrameTime: heard ? round(heard.time) : null,
        notes: heard?.notes.map((note) => note.name) ?? [],
        chord: heard?.chord && heard.notes.length >= 3 ? heard.chord.full : null
      });
      events.push({ time, type: 'flux-onset', flux: round(onset.flux) });
    }
    return { observations, events, final: finish(observations, events, started),
      raw: { onsetSource: 'ChordMusic FluxTracker', pitchSource: 'PitchPlease fast model' } };
  }
};
