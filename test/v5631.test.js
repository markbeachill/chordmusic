// 5.63.1: the strum ear no longer takes a quiet room's own sounds for strokes. Since 5.62.0 the flux hears
// the sound turned up as much as 30 times, so before playing began it heard a breath, a chair or a hand on
// the strings as strokes (23 in the 5 s of near-silence before Mark's open-strings recording, sound002).
// A stroke the flux finds must now itself be at least minPeak loud. The sound test kit's sound001 also
// carries its 85 measured strokes (referenceEvents), so the kit scores itself.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const SE = require('../src/strum-ear');
const PE = require('../src/pick-ear');
const RATE = 48000;
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

let seed = 7;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
// a quiet room as a microphone hears it: a moment of digital silence as it starts, a faint hiss, and every
// 0.37 s a soft rustle (60 ms, as loud as a hand brushing the uke a little way off)
function room() {
  const out = new Float32Array(RATE * 5);
  for (let i = Math.round(RATE * 0.05); i < out.length; i += 1) out[i] = noise() * 0.00003;
  for (let t = 0.3; t < 4.8; t += 0.37) {
    const at = Math.round(t * RATE);
    let low = 0;
    for (let i = 0; i < RATE * 0.06; i += 1) { low = low * 0.7 + noise() * 0.3; out[at + i] += low * 0.006 * Math.sin(Math.PI * i / (RATE * 0.06)); }
  }
  return out;
}
function strokes(samples, options = {}) {
  const tracker = SE.onsetTracker({ sampleRate: RATE, flux: PE.fluxTracker({ sampleRate: RATE, ...SE.STRUM_FLUX }), ...options });
  const out = [];
  for (let at = 0; at + 128 <= samples.length; at += 128) out.push(...tracker.push(samples.subarray(at, at + 128), at / RATE));
  return out;
}

test('a quiet room with soft rustles is not strokes (it was before the stroke had to be loud enough)', () => {
  assert.ok(strokes(room(), { minPeak: 0 }).length >= 5, 'without minPeak the rustles are heard (the test can fail)');
  assert.deepEqual(strokes(room()), []);
  assert.match(SE.onsetTracker.toString(), /minPeak = 0\.003/);
  assert.match(SE.WORKLET_SOURCE, /if \(came < minPeak\) return;/);
});

const kit = (file) => path.join(__dirname, '..', 'sound-tests', file);
const haveRecordings = fs.existsSync(path.join(__dirname, '..', 'samples', 'sound002.m4a'));
const haveDecoder = (() => { try { require.resolve('@audio/decode-aac'); return true; } catch (_) { return false; } })();

test('sound001 carries its 85 measured strokes as reference events, each a G', () => {
  const marks = JSON.parse(read('sound-tests/recordings/sound001/recording.json')).referenceEvents;
  assert.equal(marks.length, 85);
  assert.ok(marks.every((m, i) => m.chord === 'G' && /^[DU]$/.test(m.stroke) && (i === 0 || m.time > marks[i - 1].time)));
  assert.equal(marks.filter((m) => m.stroke === 'U').length, 42);
});

test('the real recordings: the strum ear hears sound001 as before and nothing in sound002\'s silent start',
  { skip: !(haveRecordings && haveDecoder) && 'recordings or decoder not installed' }, async () => {
    const { loadAudio } = require(kit('common/audio-input'));
    const { productionOnsets } = require(kit('common/analysis'));
    const { compareOnsets } = require(kit('stages'));
    const { recording } = require(kit('runner'));
    const one = recording('sound001');
    const score = compareOnsets(one.referenceEvents, productionOnsets(await loadAudio(one.audioPath)));
    assert.ok(score.matches.length >= 75, `sound001: ${score.matches.length} of 85`);
    assert.ok(score.extra <= 4, `sound001: ${score.extra} extra`);
    const two = recording('sound002');
    const early = productionOnsets(await loadAudio(two.audioPath)).filter((s) => s.time < 4.9);
    assert.ok(early.length <= 3, `sound002: ${early.length} strokes before playing began (23 in 5.63.0)`);
  });

test('5.63.1: version, release notes, handover and test command', () => {
  const [maj, min, patch] = require('../package.json').version.split('.').map(Number);
  assert.ok(maj > 5 || (maj === 5 && (min > 63 || (min === 63 && patch >= 1))));
  assert.match(read('CHANGELOG.md'), /^## v5\.63\.1 · /m);
  assert.match(read('HANDOVER.md'), /^\| 5\.63\.1 \|/m);
  assert.match(require('../package.json').scripts.test, /node test\/v5631\.test\.js/);
});
