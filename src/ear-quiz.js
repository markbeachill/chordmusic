// 5.71.0: the listening exercises (My Practice, Ear training): hear something, tap what it was, see and
// hear the answer. No microphone and nothing to play. Ten questions a round.
// 5.72.0: a group of their own, a card each (they were six kinds of one exercise, What do you hear?),
// and six more: the home chord, the chords by number, a progression, a song's changes, strums, and singing.
//
//   KINDS          the kinds in order: { id, ex (its exercise in the catalog), name, ask, help, levels? }
//   chordsFor      the four chords of "Which chord?" for an instrument's family
//   options        a kind's answer buttons: [{ id, label, note? }]: the same all through a round
//   question       one question: { answer | answers + blanks, sounds: [{ at, notes, bar? }], length,
//                  dots?, chords?, strip?, options?, ask, said }
//   example        what an answer button plays before Start
//   makeRound      ten of them, the answers mixed: each one comes up, none more than twice running
//   nextUp         what to try next, once two rounds running were 8 of 10 or better: { level } or { kind }
//
// sounds: at: seconds; notes: a MIDI note for each string that sounds (undefined for the rest), as the
// player takes them; bar: the box of the strip it belongs to (lit while it plays).
// strip: the boxes in the picture: [{ text, sub, home?, up? }]; blanks: the ones to fill in, in order.
// Pure (test/v5710.test.js, test/v5720.test.js).
const { placeNotes, noteName } = require('./note-exercises');
const { KEY_NOTES, PROGRESSIONS } = require('./practice-catalog');
const { EAR_PATTERNS, patternById, patternOf, numberOf, tuneNotes } = require('./ear-patterns');
const { rankKeys, transposeChordInKey } = require('./keys');
const { transposeChord } = require('./transpose');

const QUESTIONS = 10;
const GOOD = 8;
const KINDS = [
  { id: 'updown', ex: 'ear-updown', name: 'Higher or lower?', ask: 'Two notes: is the second higher or lower?', help: 'Two notes, one after the other. The first few are far apart, then they come closer, down to a fret.' },
  { id: 'string', ex: 'ear-string', name: 'Which string?', ask: 'One open string: which is it?', help: 'One open string at a time. It helps you tune, and find the string without looking.' },
  { id: 'quality', ex: 'ear-quality', name: 'Major or minor?', ask: 'One chord: major or minor?', help: 'Major sounds bright, minor sounds darker. Tap both to hear them on the same root before you start.' },
  { id: 'chord', ex: 'ear-chord', name: 'Which chord?', ask: 'One strum: which chord is it?', help: 'The four chords most songs start with.' },
  { id: 'change', ex: 'ear-change', name: 'Did it change, and to what?', ask: 'Two bars: what is the second?', help: 'Two bars of strumming. The first chord is named; say whether it changed, and to what. This is how you work out a song by ear.' },
  { id: 'home', ex: 'ear-home', name: 'Find home', ask: 'Four bars: does it sound finished?', help: 'Home is the chord a song comes to rest on. When it lands there it sounds finished; anywhere else it sounds as if more is coming.', levels: ['Does it sound finished?', 'Which bar is home?'] },
  { id: 'number', ex: 'ear-number', name: '1, 4 or 5?', ask: 'Which number is the last chord?', help: 'First you hear the key: 1, 4, 5, 1. Then one chord. 1 is home, 5 pulls back to home, 4 is a step away, and 6m is the sad one. The numbers work in every key.', levels: ['1 or 5', '1, 4 or 5', '1, 4, 5 or 6m', 'And 2m and ♭7'] },
  { id: 'progression', ex: 'ear-progression', name: 'Name the progression', ask: 'Fill the gap', help: 'First you hear the key: 1, 4, 5, 1. Then four bars with gaps to fill. Most songs are made of these few patterns. Tap a box you filled to change it.', levels: ['One gap', 'Two gaps', 'All four bars', 'With 2m and ♭7'] },
  { id: 'pattern', ex: 'ear-pattern', name: 'Which song does it go like?', ask: 'Which song does it go like?', help: 'Each song is one chord pattern. Before you start, tap a song to hear it with its words, then press the button for just its chords, then for the same chords in another key. Once you know a song for each pattern, you can measure other songs by them.', levels: ['Three to start with', 'Four with a sad chord', 'Blues, country and friends', 'Any of the eight'] },
  { id: 'variation', ex: 'ear-variation', name: 'What changed?', ask: 'Which bar changed?', help: 'Songs often use a pattern with one chord swapped, often for one that does the same job: 2m for 4, or 6m for 1. First you hear the pattern as written, then again with a change, or without one. The blues level plays one of four common versions, once.', levels: ['Which bar changed?', 'What did it change to?', 'Versions of the blues'] },
  { id: 'song', ex: 'ear-song', name: 'Hear the changes in a song', ask: 'Which bar does it change in?', help: 'The chords come from Chords, in order (in Settings). Practise this song, on a song, fills them in from the song. First hear when it changes, then to what, then a whole line, then the line by number.', levels: ['When does it change?', 'What does it change to?', 'A whole line', 'By number', 'By number, in another key'] },
  { id: 'strum', ex: 'ear-strum', name: 'Which strum was that?', ask: 'Two bars: which strum is it?', help: 'A quiet click marks the beat. Count 1 & 2 & 3 & 4 & as you listen, and notice where the hand misses the strings.', levels: ['Easy to tell apart', 'Closer', 'Nearly the same'] },
  { id: 'interval', ex: 'ear-interval', name: 'How far apart?', ask: 'Two notes: how far apart?', help: 'Two notes, then both together. The distance between two notes is called an interval.' },
  { id: 'sing', ex: 'ear-sing', name: 'Sing it back', ask: 'Listen, sing it back, then hear it again to check', help: 'The chord gives you the key, then a short tune. Any octave is fine, and so is humming. You are the judge: the app doesn’t listen here. Do is always the home note, whatever the key.', levels: ['So and mi, then la', 'And do and re', 'The whole scale'] }
];
const INTERVALS = [
  { id: '2', label: 'Second', note: '2 frets' }, { id: '4', label: 'Third', note: '4 frets' },
  { id: '7', label: 'Fifth', note: '7 frets' }, { id: '12', label: 'Octave', note: '12 frets' }
];
const KEYS_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const ROOTS = ['C', 'D', 'E', 'G', 'A'];

