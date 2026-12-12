'use strict';
// 5.67 (Mark): the desktop app billed as high as the browser. The top bar has two buttons,
// Open in your browser and Download (named for this computer), the home page has them under the
// paste box, and Print and Play with others say which features need the desktop app.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pages = require('../web/pages.js');

const home = fs.readFileSync(path.join(__dirname, '..', 'site', 'index.html'), 'utf8').replace(/\r\n/g, '\n');

test('the top bar: Open in your browser and Download, on a computer and in the phone bar and menu', () => {
  const header = pages.siteHeader('print.html');
  const buttons = header.split('<div class="top-buttons">')[1].split('</div>')[0];
  assert.match(buttons, />Open in your browser</);
  assert.match(buttons, /class="btn small os-download" href="\.\/#get">Download</);
  const mobile = header.split('<div class="mobile-nav">')[1];
  assert.match(mobile, />Open in browser</);
  assert.match(mobile, /class="btn small os-download"/);
  assert.match(mobile, /Download the desktop app \(Windows, Mac, Linux\)/);
});

test('every Download button is named for this computer', () => {
  assert.match(pages.THEME_SCRIPT || fs.readFileSync(path.join(__dirname, '..', 'web', 'pages.js'), 'utf8'), /querySelectorAll\('\.os-download'\)/);
  assert.match(home, /querySelectorAll\('\.os-download'\)\) a\.textContent = `Download for \$\{names\[os\]\}`/);
});

test('the home page has both buttons under the paste box', () => {
  const hero = home.split('<section id="next">')[0];
  assert.ok(hero.indexOf('id="pasteSheet"') < hero.indexOf('class="cta get-row"'));
  const row = hero.split('<div class="cta get-row">')[1].split('</div>')[0];
  assert.match(row, /href="app\/">Open in your browser</);
  assert.match(row, /id="getApp"/);
});

test('Print and Play with others say which features need the desktop app', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'pages.js'), 'utf8');
  assert.match(src, /Stage PDF on 1 or 2 pages, songbook PDFs and exporting every song at once need the <a href="\.\/#get">desktop app/);
  assert.match(src, /<a href="\.\/#get">desktop app<\/a> adds a gig check/);
  assert.doesNotMatch(src, /Try it free/);
});
