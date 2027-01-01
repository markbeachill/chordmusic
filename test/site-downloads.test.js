// The website's download buttons go straight to the installers, also in the minutes after a release when its
// installers aren't made yet
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { pointDownloads } = require('../tools/site-downloads');
const pkg = require('../package.json');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const home = read('site/index.html');
const ENDS = ['-win-x64.exe', '-mac-arm64.dmg', '-mac-x64.dmg', '-linux-x86_64.AppImage'];
const release = (v, ends = ENDS, more = {}) => ({
  tag_name: `v${v}`, draft: false, prerelease: false,
  assets: ends.map((e) => ({ name: `ChordMusic-${v}${e}`, state: 'uploaded', browser_download_url: `https://example.org/${v}${e}` })), ...more
});
const links = (html) => [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*data-file="/g)].map((m) => m[1]);

test('each button says which file it gives, named as the installers are', () => {
  assert.deepStrictEqual([...home.matchAll(/data-file="([^"]+)"/g)].map((m) => m[1]).filter((e) => e[0] === '-' && !e.includes('$')), ENDS);
  assert.strictEqual(pkg.build.artifactName, '${productName}-${version}-${os}-${arch}.${ext}');
});

test('the published page links the newest installers', () => {
  assert.deepStrictEqual(links(pointDownloads(home, [release('2.0.0'), release('1.0.0')])), ENDS.map((e) => `https://example.org/2.0.0${e}`));
});

test('a release still waiting for its installers gives the one before', () => {
  const uploading = release('3.0.0', ['-win-x64.exe']);
  uploading.assets[0].state = 'starter';
  const list = [release('4.0.0', [], { draft: true }), uploading, release('2.0.0', ['-linux-x86_64.AppImage']), release('1.0.0')];
  assert.deepStrictEqual(links(pointDownloads(home, list)), ['1.0.0-win-x64.exe', '1.0.0-mac-arm64.dmg', '1.0.0-mac-x64.dmg', '2.0.0-linux-x86_64.AppImage'].map((f) => `https://example.org/${f}`));
});

test('with no releases the buttons stay as they are', () => {
  assert.strictEqual(pointDownloads(home, []), home);
});

test('the page looks through the releases, and the site is published with the links in it', () => {
  assert.match(home, /\/releases\?per_page=10/);
  const flow = read('.github/workflows/web.yml');
  const at = flow.indexOf('node tools/site-downloads.js _site');
  assert.ok(at > flow.indexOf('node tools/prepare-site.js _site') && at < flow.indexOf('upload-pages-artifact'));
});
