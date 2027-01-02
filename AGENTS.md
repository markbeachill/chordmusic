# Instructions for AI assistants

This is the one set of instructions for AI coding assistants (Claude, Codex, Copilot and others) building ChordMusic: the rules, how to build and check, how screens are designed, which file to change, and how work is handed over. Read it all before changing anything. ChordMusic grew out of ukemusic: the code still says `ukemusic` in places, such as `window.ukemusic`, and those names stay.

**If another document disagrees with this one, this one is right.** Correct the other one, or point it here. The detail behind it:

| For | Read |
|---|---|
| How to run each task, what it needs and how long it takes | `docs/how-to/maintenance-tasks.md` |
| How practice settings and instruments are kept | `docs/explanation/practice-settings-plan.md` |
| How a screen works, in the players' words | `docs/user-guide.md`, `docs/user-guide-phone.md` |
| Why something is the way it is | `HANDOVER.md` section 15 (a row a version) and `CHANGELOG.md` |

The other reviews and plans in `docs/` record what was thought at the time. Use them for background, not as instructions.

ChordMusic is one program in two forms:

- **The desktop app** (Electron): `main.js` (the main process: files, settings, menus, PDFs; the right-click menu is `src/context-menu.js`) and `index.html` (the whole window: markup, CSS and script in one large file).
- **The web player** (phones, tablets, any browser): `web/app.html`, built with the shared code in `src/` into `web/out/` by `npm run build:web`.

Most of the music logic lives in `src/` as plain functions, used by both. Change it there once, not separately in each app.

## The rules

