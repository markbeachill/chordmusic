'use strict';
// 5.31.0 (Mark: "a really long lead-in for the system to listen to itself is a waste"): Hear it once, then
// you; a timing check of 8 clicks in 4 seconds; a delay the count-in measured is kept on the device.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../src/finger-exercises');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('Hear it once, then you: the app plays the first round only', () => {
  const notes = [0, 1, 2].flatMap((round) => [0, 1, 2, 3].map((k) => ({ string: k, fret: 0, round })));
  const sounded = (sound) => F.spiderSchedule(notes, { sound, click: false }).events.filter((e) => e.kind === 'strum').map((e) => notes[e.noteIndex].round);
  assert.deepEqual([...new Set(sounded('once'))], [0]);
  assert.deepEqual([...new Set(sounded('demo'))], [0, 2], 'every other round, as before');
});

test('in the app: the choice, first in the list; the shorter check; the kept delay', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) assert.match(read(f), /<select id="prSound">\n\s*<option value="once">Hear it once(?: \(a bar\))?, then you<\/option>/);
  const js = read('web/pr_js.js');
  assert.match(js, /const hearIt = sound === 'demo' \|\| sound === 'once'( \|\| Boolean\(ex\.ear\))?;/);
  assert.match(js, /\(sound === 'once' && (?:n\.round === 0|prFirstBar\(n\))\)/);
  assert.match(js, /const tempo = along \? 96 : 120, beats = 4, bars = along \? 8 : 2;/);
  assert.match(js, /function prKeepRunDelay\(state\)/);
  assert.match(js, /prDelaySave\(\{ ms: Math\.round\(state\.runDelay \* 1000\), date: todayKey\(\), how: 'count-in' \}\)/);
  assert.match(read('web/pr_markup.html'), /keep quiet for 4 seconds\.<\/strong> The app plays 8 clicks/);
});

test('5.31.0: version, release notes, handover and guide', () => {
  const pkg = require('../package.json');
  assert.ok(pkg.version.localeCompare('5.31.0', undefined, { numeric: true }) >= 0);
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.match(read('CHANGELOG.md'), /^## v5\.31\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.31\.0 \| 2026-12-09 \|.*test\/v5310\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5310\.test\.js/);
  assert.match(read('docs/user-guide.md'), /Hear it once(?: \(a bar\))?, then you/);
});
