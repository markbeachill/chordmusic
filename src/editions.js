const { instrument, isInstrument } = require('./instruments');

const { name: BRAND } = require('./project');
const EDITIONS = {
  ukulele: { label: 'Ukulele Edition', starter: 'Amazing Grace' },
  guitar: { label: 'Guitar Edition', starter: 'Danny Boy' },
  both: { label: BRAND, starter: 'Amazing Grace' }
};

function isEdition(id) {
  return Object.hasOwn(EDITIONS, id);
}

function editionFor(saved, defaultInstrument) {
  if (isEdition(saved)) return saved;
  return instrument(defaultInstrument).id === 'guitar' ? 'guitar' : 'ukulele';
}

function setupFor(edition, preferred) {
  const id = isEdition(edition) ? edition : editionFor('', preferred);
  const current = isInstrument(preferred) ? instrument(preferred).id : 'soprano';
  const defaultInstrument = id === 'both' ? current
    : id === 'guitar' ? 'guitar' : current === 'guitar' ? 'soprano' : current;
  return { edition: id, defaultInstrument, ...EDITIONS[id] };
}

module.exports = { BRAND, EDITIONS, isEdition, editionFor, setupFor };
