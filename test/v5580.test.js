const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const help = require('../src/practice-help');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('Changes on the beat gives the timing check its own slide', () => {
  const slides = help.slides('change-beat');
  const timing = slides.find((slide) => slide.title === 'Check your timing');
  assert.match(timing?.text ?? '', /timing/);
  assert.doesNotMatch(slides[0].text, /checks your mic timing/);
});

test('the website checks the slide layout before uploading the site', () => {
  const workflow = read('.github/workflows/web.yml');
  assert.match(workflow, /node web\/make\.js[\s\S]+npm run practice-steady -- slides[\s\S]+actions\/upload-pages-artifact/);
});

test('the release is recorded', () => {
  assert.match(read('CHANGELOG.md'), /^## v5\.58\.0 · .+\n\*11 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.58\.0 \|/m);
});
