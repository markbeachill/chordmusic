// 5.22: hearing your picking (the Fingerpicking exercises and Chord arpeggios in My Practice).
//
// 5.22.1 (after a try on a real instrument heard 24 of 128 notes): picked notes are found by the
// change in the spectrum (fluxTracker), not by the strum ear's edge, which a soft note under strings
// still ringing doesn't make. And a bar is graded by its notes in order and how even they are, not
// against the click to the millisecond: each note asked for takes the strongest sound within half a
// note of it, so you're judged on playing the right notes, evenly, wherever the app thinks the beat is.
//
//   fluxTracker     each note: a sharp rise in some pitches (log scale, so soft notes count)
//   sampleRing      the last third of a second of sound, so a note's moment can be looked back at
//   WORKLET_SOURCE  fluxTracker and sampleRing in an AudioWorklet: each note posted with its sound
//   expectedNotes   the notes an exercise asks for, from its note list and the schedule it plays
//   candidates      what each string would sound at that moment (the shape held, or the same fret)
//   whichString     the string that was picked: 'right', 'wrong' (and which) or 'unsure'
//   gradePicking    each note heard or missed, by order; each bar's offset and evenness; every sound counted
//   cleanBar        a bar is clean when every note was heard, even and on the right string
//   pickAdvice      a tip from the notes so far
//   pickSummary     the line at the end; soundsLine: what the microphone heard, for when it's off
//   pickReport      5.22.2: the whole run as plain text to copy (for you, or an AI chat)
//
// It can't hear which finger picked a note (thumb, index and middle sound the same).
// Pure: no audio here. Unit tested (test/v5220.test.js, test/v5221.test.js).

/** 5.22.1: picked notes, found by the change in the spectrum (spectral flux): push(samples, startTime) -> notes
 * Each block of 256 samples, the last 1024 are looked at: a note is a sharp rise in some pitches
 * (on a log scale, so a soft note counts as much as a loud one), above what the last quarter of a
 * second has been doing. A string still ringing doesn't rise, so it doesn't hide the next note, as
 * it does for the strum ear's edge. Self-contained: the worklet runs its source. */
function fluxTracker({ sampleRate = 48000, size = 1024, hop = 256, minGap = 0.06, minFlux = 1.5, gate = 0.0015, lift = 1.5, lag = 2, top = 9000, tilt = 0.2, strict = false, rel = 0 } = {}) {
  const N = size;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i += 1) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const lo = Math.max(1, Math.floor((70 * N) / sampleRate));
  const hi = Math.min(N / 2 - 1, Math.ceil((top * N) / sampleRate));
  const re = new Float32Array(N), im = new Float32Array(N);
  const back = [];         // the spectra of the last few hops (log scale, widened by a bin each way)
  const buf = new Float32Array(N);
  let filled = 0;          // samples in buf
  let pos = 0;             // where the next sample goes (buf is a ring)
  let sinceHop = 0;
  const history = [];      // flux of the last 48 hops (a quarter second)
  const recent = [];       // the last three hops: { flux, time, rms }
  let last = -1;
  let lastFlux = 0;
  let strong = 0;          // 5.62.0: the strongest found of late (fading by half in 2 s), for rel
  let floor = 0.001;       // the room's loudness, between notes
  let hops = 0;
  // the onset is about a third of the way into the frame where the flux peaks (measured, test/v5221)
  const lead = (size - hop * 1.5) / sampleRate;
  function fft() {
    for (let i = 1, j = 0; i < N; i += 1) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k += 1) {
          const a = i + k, b = a + len / 2;
          const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  function frame(endTime) {
    let sum = 0;
    for (let i = 0; i < N; i += 1) { const x = buf[(pos + i) % N]; re[i] = x * win[i]; im[i] = 0; sum += x * x; }
    const rms = Math.sqrt(sum / N);
    fft();
    const log = new Float32Array(hi + 2);
    for (let k = lo - 1; k <= hi + 1; k += 1) log[k] = Math.log(1 + 1000 * Math.sqrt(re[k] * re[k] + im[k] * im[k]) / N);
    // against the spectrum `lag` hops ago, each bin the loudest of it and its neighbours: a ringing
    // string that wavers (beats between strings, a little vibrato) doesn't count as a new note
    let flux = 0;
    const ref = back.length >= lag ? back[back.length - lag] : null;
    if (ref) for (let k = lo; k <= hi; k += 1) { const d = log[k] - Math.max(ref[k - 1], ref[k], ref[k + 1]); if (d > 0) flux += d * (1 + tilt * (k * sampleRate / N) / 1000); }
    back.push(log);
    if (back.length > lag) back.shift();
    hops += 1;
    const out = [];
    recent.push({ flux, time: endTime - lead, rms });
    if (recent.length > 3) recent.shift();
    if (recent.length === 3 && hops > 4) {
      const [a, b, c] = recent;
      const mean = history.length ? history.reduce((x, y) => x + y, 0) / history.length : 0;
      if (b.flux > a.flux && b.flux >= c.flux && b.flux > Math.max(minFlux, mean * lift, strong * rel) && Math.max(b.rms, c.rms) > Math.max(gate, floor * 2.5) && (b.time - last >= minGap || (!strict && b.flux > lastFlux * 1.5))) {
        // (a much stronger one soon after a faint one is the note: both go, and the grader takes the stronger;
        // 5.62.0: not for strums (strict), whose strings sound one after another and would count twice)
        last = b.time;
        lastFlux = b.flux;
        strong = Math.max(strong, b.flux);
        out.push({ time: b.time, peak: Math.max(b.rms, c.rms), flux: b.flux, decay: null, zcr: 0 });
      }
    }
    floor = rms < floor ? floor * 0.8 + rms * 0.2 : floor * 1.0005;
    strong *= Math.pow(0.5, hop / (sampleRate * 2));
    history.push(flux);
    if (history.length > 48) history.shift();
    return out;
  }
  function push(samples, startTime) {
    const out = [];
    for (let i = 0; i < samples.length; i += 1) {
      buf[pos] = samples[i];
      pos = (pos + 1) % N;
      if (filled < N) filled += 1;
      sinceHop += 1;
      if (filled === N && sinceHop >= hop) {
        sinceHop = 0;
        for (const s of frame(startTime + (i + 1) / sampleRate)) out.push(s);
      }
    }
    return out;
  }
  return { push };
}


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
 *   skip s in (past the pluck's click). 5.69.0: 120 ms of it (80 couldn't tell a low string's note
 *   from the one a fret below); shortWindow gives the 80 back where the next note comes too soon. Self-contained, with its numbers inside: the worklet runs its
 *   source, and the web build renames anything outside it. */
