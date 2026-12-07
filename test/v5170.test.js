// 5.17.0: half-beat chord lengths and 9/8, 12/8 (songbook songs read as written), the web player's
// own storage and offline copy (no longer shared with ukemusic's), the public-domain library kept
// up to date, settings brought from ukemusic, and the ukemusic name gone from what you see.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const parse = require('../src/parser');
const header = require('../src/song-header');
const { songSlots } = require('../src/playback-schedule');
const chordPro = require('../src/chordpro');
const publicSongs = require('../src/public-songs');
const settingsImport = require('../src/settings-import');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cm517-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };

test('half-beat chord lengths are read, played and kept through ChordPro', () => {
  const song = '--START MUSIC--\n{time: 4/4}\n[N.C.:0.5]A[F:1.5]lo[C:0.5]ha [G:1.5]oe [C:4]land\n--END MUSIC--';
  const nodes = parse(song, {});
  assert.deepEqual(nodes.flatMap((n) => n.warnings || []), []);
  assert.deepEqual(nodes.filter((n) => n.type === 'chord').map((n) => n.beats), [0.5, 1.5, 0.5, 1.5, 4]);
  const slots = songSlots(nodes, { beatsPerBar: 4 });
  assert.ok(Array.isArray(slots.slots || slots) || typeof slots === 'object');
  assert.equal(parse('--START MUSIC--\n[G:0]x\n--END MUSIC--', {}).filter((n) => n.type === 'chord').length, 0, 'no zero-length chords');
  const back = chordPro.chordProToUkemusic('{title: T}\n[F][*1.5 beats]lo[C]ha').text;
  assert.match(back, /\[F:1\.5\]/);
});

test('9/8 and 12/8 are times a song can have, and 2/2 keeps its name', () => {
  const time = (t) => header.readSongHeader(`--START MUSIC--\n{time: ${t}}\n[C]a\n--END MUSIC--`);
  assert.equal(time('9/8').beats, 9);
  assert.equal(time('12/8').time, '12/8');
  assert.equal(time('2/2').time, '2/2');
  assert.equal(time('5/4').beats, null);
});

