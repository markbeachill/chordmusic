'use strict';
// 5.32.0 (Mark's review of the picking exercises): the count line as a tab with a heard row; Hear it
// once is the first bar; Alternating fingers one pair a bar; Up and down the strings; pinches in time.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const NL = require('../src/note-exercises');
const F = require('../src/finger-exercises');
const PE = require('../src/pick-ear');
const catalog = require('../src/practice-catalog');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const BARI = ['D', 'G', 'B', 'E'];

test('Alternating fingers: one pair a bar, up then back down, index on the lower string going up', () => {
  const notes = NL.alternatingNotes({ strings: 4, rounds: 1, perBar: 8 });
  assert.equal(notes.length, 6 * 8, 'six pairs, a bar each');
  const bars = [];
  for (let b = 0; b < 6; b += 1) bars.push(notes.slice(b * 8, b * 8 + 8).map((n) => BARI[n.string]).join(' '));
  assert.deepEqual(bars, ['D G D G D G D G', 'G B G B G B G B', 'B E B E B E B E', 'E B E B E B E B', 'B G B G B G B G', 'G D G D G D G D']);
  assert.deepEqual(notes.slice(0, 4).map((n) => n.rh), ['i', 'm', 'i', 'm']);
  assert.deepEqual(notes.slice(24, 28).map((n) => n.rh), ['m', 'i', 'm', 'i'], 'coming back: middle on the higher, first');
  assert.ok(notes.slice(24).every((n) => n.back));
  assert.equal(NL.alternatingNotes({ strings: 4, rounds: 1, perBar: 4 }).length, 6 * 4, 'one a beat: four a bar');
});

test('Up and down the strings: the top four, up and back, a bar each time', () => {
  const four = NL.upDownNotes({ strings: 4, rounds: 1, perRound: 1 });
  assert.equal(four.map((n) => BARI[n.string]).join(' '), 'D G B E E B G D');
  assert.deepEqual(four.map((n) => n.rh), ['i', 'm', 'i', 'm', 'i', 'm', 'i', 'm']);
  const guitar = NL.upDownNotes({ strings: 6, rounds: 1, perRound: 1 });
  assert.deepEqual(guitar.map((n) => n.string), [2, 3, 4, 5, 5, 4, 3, 2], 'a guitar: its top four strings');
  assert.equal(NL.upDownNotes({ strings: 4, rounds: 2 }).length, 2 * 4 * 8);
  const ex = catalog.EXERCISES.find((e) => e.id === 'up-down-strings');
  assert.ok(ex && ex.cat === 'picking' && ex.set.prNotesKind === 'updown');
});

test('a pinch is one note in time, with its other string riding along, and both sound', () => {
  const chords = [{ name: 'C', frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3] }];
  const notes = NL.pickingNotes({ chords, patternId: 'pinch', rounds: 1, perBar: 8 });
  assert.equal(notes.length, 8, 'eight notes in the bar, not ten');
  assert.deepEqual(notes[0].with.map((w) => [w.string, w.fret, w.rh]), [[3, 3, 'a']]);
  assert.ok(!notes.some((n) => n.together));
  const schedule = F.spiderSchedule(notes, { sound: 'notes', click: false, countIn: false, notesPerBeat: 2 });
  const first = schedule.events.find((e) => e.kind === 'strum' && e.noteIndex === 0);
  assert.equal(first.notes.filter((x) => Number.isFinite(x)).length, 2, 'G and A together');
  assert.equal(schedule.bars.length, 1, 'the pattern fits its bar');
  const expected = PE.expectedNotes(notes, schedule);
  assert.deepEqual(expected[0].with, [3]);
});

test('Hear it once: the notes marked first, else the first round', () => {
  const notes = [0, 1].flatMap((round) => [0, 1, 2, 3, 0, 1, 2, 3].map((string, k) => ({ string, fret: 0, round, first: round === 0 && k < 4 })));
  const sounded = F.spiderSchedule(notes, { sound: 'once', click: false }).events.filter((e) => e.kind === 'strum').map((e) => e.noteIndex);
  assert.deepEqual(sounded, [0, 1, 2, 3]);
  const plain = notes.map(({ first, ...n }) => n);
  assert.equal(F.spiderSchedule(plain, { sound: 'once', click: false }).events.filter((e) => e.kind === 'strum').length, 8, 'unmarked: the first round, as before');
});

test('in the app, both alike: the tab, the heard row, one bar, Show me, the pulse, the new kind', () => {
  const js = read('web/pr_js.js');
  for (const f of ['web/pr_markup.html', 'index.html']) {
    const html = read(f);
    assert.match(html, /<option value="updown">Up and down the strings<\/option>/);
    assert.match(html, /<option value="once">Hear it once(?: \(a bar\))?, then you<\/option>/);   // 5.40.0: shorter
  }
  for (const src of [js, read('index.html')]) {
    assert.ok(src.includes('function prTabHeard()'), 'the heard row');
    assert.ok(src.includes("head.className = 'pr-tab-names'"), 'the string names column');
  }
  assert.match(js, /const PICK_KINDS = \['single', 'alternate', 'updown', 'picking', 'scale', 'melody'(, 'ear')?\];/);
  assert.match(js, /function prMarkFirst\(ex\)/);
  assert.match(js, /ex\.notes\.forEach\(\(n, i\) => \{ n\.first = tune \? n\.round === 0 : i < perBar; \}\);|const listen = model\.map\(\(n\) => \(\{ \.\.\.n, round: 0, first: true, listen: true \}\)\);/);   // 5.33.0: a Listen bar of its own
  assert.match(js, /\$p\('prShowMe'\)\.hidden = on && \(?\['once', 'demo'\]\.includes\(\$p\('prSound'\)\.value\)/);
  assert.match(js, /if \(!hidden(?: && !resting)?\) prFlash\(fb, note\.string\);/);
  assert.match(js, /if \(which\.verdict === 'wrong' && \(due\.with \|\| \[\]\)\.includes\(which\.string\)\)/);
  assert.match(js, /prDrawPick\(state, \{ done \}\);\n\s*prPickSay\(state\);\n\s*prTabHeard\(\);/);
  const css = read('web/pr_css.css');
  assert.match(css, /\.practice \.pr-tab-lines em \{[^}]*height: 22px;/);
  assert.match(css, /\.practice \.pr-pc-cells > span \{[^}]*width: 40px;/);
});

test('5.32.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.ok(pkg.version.localeCompare('5.32.0', undefined, { numeric: true }) >= 0);
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(read('CHANGELOG.md'), /^## v5\.32\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.32\.0 \| 2026-12-09 \|.*test\/v5320\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5320\.test\.js/);
  assert.match(read('docs/user-guide.md'), /The tab says when \(a line per string/); // 5.49: guide rewritten
});