function noteWindows(ring, time, sampleRate, { before = 0.06, after = 0.12, skip = 0.006 } = {}) {
  const at = Math.round(time * sampleRate);
  return {
    before: ring.slice(at - before * sampleRate, at),
    after: ring.slice(at + skip * sampleRate, at + (skip + after) * sampleRate)
  };
}

/** 5.69.0: how much of the sound after a note to listen to (s), with the next note `gap` s away: all
 * 120 ms when there's room for it, else the first 80, so the next note isn't heard as this one */
const listenFor = (gap) => (gap >= 0.3 ? 0.12 : 0.08);
/** The first `seconds` of a note's after-window (it starts at the note, so the start is what's kept) */
function shortWindow(after, sampleRate, seconds) {
  const n = Math.round(seconds * sampleRate);
  return after && after.length > n ? after.subarray(0, n) : after;
}

/** The worklet: every note, with the sound around it, posted with its time on the context's clock */
const WORKLET_SOURCE = `
const fluxTracker = ${fluxTracker.toString()};
const sampleRing = ${sampleRing.toString()};
const noteWindows = ${noteWindows.toString()};
class UkeNotes extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.tracker = fluxTracker({ sampleRate, ...(o.flux || {}) });
    this.ring = sampleRing(Math.pow(2, Math.ceil(Math.log2(sampleRate * 0.4))));
    this.waiting = [];
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (input) {
      this.ring.push(input, currentFrame);
      for (const s of this.tracker.push(input, currentFrame / sampleRate)) this.waiting.push(s);
      // each note once the 126 ms after it have come in (the tracker finds it in a few ms)
      while (this.waiting.length && this.ring.end >= (this.waiting[0].time + 0.13) * sampleRate) {
        const s = this.waiting.shift();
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
    // 5.26.0: the strings a bar before and a bar after, to tell a slip from losing your place
    const before = notes[i - perBar], after = notes[i + perBar];
    out.push({ time: countIn + i * step, index: i, string: note.string, fret: note.fret, shape: note.shape || null, chord: note.chord || null, round: note.round, bar: Math.floor(i / perBar), slot: i % perBar, slots: perBar, stroke: 'N', accent: false, barBefore: before ? before.string : null, barAfter: after ? after.string : null, ...(note.with ? { with: note.with.map((w) => w.string) } : {}) });   // 5.32.0: a pinch's other strings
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

const hanns = new Map();
function hann(n) {
  if (!hanns.has(n)) {
    if (hanns.size > 8) hanns.clear();
    const win = new Float64Array(n);
    let sum = 0;
    for (let i = 0; i < n; i += 1) { win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); sum += win[i]; }
    hanns.set(n, { win, sum });
  }
  return hanns.get(n);
}

/** How strong one frequency is in a stretch of sound (a Hann window), as an amplitude */
function amplitudeAt(samples, sampleRate, freq) {
  if (!samples || !samples.length || freq >= sampleRate / 2) return 0;
  const n = samples.length;
  // 5.70.0: Goertzel's sum, the window kept from one look to the next: the same number, without a sine
  // and cosine a sample (whichNote looks at every note in reach)
  const { win, sum } = hann(n);
  const c = 2 * Math.cos((2 * Math.PI * freq) / sampleRate);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < n; i += 1) { const s0 = samples[i] * win[i] + c * s1 - s2; s2 = s1; s1 = s0; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / (sum || 1);
}

/** The best of a few frequencies a little either side (a string a little out of tune is still that string) */
function peakNear(samples, sampleRate, freq) {
  let best = 0;
  for (const cents of [-30, -15, 0, 15, 30]) best = Math.max(best, amplitudeAt(samples, sampleRate, freq * Math.pow(2, cents / 1200)));
  return best;
}

const HARMONICS = [1, 0.5, 0.33, 0.25];

/** 5.25.0: the app's own click, as this microphone hears it, at one frequency: the middle of the
 * count-in's clicks (click: { windows: [after-windows], sampleRate }), cached by frequency */
function clickAt(click, freq) {
  if (!click || !click.windows || !click.windows.length) return 0;
  click.cache = click.cache || new Map();
  const key = Math.round(freq * 10);
  if (click.cache.has(key)) return click.cache.get(key);
  const amps = click.windows.map((w) => peakNear(w, click.sampleRate, freq)).sort((x, y) => x - y);
  const amp = amps[Math.floor(amps.length / 2)];
  click.cache.set(key, amp);
  return amp;
}

/** 5.27.0: is this sound the app's click? How much the click's own pitch (1000 Hz, 1500 on an accent)
 * grew, against the most any string's note grew (midis: the notes the strings could be sounding).
 * A pure click is many times more; a note picked on the click, under 1 */
function clickLike({ before, after, sampleRate, midis = [], freqs = [1000, 1500] }) {
  if (!after || !after.length) return 0;
  const grew = (f) => Math.max(0, peakNear(after, sampleRate, f) - (before ? peakNear(before, sampleRate, f) : 0));
  const click = Math.max(...freqs.map(grew));
  let strings = 0;
  for (const m of midis) strings = Math.max(strings, grew(hz(m)));
  return click / (strings + 1e-6);
}

/** The notes a set of strings can sound, open to `frets` up (for clickLike when no note is due) */
function stringNotes(tuning, shift = 0, frets = 5) {
  const out = [];
  for (const open of tuning || []) for (let f = 0; f <= frets; f += 1) out.push(open + f + shift);
  return out;
}

/** 5.25.0: how late this run hears, from the count-in's clicks (s, raw against when each played):
 * their middle value, when at least two agree within 30 ms; else null (use the timing check) */
function delayFromCountIn(errors) {
  const ok = errors.filter((e) => Number.isFinite(e) && e > -0.1 && e < 0.6).sort((a, b) => a - b);
  if (ok.length < 2) return null;
  const mid = ok[Math.floor((ok.length - 1) / 2)];
  const near = ok.filter((e) => Math.abs(e - mid) <= 0.03);
  return near.length >= 2 ? near.reduce((a, b) => a + b, 0) / near.length : null;
}

/** How much a note grew from before to after: its first few harmonics, the lowest counting most.
 * What was ringing before fades, so only a note picked now grows. */
function growth(before, after, sampleRate, midi, skip = [], click = null) {
  const f = hz(midi);
  let score = 0;
  HARMONICS.forEach((weight, k) => {
    const at = f * (k + 1);
    // 5.22.2: a harmonic that is another string's own note isn't counted (else the string an octave
    // below, ringing in sympathy, takes the note's own sound as its second harmonic: "D for E")
    if (k > 0 && skip.some((g) => Math.abs(at / g - 1) < 0.03)) return;
    const a = peakNear(after, sampleRate, at) - (click ? clickAt(click, at) : 0);
    const b = before ? peakNear(before, sampleRate, at) : 0;
    score += weight * Math.max(0, a - b);   // 5.22.1: a string ringing on doesn't grow (0.8 let a loud one look like a new note)
  });
  return score;
}

/**
 * Which string was picked, from the sound around a note.
 *   note: the note due ({ string, fret, shape }); tuning: the strings' open notes (MIDI)
 * -> { verdict: 'right' | 'wrong' | 'unsure', string (the one heard, for wrong), scores, clarity }
 * Strings that would sound the same note as the one due can't be told apart: that counts as right.
 */
function whichString({ before, after, sampleRate, note, tuning, shift = 0, margin = 1.5, floor = 0.0004, click = null, nearFrets = false }) {
  if (!after) return { verdict: 'unsure', string: null, scores: [] };
  const list = candidates(note, tuning, shift);
  const fundamentals = list.map((c) => (c ? hz(c.midi) : null));
  const scores = list.map((c, i) => (c ? growth(before, after, sampleRate, c.midi, fundamentals.filter((g, j) => g && j !== i), click) : -1));
  const due = list[note.string];
  const dueScore = scores[note.string];
  let best = -1;
  scores.forEach((s, i) => { if (best < 0 || s > scores[best]) best = i; });
  // clarity: how far the strongest stands above the rest (a click or a knock lifts them all alike)
  const others = scores.filter((x, i) => i !== best && x >= 0);
  const clarity = best < 0 ? 0 : scores[best] / ((others.length ? others.reduce((x, y) => x + y, 0) / others.length : 0) + floor / 4);
  if (best < 0 || scores[best] < floor) return { verdict: 'unsure', string: null, scores, clarity: 0 };
  // 5.30.0: scales, tunes and the spider: the right string, but a fret out? The note a fret or two either
  // side, on that string, against the one due and the other strings (a held chord shape has no such slip,
  // so picking skips it). It also settles a note a fret out whose harmonic looked like another string.
  if (nearFrets && due) {
    const others = fundamentals.filter((g, j) => g && j !== note.string);
    let near = null;
    for (const d of [-2, -1, 1, 2]) {
      const fret = (note.fret || 0) + d;
      if (fret < 0) continue;
      const sc = growth(before, after, sampleRate, due.midi + d, others, click);
      if (!near || sc > near.score) near = { fret, score: sc };
    }
    if (near && near.score >= Math.max(floor, dueScore * margin) && near.score > scores[best]) return { verdict: 'wrong', string: note.string, fret: near.fret, scores, clarity };
  }
  if (best === note.string || (due && list[best] && list[best].midi === due.midi)) return { verdict: 'right', string: note.string, scores, clarity };
  if (scores[best] >= dueScore * margin) return { verdict: 'wrong', string: best, scores, clarity };
  return { verdict: 'unsure', string: best, scores, clarity };
}

/**
 * 5.70.0: which note was played, of any (call and response: not just a string or a fret out), from the
 * sound around it: the one in `midis` (every note in reach) that grew the most.
 *   due: the note asked for (MIDI)
 * -> { verdict: 'right' | 'high' | 'low' | 'unsure', midi (the one heard) }
 */
function whichNote({ before, after, sampleRate, due, midis, floor = 0.0004 }) {
  if (!after) return { verdict: 'unsure', midi: null };
  const grew = (f) => Math.max(0, peakNear(after, sampleRate, f) - (before ? peakNear(before, sampleRate, f) : 0));
  let best = null, dueScore = 0;
  for (const midi of midis) {
    const base = grew(hz(midi));
    const score = growth(before, after, sampleRate, midi);
    if (midi === due) dueScore = score;
    if (!best || score > best.score) best = { midi, score, base };
  }
  if (!best || best.score < floor) return { verdict: 'unsure', midi: null };
  // a string's own overtones (the octave, the twelfth) can be louder than its note: the lowest that
  // really sounds is the note
  for (const down of [19, 12]) {
    const midi = best.midi - down;
    if (midis.includes(midi) && grew(hz(midi)) > best.base * 0.2) { best = { ...best, midi }; break; }
  }
  if (best.midi === due) return { verdict: 'right', midi: due };
  // a semitone off, and too close to call: say nothing rather than turn a right note down
  if (Math.abs(best.midi - due) === 1 && dueScore > best.score * 0.9) return { verdict: 'unsure', midi: best.midi };
  return { verdict: best.midi > due ? 'high' : 'low', midi: best.midi };
}

/**
 * The notes asked for, against what was heard, by order and spacing rather than the exact moment.
 *   expected: expectedNotes; heard: [{ time, flux, forIndex, pick, heardString }] (time on the music's
 *   clock, this device's delay taken off); now: the music's time (Infinity at the end); step: s a note
 * Each note due takes the strongest sound within half a note of it; a sound much softer than the
 * notes around it (under a third of their middle strength) is a string ringing on, not a note.
 * -> { notes: [{ ...expected, result: 'hit' | 'missed', error, heard, pick, heardString }],
 *      bars: { [bar]: { asked, hits, missed, wrong, offset, spread, done } }, onNotes,
 *      missedNone (nothing heard near the note), missedFaint (only something faint) }
 *   offset: the bar's notes against the click on average (a hint); spread: the furthest note from
 *   the bar's own beat (offset taken off): how even it was
 */
function gradePicking({ expected, heard, now = Infinity, step = 0.5 }) {
  const half = step / 2;
  const due = expected.filter((n) => n.time + half <= now);
  const used = new Set();
  const notes = due.map((n) => {
    let best = -1;
    heard.forEach((h, j) => { if (!used.has(j) && h.time >= n.time - half && h.time < n.time + half && (best < 0 || (h.flux || 0) > (heard[best].flux || 0))) best = j; });
    if (best >= 0) used.add(best);
    return { ...n, h: best };
  });
  // 5.27.0: a 'wrong string' only when that string really sounded: a sound whose strongest string grew
  // under a tenth of what a right note grows here is a knock or a left-over click, not a slip
  const tops = notes.filter((n) => n.h >= 0 && heard[n.h].pick === 'right' && heard[n.h].top > 0).map((n) => heard[n.h].top).sort((a, b) => a - b);
  const typical = tops.length >= 4 ? tops[Math.floor(tops.length / 2)] : 0;
  const strengths = notes.filter((n) => n.h >= 0).map((n) => heard[n.h].flux || 1).sort((a, b) => a - b);
  const middle = strengths.length ? strengths[Math.floor(strengths.length / 2)] : 0;
  const out = notes.map(({ h, ...n }) => {
    const sound = h >= 0 ? heard[h] : null;
    // missed: nothing at all near it, or only something faint (a string ringing on, or a very soft note)
    if (!sound || (sound.flux || 1) < middle / 3) return { ...n, result: 'missed', heard: null, near: sound ? 'faint' : 'none' };
    let pick = sound.forIndex === n.index ? sound.pick : 'unsure';
    const weak = pick === 'wrong' && typical > 0 && Number.isFinite(sound.top) && sound.top < typical * 0.1;
    if (weak) pick = 'unsure';
    return { ...n, result: 'hit', heard: sound, error: sound.time - n.time, pick, heardString: sound.heardString, ...(Number.isFinite(sound.heardFret) ? { heardFret: sound.heardFret } : {}), ...(weak ? { weak: true } : {}) };
  });
  const bars = {};
  for (const n of out) {
    const b = (bars[n.bar] = bars[n.bar] || { asked: expected.filter((e) => e.bar === n.bar).length, hits: 0, missed: 0, wrong: 0, offset: null, spread: null, done: false, list: [], extras: 0, place: null });
    b.list.push(n);
    if (n.result === 'hit') b.hits += 1; else b.missed += 1;
    if (n.pick === 'wrong') b.wrong += 1;
  }
  // 5.26.0: sounds that weren't a note (a knock, a string touched, a click left over), by the bar they fell in
  heard.forEach((h, j) => {
    if (used.has(j) || h.time > now) return;
    let near = null;
    for (const n of due) if (!near || Math.abs(n.time - h.time) < Math.abs(near.time - h.time)) near = n;
    if (near && bars[near.bar]) bars[near.bar].extras += 1;
  });
  for (const b of Object.values(bars)) {
    b.done = b.list.length === b.asked;
    // 5.26.0: lost your place: most of the bar's notes on the string a bar before (or after), not a slip
    const wrongs = b.list.filter((n) => n.pick === 'wrong');
    const need = Math.max(3, Math.ceil(b.list.length * 0.6));
    const behind = wrongs.filter((n) => n.barBefore !== null && n.barBefore !== undefined && n.barBefore !== n.string && n.heardString === n.barBefore).length;
    const ahead = wrongs.filter((n) => n.barAfter !== null && n.barAfter !== undefined && n.barAfter !== n.string && n.heardString === n.barAfter).length;
    if (behind >= need) b.place = 'behind';
    else if (ahead >= need) b.place = 'ahead';
    if (b.place) for (const n of b.list) if (n.pick === 'wrong') n.lost = b.place;
    const hits = b.list.filter((n) => n.result === 'hit');
    if (hits.length) {
      b.offset = hits.reduce((a, n) => a + n.error, 0) / hits.length;
      // 5.27.0: against your own steady pace: a bar played a little fast or slow, every note the same
      // distance apart, is even (it drifts from the click: that's the offset and the pace, not the spread)
      const fit = steadyPace(hits.filter((n) => n.pick !== 'wrong'));
      b.pace = fit.pace;
      for (const n of hits) n.even = n.error - (fit.at ? fit.at(n.time) : b.offset);
      b.spread = Math.max(...hits.map((n) => Math.abs(n.even)));
    }
    delete b.list;
  }
  const onNotes = out.filter((n) => n.result === 'hit').length;
  const missedNone = out.filter((n) => n.near === 'none').length;
  const missedFaint = out.filter((n) => n.near === 'faint').length;
  return { notes: out, bars, onNotes, missedNone, missedFaint };
}

/** 5.27.0: a bar's own steady beat: a line through its notes' errors over time. pace is its slope
 * (-0.05: notes 5% closer together, a little fast), from 4 or more notes, strays over 150 ms off the
 * line left out, held within ±12% (beyond that it isn't steady playing at this tempo).
 * -> { pace, at(t): where your beat put a note due at t (null with under 4 notes: use the mean) } */
function steadyPace(hits, { most = 0.12, stray = 0.15 } = {}) {
  const slope = (xs) => {
    if (xs.length < 4) return 0;
    const tm = xs.reduce((a, n) => a + n.time, 0) / xs.length;
    const em = xs.reduce((a, n) => a + n.error, 0) / xs.length;
    let num = 0, den = 0;
    for (const n of xs) { num += (n.time - tm) * (n.error - em); den += (n.time - tm) ** 2; }
    return { k: den ? num / den : 0, tm, em };
  };
  let fit = slope(hits);
  if (!fit) return { pace: 0, at: null };
  const keep = hits.filter((n) => Math.abs(n.error - fit.em - fit.k * (n.time - fit.tm)) <= stray);
  if (keep.length >= 4 && keep.length < hits.length) fit = slope(keep) || fit;
  const k = Math.max(-most, Math.min(most, fit.k));
  // your beat at time t: where the line puts it (the notes left out are judged against it too)
  const em = fit.em, tm = fit.tm;
  return { pace: k, at: (t) => em + k * (t - tm) };
}

/** A bar of notes, all graded: clean when every one was heard, on the right string, and even:
 * no note further than `band` s from the bar's own beat (where the click is doesn't matter) */
function cleanBar(notes, band = 0.06) {
  if (!notes.length) return false;
  return notes.every((n) => n.result === 'hit' && n.pick !== 'wrong' && Math.abs(n.even ?? n.error) <= band);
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
  // 5.26.0: lost your place (often just after the app's round): the count shows the string for each note
  if (done.filter((n) => n.lost).length >= 6) return 'You lost your place for a bar or more, playing the string from the bar before or after. Watch the lit count: the string to pick is under each number.';
  // 5.30.0: a fret out, often: the finger lands a fret off
  const fretOut = done.filter((n) => n.pick === 'wrong' && !n.lost && Number.isFinite(n.heardFret) && n.heardString === n.string);
  if (fretOut.length >= 2 && fretOut.length / done.length >= 0.15) return 'Some notes are a fret out: one finger per fret, and press just behind the fret wire. Slow down until each finger lands on its own fret.';
  // the wrong string, most often
  const wrong = done.filter((n) => n.pick === 'wrong' && !n.lost && !fretOut.includes(n));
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
    const even = (n) => n.even ?? n.error - mean;   // against your own beat (gradePicking works it out by bar)
    // two a beat: the notes between the beats, late or early against the ones on them
    const off = hits.filter((n) => n.slots > 4 && n.slot % 2 === 1);
    const on = hits.filter((n) => n.slots > 4 && n.slot % 2 === 0);
    if (off.length >= 4 && on.length >= 4) {
      const d = off.reduce((a, n) => a + even(n), 0) / off.length - on.reduce((a, n) => a + even(n), 0) / on.length;
      if (Math.abs(d) > 0.04) return `The notes between the beats come ${d > 0 ? 'late' : 'early'}: count “1 and 2 and” and pick on each word.`;
    }
    const wobble = hits.filter((n) => Math.abs(even(n)) > 0.06).length;
    if (wobble / hits.length > 0.3) return 'The notes aren’t evenly spaced yet: slow down until every note lands on its count.';
    // where the click is: only a hint (this device's delay may be a little out)
    if (mean > 0.08) return 'Even, and a little behind the click: let the click lead.';
    if (mean < -0.08) return 'Even, and a little ahead of the click: relax, and let each note ring until the next.';
  }
  return null;
}

/** The line at the end: "Heard 28 of 32 notes · 3 on the wrong string (mostly C for E) · 1 missed · evenly spaced" */
function pickSummary(graded, { names = null, band = 0.06 } = {}) {
  const done = graded.filter((n) => n.result);
  if (!done.length) return 'No notes heard: is the microphone near the instrument?';
  const hits = done.filter((n) => n.result === 'hit');
  const parts = [`Heard ${hits.length} of ${done.length} note${done.length === 1 ? '' : 's'}`];
  // 5.26.0: whole bars a bar out are one thing (you lost your place), not a string of wrong notes
  const lostBars = new Set(done.filter((n) => n.lost).map((n) => `${n.lost}:${n.round}:${n.bar}`));
  const behindBars = [...lostBars].filter((k) => k.startsWith('behind')).length;
  const aheadBars = lostBars.size - behindBars;
  // 5.30.0: the right string, a fret out (scales, tunes, the spider)
  const fretOut = done.filter((n) => n.pick === 'wrong' && !n.lost && Number.isFinite(n.heardFret) && n.heardString === n.string);
  const wrong = done.filter((n) => n.pick === 'wrong' && !n.lost && !fretOut.includes(n));
  if (fretOut.length) parts.push(`${fretOut.length} a fret out (the wrong note on the right string)`);
  if (wrong.length) {
    const pairs = {};
    for (const n of wrong) { const k = `${n.heardString}>${n.string}`; pairs[k] = (pairs[k] || 0) + 1; }
    const [key, count] = Object.entries(pairs).sort((a, b) => b[1] - a[1])[0];
    const [got, due] = key.split('>').map(Number);
    parts.push(`${wrong.length} on the wrong string${wrong.length > 1 && count > 1 ? ` (mostly ${stringName(names, got)} for ${stringName(names, due)})` : ` (${stringName(names, got)} for ${stringName(names, due)})`}`);
  }
  if (behindBars) parts.push(`${behindBars} bar${behindBars > 1 ? 's' : ''} a bar behind (lost your place)`);
  if (aheadBars) parts.push(`${aheadBars} bar${aheadBars > 1 ? 's' : ''} a bar ahead (lost your place)`);
  const missed = done.filter((n) => n.result === 'missed').length;
  if (missed) parts.push(`${missed} missed`);
  if (hits.length >= 4) {
    const mean = hits.reduce((a, n) => a + n.error, 0) / hits.length;
    const even = hits.filter((n) => Math.abs(n.even ?? n.error - mean) <= band).length / hits.length;
    parts.push(even >= 0.8 ? 'evenly spaced' : `${Math.round((1 - even) * 100)}% of notes uneven`);
  }
  return parts.join(' · ');
}

/** For a missed note, what the microphone heard there: nothing at all (too soft, or the microphone
 * too far away) or only something faint (a string ringing on). null when nothing was missed. */
function soundsLine({ missedNone = 0, missedFaint = 0 } = {}) {
  const missed = missedNone + missedFaint;
  if (!missed) return null;
  if (!missedFaint) return `Where notes were missed, the microphone heard nothing: pick a little firmer, or move it nearer.`;
  if (!missedNone) return `Where notes were missed, the microphone heard only something faint, such as a string ringing on: pick each note clearly.`;
  return `Of the ${missed} missed notes, the microphone heard nothing at ${missedNone} and only something faint at ${missedFaint}.`;
}

/**
 * 5.22.2: the whole run as plain text, to copy: for you, or to paste into an AI chat to ask what went wrong.
 *   head: { exercise, instrument, tuning (names), tempo, perBeat, chords, delayMs, delayDate, sound, notesToo, bandMs, when }
 *   segments: [{ tempo, notes (gradePicking's notes), result }] (a new one each time the tempo moved)
 * Each bar on one line: what was asked, then each note: ✓ heard, ✗X on the wrong string (X heard),
 * – missed (· nothing there, ~ only something faint), and ms against the bar's own beat.
 */
function pickReport({ head = {}, segments = [], names = null }) {
  const name = (s) => (names && names[s]) || String(s + 1);
  const ms = (x) => `${x >= 0 ? '+' : '−'}${Math.round(Math.abs(x) * 1000)}`;
  const all = segments.flatMap((g) => g.notes);
  const lines = [
    `ChordMusic${head.version ? ` ${head.version}` : ''}: picking heard by the microphone`,
    `${head.exercise || 'Picking'} · ${head.instrument || ''}${head.tuning ? ` (${head.tuning})` : ''}`.trim(),
    `When: ${head.when || ''}`,
    `Tempo: ${segments.map((g) => g.tempo).filter((t, i, a) => a.indexOf(t) === i).join(' → ') || head.tempo} bpm, ${head.perBeat === 2 ? 'two notes a beat' : 'one note a beat'}${head.chords ? ` · chords ${head.chords}` : ''}`,
    `This device's delay (timing check): ${head.delayMs !== undefined && head.delayMs !== null ? `${head.delayMs} ms${head.delayDate ? `, measured ${head.delayDate}` : ''}` : 'not measured'}`,
    ...(head.runDelayMs !== undefined && head.runDelayMs !== null ? [`Delay heard from the count-in clicks, used for this run: ${head.runDelayMs} ms${head.clickLearned ? ` · the click's own sound learned from ${head.clickLearned} clicks and taken out` : ''}`] : []),
    ...(head.clickLevel ? [`Click in your rounds: ${head.clickLevel}`] : []),
    `Sound: ${head.sound || ''}${head.notesToo ? ', with the notes played too' : ''} · on time is within ${head.bandMs || 60} ms`,
    ...(head.diag && head.diag.length ? ['', 'Diagnostics:', ...head.diag.map((d) => `  ${d}`)] : []),
    '',
    `Result: ${pickSummary(all, { names, band: (head.bandMs || 60) / 1000 })}`
  ];
  const missedNone = all.filter((n) => n.near === 'none').length;
  const missedFaint = all.filter((n) => n.near === 'faint').length;
  const heardLine = soundsLine({ missedNone, missedFaint });
  if (heardLine) lines.push(heardLine);
  const tip = pickAdvice(all.slice(-64), { names });
  if (tip) lines.push(`Tip: ${tip}`);
  // 5.27.0: what the score is made of
  const live = liveScore(all, { band: (head.bandMs || 60) / 1000 });
  if (live) lines.push(`Score: ${live.score}/10 = notes on the right string and even, out of ${live.notes} (${live.good}). Right string: ${live.right}% · even: ${live.even}% of those heard`);
  lines.push('', 'Bar by bar (✓ heard, ✗ wrong string with the one heard, ? not sure which string, – missed: · nothing heard there, ~ only something faint; ms against your own steady beat in that bar, pace: how much faster or slower than the click that beat was):');
  segments.forEach((g, k) => {
    if (segments.length > 1) lines.push(`At ${g.tempo} bpm:`);
    const bars = [...new Set(g.notes.map((n) => n.bar))];
    for (const b of bars) {
      const list = g.notes.filter((n) => n.bar === b);
      const info = g.result?.bars?.[b];
      const chord = list.find((n) => n.chord)?.chord;
      const cells = list.map((n) => {
        if (n.result !== 'hit') return `${name(n.string)}–${n.near === 'faint' ? '~' : '·'}`;
        const mark = n.pick === 'wrong' ? `✗${name(n.heardString)}${Number.isFinite(n.heardFret) ? n.heardFret : ''}` : n.weak ? '?' : n.pick === 'unsure' ? '?' : '✓';
        return `${name(n.string)}${n.fret ? n.fret : ''}${mark}${ms(n.even ?? n.error)}`;
      });
      const parts = [`${info ? info.hits : list.filter((n) => n.result === 'hit').length}/${list.length}`];
      if (info?.offset !== null && info?.offset !== undefined) parts.push(`${ms(info.offset)} ms against the click`, `spread ${Math.round(info.spread * 1000)} ms`);
      if (info && Math.abs(info.pace || 0) >= 0.03) parts.push(`pace ${Math.round(Math.abs(info.pace) * 100)}% ${info.pace < 0 ? 'fast' : 'slow'}`);   // 5.27.0
      if (info?.place) parts.push(`a bar ${info.place} (lost place)`);
      if (info?.extras) parts.push(`${info.extras} extra sound${info.extras > 1 ? 's' : ''}`);
      lines.push(`Bar ${b + 1}${chord ? ` (${chord})` : ''}: ${parts.join(' · ')}: ${cells.join(' ')}`);
    }
    // 5.27.0: for the untidiest bars, every sound the microphone heard there, to tell a matching fault from the playing
    const messy = bars.filter((b) => { const i = g.result?.bars?.[b]; return i && (i.spread > 0.2 || i.extras >= 8); }).slice(0, 6);
    if (messy.length && g.heard && g.heard.length) {
      lines.push('Every sound heard in the untidiest bars (ms from the bar\'s first note due · strength · string it sounded like; * = taken as a note):');
      for (const b of messy) {
        const list = g.notes.filter((n) => n.bar === b);
        const t0 = Math.min(...list.map((n) => n.time));
        const t1 = Math.max(...list.map((n) => n.time)) + (list.length > 1 ? (list[1].time - list[0].time) : 0.5);
        const used = new Set(list.map((n) => n.heard).filter(Boolean));
        const sounds = g.heard.filter((h) => h.time >= t0 - 0.3 && h.time < t1).sort((x, y) => x.time - y.time).map((h) => `${Math.round((h.time - t0) * 1000)}${used.has(h) ? '*' : ''} ${Math.round(h.flux || 0)} ${h.heardString === null || h.heardString === undefined ? '?' : name(h.heardString)}`);
        lines.push(`  Bar ${b + 1}: ${sounds.join(' | ') || 'none'}`);
      }
    }
    if (k < segments.length - 1) lines.push('');
  });
  const wrong = all.filter((n) => n.pick === 'wrong');
  if (wrong.length) {
    lines.push('', 'Wrong strings: how much each string\'s note grew when it was picked (the strongest is the one heard):');
    for (const n of wrong.slice(0, 24)) {
      const sc = n.heard?.scores || [];
      lines.push(`Bar ${n.bar + 1} note ${n.slot + 1}: ${name(n.string)} string${n.fret ? ` fret ${n.fret}` : ''} due, heard ${name(n.heardString)}${sc.length ? ` · ${sc.map((x, i) => `${name(i)} ${x < 0 ? '–' : (x * 1000).toFixed(1)}`).join(', ')}` : ''}`);
    }
  }
  return lines.join('\n');
}

