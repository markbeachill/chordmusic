// 5.22: hearing your picking (the Fingerpicking exercises and Chord arpeggios in My Practice).
//
// The strum ear (src/strum-ear.js) already hears every stroke, down to about 70 ms apart. A picked
// note is a stroke too, only softer, so the same onsetTracker finds them (with a lower threshold).
// What picking adds is which string: a note's own sound (a little before it and a little after it)
// is kept with it, and the string whose note grew most at that moment is the one you picked.
//
//   sampleRing      the last third of a second of sound, so a note's moment can be looked back at
//   WORKLET_SOURCE  onsetTracker and sampleRing in an AudioWorklet: each note posted with its sound
//   expectedNotes   the notes an exercise asks for, from its note list and the schedule it plays
//   candidates      what each string would sound at that moment (the shape held, or the same fret)
//   whichString     the string that was picked: 'right', 'wrong' (and which) or 'unsure'
//   cleanBar        a bar is clean when every note was heard, on time and on the right string
//   pickAdvice      a tip from the notes so far
//   pickSummary     the line at the end: heard, wrong string, missed, early or late
//
// It can't hear which finger picked a note (thumb, index and middle sound the same).
// Pure: no audio here. Unit tested (test/v5220.test.js).

const { onsetTracker } = require('./strum-ear');

/** The last `size` samples, by frame number: push(samples, startFrame); slice(from, to) -> Float32Array | null
 * (self-contained: the worklet runs its source) */
function sampleRing(size = 16384) {
  const buf = new Float32Array(size);
  let end = 0;   // the frame after the last sample kept
  return {
    push(samples, startFrame) {
      for (let i = 0; i < samples.length; i += 1) buf[(startFrame + i) % size] = samples[i];
      end = startFrame + samples.length;
    },
    slice(from, to) {
      from = Math.round(from); to = Math.min(Math.round(to), end);
      if (from < 0 || to - from < 64 || from < end - size) return null;
      const out = new Float32Array(to - from);
      for (let i = 0; i < out.length; i += 1) out[i] = buf[(from + i) % size];
      return out;
    },
    get end() { return end; }
  };
}

/** The sound before and after a note began, as frames of a ring: { before, after } (Float32Array or null)
 *   before: s looked at before the note (what was still ringing); after: s of the note itself, from
 *   skip s in (past the pluck's click). Self-contained, with its numbers inside: the worklet runs its
 *   source, and the web build renames anything outside it. */
function noteWindows(ring, time, sampleRate, { before = 0.06, after = 0.08, skip = 0.006 } = {}) {
  const at = Math.round(time * sampleRate);
  return {
    before: ring.slice(at - before * sampleRate, at),
    after: ring.slice(at + skip * sampleRate, at + (skip + after) * sampleRate)
  };
}

/** The worklet: every note, with the sound around it, posted with its time on the context's clock */
const WORKLET_SOURCE = `
const onsetTracker = ${onsetTracker.toString()};
const sampleRing = ${sampleRing.toString()};
const noteWindows = ${noteWindows.toString()};
class UkeNotes extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.tracker = onsetTracker({ sampleRate, hop: 128, minEdge: o.minEdge || 0.0012 });
    this.ring = sampleRing(Math.pow(2, Math.ceil(Math.log2(sampleRate * 0.4))));
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (input) {
      this.ring.push(input, currentFrame);
      for (const s of this.tracker.push(input, currentFrame / sampleRate)) {
        const w = noteWindows(this.ring, s.time, sampleRate);
        this.port.postMessage({ ...s, before: w.before, after: w.after, rate: sampleRate });
      }
    }
    return true;
  }
}
registerProcessor('uke-notes', UkeNotes);
`;

/** The notes asked for: [{ time, index, string, fret, shape, bar, slot, slots, stroke: 'N', accent: false }]
 * notes: the exercise's note list as played (from pr.from); schedule: spiderSchedule's;
 * heard(note): false for a note the app plays itself (the Hear it rounds), so it isn't asked of you */
function expectedNotes(notes, schedule, { heard = () => true } = {}) {
  const countIn = schedule.countInDuration || 0;
  const step = schedule.step || 0.5;
  const beats = schedule.beatsPerBar || 4;
  const perBar = Math.max(1, Math.round((60 / (schedule.tempo || 60)) * beats / step));
  const out = [];
  notes.forEach((note, i) => {
    if (!heard(note, i)) return;
    out.push({ time: countIn + i * step, index: i, string: note.string, fret: note.fret, shape: note.shape || null, round: note.round, bar: Math.floor(i / perBar), slot: i % perBar, slots: perBar, stroke: 'N', accent: false });
  });
  return out;
}