// ── Keys and numbers ──
const NUMBERS = { 1: 0, 4: 3, 5: 4, '6m': 5 };   // a number's place in the key
const MORE = ['1', '2m', '4', '5', '6m', '♭7'];   // 5.73.0: and the two that songs use next
const FLAT7 = { C: 'Bb', G: 'F', D: 'C', F: 'Eb', A: 'G' };
const NUMBER_NOTES = { 1: 'home', 4: 'away', 5: 'pulls home', '6m': 'the sad one', '2m': 'leads to 5', '♭7': 'a step down' };
/** The keys the questions use: the ones a player of this instrument meets first */
const keysFor = (family) => (family === 'uke' ? ['C', 'G', 'F', 'D'] : ['G', 'D', 'C', 'A']);
/** A number's chord in a key: ('5', 'C') -> 'G'; ('6m', 'C') -> 'Am' */
const chordAt = (number, key) => (number === '♭7' ? FLAT7[key] : number === '2m' ? `${KEY_NOTES[key][1]}m` : KEY_NOTES[key][NUMBERS[number]] + (number === '6m' ? 'm' : ''));
/** Every chord the questions can need on an instrument, so the caller can look their shapes up */
const chordsNeeded = (family, sequence = '') => [...new Set([...chordsFor(family), ...ROOTS, ...ROOTS.map((r) => `${r}m`), ...keysFor(family).flatMap((k) => MORE.map((n) => chordAt(n, k))), ...otherKeys(sequence, family).flatMap((k) => [...k.chords, ...k.first])])];

// Does it sound finished?: from home, and back (or not)
const FINISHED = ['1 4 5 1', '1 5 4 1', '1 6m 5 1', '1 1 5 1'];
const OPEN = ['1 4 1 5', '1 6m 4 5', '1 1 4 5', '1 5 1 4'];
// Which bar is home?: home in one bar only
const HOME_AT = [['1 4 5 5', '1 4 5 4', '1 5 4 5'], ['5 1 4 5', '4 1 5 5', '4 1 4 5'], ['4 5 1 5', '4 5 1 4', '5 5 1 4'], ['4 5 5 1', '4 4 5 1', '5 4 5 1']];
// Common progressions' own, in the numbers used here (a 5 with a 7th is a 5), and three more as common
const LINES = [...new Set([...PROGRESSIONS.filter((p) => !p.minor).map((p) => p.degrees.map((d) => String(d).replace(/:7$/, '').replace(/^6$/, '6m'))).filter((d) => d.every((n) => n in NUMBERS)).map((d) => d.join(' ')), '1 4 6m 5', '1 1 4 5', '1 4 1 1'])];
// 5.73.0: four bars with 2m or ♭7 in them
const MORE_LINES = ['2m 5 1 1', '1 ♭7 4 1', '1 6m 2m 5', '6m 2m 5 1', '1 4 2m 5', '1 ♭7 1 5', '1 1 ♭7 4', '1 5 2m 4'];
// Which song does it go like?: the patterns at each level; any of the eight asks with three it's taken for
const SETS = [['three', 'pop', 'rock'], ['pop', 'fifties', 'sad', 'twofive'], ['three', 'country', 'rock', 'blues'], ['three', 'pop', 'fifties', 'blues']];
const TAKEN_FOR = { three: ['country', 'rock', 'twofive'], pop: ['fifties', 'sad', 'country'], rock: ['three', 'country', 'pop'], fifties: ['pop', 'sad', 'twofive'], sad: ['pop', 'fifties', 'twofive'], twofive: ['three', 'sad', 'fifties'], country: ['three', 'rock', 'pop'], blues: ['country', 'three', 'rock'] };
// What changed?: a chord, and the ones other songs put in its place
const SWAPS = { 1: ['6m'], 4: ['2m', '♭7'], 5: ['♭7', '4'], '6m': ['4', '1'], '2m': ['4'], '♭7': ['5', '4'] };
const BLUES = [
  { id: 'plain', label: 'Plain', note: 'as written', bar: null },
  { id: 'quick', label: 'Quick change', note: 'bar 2 goes to 4', bar: 1, to: '4' },
  { id: 'stays', label: 'Stays on 5', note: 'bar 10 is 5 again', bar: 9, to: '5' },
  { id: 'ends', label: 'Ends at home', note: 'bar 12 is 1', bar: 11, to: '1' }
];
const STRUMS = [
  [['D-D-D-D-', 'Downs'], ['DUDUDUDU', 'Down-up'], ['D-DU-UDU', 'Island']],
  [['D-DU-UDU', 'Island'], ['D-DUD-DU', 'Down, down-up, twice'], ['D---D-U-', 'Ballad']],
  [['D-DU-UDU', 'Island'], ['D-DUDUDU', 'Nothing missed after beat 1'], ['D-DU-UD-', 'Island, no last up'], ['D-DUD-DU', 'Down, down-up, twice']]
];
// Sing it back: so and mi first, then la, do and re, then the rest (the order Kodály teachers use)
const STEPS = { do: 0, re: 2, mi: 4, fa: 5, so: 7, la: 9, ti: 11, 'do’': 12 };
const SCALE_NUMBERS = { do: '1', re: '2', mi: '3', fa: '4', so: '5', la: '6', ti: '7', 'do’': '8' };
const TUNES = [
  ['so mi', 'so so mi', 'so mi so', 'so la so', 'so la so mi', 'mi so la so', 'so mi la so', 'so so la so', 'la so mi'],
  ['do re mi', 'mi re do', 'do mi so', 'so mi do', 'do re mi so', 'la so mi do', 'mi so re do', 'do do so so', 'mi re do re'],
  ['do re mi fa so', 'so fa mi re do', 'mi fa so mi', 'do mi fa so', 'so la ti do’', 'do’ ti la so', 'do’ so mi do', 'fa mi re do', 'so fa mi so']
];
const tuneKeys = (family) => (family === 'uke' ? ['C', 'D'] : ['G', 'A']);
const TUNE_VOICE = 8;   // a tune's own string, as in the player's songs, so that a strum doesn't stop it
const order = (id) => EAR_PATTERNS.findIndex((p) => p.id === id);
const NOTE_AT = { C: 60, D: 62, G: 55, A: 57 };

