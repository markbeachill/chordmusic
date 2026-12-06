const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { editionFor, setupFor } = require('../src/editions');
const { text, zipPrompt, files, instrumentLabel } = require('../src/ai-bundle');
const { instrumentWarning } = require('../src/ai-review');
const parse = require('../src/parser');
const { buildSchedule } = require('../src/playback-schedule');
const { loadChordLibrary } = require('../src/chord-library');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

test('old preferences infer an edition and Both keeps the chosen instrument', () => {
  assert.equal(editionFor('', 'guitar'), 'guitar');
  assert.equal(editionFor('', 'baritone'), 'ukulele');
  assert.equal(editionFor('both', 'guitar'), 'both');
  assert.equal(setupFor('both', 'lowg').defaultInstrument, 'lowg');
  assert.equal(setupFor('guitar', 'baritone').defaultInstrument, 'guitar');
  assert.equal(setupFor('ukulele', 'guitar').defaultInstrument, 'soprano');
  assert.equal(setupFor('ukulele', 'baritone').defaultInstrument, 'baritone');
});

test('AI requests use the playing arrangement and keep the original saved settings', () => {
  const song = {
    title: 'Morning Trial', text: '--START MUSIC--\n[C:2] [G:2]\n--END MUSIC--',
    settings: { song: { instrument: 'soprano', capo: 0 } }, notes: 'Keep this note',
    arrangement: { instrument: 'guitar', capo: 2, soundingKey: 'D', deviceOnly: true }
  };
  for (const request of [text(song), zipPrompt(song)]) {
    assert.match(request, /Instrument: Guitar \(EADGBE\)/);
    assert.match(request, /capo 2; sounding key D/);
    assert.match(request, /saved song settings may differ/);
    assert.match(request, /starts the pattern again on each\n  chord/);
  }
  assert.match(files(song).find((item) => item.name.endsWith('song.ini')).text, /instrument\s*=\s*soprano/);
  assert.equal(song.settings.song.capo, 0);
  assert.match(instrumentLabel('baritone'), /DGBE/);
  assert.match(instrumentLabel('lowg'), /low G/);
  assert.match(instrumentWarning('[song]\ninstrument=soprano', 'guitar'), /you are playing Guitar/);
  assert.equal(instrumentWarning('[song]\ninstrument=guitar', 'guitar'), '');
  assert.match(read('web/app.html'), /function aiSong\(\) \{[\s\S]*?const active = prefs\(\);[\s\S]*?arrangement:/);
});

test('the same split-bar song keeps the same timings when played on guitar and ukulele', () => {
  const ir = parse('--START MUSIC--\n{D-DUD-DU}\n[C:2] [G:2]\n--END MUSIC--');
  const playback = (instrument) => buildSchedule(ir, { instrument, library: loadChordLibrary(null, instrument), tempo: 120, countIn: false });
  const guitar = playback('guitar'), ukulele = playback('soprano');
  assert.deepEqual(guitar.bars.map((bar) => [bar.chord, bar.duration]), ukulele.bars.map((bar) => [bar.chord, bar.duration]));
  assert.deepEqual(guitar.events.map((event) => event.direction), ['down', 'down', 'up', 'down', 'down', 'up']);
  assert.notDeepEqual(guitar.events[0].notes, ukulele.events[0].notes);
});

test('both edition pages use the same player and installer identity stays compatible', () => {
  const pages = read('web/pages.js');
  assert.match(pages, /app\/\?edition=\$\{id\}/);
  assert.match(pages, /href="\.\/#download"/);
  assert.match(read('site/index.html'), /guitar\.html[\s\S]*ukulele\.html/);
  const app = require('../package.json');
  assert.equal(app.build.appId, 'com.ukemusic.app');
  assert.equal(app.build.productName, 'ukemusic');
});
