'use strict';

function validateResult(result) {
  for (const key of ['schemaVersion', 'detector', 'recording', 'run', 'observations', 'events', 'final']) {
    if (result[key] === undefined) throw new Error(`Result is missing ${key}`);
  }
  if (!Array.isArray(result.observations) || !Array.isArray(result.events)) throw new Error('Observations and events must be arrays');
  for (const item of [...result.observations, ...result.events]) {
    if (!Number.isFinite(item.time) || item.time < 0) throw new Error('Every observation and event needs a non-negative time');
  }
  return result;
}

module.exports = { validateResult };
