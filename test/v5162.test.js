const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { conversionPrompt, AI_PROMPT } = require('../src/ai-prompt');
const { text } = require('../src/ai-bundle');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the tidy and practice clipboard payloads contain the instructions and the full song', () => {
  const chart = '[G] An original melody goes here.\n[C] Another line with a literal $&.';
  const fixed = conversionPrompt(chart);
  assert.ok(fixed.startsWith(AI_PROMPT.split('[paste the chord sheet here]')[0]));
  assert.ok(fixed.endsWith(chart));
  assert.equal(conversionPrompt(), AI_PROMPT);
  const request = text({ text: chart, notes: 'Keep this note.', choice: 'F' });
  for (const part of ["What I've chosen: F", chart, '=== notes.txt ===', 'Keep this note.']) assert.ok(request.includes(part), part);
});

test('the paste dialogs guide players to AI Helper and desktop copies the whole payload through Electron', () => {
  const desktop = read('index.html'), web = read('web/app.html'), main = read('main.js');
  assert.match(desktop, /Once the song is formatted, try <b>AI Helper<\/b>/);
  assert.doesNotMatch(desktop, /convertAiPrompt|convertAiPractice/);
  assert.match(web, /After adding the song, try <b>AI Helper<\/b>/);
  assert.match(web, /song: \{ \.\.\.song, instrument: myInstrument\(\) \}/);
  assert.match(desktop, /const text = window\.ukemusic\.aiBundle\.text\(song\);\s*const done = await copyAiText\(text\)/);
  assert.match(main, /await clipboard\.writeText\(text\);[\s\S]*?return normalise\(await clipboard\.readText\(\)\) === normalise\(text\)/);
});

test('Copy the prompt with the song replaces the pasted sheet on the clipboard before a song is saved', async () => {
  const desktop = read('index.html');
  const section = (from, to) => {
    const start = desktop.indexOf(from);
    const end = desktop.indexOf(to, start + from.length);
    assert.ok(start >= 0 && end > start, from);
    return desktop.slice(start, end);
  };
  const raw = '    C                 G7\nA morning opens slowly.';
  const chart = '--START MUSIC--\n[C]A morning [G7]opens slowly.\n--END MUSIC--';
  let clipboard = raw, click;
  const status = { textContent: '' };
  const document = { getElementById(id) {
    if (id === 'aiHelperStatus') return status;
    assert.equal(id, 'aiHelperCopy');
    return { addEventListener(_type, action) { click = action; } };
  } };
  vm.runInNewContext([
    section('async function aiBundleSong()', '// 4.99.25: bring back'),
    section('async function aiHelperSong()', "document.getElementById('aiHelperZip').addEventListener"),
    section('async function copyAiText(text)', "document.getElementById('aiHelperTidyPrompt').addEventListener")
  ].join('\n'), {
    document, state: { song: null, suggestedTitle: 'Draft test', transpose: 0 },
    window: { ukemusic: {
      aiBundle: require('../src/ai-bundle'), aiHelper: require('../src/ai-helper'),
      async copyText(value) { clipboard = value; return true; }
    } },
    effectiveConfig: () => ({ song: { instrument: 'guitar' } }),
    getEditorValue: () => chart, loadPlanText: async () => '',
    songCapo: () => 0, keyAfter: () => ({ name: 'C' }), songInstrument: () => ({ soundShift: 0 }),
    aiHelperChoice: () => 'F', setTimeout: () => {}
  });
  await click({ currentTarget: {} });
  assert.ok(clipboard.includes(chart));
  assert.match(clipboard, /What I've chosen: F/);
  assert.match(clipboard, /Song and artist: Draft test/);
  assert.match(clipboard, /Instrument: Guitar/);
  assert.match(status.textContent, /^Copied:/);
});

test('the shared practice prompt distinguishes chord sequence from verified timing in every timing mode', () => {
  const bundle = require('../src/ai-bundle');
  for (const choice of ['F', 'A', [2]]) {
    const prompt = bundle.text({ choice, text: '[C]Day breaks.' }).replace(/\s+/g, ' ');
    assert.match(prompt, /For missing or disputed timing in F, 2 or A, look for a source you can inspect that gives beats or bars/);
    assert.match(prompt, /A chord sheet without durations can support the chord sequence and approximate cues.*?mark the timing UNRESOLVED/);
    assert.match(prompt, /any suggested length PROPOSED and say where to check it against\s+the recording/);
    assert.match(prompt, /before and after duration in beats or bars/);
    assert.match(prompt, /which beats or subdivisions to strike before the next change/);
  }
});
