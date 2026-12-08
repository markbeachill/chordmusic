'use strict';
// 5.20.0: deleted songs are easy to get back (web Recently deleted and Undo; desktop archive found from the top)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ui = require('../src/song-ui');
const publicSongs = require('../src/public-songs');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const DAY = 24 * 60 * 60 * 1000;

test('Recently deleted keeps a copy for 30 days, one per song, newest first', () => {
  const now = Date.UTC(2026, 11, 8);
  const song = { id: 'a', title: 'A song', text: 'x' };
  let bin = ui.binAdd([], song, { prefs: { capo: 2 } }, now - 2 * DAY);
  song.text = 'changed after';
  assert.equal(bin[0].song.text, 'x', 'a copy, not the live song');
  bin = ui.binAdd(bin, { id: 'b', title: 'B' }, {}, now);
  assert.deepEqual(bin.map((e) => e.song.id), ['b', 'a']);
  bin = ui.binAdd(bin, { id: 'a', title: 'A song', text: 'y' }, {}, now);
  assert.deepEqual(bin.map((e) => e.song.id), ['a', 'b'], 'deleted again: one entry');
  assert.equal(ui.binPurge(bin, now + 31 * DAY).length, 0, 'gone after 30 days');
  assert.equal(ui.binPurge([...bin, null, { song: {} }], now).length, 2, 'broken entries dropped');
  const { entry, list } = ui.binTake(bin, bin[1].key);
  assert.equal(entry.song.id, 'b');
  assert.deepEqual(list.map((e) => e.song.id), ['a']);
  assert.deepEqual(ui.binWhen({ deletedAt: now - 3 * DAY }, now), { ago: '3 days ago', left: 27 });
  assert.equal(ui.binWhen({ deletedAt: now }, now).ago, 'today');
});

test('the web player keeps a deleted song, offers Undo, and lists Recently deleted below the songs', () => {
  const web = read('web/app.html');
  assert.ok(web.indexOf('id="binWrap"') > web.indexOf('id="songList"'));
  const del = web.slice(web.indexOf("$('editDelete').addEventListener"), web.indexOf('// leaving the page'));
  assert.ok(del.indexOf('binKeep(') > -1 && del.indexOf('binKeep(') < del.indexOf('store.remove('), 'kept before it is removed');
  assert.match(del, /action: 'Undo', onAction: \(\) => binRestore\(entry\.key\)/);
  assert.match(web, /function toast\(text, \{ action = '', onAction = null \} = \{\}\)/);
  assert.match(web, /cloudConf\.deleted = cloudConf\.deleted\.filter/, 'bringing back calls off a deletion not yet synced');
  assert.match(ui.deletionInfo({ title: 'A' }, false).note, /Recently deleted/);
  assert.doesNotMatch(ui.deletionInfo({ title: 'A' }, false).note, /no local trash/);
});

test('the desktop app shows the archive from the top and the Library screen, and the old bin button is gone', () => {
  const desktop = read('index.html');
  assert.match(desktop, /id="libArchivedCount"/);
  assert.match(desktop, /id="libScreenArchived"/);
  assert.match(desktop, /libScreenArchived'\)\.addEventListener\('click', \(\) => \{ libraryScreen\.close\(\); showArchive\(\); \}\)/);
  assert.match(desktop, /Find it later in Archived songs/);
  assert.doesNotMatch(desktop, /function deleteSongButton|\.lib-delete/);
});

test('an archived or deleted public-domain song is not put back by an update', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v5200-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'bundled'), copy = path.join(dir, 'copy');
  const song = (name) => {
    fs.mkdirSync(path.join(root, name), { recursive: true });
    fs.writeFileSync(path.join(root, name, `${name}-song.txt`), `--START MUSIC--\n[C]${name}\n--END MUSIC--\n`);
    fs.writeFileSync(path.join(root, name, 'song.ini'), '[song]\nlicence = public-domain\n');
  };
  song('Alpha'); song('Beta'); song('Gamma');
  assert.deepEqual(publicSongs.refreshPublicSongs(root, copy, '5.19.0').added.sort(), ['Alpha', 'Beta', 'Gamma']);
  fs.mkdirSync(path.join(copy, 'Archived songs'));
  fs.renameSync(path.join(copy, 'Alpha'), path.join(copy, 'Archived songs', 'Alpha'));   // archived
  fs.rmSync(path.join(copy, 'Beta'), { recursive: true });                                 // deleted for good
  song('Delta');
  const next = publicSongs.refreshPublicSongs(root, copy, '5.20.0');
  assert.deepEqual(next.added, ['Delta']);
  assert.deepEqual(next.putAway.sort(), ['Alpha', 'Beta']);
  assert.ok(!fs.existsSync(path.join(copy, 'Alpha')) && !fs.existsSync(path.join(copy, 'Beta')));
  const again = publicSongs.refreshPublicSongs(root, copy, '5.21.0');
  assert.deepEqual(again.added, [], 'still away at the next update');
  // brought back by hand: updated as usual again
  fs.renameSync(path.join(copy, 'Archived songs', 'Alpha'), path.join(copy, 'Alpha'));
  assert.ok(!publicSongs.refreshPublicSongs(root, copy, '5.22.0').putAway.includes('Alpha'));
});

test('5.20.0: version, release notes, handover and guides', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.20.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.20.0');
  assert.equal(lock.packages[''].version, '5.20.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.20\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.20\.0 \| 2026-12-08 \|.*test\/v5200\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5200\.test\.js/);
  assert.match(read('docs/user-guide-phone.md'), /Recently deleted/);
  assert.match(read('docs/user-guide.md'), /Library → Archived songs…/);
});
