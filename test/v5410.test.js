// 5.41.0: the settings review, step 2: strumming, chord changes, the drill and the blues
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.41.0: the chord exercises share Speed up, the Click choice and I use headphones', () => {
  const js = read('web/pr_js.js');
  for (const file of ['web/pr_markup.html', 'index.html']) {
    const html = read(file);
    assert.ok(!html.includes('id="prStrumToo"'));
    assert.match(html, /<div class="pr-section" data-for="strum" hidden>\s+<label class="pr-check" title="Two bars soft, two bars loud">/);
    assert.match(html, /<div class="pr-section" data-for="drill" hidden>\s+<label class="pr-field">Order/);
    assert.match(html, /class="pr-check pr-store" data-not="oneminute metronome"><input id="prClick"/);
  }
  assert.match(js, /const chords = STRUM4\.includes\(pr\.mode\);/);
  assert.match(js, /prClickLevel\(schedule\.events, schedule\.countInDuration \|\| 0\)/);
  assert.match(js, /\(ex\.kind === 'notes' \? prPickKind\(\) : STRUM4\.includes\(pr\.mode\)\)/);
  assert.match(js, /\$p\('prSpeedUp'\)\.value !== 'clean'\) \{ state\.note = `\$\{need \|\| 5\} clean in a row/);
});

test('5.41.0: version, release notes, handover', () => {
  assert.strictEqual(require('../package.json').version >= '5.41.0', true);
  assert.match(read('CHANGELOG.md'), /^## v5\.41\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.41\.0 \| 2026-12-09 \|.*test\/v5410\.test\.js/m);
});