const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[0];
/** The level's place in the kind's list, 1 up; a kind with none has one */
const levelOf = (kind, level = 1) => Math.min((kindOf(kind).levels || ['']).length, Math.max(1, Math.floor(Number(level)) || 1));
/** What a round's score is kept under: the level's name, or the kind's */
const labelOf = (kind, level = 1) => (kindOf(kind).levels || [kindOf(kind).name])[levelOf(kind, level) - 1];
/** The chords a beginner knows: a baritone's and a guitar's are the G family (the same finger shapes) */
const chordsFor = (family) => (family === 'uke' ? ['C', 'Am', 'F', 'G'] : ['G', 'Em', 'C', 'D']);
/**
 * A song's chords to ask about: { chords (each once, six at most), pairs: [[from, to]], line: [chords] };
 * only ones with a shape. Fewer than two: the beginner's four instead (`own` is false)
 */
function songChords(sequence, { chords = chordsFor('uke'), shapes = {} } = {}) {
  const read = (list) => {
    const known = [...new Set(list.filter((c) => shapes[c]))].slice(0, 6);
    const line = list.filter((c) => known.includes(c)).filter((c, i, all) => c !== all[i - 1]);
    return { chords: known, line };
  };
  const given = Array.isArray(sequence) ? sequence : String(sequence || '').split(/[\s,|]+/).filter(Boolean);
  let { chords: known, line } = read(given);
  const own = known.length > 1;
  if (!own) ({ chords: known, line } = read(chords));
  // round and round: the last chord goes back to the first
  const pairs = line.map((c, i) => [c, line[(i + 1) % line.length]]).filter(([a, b]) => a !== b);
  return { chords: known, line, pairs, own };
}

/** The song's key and its chords as numbers: { key, numbers } for the whole list */
function byNumber(list) {
  const key = (rankKeys(list, { starts: list.slice(0, 1) })[0] || {}).key || null;
  return { key, numbers: key ? list.map((c) => numberOf(c, key)) : [] };
}
/** A song's chords in the keys this instrument meets first: [{ name, from, chords, first (the key, as four chords) }]; its own key leads */
function otherKeys(sequence, family) {
  const given = Array.isArray(sequence) ? sequence : String(sequence || '').split(/[\s,|]+/).filter(Boolean);
  const list = given.length > 1 ? given : chordsFor(family);
  const { key } = byNumber(list);
  if (!key) return [];
  const minor = key.mode === 'minor';
  const homes = minor ? ['A', 'E', 'D', 'B'] : keysFor(family);
  const steps = homes.map((h) => (KEYS_PC[h] - key.tonic + 12) % 12).filter((s) => s);
  const move = (c, by) => transposeChordInKey(c, by, key, (name, n) => transposeChord(name, n));
  return [0, ...steps].map((by) => {
    const name = move(key.name, by);
    const at = (semis) => move(transposeChordInKey(minor ? key.name.replace(/m$/, '') : key.name, semis, key, (n, k) => transposeChord(n, k)), by);
    return { name, from: key.name, chords: list.map((c) => move(c, by)), first: [name, at(5) + (minor ? 'm' : ''), at(7), name] };
  });
}

/** A pattern's button: your own song when you've chosen one, or the little song */
const songOption = (id, anchors = {}) => ({ id, label: anchors[id]?.title || patternById(id).title, note: patternById(id).name });

