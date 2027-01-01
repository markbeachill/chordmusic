// The My Practice guide on the website: every exercise has its steps, its picture and its place on the page.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { EXERCISES, CATEGORIES } = require('../src/practice-catalog');
const { GUIDE, GROUPS, SPOTS, guideFor } = require('../web/practice-guide');
const pages = require('../web/pages');

const body = pages.PRACTICE_GUIDE_PAGE.body();
const ids = EXERCISES.map((e) => e.id);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('every exercise is in the guide, and nothing else is', () => {
  assert.deepStrictEqual(Object.keys(GUIDE).sort(), [...ids].sort());
  for (const c of CATEGORIES) assert.strictEqual(Boolean(GROUPS[c.id]), EXERCISES.some((e) => e.cat === c.id), c.id);
});

test('steps are short, two to four, each at a place on the screen of its own', () => {
  for (const id of ids) {
    const { steps, more = '' } = guideFor(id);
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

test('the page has each exercise with its picture, and a link to it', () => {
  for (const e of EXERCISES) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'site', 'img', 'practice', `${e.id}.webp`)), `no picture: npm run practice-pictures -- guide ${e.id}`);
    assert.ok(body.includes(`id="${e.id}"`) && body.includes(`href="#${e.id}"`) && body.includes(`src="img/practice/${e.id}.webp"`), e.id);
  }
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'site', 'img', 'practice'))) assert.ok(ids.includes(f.replace(/\.webp$/, '')), `a picture of no exercise: ${f}`);
});

test('nothing folded away', () => assert.ok(!/<details/.test(body)));

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`  ok  ${name}`); } catch (e) { failed += 1; console.log(`FAIL  ${name}\n      ${e.message}`); }
}
console.log(`\n${tests.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