1. **No copyrighted songs or lyrics.** Don't write or paste the words of songs under copyright into the code, the tests, the docs or the website. Use the public-domain songs (`public domain songs/Public Domain Songs/`) or words made up for the purpose. `mysongs/` is the owner's own songs: never commit it or quote from it.
2. **Don't overwrite the owner's own files**: `src/sounds/` (recorded samples), `public domain songs/Public Domain Songs/Amazing Grace/notes.txt` and `site/img/session.webp`.
3. **Change the desktop app and the web player together** when a feature is in both. If you change one only, say why.
4. **My Practice (called Free Practice before 5.3) is shared, word for word.** The practice markup, CSS and script are in `index.html` and in `web/pr_markup.html`, `web/pr_css.css` and `web/pr_js.js`. Edit the web fragments, then run `node tools/sync-practice.js --from-web` to copy them into `index.html`. That replaces everything between the practice markers in `index.html`, so **don't put anything else inside the practice block**: desktop-only CSS put there was lost in 4.50. Run `node tools/sync-practice.js` to check the two agree (the tests do too).
5. **Karaoke is shared too (4.74), the other way round.** Edit karaoke in `index.html` (its JS from `// ── Karaoke view` to `async function toggleSongPlayback`, its CSS from `.karaoke {` to `.capo-choices {`, its markup `<div id="karaoke">`), then run `node tools/sync-karaoke.js --write` to copy it into `web/k_js.js`, `web/k_css.css` and `web/k_markup.html`. Never edit those three by hand. A desktop-only feature in karaoke must work without its helpers on the web (as trouble spots do, behind `karaokeTroubleSpots`); the web supplies the rest (`showToast`, `learnKey`) in `web/app.html`. The tests and `web/make.js` check the copies match.
6. **The simple view (4.78).** A new control (a ribbon group, a button, a settings section, a web player control) belongs to a row of `src/feature-levels.js`: give it `data-feature="id"` (a setting: also `data-feature-grey`), and add a row if none fits, with its level ('simple' for a beginner, 'all' otherwise). test/v478 checks every ribbon group and every row.
7. **Every version:** a change to the app is a new version (a change only to the website's words, the docs or the tools needs none). Raise `"version"` in `package.json` (and both places in `package-lock.json`), add a section to `CHANGELOG.md` (a test fails without one) whose heading is the version and a headline, `## v4.99.6 · Practise a song: a Free Practice plan made from the song`, or `## v4.99.2 · Minor updates: fixes and small changes` when it's only fixes and small changes (the website's What's new page shows the headlines, the minor ones greyed). Put the date on its own italic line immediately after the heading, for example `*6 Dec 2026*`. Add a row to the table in `HANDOVER.md` (and change its `**Version:**` line), add `test/vNNN.test.js` for what changed and list it in the `test` script in `package.json`.
8. **Run `npm test` before finishing.** All tests must pass. If you changed the website (`site/`, `web/pages.js`, `web/docs.js`, the web player's page), also run `npm run site-check` (it builds the web player and the site first): GitHub runs the same check before publishing and won't update the site if a page fails (titles 25–70 characters, descriptions 50–160, a canonical address, one h1, alt text, working links, every page in the sitemap).
9. **Tests must pass on Windows too.** Windows checks files out with `\r\n` line endings, so a test that compares a file's text reads it with `.replace(/\r\n/g, '\n')`. The Tests workflow runs on Windows and Linux; the installers are built only when a release is made, so a Windows-only failure there stops the release (it happened to v4.67.0). To check here: clone with `git -c core.autocrlf=true clone` and run `npm test` in the clone.
10. **Plain words for users.** Labels, help and changelog entries are written for guitar and ukulele players, not programmers: say what it does and where to find it.
11. **A song's own settings live in its text.** Tempo, time and strum are lines in the song (`{tempo: 84}`, `{time: 3/4}`, its first strum line), not in `song.ini`, which keeps only the app's own data. A control changes the line in the song.
12. **Practice settings follow the exercise and the instrument**, not the way the exercise was opened; a song's own chords and tempo stay with the song. `docs/explanation/practice-settings-plan.md` has the rules.

## Building and checking

Once: `npm install`. For the web player: `npm install --no-save --prefix web esbuild@0.24.0`. For anything that opens a browser: `npm install --no-save playwright pdfjs-dist@4.10.38`, then `npx playwright install chromium`.

| You changed | Run |
|---|---|
| Anything | `npm test` |
| The web player, My Practice, or `src/` code the web uses | `npm run build:web`, then try it |
| The website, or the web player's page | `npm run site-check` |
| A My Practice screen | `node tools/sync-practice.js --from-web`, `npm run build:web`, `npm run practice-fit`, `npm run practice-steady` |
| Karaoke | `node tools/sync-karaoke.js --write` |
| What any screen looks like | `npm run ui-review` (or just that part), and retake the website's pictures that show it |
| A My Practice picture on the website | `npm run practice-pictures` (only the guide's: `-- guide`, or `-- guide island`) |
| A sound detector | `node sound-tests/runner.js sound001` (`sound-tests/README.md`) |

**Tests.** `npm test` runs every file listed in the `test` script. A new version's changes go in `test/vNNN.test.js`. Most of `src/` is pure functions: test them directly. For `index.html` and `web/app.html`, tests read the file and check the markup or settings are there (see `test/v452.test.js`). Code sent to an audio worklet with `toString()` must be self-contained, because the web build renames outer names; test the worklet's source on its own.

**Look at it too.** Open the screen at a PC size and a phone size and use real clicks: a script that clicks by code also "clicks" hidden buttons.

## Designing a screen

### The checklist

The owner's checklist for every screen in the app and the songbook site. When you use it, say which points apply.

*Structure*

1. **Fixed sections, not a free flow.** Each area keeps its size; a change of state alters words and colours only, so nothing jumps.
2. **Related things line up**: the fretboard and the tab share their string rows; what was heard sits under the stroke it belongs to.
3. **Main thing first**, extras later.
4. **Draw it, then check the build against the drawing** before calling it done. For a new layout, show the owner the drawing before building.

*How it works*

5. **One clear flow**, no overlapping modes.
6. **Time to look ahead**: a get-ready bar; the next chord shows a bar early.
7. **Patterns must be real teaching patterns**, not what a loop in the code produced.
8. **Feedback moves with every note or answer**, misses too.
9. **Keep waits short**: a one-bar demo, an 8-click timing check.
10. **Move old saved settings onto new defaults**, so a fix isn't hidden (`SETTINGS_V` in `web/pr_js.js`).
11. **A simulation isn't proof.** Anything the microphone hears needs a try on a real instrument: ask for one, and say it hasn't been done.

### An exercise's screen: four sections

Every My Practice exercise uses these, top to bottom. Start a new kind of exercise from them, not from a layout of its own.

| Section | Strumming and chord changes | Picking, scales, call and response | Listening (Ear training) |
|---|---|---|---|
| **1. Whose turn and where you are** | the band (my turn, your turn, get ready), then the chords as a strip | the same | the question or the answer, the score so far, and the bars |
| **2. The shapes** | the chord now and next | the fretboard: the dot, the finger, the arrow | the shapes of what you heard, once you've answered |
| **3. When to play**, beside 2 | the strum boxes, with what was heard under them | the tab, with what was heard under it | the answers, Hear it again, Next |
| **4. How it went** | a word on the last bar, the score, a tip | the same | a word on the answer, a tip, a box a question |

- **On a PC, use the width.** Sections 2 and 3 sit side by side; don't leave a phone-width column in the middle. What you need while playing fits without scrolling at 1280×720 (`npm run practice-fit`).
- **On a phone** the settings are behind ⚙, and the tempo and Start stay at the foot. A button needed while playing can't be only in the settings, which are closed there.
- **Every part keeps its room from opening the exercise to Stop**, rather than appearing on Start. `npm run practice-steady` lists what jumps or spills over: don't add to that list.
- **In the code** the aim and the microphone come first, then section 1 is `.pr-area-top`, 2 is `.pr-area-pic`, 3 and 4 are in `.pr-area-panel` (picking's tab is beside the board, in `.pr-fret-row`), and the tips are last. Put a new part in one of these areas. Strumming, chord changes, the drill and the blues share `STRUM4`; picking is `.pr-picking`.
- **The run:** the app plays one **Listen** bar, not counted, then every round is the player's. Don't play the app's part again in the middle.
- **Settings, in this order** in every exercise: its own choices, Sound, Speed, More for this exercise, Reset, My setup.
- **Listening** (5.74.0) is a grid of its own inside `.pr-area-pic` (`.pr-quiz`), with the four sections on screens 1180px and wider; narrower ones and phones keep one column, without the shapes of a whole line, the word and the named boxes.
- **Noodling and the metronome** (5.75.0) have it from 1180px wide: `.pr-solo-top` is section 1 and `#prSoloSay` section 4, filled by `prSoloNoodle` and `prSoloMetro`. Narrower screens and phones keep one column.

### Controls and dialogs

- **On a touch screen** buttons, lists and tabs are at least 44 × 44, and words to read are at least 13px (the small marks inside the tab and the strum boxes can be less).
- **The simple view:** decide whether a beginner sees a new control (rule 6).
- **The desktop ribbon** has its own layout rules: the comment `4.53: the ribbon's layout` in `index.html`.
- **Dialogs:** heading first. One that only shows something ends with Close; one that changes something, with Cancel and a button named for what it does. Use the app's own dialogs, not `confirm()`. Ribbon buttons have no "…"; menu items and ordinary buttons that ask something first do.
- **AI features** belong to writing and editing a song (the AI Helper tab), not to Export. Don't say "check by ear" there: people read it as the AI listening.
- **Help** opens by itself only the first time My Practice, or a kind of exercise, is opened, and never in the middle of a plan. A help slide is one idea that fits without scrolling.

### After changing a screen

The **UI review** (`tools/ui-review/`) takes a picture of every screen of the desktop app and of the web player on an iPad and an iPhone, so the interface can be reviewed and compared. After changing a screen:

- if the change is to a screen already in the review, run it again: `npm run ui-review` (or just that app and section: `npm run ui-review -- desktop L`);
- for a new screen, add a step that opens it to `tools/ui-review/desktop.js` and/or `tools/ui-review/web.js`, give it an id and a name in `tools/ui-review/catalog.json`, and use the same id in each app that has it.

`tools/ui-review/README.md` says how.

When a screen the website or the user guide shows has changed, retake its picture and check the words still match.

## Where each kind of change goes

| To change… | Change this | And also |
|---|---|---|
| How songs are written (the song format, shorthand) | `src/parser.js` (text → IR nodes), `src/song-syntax.js` (shorthand), `src/chord-names.js` | `WRITING.md` (the guide, shown in the app and on the website); `src/ai-prompt.js` if the AI prompt should know it |
| How the chord sheet looks | `src/renderer-html.js`, `src/default-style.css`, style sets in `src/style-sets.js` | Stage formats: `src/stage-formats.js`; Easy to read text (Atkinson Hyperlegible): `src/easy-read.js` (fonts in `src/easy-read-fonts.js`, made by `tools/make-easy-read-fonts.js`); lyrics only: `src/renderer-lyrics.js`; Markdown: `src/renderer-markdown.js` |
| Chord diagrams and chord shapes | `src/diagram-svg.js`, `src/chord-library.js`, `src/chords.json`, `src/shapes.js` | Instruments: `src/instruments.js` (see `INSTRUMENTS.md`) |
| Strum patterns and strum boxes | `src/strums.js` (the library), `src/strum-box.js` (how they look) | |
| Tab | `src/tab.js` | `TABLATURE.md` |
| The tune (melody) and notation | `src/melody.js`, `src/notation-svg.js`, `src/music-glyphs.js` | |
| Key, transposing, capo | `src/keys.js`, `src/transpose.js`, `src/rekey.js`, `src/capo.js`, `src/versions.js` | |
| Playback and sound | `src/playback-schedule.js` (what plays when), `src/playback-audio.js` (the sound) | Samples in `src/sounds/` belong to the owner |
| Karaoke | `src/karaoke.js` (timing) | The screen: `index.html` (the source), then `node tools/sync-karaoke.js --write` copies it to `web/k_js.js`, `k_css.css`, `k_markup.html` (rule 5) |
| Learn (from memory, quiz, changes, learn sheet) | `src/learn.js`, `src/progressions.js` (chord patterns, keys, key changes) | Desktop Learn tab and dialogs in `index.html`; the web's Learn dialog in `web/app.html`; how it works: `docs/explanation/` |
| Picking and the pick sheet | `src/picking.js`, `src/pick-sheet.js`, `src/pick-song.js` | |
| My Practice (Free Practice before 5.3) | `src/practice-catalog.js` (exercises), `src/training.js`, `src/finger-exercises.js`, `src/note-exercises.js`, `src/practice-progress.js`, `src/practice-help.js` (the words and the slides), `src/practice-plan.js` (the colours, Getting started, My routine: the first list, the run, suggestions, history by day and trends), `src/practice-pictures.js` (every drawing: cards, slides, hands), `src/key-charts.js` (Chords by key sheet and the keys per instrument); per-instrument starting chords: `exerciseFor()` in practice-catalog.js | The screens: `web/pr_*` then `tools/sync-practice.js --from-web` (rule 4) |
| What the microphone hears | `src/chord-ear.js` (chords), `src/strum-ear.js` (strums), `src/pick-ear.js` (picked notes) | Measure a change with the recordings in `sound-tests/`; point 11 of the checklist |
| Ear training | `src/ear-quiz.js` (the questions), `src/ear-patterns.js` (the chord patterns and their little songs) | |
| ChordPro import and export | `src/chordpro.js`, `src/chordpro-import.js`, `src/chordpro-fields.js` | `CHORDPRO.md` |
| Pasting chord sheets from websites | `src/chord-sheet.js` | |
| The songs folder, libraries, setlists | `src/song-library.js`, `src/libraries.js`, `src/setlists.js`, `src/zip.js`; a setlist's file format, and its Dropbox sync plan, shared with the web player: `src/setlist-text.js` | File access is in `main.js`; the web player's setlists (on the device, and synced with Dropbox) are in `web/app.html` (`syncSetlists`) |
| Settings: their defaults and how they're kept | `main.js` (`DEFAULT_CONFIG`, reading and writing `config.ini`), the default config in `index.html`, song settings in `src/song-library.js` | The Settings panel is in `index.html` |
| Exports and PDFs | `main.js` (printing to PDF), `index.html` (the Export dialog), `src/exports-map.js` | |
| The Session (group) screen | `src/session-view.js`, `src/session-fit.js`, `src/session-screen.js` | Desktop: `session.html`; web: `web/app.html` |
| The AI Helper | `src/ai-helper.js` (what a song lacks), `src/ai-bundle.js` (the zip), `src/ai-review.js` (Bring back) | |
| The AI prompts (their wording) | `src/ai-prompts/*.txt` (plain text; read by `src/ai-prompt.js`; see its README) | Keep the lines the apps fill in; the website shows them on songs.html |
| The web player's own screens | `web/app.html` | Shared helpers in `src/song-ui.js`; songs from files: `src/song-files.js`; Dropbox: `src/cloud-sync.js`; offline copy: `web/sw-template.js` |
| The desktop ribbon (its tabs and tools) | `index.html`: keep to the layout rules in the comment `4.53: the ribbon's layout` (groups of large buttons or two-row columns, a label only when a group has more than one setting, groups fold rather than wrap); `test/ribbon-layout.test.js` checks them | Run `npm run ui-review -- desktop` and look at every tab, also in a narrow window |
| Anything only in the desktop window | `index.html` (find the feature's ids: buttons are `id="…Button"`, dialogs `<dialog id="…Dialog">`) | Exposing `src/` code to the window: `src/preload.js` |
| The My Practice guide on the website (what to practise for your songs; a page for each kind, with what each exercise is for, its steps and a numbered picture) | `web/practice-guide.js` (the words), `PRACTICE_GUIDE_PAGES` in `web/pages.js` | A new or changed exercise: its words there, then `npm run practice-pictures -- guide <its id>`, which also makes the PDF again (`site/practice-guide.pdf`, which the app gives too). Only words changed: `npm run practice-guide-pdf` |
| The website | Home page: `site/index.html`; other pages: `web/pages.js` (organised by what a visitor came to do: `NAV`, `MORE_NAV` and `FOOTER_LINKS`; journey pages `PAGES`: Practise a song, Print a song, Play with others, made from the `TOPICS` pieces; Make a sheet playable is `SONGS_PAGE`; the home page's paste box hands the sheet to the web player (`app/#paste`); `HELP_PAGE`, `ABOUT_PAGE`; `REDIRECTS` for old addresses); the download buttons take the newest release that has each file, in the page's script and, as the site is published, `tools/site-downloads.js`; the previous website `site/old/` is a frozen copy (made once by `tools/old-site.js`; don't edit it or rebuild it); pages made from the docs: `web/docs.js`; the features table (Features page, home page, README, JSON-LD): `web/features.js`; gallery files: `site/gallery/` | Pictures in `site/img/` (not `session.webp`); built and published by `.github/workflows/web.yml` |
| The website's pictures and gallery files | `npm run site-pictures` (`tools/site-pictures.js`): retakes every picture in `site/img` (not `session.webp`) and the gallery (`site/gallery`) from the app as it is; each scene is described in the script | Run it after a change that shows on the website's pictures (a new look, a renamed button), then look at `git diff`; needs `npm install --no-save playwright pdfjs-dist@4.10.38` and `npx playwright install chromium` once |
| Search engines and AI assistants (what the site says about itself) | My Practice page `practice/` and `sitemap.xml`: `web/pages.js` (`PRACTICE_PAGE`, made from `src/practice-catalog.js`; `PRACTICE_GUIDE_PAGE`, `practice-guide.html`, and the guide's other pages: `web/practice-guide.js`); home page title, description and JSON-LD: `site/index.html`; the web player's title, description and `<noscript>`: `web/build.js` | Only claims checked against the code (`docs/discoverability-audit.md`); keep the JSON-LD matching what the page says; `test/discoverability.test.js`; owner steps in `docs/discoverability-checklist.md` |
| Installers and releases | `package.json` (`build`), `.github/workflows/release.yml` | |
| Updates to Electron and other packages | They merge and release themselves: `.github/automatic-updates.md` | Read it before changing a version, a workflow or `test:desktop` |

## The website's style

The website (`site/`, made by `web/pages.js` and `web/docs.js`) is a manual and a download page, so it looks like one: functional, not decorative. `npm run site-check` fails a page that breaks the first four rules.

- **Four text sizes:** 28px (the page's heading), 20px (headings in it), 16px (everything else) and 14px (captions, notes, the footer). Nothing that grows with the window (`clamp()`, `vw`).
- **The system font** (`system-ui`, and `ui-monospace` for song text and code); no web fonts.
- **No decoration:** no shadows, gradients, small capital labels above headings, icon tiles, tinted cards or hover lifts. Lines and space separate things.
- **No `<p class="eyebrow">`**, no `f-card`, no `door`.
- **Colour means something:** the teal for links and buttons; a section's colour for its heading or a thin rule; the red for chords. Light and dark both.
- **One column** of text about 70 characters wide; pictures may be wider. A section is a heading, a short paragraph or list, then a picture with a one-line caption.
- **Nothing hidden:** no drop-downs or folded sections for the main content (the phone menu is the one exception); a page that asks search engines to leave it out (`<meta name="robots" content="noindex">`: the redirects and `old/`) stays out of the sitemap.
- **Plain words:** headings say what the section is ("Reading at a gig"), not a slogan. Say what the app does and where to press, as the user guide does.

The **user guide** (`docs/user-guide.md`, the page `user-guide.html`) uses the website's pictures (`site/img/`): `npm run site-pictures`, `npm run practice-pictures` for My Practice, and `npm run guide-pictures` for those from the UI review.

## The names we use

One name for each thing, in both apps, the menu, the guide and the website (4.82; `test/v482.test.js` keeps the retired ones out, and checks that every "Tab → Button" in the app and the guide is a real button).

| The thing | We call it | Not |
|---|---|---|
| The whole song on one screen for a group | Session screen | Group screen |
| Songs to read yourself, a page at a time (iPad on a stand) | Music stand | Songbook (that's the PDF of a setlist), page turner, reading view |
| The pictures of chords | Chord diagrams (karaoke's button: Diagrams) | Shapes |
| One way of fingering a chord | A chord shape (Write → Chord shapes) | |
| How chords sit with the words | Layout | Sheet |
| Back to the beginning | Restart | From the start |
| The big copy for a gig | Stage copy | Stage chord sheet |
| Beats in a bar | Time | Time signature |
| Save under another name | Save as new | Save new, Save as new song |
| Older saves of a song | Earlier versions | Versions |
| Bring a sheet in from the web | Paste from a website | Paste from web, Paste a chord sheet |
| Chords above the words, moved into them | Tidy chords | Tidy chords above words |
| Showing the words and chords to change them (a song opens as the sheet) | Edit words & chords; Done goes back | Edit mode, Edit lyrics, the editor (in the app's words) |
| The home screen's two tabs; the songs shown as cards or rows | Songs, My Practice; Tiles, List | Library tab, Practice tab; Cards, Grid |
| The guide to what you can type in a song (WRITING.md, guide.html, F1 in the app) | How to write songs (the button: How to write) | the song guide, the writing guide |
| How to use the app (docs/user-guide.md, docs/user-guide-phone.md) | the user guide; the guide for phones and tablets | the manual, the help |
| Files out of the desktop app | Export | |
| Files out of the web player | Download | |

## Handing work over

- **Branch and pull request.** Work on a branch and open a pull request into `main`. The owner merges, tags and publishes releases himself: don't push to `main`, merge, tag or release unless he asks.
- **If an earlier pull request is still open**, build on its branch, but still open yours into `main`, and say that it contains the earlier one and that merging yours alone is enough. Stacked pull requests merged one by one have left work out of `main` more than once.
- **In the owner's own folder**, look at `git status` first: he edits there without committing. Never overwrite, stash or clear his changes without asking. Commit files by name, never `git add -A` (his own songs are in there), and leave no git bundles or scratch files behind.
- **Say** in plain words what changed, what you tested, which checklist points applied, what you didn't test (a real instrument, the desktop app by hand), and anything he has to do.
- **Releases:** the steps are in `docs/how-to/maintenance-tasks.md`, "Making a release".
- **Package updates** merge and release by themselves once the tests pass (`.github/automatic-updates.md`). That covers package updates only; everything else still waits for the owner. Leave them to Dependabot unless asked, never test for a package's exact version (test for the lowest that works), and never skip or loosen a test to let one through.

## Keeping these instructions right

When the owner decides something that should hold from now on, or a change makes a line here untrue, change this file in the same pull request. Say each rule once, here; other documents point to it. Keep the file under 32 KB, as some assistants stop reading there: put long detail in `docs/` and link it. `test/agents.test.js` checks the size, and that the files and commands named here exist.
