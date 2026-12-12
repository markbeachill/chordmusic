// 5.66.0: the website is organised by what a visitor came to do (Mark chose "Journeys plus paste box"):
// a paste box on the home page that the web player opens (app/#paste), and five journey pages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const home = read('site/index.html');
const app = read('web/app.html');

test('the home page paste box keeps the sheet for the web player and opens app/#paste', () => {
  assert.match(home, /<form class="paste-box" id="pasteForm" action="app\/" method="get">/);
  assert.match(home, /<textarea id="pasteSheet"/);
  assert.match(home, /localStorage\.setItem\('chordmusic-pasted-sheet', text\)/);
  assert.match(home, /location\.href = 'app\/#paste'/);
});

test('the web player opens a pasted sheet through Paste from a website, ready to play', () => {
  assert.match(app, /const PASTE_KEY = 'chordmusic-pasted-sheet';/);
  assert.match(app, /if \(\/\^#paste\$\/i\.test\(h\)\) \{/);
  assert.match(app, /localStorage\.removeItem\(PASTE_KEY\)/);
  assert.match(app, /\$\('pasteSongForm'\)\.requestSubmit\(\)/);
  assert.match(app, /if \(pastedFromSite\) \{ pastedFromSite = false; await closeEditor\(\);/);
});

test('the journeys: the top bar, the four on the home page, and the pages behind them', () => {
  assert.deepEqual(pages.NAV.map((n) => n.label), ['Make a sheet playable', 'Practise a song', 'Print a song', 'Play with others', 'Help']);
  assert.equal(pages.SONGS_PAGE.title, 'Make a sheet playable');
  assert.deepEqual(pages.PAGES.map((p) => p.title), ['Practise a song', 'Print a song', 'Play with others']);
  const practise = pages.PAGES[0].sections().map((s) => s.id);
  for (const id of ['play-along', 'hard-parts', 'learn', 'microphone', 'exercises']) assert.ok(practise.includes(id), id);
  const clubs = pages.PAGES[2].sections().map((s) => s.id);
  assert.deepEqual(clubs, ['gig', 'club-night', 'teaching']);
  for (const id of ['download', 'instrument', 'devices', 'guides', 'questions', 'about', 'problem']) assert.ok(pages.HELP_PAGE.body().includes(`<section id="${id}">`), id);
});

test('the Print page asks which sheet you need, with an example of each', () => {
  const which = pages.PAGES[1].sections().find((s) => s.id === 'which').html();
  for (const need of ["I'm learning it", 'I want to fingerpick it', 'I just want to play it', "I'm playing it at a gig", "We're playing at a club night"]) assert.ok(which.includes(need.replace(/'/g, '&#39;')) || which.includes(need), need);
  for (const href of [...which.matchAll(/href="(gallery\/[^"]+)"/g)].map((m) => m[1])) assert.ok(fs.existsSync(path.join(ROOT, 'site', href)), href);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.66\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.66\.0 \|/m);
  assert.equal(JSON.parse(read('package.json')).version, '5.66.0');
});
