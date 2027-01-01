// The website's pages for each purpose (Learn, Practise, Perform, Teach, Chord sheets),
// "Bring your songs" and "Phone and tablet": run by web/make.js (so on every website build), they're written into site/
// in the home page's own look, and aren't kept in git. The words are here, as data; each page
// stands on its own, so some things are said on more than one page.
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..');
const SITE = path.join(APP, 'site');
const SITE_URL = 'https://markbeachill.github.io/chordmusic/';   // canonical addresses, sitemap, structured data
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The menu at the top of every page (5.64: the new website): what you can do with ChordMusic,
 *  then Help, and the two ways to get it as buttons: Open in your browser, Download */
// 5.66: what a visitor came to do (Mark chose "Journeys plus paste box")
const NAV = [
  { href: 'songs.html', label: 'Make a sheet playable' },
  { href: 'practise.html', label: 'Practise a song' },
  { href: 'print.html', label: 'Print a song' },
  { href: 'clubs.html', label: 'Play with others' },
  { href: 'help.html', label: 'Help' }
];
// the phone menu also has room for these (the footer has the reference pages)
const MORE_NAV = [
  { href: 'user-guide.html', label: 'User guide' },
  { href: 'features.html', label: 'All features' }
];
function siteHeader(current = '', base = '') {
  const link = (n) => `<a class="opt" href="${base}${n.href}"${(n.href === current || n.href + 'index.html' === current) ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`;
  const links = NAV.map(link).join('');
  const more = MORE_NAV.map(link).join('');
  // 5.68 (Mark): on a phone the five journeys are large tiles under the bar, never only in the menu
  const journeys = NAV.map((n) => link(n).replace('class="opt"', 'class="journey"')).join('');
  // 5.67 (Mark): the desktop app billed as high as the browser: two buttons, Download named for this computer
  const open = `<a class="btn primary small" href="${base}app/">Open in your browser</a>`;
  const get = `<a class="btn small os-download" href="${base || './'}#get">Download</a>`;
  return `<header class="top">
  <div class="wrap">
    <a class="brand" href="${base || './'}"><img src="${base}img/icon-64.png" alt=""><span class="brand-name">ChordMusic</span></a>
    <nav class="links" aria-label="Site navigation">${links}</nav>
    <div class="top-buttons">${open}${get}</div>
    <div class="mobile-nav">
      <a class="btn primary small" href="${base}app/">Open in browser</a>
      <a class="btn small os-download" href="${base || './'}#get">Download</a>
      <details class="site-menu"><summary>Menu</summary><nav aria-label="Site navigation">${links}<span class="menu-more">${more}<a class="opt" href="${base || './'}#get">Download the desktop app (Windows, Mac, Linux)</a></span></nav></details>
    </div>
  </div>
  <nav class="journey-strip" aria-label="What you came to do">${journeys}</nav>
</header>`;
}

function onThisPage(links, { fold = true } = {}) {
  if (links.length < 2) return '';
  const items = `<ul>${links.map(({ id, title }) => `<li><a href="#${esc(id)}">${esc(title)}</a></li>`).join('')}</ul>`;
  return fold && links.length > 12   // 5.66: open unless the list is long (Mark: nothing hidden)
    ? `<nav class="page-links" aria-label="On this page"><details><summary>On this page</summary>${items}</details></nav>`
    : `<nav class="page-links" aria-label="On this page"><strong>On this page</strong>${items}</nav>`;
}

