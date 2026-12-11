// 5.45.0: the settings plan, step 3: one instrument, kept in practice.json; settings for ukulele and guitar
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PP = require('../src/practice-progress');
const PLN = require('../src/practice-plan');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const js = read('web/pr_js.js');

test('5.45.0: the instrument is at the top of My Practice, its name only, in both apps', () => {
  for (const file of ['web/pr_markup.html', 'index.html']) {
    const html = read(file);
    assert.match(html, /<select id="prInstrument" class="pr-instrument" aria-label="Instrument" title="Instrument"><\/select>\s*<span id="prToday"/, file);
    assert.ok(!html.includes('Instrument / tuning<select'), file);
  }
  assert.match(js, /new Option\(i\.name, i\.id\)\)\);   \/\/ 5\.45\.0: the name only/);
});

test('5.45.0: kept in practice.json; a song uses its own', () => {
  assert.match(js, /const kept = pr\.progress\?\.preferences\?\.instrument;\n\s*if \(prMainInstrument\(kept\)\) return kept;/);
  assert.match(js, /pr\.progress\.preferences\.instrument = id;/);
  assert.match(js, /const id = pr\.songInstrument \|\| prGlobalInstrument\(\);/);
  assert.match(js, /sel\.disabled = Boolean\(pr\.songInstrument\);/);
  assert.match(read('index.html'), /window\.ukemusicDefaultInstrument = \(\) => state\.config\?\.song\?\.instrument;/);
  assert.match(read('index.html'), /\}\), instrument: L\.instrument\.id \};/);
  const web = read('web/app.html');
  assert.match(web, /\}\), instrument: L\.p\.instrument \};/);
  assert.match(web, /window\.ukemusicInstrumentChosen = \(id\) =>/);
  assert.match(web, /if \(window\.ukemusicPracticeInstrument\) window\.ukemusicPracticeInstrument\(\$\('myInstrument'\)\.value\);/);
  // a song in My routine carries its instrument to its steps
  const progress = { songPlans: [{ title: 'S', routine: { title: 'S', instrument: 'guitar', steps: [{ id: 'one-minute', minutes: 1 }] } }] };
  const run = PLN.runSteps(progress, [{ key: 'song:S', song: 'S', on: true }]);
  assert.equal(run.steps[0].songInstrument, 'guitar');
});

test('5.45.0 (changed in 5.59.0): saved settings by family; see v5590 for the baritone', () => {
  assert.match(js, /const prSaveFamily = \(family = prFamily\(\)\) => \(family === 'guitar' \|\| family === 'baritone' \? family : 'uke'\);/);
});

test('5.45.0: history says the instrument', () => {
  const data = PP.emptyProgress();
  PP.logSession(data, 'downs', { date: '2026-12-10', seconds: 60, instrument: 'guitar' });
  PP.logClean(data, 'downs', { date: '2026-12-10', tempo: 80, instrument: 'soprano' });
  PP.logScore(data, 'one-minute', { date: '2026-12-10', count: 30, instrument: 'baritone' });
  assert.deepEqual(data.log.map((x) => x.instrument), ['guitar', 'soprano', 'baritone']);
  assert.match(js, /instrument: pr\.session\.instrument \}\);/);
});
