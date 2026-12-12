'use strict';
// 5.68 (Mark): on iPhone and iPad the journeys hid behind the Menu button. Phones get a strip of
// five tiles under the top bar on every page, iPads the full bar in words with no menu, and the
// home page shows the five as cards under the paste box on a phone.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pages = require('../web/pages.js');

const home = fs.readFileSync(path.join(__dirname, '..', 'site', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const css = home.slice(home.indexOf('<style>'), home.indexOf('</style>'));

test('every page has the five journeys as tiles under the top bar, the current one marked', () => {
  const header = pages.siteHeader('print.html');
  const strip = header.split('<nav class="journey-strip"')[1].split('</nav>')[0];
  const hrefs = [...strip.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(hrefs, pages.NAV.map((n) => n.href));
  assert.match(strip, /class="journey" href="print\.html" aria-current="page">Print a song</);
  assert.ok(header.indexOf('journey-strip') < header.indexOf('</header>'), 'inside the sticky header');
  assert.match(header, /<details class="site-menu"><summary>Menu<\/summary>/, 'the menu keeps the extras on a phone');
  assert.match(pages.siteHeader('', '../../'), /class="journey" href="\.\.\/\.\.\/songs\.html"/);
});

test('phones show the strip as fixed tiles; iPads show the words and no menu', () => {
  assert.match(css, /\.top \.journey-strip \{ display: none; \}/);
  const phone = css.split('@media (max-width: 767px) {\n  html { scroll-padding-top: 136px; }')[1].split('\n}')[0];
  assert.match(phone, /grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(phone, /min-height: 64px/);
  const ipad = css.split('@media (min-width: 768px) and (max-width: 1220px) {')[1].split('\n}')[0];
  assert.match(ipad, /nav\.links \{ order: 3; flex: 1 1 100%/);
  assert.doesNotMatch(css, /@media \(max-width: (900|1220)px\)/, 'the menu takes over only below 768px');
});

test('the home page has the five journeys as cards under the paste box, on a phone', () => {
  const hero = home.split('<section id="next">')[0];
  const cards = hero.split('<nav class="home-journeys"')[1].split('</nav>')[0];
  assert.ok(hero.indexOf('id="pasteForm"') < hero.indexOf('class="home-journeys"'));
  assert.ok(hero.indexOf('class="home-journeys"') < hero.indexOf('class="cta get-row"'));
  for (const n of pages.NAV) assert.match(cards, new RegExp(`href="${n.href}"><strong>${n.label}</strong><span>[^<]{20,70}</span>`), n.label);
  assert.match(css, /\.home-journeys \{ display: none; \}/);
});
