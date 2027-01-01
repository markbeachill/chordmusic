// 5.76.0: one My Practice guide, the website's, as a PDF from both apps
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the desktop app carries the PDF, and opens its copy', () => {
  assert.ok(require('../package.json').build.files.includes('site/practice-guide.pdf'));
  assert.match(read('main.js'), /handle\('practice:guidePdf'[\s\S]{0,200}'site', 'practice-guide\.pdf'/);
  assert.match(read('src/preload.js'), /practiceGuidePdf: \(payload\) => ipcRenderer\.invoke\('practice:guidePdf', payload\)/);
});

test('both apps have the card; the web player opens the website\'s', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) assert.match(read(f), /id="prGuidePrint"[^\n]*My Practice guide \(PDF\)/, f);
  for (const f of ['web/pr_js.js', 'index.html']) {
    assert.match(read(f), /window\.open\('\.\.\/practice-guide\.pdf'/, f);
    assert.doesNotMatch(read(f), /guideHtml/, f);
  }
  assert.equal(require('../src/practice-help').guideHtml, undefined);
});

test('the release is written up', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.76\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.76\.0 \|/m);
});
