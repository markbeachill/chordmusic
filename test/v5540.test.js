// 5.54.0: hear the strum before you play it: a Listen bar and a two-bar count-in (Mark's practice feedback)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const parseSong = require('../src/parser');
const { buildSchedule } = require('../src/playback-schedule');
const lc = require('../src/chord-library');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const song = (text) => parseSong(text, { useDelimiters: false });
const library = lc.getBuiltInLibrary('soprano');

test('a two-bar count-in: eight beat clicks, then the music; one bar unless asked', () => {
  const one = buildSchedule(song('{D>UDUDUDU}\n| C |'), { library, tempo: 60 });
  const two = buildSchedule(song('{D>UDUDUDU}\n| C |'), { library, tempo: 60, countInBars: 2 });
  assert.strictEqual(one.countInDuration, 4);
  assert.strictEqual(two.countInDuration, 8);
  const clicks = two.events.filter((e) => e.kind === 'click' && e.time < 8);
  assert.strictEqual(clicks.length, 8);
  assert.deepStrictEqual(clicks.filter((e) => e.accent).map((e) => e.time), [0, 4]);
  assert.ok(two.events.filter((e) => e.kind === 'strum').every((e) => e.time >= 8));
});

test('the "ands": soft clicks between the beats in the last count-in bar only', () => {
  const s = buildSchedule(song('{D>UDUDUDU}\n| C |'), { library, tempo: 60, countInBars: 2, countInAnds: true });
  const ands = s.events.filter((e) => e.kind === 'click' && e.sub);
  assert.deepStrictEqual(ands.map((e) => e.time), [4.5, 5.5, 6.5, 7.5]);
  assert.ok(ands.every((e) => e.level < 0.5 && !e.accent && e.barIndex === -1));
});

test('strumming and Chord switching get a Listen bar, once; not where it would give the game away or there is one already', () => {
  assert.match(js, /const prHearsFirst = \(ex\) => ex\.kind === 'chords' && !ex\.passage && !ex\.steps && !ex\.noodle && !ex\.drill && !ex\.chart && !ex\.switched && !ex\.ladder/);
  assert.match(js, /\['strum', 'change'\]\.includes\(pr\.mode\) && pr\.exId !== 'change-beat' && !pr\.exDef\?\.memory/);
  assert.match(js, /barList: \[\{ \.\.\.first, label: 'Listen', level: 'loud', step: 'listen' \}, \.\.\.ex\.barList\], listenBars: 1/);
  assert.match(js, /prStart\(\{ fromBar: ex\.listenBars \|\| 0, fromNote: ex\.listenCount \|\| 0, countIn: false \}\)/);
});

test('the practice screens ask for two bars, with the ands for a strum in eighths; the ands are not taken for the click', () => {
  assert.match(js, /return \{ countInBars: 2, countInAnds: pattern\.length >= \(ex\.beats \|\| 4\) \* 2 \};/);
  assert.match(js, /countIn, \.\.\.prCountInShape\(ex, fromBar\), swing: prSwing\(\)/);
  assert.match(js, /e\.kind === 'click' && !e\.sub\)\.map\(\(e\) => e\.time\)/);
  assert.match(js, /countFirst \? 'hear the speed'/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.54\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.54\.0 \|/m);
});
