const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const pkg = require('../package.json');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

test('the project sets its own installer and settings identity', () => {
  assert.notEqual(pkg.project.appId, 'com.ukemusic.app');
  assert.notEqual(pkg.project.productName.toLowerCase(), 'ukemusic');
  assert.match(read('main.js'), /app\.setName\(APP_NAME\)/);
  assert.match(read('main.js'), /path\.join\(app\.getPath\('appData'\), appId\)/);
  assert.equal(require('../electron-builder.config').appId, pkg.project.appId);
  assert.match(read('main.js'), /configDir = app\.getPath\('userData'\)/);
  assert.match(read('index.html'), /link\.href = project\.siteUrl \+ link\.dataset\.projectLink/);
  assert.match(read('web/app.html'), /indexedDB\.open\('ukemusic', 1\)/);
});

test('a fork can set its website and releases from package.json alone', () => {
  execFileSync(process.execPath, ['-e', "const assert = require('node:assert/strict');\nconst fs = require('node:fs');\nconst pkg = require('./package.json');\npkg.project.productName = \"Folk & Friends\";\npkg.project.appId = 'io.github.folk.friend';\npkg.website = 'https://example.org/songs/';\npkg.repository = 'https://github.com/folk/friend';\nconst project = require('./src/project');\nassert.equal(project.siteUrl, pkg.website);\nassert.equal(project.releasesApi, 'https://api.github.com/repos/folk/friend/releases/latest');\nconst { versionCheck } = require('./src/app-updates');\nassert.equal(versionCheck('5.0.0', { tag_name: 'v5.1.0' }).url, 'https://example.org/songs/#download');\nassert.equal(require('./src/editions').BRAND, 'Folk & Friends');\nconst html = require('./web/project-markup').markup(fs.readFileSync('site/index.html', 'utf8'));\nassert.match(html, /Folk &amp; Friends/);\nassert.match(html, /https:\\/\\/example\\.org\\/songs\\//);\nassert.match(html, /https:\\/\\/github\\.com\\/folk\\/friend\\/releases\\/latest/);\nassert.doesNotMatch(html, /markbeachill\\.(?:github\\.io)\\/chordmusic/);\nconst ld = html.match(/<script type=\"application\\/ld\\+json\">([\\s\\S]*?)<\\/script>/)[1];\nassert.equal(JSON.parse(ld)['@graph'][0].name, 'Folk & Friends');"], { cwd: root });
});
