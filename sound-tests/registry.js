'use strict';

const detectors = [
  require('./detectors/detect01/detector'),
  require('./detectors/detect02/detector'),
  require('./detectors/detect03/detector'),
  require('./detectors/detect04/detector'),
  require('./detectors/detect05/detector'),
  require('./detectors/detect06/detector'),
  require('./detectors/detect07/detector')
].map((detector) => ({ available: true, ...detector }));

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
