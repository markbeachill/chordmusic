// 5.73.0: chord patterns by ear: a little song for each, your own songs, what songs change, and more by number
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const EP = require('../src/ear-patterns');
const EQ = require('../src/ear-quiz');
const PL = require('../src/practice-catalog');
const SP = require('../src/song-practice');
const lib = require('../src/song-library');
const parse = require('../src/parser');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
let seed = 11;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, 'D#': 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const SONG = ['C', 'Am', 'F', 'G7'];
// shapes that name themselves: every chord its own notes
const shapes = (family, extra = []) => Object.fromEntries([...new Set([...EQ.chordsNeeded(family, SONG), ...SONG, ...extra])].map((name) => {
  const [, root, tail] = name.match(/^([A-G][#b]?)(.*)$/);
  const at = 60 + PC[root];
  return [name, [at + 7, at, at + (tail.startsWith('m') ? 3 : 4), at + (tail.includes('7') ? 10 : 12)]];
}));
const nameOf = (all, notes) => Object.keys(all).find((n) => JSON.stringify(all[n]) === JSON.stringify(notes));
const FAMILIES = ['uke', 'baritone', 'guitar'];
const set = (family, level, more = {}) => ({ family, level, rand, shapes: shapes(family), sequence: SONG, chords: EQ.chordsFor(family), ...more });
const heard = (q, all) => { const bars = []; for (const s of q.sounds) if (!s.tune && s.bar !== undefined) bars[s.bar] = nameOf(all, s.notes); return bars; };

test('the little songs: a line and a bar of tune for each chord, in four beats, easy to sing', () => {
  assert.equal(EP.EAR_PATTERNS.length, 8);
  for (const p of EP.EAR_PATTERNS) {
    assert.equal(p.words.length, p.numbers.length, p.id);
    assert.equal(p.tune.length, p.numbers.length, p.id);
    const notes = EP.tuneNotes(p);
    for (const n of notes) { assert.ok(n.midi >= 60 && n.midi <= 72, `${p.id}: ${n.midi}`); assert.ok(n.at + n.len <= 4.001, p.id); }
    p.words.forEach((w, i) => assert.equal(Boolean(w), notes.some((n) => n.bar === i), `${p.id} bar ${i + 1}: words where there's a tune`));
  }
  assert.equal(new Set(EP.EAR_PATTERNS.map((p) => p.numbers.join(' '))).size, 8);
});

test('the library\'s Chord Pattern Songs is the same songs, and every pattern is found in it', () => {
  const song = lib.readSong(path.join(ROOT, 'public domain songs', 'Public Domain Songs', 'Chord Pattern Songs'));
  assert.equal(song.content.replace(/\r\n/g, '\n').trim(), EP.songText().trim());
  assert.equal(song.settings.song.licence, 'public-domain');
  const found = EP.songPatterns(parse(song.content));
  assert.deepEqual(found.map((x) => x.id).sort(), EP.EAR_PATTERNS.map((p) => p.id).sort());
});

test('numbers and patterns in a song: 7ths count, a held bar counts, a word split by a chord is whole, minor songs have none', () => {
  const C = { name: 'C', tonic: 0, mode: 'major' };
  assert.deepEqual(['C', 'Dm7', 'F', 'G7', 'Am', 'Bb', 'E7'].map((c) => EP.numberOf(c, C)), ['1', '2m', '4', '5', '6m', '♭7', '3']);
  const found = EP.songPatterns(parse('[G]Hel[G]lo my [C]old friend, a[D7]gain we\'re [G]home'));
  const three = found.find((x) => x.id === 'three');
  assert.equal(three.key, 'G');
  assert.deepEqual(three.chords, ['G', 'C', 'D7', 'G']);
  assert.match(three.words[2], /^again/);
  assert.deepEqual(EP.songPatterns(parse('[Am]la [Dm]la [E7]la [Am]la')), []);
  assert.deepEqual(EP.songPatterns([]), []);
  const plan = SP.songPlan({ title: 'T', ir: parse('[C]a [F]b [G]c [C]d'), changes: [] });
  assert.equal(plan.patterns[0].id, 'three');
});

test('every answer is a button, and what plays is what the strip says', () => {
  for (const family of FAMILIES) for (const kind of ['number', 'progression', 'pattern', 'variation', 'song']) for (let level = 1; level <= EQ.kindOf(kind).levels.length; level += 1) for (let r = 0; r < 15; r += 1) {
    const o = set(family, level);
    const round = EQ.makeRound(kind, o);
    assert.equal(round.length, 10);
    for (const q of round) {
      const where = `${family} ${kind} ${level} ${q.line}`;
      const ids = (q.options || EQ.options(kind, o)).map((x) => x.id);
      for (const a of q.answers || [q.answer]) assert.ok(ids.includes(a), `${where}: ${a}`);
      assert.ok(q.sounds.every((s) => s.at >= 0 && s.at < q.length && s.notes), where);
      if (kind === 'pattern' || kind === 'variation' || (kind === 'song' && level > 3)) assert.deepEqual(heard(q, o.shapes), q.strip.map((c) => c.sub), where);
      if (kind === 'pattern') assert.equal(q.strip.map((c) => c.text).join(' '), EQ.patternById(q.answer).numbers.join(' '), where);
      if (kind === 'variation') {
        const changed = q.strip.map((c, i) => (c.text === q.before[i].text ? null : i)).filter((i) => i !== null);
        if (level === 1) assert.deepEqual(changed, q.answer === 'same' ? [] : [Number(q.answer) - 1], where);
        if (level === 2) { assert.equal(changed.length, 1); assert.equal(q.strip[changed[0]].text, q.answer, where); assert.equal(q.before[changed[0]].text, '?'); }
        if (level === 3) assert.equal(changed.length, q.answer === 'plain' ? 0 : 1, where);
      }
    }
  }
});

test('a line by number in another key keeps its numbers, and says the key it has moved to', () => {
  const keys = EQ.otherKeys(SONG, 'uke');
  assert.equal(keys[0].name, 'C');
  assert.deepEqual(keys.find((k) => k.name === 'G').chords, ['G', 'Em', 'C', 'D7']);
  assert.deepEqual(EQ.otherKeys(['Am', 'Dm', 'E7', 'Am'], 'uke').find((k) => k.name === 'Em').chords, ['Em', 'Am', 'B7', 'Em']);
  for (const q of EQ.makeRound('song', set('uke', 5))) assert.notEqual(q.key, 'C');
  for (const q of EQ.makeRound('song', set('uke', 4))) assert.equal(q.key, 'C');
});

test('a song of your own takes the little song\'s place: its name, its chords and words, then another key', () => {
  const anchors = { three: { id: 'three', title: 'My Song', key: 'G', chords: ['G', 'C', 'D7', 'G'], words: ['a', 'b', 'c', 'd'] } };
  const o = set('uke', 1, { anchors, shapes: shapes('uke', ['D7']) });
  assert.equal(EQ.options('pattern', o)[0].label, 'My Song');
  const [song, chords, moved] = [0, 1, 2].map((phase) => EQ.example('pattern', 'three', { ...o, phase }));
  assert.deepEqual(song.words, ['a', 'b', 'c', 'd']);
  assert.ok(!song.sounds.some((s) => s.tune), 'no tune to play: you sing it');
  assert.deepEqual(chords.strip.map((c) => c.sub), ['G', 'C', 'D7', 'G']);
  assert.notEqual(moved.key, 'G');
  const little = EQ.example('pattern', 'pop', { ...o, phase: 0 });
  assert.equal(little.sounds.filter((s) => s.tune).length, EP.tuneNotes(EP.patternById('pop')).length);
});

test('on the page, in both apps, and written up', () => {
  for (const f of ['web/pr_markup.html', 'index.html']) assert.ok(read(f).includes('id="prQuizAnchors"'), f);
  for (const f of ['web/app.html', 'index.html']) assert.match(read(f), /window\.ukemusicPatternByEar\(plan, /, f);
  assert.match(read('web/pr_js.js'), /quiz\?\.list && !quiz\.done \? `Question/, 'an example isn\'t a question with a number');
  const guide = read('docs/user-guide.md');
  for (const p of EP.EAR_PATTERNS) assert.ok(guide.includes(`| ${p.name} |`) && guide.includes(`| ${p.title} |`), p.title);
  for (const id of ['ear-pattern', 'ear-variation']) assert.equal(PL.exercise(id).cat, 'ear');
  assert.match(read('CHANGELOG.md'), /^## v5\.73\.0 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.73\.0 \|/m);
});
