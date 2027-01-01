#!/usr/bin/env node
// 5.48.0: the website's My Practice pictures, taken from the web player (the practice screens are the
// same markup in both apps: web/pr_markup.html). No Electron and no PDFs, so it runs anywhere with a
// browser, in about three minutes.
//
//   npm run practice-pictures                      every picture below
//   npm run practice-pictures -- strum-heard blues only those (names without .webp)
//
// Needs, once:  npm install --no-save playwright   (and  npx playwright install chromium, or the
// Microsoft Edge or Google Chrome already on the computer is used). It builds the web player first
// (node web/make.js). Your own songs and settings are left alone: the browser starts empty each time.
//
// What the microphone heard: nothing listens here. Picture mode (window.ukemusicPracticePicture,
// src/practice-picture.js) feeds a made-up player, mostly in time with a miss, a late stroke and a
// wrong string now and then, into the same marking and drawing a real microphone uses.
//
// Desktop pictures are 1360×860 (as tools/site-pictures.js); phone pictures 390×844 at 2×.
// The pages that use them: docs/user-guide.md, docs/user-guide-phone.md, web/pages.js, site/index.html.
const fs = require('fs');
const path = require('path');
const http = require('http');

const REPO = path.resolve(__dirname, '..');
const OUT = path.join(REPO, 'web', 'out');
const IMG = path.join(REPO, 'site', 'img');
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
const log = (...a) => console.log('practice-pictures', ...a);
const find = (mod) => { try { return require.resolve(mod, { paths: [REPO, __dirname] }); } catch (_e) { return require.resolve(mod); } };
let playwright;   // loaded when the pictures are taken (the tests read SCENES without it)
function needPlaywright() {
  try { playwright = require(find('playwright')); } catch (_e) {
    console.error('\nThe practice pictures need Playwright. Install it once with:  npm install --no-save playwright pdfjs-dist@4.10.38   then:  npx playwright install chromium\n');
    process.exit(1);
  }
}

