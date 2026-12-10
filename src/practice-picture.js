// 5.48.0: picture mode, for the website's pictures only (tools/site-pictures.js).
// A made-up player for the microphone: mostly in time, with now and then a late or early stroke,
// a miss, an extra stroke or a wrong string, so a picture shows every kind of mark. The app feeds
// these into the same marking and drawing a real microphone uses. Off unless a picture script calls
// window.ukemusicPracticePicture(); nothing in the app turns it on.

// a small, fixed wobble, so the marks aren't all the same (no randomness: the same picture every time)
const wobble = (i) => (((i * 7) % 5) - 2) * 0.004;
const missed = (i) => i % 11 === 7;
const late = (i) => i % 7 === 3;
const early = (i) => i % 9 === 5;
const nudge = (i) => (late(i) ? 0.08 : early(i) ? -0.065 : wobble(i));

/** Strumming: what the microphone "hears" for the strokes asked for (expected: { time, stroke, accent }) */
function rhythmHeard(expected) {
  const out = [];
  expected.forEach((s, i) => {
    if (missed(i)) return;
    const chuck = s.stroke === 'X';
    out.push({ time: s.time + nudge(i), peak: s.accent ? 0.5 : 0.3, decay: chuck ? 0.1 : 0.8, zcr: chuck ? 0.2 : 0.02, picture: true });
    if (i % 19 === 14) out.push({ time: s.time + 0.11, peak: 0.25, decay: 0.8, zcr: 0.02, picture: true });   // an extra stroke
  });
  return out.sort((a, b) => a.time - b.time);
}

/** Picking, scales and tunes: each note asked for (expected: { time, index, string }), on its string or,
 * now and then, the string next to it */
function pickHeard(expected, { strings = 4 } = {}) {
  const out = [];
  expected.forEach((n, i) => {
    if (missed(i)) return;
    const wrong = i % 13 === 9 && strings > 1;
    const other = n.string > 0 ? n.string - 1 : 1;
    out.push({ time: n.time + nudge(i), peak: 0.3, flux: 1, onClick: false, forIndex: n.index, pick: wrong ? 'wrong' : 'right', heardString: wrong ? other : n.string, top: 1, scores: [], picture: true });
  });
  return out;
}

/** Chord changes heard one strum at a time (Changes on the beat, One-minute changes): for strum k,
 * the chord it is (from or to, in turn), how far off its time it is (s), and now and then not sure */
function chordStrum(k, { from, to }) {
  const name = k % 10 === 6 ? null : (k % 2 ? to : from);
  return { name, error: nudge(k) * 1.4, picture: true };
}

module.exports = { rhythmHeard, pickHeard, chordStrum };
