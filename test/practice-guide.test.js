// The My Practice guide on the website: a main page about your songs, and every exercise on its kind's page,
// with what it's for, its steps and its picture.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EXERCISES, CATEGORIES } = require('../src/practice-catalog');
const { GUIDE, GROUPS, PROBLEMS, SONG, SPOTS, guideFor, fileOf } = require('../web/practice-guide');
const pages = require('../web/pages');

const main = pages.PRACTICE_GUIDE_PAGE.body();
const all = pages.PRACTICE_GUIDE_PAGES;
const bodyOf = (file) => all.find((p) => p.file === file).body();
const ids = EXERCISES.map((e) => e.id);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('every exercise is in the guide, and nothing else is', () => {
  assert.deepStrictEqual(Object.keys(GUIDE).sort(), [...ids].sort());
  for (const c of CATEGORIES) assert.strictEqual(Boolean(GROUPS[c.id]), EXERCISES.some((e) => e.cat === c.id), c.id);
});

test('steps are short, two to four, each at a place on the screen of its own', () => {
  for (const id of ids) {
    const { steps, why, more = '' } = guideFor(id);
    assert.ok(why && !/[.]$/.test(why) && why.split(/\s+/).length <= 20, `${id}: what it's for, in a short sentence`);
    assert.ok(steps.length >= 2 && steps.length <= 4, id);
    assert.strictEqual(new Set(steps.map((s) => s.spot)).size, steps.length, `${id}: two steps at one place`);
    for (const s of steps) assert.ok(s.selector, `${id}: no such place: ${s.spot}`);
    for (const t of [...steps.map((s) => s.text), more]) assert.ok(t.split(/\s+/).length <= 28, `${id}: too long: ${t}`);
  }
});

test('the places are parts of the practice screen', () => {
  const markup = ['pr_markup.html', 'pr_js.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8')).join('');
  for (const [spot, selector] of Object.entries(SPOTS)) {
    const name = selector.match(/^[#.]([\w-]+)/)[1];
    assert.ok(markup.includes(name), `${spot}: ${selector}`);
  }
});

test('each exercise is on its kind\'s page with its picture, and the main page leads to it', () => {
  const img = path.join(__dirname, '..', 'site', 'img', 'practice');
  for (const e of EXERCISES) {
    const body = bodyOf(fileOf(e.cat));
    assert.ok(fs.existsSync(path.join(img, `${e.id}.webp`)), `no picture: npm run practice-pictures -- guide ${e.id}`);
    assert.ok(body.includes(`<h2 id="${e.id}">`) && body.includes(`src="img/practice/${e.id}.webp"`), e.id);
    assert.ok(main.includes(`href="${fileOf(e.cat)}#${e.id}"`), `${e.id}: no link from the main page`);
  }
  for (const f of fs.readdirSync(img)) assert.ok([...ids, 'a-song'].includes(f.replace(/\.webp$/, '')), `a picture of no exercise: ${f}`);
  assert.ok(fs.existsSync(path.join(img, 'a-song.webp')));
});

test('songs come first, then what goes wrong in them', () => {
  assert.ok(main.indexOf('id="song"') > 0 && main.indexOf('id="song"') < main.indexOf('id="problems"') && main.indexOf('id="problems"') < main.indexOf('id="all"'));
  for (const id of [...PROBLEMS.flatMap(([, list]) => list), ...SONG.map((s) => s[2]).filter(Boolean)]) assert.ok(ids.includes(id), id);
});

test('every page of the guide is made by the build, in the sitemap, and has nothing folded away', () => {
  const ignore = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8').split(/\r?\n/);
  assert.strictEqual(all.length, 2 + Object.keys(GROUPS).length);
  for (const p of all) {
    assert.ok(ignore.includes(`site/${p.file}`), p.file);
    assert.ok(pages.sitemap().includes(`/${p.file}<`), p.file);
    assert.ok(!/<details/.test(p.body()), p.file);
  }
});

test('the guide as a PDF is there, made from these words, with a link and every exercise', () => {
  const { guidePrintHtml, wordsMark, pdfInfo } = require('../tools/practice-guide-pdf');
  const pdf = pdfInfo();
  assert.ok(pdf && pdf.mark === wordsMark(), 'the guide has changed since its PDF was made: npm run practice-guide-pdf');
  assert.ok(pdf.bytes < 6e6, `${pdf.bytes}: it goes in the installer too`);
  assert.ok(main.includes(`<a href="practice-guide.pdf" download`));
  const html = guidePrintHtml({});
  const places = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.strictEqual(new Set(places).size, places.length, 'two places with one name');
  for (const id of ids) assert.ok(places.includes(id), id);
  for (const [, to] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(places.includes(to), to);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`  ok  ${name}`); } catch (e) { failed += 1; console.log(`FAIL  ${name}\n      ${e.message}`); }
}
console.log(`\n${tests.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