/** Each string's note (MIDI) when this note is due: the chord shape held, or the same fret on every string */
function candidates(note, tuning, shift = 0) {
  return tuning.map((open, s) => {
    let fret = note.fret || 0;
    if (s !== note.string && Array.isArray(note.shape)) {
      const f = note.shape[s];
      if (typeof f !== 'number' || f < 0) return null;   // a muted string in the shape: not a likely slip
      fret = f;
    }
    return { string: s, midi: open + fret + shift };
  });
}

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/** How strong one frequency is in a stretch of sound (a Hann window), as an amplitude */
function amplitudeAt(samples, sampleRate, freq) {
  if (!samples || !samples.length || freq >= sampleRate / 2) return 0;
  const n = samples.length;
  const w = (2 * Math.PI * freq) / sampleRate;
  let re = 0, im = 0, sum = 0;
  for (let i = 0; i < n; i += 1) {
    const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    re += samples[i] * h * Math.cos(w * i);
    im -= samples[i] * h * Math.sin(w * i);
    sum += h;
  }
  return Math.sqrt(re * re + im * im) / (sum || 1);
}

/** The best of a few frequencies a little either side (a string a little out of tune is still that string) */
function peakNear(samples, sampleRate, freq) {
  let best = 0;
  for (const cents of [-30, -15, 0, 15, 30]) best = Math.max(best, amplitudeAt(samples, sampleRate, freq * Math.pow(2, cents / 1200)));
  return best;
}

const HARMONICS = [1, 0.5, 0.33, 0.25];

/** How much a note grew from before to after: its first few harmonics, the lowest counting most.
 * What was ringing before fades, so only a note picked now grows. */
function growth(before, after, sampleRate, midi) {
  const f = hz(midi);
  let score = 0;
  HARMONICS.forEach((weight, k) => {
    const a = peakNear(after, sampleRate, f * (k + 1));
    const b = before ? peakNear(before, sampleRate, f * (k + 1)) : 0;
    score += weight * Math.max(0, a - 0.8 * b);
  });
  return score;
}

/**
 * Which string was picked, from the sound around a note.
 *   note: the note due ({ string, fret, shape }); tuning: the strings' open notes (MIDI)
 * -> { verdict: 'right' | 'wrong' | 'unsure', string (the one heard, for wrong), scores }
 * Strings that would sound the same note as the one due can't be told apart: that counts as right.
 */
function whichString({ before, after, sampleRate, note, tuning, shift = 0, margin = 1.5, floor = 0.0004 }) {
  if (!after) return { verdict: 'unsure', string: null, scores: [] };
  const list = candidates(note, tuning, shift);
  const scores = list.map((c) => (c ? growth(before, after, sampleRate, c.midi) : -1));
  const due = list[note.string];
  const dueScore = scores[note.string];
  let best = -1;
  scores.forEach((s, i) => { if (best < 0 || s > scores[best]) best = i; });
  if (best < 0 || scores[best] < floor) return { verdict: 'unsure', string: null, scores };
  if (best === note.string || (due && list[best] && list[best].midi === due.midi)) return { verdict: 'right', string: note.string, scores };
  if (scores[best] >= dueScore * margin) return { verdict: 'wrong', string: best, scores };
  return { verdict: 'unsure', string: best, scores };
}

/** A bar of notes, all graded: clean when every one was heard, within `band` s, and none on the wrong string */
function cleanBar(notes, band = 0.06) {
  if (!notes.length) return false;
  return notes.every((n) => n.result === 'hit' && Math.abs(n.error) <= band && n.pick !== 'wrong');
}

/** Clean bars in a row, as bars finish: { count, done } (done: `need` reached, and the count starts again) */
function barsInRow(count, clean, need = 5) {
  if (!clean) return { count: 0, done: false };
  const next = count + 1;
  return next >= need ? { count: 0, done: true } : { count: next, done: false };
}

const stringName = (names, s) => (names && names[s]) || `string ${s + 1}`;

