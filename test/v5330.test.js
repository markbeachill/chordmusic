'use strict';
// 5.33.0 (Mark): listen once, then every round is yours; time to fret the next chord when picking a chord
// (open strings first, a get-ready bar or 2 beats, bars on each chord); nothing on the screen may move.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const NL = require('../src/note-exercises');
const F = require('../src/finger-exercises');
const PE = require('../src/pick-ear');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const chords = [{ name: 'C', frets: [0, 0, 0, 3] }, { name: 'G', frets: [0, 2, 3, 2] }];
const shape = (notes) => notes.map((n) => (n.rest ? '-' : n.open ? 'o' : n.chord[0])).join('').match(/.{8}/g).join('|');

test('picking a chord: open strings, then a get-ready bar before each new chord', () => {
  const notes = NL.pickingNotes({ chords, rounds: 2, each: 1, openFirst: 1, ready: 'bar' });
  assert.equal(shape(notes), 'oooooooo|--------|CCCCCCCC|--------|GGGGGGGG|--------|CCCCCCCC|--------|GGGGGGGG');
  const rest = notes[8];
  assert.equal(rest.chord, 'C', 'a rest says which chord to fret');
  assert.deepEqual(rest.shape, [0, 0, 0, 3]);
  assert.equal(rest.audible, false);
  assert.equal(rest.string, notes[16].string, 'and the string the first note is on');
});

test('2 beats to change, bars on each chord, none: as before', () => {
  assert.equal(shape(NL.pickingNotes({ chords, rounds: 1, each: 1, openFirst: 1, ready: 'half' })), 'oooo----|CCCC----|GGGGGGGG');
  assert.equal(shape(NL.pickingNotes({ chords, rounds: 1, each: 2, openFirst: 0, ready: 'bar' })), '--------|CCCCCCCC|CCCCCCCC|--------|GGGGGGGG|GGGGGGGG');
  assert.equal(shape(NL.pickingNotes({ chords, rounds: 1 })), 'CCCCCCCC|GGGGGGGG', 'the defaults: as before');
});

test('a rest sounds nothing and is never marked', () => {
  const notes = NL.pickingNotes({ chords, rounds: 1, each: 1, openFirst: 0, ready: 'bar' });
  const schedule = F.spiderSchedule(notes, { sound: 'notes', click: false, countIn: false, notesPerBeat: 2 });
  const sounded = schedule.events.filter((e) => e.kind === 'strum').map((e) => e.noteIndex);
  assert.ok(sounded.every((i) => !notes[i].rest));
  assert.equal(sounded.length, 16);
  const expected = PE.expectedNotes(notes, schedule, { heard: (n) => !n.rest });
  assert.equal(expected.length, 16);
});

test('in the app, both alike: the Listen bar, no every other round, the get-ready view', () => {
  const js = read('web/pr_js.js');
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    assert.ok(!html.includes('<option value="demo">'), `${f}: every other round is gone`);
    assert.match(html, /<select id="prPickEach">/);
    assert.match(html, /<select id="prPickReady"><option value="bar" selected>/);
    assert.match(html, /<input id="prPickOpen" type="checkbox"(?: checked)? \/> Start on open strings/);   // 5.40.0: off by default
  }
  for (const src of [js, read('index.html')]) {
    assert.ok(src.includes("const listen = model.map((n) => ({ ...n, round: 0, first: true, listen: true }));"), 'the Listen bar');
    assert.ok(src.includes('prStart({ fromBar: ex.listenBars || 0, fromNote: ex.listenCount || 0, countIn: false });'), 'not again when it goes round');   // 5.54.0: strumming's Listen bar too
    assert.ok(src.includes("else if (id === 'prSound' && value === 'demo') el.value = 'once';"), 'old settings move to Hear it once');
    assert.ok(src.includes("pr.pickExpected = PE.expectedNotes(notes, schedule, { heard: (n) => !n.rest && !(hearIt && appPlays(n)) });"));
    assert.ok(src.includes("who = 'ready';"), 'the get-ready band');
    assert.ok(src.includes("const preview = ex.notes.slice(start, start + perBar).every((n) => n.rest) && ex.notes[start + perBar] ? perBar : 0;"), 'the bar coming, greyed');
  }
  assert.match(read('web/pr_css.css'), /\.practice \.pr-pc-turn\[data-turn="ready"\] \{ background: #fef3c7;/);
});

test('5.33.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.ok(pkg.version.localeCompare('5.33.0', undefined, { numeric: true }) >= 0);
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(read('CHANGELOG.md'), /^## v5\.33\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.33\.0 \| 2026-12-09 \|.*test\/v5330\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5330\.test\.js/);
  assert.match(read('docs/user-guide.md'), /\*\*Time to change chord\*\*/);
});