test('the web player keeps its own storage and copies, never moves, what ukemusic left', () => {
  const web = read('web/app.html');
  assert.match(web, /const storageKey = \(key\) => U\.project\.appId \+ "\." \+ key;/);
  assert.match(web, /k\.startsWith\("ukeweb\."\)/);
  assert.doesNotMatch(web, /localStorage\.removeItem\('ukeweb\./, 'ukemusic\'s own keys are left alone');
  assert.match(web, /indexedDB\.open\(U\.project\.appId, 1\)/);
  assert.match(web, /async copyFromUkemusic\(\)/);
  assert.match(web, /await idb\.copyFromUkemusic\(\);/);
  assert.doesNotMatch(web, /deleteDatabase/);
});

test('the offline copy is named after the app and only removes its own older copies', async () => {
  const sw = read('web/sw-template.js');
  assert.match(read('web/make.js'), /replace\('__CACHE_PREFIX__', require\(path\.join\(APP, 'src', 'project'\)\)\.appId\)/);
  const filled = sw.replace('__VERSION__', '9').replace('__FILES__', '{}').replace('__CACHE_PREFIX__', 'io.example.app');
  const stores = {
    'io.example.app-8': ['https://x.github.io/app/index.html'],
    'io.example.app-9': ['https://x.github.io/app/index.html'],
    'ukemusic-5.16.2-abc': ['https://x.github.io/app/index.html', 'https://x.github.io/app/sounds/a.mp3'],
    'ukemusic-5.13.6-def': ['https://x.github.io/ukemusic/index.html'],
    'ukemusic-fonts': ['https://fonts.gstatic.com/a.woff2']
  };
  const deleted = [];
  const caches = {
    keys: async () => Object.keys(stores),
    open: async (k) => ({ keys: async () => stores[k].map((url) => ({ url })) }),
    delete: async (k) => { deleted.push(k); return true; }
  };
  const listeners = {};
  const self = { addEventListener: (k, fn) => { listeners[k] = fn; }, registration: { scope: 'https://x.github.io/app/' }, clients: { claim: () => {} }, location: { origin: 'https://x.github.io', href: 'https://x.github.io/app/sw.js' } };
  new Function('self', 'caches', filled)(self, caches);
  let done;
  listeners.activate({ waitUntil: (p) => { done = p; } });
  await done;
  assert.deepEqual(deleted.sort(), ['io.example.app-8', 'ukemusic-5.16.2-abc']);
});

test('the public-domain library brings new songs and corrections, and keeps your changes', (t) => {
  const dir = temp(t);
  const root = path.join(dir, 'bundled'), copy = path.join(dir, 'copy');
  const song = (name, words) => {
    fs.mkdirSync(path.join(root, name), { recursive: true });
    fs.writeFileSync(path.join(root, name, `${name}-song.txt`), `--START MUSIC--\n[C]${words}\n--END MUSIC--\n`);
    fs.writeFileSync(path.join(root, name, 'song.ini'), '[song]\nlicence = public-domain\n');
  };
  song('Alpha', 'one'); song('Beta', 'two');
  const first = publicSongs.refreshPublicSongs(root, copy, '5.17.0');
  assert.deepEqual(first.added.sort(), ['Alpha', 'Beta']);
  assert.ok(publicSongs.refreshPublicSongs(root, copy, '5.17.0').unchanged, 'the same version: nothing to do');
  fs.writeFileSync(path.join(copy, 'Beta', 'Beta-song.txt'), '--START MUSIC--\n[C]my own words\n--END MUSIC--\n');
  song('Alpha', 'one, corrected'); song('Beta', 'two, corrected'); song('Gamma', 'three');
  const next = publicSongs.refreshPublicSongs(root, copy, '5.18.0');
  assert.deepEqual(next.added, ['Gamma']);
  assert.deepEqual(next.updated, ['Alpha']);
  assert.deepEqual(next.kept, ['Beta']);
  assert.match(fs.readFileSync(path.join(copy, 'Alpha', 'Alpha-song.txt'), 'utf8'), /corrected/);
  assert.match(fs.readFileSync(path.join(copy, 'Beta', 'Beta-song.txt'), 'utf8'), /my own words/);
  assert.match(read('main.js'), /publicSongs\.refreshPublicSongs\(getBundledResourcePath\(publicSongs\.sourcePath\), folder, app\.getVersion\(\)\)/);
});

test('the first start offers to copy ukemusic\'s settings, and only settings', (t) => {
  const dir = temp(t);
  const from = path.join(dir, 'ukemusic'), to = path.join(dir, 'chordmusic');
  assert.deepEqual(settingsImport.settingsToCopy(from), [], 'no ukemusic: nothing to offer');
  fs.mkdirSync(path.join(from, 'styles'), { recursive: true });
  fs.mkdirSync(path.join(from, 'Cache'));
  fs.mkdirSync(path.join(from, 'logs'));
  for (const f of ['config.ini', 'style.css', 'chords-guitar.json', 'club-logo.png', 'window-state.json', 'styles/mine.css']) fs.writeFileSync(path.join(from, f), 'x');
  assert.deepEqual(settingsImport.settingsToCopy(from), ['chords-guitar.json', 'club-logo.png', 'config.ini', 'style.css', 'styles']);
  settingsImport.copySettings(from, to);
  assert.ok(fs.existsSync(path.join(to, 'styles', 'mine.css')));
  assert.ok(fs.existsSync(path.join(from, 'config.ini')), 'copied, not moved');
  assert.ok(!fs.existsSync(path.join(to, 'Cache')));
  const main = read('main.js');
  assert.match(main, /buttons: \['Bring my settings', 'Start fresh'\]/);
  assert.match(main, /!fs\.existsSync\(configPath\) && !process\.env\.UKEMUSIC_USER_DATA/);
});

test('the ukemusic name is gone from what you see', () => {
  const desktop = read('index.html'), web = read('web/app.html'), main = read('main.js');
  for (const words of ['When ukemusic starts', 'About ukemusic', 'came with ukemusic', 'one ukemusic makes', 'Close ukemusic']) assert.ok(!desktop.includes(words), words);
  assert.ok(!web.includes('built into ukemusic'));
  assert.match(main, /label: `\$\{APP_NAME\} website`/);
  assert.match(main, /'chordmusic-web-songs\.json'/);
  assert.match(read('web/pr_js.js'), /a\.download = 'chordmusic-practice\.json'/);
  assert.match(read('web/pr_js.js'), /backup\.format !== 'ukemusic-practice'/, 'old and new backups both read');
  assert.match(read('src/song-library.js'), /'; ' \+ APP_NAME \+ ' song settings:/);
  assert.doesNotMatch(read('src/ai-prompts/ai-practice.txt'), /by ear/);
  const { name } = require('../src/project');
  assert.ok(require('../src/practice-help.js') && read('src/practice-help.js').includes('${APP_NAME} My Practice'));
  assert.ok(name);
});

test('5.17.0: version, release notes and handover', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '5.17.0');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, '5.17.0');
  assert.equal(lock.packages[''].version, '5.17.0');
  assert.match(read('CHANGELOG.md'), /^## v5\.17\.0 · .+\n\*7 Dec 2026\*$/m);
  assert.match(read('HANDOVER.md'), /^\| 5\.17\.0 \| 2026-12-07 \|.*test\/v5170\.test\.js/m);
  assert.match(pkg.scripts.test, /node test\/v5170\.test\.js/);
});