/** A tip from the notes so far (graded: hit, missed, unheard; pick: right, wrong, unsure), or null */
function pickAdvice(graded, { names = null } = {}) {
  const done = graded.filter((n) => n.result);
  if (done.length < 8) return null;
  if (!done.some((n) => n.result === 'hit')) return 'It hasn’t heard a note yet: put the microphone near the instrument, and pick a little firmer.';
  // the wrong string, most often
  const wrong = done.filter((n) => n.pick === 'wrong');
  if (wrong.length >= 2 && wrong.length / done.length >= 0.15) {
    const pairs = {};
    for (const n of wrong) { const k = `${n.heardString}>${n.string}`; pairs[k] = (pairs[k] || 0) + 1; }
    const [key] = Object.entries(pairs).sort((a, b) => b[1] - a[1])[0];
    const [got, due] = key.split('>').map(Number);
    return `You often pick the ${stringName(names, got)} string when the ${stringName(names, due)} is due: slow down, and feel for the string before you pick it.`;
  }
  // a string often missed
  const byString = {};
  for (const n of done) { byString[n.string] = byString[n.string] || { of: 0, missed: 0 }; byString[n.string].of += 1; if (n.result === 'missed') byString[n.string].missed += 1; }
  const worst = Object.entries(byString).filter(([, v]) => v.of >= 3 && v.missed / v.of >= 0.5).sort((a, b) => b[1].missed / b[1].of - a[1].missed / a[1].of)[0];
  if (worst) return `Notes on the ${stringName(names, Number(worst[0]))} string are often missed (or too soft to hear): pick it a little firmer, from the knuckle.`;
  const hits = done.filter((n) => n.result === 'hit').slice(-16);
  if (hits.length >= 8) {
    const mean = hits.reduce((a, n) => a + n.error, 0) / hits.length;
    if (mean > 0.035) return 'You’re dragging (behind the click): keep the picking hand moving, and let the click lead.';
    if (mean < -0.035) return 'You’re rushing (ahead of the click): relax, and let each note ring until the next.';
    // two a beat: the notes between the beats, late or early against the ones on them
    const off = hits.filter((n) => n.slots > 4 && n.slot % 2 === 1);
    const on = hits.filter((n) => n.slots > 4 && n.slot % 2 === 0);
    if (off.length >= 4 && on.length >= 4) {
      const d = off.reduce((a, n) => a + n.error, 0) / off.length - on.reduce((a, n) => a + n.error, 0) / on.length;
      if (Math.abs(d) > 0.04) return `The notes between the beats come ${d > 0 ? 'late' : 'early'}: count “1 and 2 and” and pick on each word.`;
    }
  }
  return null;
}

/** The line at the end: "Heard 28 of 32 notes · 3 on the wrong string (mostly C for E) · 1 missed · in time" */
function pickSummary(graded, { names = null } = {}) {
  const done = graded.filter((n) => n.result);
  if (!done.length) return 'No notes heard: is the microphone near the instrument?';
  const hits = done.filter((n) => n.result === 'hit');
  const parts = [`Heard ${hits.length} of ${done.length} note${done.length === 1 ? '' : 's'}`];
  const wrong = done.filter((n) => n.pick === 'wrong');
  if (wrong.length) {
    const pairs = {};
    for (const n of wrong) { const k = `${n.heardString}>${n.string}`; pairs[k] = (pairs[k] || 0) + 1; }
    const [key, count] = Object.entries(pairs).sort((a, b) => b[1] - a[1])[0];
    const [got, due] = key.split('>').map(Number);
    parts.push(`${wrong.length} on the wrong string${wrong.length > 1 && count > 1 ? ` (mostly ${stringName(names, got)} for ${stringName(names, due)})` : ` (${stringName(names, got)} for ${stringName(names, due)})`}`);
  }
  const missed = done.filter((n) => n.result === 'missed').length;
  if (missed) parts.push(`${missed} missed`);
  if (hits.length >= 4) {
    const mean = hits.reduce((a, n) => a + n.error, 0) / hits.length;
    parts.push(Math.abs(mean) < 0.02 ? 'in time' : `${Math.round(Math.abs(mean) * 1000)} ms ${mean < 0 ? 'early' : 'late'} on average`);
  }
  return parts.join(' · ');
}

module.exports = { sampleRing, noteWindows, WORKLET_SOURCE, expectedNotes, candidates, amplitudeAt, growth, whichString, cleanBar, barsInRow, pickAdvice, pickSummary };
