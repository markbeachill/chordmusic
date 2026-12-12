// 5.65.0: the Print page lists every sheet beside its heading in two columns, and shows the Stage PDF
// on 1 page and on 2 pages; the gallery has a Stage PDF, 1 page for each song.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const pages = require('../web/pages');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

test('the Print page heading has the sheets in two columns, each linking to its section', () => {
  const p = pages.PAGES.find((x) => x.file === 'print.html');
  assert.deepEqual(p.heroList.map(([h]) => h), ['To practise from', 'To play from']);
  const ids = new Set(p.sections().flatMap((s) => (s.features || []).map((f) => f.id)).filter(Boolean));
  for (const [, links] of p.heroList) for (const [href] of links) assert.ok(ids.has(href.slice(1)), href);
  assert.ok(p.heroList[1][1].some(([, label]) => label === 'Stage PDF, 1 page'));
});

test('the Stage PDF section opens both examples', () => {
  const p = pages.PAGES.find((x) => x.file === 'print.html');
  const stage = p.sections().flatMap((s) => s.features || []).find((f) => f.id === 'stage-pdf');
  for (const f of ['stage1', 'stage2']) {
    assert.ok(stage.html.includes(`href="gallery/wild-rover/${f}.pdf"`), f);
    assert.ok(fs.existsSync(path.join(ROOT, 'site', 'gallery', 'wild-rover', `${f}.pdf`)), f);
  }
});

test('the gallery has a Stage PDF, 1 page for each song, made by site-pictures', () => {
  for (const s of JSON.parse(read('site/gallery/gallery.json')).filter((x) => x.slug !== 'songbook')) {
    assert.equal(s.pages['stage1.pdf'], 1, s.slug);
    assert.ok(fs.existsSync(path.join(ROOT, 'site', 'gallery', s.slug, 'stage1.webp')), s.slug);
  }
  assert.match(read('tools/site-pictures.js'), /'sheet_stage1'/);
  assert.match(read('web/pages.js'), /\{ file: 'stage1\.pdf', name: 'Stage PDF, 1 page'/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.65\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.65\.0 \|/m);
});