function withPageContents(body, { task = false, fold = true } = {}) {
  const links = [];
  const used = new Set([...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const headings = body.replace(/<h([23])([^>]*)>([^\n]*?)<\/h\1>/g, (all, level, attrs, inner) => {
    if (level !== '2' && !attrs.includes('data-page-topic')) return all;
    const title = inner.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
    if (!title) return all;
    let id = attrs.match(/\bid="([^"]+)"/)?.[1];
    if (!id) {
      const base = 'topic-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      id = base;
      for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
      used.add(id);
      attrs += ` id="${id}"`;
    }
    if (!task || level === '2') links.push({ id, title });
    return `<h${level}${attrs}>${inner}</h${level}>`;
  });
  if (body.includes('class="hero-list"')) return headings;
  return headings.replace(/(<div class="page-hero"><div class="wrap">[\s\S]*?)(\n<\/div><\/div>)/,
    (_all, hero, end) => `${hero}\n  ${onThisPage(links, { fold })}${end}`);
}

/** The footer: every page of the site (the top menu is short, so the footer reaches the rest), and the light/dark switch */
const FOOTER_LINKS = [
  ['Guides', [['user-guide.html', 'User guide'], ['user-guide-phone.html', 'Phone guide'], ['practice-guide.html', 'My Practice guide'], ['practice/', 'Every exercise'], ['guide.html', 'How to write songs'], ['how-learn-works.html', 'How Learn works'], ['chordpro.html', 'ChordPro']]],
  ['More', [['features.html', 'All features'], ['instruments.html', 'Instruments'], ['phone.html', 'Phone and tablet'], ['dropbox.html', 'Shared Dropbox folder'], ['gallery.html', 'Gallery'], ['changes.html', "What's new"], ['about.html', 'About'], ['songs.html#songbook', 'ChordMusic Songbook'], ['guitar.html', 'Guitar Edition'], ['ukulele.html', 'Ukulele Edition'], ['old/', 'Previous website']]]
];
function footerLinks(base = '') {
  return FOOTER_LINKS.map(([h, links]) => `<span class="ref">${h}: ${links.map(([href, label]) => `<a href="${base}${href}">${esc(label)}</a>`).join(' · ')}</span>`).join('\n    ');
}
function siteFooter() {
  return `<footer>
  <div class="wrap">
    <span class="promise">Free and open source · No account · No adverts · Works offline</span>
    <span>ChordMusic by Mark Beachill · MIT licence · <a class="repo-link" href="https://github.com/markbeachill/chordmusic">ChordMusic on GitHub</a></span>
    ${footerLinks()}
    <button class="theme" id="theme" type="button">Light / dark</button>
  </div>
</footer>`;
}
const THEME_SCRIPT = `<script>
(() => {
  const openTopic = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const topic = target.closest('.topic') || target.querySelector(':scope > details.topic');
    if (topic && topic.tagName === 'DETAILS' && !topic.open) {
      topic.open = true;
      target.scrollIntoView();
    }
  };
  openTopic();
  addEventListener('hashchange', openTopic);
  // 5.67: name the Download buttons for this computer (a phone or tablet keeps the plain word)
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) && !/iPhone|iPad/.test(ua) && navigator.maxTouchPoints < 2 ? 'Mac' : /Linux/.test(ua) && !/Android/.test(ua) ? 'Linux' : '';
  if (os) for (const a of document.querySelectorAll('.os-download')) a.textContent = \`Download for \${os}\`;
  const root = document.documentElement;
  try { const t = localStorage.getItem('ukemusic-site-theme'); if (t) root.dataset.theme = t; } catch (_e) { /* not kept */ }
  document.getElementById('theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('ukemusic-site-theme', root.dataset.theme); } catch (_e) { /* not kept */ }
  });
})();
</script>`;

// Extra styles for these pages (the rest comes from the home page)
const PAGE_CSS = `
/* 4.95: plain, as the website's style asks (AGENTS.md): four text sizes, no boxes or shadows */
.feature:has(> .topic) { margin: 0; }
.topic > summary h3 { display: inline; font: inherit; }
.feature > .topic figure { max-width: 700px; }
.songs-pd { columns: 2; column-gap: 40px; }
@media (max-width: 760px) { .songs-pd { columns: 1; } }
.course-wrap, .table-scroll { overflow-x: auto; margin: 8px 0 20px; }
table.course, table.compare { width: 100%; border-collapse: collapse; }
table.course { min-width: 560px; }
table.course th, table.course td, table.compare th, table.compare td { padding: 6px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
table.course thead th, table.compare thead th { border-bottom: 2px solid var(--ink); }
table.course td { color: var(--muted); }
table.compare tbody th { color: var(--muted); font-weight: 600; width: 7em; }
.g-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 20px; margin-top: 12px; }
.gallery-preview { max-width: 240px; }
.g-card { display: flex; flex-direction: column; gap: 4px; text-decoration: none; color: var(--ink); }
.g-thumb { display: block; background: #fff; border: 1px solid var(--line); overflow: hidden; aspect-ratio: 210 / 297; }
.g-thumb img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.g-card:hover .g-thumb { border-color: var(--teal); }
.g-name { font-weight: 700; }
.g-name small, .g-what, .g-more { font-size: 14px; color: var(--muted); font-weight: 400; }
.g-more { margin-top: 12px; }
.ex-list { margin: 0; padding-left: 20px; columns: 2; column-gap: 40px; }
@media (max-width: 760px) { .ex-list { columns: 1; } }
.ex-list li { break-inside: avoid; margin: 0 0 8px; }
.ex-list .ex-name { font-weight: 700; }
.ex-list .ex-level { font-size: 14px; color: var(--teal-ink); margin-left: 6px; }
.ex-list .ex-aim { display: block; color: var(--muted); }
`;

function featureRow(f) {
  const list = f.list ? `<ul>${f.list.map((x) => `<li>${x}</li>`).join('')}</ul>` : '';
  // 5.64: open on the page (nothing folded away), the words beside the picture on a wide screen
  const shot = f.img ? `<figure><img class="shot" src="img/${f.img}" loading="lazy" width="1360" height="${f.h || 860}" alt="${esc(f.alt || '')}"><figcaption>${esc(f.cap || f.alt || '')}</figcaption></figure>` : (f.html || '');
  return `<div class="feature${shot ? '' : ' text-only'}"${f.id ? ` id="${f.id}"` : ''}><div class="text"><h3>${f.h3}</h3>${(f.p || []).map((x) => `<p>${x}</p>`).join('')}${list}</div>${shot}</div>`;
}

// ── What the app does, topic by topic (the words and pictures the pages below are made of).
// Before 5.64 each of these was a page of its own (learn.html … chord-sheets.html); those addresses
// now lead to the new pages (REDIRECTS). ──
const TOPICS = [
  {
    file: 'learn.html', title: 'Learn a song by heart', blurb: 'Get a song into your head and your fingers, so you can play it without the sheet.',
    h1: 'Learning a song by heart',
    lede: "Follow the chords, then try playing without them.",
    action: ["app/#song=amazing-grace","Try Amazing Grace in your browser"],
    firstSteps: `<p>Open a song and choose <strong>From memory</strong>. Play along as the chords disappear. Use <strong>Next chord?</strong> to test yourself on the changes.</p>
      <p><a href="how-learn-works.html">How Learn works</a></p>`,
    features: [
      { h3: 'Play from memory', p: ['Karaoke with the chords fading out. Each part shows its chords the first time it comes, then a <b>?</b>; next time try the numbers only, then nothing at all. Tap a <b>?</b> if you need it: the ones you looked at become your trouble spots.', 'Remembering beats re-reading: that\'s one of the best-tested findings about memory.'], img: 'learn-memory.webp', alt: 'The Wild Rover playing from memory: the first verse with its chords, the rest to come as question marks' },
      { h3: 'Next chord?', p: ['The song\'s changes one at a time, with the words either side: you\'re playing C, what comes next? Hear each answer before you choose, and hear the real change after. The ones you miss go on your list.'], img: 'learn-quiz.webp', alt: 'The Next chord? quiz: four chords to choose from, each with a button to hear it' },
      { h3: 'The learn sheet', p: ['One page to keep on your music stand: the chords and how each one feels ("home", "tension", "the sad home"), the song\'s parts with their first words, a chord map with the familiar patterns marked, the five hardest changes with finger tips, and the song on the circle of fifths.'], img: 'learn.webp', alt: 'A learn sheet for Danny Boy' },
      { h3: 'The hardest changes first', p: ['Every chord change in the song, hardest first, with both shapes and what each finger does: which one stays put, which slides, which moves to another string. Practise any of them on its own, or see how many clean changes you can make in a minute.'], img: 'changes.webp', h: 860, alt: 'The changes in It\'s a Long Way to Tipperary, hardest first, with the two shapes and finger tips for each' },
      { h3: 'Pick it instead of strumming', p: ['Any song can be fingerpicked to sing along to: the chords stay, your right hand picks a pattern. Five standard ukulele patterns, easiest first: one string a beat, up twice a bar, up and back, pinch and roll, and the alternating thumb. Play along in karaoke with each string shown as it comes, and your first note sounded in the count-in.', 'Write the tune in ({melody: E E F G …}) and ChordMusic plays it quietly while you learn, or makes a picked solo from it: the tune on top of the chords, a chord melody.', 'The pick sheet lays the song out like a fingerstyle songbook: the pattern counted out, the chord boxes, then each line as tab with the chord over the bar where it starts and the words underneath.'], img: 'pick-sheet.webp', h: 1416, alt: 'A pick sheet: the Alternating thumb pattern counted out, the chord boxes, and the song as tab with the chords over it and the words under it' },
      { h3: 'Fingerpicking, in layers', p: ['A song with tab? When it sits on chord shapes, ChordMusic says which, bar by bar ("Hold C, pick g-C-E-A"). Learn it in four steps, each played along: the chords strummed, the picking on open strings, both slowly, then both in time. From memory fades the tab like the chords.'], img: 'picking.webp', h: 860, alt: 'Picking in steps: four steps to play, and the intro read as hold C, then G7, with the picking pattern' },
      { h3: 'Think in numbers', p: ['Turn on Numbers and the sheet shows the chords as numbers in the key: I is home, IV and V are away. Then play it in another key from memory, with the numbers to guide you.'], img: 'learn-numbers.webp', h: 860, alt: 'The Learn tab with the song\'s chords shown as numbers: I, V7, IV, II7' },
      { h3: 'Understand it, and it sticks', list: ['<b>Numbers:</b> a song in numbers (I, IV, V…) is the same in every key. Learn it once, play it anywhere', '<b>Patterns:</b> four-chord pop, the 50s progression, the three-chord trick, named where they happen, so you spot them in the next song', '<b>The circle of fifths:</b> turned so the song\'s home is at the top, with how it moves', '<b>Another key:</b> play it from memory in a different key: if you can, you know the song'] }
    ],
  },
  {
    file: 'practise.html', seoTitle: 'Ukulele practice: exercises, metronome, slowed-down songs · ChordMusic', title: 'Practise', blurb: 'My Practice with a moving fretboard and a metronome, and your songs slowed down, looped and sped up.',
    h1: 'Play along and practise a song',
    lede: "Slow down a song, repeat a tricky part, or work on chords and strumming in My Practice.",
    action: ["app/#song=amazing-grace","Play Amazing Grace in your browser"],
    firstSteps: `<p><strong>With a song:</strong> press <strong>Play</strong>, lower the tempo and repeat the part you want to practise.</p>
      <p><strong>Without a song:</strong> open <a href="app/#practice">My Practice</a>, choose an exercise and press <strong>Start</strong>. <a href="practice/">Browse the exercises</a>.</p>
      <p><a href="learn.html">Learn a song by heart</a></p>`,
    features: [
      { h3: 'My Practice', p: ['58 exercises, marked beginner, improver or intermediate: warm-ups, chord switching, strumming patterns, fingerpicking, scales, ear training and noodling. Four tabs, the same on a computer and a phone: Today (your routine, ticked to play one after another), Exercises (every exercise, + Add to put one in your routine, as often as you like with other chords), Songs (the songs you\'re working on, each with its steps) and History. Getting started suggests an order for a beginner.', 'The instrument you play is at the top of My Practice, for every exercise, and each exercise keeps its settings for ukulele, baritone and guitar. Your routine, song plans, settings and history are kept on the device and go with your songs through Dropbox: practice on a phone and a PC is merged. <a href="practice-guide.html">The My Practice guide</a>.', '<a href="practice/">See all 58 exercises, by category</a>'], img: 'practice-today.webp', alt: 'My Practice on Today: the instrument at the top, the tabs Today, Exercises, Songs and History, and a routine of four exercises' },
      { h3: 'An exercise, in four parts', p: ['Every exercise screen is laid out the same way. At the top, a band says whose turn it is (listen, or play) and which bar you\'re on, and the chords move along a strip, the one now filling up towards the change. Below it, the chord shapes sit beside the strum boxes, or the fretboard beside the tab. Under the strum or the tab is what the microphone heard, and under that, how it went: a word on the last bar, a score and a tip.', 'With 🎤 Use the microphone ticked, the app plays the click and hears you: in strumming, chord changes, the blues, picking, scales, tunes, the finger exercises and Call and response. Each stroke or note is marked as you play it: ✓ in time, how many ms early or late, – missed, + an extra stroke, or the string it heard instead.'], img: 'strum-heard.webp', alt: 'The island strum mid-round: the band, the chord strip, the shapes beside the strum boxes, and what was heard under them' },
      { h3: 'The settings: the few you change, on show', p: ['⚙ Settings (beside the exercise on a computer, the whole screen on a phone) starts with the exercise\'s own choices (the chords, the strum, the key), then Sound (Hear it once, then you; Play along; Click only) and Speed: the tempo, the bars, and Speed up (After each round, When it\'s clean, or Off). More for this exercise holds the rest. My setup is the same for every exercise: left-handed, volume, I use headphones, the click and how strict the microphone is.', 'Each exercise opens as you last left it, from Today, from a song or from Exercises. Reset this exercise puts it back to how it started.'], img: 'practice-settings.webp', alt: 'An exercise\'s settings: the strum, Speed with Speed up, More for this exercise and My setup open' },
      { h3: 'One-minute changes, hands free', p: ['How many clean changes between two chords in a minute? Three beeps give you time to get your hand on the first chord, a beep says ten seconds to go, and three say stop. Nothing to press while you play: strum each chord and, with Use the microphone ticked, the app hears which chord it is and counts the changes, or count in your head. Your scores are kept, pair by pair.'], img: 'one-minute.webp', alt: 'One-minute changes from C to F during the minute: the chords heard in a row, and the count' },
      { h3: 'In time? The app can hear it', p: ['Changes on the beat is one strum on each beat 1, then change. With the microphone on, each strum is written in the box under it: the chord and ✓ when it was on time (F ✓), or how far off it was (F +90 is 90 ms late). Clean in a row counts strums that were the right chord, in time, with every string ringing; with Speed up set to When it\'s clean, five in a row move the tempo up, then partly back: 60, 64, 62, 66.', 'Every device hears a little late, Bluetooth most of all, so the first time the app plays a few clicks and times how late the microphone hears them.'], img: 'beat-heard.webp', alt: 'Changes on the beat: the chord heard in the box under the strum, three clean in a row' },
      { h3: 'Your picking, note by note', p: ['In fingerpicking, scales and tunes, the fretboard shows where and the tab beside it shows when. With the microphone on, the heard row under the tab marks each note: ✓ even, ms early or late, the string it heard instead, or – missed. A score adds up the notes on the right string and in time.'], img: 'pick-heard.webp', alt: 'The four-string pattern: the fretboard beside the tab, and what was heard under each note' },
      { h3: 'Practise your songs', p: ['Press Play and hear the song on a real ukulele, the way it\'s written. Slow it down, loop the part you\'re learning, or have it speed up a little each time round.'], list: ['Waltzes, swing and shuffle feel, picked out from the strum', 'Tap the tempo, or count yourself in', 'The strum lit up as it plays, with the next chord shapes'], img: 'playing.webp', alt: 'A song playing, the current line and its strum lit' },
      { h3: 'Practise the hard changes', p: ['Open Practise this song and choose Practise shapes and chord changes. The list starts with the hardest changes and shows what each finger does. One click turns any of them into a one-minute challenge that listens, counts your clean changes and keeps your best score, or a drill to a beat.'], img: 'changes.webp', h: 860, alt: 'The changes in a song, hardest first, each with One-minute changes and To a beat buttons' }
    ],
  },
  {
    file: 'perform.html', seoTitle: 'Perform: Stage copies, setlists and the Session screen · ChordMusic', title: 'Perform', blurb: 'Read at a gig on paper (Stage copies), on your tablet (the Music stand) or on the room\'s screen (the Session screen), with setlists and songbooks.',
    h1: 'Playing at a gig or a club night',
    // 4.92: three ways to read a song at a gig, and which is for what
    compare: `<h2>Which one to use: paper, your tablet or the room's screen</h2>
<div class="table-scroll"><table class="compare">
<thead><tr><th></th><th scope="col"><a href="#music-stand">Music stand</a></th><th scope="col"><a href="#session-screen">Session screen</a></th><th scope="col"><a href="#stage-copies">Stage copy</a></th></tr></thead>
<tbody>
<tr><th scope="row">For</th><td>You, reading on your own stand</td><td>The whole room: a club night, a jam</td><td>You, with no screen at all</td></tr>
<tr><th scope="row">On</th><td>An iPad or a laptop</td><td>A TV or projector (or the laptop itself)</td><td>Paper: printed, or a PDF</td></tr>
<tr><th scope="row">Text</th><td>One steady size for every song; a long song turns a page</td><td>Each song as big as it will go, to read across the room</td><td>Big and bold, the chords where you like them</td></tr>
<tr><th scope="row">Turning</th><td>A tap on the right half, or a pedal</td><td>The laptop's arrow keys, a clicker, or a tap</td><td>Stage PDF on 1 page or 2, so there's no turn mid-song</td></tr>
<tr><th scope="row">A setlist</th><td>Song after song, in its keys</td><td>Song after song, with what's next on the laptop</td><td>A songbook PDF of the whole set</td></tr>
<tr><th scope="row">In</th><td>The web player and the desktop app</td><td>The web player and the desktop app</td><td>Both (Stage on 1 or 2 pages and songbooks: the desktop app)</td></tr>
</tbody></table></div>
`,
    lede: 'Get the night’s songs in order. Read from paper, a tablet or a screen for the whole room.',
    action: ["app/","Use it in your browser"],
    firstSteps: `<p>Put the night's songs in a setlist. Read them on your tablet with <a href="#music-stand">Music stand</a>, show them to the room with the <a href="#session-screen">Session screen</a>, or print a <a href="#stage-copies">Stage copy</a>.</p>`,
    features: [
      { id: 'music-stand', h3: 'Music stand: reading on your own, from a tablet', p: ['Your own songs on an iPad (or a laptop) on your music stand, instead of paper: one steady size for every song, chords above the words, and pages rather than smaller text. From the songs list, or song after song through a setlist, in its order and its keys.', 'The song and the page are along the bottom, and at the end of a song it says which comes next. A Bluetooth page-turner pedal or the arrow keys turn the pages too. For the whole room, use the <a href="#session-screen">Session screen</a>; to print, a <a href="#stage-copies">Stage copy</a>.'], img: 'music-stand.webp', h: 1020, alt: 'The Music stand on an iPad on its side: Danny Boy, the first song of a setlist, both verses side by side with the chord shapes across the top' },
      { h3: 'How to use the Music stand', p: ['The first time it opens, it shows you how: tap the right half of the screen for the next page (and then the next song), the left half to go back, and the top, or ☰ Menu in the corner, for the menu. The menu has Close, the songs to jump to, a verse or chorus to go to, the text size (A− A+), and ? for these instructions again.', 'To make a setlist in the web player: <strong>+ Setlist</strong> on a song, or <strong>Setlists → + New setlist</strong> in the songs list. With Dropbox, the setlists are shared with the desktop app.'], img: 'music-stand-guide.webp', h: 1020, alt: 'The Music stand\'s first-time guide: tap the top for the menu, the left half to go back, the right half for the next page' },
      { id: 'session-screen', h3: 'The Session screen: for the whole room', p: ['For a club night or a jam: the whole song on one screen, as big as it will go, for everyone to read across the room. Verses and choruses in columns, never split, with the chord shapes down the side. With a TV plugged in, the song fills it while the laptop shows what\'s next. (Reading on your own? The <a href="#music-stand">Music stand</a> keeps one size and turns pages.)'], img: 'session-setlist.webp', h: 765, alt: 'The Session screen: It\'s a Long Way to Tipperary in two columns, song 2 of 5 in the setlist' },
      { h3: 'Setlists and songbooks', p: ['Put the night\'s songs in order, in the keys you play them. Run the setlist on the Session screen, make one songbook PDF of the whole set, or a folder with a PDF per song for a tablet.'], img: 'setlist.webp', h: 860, alt: 'A setlist called Club night with five songs, and buttons for the Session screen and a songbook PDF' },
      { id: 'stage-copies', h3: 'Stage copies: on paper', p: ['Print the song sheet for practice and a Stage copy for the gig, with the chords where they suit you: Auto (the default: chords above the words on screen, the easiest to read, and in the words when printed, the fewest pages), Chords above, Chords above in [ ], Chords in the words, or Heavy. Choruses printed every time, or once and then "as before".'], img: 'stage.webp', h: 765, alt: 'A Stage copy: plain words with the chords in them' },
      { h3: 'Karaoke for the whole room', p: ['Full screen, big words that light up as you sing, with the chord above each word and the shapes down the side. Tap any line to start from there.'], img: 'karaoke.webp', alt: 'The karaoke view' }
    ],
  },
  {
    file: 'teach.html', seoTitle: 'Teach ukulele: handouts, the club screen and learn sheets · ChordMusic', title: 'Teach', blurb: 'For club leaders and teachers: one song file becomes handouts, the screen at the front, learn sheets and practice at home.',
    h1: 'Teaching a club or a class',
    lede: "Use one song for the lesson, the handout and practice at home.",
    action: ["#beginner-songs","See the beginner songs"],
    firstSteps: `<ol class="steps">
        <li>Choose a song and set the key for the group.</li>
        <li>Print a chord sheet or show the song on the Session screen.</li>
        <li>Send players the song file so they can play along at home.</li>
      </ol>`,
    features: [
      { h3: 'The screen at the front', p: ['The Session screen puts the song on the TV or projector, big enough for the back row, and goes through a setlist with a clicker. Karaoke lights up the words as the group sings.'], img: 'session-setlist.webp', h: 765, alt: 'The Session screen, song 2 of 5 in a club night setlist' },
      { h3: 'Teach the tricky changes', p: ['For each song, the changes that will trip the group up, hardest first, with what each finger does. Drill one together before you play the song.'], img: 'changes.webp', h: 860, alt: 'The changes in a song, hardest first, with finger tips' },
      { h3: 'Handouts that teach', p: ['A learn sheet for each song: the chords and how they feel, the parts with their first words, the patterns marked, the hardest changes with finger tips. Players learn the song, not just the shapes.'], img: 'learn.webp', alt: 'A learn sheet for Danny Boy' },
      { h3: 'Suit the room', list: ['Any key for the group\'s voices, with the chords spelled right', 'A capo, and the shapes to finger', 'Ukulele (high or low G), baritone and guitar, each with its own shapes', 'Choose the shape you teach for a chord, kept with the song'] }
    ],
    course: true, // 4.67: six beginner songs in teaching order (BEGINNER_COURSE)
    // 5.51: the honest small print, back from 5.49
    note: '<b>What it doesn\'t do yet:</b> there are no student accounts and no sharing server. Share songs as a file or printouts, and players open them in the web player. Ideas for teaching features are welcome on <a class="repo-link" href="https://github.com/markbeachill/chordmusic">GitHub</a>.'
  },
  {
    file: 'chord-sheets.html', seoTitle: 'Ukulele chord sheets in any key, with shapes and strums · ChordMusic', title: 'Chord sheets', blurb: 'Clear chord sheets in any key, capo or instrument, with chord shapes and the strum.',
    h1: 'Chord sheets',
    lede: "Make a readable chord sheet for your instrument, in the key you play.",
    action: ["gallery.html","See sample sheets"],
    firstSteps: `<ol class="steps">
        <li><a href="songs.html">Add a song</a> and choose your instrument.</li>
        <li>Set the key or capo and check the chord diagrams.</li>
        <li>Choose <strong>Download</strong> in the web player or <strong>Export</strong> on desktop to make a copy.</li>
      </ol>
      <p><a href="guide.html">How to write songs</a></p>`,
    features: [
      { h3: 'Type it once', p: ['A song is a plain text file you can read anywhere. Put each chord in square brackets just before the word where it changes, and everything else follows: the sheet, the shapes, the strum, the playback and the printing.', 'A song opens as the sheet to play from. <strong>✎ Edit words &amp; chords</strong> puts the words beside it, as here, and <strong>Done</strong> puts them away. Whatever you change, the words or the tempo while you play, waits for <strong>Save</strong> or <strong>Discard</strong>.'], img: 'editor.webp', alt: 'The song typed on the left, the chord sheet on the right' },
      { h3: 'Or move the chords with the mouse', p: ['Turn on Edit chords on the sheet (Write → On the sheet, or right-click the sheet) and drag a chord to the word where it\'s played, even part way into a word. Click a chord to change it, choose its shape or take it out; click in the words to put one there. The song changes as if you\'d typed it.'], img: 'chord-edit.webp', h: 860, alt: 'A chord being changed on the sheet: a small menu of the song\'s chords next to it' },
      { h3: 'Every format you need', p: ['Reading from a tablet instead of paper? The <a href="perform.html#music-stand">Music stand</a> shows your songs a page at a time, a tap to turn.'], list: ['PDF and web page, in your own style or a Stage format', 'Words only, Markdown for notes apps, ChordPro for other chord apps', 'A songbook PDF from a setlist', 'Tab and melody beside the words'], img: 'stage.webp', h: 765, alt: 'A Stage copy' },
      { h3: 'Your songs, in libraries', p: ['Songs live in ordinary folders on your computer. Keep several libraries, search by artist, tag or key, and put songs into setlists. ChordMusic comes with a library of public-domain songs to start you off.'], img: 'library.webp', alt: 'The library of songs' }
    ],
  }
];

// 4.67: the six beginner songs in the Public Domain Songs library, in teaching order (the Teach page).
// From public domain songs/Beginner ChordPro (its "Teaching through a small song collection.md").
const BEGINNER_COURSE = [
  { song: 'Buffalo Gals', chords: 'C, G7', step: 'One change, and back home', sign: 'The chorus twice without stopping at the change' },
  { song: 'Drunken Sailor', chords: 'Am, G', step: 'A steady pattern, and a minor sound', sign: 'Keeping the beat through the quick return to Am' },
  { song: 'Oh! Susanna', chords: 'C, F, G7', step: 'F, at a chorus everyone knows', sign: 'From verse to chorus without losing the beat' },
  { song: 'Down by the Riverside', chords: 'C, F, G7', step: 'The same shapes in a new pattern', sign: 'The chorus with even down-strums' },
  { song: 'When the Saints Go Marching In', chords: 'C, F, G7', step: 'Coming in after the pickup; G7 leading home', sign: 'Starting with the group and ending together on C' },
  { song: 'Auld Lang Syne', chords: 'C, F, G7', step: 'A slower beat and longer phrases', sign: 'A verse and chorus with fewer looks at the sheet' }
];
const COURSE_LINK = 'https://github.com/markbeachill/chordmusic/tree/main/public%20domain%20songs/Beginner%20ChordPro';
function courseSection() {
  const rows = BEGINNER_COURSE.map((c) => `<tr><th scope="row">${esc(c.song)}</th><td>${esc(c.chords)}</td><td>${esc(c.step)}</td><td>${esc(c.sign)}</td></tr>`).join('');
  return `
<section id="beginner-songs"><div class="wrap">
  <h2>Six beginner songs, in teaching order</h2>
  <p class="intro">The public-domain songs that come with ChordMusic include six with new, simple chords for beginners. Each is a small step on from the one before: finish a song you know while learning one thing at a time. They work for ukulele, baritone and guitar.</p>
  <div class="course-wrap"><table class="course">
    <thead><tr><th scope="col">Song</th><th scope="col">Chords</th><th scope="col">What it teaches</th><th scope="col">You're getting there when…</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  <h3>A lesson that works</h3>
  <ol class="steps">
    <li><span><b>Hear it and sing it first.</b> Sing a line while everyone taps the beat, so the tune, the pickup and the ending are in their heads before their fingers are busy.</span></li>
    <li><span><b>Practise the one change that holds people up,</b> slowly, first without strumming, then with one strum per chord. Each song's <b>Learn</b> shows its hardest changes, and My Practice has <b>Chord switching</b> for any pair.</span></li>
    <li><span><b>Keep the strum simple.</b> One down-strum on each new chord, then four even down-strums a bar. Add an up-strum or a swing when the changes are comfortable; slow the tempo down as much as you need.</span></li>
    <li><span><b>Back to the song quickly.</b> Loop the tricky line a few times, then play the whole verse or chorus.</span></li>
    <li><span><b>Take a little help away.</b> Look away for a line, say the next chord before you play it, or use <b>Play from memory</b>, which shows fewer chords each time.</span></li>
  </ol>
  <p class="intro" style="margin-top:22px"><b>Twenty minutes with a group:</b> 3 minutes singing and tapping a chorus everyone knows, 4 on one change, 5 on a new verse and chorus with plain down-strums, 4 on an awkward line, and 4 on a song everyone can already play. Agree a count-in and a clear ending; anyone who loses their place keeps tapping and comes back in at the next chorus.</p>
  <p class="intro">Judge progress by steadier rhythm, easier changes and getting back in, not speed. The songs are in the app's Public Domain Songs library, each with notes on where its words come from and a tip, and as <a href="${COURSE_LINK}">ChordPro files with the full teaching notes</a> for other apps.</p>
</div></section>`;
}

// ── 5.64: the new website's pages. Each is a heading, a line on what it's for, two buttons, then
// sections that are open on the page (nothing folded away): words beside a picture on a computer,
// the picture under the words on a phone. Most of the words and pictures are the TOPICS above. ──
function topic(file, start, extra = {}) {
  const page = TOPICS.find((p) => p.file === file);
  const f = page && page.features.find((x) => x.h3.startsWith(start));
  if (!f) throw new Error(`No topic "${start}" in ${file}`);
  return { ...f, ...extra };
}
const EXERCISE_COUNT = () => require('../src/practice-catalog').EXERCISES.length;

// 5.66 (Mark chose "Journeys plus paste box"): the pages follow what a visitor came to do, not the app's
// menus. Make a sheet playable is songs.html (SONGS_PAGE); these four are built by taskBody; Help is HELP_PAGE.
const PRINT_CHOICES = [
  { id: 'learn-sheet', need: "I'm learning it", name: 'Learn sheet', what: 'The chords and how each one feels, the song\'s parts with their first words, a chord map and the five hardest changes.', img: 'gallery/danny-boy/learn.webp', links: [['gallery/danny-boy/learn.pdf', 'Danny Boy (PDF)']] },
  { id: 'pick-sheet', need: 'I want to fingerpick it', name: 'Pick sheet', what: 'The picking pattern counted out, the chord boxes, then the song as tab with the chords over it and the words under it.', img: 'gallery/brahms-lullaby/pick.webp', links: [['gallery/brahms-lullaby/pick.pdf', "Brahms' Lullaby (PDF)"]] },
  { id: 'chord-sheet', need: 'I just want to play it', name: 'Chord sheet', what: 'The chord diagrams for your instrument and the strum at the top, the chords over the words. Any key, any capo, left-handed if you are.', img: 'gallery/wild-rover/sheet.webp', links: [['gallery/wild-rover/sheet.pdf', 'The Wild Rover (PDF)']] },
  { id: 'stage-pdf', need: "I'm playing it at a gig", name: 'Stage PDF, 1 page or 2 pages', what: 'Big plain words with the chords in them. 1 page always fits the whole song; 2 pages makes it as big as fits on two, so there\'s no page to turn.', img: 'gallery/wild-rover/stage1.webp', links: [['gallery/wild-rover/stage1.pdf', '1 page (PDF)'], ['gallery/wild-rover/stage2.pdf', '2 pages (PDF)'], ['gallery/wild-rover/stage.pdf', 'Stage copy (PDF)']] },
  { id: 'songbook', need: "We're playing at a club night", name: 'Songbook PDF', what: 'The night\'s setlist in order and in its keys, with a cover and contents, your club\'s logo and an "Updated" date.', img: 'gallery/songbook/club-night.webp', links: [['gallery/songbook/club-night.pdf', 'Club night (PDF)']] },
  { id: 'chords-by-key', need: 'I want the chords for a key', name: 'Chords by key', what: 'Two pages for your instrument: the chords in each key that suits it, to keep by your music stand. Print it from My Practice.', links: [] },
  { id: 'words', need: "I'm singing, not playing", name: 'Words only', what: 'The words with the section names, for singers.', img: 'gallery/wild-rover/lyrics.webp', links: [['gallery/wild-rover/lyrics.pdf', 'The Wild Rover (PDF)']] }
];
const printChooser = () => `<table class="chooser"><tbody>${PRINT_CHOICES.map((c) => `
  <tr id="${c.id}"><td class="thumb">${c.img ? `<img class="shot" src="${c.img}" loading="lazy" width="360" height="509" alt="A ${esc(c.name)}, first page">` : ''}</td><td><h3>${esc(c.need)}</h3><p><strong>${esc(c.name)}</strong>: ${esc(c.what)}</p>${c.links.length ? `<p>Open an example: ${c.links.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</p>` : ''}</td></tr>`).join('')}
</tbody></table>`;
// a topic's link to a section that is on another page now
const relink = (f, from, to) => ({ ...f, p: (f.p || []).map((x) => x.split(`href="${from}"`).join(`href="${to}"`)) });
const steps3 = (items) => `<ol class="steps3">${items.map(([h, p]) => `<li><strong>${h}</strong><p>${p}</p></li>`).join('')}</ol>`;

const PAGES = [
  {
    file: 'practise.html', image: 'practice-today.webp',
    title: 'Practise a song', seoTitle: 'Practise a song on ukulele or guitar, and hear how it went',
    blurb: 'Play along slowly, loop the hard part, learn it by heart, find its chords by ear, and let the microphone hear your strum and changes.',
    h1: 'Practise a song',
    lede: 'Play it with ChordMusic, slower at first. Work on its hardest changes, then play it from memory. With the microphone on, it hears how it went.',
    action: ['app/#song=amazing-grace', 'Try it with Amazing Grace'], more: ['app/#practice', 'Open My Practice'],
    sections: () => [
      { id: 'play-along', h2: '1. Play along with it', intro: 'Press <b>Play</b> and the sheet follows the song: the line, the chord and the strum light up as they come, with the next chord shapes ready.',
        features: [
          { h3: 'Real sounds, at your speed', p: ['Hear the song on a real ukulele, or a nylon-string guitar for baritone and guitar. Choose any key, with a capo if you like, play it slower or faster, and loop the part you\'re learning.'], img: 'playing.webp', h: 1034, alt: 'The Wild Rover playing: the line being sung lit, the chord and its strum, and the next chord shapes' },
          topic('perform.html', 'Karaoke', { h3: 'Karaoke', p: ['Full screen, big words that light up as you sing, with the chord above each word and the shapes for now, next and then. Tap any line to start from there.'], h: 1034 }),
          { h3: 'Fingerpick it, with the tune', p: ['Pick any song instead of strumming it: five picking patterns, easiest first, with each string shown as it comes. Write the tune in and ChordMusic plays it quietly while you learn.'], img: 'tune.webp', h: 1034, alt: 'Brahms\' Lullaby with its tune drawn as notes' }
        ] },
      { id: 'hard-parts', h2: '2. Work on the hard parts', intro: 'Open <b>Practise this song</b>: it makes a plan from the song itself (its shapes, its hardest changes, its chords by ear, its strum) and puts the song in your routine.',
        features: [topic('practise.html', 'Practise the hard changes'), topic('practise.html', 'One-minute changes'),
          { h3: '27 strums, and your own', p: ['A strum library of 27 strums, each with how to play it. Learn one in steps, build your own and keep it in My strums.'], img: 'strum-builder.webp', h: 1034, alt: 'Building a strum: the strokes in boxes, with how it sounds' }] },
      { id: 'learn', h2: '3. Play it from memory', intro: 'Follow the chords, then play without them. <a href="how-learn-works.html">How Learn works out a song</a>.',
        features: [topic('learn.html', 'Play from memory'), topic('learn.html', 'Next chord?'), topic('learn.html', 'Think in numbers')] },
      // 5.72.0: ear training, for the chords of a song
      { id: 'by-ear', h2: 'Work out its chords by ear', intro: 'Most songs use a few chords in a few patterns. <b>Ear training</b> in My Practice teaches you to hear them, so you can find the chords of a song you have no sheet for. Listen, tap what you heard, then see it and hear it again. Nearly every exercise needs no instrument and no microphone. Ten questions take about two minutes.',
        features: [
          { h3: 'Hear the changes in your song', p: ['<b>Practise this song</b> includes <b>Hear the changes</b>, with that song\'s own chords. First say which bar the chord changes in, then what it changes to, then fill in a whole line.'], img: 'ear-changes.webp', alt: 'Hear the changes in a song: a line of four chords filled in by ear, and marked right' },
          { h3: 'Find home, then count from it', p: ['Every key has a home chord, the one a song comes to rest on. <b>Find home</b> teaches you to hear it, <b>1, 4 or 5?</b> gives the other chords their numbers, and <b>Name the progression</b> puts four of them together. The numbers work in any key. <b>Which song does it go like?</b> gives each common pattern a little song to remember it by, blues and country included, or a song of your own.', 'There are 15 exercises, from <b>Higher or lower?</b> and <b>Major or minor?</b> to <b>Which strum was that?</b> and <b>Sing it back</b>, in do re mi. Nothing is locked, and the next one is suggested when you\'re ready. <a href="user-guide.html#guide-ear-training">Ear training in the user guide</a>.'], img: 'ear-numbers.webp', alt: 'Name the progression: four bars with gaps, one filled in, and the numbers 1, 4, 5 and 6m to choose from' }
        ] },
      { id: 'microphone', h2: 'It hears how you played', intro: 'Tick <b>🎤 Use the microphone</b> and ChordMusic hears your chords, every stroke of your strum, whether each change is on the beat, and your picking. It works best in a quiet room. The sound is worked out on your device as you play: it isn\'t recorded or sent anywhere.',
        features: [topic('practise.html', 'An exercise, in four parts'), topic('practise.html', 'In time?'), topic('practise.html', 'Your picking')] },
      { id: 'exercises', h2: 'Exercises, in one routine with your songs', intro: `${EXERCISE_COUNT()} exercises in seven groups: warm-ups and finger work, chords and changes, strumming and rhythm, fingerpicking, scales and melody, ear training, and improvising. <a href="practice/">See every exercise</a> or read <a href="practice-guide.html">the My Practice guide</a>.`,
        features: [topic('practise.html', 'My Practice'), topic('practise.html', 'The settings')] },
      { id: 'sheets', h2: 'Sheets to practise from', intro: 'Print a <a href="print.html#learn-sheet">learn sheet</a>, a <a href="print.html#pick-sheet">pick sheet</a> or <a href="print.html#chords-by-key">Chords by key</a> to keep on your music stand.' }
    ]
  },
  {
    file: 'print.html', image: 'stage.webp',
    title: 'Print a song', seoTitle: 'Print a song: learn sheets, chord sheets and Stage PDFs · ChordMusic',
    blurb: 'Pick what the sheet is for: learning it, fingerpicking, just playing, a gig (Stage PDF on 1 or 2 pages) or a club night songbook. Each with a real example.',
    h1: 'Print a song',
    lede: 'Pick what the sheet is for. Every one is made from the same song, in the key you play and for your instrument.',
    action: ['#which', 'Which sheet do I need?'], more: ['app/', 'Open in your browser'],
    sections: () => [
      { id: 'which', h2: 'Which sheet do you need?', html: printChooser },
      { id: 'how', h2: 'How to print one', intro: 'The Stage PDF on 1 or 2 pages, songbook PDFs and exporting every song at once need the <a href="./#get">desktop app for Windows, Mac or Linux</a>. The rest works in your browser too.', html: () => steps3([['Open the song', 'In your browser or the desktop app.'], ['Choose the sheet', 'In the desktop app, Export makes it as a PDF. In your browser, print the sheet, or save it as a PDF from the print window.'], ['Print it, or keep the PDF', 'For a tablet, the <a href="clubs.html#music-stand">Music stand</a> shows the song on screen instead.']]) },
      { id: 'looks', h2: 'Make it look the way you like', features: [topic('perform.html', 'Stage copies', { h3: 'Where the chords go' }), topic('chord-sheets.html', 'Every format')] }
    ]
  },
  {
    file: 'clubs.html', image: 'session-setlist.webp',
    title: 'Play with others', seoTitle: 'Play with others: gigs, club nights and teaching · ChordMusic',
    blurb: 'For gigs, ukulele clubs, song leaders and teachers: the Music stand on a tablet, the Session screen on a TV, setlists, songbooks and a beginner course.',
    h1: 'Play with others',
    lede: 'At a gig, a club night or a class: the songs on your tablet, on the room\'s TV or on paper, in the night\'s order and keys. Free for everyone, with nothing to sign up for.',
    action: ['#gig', 'At a gig'], more: ['#club-night', 'At a club night'],
    sections: () => [
      { id: 'gig', h2: 'At a gig', intro: 'Put the night\'s songs in a setlist, then read them from a tablet or print them. To print, see <a href="print.html#stage-pdf">Stage PDF on 1 or 2 pages</a>. The <a href="./#get">desktop app</a> adds a gig check of a setlist\'s keys and capos, and the Session screen on a second screen or TV.',
        features: [relink(topic('perform.html', 'Music stand', { id: 'music-stand' }), '#stage-copies', 'print.html#stage-pdf'), topic('perform.html', 'How to use the Music stand')] },
      { id: 'club-night', h2: 'At a club night', features: [topic('perform.html', 'The Session screen', { id: 'session-screen' }), topic('perform.html', 'Setlists and songbooks', { id: 'setlists' })],
        html: () => TOPICS.find((p) => p.file === 'perform.html').compare.split('href="#stage-copies"').join('href="print.html#stage-pdf"') },
      { id: 'teaching', h2: 'Teaching a class', features: [topic('teach.html', 'Teach the tricky changes'), topic('teach.html', 'Handouts that teach'), topic('teach.html', 'Suit the room')],
        html: () => `<div class="note-box"><p>${TOPICS.find((p) => p.file === 'teach.html').note}</p></div>` }
    ],
    course: true
  }
];

// Help: getting started, the guides and questions
const HELP_PAGE = {
  file: 'help.html', image: 'playing.webp', title: 'Help', seoTitle: 'Help: getting started with ChordMusic, downloads, guides and questions',
  blurb: 'Get started with ChordMusic in five steps, then find the user guide, the My Practice guide, how to write songs and answers to common questions.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Help</h1>
  <p class="lede">Getting started, getting it on your computer, phone or tablet, your instrument, the guides, and the questions people ask.</p>
  <div class="cta"><a class="btn primary" href="app/">Open in your browser</a><a class="btn" href="user-guide.html">Read the user guide</a></div>
</div></div>
<section id="start"><div class="wrap">
  <h2>Five steps to your first song</h2>
  <ol class="steps">
    <li><b>Open ChordMusic</b> <a href="app/">in your browser</a>, or <a href="./#get">download the desktop app</a>. Choose what you play when it asks: ukulele, low G, baritone or guitar.</li>
    <li><b>Open a song.</b> It comes with public-domain songs, such as Amazing Grace and The Wild Rover. Press <b>Play</b>.</li>
    <li><b>Play along.</b> Slow it down, press <b>Karaoke</b>, or open <b>Practise this song</b> for its hardest changes.</li>
    <li><b>Try an exercise.</b> Open <b>My Practice</b>, choose an exercise and press <b>Start</b>. Tick <b>🎤 Use the microphone</b> to hear how it went.</li>
    <li><b>Add your own song.</b> Choose <b>New song → Paste from a website</b>. If the timing is missing, <a href="songs.html#ai">AI Helper</a> gets an AI chat to fill it in.</li>
  </ol>
</div></section>
<section id="download"><div class="wrap">
  <h2>In your browser, or on your computer</h2>
  <p>Nothing to install: <a href="app/">open it in your browser</a> on a phone, tablet or computer. It works offline once opened. The desktop app for Windows, Mac and Linux adds songs kept in folders, songbook PDFs and a second screen for the group: <a href="./#get">download it</a> (the steps for each computer are there too).</p>
</div></section>
<section id="instrument"><div class="wrap">
  <h2>Your instrument</h2>
  <p>Ukulele (soprano, concert or tenor) with a high or low G, baritone ukulele and guitar, left- or right-handed. Each song is made for your instrument, and you can play ukulele shapes on a baritone. <a href="instruments.html">How instruments work</a>.</p>
</div></section>
<section id="devices"><div class="wrap">
  <h2>Phone, tablet and several devices</h2>
  <p>Put the web player on your Home Screen and bring your songs in: <a href="phone.html">Phone and tablet</a>. To keep the same songs on several devices, or share them with a band or club, use <a href="dropbox.html">a shared Dropbox folder</a>.</p>
</div></section>
<section id="guides"><div class="wrap">
  <h2>Guides</h2>
  <ul class="facts">
    <li><strong><a href="user-guide.html">User guide</a></strong>How to use ChordMusic step by step, with pictures.</li>
    <li><strong><a href="user-guide-phone.html">Guide for phones and tablets</a></strong>The web player on an iPad, iPhone or Android.</li>
    <li><strong><a href="practice-guide.html">My Practice guide</a></strong>What to practise for your songs, and what each exercise is for.</li>
    <li><strong><a href="practice/">Every exercise</a></strong>The whole list, by group.</li>
    <li><strong><a href="guide.html">How to write songs</a></strong>Everything you can type in a song: chords, strums, timing and tab.</li>
    <li><strong><a href="how-learn-works.html">How Learn works</a></strong>How ChordMusic works out a song, and how far to trust it.</li>
    <li><strong><a href="chordpro.html">ChordPro</a></strong>What ChordMusic reads and writes for other chord apps.</li>
    <li><strong><a href="features.html">All features</a></strong>Everything it does, in the web player and the desktop app.</li>
  </ul>
</div></section>
<section id="questions"><div class="wrap">
  <h2>Questions</h2>
  <h3>Is it really free?</h3><p>Yes. ChordMusic is free and open source (MIT licence), with no paid version and no adverts.</p>
  <h3>Do I need an account?</h3><p>No. There's nothing to sign up for. Your songs and your practice stay on your device.</p>
  <h3>Will it work on my phone or tablet?</h3><p>Yes: the web player runs in any current browser on a phone, tablet or computer, and works offline once opened. <a href="phone.html">Put it on your Home Screen</a>.</p>
  <h3>Which instruments does it support?</h3><p>Ukulele with a high or low G, baritone ukulele and guitar, left- or right-handed. <a href="instruments.html">How instruments work</a>.</p>
  <h3>Why does Windows or my Mac warn me when I install it?</h3><p>The installers aren't code-signed, so Windows and macOS ask once before opening them. <a href="./#get">The download section says what to press</a>.</p>
  <h3>Why doesn't a song I pasted play properly?</h3><p>Most chord sheets leave out how long each chord lasts, the strum and the tempo. ChordMusic needs those to play along and build practice. <a href="songs.html#ai">AI Helper</a> gets an AI chat to fill them in, or <a href="guide.html">write them yourself</a>.</p>
  <h3>What does the microphone do with the sound?</h3><p>It's used only while an exercise listens, and the sound is worked out on your device as you play. Nothing is recorded or sent anywhere.</p>
</div></section>
<section id="about"><div class="wrap">
  <h2>About ChordMusic</h2>
  <p>Free and open source, with no account, no adverts and no paid version. Your songs and practice stay on your device. <a href="about.html">Who makes it, songs and copyright, and how to help</a>.</p>
</div></section>
<section id="problem"><div class="wrap">
  <h2>Report a problem or ask for a feature</h2>
  <p>Tell us on <a href="https://github.com/markbeachill/chordmusic/issues">GitHub</a>: say what you pressed, what you expected and what happened.</p>
</div></section>`
};

// About: free, private, who makes it, songs and copyright, how to help
const ABOUT_PAGE = {
  file: 'about.html', image: 'editor.webp', title: 'About', seoTitle: 'About ChordMusic: free, open source and private',
  blurb: 'Why ChordMusic is free with no account or adverts, what happens to your songs, practice and microphone sound, who makes it, and how to help or build your own.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Free, open and yours</h1>
  <p class="lede">ChordMusic is a free, open-source app for playing and practising ukulele, baritone and guitar.</p>
  <div class="cta"><a class="btn primary" href="app/">Open in your browser</a><a class="btn" href="https://github.com/markbeachill/chordmusic">ChordMusic on GitHub</a></div>
</div></div>
<section id="free"><div class="wrap">
  <h2>Free for good</h2>
  <p>There's no paid version, no adverts and no account. The code is open under the MIT licence, so anyone can read it, change it or build their own copy.</p>
</div></section>
<section id="privacy"><div class="wrap">
  <h2>Your songs and your practice stay with you</h2>
  <ul class="facts">
    <li><strong>Songs</strong>are kept on your device: in a folder on your computer with the desktop app, in the browser with the web player.</li>
    <li><strong>Practice</strong>history, routines and scores are kept on the device too.</li>
    <li><strong>Dropbox</strong>is used only if you choose to share a songs folder between devices.</li>
    <li><strong>The microphone</strong>is used only while an exercise listens. The sound is worked out on your device as you play: it isn't recorded or sent anywhere.</li>
  </ul>
</div></section>
<section id="who"><div class="wrap">
  <h2>Who makes it</h2>
  <p>ChordMusic is made by Mark Beachill. It began as ukemusic, a ukulele songbook app, and grew into ChordMusic for ukulele, baritone and guitar.</p>
</div></section>
<section id="songs"><div class="wrap">
  <h2>Songs and copyright</h2>
  <p>${esc(FEATURES.WHAT_IT_ISNT)} The songs that come with it, and the <a href="songs.html#songbook">ChordMusic Songbook</a>, are out of copyright in the UK.</p>
</div></section>
<section id="help"><div class="wrap">
  <h2>Help make it better</h2>
  <p>Report a problem or suggest a feature on <a href="https://github.com/markbeachill/chordmusic/issues">GitHub</a>. To build and publish your own copy, follow <a href="https://github.com/markbeachill/chordmusic/blob/main/docs/how-to/chords-and-music-rollout.md#build-and-publish-a-fork">the fork instructions</a>.</p>
</div></section>
<section id="previous"><div class="wrap">
  <h2>The previous website</h2>
  <p>The website as it was before December 2026 is kept at <a href="old/">the previous website</a>.</p>
</div></section>`
};

// 5.64: the old task pages lead to the new ones (the old pages themselves are kept at old/)
const REDIRECTS = [
  { file: 'learn.html', to: 'practise.html#learn', name: 'Learn a song by heart', now: 'Practise a song' },
  { file: 'perform.html', to: 'clubs.html#gig', name: 'Perform', now: 'Play with others' },
  { file: 'teach.html', to: 'clubs.html#teaching', name: 'Teach', now: 'Play with others' },
  { file: 'chord-sheets.html', to: 'print.html', name: 'Chord sheets', now: 'Print a song' },
  { file: 'play-along.html', to: 'practise.html#play-along', name: 'Play along', now: 'Practise a song' } // 5.66
]
function redirectPage(r, siteCss) {
  const url = SITE_URL + r.file;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(`${r.name} has moved to ${r.now} · ChordMusic`)}</title>
<meta name="description" content="${esc(`The ChordMusic page ${r.name} is now part of ${r.now}. This page takes you there; the previous website is kept too.`)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${esc(r.to)}">
<script>location.replace(${JSON.stringify(r.to)} + (location.hash && !${JSON.stringify(r.to)}.includes('#') ? location.hash : ''));</script>
<link rel="icon" href="img/icon-64.png">
<style>
${siteCss}
</style>
</head>
<body>
${siteHeader()}
<main><div class="page-hero"><div class="wrap">
  <h1>This page has moved</h1>
  <p class="lede">${esc(r.name)} is now part of <a href="${esc(r.to)}">${esc(r.now)}</a>. The previous version is on <a href="old/${fs.existsSync(path.join(SITE, "old", r.file)) ? esc(r.file) : ""}">the previous website</a>.</p>
</div></div></main>
${siteFooter()}
${THEME_SCRIPT}
</body>
</html>
`;
}

function taskBody(p) {
  const buttons = [p.action, p.more].filter(Boolean).map(([href, label], i) => `<a class="btn${i ? '' : ' primary'}" href="${href}">${esc(label)}</a>`).join('');
  const sections = p.sections().map((s) => `
<section${s.id ? ` id="${s.id}"` : ''}><div class="wrap">
  <h2>${s.h2}</h2>
  ${s.intro ? `<p class="intro">${s.intro}</p>` : ''}
  ${(s.features || []).map(featureRow).join('\n  ')}
  ${s.html ? s.html() : ''}
</div></section>`).join('');
  const intro = `<h1>${esc(p.h1)}</h1>
  <p class="lede">${esc(p.lede)}</p>
  <div class="cta">${buttons}</div>`;
  const list = p.heroList ? `<nav class="hero-list" aria-label="On this page">${p.heroList.map(([h, links]) => `<div><h2>${esc(h)}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul></div>`).join('')}</nav>` : '';
  return `
<div class="page-hero${list ? ' with-list' : ''}"><div class="wrap">
  ${list ? `<div class="hero-text">${intro}</div>
  ${list}` : intro}
</div></div>${sections}
${p.course ? courseSection() : ''}
<section class="closing"><div class="wrap">
  <h2>Try it now</h2>
  <p>Free, with no account. Open it in your browser on a phone, tablet or computer, or download it for Windows, Mac or Linux.</p>
  <div class="cta"><a class="btn primary" href="app/">Open in your browser</a><a class="btn os-download" href="./#get">Download</a></div>
</div></section>`;
}

// "Add songs from the web": every way in, and the AI prompts
const SONGS_PAGE = {
  // 4.66: "Add songs from the web" (it was "Bring your songs"): pasting from a website first, writing your own last
  file: 'songs.html', seoTitle: 'Make a chord sheet from the web playable · ChordMusic', title: 'Make a sheet playable', /* 5.66: a journey page */ blurb: 'Paste a chord sheet from any website, import ChordPro songbooks, or use an AI chat to fill in the strum, tempo and bars a sheet leaves out.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Make a chord sheet playable</h1>
  <p class="lede">Got a chord sheet from a website that won't play properly? Paste it in, let AI Helper fill in the timing it leaves out, and check it by ear. Or start from a song that's ready to play.</p>
  <div class="cta"><a class="btn primary" href="./#paste">Paste a chord sheet</a><a class="btn" href="#ai">How AI Helper fills in the timing</a></div>
</div></div>
<section id="timing"><div class="wrap">
  <h2>Why the timing matters</h2>
  <p>Chord sheets on the web say which chords to play and roughly where they change. Most leave out how many bars each chord lasts, the strum and the tempo, because they're written for people who already know the song.</p>
  <p>ChordMusic keeps that timing in the song. That's what lets it play along with you, light up the words in karaoke, check your changes with the microphone and make a practice plan. For a sheet without it, <a href="#ai">AI Helper</a> gets an AI chat to fill it in, and you check the answer before you use it.</p>
  <figure><img class="shot" src="img/editor.webp" loading="lazy" width="1634" height="1034" alt="A song typed with its chords, strum and time, and the finished sheet beside it"><figcaption>The song with its time, tempo and strum written in, and the sheet it makes.</figcaption></figure>
</div></section>
<section id="paste"><div class="wrap">
  <h2>Paste from a website</h2>
  <ol class="steps">
    <li>Copy the words and chords from the website.</li>
    <li>In ChordMusic, choose <strong>New song → Paste from a website</strong>.</li>
    <li>Give it a title, check the chords and press <strong>Play</strong>. If the timing is missing, <a href="#ai">add it with AI Helper</a> or <a href="guide.html">write it yourself</a>.</li>
  </ol>
</div></section>
<section id="songbook"><div class="wrap">
  <h2>From the ChordMusic Songbook</h2>
  <p>Choose <strong>New song → Add from the Songbook</strong> and search by title or writer. The timing and strum are already filled in.</p>
  <p><a href="https://markbeachill.github.io/chordmusic-songs/">Browse the ChordMusic Songbook</a>.</p>
</div></section>
<section id="ai"><div class="wrap">
  <h2>Get the song ready to play with AI Helper</h2>
  <p>AI Helper can suggest how long each chord lasts, the speed and the strum. Check the suggestions by listening to the song.</p>
  <h3>How to use AI Helper</h3>
  <ol class="steps">
    <li><span><strong>Open the song in ChordMusic.</strong> On desktop, choose <b>Write → AI Helper</b> or open the song's <b>AI Helper</b> tab. In the web player, open <b>Edit → Help from an AI chat</b>. If the tools are hidden, turn on all features.</span></li>
    <li><span><strong>Choose what to ask for.</strong> Start with <b>Fill in what's missing</b> and copy the request with the song. Choose <b>Full review</b> if you want the chat to check the existing timing, chords and strums too.</span></li>
    <li><span><strong>Paste it into your AI chat.</strong> Send it and copy the full reply, including any notes.</span></li>
    <li><span><strong>Review the reply in ChordMusic.</strong> On desktop, choose <b>Bring back the answer</b>. In the web player, choose <b>Paste what the chat wrote</b>. Check the suggested changes and tick the ones you want, including <b>Notes</b> if you want to keep them. Use the ticked changes and save the song.</span></li>
    <li><span><strong>Press Play and listen.</strong> Check the suggested timing and strum against the recording, especially where the chat says it guessed.</span></li>
  </ol>
  <p>If a PDF or scan pastes with its chords out of place, use the app's <b>Tidy a sheet</b> option first to put it into ChordMusic's format.</p>
</div></section>
<section><div class="wrap">
  <h2>More ways in</h2>
  <div class="grid two">
    <div class="card"><h3>Your club's songbook</h3><p>A whole folder of ChordPro songs comes in at once, one song each, with tags and links; on the desktop each subfolder becomes a setlist. The web player takes the files, or the folder zipped. Sharing songs with a club or band? <a href="dropbox.html">Use a shared Dropbox folder</a>.</p></div>
    <div class="card"><h3>Songs to start with</h3><p>Public-domain songs come with ChordMusic, words, chords and strums, ready to play: Amazing Grace, Danny Boy, The Wild Rover and more.</p></div>
    <div class="card"><h3>Change one, or write your own</h3><p>Every song is words with the chords in square brackets, <code>[C]Oh my [G7]darling</code>, so changing a chord or writing a song of your own is just typing. Or turn on <b>Edit chords on the sheet</b> and drag each chord to the word where it's played, or click it to change it. The <a href="guide.html">How to write songs</a> covers strums, timings and tab. If you have an AI reply for an open song, <a href="#ai">bring it back through AI Helper</a> and review it before applying changes.</p></div>
  </div>
  <div class="note-box" style="margin-top:20px"><p><b>On a phone or tablet?</b> The web player pastes from websites too, and takes song files, ChordPro, a zipped songs folder or the desktop app's file. <a href="phone.html">How to put it on your Home Screen and keep your songs safe</a>.</p></div>
</div></section>
<section id="then-what"><div class="wrap">
  <h2>Then what?</h2>
  <p>Once a song is in, it's ready for everything.</p>
  <div class="next-pages"><a class="btn" href="practise.html">Practise a song</a><a class="btn" href="print.html">Print a song</a><a class="btn" href="clubs.html">Play with others</a></div>
</div></section>`
};

