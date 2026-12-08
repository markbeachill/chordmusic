'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { searchCatalogue, loadCatalogue, loadSongZip, renderResults, SONGBOOK_SITE } = require('../src/songbook');
const { looksLikeChordPro } = require('../src/song-files');
const { chordProToUkemusic, ukemusicToChordPro } = require('../src/chordpro');

const catalogue = { version: 2, songs: [
  { id: 'amazing-grace', title: 'Amazing Grace', by: 'John Newton', alternateTitles: [], arrangements: [
    { id: 'amazing-grace-strummer', label: 'Strummer', chordMusic: 'songs/amazing-grace-strummer/amazing-grace-strummer.zip' },
    { id: 'amazing-grace', label: 'UVA', chordMusic: 'songs/amazing-grace/amazing-grace.zip' }] },
  { id: 'oh-my-darling-clementine', title: 'Oh My Darling, Clementine', by: 'Percy Montrose', alternateTitles: ['Clementine'], arrangements: [
    { id: 'oh-my-darling-clementine', label: 'UVA', chordMusic: 'songs/oh-my-darling-clementine/oh-my-darling-clementine.zip' }] },
  { id: 'bad', title: 'Bad Link', by: 'x', arrangements: [{ id: 'bad', label: 'x', chordMusic: '../../evil.zip' }] }
] };

test('the Songbook search matches titles, other titles and writers, title starts first', () => {
  assert.deepEqual(searchCatalogue(catalogue, 'clementine').map((s) => s.id), ['oh-my-darling-clementine']);
  assert.deepEqual(searchCatalogue(catalogue, 'newton').map((s) => s.id), ['amazing-grace']);
  assert.deepEqual(searchCatalogue(catalogue, 'GRACE amazing').map((s) => s.id), ['amazing-grace']);
  assert.deepEqual(searchCatalogue(catalogue, 'zzz'), []);
  assert.equal(searchCatalogue(catalogue, '', 1).length, 1);
});

test('only Songbook ZIP addresses come out, and the main arrangement is first', () => {
  const [grace] = searchCatalogue(catalogue, 'grace');
  assert.equal(grace.arrangements[0].url, SONGBOOK_SITE + 'songs/amazing-grace-strummer/amazing-grace-strummer.zip');
  assert.equal(searchCatalogue(catalogue, 'bad link').length, 0, 'a song whose ZIP address is not the Songbook\'s is left out');
});

test('loading refuses addresses off the Songbook and reports a refused fetch', async () => {
  await assert.rejects(loadSongZip('https://example.com/a/a.zip', async () => { throw new Error('should not fetch'); }), /not a Songbook song/);
  await assert.rejects(loadSongZip(SONGBOOK_SITE + 'songs/a/a.zip', async () => ({ ok: false, status: 404 })), /404/);
  const zip = await loadSongZip(SONGBOOK_SITE + 'songs/a/a.zip', async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer }));
  assert.equal(zip.name, 'a.zip');
  assert.deepEqual([...zip.bytes], [1, 2]);
  await assert.rejects(loadCatalogue(async () => ({ ok: true, json: async () => ({}) })), /not in the expected form/);
});

test('results are built as text, one Add button for each arrangement', () => {
  const made = [];
  const doc = { createElement: (tag) => { const el = { tag, children: [], listeners: {}, appendChild(c) { this.children.push(c); }, addEventListener(n, f) { this.listeners[n] = f; }, set textContent(v) { this.text = v; this.children = []; }, get textContent() { return this.text; } }; made.push(el); return el; }, createTextNode: (t) => ({ text: t }) };
  const list = { ownerDocument: doc, children: [], appendChild(c) { this.children.push(c); }, set textContent(_v) { this.children = []; } };
  const picked = [];
  renderResults(list, searchCatalogue(catalogue, 'grace'), (url, title) => picked.push([url, title]));
  const buttons = made.filter((el) => el.tag === 'button');
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].text, 'Add: Strummer');
  buttons[0].listeners.click();
  assert.equal(picked[0][1], 'Amazing Grace');
});

test('the app and the website both have the Add from the Songbook option, after the usual ways', () => {
  const web = fs.readFileSync(path.join(__dirname, '..', 'web', 'app.html'), 'utf8');
  const desktop = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(web.indexOf('id="songbookSongBtn"') > web.indexOf('for="updateInput"'));
  assert.ok(desktop.indexOf('id="libSongbook"') > desktop.indexOf('id="libImport"'));
  assert.match(web, /U\.songbook\.loadCatalogue/);
  assert.match(desktop, /songbook\.loadSongZip/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'src', 'preload.js'), 'utf8'), /songbook: require\('\.\/songbook'\)/);
});

const parse = require('../src/parser');
const sched = require('../src/playback-schedule');
const header = require('../src/song-header');
const { songFromText } = require('../src/song-files');
const opts = { useDelimiters: true, rhythmEnabled: true, tablatureEnabled: true };

const sheet = `{title: Pickup Song}
{time: 3/4}
{tempo: 90}
--START MUSIC--
{swing D-DU-UDU}
[N.C.:4]Pick up the {3/4}[G]tune [C]now
[G]Then the [D]chorus
--END MUSIC--
`;
const beats = (text, bpb) => sched.songSlots(parse(text, opts), { beatsPerBar: header.readSongHeader(text).beats || bpb }).slots.reduce((a, s) => a + s.len, 0);

test('a ChordPro copy of a swing song keeps the feel and the pickup beat when brought back', () => {
  const cho = ukemusicToChordPro(parse(sheet, opts), { title: 'Pickup Song', time: '3/4', tempo: 90 });
  assert.ok(looksLikeChordPro(cho));
  assert.doesNotMatch(cho, /Strum:? ?3\/4/i, 'a bar-count marker is not a strum');
  assert.match(cho, /swing/i);
  const back = songFromText('pickup.cho', cho);
  assert.match(back.text, /swing/i);
  assert.equal(back.settings.song.beats_per_bar, 3);
  assert.equal(beats(back.text, back.settings.song.beats_per_bar), beats(sheet, 3), 'the pickup beat comes back, so the bars line up');
});

test('5.19.0: version, release notes, handover and how-to', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.19.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.19.0');
  assert.equal(lock.packages[''].version, '5.19.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.19\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.19\.0 \| 2026-12-08 \|.*test\/v5190\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5190\.test\.js/);
  assert.match(read('docs/how-to/add-songs-from-the-songbook.md'), /Add from the Songbook/);
});