async function launchBrowser() {
  const errors = [];
  const args = ['--autoplay-policy=no-user-gesture-required'];
  for (const channel of [undefined, 'msedge', 'chrome']) {
    try { return await playwright.chromium.launch(channel ? { channel, args } : { args }); } catch (error) { errors.push(String(error.message).split('\n')[0]); }
  }
  console.error(`\nThe practice pictures need a browser: npx playwright install chromium (or Edge or Chrome)\n${errors.join('\n')}\n`);
  process.exit(1);
}

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
  const server = http.createServer((req, res) => {
    let file = path.join(OUT, decodeURIComponent(req.url.split('?')[0]));
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!file.startsWith(OUT) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// The pictures: [name, phone?, what it shows]. Each step below opens what it says and takes it.
const SCENES = [
  ['practice', false, 'Exercises: Chords & changes, the cards, One-minute changes in the routine twice'],
  ['practice-today', false, 'Today: a routine of four (the two it starts with, and two added), the instrument at the top'],
  ['practice-song-page', false, "Songs: The Wild Rover's page, its steps with switches, Practise all and Edit"],
  ['practice-history', false, 'History: the week, and Keep your practice safe open'],
  ['strum-heard', false, 'The island strum, mid-round with the microphone: an exercise screen, all four parts'],
  ['practice-settings', false, "An exercise's settings, with More for this exercise and My setup open"],
  ['practice-reset', false, 'Reset this exercise, asking first'],
  ['pick-heard', false, 'Four-string pattern with the microphone: the tab and what was heard under it'],
  ['beat-heard', false, 'Changes on the beat with the microphone: the chord and its timing in the box'],
  ['one-minute', false, 'One-minute changes, during the minute: the chords heard and the count'],
  ['blues', false, '12-bar blues, mid-round: Bar 5 of 12, the chords as a strip'],
  ['learn-strum', false, 'Learn a strum, its second step (muted), the app playing'],
  ['ear-changes', false, 'Ear training: Hear the changes in a song, a whole line filled in and right'],
  ['ear-numbers', false, 'Ear training: Name the progression, two gaps, the first one filled in'],
  ['phone-practice-today', true, 'Phone: Today, the tabs and the instrument'],
  ['phone-practice-exercise', true, 'Phone: the island strum mid-round, Start and the tempo at the foot'],
  ['phone-practice-settings', true, "Phone: an exercise's settings, taking the screen"]
];

async function take(base) {
  needPlaywright();
  const b = await launchBrowser();
  const made = [];
  for (const [name, phone, about] of SCENES) {
    if (!want(name)) continue;
    const ctx = await b.newContext(phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: playwright.devices['iPhone 15'].userAgent }
      : { viewport: { width: 1360, height: 860 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => log('page error:', e.message));
    p.on('dialog', (d) => d.accept());
    const close = () => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    const js = (id) => p.evaluate((id) => document.getElementById(id)?.click(), id);
    const wait = (ms) => p.waitForTimeout(ms);
    const home = async () => {
      await p.goto(`${base}/index.html`); await wait(2500); await close();
      await js('libPractice'); await wait(1500); await close();
      await p.evaluate(() => window.ukemusicPracticePicture(true));
    };
    const exercise = async (id, { mic = true } = {}) => {
      await p.evaluate((id) => window.ukemusicPractice(id), id); await wait(1200); await close();
      await p.evaluate((mic) => { const l = document.getElementById('prListen'); if (l && l.checked !== mic) l.click(); }, mic);
    };
    const start = async () => { if (phone && await p.isVisible('#prMobileStart').catch(() => false)) await p.click('#prMobileStart'); else await js('prStart'); };
    const add = (id) => p.evaluate((id) => { document.querySelector(`.pr-card[data-ex="${id}"] .pr-card-add`)?.click(); document.querySelector(`.pr-card[data-ex="${id}"] .pr-add-form .primary`)?.click(); }, id);
    const cat = (c) => p.evaluate((c) => document.querySelector(`#prCats [data-cat="${c}"]`)?.click(), c);
    const settingsOpen = async () => { if (await p.evaluate(() => document.getElementById('prSettingsToggle')?.getAttribute('aria-expanded') === 'false')) await js('prSettingsToggle'); await wait(400); };
    try {
      await home();
      if (name === 'practice') {
        await js('prTabExercises'); await cat('chords'); await wait(400); await add('one-minute'); await add('one-minute');
        await p.evaluate(() => { document.getElementById('prHome').scrollTop = 0; document.activeElement?.blur(); });
      } else if (name === 'practice-today' || name === 'phone-practice-today') {
        await js('prTabExercises');
        // the routine starts with Down-strums and Chord switching: two more after them
        for (const [c, id] of [['chords', 'one-minute'], ['warmup', 'spider-1234']]) { await cat(c); await wait(300); await add(id); }
        await js('prTabRoutine'); await wait(500);
        await p.evaluate(() => { document.getElementById('prHome').scrollTop = 0; document.activeElement?.blur(); });
      } else if (name === 'practice-song-page') {
        await js('practiceClose'); await wait(600);
        await p.evaluate(() => { const row = [...document.querySelectorAll('#songList .song-practise')].find((b) => /Wild Rover/.test(b.getAttribute('aria-label') || '')); row?.click(); });
        await wait(2500); await close();
      } else if (name === 'practice-history') {
        await exercise('downs', { mic: false }); await start(); await wait(6000); await js('prStop'); await wait(500);
        await js('prBack'); await wait(800); await js('prTabHistory'); await wait(500);
        await p.evaluate(() => { const d = document.querySelector('#prHistory .pr-safe'); if (d) d.open = true; document.getElementById('prHome').scrollTop = 0; });
      } else if (name === 'strum-heard' || name === 'phone-practice-exercise') {
        await exercise('island'); await start(); await wait(15000);
      } else if (name === 'practice-settings' || name === 'phone-practice-settings') {
        await exercise('island'); await settingsOpen();
        await p.evaluate(() => { for (const id of ['prMore', 'prSetup']) { const d = document.getElementById(id); if (d) d.open = true; } document.getElementById('prMore')?.scrollIntoView({ block: 'start' }); });
      } else if (name === 'practice-reset') {
        await exercise('island'); await settingsOpen(); await js('prReset'); await wait(400);
        await p.evaluate(() => document.getElementById('prResetRow')?.scrollIntoView({ block: 'center' }));
      } else if (name === 'pick-heard') {
        await exercise('four-string'); await start(); await wait(26000);
      } else if (name === 'beat-heard') {
        await exercise('change-beat'); await start(); await wait(15000);
      } else if (name === 'one-minute') {
        await exercise('one-minute'); await start(); await wait(15000);
      } else if (name === 'blues') {
        await exercise('blues'); await start(); await wait(19000);
      } else if (name === 'learn-strum') {
        await exercise('learn-strum', { mic: false }); await start(); await wait(13000);
      } else if (name === 'ear-changes' || name === 'ear-numbers') {   // 5.72.0
        const level = name === 'ear-changes' ? '3' : '2';
        await exercise(name === 'ear-changes' ? 'ear-song' : 'ear-progression');
        await p.selectOption('#prQuizLevel', level); await wait(300); await start(); await wait(600);
        // the right answers: all of them, or the first
        const answers = await p.evaluate(() => { const { list, k } = window.ukemusicPracticeState.quiz; return list[k].answers; });
        for (const a of name === 'ear-changes' ? answers : answers.slice(0, 1)) await p.click(`#prQuizAnswers button[data-id="${a}"]`);
        await wait(7000);   // played to the end: nothing lit
      }
      await p.evaluate(() => document.activeElement?.blur());
      await wait(300);
      const png = await p.screenshot();
      const webp = await p.evaluate(async (data) => {
        const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', 0.82);
      }, png.toString('base64'));
      fs.writeFileSync(path.join(IMG, `${name}.webp`), Buffer.from(webp.split(',')[1], 'base64'));
      made.push(name);
      log('saved', `site/img/${name}.webp`, `(${about})`);
    } catch (e) {
      log(`!! not taken: ${name}: ${String(e.message).split('\n')[0]}`);
    }
    await ctx.close();
  }
  await b.close();
  return made;
}

if (require.main === module) {
  (async () => {
    log('building the web player (node web/make.js)…');
    require('child_process').execFileSync(process.execPath, [path.join(REPO, 'web', 'make.js')], { stdio: 'inherit', cwd: REPO });
    const server = await serve();
    const made = await take(`http://127.0.0.1:${server.address().port}`);
    server.close();
    log(`done: ${made.length} pictures. Look at them in site/img (git diff), then build the site: node web/make.js`);
  })().catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { SCENES };
