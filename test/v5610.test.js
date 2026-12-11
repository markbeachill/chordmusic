const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const tab = require('../src/tab');
const TP = require('../src/two-pager');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const main = read('main.js');

const ROW = [
  '  C                Am               F                G',
  'A|------3-------3-|------0-------0-|------0-------0-|------2-------2-|',
  'E|----0-------0---|----0-------0---|----1-------1---|----3-------3---|',
  'C|--0-------0-----|--0-------0-----|--0-------0-----|--2-------2-----|',
  'G|0-------0-------|2-------2-------|2-------2-------|0-------0-------|',
  '  When the night   has come         And the land     is dark'
].join('\n');

test('tab split at bar lines takes its chord names and words with each piece', () => {
  const out = tab.wrapTab(ROW, 36).split('\n');
  assert.ok(out.every((l) => l.length <= 36), out.join('\n'));
  assert.deepEqual(out.slice(0, 6), [
    '  C                Am',
    'A|------3-------3-|------0-------0-|',
    'E|----0-------0---|----0-------0---|',
    'C|--0-------0-----|--0-------0-----|',
    'G|0-------0-------|2-------2-------|',
    '  When the night   has come'
  ]);
  assert.equal(out[6], '');
  assert.equal(out[7], '  F                G');
  assert.equal(out[12], '  And the land     is dark');
  assert.equal(tab.parseTab(out.join('\n')).notes.length, tab.parseTab(ROW).notes.length);
});

test('a chords-only line between two rows of tab is the next row\'s chord line', () => {
  const text = 'A|--0--|--1--|\nE|-----|-----|\n  C\nA|--3--|--3--|\nE|-----|-----|';
  const out = tab.wrapTab(text, 9).split('\n');
  assert.deepEqual(out, ['A|--0--|', 'E|-----|', '', 'A|--1--|', 'E|-----|', '  C', 'A|--3--|', 'E|-----|', '', 'A|--3--|', 'E|-----|']);
});

test('the Stage PDF on 1 or 2 pages splits tab to fit the column at each size', () => {
  const pieces = TP.tabPieces(ROW, 36);
  assert.equal(pieces.length, 2);
  assert.equal(pieces[0].gap, false);
  assert.equal(pieces[1].gap, true);
  assert.equal(pieces[1].lines[0], '  F                G');
  assert.equal(TP.tabPieces(ROW, 80).length, 1);
  assert.equal(TP.tabPieces(ROW, 20).length, 4);
  // the tab is printed as written, and split by src/two-pager.js
  assert.match(html, /options\.tabMaxChars = 100000;/);
  assert.match(html, /html\[data-two-pager\] \.tab \{ white-space: pre; \}/);
});

test('Columns and Biggest are on the ribbon and in Settings, defaulting to how it was', () => {
  for (const id of ['ribTwoCols', 'export-stage_two_cols']) assert.match(html, new RegExp(`id="${id}" data-config-path="export.stage_two_cols"`));
  for (const id of ['ribTwoMax', 'export-stage_two_max']) assert.match(html, new RegExp(`id="${id}" data-config-path="export.stage_two_max"`));
  assert.match(html, /<option value="auto">As fits<\/option>/);
  assert.match(html, /<option value="fit">As big as fits<\/option>/);
  assert.match(main, /stage_two_cols: 'auto',/);
  assert.match(main, /stage_two_max: 'fit',/);
  assert.match(main, /capPx: \$\{capPx\}, cols: \$\{JSON\.stringify\(String\(cols\)\)\}, pages: \$\{pageLimit\} \}\)/);
  assert.match(html, /function colsNote\(r, which\)/);
});

test('steps for one column or two', () => {
  const steps = TP.stepsFor(2, { hasOnce: true, hasIn: false });
  assert.ok(steps.some((s) => s.cols === 2) && steps.some((s) => s.cols === 1));
});

test('tab moved to another instrument keeps a dash after a two-digit fret', () => {
  const src = 'A|---7-8-10-8-7---|\nE|----------------|\nC|----------------|\nG|----------------|';
  const out = tab.convertTab(src, 'baritone').text;
  assert.doesNotMatch(out, /[0-9]{3}/, out);
  assert.equal(tab.parseTab(out, { instrument: 'baritone' }).notes.length, 5);
});

test('on one page a shorter part may go on in the next column; tab keeps clear of the part names', () => {
  const tp = read('src/two-pager.js');
  assert.match(tp, /const LONG_PART_ONE_PAGE = 0\.18;/);
  assert.match(tp, /const chars = Math\.max\(10, Math\.floor\(\(width - inset - 4\) \/ w\)\);/);
});
