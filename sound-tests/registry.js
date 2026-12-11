'use strict';

// 5.63.1: the outside libraries are development dependencies. Where they aren't installed (the Linux tests
// and the website build install only what the app needs), a detector that needs one is listed as unavailable.
const needs = {
  detect02: '@markusstrasser/pitchplease', detect03: '@kretoffer/guitar-audio-kit',
  detect04: '@spotify/basic-pitch', detect05: '@markusstrasser/pitchplease'
};
const installed = (name) => { try { require.resolve(`${name}/package.json`); return true; } catch (_) { return false; } };
const detectors = ['detect01', 'detect02', 'detect03', 'detect04', 'detect05', 'detect06', 'detect07'].map((id) => {
  const library = needs[id];
  if (library && !installed(library)) {
    return { id, name: { detect02: 'PitchPlease', detect03: 'Guitar Audio Kit', detect04: 'Basic Pitch', detect05: 'Flux Neural' }[id],
      available: false, unavailableReason: `${library} is not installed (npm install)`, modes: [] };
  }
  return { available: true, ...require(`./detectors/${id}/detector`) };
});

function select(ids, mode = 'offline') {
  const wanted = ids?.length ? ids : detectors.filter((item) => item.available && item.modes.includes(mode)).map((item) => item.id);
  return wanted.map((id) => {
    const detector = detectors.find((item) => item.id === id);
    if (!detector) throw new Error(`Unknown detector ${id}`);
    if (!detector.available) throw new Error(`${id} is unavailable: ${detector.unavailableReason}`);
    return detector;
  });
}

module.exports = { detectors, select };
