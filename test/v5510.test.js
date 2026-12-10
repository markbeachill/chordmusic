// 5.51.0: the website puts back what 5.50 lost by accident (pitch, footer links, practice page sections, small print)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the home page says what is different, mentions the Songbook and shows a phone picture', () => {
  const home = read('site/index.html');
  const hero = home.split('<section id="how">')[0];
  assert.match(hero, /Chord sheets that play along with you/);
  assert.match(hero, /AI Helper<\/a> fills in the timing/);
  assert.match(hero, /ChordMusic Songbook/);
  assert.match(hero, /href="guitar\.html">Guitar Edition[\s\S]*href="ukulele\.html">Ukulele Edition/);
  assert.match(home, /src="img\/phone-playing\.webp"/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'site', 'img', 'phone-playing.webp')));
  for (const s of ['Karaoke', 'The Music stand', 'The Session screen', 'Stage copies', 'Fingerpicking', 'Also', 'What you type, and what you get']) {
    assert.match(home, new RegExp(`<details class="topic"><summary>${s}`), s);
  }
  assert.match(home, /img\/session\.webp/);
  assert.match(home, /<a href="#what-it-does">What do you want to do\?<\/a>/);
});

test('the hero has two strong buttons: Download (first on a computer) and Play (first on a phone)', () => {
  const home = read('site/index.html');
  const cta = home.split('<div class="cta">')[1].split('</div>')[0];
  assert.match(cta, /^\s*<a class="btn primary" id="getApp" href="#get">Download the desktop app<\/a>\s*<a class="btn primary" id="playSong" href="app\/#song=amazing-grace">/);
  assert.match(home, /getApp\.href = releases/);   // the releases page until the file is known
  assert.match(home, /getApp\.href = file\[1\]\.browser_download_url/);
  assert.match(home, /getApp\.textContent = 'Download for your computer';\s*getApp\.before\(document\.getElementById\('playSong'\)\)/);
  assert.match(home, /\[hidden\] \{ display: none !important; \}/);
});

test('every page reaches the whole site from the footer, and the phone menu has the task pages', () => {
  const footer = pages.siteFooter();
  for (const f of ['user-guide.html', 'user-guide-phone.html', 'practice-guide.html', 'learn.html', 'teach.html', 'chord-sheets.html', 'dropbox.html', 'phone.html', 'chordpro.html', 'how-learn-works.html', 'songs.html#songbook']) {
    assert.ok(footer.includes(`href="${f}"`), f);
  }
  assert.ok(read('site/index.html').includes(`<!-- footer-links -->${pages.footerLinks()}<!-- /footer-links -->`));
  const menu = pages.siteHeader().split('class="site-menu"')[1];
  for (const f of ['learn.html', 'teach.html', 'chord-sheets.html', 'features.html']) assert.ok(menu.includes(`href="${f}"`), f);
});

test('the practice page has who it is for, the songs and questions, and a title from the catalogue', () => {
  const n = require('../src/practice-catalog').EXERCISES.length;
  const body = pages.PRACTICE_PAGE.body();
  for (const h of ["Who it's for", 'Then play some songs', 'Questions', 'Is it free?', "Where's the source code?", 'Does it work on an iPhone, iPad or Android phone?']) assert.ok(body.includes(h), h);
  assert.match(body, /<ul class="songs-pd"><li>/);
  assert.ok(pages.PRACTICE_PAGE.seoTitle.includes(`${n} exercises`) && pages.PRACTICE_PAGE.seoTitle.length <= 70);
  assert.match(pages.PRACTICE_PAGE.title, /ukulele and guitar/);
  assert.doesNotMatch(body, /That was clean/);
});

test('songs, teach, features and the edition pages keep their small print', () => {
  assert.match(pages.SONGS_PAGE.body(), /Most chord sheets leave out the timing[\s\S]*<h2>Then what\?<\/h2>/);
  assert.ok(pages.PAGES.find((p) => p.file === 'teach.html').note.includes('no student accounts'));
  assert.match(pages.FEATURES_PAGE.body(), /What it isn&#39;t|What it isn't/);
  for (const p of pages.EDITION_PAGES) assert.doesNotMatch(p.body(), /ukemusic/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.51\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.51\.0 \|/m);
  assert.equal(require('../package.json').version, '5.51.0');
});
