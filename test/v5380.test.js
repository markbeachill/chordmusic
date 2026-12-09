'use strict';
// 5.38.0 (Mark's UI checklist, step 4): ear training on the picking layout, with the microphone.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');
const NL = require('../src/note-exercises');
const help = require('../src/practice-help');
const fn = (name, args = []) => new Function(...args, `${js.slice(js.indexOf(`function ${name}`), js.indexOf('\n        }\n', js.indexOf(`function ${name}`)) + 10)}; return ${name};`);

test('ear training is a picking kind: the mic, the tab and the four sections', () => {
  assert.match(js, /const PICK_KINDS = \[[^\]]*'ear'\]/);
  assert.match(js, /\['scale', 'melody', 'ear'\]\.includes\(\$p\('prNotesKind'\)\.value\)/, 'a wrong note is a wrong fret or string');
  assert.match(js, /const hearIt = [^;]*Boolean\(ex\.ear\)/, 'the phrase and the answer are the app\'s: not marked');
  assert.match(js, /\$p\('prNotesKind'\)\.value === 'ear'\);\s+\/\/ 5\.38\.0: ear training plays/, 'no Show me');
});

test('each phase fills whole bars', () => {
  const pad = fn('prEarBars')();
  const tuning = [67, 60, 64, 69];
  for (const length of [2, 3, 4, 5, 6]) {
    const notes = pad(NL.callResponseNotes({ tuning, length, phrases: 1, rand: () => 0.7 }), 4);
    assert.equal(notes.length % 4, 0);
    for (let b = 0; b < notes.length; b += 4) assert.equal(new Set(notes.slice(b, b + 4).map((n) => n.phase)).size, 1, `bar ${b / 4} is one phase (length ${length})`);
    const played = notes.filter((n) => !n.gap);
    assert.equal(played.length, length * 3);
    assert.ok(notes.filter((n) => n.gap).every((n) => n.rest && n.audible === false));
  }
});

test('under the answer: what you played back at the same place', () => {
  const notes = fn('prEarBars')()(NL.callResponseNotes({ tuning: [67, 60, 64, 69], length: 3, phrases: 1, rand: () => 0.7 }), 4);
  const yours = fn('prEarYours', ['pr'])({ ex: { ear: true, notes } });
  assert.equal(notes[8].phase, 'answer');
  assert.equal(yours(8), 4);
  assert.equal(notes[4].phase, 'you');
  assert.equal(yours(4), 4, 'any other note: itself');
});

test('the goal is about the notes', () => {
  assert.match(help.forExercise('ear').goal, /note for note/);
  assert.equal(help.forExercise('chord-change').goal, 'Make each change cleanly without a gap in the beat.');
});