// "Phone and tablet" (4.45): the web player as an app, getting songs in, keeping them safe
const PHONE_PAGE = {
  file: 'phone.html', seoTitle: 'Ukulele songs and practice on your phone or tablet · ChordMusic', title: 'Phone and tablet', blurb: 'ChordMusic on an iPad, iPhone, Android or Chromebook: put it on your Home Screen, bring your songs in, write and change them, and keep them safe.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>ChordMusic on a phone, tablet or Chromebook</h1>
  <p class="lede">Use ChordMusic in your browser or add it to your Home Screen. Once opened, it works offline.</p>
  <div class="cta"><a class="btn primary" href="app/">Use it in your browser</a><span class="note">Free · Safari, Chrome, Edge, Firefox</span></div>
</div></div>
<section><div class="wrap">
  <h2>1. Put it on your Home Screen</h2>
  <p class="intro">Open the web player first, then:</p>
  <div class="grid two">
    <div class="card"><h3>iPad and iPhone</h3><ol class="steps">
      <li><span>In <strong>Safari</strong>, press the <strong>Share</strong> button (the square with an arrow).</span></li>
      <li><span>Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</span></li>
      <li><span>From now on, open ChordMusic from its <strong>icon</strong>, not from Safari.</span></li>
    </ol></div>
    <div class="card"><h3>Android</h3><ol class="steps">
      <li><span>In <strong>Chrome</strong>, press the <strong>⋮</strong> menu.</span></li>
      <li><span>Choose <strong>Install app</strong> (or <strong>Add to Home screen</strong>), then <strong>Install</strong>.</span></li>
      <li><span>ChordMusic is with your other apps, and opens in its own window.</span></li>
    </ol></div>
    <div class="card"><h3>A computer or Chromebook</h3><p>In <strong>Chrome</strong> or <strong>Edge</strong>, press the install button at the end of the address bar (or the menu → <strong>Install ChordMusic</strong>). On a Mac, Safari's <strong>File → Add to Dock</strong> does the same. For writing lots of songs, the <a href="./#get">desktop app</a> does more.</p></div>
    <div class="card"><h3>Without a connection</h3><p>Once it has opened with a connection, ChordMusic opens and plays with none, at a gig or on a train: the songs, the sounds and everything else are kept on the device. When there's a new version, it arrives the next time it opens with a connection.</p></div>
  </div>
  <div class="note-box" style="margin-top:20px"><p><b>On iPad and iPhone, the Home Screen app keeps its own songs.</b> They're separate from Safari's: songs you add in a Safari tab don't appear in the icon, and the other way round. So add it to your Home Screen first, and bring your songs in there.</p></div>
</div></section>
<div class="wrap"><details class="topic"><summary>2. Bring your songs in</summary>
  <p class="intro">The public-domain songs that come with it are always there, beside your own (hide them if you like). Change one and it becomes yours.</p>
  <div class="grid two">
    <div class="card"><h3>From files</h3><p>Press <strong>Add songs from files…</strong> and choose one or more from the Files app, iCloud Drive, Google Drive, OneDrive or Downloads:</p><ul>
      <li>ChordMusic songs (<code>…-song.txt</code>)</li>
      <li>ChordPro (<code>.cho</code>, <code>.chopro</code>, <code>.pro</code>)</li>
      <li>chord sheets with the chords above the words</li>
      <li>a <strong>zipped songs folder</strong>, with each song's key, tempo and notes (on an iPad, press and hold a folder in Files and choose <strong>Compress</strong>)</li>
      <li>a backup, or the desktop app's file</li>
    </ul><p>You see what's new, what's changed and what's the same before anything comes in.</p></div>
    <div class="card"><h3>From the desktop app</h3><ol class="steps">
      <li><span>In the desktop app's library, press <strong>Phone and tablet… → Save songs for the web player…</strong></span></li>
      <li><span>Save the file somewhere the tablet can reach: iCloud Drive, OneDrive or Google Drive, or email it to yourself.</span></li>
      <li><span>In the web player, press <strong>Add songs from files…</strong> and choose it.</span></li>
    </ol><p>Do it again whenever you like: new songs are added and changed ones updated, and anything you've changed on the tablet is kept unless you say so.</p></div>
  </div>
</details></div>
<div class="wrap"><details class="topic"><summary>3. Write and change songs</summary>
  <div class="feature text-only"><div class="text">
    <p><strong>New song</strong> starts one; <strong>✎ Edit words &amp; chords</strong> on any song changes it. Type the words with the chords in square brackets, as in the <a href="guide.html">How to write songs</a>. On an iPad the chord sheet is beside the words as you type; on a phone, press <strong>Preview</strong>. To review an AI reply, open <strong>Edit → Help from an AI chat</strong> and choose <strong>Paste what the chat wrote</strong>. <a href="songs.html#ai">Using AI Helper</a>.</p>
    <ul>
      <li>Buttons type what touch keyboards hide: <code>[&nbsp;]</code> a chord, <code>[[&nbsp;]]</code> a heading, <code>{&nbsp;}</code> a strum, <code>|</code> a bar line, ♪ a tune line</li>
      <li><strong>Details</strong>: title, artist, year, key, capo, tempo, time and tags</li>
      <li><strong>Notes</strong>, <strong>Make a copy</strong> and <strong>Delete</strong></li>
      <li>Everything is saved as you type</li>
      <li>Songs changed here are marked <strong>changed here</strong> in the list, until the desktop app has them</li>
    </ul>
  </div></div>
</details></div>
<div class="wrap"><details class="topic"><summary>4. Keep them safe</summary>
  <div class="grid two">
    <div class="card"><h3>Back up everything</h3><p>Your songs, setlists, practice and settings in one file. On an iPad or phone the share sheet opens: choose <strong>Save to Files</strong> (iCloud Drive is a good place), Google Drive, or Mail. Do it now and then, and after writing something you'd hate to lose.</p><p>To bring them back, choose the backup with <strong>Add songs from files…</strong> A deleted song waits in <strong>Recently deleted</strong>, below the song list, for 30 days.</p></div>
    <div class="card"><h3>Where they're kept</h3><p>On the device, in the browser's own storage. They don't go anywhere else by themselves (unless you <a href="#dropbox">keep them in Dropbox</a>).</p><p><strong>Deleting the Home Screen icon, or clearing the browser's website data, deletes them</strong>, so keep a backup.</p></div>
  </div>
</details></div>
<div class="wrap"><details class="topic"><summary>5. Back to your computer</summary>
  <ol class="steps">
    <li><span>In the web player, press <strong>Back up everything</strong> and save the file where the computer can reach it.</span></li>
    <li><span>In the desktop app's library, press <strong>Phone and tablet… → Bring in songs from the web player…</strong> and choose that file.</span></li>
    <li><span>Tick the songs to bring in: the ones you wrote or changed on the tablet. Changed songs keep their earlier version in the song's history, and a song you've changed on the computer since is left alone.</span></li>
  </ol>
</details></div>
<div class="wrap"><details class="topic" id="dropbox"><summary>6. One set of songs, everywhere: Dropbox</summary>
  <p>For a club or band, start with the <a href="dropbox.html">guide to sharing a Dropbox songs folder</a>, including permissions and working together.</p>
  <p class="intro">Put the desktop app's songs folder in Dropbox, and the web player reads and writes the same songs. Change a song on the iPad and it's on your computer a moment later; change it on the computer and the iPad has it the next time it syncs. No files to move about.</p>
  <div class="grid two">
    <div class="card"><h3>Once, on your computer</h3><ol class="steps">
      <li><span>Install <strong>Dropbox</strong> (a free account is fine) and put your ChordMusic songs folder inside it.</span></li>
      <li><span>In the desktop app, <strong>Settings → Songs folder</strong>: choose it there.</span></li>
      <li><span>Make a Dropbox app key for ChordMusic (below). It's free and takes about five minutes.</span></li>
    </ol></div>
    <div class="card"><h3>Then, on the iPad or phone</h3><ol class="steps">
      <li><span>In the web player, press <strong>Dropbox…</strong> and <strong>Connect to Dropbox</strong>. On a Home Screen app on iPhone or iPad, press <strong>Connect with a code</strong>: Dropbox shows a code to paste back.</span></li>
      <li><span>Choose your songs folder (the one with a folder for each song) and press <strong>Use this folder</strong>.</span></li>
      <li><span>That's it: it syncs when it opens, a few seconds after you change a song, and with <strong>Sync now</strong>.</span></li>
    </ol></div>
  </div>
  <div class="grid two" style="margin-top:16px">
    <div class="card"><h3>How it behaves</h3><ul>
      <li>The songs are kept on the device too, so it works offline; changes go when the connection's back</li>
      <li>Only the song folders (the song, its song.ini and notes) and the setlists are touched; exports and history are left alone</li>
      <li>A new song becomes a new folder; renaming a song renames its folder; deleting one moves it to <strong>Archived songs</strong></li>
      <li>Changed in both places between syncs? Both are kept: the computer's, and "… (changed on this device)"</li>
      <li>If a song is open in the desktop app while you change it on the iPad, open it again on the computer to see the change</li>
      <li>iCloud Drive can't do this: Apple doesn't let web apps reach it</li>
    </ul></div>
    <div class="card"><h3>Making the Dropbox app key</h3><ol class="steps">
      <li><span>Go to <a href="https://www.dropbox.com/developers/apps">dropbox.com/developers/apps</a> and press <strong>Create app</strong>: <strong>Scoped access</strong>, <strong>Full Dropbox</strong>, and any name (chordmusic-yourname).</span></li>
      <li><span><strong>Permissions</strong>: tick <code>files.metadata.read</code>, <code>files.metadata.write</code>, <code>files.content.read</code> and <code>files.content.write</code>, then <strong>Submit</strong>.</span></li>
      <li><span><strong>Settings → OAuth 2</strong>: add the web player's address as a <strong>Redirect URI</strong> (this site's address with <code>app/</code> on the end), and set <strong>Allow public clients (PKCE)</strong> to <strong>Allow</strong>.</span></li>
      <li><span>Copy the <strong>App key</strong> into the web player's Dropbox dialog (or, if you run this website, into <code>DROPBOX_APP_KEY</code> in <code>web/app.html</code>, so nobody else needs one). The key isn't a password: it's safe to share.</span></li>
    </ol></div>
  </div>
