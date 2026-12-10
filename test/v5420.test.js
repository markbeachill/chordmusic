// 5.42.0: the settings review, step 3: blues, chord changes and noodling
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('5.42.0: the exercise-only options are in More for this exercise', () => {
  for (const file of ['web/pr_markup.html', 'index.html']) {
    const html = read(file);
    const more = html.slice(html.indexOf('<details id="prMore"'), html.indexOf('</details>', html.indexOf('<details id="prMore"')));
    for (const id of ['prSevenths', 'prQuick', 'prTurn', 'prShuffle', 'prBluesStrum', 'prEvery', 'prChangeStrum', 'prNoodleStrum', 'prNoodleQA', 'prNoodleRhythm']) assert.ok(more.includes(`id="${id}"`), id);
    const top = html.slice(0, html.indexOf('<details id="prMore"'));
    assert.ok(top.includes('id="prBluesKey"') && top.includes('id="prToRoot"') && top.includes('id="prNoodleNotes"'));
    assert.ok(!top.includes('id="prSevenths"'));
  }
  const js = read('web/pr_js.js');
  assert.match(js, /more\.hidden = !\[\.\.\.more\.querySelectorAll\('select, input'\)\]/);
  assert.match(js, /row\('prAutoFaster'\)\.hidden = speeds \|\| ear \|\|/);
});

test('5.42.0: version, release notes, handover', () => {
  assert.ok(require('../package.json').version >= '5.42.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.42\.0 · .+\n\*9 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.42\.0 \| 2026-12-09 \|.*test\/v5420\.test\.js/m);
});
