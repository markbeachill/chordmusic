// 5.52.0: the home page shows both ways to use ChordMusic, named for what they are, equally strong
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const home = read('site/index.html');

test('the hero names both ways: the desktop app and the browser, each with what makes it different', () => {
  const ways = home.split('<div class="two-ways">')[1].split('<div class="cta">')[0];
  assert.match(ways, /<a class="btn primary" id="getApp" href="#get"><span>Download the desktop app<\/span><small id="getAppFor">Windows, Mac and Linux<\/small><\/a>\s*<p>Works offline and keeps your songs in a folder on your computer\./);
  assert.match(ways, /<a class="btn primary" id="playSong" href="app\/#song=amazing-grace"><span>Use it in your browser<\/span><small>Opens with Amazing Grace<\/small><\/a>\s*<p>Nothing to install\. Works on a phone or tablet too\.<\/p>/);
  assert.doesNotMatch(home, />Play Amazing Grace</);
});

test('the download button links this computer\'s file, the releases page until it is known; phones put the browser first', () => {
  assert.match(home, /getApp\.href = releases/);
  assert.match(home, /getApp\.href = file\[1\]\.browser_download_url/);
  assert.match(home, /getElementById\('wayApp'\)\.before\(document\.getElementById\('wayWeb'\)\)/);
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
