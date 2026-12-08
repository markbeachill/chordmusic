'use strict';
// 5.21.1: Add from the Songbook (desktop) reused the setlist Songbook PDF dialog's ids.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

for (const file of ['index.html', 'web/app.html']) {
  test(`${file}: no id is used by two elements`, () => {
    const seen = new Map();
    // Markup only: ids written in the page's own HTML (not ones built later in scripts)
    const html = read(file).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    for (const [, id] of html.matchAll(/<[a-z][^>]*?\sid="([^"$]+)"/g)) seen.set(id, (seen.get(id) || 0) + 1);
    assert.deepEqual([...seen].filter(([, n]) => n > 1).map(([id]) => id), []);
  });
}

test('the desktop Songbook search has its own dialog, apart from the setlist Songbook PDF one', () => {
  const html = read('index.html');
  assert.match(html, /<dialog id="songbookDialog">\s*<form id="songbookForm"/, 'the setlist PDF dialog keeps its id');
  assert.match(html, /<dialog id="addSongbookDialog" class="songbook-dialog"/);
  assert.match(html, /getElementById\('addSongbookDialog'\)/);
  assert.match(html, /getElementById\('addSongbookClose'\)/);
});

test('5.21.1: version, release notes and handover', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.21.1');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.21.1');
  assert.equal(lock.packages[''].version, '5.21.1');
  assert.match(read('CHANGELOG.md'), /^## v5\.21\.1 · .+\n\*8 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.21\.1 \| 2026-12-08 \|.*test\/v5211\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5211\.test\.js/);
});
