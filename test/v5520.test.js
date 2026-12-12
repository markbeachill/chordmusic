// 5.52.0: the home page shows both ways to use ChordMusic, named for what they are, equally strong
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const home = read('site/index.html');

test('Get it names both ways: the browser and the desktop app', () => {
  // 5.66: the hero is the paste box; 5.67: the two buttons sit under it, and Get it keeps the browser button
  const get = home.split('<section id="get">')[1];
  assert.match(get.split('<div class="cta">')[1].split('</div>')[0], /<a class="btn" href="app\/">Use it in your browser<\/a>/);
  const hero = home.split('<section id="next">')[0];
  const cta = hero.split('<div class="cta get-row">')[1].split('</div>')[0];
  assert.match(cta, /<a class="btn" href="app\/">Open in your browser<\/a>/);
  assert.match(cta, /<a class="btn" id="getApp" href="#download"><span id="heroDownload">Download the desktop app<\/span> <small id="getAppFor">Windows, Mac and Linux<\/small><\/a>/);
  assert.match(home, /<a id="playSong" href="app\/#song=amazing-grace">try Amazing Grace<\/a>/);
  assert.doesNotMatch(home, />Play Amazing Grace</);
});

test('the download button links this computer\'s file, the releases page until it is known; phones say it is for a computer', () => {
  assert.match(home, /getApp\.href = releases/);
  assert.match(home, /getApp\.href = file\[1\]\.browser_download_url/);
  assert.match(home, /textContent = 'Download for a computer'/);
  assert.match(home, /\[hidden\] \{ display: none !important; \}/);
});

test('other pages call the web player "in your browser" too', () => {
  const all = [pages.SONGS_PAGE, pages.PHONE_PAGE, pages.FEATURES_PAGE, pages.DROPBOX_PAGE, pages.INSTRUMENTS_PAGE, pages.PRACTICE_PAGE, ...pages.EDITION_PAGES].map((p) => p.body()).join('\n')
    + pages.PAGES.map((p) => p.action[1]).join('\n');
  assert.doesNotMatch(all, />(Open the web player|Try it in your browser|Start my practice)</);
  assert.doesNotMatch(read('README.md'), /Try it in your browser/);
  assert.match(all, /Use it in your browser/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.52\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.52\.0 \|/m);

});