</details></div>
<div class="wrap"><details class="topic"><summary>Good to know</summary>
  <div class="feature text-only"><div class="text"><ul>
    <li>Key, capo, instrument and tempo changes you make while playing are kept on each device</li>
    <li>Practice progress is kept on each device too</li>
    <li>Sound needs a tap first (browsers don't play sound by themselves); on an iPhone, the silent switch can mute it</li>
    <li>It works in Safari, Chrome, Edge and Firefox; installing works in Safari, Chrome and Edge, and Firefox on Android</li>
    <li>For big jobs (a whole club songbook, printing, PDFs, setlist songbooks) the <a href="./#get">desktop app</a> does more</li>
  </ul></div></div>
  <div class="next-pages" style="margin-top:20px"><a class="btn primary" href="app/">Use it in your browser</a><a class="btn" href="songs.html">Add songs from the web</a><a class="btn" href="guide.html">How to write songs</a></div>
</details></div>`
};

const DROPBOX_PAGE = {
  file: 'dropbox.html', title: 'Share song files with Dropbox',
  blurb: 'Set up a shared Dropbox songs folder for your ukulele club or band, open it in ChordMusic, sync phones and tablets, and avoid conflicting edits.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Sharing songs with a group, through Dropbox</h1>
  <p class="lede">Share one songs folder with your club or band. Each player opens it through their own Dropbox account.</p>
  <div class="cta"><a class="btn primary" href="#setup">Set up the folder</a><a class="btn" href="#devices">Open it in ChordMusic</a></div>
</div></div>
<section><div class="wrap">
  <h2>Choose who looks after the songs</h2>
  <p class="intro">A simple arrangement is one song librarian who makes changes, with everyone else taking copies to play. If several people edit, agree who is working on each song before starting.</p>
  <div class="grid two">
    <div class="card"><h3>Can edit</h3><p>For the librarian and trusted contributors. Editors can add, change and delete files in the shared folder. Use this permission for ChordMusic's two-way Dropbox sync.</p></div>
    <div class="card"><h3>Can view</h3><p>For members who only need to read or download songs. Download a copy to use locally, or import it into the web player. Local edits do not update the group's folder. The web player's Dropbox sync can write changes, so use downloaded copies for this arrangement.</p></div>
  </div>
  <p>Dropbox explains <a href="https://help.dropbox.com/share/set-file-folder-permissions">sharing permissions</a> and <a href="https://help.dropbox.com/share/share-file-or-folder">view-only download links</a>. A link for downloading copies is different from joining a shared folder that stays in sync.</p>
</div></section>
<section id="setup"><div class="wrap">
  <h2>1. Set up and share the folder</h2>
  <ol class="steps">
    <li><span><strong>Keep a backup.</strong> Copy your existing ChordMusic songs folder somewhere outside Dropbox before changing your setup.</span></li>
    <li><span><strong>Create a folder in Dropbox</strong> called, for example, <strong>Club songs</strong>. Copy the contents of your ChordMusic songs folder into it, keeping each song's whole folder together.</span></li>
    <li><span><strong>Share the folder on dropbox.com.</strong> Select <strong>Share</strong>, enter each member's email address, choose <strong>Can edit</strong> or <strong>Can view</strong>, and send the invitation. Give people the access agreed above.</span></li>
    <li><span><strong>Each member accepts the invitation</strong> using their own Dropbox account and adds the shared folder to their Dropbox. For desktop use, install the Dropbox app and wait for the folder to finish syncing.</span></li>
    <li><span><strong>Make the songs available offline</strong> on each computer: right-click the shared songs folder in File Explorer or Finder and choose Dropbox's <strong>Make available offline</strong>. Wait for the download to finish before opening it in ChordMusic.</span></li>
  </ol>
  <p>Keep personal songs outside the group's folder. Share the songs folder itself, rather than your whole Dropbox. See Dropbox's <a href="https://help.dropbox.com/sync/access-files-offline">offline file instructions</a> if the menu differs on your device.</p>
  <div class="note-box"><p><strong>Keep the folder structure.</strong> ChordMusic expects one folder per song, with a file ending in <code>-song.txt</code> inside. Keep <code>song.ini</code> and <code>notes.txt</code> alongside it if present; they hold the song's settings and notes. PDFs and exported sheets are useful copies, but do not replace the editable song files.</p></div>
  <pre class="cmd" aria-label="Example shared songs folder">Dropbox/
  Club songs/
    Amazing Grace/
      Amazing Grace-song.txt
      song.ini
      notes.txt
    Danny Boy/
      Danny Boy-song.txt</pre>
</div></section>
<div class="wrap"><details class="topic" id="devices"><summary>2. Open the songs in ChordMusic</summary>
  <div class="grid two">
    <div class="card"><h3>On a computer</h3><ol class="steps">
      <li><span>In the desktop app, open <strong>Settings → Songs folder</strong>.</span></li>
      <li><span>Choose your local Dropbox <strong>Club songs</strong> folder: the folder containing all the individual song folders.</span></li>
      <li><span>Open a song from the library. Editors save normally; Dropbox sends the changed files to the other members.</span></li>
    </ol><p>Each computer selects its own local copy of the shared folder. The path can be different on every computer. View-only members should work in a downloaded copy outside the shared folder.</p></div>
    <div class="card"><h3>On a phone, tablet or in a browser</h3><ol class="steps">
      <li><span>Open the <a href="app/">web player</a> and press <strong>Dropbox…</strong>. If it asks for an app key, follow the <a href="phone.html#dropbox">Dropbox connection and app-key instructions</a>.</span></li>
      <li><span>Press <strong>Connect to Dropbox</strong> and sign in with your own account. In an iPhone or iPad Home Screen app, use <strong>Connect with a code</strong>.</span></li>
      <li><span>Choose the shared <strong>Club songs</strong> folder in your Dropbox, then <strong>Use this folder</strong>. Choose the collection, not one song or all of Dropbox.</span></li>
      <li><span>Press <strong>Sync now</strong> and check it finishes. If asked to upload songs already on your device, only agree if they belong in the group's collection.</span></li>
    </ol><p>This connection syncs both ways and needs edit access. For view-only use, download song files or a ZIP of the songs folder from Dropbox, then import them into the web player instead.</p></div>
  </div>
  <p>The web player keeps songs on the device for offline use and syncs when it opens, shortly after a change, or with <strong>Sync now</strong>. Its Dropbox sync handles song text, song settings and notes, the setlists, and My Practice (<code>practice.json</code> beside the songs, as the desktop app keeps it); it leaves exports and history alone. Practice from two devices is merged: every session from both, and the routine as you last changed it.</p>
</details></div>
<div class="wrap"><details class="topic"><summary>3. A routine for rehearsals and edits</summary>
  <ol class="steps">
    <li><span><strong>Before rehearsal:</strong> connect to the internet and let Dropbox finish. In the web player, press <strong>Sync now</strong>. Open the songs you need and check they work before leaving your connection.</span></li>
    <li><span><strong>Before editing:</strong> agree who is changing the song, sync first, then open it. If it was already open on a computer while someone changed it elsewhere, open it again to load the new version.</span></li>
    <li><span><strong>After editing:</strong> save, wait for Dropbox or the web player to report that syncing has finished, then tell the next editor the song is ready.</span></li>
    <li><span><strong>For your own arrangement:</strong> work on a separate copy outside the shared collection, or agree a clearly named group variant such as <strong>Amazing Grace - easy key</strong>.</span></li>
  </ol>
  <div class="note-box" style="margin-top:24px"><p><strong>Changes affect the group.</strong> Renaming, deleting or archiving a shared song can affect everyone when they sync. The web player moves deleted songs to <strong>Archived songs</strong>. Keep a separate backup of the collection and agree who manages removals.</p></div>
</details></div>
<div class="wrap"><details class="topic"><summary>If something goes wrong</summary>
  <details><summary>I cannot see the shared songs</summary><p>Check that you accepted the invitation with the account you are using, that the folder is visible on dropbox.com, and that syncing has finished. In ChordMusic, select the folder containing the individual song folders. A folder of PDFs alone will not become an editable ChordMusic library.</p></details>
  <details><summary>A change has not arrived</summary><p>Save on the device where you made the change, check its connection and sync status, then sync the receiving device. Reopen a song already open in the desktop app. Check that both devices chose the same shared collection.</p></details>
  <details><summary>I cannot save or sync changes</summary><p>Check your permission with the folder owner: <strong>Can view</strong> does not allow uploads or edits. Check Dropbox for storage or sync errors too. Keep a local backup of unsynced work before disconnecting or changing folders.</p></details>
  <details><summary>There are two versions of a song</summary><p>If the web player finds changes on both sides since the last sync, it keeps the Dropbox version and a copy labelled <strong>… (changed on this device)</strong>. Dropbox's desktop app can separately create a <strong>conflicted copy</strong> when people edit the same file. Keep both, compare the changes, and ask the librarian to combine them before removing either. See <a href="https://help.dropbox.com/organize/conflicted-copy">Dropbox's conflicted-copy guidance</a>.</p></details>
  <div class="next-pages" style="margin-top:28px"><a class="btn" href="songs.html">Add songs from the web</a><a class="btn" href="phone.html#dropbox">Connect a phone or tablet</a><a class="btn" href="./#get">Get ChordMusic</a></div>
</details></div>`
};


