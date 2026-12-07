const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const songs = require('../src/song-library');
const { sourcePath, listPublicSongs, copyPublicSongs } = require('../src/public-songs');
const { setupFor } = require('../src/editions');
const root = path.join(__dirname, '..', sourcePath);
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('the starter library ships only shareable charts and copies them without overwriting', () => {
  const list = listPublicSongs(root);
  assert.ok(list.length >= 16);
  const packaged = require('../electron-builder.config').extraResources.find((r) => r.to === sourcePath);
  assert.deepEqual([...new Set(packaged.filter.map((entry) => entry.split('/')[0]))],
    list.map((entry) => path.basename(entry.folder)));
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'chordmusic-public-'));
  try {
    const chosen = list.find((s) => s.title === 'Danny Boy');
    assert.deepEqual(copyPublicSongs(root, target, chosen.title).added, [chosen.title]);
    const saved = songs.listSongs(target)[0];
    const input = songs.readSong(chosen.folder), output = songs.readSong(saved.folder);
    for (const field of ['content', 'notes', 'settings', 'practicePlan']) assert.deepEqual(output[field], input[field]);
    const result = copyPublicSongs(root, target);
    assert.equal(result.added.length, list.length - 1);
    assert.deepEqual(result.skipped, [chosen.title]);
    assert.throws(() => copyPublicSongs(root, target, '../missing'), /No matching public-domain songs/);
  } finally { fs.rmSync(target, { recursive: true, force: true }); }
});

test('first launch asks for a concrete instrument and edition links keep a returning choice until accepted', () => {
  for (const instrument of ['soprano', 'lowg', 'baritone']) {
    assert.equal(setupFor('ukulele', instrument).defaultInstrument, instrument);
  }
  const desktop = read('index.html'), web = read('web/app.html');
  assert.doesNotMatch(desktop, /name="firstInstrument" value="both"/);
  assert.match(desktop, /await openPublicLibrary\(\)/);
  assert.match(web, /editionUse[\s\S]*?setEdition\(suggestedEdition, preferred\)/);
  assert.match(web, /const storageKey = \(key\) => U\.project\.appId \+ "\." \+ key;/);   // 5.17: every key, not just the setup ones
  assert.match(web, /indexedDB.open\('ukemusic', 1\)/);
});

test('guitar tablature converted for ukulele names the original instrument and keeps pitch warnings', () => {
  const { transposeIR } = require('../src/transpose');
  const raw = [{ type: 'tab', content: 'e|----|\nB|----|\nG|----|\nD|----|\nA|----|\nE|0---|' }];
  const [view] = transposeIR(raw, 0, { instrument: 'soprano' });
  assert.match(view.warnings[0], /written for guitar.*shown for Ukulele/);
  assert.match(view.warnings.join(' '), /moved by an octave/);
  assert.equal(transposeIR(raw, 0, { instrument: 'guitar' })[0].warnings, undefined);
});
