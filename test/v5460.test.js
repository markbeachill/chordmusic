// 5.46.0: the settings plan, step 4: Reset this exercise, Back to song settings, Reset all exercise settings
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('5.46.0: the reset buttons, in both apps', () => {
  for (const file of ['web/pr_markup.html', 'index.html']) {
    const html = read(file);
    assert.match(html, /<div id="prResetRow" class="pr-reset-row" role="group" aria-label="Reset"><button id="prReset" type="button">Reset this exercise<\/button><button id="prSongReset" type="button" hidden>Back to song settings<\/button><\/div>/, file);
    assert.match(html, /<button type="button" id="prResetAll">Reset all exercise settings<\/button><\/details>/, file);
    assert.ok(html.indexOf('id="prResetRow"') < html.indexOf('id="prSetup"'), 'above My setup');
  }
});

test('5.46.0: it asks first, offers Undo, and keeps what isn\'t a setting', () => {
  assert.match(js, /button\(state\.ask === 'song' \? 'Back to song settings' : 'Reset to how it started'/);
  assert.match(js, /row\.replaceChildren\(say, button\('Undo'/);
  assert.match(js, /const key = prPrefKey\(pr\.exId\);\n\s*const was = prefs\[key\];\n\s*delete prefs\[key\];/, 'only this instrument\'s');
  assert.match(js, /const KEEP = \['setup', 'micListen', 'instrument'\];/);
  assert.match(js, /pr\.progress\.songSettings = \{\};/);
  assert.match(js, /if \(reset !== true\) prApplySettings\(prMigrate\(pr\.ctx \? saved : settings \|\| saved, e\.mode(, e\.id(, pr\.prefFamily)?)?\)\);/);   // 5.53.0: and the exercise; 5.59.0: and the family
  assert.match(js, /if \(pr\.ctx && !song\) prApplySettings\(settings\);   \/\/ an item's chords are its own, reset or not/);
  // history, routines and songs aren't in reach
  const body = js.slice(js.indexOf('function prResetAllAsk()'), js.indexOf('// ── Routines: what an item'));
  for (const part of ['log', 'myRoutine', 'songPlans', 'exercises', 'days']) assert.ok(!body.includes(`progress.${part}`), part);
});
