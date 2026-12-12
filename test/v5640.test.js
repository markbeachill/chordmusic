// 5.64.0: a new website. The home page says what the app does in the open; six pages in the top bar
// with Open in your browser and Download; the old website is kept at old/ (hidden from search) and its
// old addresses move to the new pages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const home = read('site/index.html');

test('the top bar (5.66: the journeys; 5.67: Open in your browser and Download)', () => {
  assert.deepEqual(pages.NAV.map((n) => n.href), ['songs.html', 'practise.html', 'print.html', 'clubs.html', 'help.html']);
  const header = pages.siteHeader('help.html');
  assert.match(header, /href="help\.html" aria-current="page">Help/);
  assert.match(header, /<div class="top-buttons"><a class="btn primary small" href="app\/">Open in your browser<\/a><a class="btn small os-download" href="\.\/#get">Download<\/a><\/div>/);
  assert.match(pages.siteHeader('', '../'), /href="\.\.\/app\/">Open in your browser/);
  assert.match(header, /class="menu-more">[\s\S]*href="\.\/#get">Download/);
  assert.ok(home.includes('<header class="top">'));
});

test('the home page leads with the paste box, and nothing is folded away', () => {
  assert.match(home, /<h1>Paste a chord sheet\. Hear it play\.<\/h1>/);
  const order = ['id="pasteForm"', 'id="next"', 'id="what-it-does"', 'id="listens"', 'id="questions"', '<section id="get">'].map((s) => home.indexOf(s));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), order.join(','));
  const main = home.split('<main>')[1].split('</main>')[0];
  assert.doesNotMatch(main, /<details/);
  assert.match(home, /<meta name="google-site-verification"/);
  assert.ok(home.includes('<!-- footer-links -->') && home.includes('<!-- /footer-links -->'));
});

test('the task pages are built from the old topics and unfold them', () => {
  for (const p of pages.PAGES) {
    const html = pages.wrapPage(p, '<details class="topic" id="x"><summary>A topic</summary><p>Words</p></details>', '');
    assert.doesNotMatch(html.split('<main')[1] || html, /<details class="topic"/, p.file);
    assert.match(html, /<div class="topic" id="x"><h3>A topic<\/h3><p>Words<\/p><\/div>/, p.file);
  }
  assert.deepEqual(pages.TOPICS.map((t) => t.file), ['learn.html', 'practise.html', 'perform.html', 'teach.html', 'chord-sheets.html']);
  for (const f of ['help.html', 'about.html']) assert.ok([pages.HELP_PAGE.file, pages.ABOUT_PAGE.file].includes(f), f);
  assert.match(pages.HELP_PAGE.body(), /github\.com\/markbeachill\/chordmusic\/issues/);
});

test('the old addresses move to the new pages and are not in the sitemap', () => {
  assert.deepEqual(pages.REDIRECTS.map((r) => [r.file, r.to]), [ // 5.66: the journey pages
    ['learn.html', 'practise.html#learn'], ['perform.html', 'clubs.html#gig'], ['teach.html', 'clubs.html#teaching'], ['chord-sheets.html', 'print.html'], ['play-along.html', 'practise.html#play-along']]);
  const xml = pages.sitemap();
  for (const r of pages.REDIRECTS) assert.ok(!xml.includes(`${pages.SITE_URL}${r.file}<`), r.file);
  for (const f of ['practise.html', 'print.html', 'clubs.html', 'help.html', 'about.html', 'songs.html']) assert.ok(xml.includes(`<loc>${pages.SITE_URL}${f}</loc>`), f);
});

test('the previous website is kept at old/, hidden from search, with a way back', () => {
  const old = read('site/old/index.html');
  assert.match(old, /<meta name="robots" content="noindex">/);
  assert.match(old, /<link rel="canonical" href="https:\/\/markbeachill\.github\.io\/chordmusic\/old\/">/);
  assert.doesNotMatch(old, /google-site-verification/);
  assert.match(old, /class="old-site-note"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'site', 'old', 'practice', 'index.html')));
  assert.ok(pages.footerLinks().includes('href="old/">Previous website'));
  assert.ok(!pages.sitemap().includes('/old/'));
});

test('the site check leaves noindex pages out of the duplicate check and the sitemap', () => {
  const check = read('tools/site-check.js');
  assert.match(check, /noindex/);
  assert.match(check, /asks search engines to leave it out/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.64\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.64\.0 \|/m);
});