function options(kind, { tuning = [67, 60, 64, 69], chords = chordsFor('uke'), level = 1, sequence = '', shapes = {}, anchors = {} } = {}) {
  const at = levelOf(kind, level);
  const number = (id) => ({ id, label: id, note: NUMBER_NOTES[id] });
  if (kind === 'updown') return [{ id: 'high', label: 'Higher' }, { id: 'low', label: 'Lower' }];
  if (kind === 'string') {
    const names = tuning.map((m) => noteName(m));
    return tuning.map((m, s) => {
      const twin = names.findIndex((n, k) => n === names[s] && k !== s);   // a guitar has two E strings
      return { id: String(s), label: names[s], ...(twin >= 0 ? { note: m < tuning[twin] ? 'low' : 'high' } : {}) };
    });
  }
  if (kind === 'quality') return [{ id: 'major', label: 'Major' }, { id: 'minor', label: 'Minor' }];
  if (kind === 'interval') return INTERVALS.map((i) => ({ ...i }));
  if (kind === 'home') return at === 1 ? [{ id: 'yes', label: 'Finished' }, { id: 'no', label: 'More to come' }] : ['1', '2', '3', '4'].map((id) => ({ id, label: `Bar ${id}` }));
  if (kind === 'number') return [['1', '5'], ['1', '4', '5'], ['1', '4', '5', '6m'], MORE][at - 1].map(number);
  if (kind === 'progression') return (at === 4 ? MORE : ['1', '4', '5', '6m']).map(number);
  if (kind === 'pattern') return SETS[at - 1].map((id) => songOption(id, anchors));
  if (kind === 'variation') return at === 3 ? BLUES.map(({ id, label, note }) => ({ id, label, note })) : at === 2 ? MORE.map(number) : [{ id: 'same', label: 'No change' }, ...['2', '3', '4'].map((id) => ({ id, label: `Bar ${id}` }))];
  if (kind === 'strum') return STRUMS[at - 1].map(([id, note]) => ({ id, label: id, note }));
  if (kind === 'sing') return [{ id: 'yes', label: 'I had it' }, { id: 'no', label: 'Not yet' }];
  if (kind === 'song') {
    if (at === 1) return [{ id: 'same', label: 'No change' }, ...['2', '3', '4'].map((id) => ({ id, label: `Bar ${id}` }))];
    const known = songChords(sequence, { chords, shapes });
    if (at > 3) return [...new Set(byNumber(known.line).numbers)].map((n) => ({ id: n, label: n }));
    return known.chords.map((c) => ({ id: c, label: c }));
  }
  return chords.map((c) => ({ id: c, label: c }));
}

/**
 * One question whose answer is `answer`. k: how far into the round (0-9: it gets harder); shapes: each
 * chord's notes, string by string ({ C: [67, 60, 64, 72] }), for this instrument; level, family (for
 * the keys), sequence (a song's chords), names (solfa, numbers or letters) as the kind needs them
 */
