// 5.51.0: the website puts back what 5.50 lost by accident (pitch, footer links, practice page sections, small print)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the home page says what is different, mentions the Songbook and shows a phone picture', () => {
  const home = read('site/index.html');
  // 5.66: the paste box, then what happens next with AI Helper; nothing folded away
  const hero = home.split('<section id="what-it-does">')[0];
  assert.match(hero, /Paste a chord sheet\. Hear it play\./);
  assert.match(hero, /AI Helper<\/a> gets an AI chat to fill them in/);
  assert.match(home, /ChordMusic Songbook/);
  assert.match(home, /href="guitar\.html">Guitar Edition[\s\S]*href="ukulele\.html">Ukulele Edition/);
  assert.match(home, /src="img\/phone-playing\.webp"/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'site', 'img', 'phone-playing.webp')));
  assert.doesNotMatch(home, /<details class="topic">/);
  for (const s of ['karaoke', 'Music stand', 'Session screen', 'Stage PDF']) assert.ok(home.includes(s), s);
  assert.match(home, /<a href="#what-it-does">What you can do<\/a>/);
});

test('every page reaches the whole site from the footer, and the phone menu has the task pages', () => {
  // 5.66: the top bar has the journeys; the footer has the reference pages; together, the whole site
  const footer = pages.siteHeader() + pages.siteFooter();
  for (const f of ['user-guide.html', 'user-guide-phone.html', 'practice-guide.html', 'practise.html', 'songs.html', 'print.html', 'clubs.html', 'help.html', 'about.html', 'old/', 'dropbox.html', 'phone.html', 'instruments.html', 'chordpro.html', 'how-learn-works.html', 'songs.html#songbook']) {
    assert.ok(footer.includes(`href="${f}"`), f);
  }
  assert.ok(read('site/index.html').includes(`<!-- footer-links -->${pages.footerLinks()}<!-- /footer-links -->`));
  const menu = pages.siteHeader().split('class="site-menu"')[1];
  for (const f of ['songs.html', 'practise.html', 'print.html', 'clubs.html', 'help.html', 'user-guide.html', 'features.html']) assert.ok(menu.includes(`href="${f}"`), f); // 5.66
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
  assert.match(pages.SONGS_PAGE.body(), /<h2>Why the timing matters<\/h2>[\s\S]*<h2>Then what\?<\/h2>/); // 5.64
  assert.ok(pages.TOPICS.find((p) => p.file === 'teach.html').note.includes('no student accounts')); // 5.64: kept as a topic of clubs.html
  assert.match(pages.FEATURES_PAGE.body(), /What it isn&#39;t|What it isn't/);
  for (const p of pages.EDITION_PAGES) assert.doesNotMatch(p.body(), /ukemusic/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.51\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.51\.0 \|/m);
});
