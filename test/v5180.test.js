// 5.18.0: the Songbook's "Open ChordMusic" button opens the web player with a song:
// app/#import=<the song's ZIP on the Songbook site>. Only the Songbook's own ZIPs are taken.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { songbookZipUrl } = require('../src/song-files');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); } catch (error) { console.error(`✗ ${name}`); throw error; }
}

const ZIP = 'https://markbeachill.github.io/chordmusic-songs/songs/on-top-of-old-smoky-strummer/on-top-of-old-smoky-strummer.zip';

test('a Songbook ZIP address is taken, plain or encoded', () => {
  assert.strictEqual(songbookZipUrl('#import=' + ZIP), ZIP);
  assert.strictEqual(songbookZipUrl('#import=' + encodeURIComponent(ZIP)), ZIP);
});

test('any other address is refused', () => {
  const bad = [
    '', '#song=amazing-grace', '#import=', '#import=%E0%A4%A',
    'http://markbeachill.github.io/chordmusic-songs/songs/a/a.zip',
    'https://example.com/chordmusic-songs/songs/a/a.zip',
    'https://markbeachill.github.io.evil.com/chordmusic-songs/songs/a/a.zip',
    'https://markbeachill.github.io/other/songs/a/a.zip',
    'https://markbeachill.github.io/chordmusic-songs/songs/a/b.zip',
    'https://markbeachill.github.io/chordmusic-songs/songs/a/a.html',
    'https://markbeachill.github.io/chordmusic-songs/songs/../a/a.zip',
    'https://markbeachill.github.io/chordmusic-songs/songs/a/a.zip?x=1',
    'https://markbeachill.github.io@evil.com/chordmusic-songs/songs/a/a.zip'
  ];
  for (const url of bad) assert.strictEqual(songbookZipUrl(url.startsWith('#') || url === '' ? url : '#import=' + url), null, url);
});

test('the web player opens the link, then clears it from the address', () => {
  const html = read('web/app.html');
  assert.match(html, /songbookZipUrl\(h\)/);
  assert.match(html, /openFromSongbook\(songbookUrl\)/);
  assert.match(html, /fetch\(url, \{ credentials: 'omit' \}\)/);
  assert.match(html, /replaceState\(null, '', location\.pathname \+ location\.search\)[\s\S]{0,80}openFromSongbook/);
});

test('5.18.0: version, release notes and handover', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.18.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.18.0');
  assert.equal(lock.packages[''].version, '5.18.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.18\.0 · .+\n\*7 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.18\.0 \| 2026-12-07 \|.*test\/v5180\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5180\.test\.js/);
});