function question(kind, answer, { k = 0, tuning = [67, 60, 64, 69], chords = chordsFor('uke'), shapes = {}, rand = Math.random, level = 1, family = 'uke', sequence = '', names = 'solfa', avoid = null, anchors = {}, phase = 1 } = {}) {
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const at = levelOf(kind, level);
  const sparse = (dots) => { const notes = new Array(tuning.length).fill(null); for (const d of dots) notes[d.string] = tuning[d.string] + d.fret; return notes; };
  // two notes, where you'd play them in the open position (the lowest strings of a guitar are lost on a phone)
  const pair = (from, to) => [from, to].map((m, i) => ({ ...placeNotes([m], tuning)[0], label: String(i + 1) }));
  const low = Math.max(Math.min(...tuning), 48), high = Math.max(...tuning) + 4;
  const reach = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((m) => placeNotes([m], tuning).length);
  const base = { kind, answer, ask: kindOf(kind).ask };
  if (kind === 'updown' || kind === 'interval') {
    const gap = kind === 'interval' ? Number(answer) : pick(k < 4 ? [7, 9, 12] : k < 7 ? [3, 4, 5] : [1, 2]);
    const lower = pick(reach.filter((m) => reach.includes(m + gap)));
    const [a, b] = kind === 'updown' && answer === 'low' ? [lower + gap, lower] : [lower, lower + gap];
    const dots = pair(a, b);
    const sounds = [{ at: 0, notes: sparse([dots[0]]) }, { at: 0.8, notes: sparse([dots[1]]) }];
    // together at the end, when they're on two strings
    if (kind === 'interval' && dots[0].string !== dots[1].string) sounds.push({ at: 1.7, notes: sparse(dots) });
    return { ...base, dots, sounds, length: kind === 'interval' ? 2.9 : 1.8, gap };
  }
  if (kind === 'string') {
    const dots = [{ string: Number(answer), fret: 0, label: noteName(tuning[Number(answer)]) }];
    return { ...base, dots, sounds: [{ at: 0, notes: sparse(dots) }], length: 1.6 };
  }
  if (kind === 'change') {
    const others = chords.filter((c) => shapes[c]);
    const start = pick(others.filter((c) => c !== answer));
    const second = answer === 'same' ? start : answer;
    const sounds = [start, second].flatMap((c, bar) => [0, 1, 2, 3].map((b) => ({ at: (bar * 4 + b) * 0.5, notes: shapes[c], soft: b > 0 })));
    return { ...base, answer: second, start, chords: [start, second], sounds, length: 4.4, ask: `It starts on ${start}. What is the second bar?`, options: options(kind, { chords }).map((o) => (o.id === start ? { ...o, note: 'no change' } : o)) };
  }
  // ── 5.72.0 ──
  const beat = 0.5;
  /** Bars of chords, two strums each, from `from` seconds; the last one rings */
  const play = (list, from = 0, beats = 2) => list.flatMap((c, bar) => Array.from({ length: beats }, (_, b) => ({ at: from + (bar * beats + b) * beat, notes: shapes[c], soft: b > 0, bar })));
  const key = pick(keysFor(family).filter((x) => MORE.every((n) => shapes[chordAt(n, x)])));
  /** The key first: 1 4 5 1, a strum each, then a gap. It lasts KEY_TIME seconds */
  const KEY_TIME = 2.7;
  const keyFirst = () => ['1', '4', '5', '1'].map((n, i) => ({ at: i * beat, notes: shapes[chordAt(n, key)], soft: true }));
  const numbered = (list) => list.map((n) => ({ text: n, sub: chordAt(n, key), ...(n === '1' ? { home: true } : {}) }));
  if (kind === 'home') {
    const line = pick((at === 1 ? (answer === 'yes' ? FINISHED : OPEN) : HOME_AT[Number(answer) - 1]).filter((l) => l !== avoid)).split(' ');
    const home = chordAt('1', key);
    return { ...base, line: line.join(' '), strip: line.map((n) => ({ text: chordAt(n, key), sub: n, ...(n === '1' ? { home: true } : {}) })), sounds: play(line.map((n) => chordAt(n, key))), length: 5,
      ask: at === 1 ? base.ask : 'Four bars: which one is home?',
      said: at === 1 ? (answer === 'yes' ? `finished, on ${home}, the home chord` : `more to come: home is ${home}, and it stopped on ${chordAt(line[3], key)}`) : `bar ${answer}, ${home}` };
  }
  if (kind === 'number') {
    const name = chordAt(answer, key);
    return { ...base, key, chords: [name], sounds: [...keyFirst(), { at: KEY_TIME, notes: shapes[name], bar: 0 }, { at: KEY_TIME + 2 * beat, notes: shapes[name], soft: true, bar: 0 }], length: KEY_TIME + 2.2, ask: `Home is ${key}. Which number is the last chord?`, said: `${answer}, which is ${name} when home is ${key}` };
  }
  if (kind === 'progression') {
    // (the last level: two gaps, and the answer is in one of them, so 2m and ♭7 do come up)
    const wanted = (at === 4 ? MORE_LINES : LINES).map((l) => l.split(' ')).filter((l) => l.join(' ') !== avoid && (at === 2 || at === 3 || l.includes(answer)));
    const line = pick(wanted);
    const places = [0, 1, 2, 3];
    const gaps = at === 4 ? (() => { const one = pick(places.filter((i) => line[i] === answer)); const two = pick(places.filter((i) => i !== one)); return [one, two].sort(); })() : at === 3 ? places : at === 1 ? [pick(places.filter((i) => line[i] === answer))] : (() => { const given = 1 + Math.floor(rand() * 3); return [1, 2, 3].filter((i) => i !== given); })();
    return { ...base, key, line: line.join(' '), strip: numbered(line), blanks: gaps, answers: gaps.map((i) => line[i]), sounds: [...keyFirst(), ...play(line.map((n) => chordAt(n, key)), KEY_TIME)], length: KEY_TIME + 5,
      ask: `Home is ${key}. ${gaps.length === 1 ? `What is bar ${gaps[0] + 1}?` : 'Fill the gaps, left to right'}`, said: `${line.join(' ')}, which is ${line.map((n) => chordAt(n, key)).join(' ')} when home is ${key}` };
  }
  /** Four bars, or the twelve of the blues a strum each, from `from` seconds */
  const bars = (list, from = 0) => (list.length > 4 ? play(list, from, 1) : play(list, from));
  const lasts = (list) => list.length * (list.length > 4 ? beat : 2 * beat);
  if (kind === 'pattern') {
    const p = patternById(answer);
    const mine = anchors[answer];
    const title = songOption(answer, anchors).label;
    // 0: the song, with its words (and its tune, for the little songs); 1: its chords in its key; 2, and every question: another key
    const own = mine && mine.chords.every((c) => shapes[c]) ? mine : null;
    const home = own ? own.key : family === 'uke' ? 'C' : 'G';
    const asked = pick(keysFor(family).filter((x) => MORE.every((n) => shapes[chordAt(n, x)]) && (phase !== 2 || x !== home)));
    const k2 = phase < 2 ? home : asked;
    const chordsHere = phase < 2 && own ? own.chords : p.numbers.map((n) => chordAt(n, k2));
    const strip = p.numbers.map((n, i) => ({ text: n, sub: chordsHere[i], ...(n === '1' ? { home: true } : {}) }));
    const line = p.numbers.join('\u00a0');   // (kept on one line)
    const facts = { ...base, key: k2, line: `${answer} ${k2}`, pattern: answer, strip };
    if (phase === 0) {
      const count = 0.55;   // a beat of the song
      const shift = home === 'C' ? 0 : -5;
      const strums = chordsHere.flatMap((c, bar) => [0, 2].map((b) => ({ at: (bar * 4 + b) * count, notes: shapes[c], quiet: true, bar })));
      const tune = own ? [] : tuneNotes(p).map((n) => { const notes = [...Array(TUNE_VOICE).fill(null), n.midi + shift]; return { at: (n.bar * 4 + n.at) * count, notes, tune: true, bar: n.bar }; });
      return { ...facts, sounds: [...strums, ...tune].sort((a, b) => a.at - b.at || (a.tune ? 1 : 0) - (b.tune ? 1 : 0)), words: own ? own.words : p.words, length: p.numbers.length * 4 * count + 0.8, said: `${title} (${p.name.toLowerCase()}), in ${k2}` };
    }
    return { ...facts, sounds: bars(chordsHere), length: lasts(p.numbers) + 1, options: at === 4 ? [answer, ...TAKEN_FOR[answer]].sort((a, b) => order(a) - order(b)).map((id) => songOption(id, anchors)) : undefined,
      said: `${title} (${p.name.toLowerCase()})${p.numbers.length > 4 ? '' : `, ${line}`}, in\u00a0${k2}` };
  }
  if (kind === 'variation') {
    const strip = (list, mark = -1) => list.map((n, i) => ({ text: n, sub: chordAt(n, key), ...(n === '1' ? { home: true } : {}), ...(i === mark ? { changed: true } : {}) }));
    const names = (list) => list.map((n) => chordAt(n, key));
    if (at === 3) {
      const plain = patternById('blues').numbers;
      const v = BLUES.find((b) => b.id === answer);
      const line = plain.map((n, i) => (i === v.bar ? v.to : n));
      return { ...base, key, line: `${answer} ${key}`, before: strip(plain), strip: strip(line, v.bar === null ? -1 : v.bar), sounds: bars(names(line)), length: lasts(line) + 1, ask: 'Which version of the blues is this?', said: v.bar === null ? 'the plain twelve bars' : `${v.label.toLowerCase()}, ${v.note}` };
    }
    // a pattern of four, and a bar of it (never the first) that can take the change
    const all = EAR_PATTERNS.filter((p) => p.numbers.length === 4).flatMap((p) => [1, 2, 3].flatMap((i) => (SWAPS[p.numbers[i]] || []).map((to) => ({ p, i, to }))))
      .filter(({ p, i, to }) => p.numbers[i - 1] !== to && p.numbers[i + 1] !== to);
    const fresh = (list) => pick(list.some((x) => x.p.id !== avoid) ? list.filter((x) => x.p.id !== avoid) : list);   // another pattern than last time, if one can
    const same = at === 1 && answer === 'same';
    const { p, i, to } = fresh(all.filter((x) => same || (at === 1 ? x.i === Number(answer) - 1 : x.to === answer)));
    const line = p.numbers.map((n, b) => (b === i && !same ? to : n));
    const GAP = 1.2;
    const before = strip(p.numbers);
    if (at === 2) before[i] = { ...before[i], text: '?', sub: `it was ${p.numbers[i]}` };
    const now = patternOf(line);
    return { ...base, key, line: p.id, pattern: p.id, before, strip: strip(line, same ? -1 : i), sounds: [...bars(names(p.numbers)), ...bars(names(line), lasts(line) + GAP)], length: 2 * lasts(line) + GAP + 1,
      ask: at === 1 ? `${p.name}, then again. Which bar changed?` : `${p.name}, then again. Bar ${i + 1} was ${p.numbers[i]}. What is it now?`,
      said: same ? 'no change' : `bar ${i + 1}, ${p.numbers[i]} to ${to} (${chordAt(p.numbers[i], key)} to ${chordAt(to, key)})${now ? `: that makes it ${now.name}` : ''}` };
  }
  if (kind === 'song') {
    const song = songChords(sequence, { chords, shapes });
    if (at === 2) {
      const [from, to] = pick(song.pairs.filter(([, b]) => b === answer));
      return { ...base, answer: to, start: from, chords: [from, to], sounds: play([from, to], 0, 4), length: 4.4, ask: `It starts on ${from}. What does it change to?` };
    }
    if (at > 2) {
      const first = Math.floor(rand() * song.line.length);
      // round the join, the same chord twice is one chord held: start after it instead
      const loop = song.line.length > 1 && song.line[0] === song.line[song.line.length - 1] ? song.line.slice(0, -1) : song.line;
      const places = [0, 1, 2, 3].map((i) => (first + i) % loop.length);
      const line = places.map((i) => loop[i]);
      if (at > 3) {   // 5.73.0: the same line by number, in its own key or another
        const all = otherKeys(song.line, family).filter((x) => [...x.chords, ...x.first].every((c) => shapes[c]));
        const here = (at === 5 && all.slice(1).length ? pick(all.slice(1)) : all[0]) || { ...otherKeys(song.line, family)[0], first: [] };
        const numbers = places.map((i) => byNumber(song.line).numbers[i]);
        const names = places.map((i) => here.chords[i]);
        const start = here.first.length ? KEY_TIME : 0;
        const p = patternOf(numbers);
        return { ...base, line: `${line.join(' ')} ${here.name}`, key: here.name, strip: numbers.map((n, i) => ({ text: n, sub: names[i], ...(/^1m?$/.test(n) ? { home: true } : {}) })), blanks: [1, 2, 3], answers: numbers.slice(1),
          sounds: [...here.first.map((c, i) => ({ at: i * beat, notes: shapes[c], soft: true })), ...play(names, start)], length: start + 5,
          ask: `Home is ${here.name}. It starts on ${numbers[0]}. Fill in the rest`, said: `${numbers.join(' ')}, which is ${names.join(' ')} when home is ${here.name}${p ? `. That’s ${p.name.toLowerCase()}, as in ${p.title}` : ''}` };
      }
      return { ...base, line: line.join(' '), strip: line.map((c) => ({ text: c, sub: '' })), blanks: [1, 2, 3], answers: line.slice(1), sounds: play(line), length: 5, ask: `It starts on ${line[0]}. Fill in the rest, left to right`, said: line.join(' ') };
    }
    const [from, to] = pick(song.pairs);
    const turn = answer === 'same' ? 4 : Number(answer) - 1;
    const line = [0, 1, 2, 3].map((i) => (i < turn ? from : to));
    return { ...base, start: from, strip: line.map((c, i) => ({ text: c, sub: i === turn ? 'change' : '' })), sounds: play(line), length: 5, ask: `It starts on ${from}. Which bar does it change in?`, said: answer === 'same' ? `no change: ${from} all through` : `bar ${answer}, ${from} to ${to}` };
  }
  if (kind === 'strum') {
    const notes = shapes[chordsFor(family)[0]];
    const slot = 0.3;
    const strokes = [...`${answer}${answer}`].flatMap((c, i) => (c === '-' ? [] : [{ at: i * slot, notes, up: c === 'U', soft: i % 8 !== 0 }]));
    const clicks = Array.from({ length: 8 }, (_, i) => ({ at: i * 2 * slot, click: true, first: i % 4 === 0 }));
    return { ...base, chords: [chordsFor(family)[0]], sounds: [...strokes, ...clicks].sort((a, b) => a.at - b.at), length: 16 * slot + 0.4, said: STRUMS[at - 1].find(([id]) => id === answer)[1] };
  }
  if (kind === 'sing') {
    const tune = pick(TUNES[at - 1].filter((t) => t !== avoid)).split(' ');
    const fits = tuneKeys(family).filter((x) => shapes[x] && tune.every((n) => placeNotes([NOTE_AT[x] + STEPS[n]], tuning).length));
    const home = pick(fits);
    const midi = tune.map((n) => NOTE_AT[home] + STEPS[n]);
    const word = (n, i) => (names === 'numbers' ? SCALE_NUMBERS[n] : names === 'letters' ? noteName(midi[i]) : n);
    const START = 1.5;
    return { ...base, answer: 'yes', self: true, key: home, line: tune.join(' '), strip: tune.map((n, i) => ({ text: word(n, i), sub: '', up: STEPS[n] })), sounds: [{ at: 0, notes: shapes[home], soft: true }, ...midi.map((m, i) => ({ at: START + i * 0.6, notes: sparse(placeNotes([m], tuning)), bar: i }))], length: START + tune.length * 0.6 + 0.8, said: tune.map(word).join(' ') };
  }
  const roots = ROOTS.filter((r) => shapes[r] && shapes[`${r}m`]);
  const name = kind === 'quality' ? (() => { const root = pick(roots); return answer === 'minor' ? `${root}m` : root; })() : answer;
  return { ...base, chords: [name], sounds: [{ at: 0, notes: shapes[name] }], length: 1.9 };
}

