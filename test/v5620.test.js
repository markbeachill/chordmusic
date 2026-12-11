// 5.62.0: the strum ear hears strokes over strings still ringing, and quiet ones (Mark's recording of an
// Island strum on a baritone, slow to fast: the edge alone heard 38 of its 85 strokes, and none at a
// tenth of the level). The recording isn't in the repository; these sounds are made to behave like it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const SE = require('../src/strum-ear');
const PE = require('../src/pick-ear');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const RATE = 48000;

let seed = 11;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
// a baritone G (D3 G3 B3 D4), each stroke striking the strings again (down low to high, up high to low),
// the last stroke still ringing loudly, as a real one does; up-strokes lighter. Kinds: D, U, X (a chuck), C (the app's click)
function sounds(list, { length, level = 1, ring = 1.2 } = {}) {
  const out = new Float32Array(Math.round(RATE * length));
  const f = [146.8, 196, 246.9, 293.7];
  for (const { time, kind } of list) {
    const at = Math.round(time * RATE);
    if (kind === 'C') { for (let i = 0; i < RATE * 0.05 && at + i < out.length; i += 1) out[at + i] += level * 0.3 * Math.sin(2 * Math.PI * 1000 * i / RATE) * Math.exp(-i / RATE * 120); continue; }
    if (kind === 'X') { for (let i = 0; i < RATE * 0.1 && at + i < out.length; i += 1) out[at + i] += level * 0.5 * noise() * Math.exp(-i / RATE * 60); continue; }
    const amp = (kind === 'U' ? 0.35 : 0.8) * level;
    (kind === 'U' ? [3, 2, 1, 0] : [0, 1, 2, 3]).forEach((s, k) => {
      const off = Math.round((time + k * 0.008) * RATE);
      for (let i = 0; i < RATE * 2 && off + i < out.length; i += 1) {
        const t = i / RATE;
        let v = 0;
        for (let h = 1; h <= 8; h += 1) v += Math.sin(2 * Math.PI * f[s] * h * t) / h;
        out[off + i] += amp * 0.15 * v * Math.exp(-t * ring) + (i < RATE * 0.004 ? noise() * amp * 0.1 : 0);
      }
    });
  }
  for (let i = 0; i < out.length; i += 1) out[i] += noise() * 0.0005 * level;
  return out;
}
const pattern = (p, tempo, bars, start = 0.5) => {
  const eighth = 30 / tempo;
  const list = [];
  for (let b = 0; b < bars; b += 1) [...p].forEach((k, i) => { if (k !== '-') list.push({ time: start + (b * 8 + i) * eighth, kind: k }); });
  return list;
};
// as the app hears: the worklet's own source, 128 samples at a time
function worklet(samples) {
  const posted = [];
  const registered = {};
  const scope = { sampleRate: RATE, currentFrame: 0, AudioWorkletProcessor: class { constructor() { this.port = { postMessage: (m) => posted.push(m) }; } }, registerProcessor: (name, cls) => { registered[name] = cls; } };
  // eslint-disable-next-line no-new-func
  new Function('scope', `with (scope) { ${SE.WORKLET_SOURCE} }`)(scope);
  const node = new registered['uke-strokes']();
  for (let i = 0; i + 128 <= samples.length; i += 128) { scope.currentFrame = i; node.process([[samples.subarray(i, i + 128)]]); }
  return posted;
}
const found = (asked, heard, within = 0.03) => asked.filter((s) => heard.some((h) => Math.abs(h.time - s.time) < within)).length;

test('Island strum on a ringing baritone, 90 to 200 bpm, loud and at a tenth: every stroke, nothing extra', () => {
  for (const tempo of [90, 120, 160, 200]) {
    for (const level of [1, 0.1]) {
      const asked = pattern('D-DU-UDU', tempo, 3);
      const heard = worklet(sounds(asked, { length: asked[asked.length - 1].time + 1, level }));
      assert.ok(found(asked, heard) >= asked.length - 1, `${tempo} bpm, level ${level}: ${found(asked, heard)} of ${asked.length}`);
      assert.ok(heard.length <= asked.length, `${tempo} bpm, level ${level}: ${heard.length} sounds for ${asked.length}`);
    }
  }
});

// 5.63.1: a fiftieth (about -34 dB), not a hundredth: a stroke the flux finds must itself be at least
// minPeak loud, so that a quiet room's own sounds aren't strokes (test/v5631)
test('a quiet microphone (a fiftieth of the level) still hears the strokes; a quiet room alone is not a stroke', () => {
  const asked = pattern('D-DU-UDU', 120, 2);
  const heard = worklet(sounds(asked, { length: asked[asked.length - 1].time + 1, level: 0.02 }));
  assert.ok(found(asked, heard) >= asked.length - 1, `${found(asked, heard)} of ${asked.length}`);
  const room = new Float32Array(RATE * 3);
  for (let i = 0; i < room.length; i += 1) room[i] = noise() * 0.0005;
  assert.deepEqual(worklet(room), []);
});

test('chucks are still damped and the click still dies away at once (the click is left out, chucks are marked)', () => {
  const asked = [{ time: 0.5, kind: 'D' }, { time: 1.0, kind: 'X' }, { time: 1.5, kind: 'D' }, { time: 2.0, kind: 'X' }];
  const heard = worklet(sounds(asked, { length: 3, ring: 6 }));
  assert.equal(found(asked, heard), 4);
  for (const a of asked) {
    const h = heard.find((x) => Math.abs(x.time - a.time) < 0.03);
    assert.equal(SE.isChuck(h), a.kind === 'X', `${a.kind} at ${a.time}: decay ${h.decay}, zcr ${h.zcr}`);
  }
  const clicks = worklet(sounds([{ time: 0.5, kind: 'C' }, { time: 1.0, kind: 'C' }], { length: 1.6 }));
  assert.equal(clicks.length, 2);
  for (const c of clicks) assert.ok(c.decay < 0.3 && c.zcr < 0.08, `click: decay ${c.decay}, zcr ${c.zcr}`);
});

test('the picking ear is unchanged unless asked (strict and rel are off by default); the fallback uses the same settings', () => {
  assert.deepEqual(SE.STRUM_FLUX, { minFlux: 3, lift: 2, minGap: 0.07, strict: true, rel: 0.12 });
  assert.match(PE.fluxTracker.toString(), /strict = false, rel = 0 \}/);
  assert.match(SE.WORKLET_SOURCE, /const fluxTracker = function fluxTracker|const fluxTracker = fluxTracker|const fluxTracker = function|const fluxTracker = \(?function/);
  assert.match(SE.WORKLET_SOURCE, /flux: fluxTracker\(\{ sampleRate, \.\.\.STRUM_FLUX \}\)/);
  assert.match(read('web/pr_js.js'), /SE\.onsetTracker\(\{ sampleRate: ctx\.sampleRate, flux: PE \? PE\.fluxTracker\(\{ sampleRate: ctx\.sampleRate, \.\.\.SE\.STRUM_FLUX \}\) : null \}\)/);
});

test('5.62.0: version, release notes, handover', () => {
  const version = require('../package.json').version;
  const [maj, min] = version.split('.').map(Number);
  assert.ok(maj > 5 || (maj === 5 && min >= 62), version);
  const log = read('CHANGELOG.md');
  assert.match(log, /^## v5\.62\.0 · /m);
  assert.ok(log.indexOf('## v5.62.0 ·') < log.indexOf('## v5.61.1 ·'));
  assert.match(read('HANDOVER.md'), /^\| 5\.62\.0 \|/m);
});
