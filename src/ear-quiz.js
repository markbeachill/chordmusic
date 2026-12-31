// 5.71.0: What do you hear? (My Practice, Scales & melody): hear something, tap what it was, see and
// hear the answer. No microphone and nothing to play. Six kinds, easiest first; ten questions a round.
//
//   KINDS          the kinds in order: { id, name, ask, help }
//   chordsFor      the four chords of "Which chord?" for an instrument's family
//   options        a kind's answer buttons: [{ id, label, note? }]: the same all through a round
//   question       one question: { answer, sounds: [{ at, notes }], length, dots?, chords?, options?, ask }
//   makeRound      ten of them, the answers mixed: each one comes up, none more than twice running
//   nextKind       the kind to try next, once two rounds running were 8 of 10 or better
//
// sounds: at: seconds; notes: a MIDI note for each string that sounds (undefined for the rest), as the
// player takes them. Pure (test/v5710.test.js).
const { placeNotes, noteName } = require('./note-exercises');

const QUESTIONS = 10;
const GOOD = 8;
const KINDS = [
  { id: 'updown', name: 'Higher or lower?', ask: 'Two notes: is the second higher or lower?', help: 'Two notes, one after the other. The first few are far apart, then they come closer, down to a fret.' },
  { id: 'string', name: 'Which string?', ask: 'One open string: which is it?', help: 'One open string at a time. It helps you tune, and find the string without looking.' },
  { id: 'quality', name: 'Major or minor?', ask: 'One chord: major or minor?', help: 'Major sounds bright, minor sounds darker. Tap both to hear them on the same root before you start.' },
  { id: 'chord', name: 'Which chord?', ask: 'One strum: which chord is it?', help: 'The four chords most songs start with.' },
  { id: 'change', name: 'Did it change, and to what?', ask: 'Two bars: what is the second?', help: 'Two bars of strumming. The first chord is named; say whether it changed, and to what. This is how you work out a song by ear.' },
  { id: 'interval', name: 'How far apart?', ask: 'Two notes: how far apart?', help: 'Two notes, then both together. The distance between two notes is called an interval.' }
];
const INTERVALS = [
  { id: '2', label: 'Second', note: '2 frets' }, { id: '4', label: 'Third', note: '4 frets' },
  { id: '7', label: 'Fifth', note: '7 frets' }, { id: '12', label: 'Octave', note: '12 frets' }
];
const ROOTS = ['C', 'D', 'E', 'G', 'A'];

const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[0];
/** The chords a beginner knows: a baritone's and a guitar's are the G family (the same finger shapes) */
const chordsFor = (family) => (family === 'uke' ? ['C', 'Am', 'F', 'G'] : ['G', 'Em', 'C', 'D']);

function options(kind, { tuning = [67, 60, 64, 69], chords = chordsFor('uke') } = {}) {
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
  return chords.map((c) => ({ id: c, label: c }));
}

/**
 * One question whose answer is `answer`. k: how far into the round (0-9: it gets harder); shapes: each
 * chord's notes, string by string ({ C: [67, 60, 64, 72] }), for this instrument
 */
function question(kind, answer, { k = 0, tuning = [67, 60, 64, 69], chords = chordsFor('uke'), shapes = {}, rand = Math.random } = {}) {
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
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
  // Did it change?: about one in three stays on the same chord
  const ids = kind === 'change' ? ['same', 'same', ...(o.chords || chordsFor('uke'))] : options(kind, o).map((x) => x.id);
  return answers(ids, n, rand).map((answer, k) => question(kind, answer, { ...o, k, rand }));
}

/** scores: [{ count, label }], oldest first (label: the kind's name) -> the next kind, or null */
function nextKind(scores, kind) {
  const i = KINDS.findIndex((k) => k.id === kind);
  const last = (scores || []).filter((s) => s.label === kindOf(kind).name).slice(-2);
  return last.length === 2 && last.every((s) => s.count >= GOOD) && KINDS[i + 1] ? KINDS[i + 1] : null;
}

module.exports = { KINDS, QUESTIONS, GOOD, kindOf, chordsFor, options, question, makeRound, nextKind };
