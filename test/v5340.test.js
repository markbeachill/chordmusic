'use strict';
// 5.34.0 (Mark: "four sections"): picking is four parts, top to bottom: whose turn and which chord (with the
// chords as a karaoke strip), the fretboard and the tab side by side on the same string rows, and how it went.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const NL = require('../src/note-exercises');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const markup = read('web/pr_markup.html');
const css = read('web/pr_css.css');
const js = read('web/pr_js.js');

test('the four sections, in order', () => {
  const top = markup.indexOf('id="prFourTop"');
  const pic = markup.indexOf('class="pr-area pr-area-pic"');
  const panel = markup.indexOf('class="pr-area pr-area-panel"');
  assert.ok(top > 0 && top < pic && pic < panel, 'section 1 comes before the picture and the panel');
  const section1 = markup.slice(top, pic);
  for (const id of ['prPcTurn', 'prPcStrip', 'prStripNow', 'prStripFill', 'prStripNext', 'prStripLater', 'prStripBeats', 'prPcFinger']) assert.match(section1, new RegExp(`id="${id}"`), id);
  assert.match(markup, /<div class="pr-fret-row">\s*<div id="prFret"[^>]*><\/div>\s*<div id="prPcCells"/, 'the tab sits right beside the fretboard');
  assert.match(css, /grid-template-areas: "aim" "mic" "top" "pic" "panel" "tips"/);
  assert.match(js, /\$p\('prFourTop'\)\.hidden = !on/);
});

test('the board and the tab share their string rows', () => {
  assert.match(css, /--pr-row: 30px/);
  assert.match(css, /svg\.four \{[^}]*height: calc\(var\(--pr-row\) \* var\(--rows/);
  assert.match(css, /margin-top: calc\(23px - var\(--pr-row\) \/ 2\)/, 'the count row over the tab is 20 px + 3 px');
  assert.match(css, /\.pr-tab-lines em \{ height: var\(--pr-row\); \}/);
  assert.match(js, /svg\.style\.setProperty\('--rows', String\(\(height - \(Y0 - 34\)\) \/ H\)\)/);
  assert.match(js, /const pickTrim = Boolean\(prPickKind\(\)\);/, 'no room for a hand above the board in picking');
});

test('the chord strip: a get-ready bar belongs to the chord it gets ready for', () => {
  const src = js.slice(js.indexOf('function prStripRuns'), js.indexOf('function prDrawStrip'));
  const runsOf = new Function('pr', `${src}; return prStripRuns;`)({});
  const notes = NL.pickingNotes({ chords: [{ name: 'C', frets: [0, 0, 0, 3] }, { name: 'G', frets: [0, 2, 3, 2] }], rounds: 1, each: 2, openFirst: 1, ready: 'bar' });
  const listen = notes.slice(0, 8).map((n) => ({ ...n, listen: true, rest: false }));
  const runs = runsOf({ notes: [...listen, ...notes] }, 8);
  assert.deepEqual(runs.map((r) => [r.chord, r.listen, r.from, r.to, r.readyBars]), [
    ['Open strings', true, 0, 0, 0],
    ['Open strings', false, 1, 1, 0],
    ['C', false, 2, 4, 1],
    ['G', false, 5, 7, 1]
  ]);
});