// 4.52: the gallery: what the app makes, as real files (site/gallery/, made from three public-domain
// songs by the desktop app; gallery.json lists them with their page counts)
const GALLERY_KINDS = [
  { file: 'sheet.pdf', name: 'Chord sheet', what: 'The song to print: the chord shapes and the strum at the top, the chords over the words.' },
  { file: 'stage.pdf', name: 'Stage copy', what: 'For a gig or a club night: big plain words with the chords in them, the fewest pages.' },
  { file: 'stage2.pdf', name: 'Stage PDF, 2 pages', what: 'Printed, for a music stand: the Stage copy as big as fits on two pages, so there\'s no page to turn. (On a tablet, the app\'s Music stand does this on screen.)' },
  { file: 'stage1.pdf', name: 'Stage PDF, 1 page', what: 'The whole song on one page, however small the text has to get: columns, the chorus once, the chords in the words.' }, // 5.65
  { file: 'learn.pdf', name: 'Learn sheet', what: 'The chords and what each one does, the parts of the song, the chord map with its patterns, the changes to practise and the circle of fifths.' },
  { file: 'pick.pdf', name: 'Pick sheet', what: 'The song set out for fingerpicking: the pattern counted out, then the song as tab with the chords over it and the words under it.' },
  { file: 'lyrics.pdf', name: 'Words only', what: 'The words, for singers, with the section names.' }
];
const GALLERY_PAGE = {
  file: 'gallery.html', title: 'Gallery: what ChordMusic makes',
  blurb: 'Real files made by ChordMusic from public-domain songs: chord sheets, Stage copies, learn and pick sheets, a songbook, ChordPro, Markdown and a web page.',
  body: () => {
    let list = [];
    try { list = JSON.parse(fs.readFileSync(path.join(SITE, 'gallery', 'gallery.json'), 'utf8')); } catch (_e) { /* no gallery yet */ }
    const pagesText = (n) => `${n} page${n === 1 ? '' : 's'}`;
    const songs = list.filter((g) => g.slug !== 'songbook').map((g, index) => {
      const formats = GALLERY_KINDS.filter((k) => g.pages[k.file]);
      const preview = formats.slice(0, 1).map((k) => {
        const base = `gallery/${g.slug}/${k.file}`;
        return `<a class="g-card" href="${base}"><span class="g-thumb"><img src="${base.replace(/\.pdf$/, '.webp')}" loading="lazy" alt="${esc(`${k.name} for ${g.title}, page 1`)}"></span><span class="g-name">${esc(k.name)} <small>PDF · ${pagesText(g.pages[k.file])}</small></span><span class="g-what">${esc(k.what)}</span></a>`;
      }).join('');
      const more = [...formats.slice(1).map((k) => [k.file, k.name + ' (PDF)']), ['sheet.html', 'Web page'], ['lyrics-stage.pdf', 'Words, Stage copy (PDF)'], ['song.cho', 'ChordPro (.cho)'], ['song.md', 'Markdown'], ['lyrics.txt', 'Words as text']]
        .map(([f, n]) => `<a href="gallery/${g.slug}/${f}">${esc(n)}</a>`).join(' · ');
      const files = `<div class="g-grid gallery-preview">${preview}</div><p class="g-more">${more}</p>`;
      if (index > 0) return `<div class="wrap"><details class="topic"><summary>${esc(g.title)}</summary>${files}</details></div>`;
      return `<section class="g-song"><div class="wrap">
  <h2>${esc(g.title)}</h2>
  ${files}
</div></section>`;
    });
    const book = list.find((g) => g.slug === 'songbook');
    const bookHtml = book ? `<section><div class="wrap">
  <h2>A songbook</h2>
  <p class="intro">A setlist of five songs as one PDF, in order, with a contents page: made from the library's Setlists tab (Songbook PDF…).</p>
  <div class="g-grid gallery-preview"><a class="g-card" href="gallery/songbook/club-night.pdf"><span class="g-thumb"><img src="gallery/songbook/club-night.webp" loading="lazy" alt="The Club night songbook, the first song's page"></span><span class="g-name">Club night <small>PDF · ${pagesText(book.pages['club-night.pdf'])}</small></span><span class="g-what">The Wild Rover, It's a Long Way to Tipperary, Danny Boy, Amazing Grace and Scarborough Fair.</span></a></div>
</div></section>` : '';
    return `
<div class="page-hero"><div class="wrap">
  <h1>What ChordMusic makes</h1>
  <p class="lede">Open sample chord sheets, Stage copies, pick sheets and a songbook made in ChordMusic.</p>
</div></div>
${songs[0] || ''}
${bookHtml}
${songs.slice(1).join('\n')}
<section><div class="wrap">
  <h2>Making them</h2>
  <p>Open a song and choose <strong>Export</strong> on desktop or <strong>Download</strong> in the web player. For a songbook PDF, open a setlist in the desktop app.</p>
  <div class="next-pages" style="margin-top:20px"><a class="btn" href="chord-sheets.html">Chord sheets</a><a class="btn" href="learn.html">Learn a song</a><a class="btn" href="perform.html">Perform</a></div>
</div></section>`;
  }
};

