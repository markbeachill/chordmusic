// 4.42: Learn in the web player: from memory, Next chord?, the learn sheet, Chord patterns and the circle.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); } catch (error) { console.error(`✗ ${name}`); throw error; }
}
const WEB = path.join(__dirname, '..', 'web');
const app = fs.readFileSync(path.join(WEB, 'app.html'), 'utf8');
const k = fs.readFileSync(path.join(WEB, 'k_js.js'), 'utf8');

test('the Learn button and its dialogs', () => {
  for (const id of ['learnBtn', 'learnDialog', 'learnStage', 'learnPlay', 'learnQuizBtn', 'learnSheetBtn', 'learnPatternsBtn', 'learnCircleBtn', 'quizDialog', 'learnSheetDialog', 'learnSheetFrame', 'learnInfoDialog']) assert.ok(app.includes(`id="${id}"`), id);
});

test('from memory in the web karaoke: fading chords, no shapes, kept on a line tap', () => {
  assert.ok(k.includes('function karaokeStart(ir, schedule, startLine, endLine = 0, learn = null)'));
  assert.ok(k.includes("window.ukemusic.learn.fadePlan(ir, analysis, learn.stage)") && k.includes('learnChordEl(chord, piece.chord, line.line)'));
  assert.ok(k.includes('holder.hidden = !karaokeShapesOn() || Boolean(karaokeView.learn)'));
  assert.ok(app.includes('window.__k.start(ir, schedule, fromLine, 0, learnOpts)') && app.includes('window.__k.learnOpts()'));
  assert.ok(fs.readFileSync(path.join(WEB, 'k_css.css'), 'utf8').includes('.k-chord.k-hidden'));
});

test('the analysis is the desktop app\'s own (src/learn.js through the bundle)', () => {
  for (const f of ['U.learn.quizQuestions', 'U.learn.learnSheetHtml', 'U.learn.chordMap', 'U.learn.circleSvg', 'U.learn.circleNotes', 'U.progressions.analyse(ir, { key })']) assert.ok(app.includes(f), f);
  const preload = fs.readFileSync(path.join(__dirname, '..', 'src', 'preload.js'), 'utf8');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'learn-quiz.js'), 'utf8').includes('learn.quizOptions('), 'the quiz screen (4.75: src/learn-quiz.js, shared)');
  assert.ok(preload.includes("learn: require('./learn')"));
});

test('the web player\'s learn sheet names the web player\'s menus', () => {
  assert.ok(require('../src/learn').learnSheetHtml({ title: 'T' }).includes(' (Practise this song)'), 'the song’s practice entry point is named');
});

test('on a phone the play bar fits (4.99.11: one row, the rest behind ⋯)', () => {
  assert.ok(/@media \(max-width: 600px\) \{\s*\.player-row \{ flex-wrap: nowrap/.test(app));
  assert.ok(/\.player-row > \.player-extra \{ display: none; \}/.test(app));
});

// ── The website: a page for each purpose, Your songs, and the AI prompt ──
const ROOT = path.join(__dirname, '..');

test('the website: a page for each purpose and Your songs, built with the doc pages', () => {
  const pages = require('../web/pages');
  // 5.64: the new website's task pages (learn, perform, teach and chord-sheets now move to these)
  assert.deepStrictEqual(pages.PAGES.map((p) => p.file), ['practise.html', 'print.html', 'clubs.html'] /* 5.66: play-along.html moved into practise.html and clubs.html */);
  assert.strictEqual(pages.SONGS_PAGE.file, 'songs.html');
  for (const p of pages.PAGES) {
    for (const k of ['h1', 'lede', 'action']) assert.ok(p[k] && p[k].length, `${p.file}: ${k}`);
    const sections = p.sections();
    assert.ok(sections.length, `${p.file}: sections`);
    for (const s of sections) for (const f of s.features || []) if (f.img) assert.ok(fs.existsSync(path.join(ROOT, 'site', 'img', f.img)), f.img);
  }
  assert.ok(fs.readFileSync(path.join(ROOT, 'web', 'make.js'), 'utf8').includes("require('./pages.js').build()"));
  const ignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const f of ['learn.html', 'practise.html', 'perform.html', 'teach.html', 'chord-sheets.html', 'play-along.html', 'print.html', 'clubs.html', 'help.html', 'about.html', 'songs.html', 'how-learn-works.html', 'phone.html']) assert.ok(ignore.includes(`site/${f}`), f);
  const header = pages.siteHeader('print.html');
  assert.ok(header.includes('href="print.html" aria-current="page"') && header.includes('href="./#get"'));
});

test('the front page: what it does, browser or computer, and every link goes somewhere', () => {
  const site = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8');
  assert.ok(site.includes('id="what-it-does"') && site.includes('<section id="get">') && site.includes('id="download"'));
  const local = [...site.matchAll(/href="([a-z-]+\.html)(#[^"]*)?"/g)].map((m) => m[1]);
  const P = require('../web/pages');
  const made = [...P.EDITION_PAGES.map((p) => p.file), ...P.PAGES.map((p) => p.file), 'songs.html', P.PHONE_PAGE.file, P.INSTRUMENTS_PAGE.file, P.FEATURES_PAGE.file, P.DROPBOX_PAGE.file, P.GALLERY_PAGE.file, P.PRACTICE_GUIDE_PAGE.file, P.HELP_PAGE.file, P.ABOUT_PAGE.file, ...P.REDIRECTS.map((r) => r.file), ...require('../web/docs').PAGES.map((p) => p.html)];
  for (const f of new Set(local)) assert.ok(made.includes(f), `${f} is linked but not made`);
  for (const img of [...site.matchAll(/src="img\/([^"]+)"/g)].map((m) => m[1])) assert.ok(fs.existsSync(path.join(ROOT, 'site', 'img', img)), img);
});

test('the AI prompt describes the format the app reads', () => {
  const { AI_PROMPT } = require('../src/ai-prompt');
  for (const bit of ['--START MUSIC--', '[C]Oh my [G7]darling', '[[Chorus]]', '{D-DU-UDU}', '{3/4 D-DUDU}', '[Em:2]', '[C x3]', '| C | G | Am | F |', '(x2)', '[C↓]', '[N.C.]']) assert.ok(AI_PROMPT.includes(bit), bit);
  // a song written by its rules reads with no warnings
  const parse = require('../src/parser');
  const song = '--START MUSIC--\n{D-DU-UDU}\n[[Intro]] | C | G | Am | F |\n\n[[Verse 1]]\n[C]Oh my [G7]darling, [Em:2]oh my [Am]darling\n[C x3] (x2)\n\n[[Chorus]]\n[C↓]Gone for [N.C.]ever | C G |\n--END MUSIC--\n';
  const warnings = parse(song).flatMap((n) => n.warnings || []);
  assert.deepStrictEqual(warnings, []);
});

test('the tidy prompt is available in AI Helper and uses the shared prompt', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="aiHelperTidyPrompt"') && html.includes('window.ukemusic.aiConversionPrompt(getEditorValue())'));
  const preload = fs.readFileSync(path.join(ROOT, 'src', 'preload.js'), 'utf8');
  assert.ok(preload.includes("aiConversionPrompt: require('./ai-prompt').conversionPrompt") && preload.includes('copyText: (text)'));
  assert.ok(fs.readFileSync(path.join(ROOT, 'WRITING.md'), 'utf8').includes('**Tidy a difficult sheet**'));
});

test('a setlist with long names stays in its column', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('grid-template-columns: minmax(0, 1fr); gap: 4px; }') && html.includes('.setlist-songs li { min-width: 0; }'));
});
