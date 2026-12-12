const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');
const catalog = require('../src/practice-catalog');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the home page offers a way to start before showing a playback example', () => {
  // 5.64: the new home page: two buttons (browser, download), then the picture of a song playing
  const home = read('site/index.html');
  const hero = home.split('<section id="timing">')[0];
  assert.match(hero, /href="app\/#song=amazing-grace"[\s\S]*id="getApp" href="#get"[\s\S]*img\/playing\.webp/);
  assert.match(hero, /<a href="#what-it-does">What it does<\/a>/);
  assert.match(home, /<section id="practice">/);
  assert.doesNotMatch(home, /<h2>The main features<\/h2>/);
  assert.match(home, /<span id="heroDownload">Download<\/span>/);
});

test('the shared navigation has a direct route to practice and keeps guide links relative', () => {
  // 5.64: the top bar's Practise page leads to My Practice; the guides are in the menu
  const nav = pages.siteHeader('practice/index.html', '../');
  assert.match(nav, /href="\.\.\/practise\.html">Practise/);
  assert.match(nav, /href="\.\.\/user-guide\.html">User guide/);
});

test('practice categories open on demand and still contain every exercise', () => {
  const body = pages.PRACTICE_PAGE.body();
  for (const category of catalog.CATEGORIES.filter((c) => catalog.EXERCISES.some((e) => e.cat === c.id))) {
    const details = body.split('<details class="topic" id="' + category.id + '">')[1].split('</details>')[0];
    for (const exercise of catalog.EXERCISES.filter((e) => e.cat === category.id)) {
      assert.ok(details.includes(exercise.title.replace(/&/g, '&amp;')), exercise.title);
    }
  }
});

test('the site changes are recorded in the release notes', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.50\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.50\.0 \|/m);
});
