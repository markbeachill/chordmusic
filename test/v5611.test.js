const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

// prDrillHeard on its own, out of the practice script
function drillHeard() {
  const start = js.indexOf('const DRILL_EARLY');
  const end = js.indexOf('function prRhythmGrade');
  const box = {};
  vm.runInNewContext(`${js.slice(start, end)}; out.fn = prDrillHeard;`, { out: box });
  return box.fn;
}

test('the drill takes one strum anywhere in its bar, not only on beat 1', () => {
  const fn = drillHeard();
  const bar = 60 / 70 * 4;
  const expected = [{ time: 10, bar: 1 }, { time: 10 + 2 * bar, bar: 3 }];
  // 0.5 s late, then another in the same bar; a strum in the "form it" bar before the next one is too early
  const heard = [{ time: 10.5 }, { time: 11.5 }, { time: 10 + 2 * bar - 0.6 }];
  const out = fn(expected, heard, bar);
  assert.equal(out[0].time, 10);
  assert.equal(out[0].heardAt, 10.5);
  assert.equal(out[1].time, 11.5);   // an extra
  assert.equal(out[1].heardAt, undefined);
  assert.equal(out[2].heardAt, undefined);   // not taken for the next strum bar
  // a little early is still that bar's strum; near the bar's end is not
  assert.equal(fn(expected, [{ time: 9.75 }], bar)[0].heardAt, 9.75);
  assert.equal(fn(expected, [{ time: 10 + bar - 0.05 }], bar)[0].heardAt, undefined);
});

test('the drill is graded with it, marked once heard, and says so in its own words', () => {
  assert.match(js, /if \(drill\) heard = prDrillHeard\(state\.expected, heard, barLen\);/);
  assert.match(js, /struck\(s\) \|\| \(s\.time < now && \(!drill \|\| s\.time \+ barLen - DRILL_LATE < now\)\)/);
  assert.match(js, /bar\.duration - DRILL_LATE : beat \* 0\.4/);   // the chord check too
  assert.match(js, /Heard it ✓ Lift off and get ready for the next shape/);
  assert.match(js, /Shapes strummed: \$\{sc\.good\} of \$\{sc\.strokes\}/);
  assert.match(js, /'Chords heard' : 'Chords on beat 1'/);
});

test('the desktop app has the same practice script', () => {
  assert.ok(read('index.html').includes('function prDrillHeard(expected, heard, barLen)'));
});