/** The answers of a round: each option comes up at least once, and none more than twice running (three times, of two) */
function answers(ids, n, rand) {
  const most = ids.length > 2 ? 2 : 3;
  for (let tries = 0; tries < 200; tries += 1) {
    const list = Array.from({ length: n }, () => ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))]);
    const run = list.some((_, i) => i >= most && list.slice(i - most, i + 1).every((a) => a === list[i]));
    if (!run && ids.every((id) => list.filter((a) => a === id).length >= Math.min(2, Math.floor(n / ids.length)))) return list;
  }
  return Array.from({ length: n }, (_, i) => ids[i % ids.length]);
}
function makeRound(kind, { n = QUESTIONS, rand = Math.random, ...o } = {}) {
  const at = levelOf(kind, o.level);
  let ids = options(kind, o).map((x) => x.id);
  // Did it change?: about one in three stays on the same chord
  if (kind === 'change') ids = ['same', 'same', ...(o.chords || chordsFor('uke'))];
  if (kind === 'sing') ids = ['yes'];
  if (kind === 'pattern' && at === 4) ids = EAR_PATTERNS.map((p) => p.id);
  if (kind === 'variation' && at === 2) ids = ['2m', '4', '6m', '♭7', '1', '5'];
  if (kind === 'song' && at === 2) { const { pairs } = songChords(o.sequence, o); ids = [...new Set(pairs.map(([, to]) => to))]; }
  const phase = 2;   // (Which song does it go like? is asked in any key)
  let avoid = null;   // never the same four bars, or the same tune, twice running
  return answers(ids, n, rand).map((answer, k) => {
    const q = question(kind, answer, { ...o, k, rand, avoid, phase });
    avoid = q.line || null;
    return q;
  });
}