// ── 4.64: Ukulele, baritone or guitar, left- or right-handed: how instruments work everywhere ──
const INSTRUMENTS_PAGE = {
  file: 'instruments.html', image: 'editor.webp',
  title: 'Ukulele, baritone or guitar',
  seoTitle: 'Ukulele, baritone or guitar, left- or right-handed · ChordMusic',
  blurb: 'ChordMusic works for ukulele (high or low G), baritone ukulele and guitar, left- or right-handed: songs, chord sheets and My Practice, all for what you play.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Ukulele, baritone or guitar, left- or right-handed</h1>
  <p class="lede">For ukulele (high or low G), baritone ukulele and guitar. Your choice sets the chord diagrams, sound and exercises. Left-handed players can flip the diagrams.</p>
  <div class="cta"><a class="btn primary" href="app/">Use it in your browser</a><a class="btn" href="./#get">Download the desktop app</a></div>
</div></div>
<section><div class="wrap">
  <h2>The instruments</h2>
  <p class="intro">A song is written once: a G is a G on every instrument. What you play decides the rest.</p>
  <div class="grid two">
    <div class="card"><h3>Ukulele (G C E A)</h3><p>Soprano, concert and tenor, with the high G. Ukulele chord shapes, tab on four strings, and real ukulele sounds.</p></div>
    <div class="card"><h3>Ukulele with a low G</h3><p>The same shapes and tab as a high-G ukulele; playback sounds the G string an octave lower, as yours does.</p></div>
    <div class="card"><h3>Baritone ukulele (D G B E)</h3><p>Baritone shapes (the top four strings of a guitar), tab for D G B E, and the baritone's own starting points in My Practice.</p></div>
    <div class="card"><h3>Guitar (E A D G B E)</h3><p>Guitar shapes with the muted strings marked, six-string tab, and a real nylon-string guitar to play along with (or made steel or nylon strings).</p></div>
  </div>
</div></section>
<div class="wrap"><details class="topic"><summary>Your instrument: chosen once</summary>
  <ul class="facts">
    <li><strong>Asked at the start</strong>The desktop app asks what you play the first time it opens; the web player asks on your first visit.</li>
    <li><strong>Change it any time</strong>Desktop: Settings → All songs → <b>Your instrument</b>, the first setting. Web player: <b>Your instrument</b>, under Your songs.</li>
    <li><strong>New songs</strong>are made for your instrument, and keep it if you change the default later. A song copied from another keeps that one's.</li>
    <li><strong>One song, another instrument</strong>Each song can have its own: its <b>Instrument</b> menu. <b>Default (Guitar)</b>, at the top, means it follows yours (the public-domain songs do); the library shows which songs have their own.</li>
  </ul>
</details></div>
<div class="wrap"><details class="topic"><summary>Song sheets, playback and exports</summary>
  <ul class="facts">
    <li><strong>Chord diagrams</strong>for your instrument, on screen and in every PDF; click one to choose another shape for that song.</li>
    <li><strong>Tab</strong>shown with your instrument's strings, and converted when it was written for another.</li>
    <li><strong>Playback</strong>with your instrument's sound: real recordings of a ukulele, and of a nylon-string guitar for the baritone and guitar.</li>
    <li><strong>A capo</strong>on any instrument: the sheet shows the shapes to finger, playback stays in the song's key.</li>
    <li><strong>Exports</strong>say which instrument they're for (<code>_uke</code>, <code>_bar</code>, <code>_gtr</code>), so a club's ukulele and guitar copies never get mixed up.</li>
    <li><strong>A club with mixed instruments</strong>shares one song file: each player sees it for their own instrument.</li>
  </ul>
</details></div>
<div class="wrap"><details class="topic"><summary>My Practice</summary>
  <ul class="facts">
    <li><strong>Follows your instrument</strong>(or the song's, when you come from a song): shapes, the fretboard, scales, tunes and the backing.</li>
    <li><strong>Starts where you start</strong>On baritone and guitar the beginner chords are G, C, D and Em, the first barre is F and the blues is in E.</li>
    <li><strong>Picking patterns</strong>are named with your strings: on a baritone or a guitar, "Up: D G B E".</li>
    <li><strong>Chords by key, to print</strong>two pages for your instrument, with the keys that suit it.</li>
    <li><strong>Scores for each instrument</strong>so a guitar score isn't compared with a ukulele one.</li>
  </ul>
</details></div>
<div class="wrap"><details class="topic"><summary>Left-handed</summary>
  <p class="intro">Turn on left-handed and every chord diagram is mirrored, with the strings running the other way, as on a left-handed instrument: on screen, in every export and PDF, the Chords by key sheet and My Practice. One setting covers every song and instrument.</p>
  <ul class="facts">
    <li><strong>Desktop</strong>Settings → All songs → Chord diagrams → <b>Left-handed</b>.</li>
    <li><strong>Web player</strong>Display → <b>Left-handed</b>, on that device.</li>
  </ul>
  <div class="next-pages" style="margin-top:20px"><a class="btn primary" href="app/">Use it in your browser</a><a class="btn" href="practice/">My Practice</a><a class="btn" href="chord-sheets.html">Chord sheets</a><a class="btn" href="https://github.com/markbeachill/chordmusic/blob/main/INSTRUMENTS.md">The details, on GitHub</a></div>
</details></div>`
};

// ── 4.66: Features: what each app does, from web/features.js (also the home page's short table,
// the README's table and the structured data's featureList, all kept in step by build()) ──
const FEATURES = require('./features');
const FEATURES_PAGE = {
  file: 'features.html', image: 'editor.webp',
  title: 'Features',
  seoTitle: 'Features: the web player and the desktop app compared · ChordMusic',
  blurb: 'Everything ChordMusic does, and which app does it: getting songs in from the web, playing along, learning, My Practice, printing, groups and instruments.',
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>Features: the web player and the desktop app</h1>
  <p class="lede">Use the web player on a phone, tablet or computer. Choose desktop for songbook PDFs, songs kept in folders or a second screen for a group. Both are free.</p>
  <div class="cta"><a class="btn primary" href="app/">Use it in your browser</a><a class="btn" href="./#get">Download the desktop app</a></div>
</div></div>
<section><div class="wrap">
  <h2>Feature comparison</h2>
  <details class="topic"><summary>What does desktop add?</summary><p>${esc(FEATURES.desktopAdds())}</p></details>
  ${FEATURES.tableHtml()}
  <h2>Songs, cost and accounts</h2>
  <p>${esc(FEATURES.WHAT_IT_ISNT)}</p>
</div></section>`
};

/** 4.66: the home page and the README carry the features table between their features:start and
 *  features:end markers, and the home page's structured data its featureList: made here, from
 *  web/features.js. Returns the text with them filled in (unchanged if already up to date). */
function withFeatures(text, kind) {
  // 4.67: the home page has a card for each section (the README keeps the whole table)
  const table = kind === 'readme' ? FEATURES.tableMarkdown(SITE_URL) : `      ${FEATURES.routesHtml()}`;   // 4.99.13: four routes
  let out = text.replace(/(<!-- features:start[^>]*-->)[\s\S]*?(\n[ \t]*<!-- features:end -->)/, (_m, a, b) => `${a}\n${table}${b}`);
  if (kind === 'home') {
    out = out.replace(/(\/\* features-css:start[^*]*\*\/)[\s\S]*?(\/\* features-css:end \*\/)/, (_m, a, b) => `${a}${FEATURES.CSS}${b}`);
    const list = (app) => JSON.stringify(FEATURES.featureList(app));
    out = out.replace(/("@id": "https:\/\/markbeachill\.github\.io\/chordmusic\/#desktop",[\s\S]*?"featureList": )\[[^\]]*\]/, (_m, a) => `${a}${list('desktop')}`)
      .replace(/("@id": "https:\/\/markbeachill\.github\.io\/chordmusic\/app\/#webapp",\s*"featureList": )\[[^\]]*\]/, (_m, a) => `${a}${list('web')}`);
  }
  return out;
}
function writeIfChanged(file, text) {
  if (fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
}

// ── My Practice, as a page of its own (practice/): every exercise written out from the practice
// catalogue itself, so the page always matches the app; for people, search engines and AI assistants
// who need to see what's there without running the app
const PRACTICE_PAGE = {
  file: 'practice/index.html', dir: 'practice', path: 'practice/', image: 'practice.webp',
  // 5.51: the count comes from the catalogue, and guitar is named too
  get title() { return `Free, open-source ukulele and guitar practice: ${require('../src/practice-catalog').EXERCISES.length} exercises in your browser`; },
  get seoTitle() { return `Free ukulele and guitar practice: ${require('../src/practice-catalog').EXERCISES.length} exercises · ChordMusic`; }, // under 70 characters (Bing)
  blurb: '',
  body() {
    const catalog = require('../src/practice-catalog');
    const { MELODIES } = require('../src/note-exercises');
    const exercises = catalog.EXERCISES;
    const cats = catalog.CATEGORIES.filter((c) => exercises.some((e) => e.cat === c.id));
    const count = (level) => exercises.filter((e) => e.level === level).length;
    const n = exercises.length;
    const songs = starterSongs();
    // under 160 characters (Bing's Site Scan)
    this.blurb = `My Practice: ${n} ukulele and guitar exercises (warm-ups, chord changes, strumming, picking, scales, ear training) with a metronome. Free, in your browser.`;
    const catHtml = cats.map((c) => `<details class="topic" id="${esc(c.id)}">
  <summary>${esc(c.name)} <small class="muted">(${exercises.filter((e) => e.cat === c.id).length})</small></summary>
  <ul class="ex-list">${exercises.filter((e) => e.cat === c.id).map((e) => `<li><span class="ex-name">${guideLink(e.id)}</span><span class="ex-level">${esc(e.level)}</span><span class="ex-aim">${esc(e.aim)}</span></li>`).join('')}</ul>
</details>`).join('\n');
    const routines = catalog.DEFAULT_ROUTINES.map((r) => `<li><strong>${esc(r.name)}:</strong> ${r.steps.map((st) => `${esc(exercises.find((e) => e.id === st.id).title)} (${st.minutes} min)`).join(', ')}</li>`).join('');
    const progressions = catalog.PROGRESSIONS.map((x) => esc(x.name)).join(', ');
    const tunes = MELODIES.map((m) => esc(m.name)).join(', ');
    this.jsonld = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage', '@id': `${SITE_URL}practice/#page`, url: `${SITE_URL}practice/`, name: `${PRACTICE_PAGE.title} · ChordMusic`,
          description: this.blurb, inLanguage: 'en', isPartOf: { '@id': `${SITE_URL}#website` }, about: { '@id': `${SITE_URL}app/#webapp` },
          primaryImageOfPage: `${SITE_URL}img/practice.webp`
        },
        {
          '@type': 'WebApplication', '@id': `${SITE_URL}app/#webapp`, name: 'ChordMusic web player', url: `${SITE_URL}app/`,
          applicationCategory: 'EducationalApplication', applicationSubCategory: 'Ukulele practice',
          operatingSystem: 'Any (in a web browser)', browserRequirements: 'A current browser with JavaScript: Safari, Chrome, Edge or Firefox',
          isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
          license: 'https://github.com/markbeachill/chordmusic/blob/main/LICENSE',
          softwareVersion: require('../package.json').version,
          screenshot: `${SITE_URL}img/practice.webp`,
          featureList: [
            `${n} practice exercises in ${cats.length} categories: ${cats.map((c) => c.name).join(', ')}`,
            'Metronome with tap tempo; tempo set per exercise',
            'Ready-made and your own practice routines',
            'My routine: one list of exercises and songs you choose, ticked to play one after another; suggestions you accept or not; and a suggested order for beginners',
            'Picture slides that show how each kind of exercise works, and a guide to print',
            'For ukulele (high or low G), baritone ukulele and guitar',
            'Chords by key: a two-page sheet to print, for your instrument',
            'Progress kept on your device: time practised, days in a row, best tempo, one-minute change scores',
            `${songs.length} public-domain songs to play along with`,
            'Works offline once opened; no account'
          ],
          author: { '@type': 'Person', name: 'Mark Beachill' }
        },
        {
          '@type': 'SoftwareSourceCode', name: 'ChordMusic source code', codeRepository: 'https://github.com/markbeachill/chordmusic',
          programmingLanguage: 'JavaScript', license: 'https://github.com/markbeachill/chordmusic/blob/main/LICENSE',
          targetProduct: { '@id': `${SITE_URL}app/#webapp` }
        }
      ]
    };
    return `
<div class="page-hero"><div class="wrap">
  <h1>My Practice: ${n} exercises</h1>
  <p class="lede">Work on chord changes, strumming, picking and more. For guitar, ukulele (high or low G) and baritone ukulele. Free in your browser.</p>
  <div class="cta"><a class="btn primary" href="app/#practice">Start My Practice</a><a href="practice-guide.html">The My Practice guide</a></div>
</div></div>
<section><div class="wrap">
  <h2>Start an exercise</h2>
  <ol class="steps">
    <li>Choose your instrument. Try <strong>Getting started</strong> if you're new.</li>
    <li>Pick an exercise and press <strong>Start</strong>. Follow the chords or notes in time with the click.</li>
    <li>Set a speed that suits you. Keep your favourites in <strong>My routine</strong> and see your progress in <strong>History</strong>.</li>
  </ol>
  <figure class="song-demo"><img class="shot" src="img/practice.webp" loading="lazy" width="1360" height="860" alt="My Practice exercises marked beginner, improver or intermediate"></figure>
</div></section>
<section><div class="wrap">
  <h2>All ${n} exercises</h2>
  <p>${count('Beginner')} beginner, ${count('Improver')} improver and ${count('Intermediate')} intermediate exercises in ${cats.length} categories.</p>
${catHtml}
  <details class="topic"><summary>Ready-made routines</summary><ul>${routines}</ul></details>
  <details class="topic"><summary>Progress and printouts</summary>
    <p>History shows your practice time, best tempos and one-minute scores. Turn on the microphone in supported exercises to see which chords or notes it heard and when. You can also count your one-minute changes yourself.</p>
    <p>Print <strong>Chords by key</strong> for your instrument. My Practice works in your browser and on desktop, and works offline once opened.</p>
  </details>
  <details class="topic"><summary>Progressions and tunes</summary>
    <p>Common progressions practises ${progressions}, in any key. Melody repetition has ${tunes}.</p>
  </details>
</div></section>
<section id="who"><div class="wrap">
  <h2>Who it's for</h2>
  <p>Beginners finding their way round the neck, self-taught players filling in gaps, and improvers who want a routine. Each exercise says what it's for. <strong>Getting started</strong> suggests an order for a beginner, one new thing at a time. <a href="practice-guide.html">The My Practice guide</a> says what each one is for and how to use it, with pictures.</p>
</div></section>
<section id="songs"><div class="wrap">
  <h2>Then play some songs</h2>
  <p>${songs.length} public-domain songs come with ChordMusic, with their words, chords and strums, to play along with, slowed down or looped:</p>
  <ul class="songs-pd">${songs.map((x) => `<li>${esc(x.title)}${x.by ? ` <span class="muted">(${esc(x.by)})</span>` : ''}</li>`).join('')}</ul>
  <p><a href="app/#song=amazing-grace">Try Amazing Grace in your browser</a> · <a href="songs.html">Add your own songs</a></p>
</div></section>
<section class="faq" id="questions"><div class="wrap">
  <h2>Questions</h2>
  <h3>Is it free?</h3><p>Yes. ChordMusic is free and open source under the MIT licence. There's no paid version, no account and no adverts.</p>
  <h3>Where's the source code?</h3><p>On GitHub: <a href="https://github.com/markbeachill/chordmusic">github.com/markbeachill/chordmusic</a>, with the <a href="https://github.com/markbeachill/chordmusic/blob/main/LICENSE">licence</a> and the <a href="https://github.com/markbeachill/chordmusic/blob/main/THIRD_PARTY_NOTICES.md">third-party notices</a>.</p>
  <h3>Does it work on an iPhone, iPad or Android phone?</h3><p>Yes. The web player runs in Safari, Chrome, Edge and Firefox. Add it to your Home Screen and it opens like an app and works offline. <a href="phone.html">Phone and tablet</a>.</p>
  <h3>Does it hear me play?</h3><p>In the exercises that listen, turn on the microphone: it marks the chords, notes or strokes it heard, and when. You can count one-minute changes yourself too.</p>
  <h3>Do I need to read music?</h3><p>No. Exercises show the notes and chords on a fretboard as they come, and songs are chord sheets with the strum written out.</p>
</div></section>`
  }
};

