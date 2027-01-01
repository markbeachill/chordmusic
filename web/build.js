const fs = require('fs');
const APP = '../';
const { name } = require('../src/project');
const { markup } = require('./project-markup');
const bundle = fs.readFileSync('umw.js', 'utf8');
// sheet css: the desktop stylesheet without its :root/theme/body rules, plus the strum boxes
let css = fs.readFileSync(APP + 'src/default-style.css', 'utf8');
css = css.slice(css.indexOf('.line-group'));
const strumBox = require(APP + 'src/strum-box.js');
const renderHtml = require(APP + 'src/renderer-html.js');
css += '\n' + strumBox.strumCss() + renderHtml.sheetCss();
// the recordings: WAV beside the page (sounds/, sounds/guitar/), made by make.js
let player = fs.readFileSync(APP + 'src/playback-audio.js', 'utf8')
  .replace("dir: 'src/sounds/ukulele/'", "dir: 'sounds/'")
  .replace("dir: 'src/sounds/guitar/'", "dir: 'sounds/guitar/'")
  .replace('decode(`${file}.flac`)', 'decode(`${file}.wav`)');
if (!player.includes("dir: 'sounds/'") || !player.includes("dir: 'sounds/guitar/'") || !player.includes('${file}.wav')) throw new Error('player paths not replaced');
let html = markup(fs.readFileSync('app.html', 'utf8').replace('<title>ChordMusic web</title>', ''));
const safe = (t) => t.replace(/<\/(script|style)/gi, '<\\/$1');
const put = (marker, value) => { if (!html.includes(marker)) throw new Error(marker); html = html.split(marker).join(value); };
put('/*SHEET_CSS_RAW*/', safe(css));
put('/*SHEET_CSS*/', safe(css));
put('/*KARAOKE_CSS*/', safe(fs.readFileSync('k_css.css', 'utf8')));
put('<!--KARAOKE_MARKUP-->', fs.readFileSync('k_markup.html', 'utf8'));
put('/*KARAOKE_JS*/', safe(fs.readFileSync('k_js.js', 'utf8')));
put('/*PRACTICE_CSS*/', safe(fs.readFileSync('pr_css.css', 'utf8')));
put('<!--PRACTICE_MARKUP-->', fs.readFileSync('pr_markup.html', 'utf8'));
put('/*PRACTICE_JS*/', safe(fs.readFileSync('pr_js.js', 'utf8')));
put('/*SESSION_JS*/', safe(fs.readFileSync(APP + 'src/session-fit.js', 'utf8') + '\n' + fs.readFileSync(APP + 'src/session-screen.js', 'utf8')));
put('/*SHARED_UI_JS*/', safe(['sung-words.js', 'learn-quiz.js', 'sheet-extras.js', 'sheet-chord-editor.js', 'feature-levels.js', 'strum-symbols.js', 'my-strums.js', 'strum-builder.js', 'plan-rows.js'].map((f) => fs.readFileSync(APP + 'src/' + f, 'utf8')).join('\n'))); // 4.75: one copy for both apps
put('/*UMW_BUNDLE*/', safe(bundle));
put('/*PLAYER*/', safe(player));
put('/*SONG_UI_JS*/', safe(fs.readFileSync(APP + 'src/song-ui.js', 'utf8')));
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/ukemusic-web.html', markup('<title>ChordMusic web</title>') + '\n' + html);
// A standalone page for any web server (GitHub Pages): the same app with a doctype, charset and viewport
// 4.45: and a web app: its manifest (Add to Home Screen / Install), icons, and the offline copy (sw.js)
const head = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="icon" href="icons/icon-192.png">',
  '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">',
  "<script>if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>"
].join('\n');
// For search engines and anyone without JavaScript (the app itself needs it): what this is, in words
const about = markup([
  '<title>ChordMusic web player: guitar and ukulele songs and practice</title>',
  '<meta name="description" content="Play along with guitar and ukulele songs, learn them by heart, and try 56 practice exercises. The free ChordMusic player works offline.">',
  '<link rel="canonical" href="https://markbeachill.github.io/chordmusic/app/">'
].join('\n'));
const noscript = markup('<noscript><div style="max-width:42em;margin:2em auto;padding:0 16px;font:17px/1.5 system-ui,sans-serif">'
  + '<h1>ChordMusic web player</h1>'
  + '<p>The free, open-source ChordMusic web player: public-domain songs for guitar and ukulele to play along with, sing with karaoke and learn by heart; your own songs to write and keep on this device; and My Practice, 56 exercises for warm-ups, chord changes, strumming, fingerpicking, scales, ear training and improvising, with a metronome, routines and progress.</p>'
  + '<p>It needs JavaScript. Without it, read about it here: <a href="../practice/">My Practice: all 56 exercises</a> · <a href="../">the ChordMusic website</a> · <a href="https://github.com/markbeachill/chordmusic">the source code on GitHub</a> (MIT licence).</p>'
  + '</div></noscript>');
const page = '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + about + '\n' + head + '\n' + html.replace('\n<div id="app">', () => '\n' + noscript + '\n<div id="app">');
if (!page.includes(noscript)) throw new Error('noscript not placed');
fs.mkdirSync('out/icons', { recursive: true });
for (const f of fs.readdirSync('icons')) fs.copyFileSync('icons/' + f, 'out/icons/' + f);
fs.writeFileSync('out/manifest.webmanifest', JSON.stringify({
  name,
  short_name: name,
  description: 'Guitar and ukulele songs: play along, karaoke, learn by heart, practise, and write your own.',
  id: './',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#f3f6fc',
  theme_color: '#1e50b4',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 2));
fs.writeFileSync('out/index.html', page);
console.log('ok', (html.length / 1024).toFixed(0) + 'KB');