/** What an answer button plays before Start: a question with that answer; a gap's number or chord on its own */
function example(kind, id, o = {}) {
  const at = levelOf(kind, o.level);
  if (kind === 'progression') { const { ask, kind: _k, ...q } = question('number', id, { ...o, level: 4 }); return { ...q, kind, strip: [{ text: id, sub: q.chords[0], ...(id === '1' ? { home: true } : {}) }], chords: undefined }; }
  if (kind === 'song' && at > 3) { const song = songChords(o.sequence, o); const c = song.line[byNumber(song.line).numbers.indexOf(id)]; return { kind, answer: id, strip: [{ text: id, sub: c }], sounds: [{ at: 0, notes: o.shapes[c], bar: 0 }], length: 1.9, said: `${id}, which is ${c} in this song` }; }
  if (kind === 'variation' && at === 2) { const n = question('number', id, { ...o, level: 4 }); return { ...n, kind, strip: [{ text: id, sub: n.chords[0] }] }; }
  if (kind === 'song' && at > 1) return { kind, answer: id, ...(at === 2 ? { chords: [id] } : { strip: [{ text: id, sub: '' }] }), sounds: [{ at: 0, notes: o.shapes[id], bar: 0 }], length: 1.9, said: id };
  return question(kind, id, { ...o, k: 0, phase: kind === 'pattern' ? o.phase || 0 : 1 });
}