/** The starter songs with their words (the same as the web player's): [{ title, by }] */
function starterSongs() {
  try {
    const lib = require('../src/song-library');
    const root = path.join(APP, 'public domain songs', 'Public Domain Songs');
    return lib.listSongs(root).filter((x) => !/needs words/i.test(String(x.tags || ''))).map((x) => {
      const r = lib.readSong(x.folder);
      const song = (r.settings && r.settings.song) || {};
      return { title: x.title, by: [song.artist, song.year].filter(Boolean).join(', ') };
    });
  } catch (_e) { return []; }
}

// ── The My Practice guide: what to practise for your songs, and why. The main page starts from a song and
// from what goes wrong in one; each kind of exercise has a page of its own, with what each exercise is for,
// and numbered steps that point at places in its picture; and a page says how any exercise works. The words
// are web/practice-guide.js; the pictures are taken by npm run practice-pictures -- guide. ──
const GUIDE = require('./practice-guide');
/** A picture's size, read from the file (the two kinds of WebP a browser saves) */
function webpSize(file) {
  if (!fs.existsSync(file)) return { width: 940, height: 470 };   // not taken yet: the script that takes it builds the site first (the tests and the site check say if it's missing)
  const b = fs.readFileSync(file);
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  throw new Error(`${file}: not a WebP picture this can read`);
}
const guideExercises = () => require('../src/practice-catalog').EXERCISES;
const guideKinds = () => require('../src/practice-catalog').CATEGORIES.filter((c) => GUIDE.GROUPS[c.id])
  .map((c) => ({ ...c, ...GUIDE.GROUPS[c.id], file: GUIDE.fileOf(c.id), list: guideExercises().filter((e) => e.cat === c.id) }));
/** A link to an exercise in the guide, by its id */
const guideLink = (id) => {
  const e = guideExercises().find((x) => x.id === id);
  return `<a href="${GUIDE.fileOf(e.cat)}#${e.id}">${esc(e.title)}</a>`;
};
const guideShot = (name, alt) => {
  const { width, height } = webpSize(path.join(SITE, 'img', 'practice', `${name}.webp`));
  const src = `img/practice/${name}.webp`;
  return `<a class="pg-shot" href="${src}" title="See the picture full size"><img class="shot" src="${src}" loading="lazy" width="${width}" height="${height}" alt="${esc(alt)}"></a>`;
};
const GUIDE_CSS = `
<style>
.pg-ex { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 560px); gap: 12px 32px; align-items: start; }
.pg-ex h2 { scroll-margin-top: 16px; }
.pg-ex p { margin: 0 0 8px; }
.pg-level { color: var(--muted); font-size: 14px; }
.pg-steps { list-style: none; margin: 12px 0; padding: 0; counter-reset: pg; }
.pg-steps li { counter-increment: pg; position: relative; padding-left: 36px; margin: 0 0 10px; }
.pg-steps li::before { content: counter(pg); position: absolute; left: 0; top: 0; width: 24px; height: 24px; border-radius: 50%; background: #111827; color: #fff; font-weight: 700; font-size: 14px; line-height: 24px; text-align: center; outline: 1px solid var(--line); }
.pg-shot img { display: block; width: 100%; height: auto; }
.pg-fix { border-collapse: collapse; width: 100%; max-width: 760px; }
.pg-fix th, .pg-fix td { padding: 8px 16px 8px 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.pg-fix tbody th { font-weight: 400; width: 45%; }
.pg-marks { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px 24px; }
.pg-marks li { display: grid; grid-template-columns: 56px 1fr; gap: 12px; align-items: center; }
.pg-mark { display: block; height: 32px; line-height: 28px; border: 2px solid; border-radius: 6px; text-align: center; font-weight: 700; font-size: 14px; }
.pg-mark.good { background: #dcfce7; border-color: #15803d; color: #14532d; }
.pg-mark.near { background: #ffedd5; border-color: #c2410c; color: #7c2d12; }
.pg-mark.miss { background: #fff; border-color: #b91c1c; border-style: dashed; color: #b91c1c; }
.pg-hands { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 24px; }
.pg-hands p { margin: 8px 0 0; }
.pg-hands .pg-pic { border: 1px solid var(--line); background: #fff; color: #2155b5; padding: 10px 24px; }
.pg-hands svg { display: block; width: 100%; height: auto; max-height: 150px; }
@media (max-width: 860px) { .pg-ex { grid-template-columns: minmax(0, 1fr); } }
</style>`;
const GUIDE_START = '<a class="btn primary" href="app/#practice">Start My Practice in your browser</a>';

/** The whole guide as a PDF (tools/practice-guide-pdf.js), with its size, as it's a few MB */
function guidePdfLink() {
  const pdf = require('../tools/practice-guide-pdf').pdfInfo();
  return `<p class="pg-pdf"><a href="practice-guide.pdf" download="My Practice guide.pdf">Download the whole guide to print</a> <span class="muted">(PDF${pdf ? `, ${pdf.pages} pages, ${(pdf.bytes / 1e6).toFixed(1)} MB` : ''})</span></p>`;
}

const PRACTICE_GUIDE_PAGE = {
  file: 'practice-guide.html', image: 'practice/a-song.webp',
  title: 'My Practice guide',
  seoTitle: 'My Practice guide: what to practise for your songs · ChordMusic',
  blurb: 'What to practise so your songs go better: practise a whole song, fix what goes wrong in it, or start from the beginning. For ukulele and guitar.',
  body() {
    const { PATH } = require('../src/practice-plan');
    return `${GUIDE_CSS}
<div class="page-hero"><div class="wrap">
  <h1>My Practice guide</h1>
  <p class="lede">What to practise, and why, so your songs go better. Start with a song, or with what goes wrong when you play one.</p>
  <div class="cta">${GUIDE_START}<a class="btn" href="${PRACTICE_SCREEN_PAGE.file}">How to use an exercise</a></div>
  ${guidePdfLink()}
</div></div>
<section><div class="wrap">
  <h2 id="song">Practise a song</h2>
  <p>This is the best place to begin. Open a song and press <strong>Practise this song</strong>. The app makes a practice plan from the song: about ten minutes, in short steps.</p>
  <div class="pg-ex">
    <ol class="pg-steps">${GUIDE.SONG.map(([, text, id]) => `<li>${esc(text)}${id ? ` <span class="muted">(${guideLink(id)})</span>` : ''}</li>`).join('')}</ol>
    ${guideShot('a-song', 'The practice page of a song, The Wild Rover: its steps, with the numbers of this list marked on them')}
  </div>
  <p>Ten minutes a day works better than an hour once a week. <a href="app/#song=amazing-grace">Try it with Amazing Grace</a>, or <a href="songs.html">add a song of your own</a>.</p>
</div></section>
<section><div class="wrap">
  <h2 id="problems">Fix what goes wrong</h2>
  <p>Find what happens when you play your song, and try the exercises beside it for a few minutes. Then go back to the song.</p>
  <table class="pg-fix"><thead><tr><th scope="col">What goes wrong</th><th scope="col">Try</th></tr></thead><tbody>
${GUIDE.PROBLEMS.map(([what, ids]) => `    <tr><th scope="row">${esc(what)}</th><td>${ids.map(guideLink).join(', ')}</td></tr>`).join('\n')}
  </tbody></table>
</div></section>
<section><div class="wrap">
  <h2 id="start">New to the instrument?</h2>
  <p>Try these in order, one new thing at a time. Nothing is locked, so you can play any song or exercise you like.</p>
  <ol class="pg-steps">${PATH.map((s) => `<li><strong>${esc(s.name)}:</strong> ${guideLink(s.id)}. ${esc(s.why)}</li>`).join('')}</ol>
</div></section>
<section><div class="wrap">
  <h2 id="all">All ${guideExercises().length} exercises</h2>
  <p>Each kind has a page that says what every exercise is for and how to use it, with a picture of each.</p>
${guideKinds().map((c) => `  <h3><a href="${c.file}">${esc(c.name)}</a></h3>
  <p>${c.list.map((e) => guideLink(e.id)).join(' · ')}</p>`).join('\n')}
</div></section>
<section><div class="wrap">
  <h2 id="habit">Make it a habit</h2>
  <p>Press <strong>+ Add</strong> on an exercise, or <strong>+ Add to my routine</strong> on a song’s page, to put it in <strong>My routine</strong>. Then open <strong>Today</strong>, tick what you want to play, and press <strong>Play my routine</strong>. <strong>History</strong> shows your week and your best scores.</p>
  <div class="cta">${GUIDE_START}</div>
</div></section>`;
  }
};

