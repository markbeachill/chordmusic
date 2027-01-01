// 5.73.0: the chord patterns that songs share, by number and by song (My Practice, Ear training).
// Each has a little song written for ChordMusic: a line a chord, words that say where the chord goes,
// and a tune. Know one song for each pattern and you have something to measure every other song by.
//
//   EAR_PATTERNS   [{ id, name, numbers, title, words, tune, hint }]; the tunes are in C, a bar of
//                  {melody} a line ("Chord Pattern Songs" in the Public Domain Songs library is made
//                  of the same words and tunes: songText)
//   numberOf       a chord's number as the exercises write it: ('Dm', key of C) -> '2m'; ('Bb', C) -> '♭7'
//   patternOf      the pattern a list of numbers is, or null
//   songPatterns   the patterns in a song (its parsed text), each with that place's chords and words
// Pure (test/v5730.test.js).
const { numeral, songKeyGuess } = require('./progressions');
const { parseMelody } = require('./melody');

const EAR_PATTERNS = [
  { id: 'three', name: 'Three-chord trick', numbers: ['1', '4', '5', '1'], title: 'Down the Lane',
    words: ['One, we’re standing at the door,', 'Four, we’re down the lane,', 'Five, we’re turning round once more,', 'One, we’re home again.'],
    tune: ['C/2 E/2 E/2 E/2 E/2 F/2 G', 'A/2 A/2 G/2 F/2 F2', 'G/2 G/2 G/2 A/2 B/2 A/2 G', 'G/2 G/2 E/2 D/2 C2'],
    hint: 'away, pulled back, and home: folk, country and rock and roll' },
  { id: 'pop', name: 'Four-chord pop', numbers: ['1', '5', '6m', '4'], title: 'Round We Go',
    words: ['One is where we start from,', 'Five is far away,', 'Six is feeling sorry,', 'Four is on its way.'],
    tune: ['C E/2 E/2 E/2 G E/2', 'G G/2 F/2 D D', 'C C/2 C/2 D/2 E C/2', 'F F/2 F/2 A G'],
    hint: 'it never settles: 4 leads straight round to 1 again' },
  { id: 'rock', name: 'Rock flat seven', numbers: ['1', '♭7', '4', '1'], title: 'Hard Road',
    words: ['One foot on the hard road,', 'Seven’s stepping down,', 'Four is in the saddle,', 'One is back in town.'],
    tune: ['C/2 C/2 E/2 G/2 G G', 'F/2 F/2 F/2 D/2 F2', 'F/2 F/2 A/2 A/2 A F', 'G/2 G/2 E/2 D/2 C2'],
    hint: 'a step down from home, and back through 4' },
  { id: 'fifties', name: '50s', numbers: ['1', '6m', '4', '5'], title: 'Open Door',
    words: ['Stay with one a little while,', 'Six will make you sigh,', 'Four is like an open door,', 'Five will say goodbye.'],
    tune: ['G/2 G/2 G/2 E/2 F/2 G/2 G', 'E/2 E/2 E/2 D/2 C2', 'F/2 F/2 F/2 E/2 F/2 G/2 A', 'G/2 G/2 B/2 A/2 G2'],
    hint: 'the sad chord comes second, and 5 hangs at the end' },
  { id: 'sad', name: 'Sad four-chord', numbers: ['6m', '4', '1', '5'], title: 'Where the Rain Comes In',
    words: ['Six is where the rain comes in,', 'Four is growing light,', 'One is home, but not for long,', 'Five, and back to night.'],
    tune: ['A/2 A/2 A/2 G/2 A/2 C/2 A', 'A/2 A/2 G/2 F/2 F2', 'E/2 E/2 G/2 G/2 G/2 A/2 G', 'G/2 G/2 F/2 E/2 D2'],
    hint: 'the pop four, starting on the sad chord' },
  { id: 'twofive', name: 'Two-five-one', numbers: ['2m', '5', '1', '1'], title: 'On the Stair',
    words: ['Two is on the tiptoe,', 'Five is on the stair,', 'One is in the armchair,', 'glad to have you there.'],
    tune: ['D/2 F/2 A/2 A/2 A F', 'G/2 A/2 G/2 F/2 D2', 'E/2 E/2 G/2 G/2 E C', 'D/2 E/2 D/2 D/2 C2'],
    hint: 'a run-up to home, then it stays: jazz and old songs' },
  { id: 'country', name: 'Folk and country', numbers: ['1', '4', '1', '5'], title: 'Down the Track',
    words: ['One is rolling down the track,', 'Four is on the hill,', 'One comes rolling, rolling back,', 'Five is waiting still.'],
    tune: ['G/2 E/2 G/2 E/2 G/2 A/2 G', 'A/2 A/2 A/2 G/2 F2', 'G/2 E/2 G/2 E/2 D/2 E/2 C', 'D/2 D/2 E/2 F/2 D2'],
    hint: 'home comes back in the middle, and 5 is left hanging' },
  { id: 'blues', name: '12-bar blues', numbers: ['1', '1', '1', '1', '4', '4', '1', '1', '5', '4', '1', '5'], title: 'Stay for Four',
    words: ['Start out on the one chord,', 'and we stay there for four.', '', '', 'Up into the four chord,', 'then we go home once more.', '', '', 'Five is up on the hill,', 'four is coming back down,', 'one is home for a while,', 'five will take you around.'],
    tune: ['G/2 G/2 Eb/2 C/2 Eb C', 'C/2 C/2 Eb/2 Eb/2 C C', 'r4', 'r4', 'A\'/2 A/2 F/2 F/2 A F', 'A/2 A/2 F/2 Eb/2 C C', 'r4', 'r4', 'G\'/2 G/2 G/2 F/2 D D', 'F/2 F/2 F/2 Eb/2 C C', 'G\'/2 G/2 Eb/2 D/2 C C', 'D/2 D/2 F/2 D/2 G G'],
    hint: 'three lines of four bars: 1, then up to 4, then down from 5' }
];
const patternById = (id) => EAR_PATTERNS.find((p) => p.id === id) || null;