// ── 5.24.0: when to play: the count of a bar, the chord coming, a word after each bar ──
const COUNTS = { 1: [''], 2: ['', '&'], 3: ['', '&', 'a'], 4: ['', 'e', '&', 'a'] };
/** The count of a bar, one label a note: two a beat in 4 is 1 & 2 & 3 & 4 & */
function countLabels(perBeat = 2, beats = 4) {
  const sub = COUNTS[perBeat] || Array.from({ length: perBeat }, (_, k) => (k ? '·' : ''));
  const out = [];
  for (let b = 1; b <= beats; b += 1) for (const s of sub) out.push(s || String(b));
  return out;
}

/** The chord coming, once the bar's last beat has begun: { chord, next, soon } (next null when it stays) */
function chordCue(notes, index, perBar, perBeat = 2) {
  const note = notes[Math.max(0, index)];
  if (!note || !note.chord) return null;
  const start = index - (index % perBar);
  const following = notes[start + perBar];
  const next = following && following.chord && following.chord !== note.chord ? following.chord : null;
  return { chord: note.chord, next, soon: Boolean(next) && index >= 0 && index % perBar >= perBar - perBeat };
}

/** 5.26.0: as you play: the share of notes due so far that were heard on the right string, and a score
 * out of 10 for the notes that were right and even too (within `band` of the bar's own beat) */
