// AGENTS.md is the one set of instructions for the AI assistants building ChordMusic. This keeps it
// usable: every part is there, it is short enough to be read whole, and the files, folders and
// commands it names exist.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); } catch (error) { console.error(`✗ ${name}`); throw error; }
}
const text = read('AGENTS.md');
const inCode = [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);

test('AGENTS.md has every part, and the four sections of an exercise', () => {
  for (const h of ['The rules', 'Building and checking', 'Designing a screen', 'Where each kind of change goes',
    "The website's style", 'The names we use', 'Handing work over', 'Keeping these instructions right']) {
    assert.ok(text.includes(`\n## ${h}\n`), `no part called "${h}"`);
  }
  assert.match(text, /\n### The checklist\n/);
  assert.match(text, /\n### An exercise's screen: four sections\n/);
  for (const n of [1, 2, 3, 4]) assert.match(text, new RegExp(`^\\| \\*\\*${n}\\. `, 'm'));
});

test('AGENTS.md is under 32 KB (some assistants stop reading there)', () => {
  const size = Buffer.byteLength(text);
  assert.ok(size < 32 * 1024, `${size} bytes: move detail into docs/ and link it`);
});

test('the files and folders AGENTS.md names exist', () => {
  const made = /^(web\/out|sound-tests\/results|site\/old|mysongs|UI review)/;   // built, or kept out of git
  const missing = inCode
    .filter((c) => /^(src|web|docs|test|tools|site|sound-tests|\.github)\/[\w./-]+$/.test(c) && !/NNN/.test(c) && !made.test(c))
    .filter((c) => !fs.existsSync(path.join(ROOT, c)));
  assert.deepStrictEqual(missing, []);
});

test('the commands AGENTS.md names exist', () => {
  const { scripts } = require('../package.json');
  const missing = inCode.map((c) => (c.match(/^npm run ([\w:-]+)/) || [])[1]).filter((s) => s && !scripts[s]);
  assert.deepStrictEqual(missing, []);
  for (const c of inCode) {
    const file = (c.match(/^node ((?:tools|web|sound-tests)\/[\w./-]+)/) || [])[1];
    if (file) assert.ok(fs.existsSync(path.join(ROOT, file)), file);
  }
});

test('CLAUDE.md sends Claude to AGENTS.md', () => {
  assert.match(read('CLAUDE.md'), /^@AGENTS\.md$/m);
});
