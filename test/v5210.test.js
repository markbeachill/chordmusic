'use strict';
// 5.21.0: Back up everything (songs, setlists, practice, settings) on the web, last backed up and a
// reminder, one backup with My Practice, Back up this song, ⋯ delete, restore removals to Recently deleted
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../src/song-ui');
const webSongs = require('../src/web-songs');
const aiBundle = require('../src/ai-bundle');
const songFiles = require('../src/song-files');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const DAY = 24 * 60 * 60 * 1000;

test('when you last backed up, in words, and when to remind you', () => {
  const now = Date.UTC(2026, 11, 8);
  assert.equal(ui.backupAgo(0, now), '');
  assert.equal(ui.backupAgo(now - 1000, now), 'today');
  assert.equal(ui.backupAgo(now - DAY, now), 'yesterday');
  assert.equal(ui.backupAgo(now - 5 * DAY, now), '5 days ago');
  assert.equal(ui.backupAgo(now - 21 * DAY, now), '3 weeks ago');
  assert.equal(ui.backupAgo(now - 90 * DAY, now), '3 months ago');
  const base = { now, firstSeen: now - 100 * DAY };
  assert.equal(ui.backupDue({ ...base, last: now - 40 * DAY, lastChange: now - 2 * DAY }), true, 'changed since, a month ago');
  assert.equal(ui.backupDue({ ...base, last: now - 40 * DAY, lastChange: now - 41 * DAY }), false, 'nothing changed since');
  assert.equal(ui.backupDue({ ...base, last: now - 10 * DAY, lastChange: now - DAY }), false, 'backed up recently');
  assert.equal(ui.backupDue({ ...base, last: 0, lastChange: now - DAY }), true, 'never backed up, here a long time');
  assert.equal(ui.backupDue({ now, firstSeen: now - 3 * DAY, last: 0, lastChange: now - DAY }), false, 'new here');
  assert.equal(ui.backupDue({ ...base, last: now - 40 * DAY, lastChange: now - DAY, putOff: now - 5 * DAY }), false, 'Not now: put off a month');
  assert.equal(ui.backupDue({ ...base, last: now - 80 * DAY, lastChange: now - DAY, putOff: now - 35 * DAY }), true);
  assert.equal(ui.backupContents({ songs: [1, 2], setlists: [1], practice: {}, settings: {} }), '2 songs, 1 setlist, practice and settings');
  assert.equal(ui.backupContents({ songs: [1] }), '1 song');
});

test('a Back up everything file is still a songs file the desktop app reads', () => {
  const data = webSongs.buildWebSongs([{ title: 'A Song', text: '[C]la' }]);
  Object.assign(data, { setlists: [{ name: 'Gig', text: 'A Song\n' }], practice: { version: 2 }, settings: { theme: 'dark' } });
  const back = webSongs.readWebSongs(JSON.stringify(data));
  assert.ok(back.ok);
  assert.deepEqual(back.songs.map((s) => s.title), ['A Song']);
  assert.ok(webSongs.readWebSongs(JSON.stringify({ ...data, songs: [] })).ok, 'a backup with no songs (only setlists or practice) reads too');
});

test('Back up this song: its zip comes back with its details, notes and plan', async () => {
  const bytes = aiBundle.zip({ title: 'Kept Song', text: '--START MUSIC--\n[C]la\n--END MUSIC--\n', settings: { song: { artist: 'Me', key: 'C' } }, notes: 'my notes', plan: 'practise slowly' });
  const got = await songFiles.songsFromFiles([{ name: 'Kept Song (backup).zip', bytes }]);
  assert.equal(got.songs.length, 1);
  const s = got.songs[0];
  assert.equal(s.title, 'Kept Song');
  assert.equal(s.settings.song.artist, 'Me');
  assert.match(s.notes, /my notes/);
  assert.match(s.practicePlan, /practise slowly/);
});

test('the web player: one backup button, restore choices, reminder, ⋯ delete and Back up this song', () => {
  const web = read('web/app.html');
  assert.match(web, /id="backupBtn"[^>]*>Back up everything</);
  assert.match(web, /id="appBackup"[^>]*>Back up everything</);
  assert.doesNotMatch(web, /Back up all songs/);
  assert.match(web, /id="backupWhen"/);
  assert.match(web, /id="backupNudge"/);
  for (const id of ['updateSetlists', 'updatePractice', 'updateSettings']) assert.match(web, new RegExp(`id="${id}"`));
  assert.match(web, /window\.ukemusicFullBackup = backUpEverything/);
  assert.match(web, /data\.setlists = setlists\.map/);
  assert.match(web, /data-dl="backup"/);
  assert.match(web, /id="songMoreDelete"/);
  assert.match(web, /\$\('songMoreDelete'\)\.addEventListener\('click'[\s\S]{0,200}deleteSong\(song\)/);
  const go = web.slice(web.indexOf("$('updateGo').addEventListener"), web.indexOf('function restoreExtras'));
  assert.ok(go.indexOf('binKeep(') > -1 && go.indexOf('binKeep(') < go.indexOf('store.remove('), 'songs a backup leaves out go to Recently deleted');
  assert.match(web, /PPx\.merge\(mine, extras\.practice\)/, 'practice is merged, not swapped');
});

test('My Practice keeps one backup: the full file on the web, the old one on the desktop', () => {
  for (const f of ['web/pr_js.js', 'index.html']) {
    const code = read(f);
    assert.match(code, /if \(window\.ukemusicFullBackup\) \{ window\.ukemusicFullBackup\(\); return; \}/, f);
    assert.match(code, /backup\.format === 'ukemusic-web-songs' && backup\.practice/, f);
    assert.match(code, /window\.ukemusicPracticeData = \{/, f);
  }
});

test('5.21.0: version, release notes, handover and guides', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.21.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.21.0');
  assert.equal(lock.packages[''].version, '5.21.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.21\.0 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.21\.0 \| 2026-12-08 \|.*test\/v5210\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5210\.test\.js/);
  assert.match(read('docs/user-guide-phone.md'), /Back up this song/);
  assert.doesNotMatch(read('docs/user-guide-phone.md'), /the backup holds songs only/);
});