/** scores: [{ count, label }], oldest first -> { level } (this kind's next), { kind } (the next one) or null */
function nextUp(scores, kind, level = 1) {
  const at = levelOf(kind, level);
  const last = (scores || []).filter((s) => s.label === labelOf(kind, at)).slice(-2);
  if (last.length < 2 || !last.every((s) => s.count >= GOOD)) return null;
  if (kindOf(kind).levels && at < kindOf(kind).levels.length) return { level: at + 1, name: labelOf(kind, at + 1) };
  const next = KINDS[KINDS.findIndex((k) => k.id === kind) + 1];
  return next ? { kind: next, name: next.name } : null;
}

// ── 5.74.0: what a PC has room for: the shapes you heard, a word on each answer, the round so far ──
const CHORD_NAME = /^[A-G][#b]?(?![a-z]*[A-Z])/;
/** The chords in a question, each once, to draw as shapes (a tune: its home chord; a strum: the chord it's on) */
function shapesOf(q) {
  if (!q) return [];
  if (q.kind === 'sing') return q.key ? [q.key] : [];
  if (q.chords) return [...new Set(q.chords)];
  return [...new Set((q.strip || []).map((c) => [c.sub, c.text].find((t) => CHORD_NAME.test(t || ''))).filter(Boolean))].slice(0, 4);
}
/** An answer in a few letters, for its box in the round: '1 4 5 1', 'Am', 'D·DU ·UDU' */
function briefOf(q, list = []) {
  if (q.self) return '';
  if (q.blanks) return q.strip.map((c) => c.text).join(' ');
  if (q.kind === 'strum') return `${q.answer.slice(0, 4)} ${q.answer.slice(4)}`.replace(/-/g, '·');   // two lines, if there isn't room
  return (list.find((x) => x.id === q.answer) || { label: '' }).label;
}
const NUMBER_TIPS = { 1: '1 is home: it could stop there.', 4: '4 feels like stepping away from home.', 5: '5 pulls back: it wants to go home.', '6m': '6m is the sad one, close to home.', '2m': '2m leads on to 5.', '♭7': '♭7 is a step down from home.' };
const TIPS = {
  updown: 'Hum the first note, then the second. Did your voice go up or down?',
  string: 'Hum the note first, then look for the string.',
  quality: 'Major sounds bright, minor sounds darker.',
  chord: 'Look at the shape and hear it again, humming along.',
  change: 'Listen to the lowest notes: if they move, the chord moved.',
  home: 'Home is where the song could stop.',
  pattern: 'Sing the first words of the song over the chords. If they fit, that’s the one.',
  variation: 'Count the bars the first time, so you know where to listen the second.',
  song: 'Hum a low note along with each bar. When it stops fitting, the chord has changed.',
  strum: 'Count 1 & 2 & 3 & 4 & and notice where the hand misses the strings.',
  interval: 'Sing the two notes. A wider step is a bigger jump for your voice.',
  sing: 'Sing it slowly along with the boxes, then on your own.'
};
/** A word on the answer just given, and a tip for it: { word, tip }. given: the option, or one for each gap */
function remark(q, given, list = [], streak = 0) {
  const gaps = q.blanks ? q.answers.map((a, i) => (a === given[i] ? -1 : i)).filter((i) => i >= 0) : [];
  const right = q.blanks ? !gaps.length : given === q.answer;
  const numberTip = NUMBER_TIPS[q.blanks ? q.answers[gaps.length ? gaps[0] : 0] : q.answer];
  const tip = ['number', 'progression'].includes(q.kind) || (q.kind === 'song' && q.blanks) ? numberTip || TIPS.song : TIPS[q.kind];
  if (q.self) return { word: right ? 'You had it' : 'Not yet: hear it again', tip };
  if (right) return { word: streak > 1 ? `Right: ${streak} in a row` : 'Right', tip };
  const label = (id) => (list.find((o) => o.id === id) || { label: id }).label;
  if (q.blanks) {
    const [a, b] = gaps;
    if (gaps.length === 2 && given[a] === q.answers[b] && given[b] === q.answers[a]) return { word: `Nearly: you swapped ${q.answers[a]} and ${q.answers[b]}`, tip };
    if (q.blanks.length === 1) return { word: `You said ${given[0]}`, tip };
    return { word: `${q.blanks.length - gaps.length} of ${q.blanks.length} gaps right`, tip };
  }
  return { word: `You said: ${q.kind === 'strum' ? (list.find((o) => o.id === given) || {}).note : label(given)}`, tip };
}

module.exports = { shapesOf, briefOf, remark, KINDS, QUESTIONS, GOOD, LINES, MORE_LINES, SETS, STRUMS, TUNES, EAR_PATTERNS, patternById, kindOf, levelOf, labelOf, chordsFor, keysFor, chordAt, chordsNeeded, songChords, options, question, otherKeys, example, makeRound, nextUp };
