// 5.17.1: Stage PDF on 1 page (and 2 pages) cut off a song with no part names: its lines all
// counted as the top of the page, were never measured against it, and printed at the biggest
// size, off the foot of page 1. Also a long first part under the title could run off page 1.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); } catch (error) { console.error(`✗ ${name}`); throw error; }
}
const src = read('src/two-pager.js');
const desk = read('index.html');

// just enough of the DOM for blocksOf: elements with classes, text and children
class El {
  constructor(cls = '', text = '', kids = []) { this.className = cls; this.text = text; this.children = kids; }
  get classList() { return this.className.split(/\s+/).filter(Boolean); }
  matches(sel) { return sel.split(',').some((s) => s.trim().split('.').filter(Boolean).every((c) => this.classList.includes(c))); }
  querySelector(sel) { for (const k of this.children) { if (k.matches(sel)) return k; const f = k.querySelector(sel); if (f) return f; } return null; }
  get textContent() { return this.text + this.children.map((k) => k.textContent).join(''); }
  cloneNode() { return this; }
  append(...n) { this.children.push(...n); }
}
global.document = { createElement: () => new El() };
const { blocksOf } = require('../src/two-pager');
const line = (t) => new El('line-group', '', [new El('inline-line', t)]);
const blank = () => new El('line-group', '', [new El('lyrics', '')]);

test('a song with no part names: its lines become parts, split at blank lines', () => {
  const variant = new El('tp-variant', '', [
    new El('song-title', 'A song'), new El('chord-diagrams'), new El('line-group', '', [new El('strum-box', 'D-DU')]),
    line('Intro: C F G'), blank(), line('one'), line('two'), blank(), line('three')
  ]);
  const { head, parts } = blocksOf(variant);
  assert.strictEqual(head.length, 3, 'title, chord shapes and strum stay at the top');
  assert.strictEqual(parts.length, 3);
  assert.ok(parts.every((p) => p.matches('.song-section') && p.matches('.tp-loose')));
  assert.deepStrictEqual(parts.map((p) => p.children.filter((c) => c.textContent).length), [1, 2, 1]);
});

test('lines before the first part name are a part too; named parts are kept as they are', () => {
  const verse = new El('song-section', '', [new El('section', 'Verse'), line('words')]);
  const { head, parts } = blocksOf(new El('tp-variant', '', [new El('song-title', 'T'), line('Intro: C G'), verse]));
  assert.strictEqual(head.length, 1);
  assert.strictEqual(parts.length, 2);
  assert.ok(parts[0].matches('.tp-loose'));
  assert.strictEqual(parts[1], verse);
});

test('anything that would run off a page is counted, so that layout is never taken as fitting', () => {
  assert.match(src, /if \(h > colRoom \+ 1\) over \+= 1;/);
  assert.match(src, /return pages\.length \+ \(over \? 1 : 0\);/);
  assert.match(src, /page\.cols\[page\.cols\.length - 1\]\.length \|\| colRoom < H/);
  assert.match(desk, /html\[data-tp-spacing="normal"\] \.song-section\.tp-loose \{ margin-top: 0 !important; \}/);
});

test('5.17.1: version, release notes and handover', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.17.1');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.17.1');
  assert.equal(lock.packages[''].version, '5.17.1');
  assert.match(read('CHANGELOG.md'), /^## v5\.17\.1 · .+\n\*7 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.17\.1 \| 2026-12-07 \|.*test\/v5171\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5171\.test\.js/);
});
