// 5.48.0: picture mode, for the website's My Practice pictures only (tools/practice-pictures.js)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PSIM = require('../src/practice-picture');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.48.0: the made-up strummer is mostly in time, with a miss, late and early strokes and an extra', () => {
  const expected = Array.from({ length: 40 }, (_, i) => ({ time: 2 + i * 0.375, stroke: i % 4 === 3 ? 'X' : 'D', accent: i % 8 === 0 }));
  const heard = PSIM.rhythmHeard(expected);
  assert.ok(heard.length < expected.length + 3 && heard.length > expected.length - 5, 'about one each');
  const offs = expected.map((s) => heard.find((h) => Math.abs(h.time - s.time) < 0.1));
  assert.ok(offs.some((h) => !h), 'a miss');
  assert.ok(offs.some((h) => h && h.time - expected[offs.indexOf(h)].time > 0.06), 'a late one');
  assert.ok(offs.some((h) => h && h.time - expected[offs.indexOf(h)].time < -0.05), 'an early one');
  assert.ok(heard.some((h) => !offs.includes(h)), 'an extra stroke');
  assert.ok(heard.filter((h, i) => i && h.time < heard[i - 1].time).length === 0, 'in order');
  assert.deepEqual(PSIM.rhythmHeard(expected), heard, 'the same every time');
});

test('5.48.0: the made-up picker plays each note on its string, now and then the next string', () => {
  const expected = Array.from({ length: 30 }, (_, i) => ({ time: 2 + i * 0.5, index: i, string: i % 4 }));
  const heard = PSIM.pickHeard(expected, { strings: 4 });
  const wrong = heard.filter((h) => h.pick === 'wrong');
  assert.ok(wrong.length >= 1 && wrong.every((h) => h.heardString !== expected[h.forIndex].string && h.heardString >= 0 && h.heardString < 4));
  assert.ok(heard.filter((h) => h.pick === 'right').every((h) => h.heardString === expected[h.forIndex].string));
  assert.ok(heard.length < expected.length, 'a miss');
});

test('5.48.0: chord strums alternate from and to, with now and then not sure', () => {
  const strums = Array.from({ length: 12 }, (_, k) => PSIM.chordStrum(k, { from: 'C', to: 'F' }));
  assert.deepEqual(strums.slice(0, 4).map((s) => s.name), ['C', 'F', 'C', 'F']);
  assert.ok(strums.some((s) => s.name === null));
});

test('5.48.0: picture mode is off unless a picture script turns it on, and both apps have it', () => {
  const js = read('web/pr_js.js');
  assert.ok(!/pr\.picture\s*=\s*true/.test(js), 'nothing in the app turns it on');
  assert.match(js, /window\.ukemusicPracticePicture = \(on = true\) =>/);
  for (const fn of ['prEarStart', 'prStrokeEar', 'prNoteEar']) assert.match(js, new RegExp(`async function ${fn}\\([^)]*\\) \\{\\n\\s+if \\(pr\\.picture\\)`), `${fn} checks picture mode first`);
  assert.ok(read('index.html').includes('window.ukemusicPracticePicture'), 'the desktop app has the same practice code');
  assert.match(read('src/preload.js'), /practicePicture: require\('\.\/practice-picture'\)/);
  const scenes = require('../tools/practice-pictures').SCENES;
  assert.ok(scenes.length >= 12 && scenes.every(([name, phone, about]) => /^[a-z-]+$/.test(name) && typeof phone === 'boolean' && about));
});