/** How any exercise works: the same for all of them, so it isn't repeated on every page */
const PRACTICE_SCREEN_PAGE = {
  file: 'practice-guide-how-to.html', image: 'strum-heard.webp',
  title: 'How to use an exercise',
  seoTitle: 'How to use a practice exercise · ChordMusic guide',
  blurb: 'How a ChordMusic practice exercise works: start it, know when it’s your turn, and read the marks the microphone gives and the numbers for your fingers.',
  body() {
    const mark = (cls, sign, text) => `<li><span class="pg-mark ${cls}">${sign}</span><span>${text}</span></li>`;
    return `${GUIDE_CSS}
<div class="page-hero"><div class="wrap">
  <p><a href="${PRACTICE_GUIDE_PAGE.file}">My Practice guide</a></p>
  <h1>How to use an exercise</h1>
  <p class="lede">They all work the same way, so you only need to read this once.</p>
</div></div>
<section><div class="wrap">
  <h2>Play one</h2>
  <ol class="pg-steps">
    <li>Open <strong>My Practice</strong> and choose your instrument at the top.</li>
    <li>Press <strong>Exercises</strong>, choose a kind, and open one.</li>
    <li>Tick <strong>Use the microphone</strong> if you want the app to hear you and mark what you play.</li>
    <li>Press <strong>Start</strong>. You hear a count-in, and in most exercises one bar to listen to. <strong>When the band at the top turns green, it’s your turn.</strong></li>
    <li>Too fast? Press <strong>−</strong> beside the speed.</li>
    <li>To use the chords from your own song, open <strong>Settings</strong> and choose them there.</li>
  </ol>
  <figure><img class="shot" src="img/strum-heard.webp" loading="lazy" width="1360" height="860" alt="An exercise on a computer: the settings on the left, the band that says whose turn it is, the chord, the strum and what was heard"><figcaption>An exercise on a computer. On a phone it’s one column, with Start and the speed at the foot.</figcaption></figure>
</div></section>
<section><div class="wrap">
  <h2>What the marks mean</h2>
  <p>With the microphone on, each strum or note gets a mark.</p>
  <ul class="pg-marks">
    ${[mark('good', '✓', 'In time'), mark('near', '−60', 'Early, by 60 thousandths of a second'), mark('near', '+60', 'Late, by the same'), mark('miss', '–', 'Missed'), mark('near', '+', 'An extra strum'), mark('near', 'G', 'In picking: the string it heard instead')].join('\n    ')}
  </ul>
</div></section>
<section><div class="wrap">
  <h2>The numbers and letters for your fingers</h2>
  <ul class="pg-hands">${require('../src/practice-help').guideParts().hands.map((s) => `<li><div class="pg-pic">${s.picture.replace(' class="pr-pic"', '')}</div><p><strong>${esc(s.title)}.</strong> ${esc(s.text)}</p></li>`).join('')}</ul>
  <div class="cta">${GUIDE_START}<a class="btn" href="${PRACTICE_GUIDE_PAGE.file}">Choose what to practise</a></div>
</div></section>`;
  }
};

/** A page for each kind of exercise */
const PRACTICE_KIND_PAGES = guideKinds().map((c) => ({
  file: c.file, image: `practice/${c.list[0].id}.webp`, title: c.name, seoTitle: c.seo, blurb: c.blurb, allLinks: true,
  body: () => `${GUIDE_CSS}
<div class="page-hero"><div class="wrap">
  <p><a href="${PRACTICE_GUIDE_PAGE.file}">My Practice guide</a></p>
  <h1>${esc(c.name)}</h1>
  <p class="lede">${esc(c.text)}</p>
  <p>The numbers in the words match the numbers in the pictures. Press a picture to see it bigger. <a href="${PRACTICE_SCREEN_PAGE.file}">How to use an exercise</a>.</p>
</div></div>
${c.list.map((e) => {
    const g = GUIDE.guideFor(e.id);
    return `<section><div class="wrap pg-ex">
  <div><h2 id="${e.id}">${esc(e.title)}</h2>
  <p class="pg-level">${esc(e.level)}</p>
  <p><strong>For</strong> ${esc(g.why)}.</p>
  <ol class="pg-steps">${g.steps.map((s) => `<li>${esc(s.text)}</li>`).join('')}</ol>${g.more ? `\n  <p class="muted">${esc(g.more)}</p>` : ''}</div>
  ${guideShot(e.id, `${e.title}, being played, with the numbers of the steps marked on the screen`)}
</div></section>`;
  }).join('\n')}
<section><div class="wrap">
  <p><strong>More exercises:</strong> ${guideKinds().filter((x) => x.id !== c.id).map((x) => `<a href="${x.file}">${esc(x.name)}</a>`).join(' · ')}</p>
  <div class="cta">${GUIDE_START}<a class="btn" href="${PRACTICE_GUIDE_PAGE.file}#song">Practise a song</a></div>
</div></section>`
}));
const PRACTICE_GUIDE_PAGES = [PRACTICE_GUIDE_PAGE, PRACTICE_SCREEN_PAGE, ...PRACTICE_KIND_PAGES];

/** 5.64: nothing folded away: a "topic" that used to open on a click is a heading and its words */
function unfold(body) {
  let out = '';
  let rest = body;
  const open = /<details class="topic"([^>]*)>\s*<summary>([\s\S]*?)<\/summary>/;
  for (let m = rest.match(open); m; m = rest.match(open)) {
    const end = rest.indexOf('</details>', m.index);
    const title = m[2].replace(/<\/?h3[^>]*>/g, '');
    out += rest.slice(0, m.index) + `<div class="topic"${m[1]}><h3>${title}</h3>` + rest.slice(m.index + m[0].length, end) + '</div>';
    rest = rest.slice(end + '</details>'.length);
  }
  return out + rest;
}

function wrapPage(p, body, siteCss) {
  body = unfold(body);
  const url = SITE_URL + (p.path !== undefined ? p.path : p.file);
  const ld = p.jsonld ? `\n<script type="application/ld+json">\n${JSON.stringify(p.jsonld, null, 2).replace(/</g, '\\u003c')}\n</script>` : '';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.seoTitle || `${p.title} · ChordMusic`)}</title>
<meta name="description" content="${esc(p.blurb)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ChordMusic">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.blurb)}">
<meta property="og:image" content="${SITE_URL}img/${esc(p.image || 'editor.webp')}">
<meta name="twitter:card" content="summary_large_image">${ld}
<link rel="icon" href="img/icon-64.png">
<link rel="apple-touch-icon" href="img/icon-192.png">
<style>
${siteCss}
${PAGE_CSS}
</style>
</head>
<body>
${siteHeader(p.file)}
<main>
${withPageContents(body, { task: Boolean(p.action), fold: !p.allLinks })}
</main>
${siteFooter()}
${THEME_SCRIPT}
</body>
</html>
`;
  // a page in a folder (practice/): its links and pictures are one level up
  return p.dir ? html.replace(/((?:href|src)=")(?![a-z][a-z0-9+.-]*:|#|\/)/gi, '$1../') : html;
}

const EDITION_PAGES = [
  { id: 'guitar', label: 'Guitar', instrument: 'standard-tuning acoustic guitar', example: 'Danny Boy' },
  { id: 'ukulele', label: 'Ukulele', instrument: 'ukulele, including low-G and baritone', example: 'Amazing Grace' }
].map(({ id, label, instrument, example }) => ({
  file: `${id}.html`,
  title: `ChordMusic · ${label} Edition`,
  blurb: `A free songbook and practice app for ${instrument}. Bring in a chord sheet, play along, learn the changes and print your song.`,
  body: () => `
<div class="page-hero"><div class="wrap">
  <h1>ChordMusic · ${label} Edition</h1>
  <p class="lede">Start ChordMusic set up for ${instrument}. Change instruments at any time in Settings.</p>
  <div class="cta"><a class="btn primary" href="app/?edition=${id}">Try ${label} Edition in your browser</a><a class="btn" href="./#download">Download the desktop app</a></div>
</div></div>
<section><div class="wrap">
  <h2>Play your first song</h2>
  <ol>
    <li>Choose ${label} in the player and open ${example}. The sheet shows the chords for your instrument.</li>
    <li>Press Play or Karaoke. Use the Song tab on desktop or the song’s settings in the web player to try a capo when a different shape would help.</li>
    <li>Choose Practise this song to work on its chord shapes and hardest changes. Print the chart when you need a copy for rehearsal.</li>
  </ol>
  <h2>Bring in a chord sheet</h2>
  <p>AI Helper can help fill in missing timing and suggest shapes for the instrument you’re playing. Read the reply in the app before you apply it. <a href="songs.html#ai">Adding songs and using AI Helper</a>.</p>
  <h2>Play together</h2>
  <p>Share a song or setlist with your group. Each player chooses their own instrument and can follow the same sounding key. <a href="perform.html">Playing with a group</a>.</p>
  <p>Change your starting setup in Settings at any time.</p>
</div></section>`
}));

function build() {
  // 4.66: the features table into the home page and the README first (both are in git: commit them)
  const home = path.join(SITE, 'index.html');
  const homeHtml = fs.readFileSync(home, 'utf8').replace(/<header class="top">[\s\S]*?<\/header>/, () => siteHeader())
    .replace(/<!-- footer-links -->[\s\S]*?<!-- \/footer-links -->/, () => `<!-- footer-links -->${footerLinks()}<!-- /footer-links -->`)   // 5.51
    .replace(/<span class="ex-count">\d+<\/span>/g, () => `<span class="ex-count">${EXERCISE_COUNT()}</span>`);   // 5.64: from the practice catalogue
  writeIfChanged(home, withFeatures(homeHtml, 'home'));
  writeIfChanged(path.join(APP, 'README.md'), withFeatures(fs.readFileSync(path.join(APP, 'README.md'), 'utf8'), 'readme'));
  const index = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const siteCss = index.slice(index.indexOf('<style>') + 7, index.indexOf('</style>'));
  for (const p of EDITION_PAGES) fs.writeFileSync(path.join(SITE, p.file), wrapPage(p, p.body(), siteCss));
  for (const p of PAGES) fs.writeFileSync(path.join(SITE, p.file), wrapPage(p, taskBody(p), siteCss));
  for (const p of [HELP_PAGE, ABOUT_PAGE]) fs.writeFileSync(path.join(SITE, p.file), wrapPage(p, p.body(), siteCss));
  for (const r of REDIRECTS) fs.writeFileSync(path.join(SITE, r.file), redirectPage(r, siteCss));
  fs.writeFileSync(path.join(SITE, SONGS_PAGE.file), wrapPage(SONGS_PAGE, SONGS_PAGE.body(), siteCss));
  fs.writeFileSync(path.join(SITE, PHONE_PAGE.file), wrapPage(PHONE_PAGE, PHONE_PAGE.body(), siteCss));
  fs.writeFileSync(path.join(SITE, INSTRUMENTS_PAGE.file), wrapPage(INSTRUMENTS_PAGE, INSTRUMENTS_PAGE.body(), siteCss));
  fs.writeFileSync(path.join(SITE, FEATURES_PAGE.file), wrapPage(FEATURES_PAGE, FEATURES_PAGE.body(), siteCss));
  fs.writeFileSync(path.join(SITE, DROPBOX_PAGE.file), wrapPage(DROPBOX_PAGE, DROPBOX_PAGE.body(), siteCss));
  fs.writeFileSync(path.join(SITE, GALLERY_PAGE.file), wrapPage(GALLERY_PAGE, GALLERY_PAGE.body(), siteCss));
  for (const p of PRACTICE_GUIDE_PAGES) fs.writeFileSync(path.join(SITE, p.file), wrapPage(p, p.body(), siteCss));
  const practiceBody = PRACTICE_PAGE.body();   // (sets its description and structured data)
  fs.mkdirSync(path.join(SITE, PRACTICE_PAGE.dir), { recursive: true });
  fs.writeFileSync(path.join(SITE, PRACTICE_PAGE.file), wrapPage(PRACTICE_PAGE, practiceBody, siteCss));
  for (const file of gallerySheets()) {
    const sheet = path.join(SITE, file);
    writeIfChanged(sheet, galleryNavigation(fs.readFileSync(sheet, 'utf8'), siteCss));
  }
  fs.writeFileSync(path.join(SITE, 'sitemap.xml'), sitemap());
  return [...PAGES.map((p) => p.file), HELP_PAGE.file, ABOUT_PAGE.file, ...REDIRECTS.map((r) => r.file), SONGS_PAGE.file, PHONE_PAGE.file, INSTRUMENTS_PAGE.file, FEATURES_PAGE.file, DROPBOX_PAGE.file, GALLERY_PAGE.file, ...PRACTICE_GUIDE_PAGES.map((p) => p.file), PRACTICE_PAGE.file, 'sitemap.xml'];
}

/** A gallery song's web page (sheet.html, as the app exports it) with a title, a description and
 *  its address, for search engines (Bing's Site Scan asks for them). Done once: running it again
 *  changes nothing. */
function galleryPageHead(html, title, slug) {
  if (/<meta name="description"/.test(html)) return html;
  const head = `<title>${esc(title)}: ukulele chord sheet · ChordMusic gallery</title>\n`
    + `    <meta name="description" content="${esc(title)}, a public-domain song, as a ukulele chord sheet web page made by ChordMusic: the chords above the words, the chord shapes and the strum.">\n`
    + `    <link rel="canonical" href="${SITE_URL}gallery/${esc(slug)}/sheet.html">`;
  return html.replace(/<title>[^<]*<\/title>/, () => head);
}

/** Give the gallery's exported chord sheets the same way back to the site. */
function galleryNavigation(html, siteCss) {
  const nav = siteCss.slice(siteCss.indexOf('/* The top of every page */'), siteCss.indexOf('/* Buttons */'));
  const head = `<!-- site-navigation:style -->
<style>
${nav}
header.top { --bg: var(--bg-color, #fff); --ink: var(--text-color, #111); --teal-ink: #2155b5; --line: #becaca; font: 16px/1.6 system-ui, sans-serif; }
.top .wrap { width: min(1000px, 100% - 32px); margin-inline: auto; }
@media print { .sheet-summary { display: none; } }
</style>
<!-- /site-navigation:style -->`;
  const header = `<!-- site-navigation:header -->
${siteHeader('', '../../')}
<!-- /site-navigation:header -->`;
  const summary = '<p class="sheet-summary">An example chord sheet from ChordMusic, with chord shapes and strumming. <a href="../../gallery.html">See more examples</a>.</p>';
  if (!/<meta name="viewport"/i.test(html)) html = html.replace(/<\/head>/i, '<meta name="viewport" content="width=device-width, initial-scale=1">\n</head>');
  html = html.includes('<!-- site-navigation:style -->')
    ? html.replace(/<!-- site-navigation:style -->[\s\S]*?<!-- \/site-navigation:style -->/, () => head)
    : html.replace(/<\/head>/i, () => head + '\n</head>');
  html = html.includes('<!-- site-navigation:header -->')
    ? html.replace(/<!-- site-navigation:header -->[\s\S]*?<!-- \/site-navigation:header -->/, () => header)
    : html.replace(/<body[^>]*>/i, (body) => body + '\n' + header + '\n');
  return html.includes('class="sheet-summary"') ? html : html.replace(/<\/h1>/i, (end) => end + summary);
}

/** sitemap.xml: every page of the website, for search engines (submit it in Google Search Console and
 *  Bing Webmaster Tools; the host's robots.txt isn't ours, so it can't point to it) */
function gallerySheets() {
  try {
    return JSON.parse(fs.readFileSync(path.join(SITE, 'gallery', 'gallery.json'), 'utf8'))
      .map((g) => `gallery/${g.slug}/sheet.html`).filter((f) => fs.existsSync(path.join(SITE, f)));
  } catch (_e) { return []; }
}
function sitemap() {
  const docs = ['guide.html', 'chordpro.html', 'changes.html', 'how-learn-works.html', 'user-guide.html', 'user-guide-phone.html'];
  const sheets = gallerySheets();
  const paths = ['', PRACTICE_PAGE.path, 'app/', ...EDITION_PAGES.map((p) => p.file), ...PAGES.map((p) => p.file), HELP_PAGE.file, ABOUT_PAGE.file, SONGS_PAGE.file, PHONE_PAGE.file, INSTRUMENTS_PAGE.file, FEATURES_PAGE.file, DROPBOX_PAGE.file, GALLERY_PAGE.file, ...PRACTICE_GUIDE_PAGES.map((p) => p.file), ...docs, ...sheets];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((x) => `  <url><loc>${SITE_URL}${x}</loc></url>`).join('\n')}
</urlset>
`;
}

module.exports = { TOPICS, HELP_PAGE, ABOUT_PAGE, REDIRECTS, FOOTER_LINKS, MORE_NAV, footerLinks, EDITION_PAGES, BEGINNER_COURSE, build, wrapPage, withFeatures, galleryPageHead, PRACTICE_PAGE, PRACTICE_GUIDE_PAGE, PRACTICE_GUIDE_PAGES, sitemap, SITE_URL, PAGES, SONGS_PAGE, PHONE_PAGE, INSTRUMENTS_PAGE, FEATURES_PAGE, DROPBOX_PAGE, GALLERY_PAGE, NAV, siteHeader, siteFooter, onThisPage, PAGE_CSS };
if (require.main === module) console.log('pages:', build().join(', '));