function liveScore(graded, { band = 0.06 } = {}) {
  const done = (graded || []).filter((n) => n.result);
  if (!done.length) return null;
  const right = done.filter((n) => n.result === 'hit' && n.pick !== 'wrong');
  const hits = done.filter((n) => n.result === 'hit');
  const good = right.filter((n) => Math.abs(n.even ?? n.error ?? 0) <= band);
  const evenOnes = hits.filter((n) => Math.abs(n.even ?? n.error ?? 0) <= band);
  // 5.27.0: the parts of the score, for the line that explains it
  return { notes: done.length, right: Math.round((right.length / done.length) * 100), even: hits.length ? Math.round((evenOnes.length / hits.length) * 100) : 0, good: good.length, score: Math.round((good.length / done.length) * 10) };
}

/** A word after each bar, as you play (gradePicking's bar): what to do next, or that it was even */
function barPrompt(bar, { band = 0.06 } = {}) {
  if (!bar || !bar.done) return null;
  if (!bar.hits) return { text: 'Nothing heard in that bar: pick a little firmer', tone: 'miss' };
  if (bar.place === 'behind') return { text: 'A bar behind: that was the string from the bar before. Follow the count', tone: 'miss' };
  if (bar.place === 'ahead') return { text: 'A bar ahead: that was the next bar’s string. Follow the count', tone: 'miss' };
  const parts = [];
  const off = bar.offset || 0;
  const far = Math.max(0.08, band * 1.5);
  if (off > far) parts.push('behind the click: push on a little');
  else if (off < -far) parts.push('ahead of the click: hold back a little');
  if (bar.spread > band) parts.push('uneven: keep the notes steady');
  // 5.27.0: steady, but at your own pace: say which way
  else if (bar.pace < -0.04) parts.push('even, but rushing: let the click lead');
  else if (bar.pace > 0.04) parts.push('even, but slowing: keep up with the click');
  if (bar.missed) parts.push(`${bar.missed} missed`);
  if (bar.wrong) parts.push(`${bar.wrong} on the wrong string`);
  if (!parts.length) return { text: 'Even and in time ✓', tone: 'good' };
  return { text: parts.join(' · ').replace(/^./, (c) => c.toUpperCase()), tone: off > far || off < -far || bar.spread > band || Math.abs(bar.pace || 0) > 0.04 ? 'timing' : 'miss' };
}

module.exports = { listenFor, shortWindow, whichNote, clickLike, stringNotes, steadyPace, liveScore, clickAt, delayFromCountIn, countLabels, chordCue, barPrompt, pickReport, fluxTracker, gradePicking, soundsLine, sampleRing, noteWindows, WORKLET_SOURCE, expectedNotes, candidates, amplitudeAt, growth, whichString, cleanBar, barsInRow, pickAdvice, pickSummary };
