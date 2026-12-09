'use strict';
// 5.35.0 (Mark's UI checklist): strumming in the picking's four sections: whose turn and the chords (a
// karaoke strip), the chord shapes beside the strum boxes with what was heard in a row under them (one box
// under each stroke), and how it went. Learn a strum listens once, for one bar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PL = require('../src/practice-catalog');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const markup = read('web/pr_markup.html');
const css = read('web/pr_css.css');
const js = read('web/pr_js.js');

test('strumming shows section 1 and lays the stage out in four parts', () => {
  assert.match(js, /const strum4 = (?:pr\.mode === 'strum'|STRUM4\.includes\(pr\.mode\));/);
  assert.match(js, /\$p\('prFourTop'\)\.hidden = !strum4;/);
  assert.match(css, /\.practice\.pr-strum4 \.practice-stage \{ grid-template-areas: "aim" "mic" "top" "pic" "panel" "tips"; \}/);
  assert.match(css, /\.practice\.pr-strum4 \.practice-stage \{ grid-template-areas: "aim aim" "mic mic" "top top" "pic panel" "tips tips"; \}/);
  assert.match(js, /strum: \['shapes', 'steps'\], blues:/, 'the beat dots are in the strip');
});

test('what was heard sits under the strum boxes, one box a stroke', () => {
  assert.match(markup, /<div id="prSteps" class="k-steps pr-steps"[^>]*><\/div>\s*<div id="prStrumHeard" class="k-steps pr-steps pr-strum-heard"/, 'the same classes, so the same widths');
  const draw = js.slice(js.indexOf('function prDrawSteps'), js.indexOf('function prDrawBeats'));
  assert.match(draw, /\$p\('prStrumHeard'\)\.replaceChildren\(\.\.\.shown\.map/, 'a heard box for each stroke box shown');
  assert.match(js, /function prStrumHeardDraw\(state\)/);
  assert.ok(!/rows\.join\(''\)\}\$\{said/.test(js) || /(?:pr\.mode === 'strum'|STRUM4\.includes\(pr\.mode\)) \? '' : rows\.join\(''\)/.test(js), 'the two-bar rows are not drawn again in section 4 for strumming');
});

test('the heard row marks each stroke of the bar now playing', () => {
  const src = js.slice(js.indexOf('function prStrumHeardDraw'), js.indexOf('function prStrumHeardClear'));
  const cells = Array.from({ length: 8 }, () => ({ textContent: '', dataset: {} }));
  const row = { children: cells, classList: { toggle() {} } };
  const pr = { schedule: { bars: [{ time: 0, duration: 2 }, { time: 2, duration: 2 }] }, rhythmListenBars: new Set() };
  const $p = (id) => (id === 'prStrumHeard' ? row : { value: '60' });
  const draw = new Function('$p', 'pr', 'prSongTimeAt', 'performance', `${src}; return prStrumHeardDraw;`)($p, pr, () => 2.9, { now: () => 0 });
  const expected = [0, 2, 3, 5, 6, 7].map((slot) => ({ bar: 1, slot, slots: 8 }));
  draw({
    expected,
    graded: [{ bar: 1, slot: 0, result: 'hit', even: 0.01 }, { bar: 1, slot: 2, result: 'hit', even: -0.08 }, { bar: 1, slot: 3, result: 'missed' }, { bar: 0, slot: 0, result: 'missed' }],
    extra: [{ time: 2.25 }]
  });
  assert.deepStrictEqual(cells.slice(0, 4).map((c) => c.textContent), ['✓', '+', '−80', '–']);
  assert.deepStrictEqual(cells.slice(0, 4).map((c) => c.dataset.tone), ['ok', 'extra', 'off', 'miss']);
  assert.strictEqual(cells[5].textContent, '', 'not played yet');
});

test('the clean button gives way to the score when the microphone listens', () => {
  assert.match(js, /pr\.cleanHeard = e\.id === 'change-beat' \|\| STRUM4\.includes\(e\.mode\);/);   // 5.36.0: the chord changes too
  assert.match(js, /const timed = Boolean\(prDelay\(\)\) \|\| \((?:pr\.mode === 'strum'|prRhythmMode\(\)) && \$p\('prCountIn'\)\.checked\);/);
});

test('Learn a strum: one Listen bar, before the first round only', () => {
  const first = PL.strumStepBars('D-DU-UDU', ['C', 'Am', 'F', 'G']);
  assert.strictEqual(first.filter((b) => b.step === 'listen').length, 1);
  assert.strictEqual(first.length, 17);
  const later = PL.strumStepBars('D-DU-UDU', ['C', 'Am', 'F', 'G'], { listen: false });
  assert.strictEqual(later.filter((b) => b.step === 'listen').length, 0);
  assert.match(js, /PL\.strumStepBars\(pattern, chords, \{ listen: r === 0 \}\)/);
});

test('the desktop has the same practice screen', () => {
  const desk = read('index.html');
  for (const s of ['id="prStrumHeard"', 'function prStrumTop', 'pr-strum4']) assert.ok(desk.includes(s), s);
});