const ROMAN = { I: '1', II: '2', III: '3', IV: '4', V: '5', VI: '6', VII: '7' };
/** A chord's number in a key ({ tonic, mode }), its 7ths and the like left off; '' if it isn't a chord */
function numberOf(chord, key) {
  const m = String(numeral(chord, key)).match(/^([b#]?)(VII|VI|IV|V|III|II|I)([°ø+]?)/i);
  if (!m) return '';
  const minor = m[2] === m[2].toLowerCase() && !m[3];
  return `${m[1] === 'b' ? '♭' : m[1] === '#' ? '♯' : ''}${ROMAN[m[2].toUpperCase()]}${minor ? 'm' : m[3]}`;
}
const squash = (list, same = (a, b) => a === b) => list.filter((x, i) => !i || !same(x, list[i - 1]));
/** The pattern these bars are: as written, or with a bar held where the pattern holds it */
function patternOf(numbers) {
  const text = numbers.join(' ');
  return EAR_PATTERNS.find((p) => p.numbers.join(' ') === text) || null;
}

/** Notes of a little song: [{ bar, at (beats into the bar), len, midi }], in C */
function tuneNotes(pattern) {
  let prev = 64;
  return pattern.tune.flatMap((bar, i) => parseMelody(bar, { beats: 4, prev }).notes.filter((n) => n.midi !== null).map((n) => { prev = n.midi; return { bar: i, at: n.at, len: n.len, midi: n.midi }; }));
}

const CHORD_IN_C = { 1: 'C', '2m': 'Dm', 4: 'F', 5: 'G', '6m': 'Am', '♭7': 'Bb' };
/** All eight as one song in ChordMusic's own text: the library's "Chord Pattern Songs" */
function songText() {
  const part = (p) => {
    const lines = p.numbers.map((n, i) => `{melody: ${p.tune[i]}}\n[${CHORD_IN_C[n]}]${p.words[i].replace(/’/g, "'")}`.trimEnd());
    return `[[${p.title}: ${p.name}, ${p.numbers.join(' ')}]]\n${lines.join('\n')}`;
  };
  return `--START MUSIC--\n{tempo: 100}\n{time: 4/4}\n{D-DU-UDU}\n${EAR_PATTERNS.map(part).join('\n\n')}\n--END MUSIC--\n`;
}

/** The song as its chord changes in order, by part: [[{ chord, words }]] */
function changesOf(ir) {
  const parts = [];
  let part = null, last = null, sung = '', line = null;
  for (const node of ir || []) {
    if (node.type === 'structure' || node.type === 'keychange') { part = null; last = null; continue; }
    if (node.type === 'chord' && !node.noChord && node.content) {
      if (last) sung = last.words;
      if (!part) { part = []; parts.push(part); }
      if (!last || last.chord !== node.content) { last = { chord: node.content, words: '' }; part.push(last); }
    } else if (node.type === 'lyric') {
      // a chord in the middle of a word (A[G]mazing): the whole word goes with the chord
      const text = `${line !== null && node.line !== line ? ' ' : ''}${node.content || ''}`;
      line = node.line;
      const broken = last && !last.words && /^[a-z’']/i.test(text) && (sung.match(/[a-z’'-]+$/i) || [])[0];
      if (broken) { const was = part[part.length - 2]; if (was) was.words = was.words.slice(0, -broken.length); }
      if (last) last.words += `${broken || ''}${text}`;
      sung = last ? last.words : text;
    }
  }
  return parts;
}
const fewWords = (text) => {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  return words.length > 7 ? `${words.slice(0, 7).join(' ')}…` : words.join(' ');
};
/**
 * The patterns in a song: [{ id, key, chords, words }], each the first place it comes. chords: a
 * chord a bar, as the exercise plays it; words: what's sung on each (none for the blues)
 */
function songPatterns(ir, { key = null } = {}) {
  // a song that moves to another key: the part before it
  const moves = (ir || []).findIndex((n, i) => n.type === 'keychange' && ir.slice(0, i).some((m) => m.type === 'chord'));
  const nodes = moves > 0 ? ir.slice(0, moves) : (ir || []);
  const home = key && !key.guessed ? key : songKeyGuess(nodes);
  if (!home || home.mode === 'minor') return [];   // the patterns here are major ones
  const out = [];
  const parts = changesOf(nodes).map((p) => squash(p.map((c) => ({ ...c, number: numberOf(c.chord, home) })), (a, b) => a.number === b.number));
  for (const p of EAR_PATTERNS) {
    const steps = squash(p.numbers);
    const blues = p.id === 'blues';
    // the blues: the whole part, with or without the quick change and the last 5
    const isBlues = (list) => /^1 (4 1 )?4 1 5 4 1( 5)?$/.test(list.map((c) => c.number).join(' '));
    for (const part of parts) {
      let found = null;
      if (blues) found = isBlues(part) ? part : null;
      else for (let i = 0; i + steps.length <= part.length && !found; i += 1) if (steps.every((s, k) => part[i + k].number === s)) found = part.slice(i, i + steps.length);
      if (!found) continue;
      let at = -1;
      const bars = blues ? p.numbers.map((n) => ({ chord: found.find((c) => c.number === n).chord, words: '' }))
        : p.numbers.map((n, i) => { if (!i || n !== p.numbers[i - 1]) { at += 1; return found[at]; } return { chord: found[at].chord, words: '' }; });
      out.push({ id: p.id, key: home.name, chords: bars.map((b) => b.chord), words: bars.map((b) => fewWords(b.words)) });
      break;
    }
  }
  return out;
}

module.exports = { EAR_PATTERNS, patternById, patternOf, numberOf, tuneNotes, songText, songPatterns };
