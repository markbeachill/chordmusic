# Using AI in ChordMusic

*A handover for another project. Written 12 December 2026 from the ChordMusic code at `main` 038631d (version 5.67.0, github.com/markbeachill/chordmusic).*

This explains one way for an app to work with AI, and how ChordMusic does it. You don't need to know anything about ChordMusic or music to follow it. Section 1 is the pattern in general. Sections 2 to 8 are how ChordMusic does it, with file names so you can read the code. Section 9 is what we learned, and section 10 is a checklist for reusing it. Section 11 explains how editing a song sheet works (the editor, the libraries, and how one codebase runs both in Electron and as a web app), because the AI's answer lands in that editor.

**How this was checked.** Everything about what the code does was read from the source files named in each section. Where something is my reading of *why* it was built that way (the code and docs don't always say), it's marked **(inferred)**.

---

## Summary

ChordMusic never calls an AI itself. There is no API key, no server and no account. Instead:

1. **The app writes the prompt.** It looks at the user's document, works out what's missing, and builds a complete prompt with the document inside it (or as a zip of files to attach).
2. **The user takes it to their own AI chat** (Claude, ChatGPT, Gemini…) by copy and paste, and has the conversation there.
3. **The user brings the answer back.** They paste the reply, or pick the files the chat gave them.
4. **The app checks the answer before using it.** It compares the reply with the document as it is now, using its own engine, shows what would change and flags anything suspicious (words changed, a key change, lost notes). Nothing changes until the user ticks what to use.

In short: the app is responsible for the **prompt** and the **check**, the AI does the **thinking**, and the person **decides** at each end.

---

## 1. The pattern in general

### 1.1 The shape

```
 ┌──────────── the app ────────────┐        ┌──── the user's own AI chat ────┐
 │ 1. Look at the document          │        │                                │
 │ 2. Build the prompt + document   │──copy─▶│ 3. AI works; user can talk to  │
 │                                  │        │    it, approve a table, etc.   │
 │ 5. Parse the reply (any form)    │◀─paste─│ 4. Reply: text, files or an    │
 │ 6. Check it with the app's own   │        │    edit list                   │
 │    rules; show the differences   │        └────────────────────────────────┘
 │ 7. User ticks what to use        │
 └──────────────────────────────────┘
```

### 1.2 Why build it this way

| Reason | What it means in practice |
|---|---|
| **No keys, no cost, no backend** | The app ships with no API key and runs no server. Users pay nothing extra and the developer pays nothing per use **(inferred: it fits the project's "free, no account, no adverts" stance stated in README.md and the website)**. |
| **Privacy** | The app sends nothing anywhere. The user sees the whole prompt and chooses which chat gets it. The only network link in the AI feature is an "Open an AI chat" link to `https://claude.ai/new` (`AI_CHAT_URL` in `src/ai-prompt.js`). A search of the code finds no AI API endpoints. |
| **Use the AI the user already has** | Any chat works, and better models help without an app update. Chats that can browse or read files can check sources; the prompt asks for evidence when it can get it. |
| **A person in the loop** | The user can hold a conversation: answer the AI's questions, approve a table of changes, ask follow-ups. A one-shot API call can't do that as naturally. |
| **The app is the judge, not the AI** | AI replies can be confidently wrong. The app has a real engine (its playback code) that can measure the result. Checking with that engine catches problems the AI can't see. |
| **Works offline and on the web** | The prompt building and checking are pure functions, so the desktop app and the browser version share them with no extra infrastructure. |

The costs: it's more steps for the user (copy, switch app, paste, copy back), you can't control which model or settings they use, and replies come back in many shapes. Most of the work in ChordMusic went into making the return trip tolerant (section 6).

---

## 2. What ChordMusic is (just enough context)

ChordMusic is a free desktop app (Electron) and web player for guitar and ukulele players. A song is a plain-text chord sheet in the app's own format, which the app can play back, show as karaoke and help you practise.

The problem the AI solves: chord sheets from the internet usually say **which chord** and roughly **where**, but not **how long** each chord lasts, the **strum**, the **tempo** or the **time signature**. The app needs those to play the song properly. (The project calls this "the chord sheet gap": `docs/explanation/the-chord-sheet-gap.md`, `docs/explanation/fixing-a-chord-sheet.md`.)

A song looks like this. Settings are lines at the top, chords are in square brackets before the syllable, and lengths are optional marks:

```
--START MUSIC--
{tempo: 96}
{time: 3/4}
{D-DU-UDU}
[[Verse 1]]
[C]Oh my [G7 x2]darling, [Em:2]oh my [F]darling
--END MUSIC--
```

A song is a **folder of files**: the chart (`Title-song.txt`), `song.ini` (other settings: key, capo, credits), `notes.txt` (the user's notes) and `learn/practice-plan.txt` (a practice plan the app can run).

---

## 3. Where the AI features are

| Where | What it has | Code |
|---|---|---|
| **Desktop: the song's AI Helper tab** (also a ribbon button, Write → AI Helper) | What the song is missing; choose the job; copy the prompt, or save a zip and copy its prompt; open an AI chat; Bring back the answer; "Tidy a difficult sheet" | `index.html`: `#tabAiHelper`, `#aiHelperPane`, handlers around `aiHelperChoice()`, `aiHelperSong()`, `openAiReview()` |
| **Desktop: the Bring back dialog** | Choose files or paste the reply; see the checks; tick what to use | `index.html`: `#aiReviewDialog`; logic in `src/ai-review.js` |
| **Web player: Edit → Help from an AI chat** | The same, as buttons: "Copy: fill in what's missing", "Copy: full review", "Copy: let the chat ask", the zip, Bring back, Tidy a sheet | `web/app.html` (`details.ai-help`) |

The shared logic is all in `src/` as pure functions (no file system, no DOM), so both apps and the tests use the same code:

| File | Job |
|---|---|
| `src/ai-prompts/ai-practice.txt` | The main prompt (plain text, editable by a non-programmer) |
| `src/ai-prompts/ai-convert.txt` | The small "tidy a sheet" prompt |
| `src/ai-prompts/README.md` | Which lines in the prompts the app fills in, so editors don't break them |
| `src/ai-prompt.js` | Reads the prompt files and fills in the song, the instrument and the user's choice |
| `src/ai-helper.js` | `missing(text)`: what the song lacks (strum, tempo, time, chord lengths) |
| `src/ai-bundle.js` | Builds the outgoing package: one block of text, or a zip plus a prompt for the zip |
| `src/ai-review.js` | Bring back: parses replies, applies edit lists, compares, shows the report, merges |

---

## 4. The flow, step by step

### Step 1. The app works out what's missing

`src/ai-helper.js` `missing(text)` reads the song and returns which of four things it lacks:

- **strum**: no strum pattern anywhere
- **tempo**: no `{tempo: N}` line
- **time**: no `{time: 3/4}` and no time in front of the first strum
- **lengths**: it has chords but not one written length (so every chord would default to one bar)

The AI Helper tab lists these, and they go into the prompt as words ("This song has no strum, tempo or chord lengths yet"). Doing this in code, not asking the AI, means the prompt is specific and the user sees the gaps before they start.

### Step 2. The user chooses the job

Three choices on the desktop (radio buttons):

| Choice | Sent as | What the AI is told to do |
|---|---|---|
| **Fill in what's missing** (default) | `F` | Add only the missing tempo, time, strum and lengths. Keep everything else, even things it would do differently. No approval table. |
| **Full review** | `A` | Check everything (timing, parts, chords, strums, holds at section changes, tempo, key, capo, typos), then show **one lettered table** of proposed changes and **wait** for approval ("Yes to A and D") before changing anything. |
| **Choose the jobs** | numbers, e.g. `1 2 5 6` | Pick from 1 Format, 2 Timing, 3 Parts, 4 Chords, 5 Strums, 7 Practice notes. **1 (format) and 6 (what you changed or guessed) are always added** by `choiceLine()`. |

The web player also has **"let the chat ask"**: the prompt goes without a choice, so the AI shows the menu and asks the user first.

### Step 3. The app builds the prompt

`src/ai-prompt.js` `practicePrompt({ title, artist, instrument, text, choice, missing })` takes the prompt file and fills in fixed placeholder lines:

- `What I've chosen:` gets the choice (e.g. `F. This song has no strum or tempo yet.`). The prompt says: if this is filled in, don't show the menu, just do it.
- `- Song and artist:` gets the title and artist.
- `- Instrument: ukulele (GCEA)` is replaced with the real instrument.
- `[paste the chord sheet, or the song from the app, here]` gets the song.

`src/ai-bundle.js` then adds context:

- The **current playing setup** (capo, sounding key), and a warning when that's only how this device is set, so the AI keeps the saved settings.
- The song's **other files** under headings (`=== song.ini ===`, `=== notes.txt ===`, `=== learn/practice-plan.txt ===`), with a short explanation of what each is and an instruction to keep them unless asked.

Two ways to send it:

- **One block of text** (`text(song)`): prompt, song and files together. Button: *Copy the prompt with the song*. Works in any chat.
- **A zip plus a separate prompt** (`zip(song)` and `zipPrompt(song)`): for chats that take attachments. The zip holds **only the song's own files**, in the same folder layout the app uses. The prompt is copied separately and lists the files in the zip. (Until 5.7 the prompt was a file inside the zip. It was moved out at the owner's request **(inferred reason: a prompt you paste is read as instructions; a file in an attachment may not be, and keeping the zip as "just the song" means it is also a plain backup the web player can open)**.)

The zip writer is a small, dependency-free "stored" (uncompressed) zip writer in `ai-bundle.js`, so it runs the same in the browser and on the desktop.

### Step 4. The user takes it to their AI chat

The app copies to the clipboard (with a fallback to the browser clipboard) and offers an "Open an AI chat" link. The user pastes, attaches the zip if they made one, and has the conversation. For a full review, this is where they approve rows of the table.

### Step 5. The user brings the answer back

**Bring back the answer…** opens a dialog. The user can either:

- **Choose files**: a zip, or any of the song's files the chat gave back, plus `REVIEW.md` or an edit list `EDITS.txt`; or
- **Paste what the chat wrote**: the whole reply, or just the song, or just an edit list.

### Step 6. The app checks the answer

See section 6. In short: it works out what each returned piece is, applies an edit list if there is one, compares every file with the current one using the app's own parser and playback code, and shows a report with ✓ (fine), ℹ (worth knowing) and ⚠ (look at this) lines and a before/after diff.

### Step 7. The user ticks what to use

Each changed file has a tick box. Files with no ⚠ are ticked by default; files with a ⚠ are not. For an edit list, each lettered row has its own tick box, and the report redraws as rows are ticked or unticked. **Use the ticked files** puts the chosen changes in the editor; the song still needs saving (the status line says so).

---

## 5. Prompt design

The main prompt (`src/ai-prompts/ai-practice.txt`, about 230 lines) is worth reading in full. Its design choices:

**A menu first, unless answered.** "FIRST, ASK ME WHAT TO DO… If 'What I've chosen' below is filled in, that's my answer: don't show the menu, do that." One prompt then serves both the in-app button (choice pre-filled) and a user pasting it by hand (the AI asks).

**Fixed, fillable lines.** The app fills in exact lines, and `src/ai-prompts/README.md` tells anyone editing the prompt which lines to keep word for word. Tests check they're there. That keeps the prompt editable as plain text without breaking the code.

**Protect what the user owns.** "Use only the words in the sheet I paste. Don't add, change, fix or complete any words, and don't fill in words from memory or look them up." This keeps the AI to tidying, and keeps copyrighted lyrics the user hasn't got out of the song (`docs/song-prep-prompt.md`). The same goes for the user's key, chords and arrangement: keep them unless a change is approved.

**Teach the output format inside the prompt.** The prompt contains the app's song format, including how the app *behaves* (for example: "A plain chord fills the bar", "With no {tempo} the song plays at 100", "the app plays everything in the song, so a chord summary at the end would be played too"). The AI needs to know the consequences, not just the syntax.

**Evidence, with labels.** Each change must say what supports it: the sheet, a source, or an inference. The full review labels every row **VERIFIED** (the named source shows it), **INFERRED**, **PROPOSED** (a suggestion, like a strum) or **UNRESOLVED**. "Only claim you checked a source or analysed a recording if you actually inspected the relevant passage."

**Check timing before changing it.** A whole section ("CHECK TIMING BEFORE CHANGING CHORD LENGTHS"): look for a source that gives beats or bars (a score, a chart with bar counts, a recording it can actually analyse), name the version and where; if all it has is a chord sheet, say so and mark timing UNRESOLVED; label any suggested length PROPOSED; give before and after for every change. This was added after a real review went wrong (section 9).

**The app's default is not evidence.** "The sheet itself isn't proof that a chord or a length is right." If a chord has no length, the app fills a bar; the AI must not treat that default as the song's real timing.

**Always say what was changed or guessed.** Item 6 is always included, listing each change or guess with where it is, how sure, and what it rests on. The app tells the user every answer ends with this list, so they know where to listen when they play along. (The label was "Check by ear" until 5.13. Users read that as the AI listening, so it was renamed "What you changed or guessed". The AI can't hear.)

**Approve, then apply.** The full review is two steps: a table, then wait, then make only the approved changes.

**Ask for answers the app can read back.** The answer section asks for: the song in one code block between the start and end markers; notes in a block headed `notes.txt`; a zip in the same layout if the chat can return files; and if it can't return the whole song, an **edit list** (format in section 7). It also says to put tempo, time and strum in the song, not in `song.ini` (the song text is the single source of truth for those).

**A second, deliberately narrow prompt.** `ai-convert.txt` ("Tidy a difficult sheet") only converts a messy sheet (a PDF or scan) into the format: no timing work, keep everything, list what was unclear. Keeping it separate stops a simple job turning into a review.

---

## 6. Bringing the answer back: parsing and checking

This is the part that makes the pattern safe. All of it is in `src/ai-review.js`.

### 6.1 Accept whatever the chat gives

Chats reply in different shapes, so Bring back takes all of them:

- **Files or a zip** (`readPicked`): zips are unpacked with the app's own zip reader.
- **Pasted text** (`fromPaste`): finds fenced code blocks; if the text has `@@ A …` lines it's an edit list; otherwise it takes the block with `--START MUSIC--` as the song (or the text between the markers if there's no block), a block starting `[song]` as `song.ini`, and a notes section. Notes are found by a `notes.txt` code block, or a heading like "Notes", "Practice notes", "Updated notes", "notes.txt", with code blocks masked out so a heading inside the song isn't mistaken for one.
- **Sorting the files** (`gather`): by name. `*-song.txt` (or any `.txt` containing `--START MUSIC--`) is the song; `song.ini`, `notes.txt`, `practice-plan.txt`, `REVIEW.md`, `EDITS.txt` are what they say. The old `ai-prompt.txt`, other `.md` files and anything under `lessons/` are **left out**, and the dialog lists what was left out. A second copy of the same file is left out too, not merged.

### 6.2 Keep what the reply didn't include

- A reply that is only the music (a chat usually returns just the code block) keeps the lines the song had **above and below** the markers (`keepOutside`).
- A `song.ini` that leaves a setting out keeps the current value (the merge only overwrites keys the reply sets).
- Notes lines the AI dropped are **added back at the end** rather than lost, and the report says so.

### 6.3 Check with the app's own engine

`compare(current, back)` checks each returned file against the current one:

| File | Checks |
|---|---|
| **The song** | **Words**: are the words (chords and directions stripped) the same? If not, ⚠ with how many places. **Chords**: same chords in the same order? If four or more chords all move by the same interval, ⚠ "that's a change of key". **Key changes** written in the song: ⚠ if they differ. **Bars**: runs the app's real playback scheduler (`songSlots` from `src/playback-schedule.js`) on before and after, and shows bars in all and **bars per part, before and after**. ℹ when chord marks were only rewritten another way that plays the same (`[Cx3]` → `[C x3]`): "no need for that change". A line-by-line diff. |
| **song.ini** | Setting by setting. ⚠ if key or transpose changes. ℹ if tempo changes. A separate warning if the reply sets a different instrument from the one being played. |
| **Notes** | Diff; ℹ if any line would be lost (it's kept). |
| **Practice plan** | Runs the app's plan checker on the new plan against the new song; ⚠ for each line the app couldn't run. |

A file with any ⚠ is **not ticked by default**. Nothing is written until the user presses **Use**.

The key idea: **the app measures the result with the same code that will use it.** The AI says "I made the verse 16 bars"; the app counts the bars itself. Words are compared mechanically, so an AI "correcting" lyrics is caught however confidently it reports "no words changed".

### 6.4 The review text

If the chat returned `REVIEW.md` (the full review's table), it is shown read-only in a fold-out at the top of the dialog, so the user can see the reasons beside the changes.

---

## 7. The data formats exchanged

**Out (app → AI):**

- **Single text**: the prompt with the song in place of the placeholder, then `THE SONG'S OTHER FILES` and each file under `=== name ===`.
- **Zip**: `Title/Title-song.txt`, `Title/song.ini`, `Title/notes.txt`, `Title/learn/practice-plan.txt` (only the ones that exist), named `"<Title> for an AI chat.zip"`, saved in the song's exports folder. Plus `zipPrompt`, which says the song is in the attached zip and lists its files.

**Back (AI → app):** any of:

- The song in a code block between `--START MUSIC--` and `--END MUSIC--`.
- A `notes.txt` block or a Notes section.
- A `song.ini` block.
- A zip or individual files in the same layout.
- `REVIEW.md` (shown, not applied).
- An **edit list** (`EDITS.txt`, or pasted). One change each, with a row letter matching the review table, so the user can apply only approved rows:

```
@@ B Title-song.txt line 12
- fo[G]ur
+ f[G]our
@@ A Title-song.txt after line 1
+ {tempo: 100}
@@ C notes.txt append
+ Practise the chorus at 80, then build up.
@@ D song.ini set song.capo
+ 2
```

Four kinds: `line N` (replace one exact piece of text on line N; it must appear once), `after line N` (insert), `append`, and `set section.key` (one `song.ini` value). Line numbers are those of the files as sent. `applyEdits` makes replacements first, then inserts from the bottom up so earlier line numbers stay valid. Any edit it can't make (text not on that line, not exactly once, a line that doesn't exist) is listed as a problem, not guessed at. This format is the same one SongFix2 uses (section 8).

---

## 8. SongFix2: the bigger review system it connects to

SongFix2 is the owner's own local review system, kept beside the app and **deliberately not in Git**, so I haven't read its code for this handover; this is from `docs/explanation/fixing-a-chord-sheet.md` §4a and project notes. It has a long review prompt (`SONGFIX.md`), a Python script (`songfix2.py`: start, check, apply, edits, export, import), a tool that counts bars with the app's own playback code, and a casebook of lessons.

The in-app AI Helper is its front door: the zip the AI Helper saves is one of SongFix2's inputs, and Bring back reads what SongFix2 produces (`REVIEW.md` and the `EDITS.txt` edit list). In 5.7 the core of SongFix2's "uploaded files" mode was merged into the in-app prompt: the full review (A), its lettered approval table and evidence labels, and the edit-list answer.

The lesson for reuse: **keep the exchange format stable and shared** (here, the song folder layout and the edit list), and a heavier offline tool and the lightweight in-app helper can work on the same files.

---

## 9. Failure handling and lessons learned

### What can go wrong, and what handles it

| Failure | Handled by |
|---|---|
| Clipboard won't copy | Falls back to the browser clipboard; button shows "Couldn't copy" |
| Song not saved yet | Prompt can still be copied; zip and Bring back say to save first |
| Reply has nothing usable | "There's no song, settings, notes, plan or edit list in that." |
| Reply can't be read | "Couldn't read that: …" with the error |
| AI changed the words | ⚠, file unticked |
| AI changed the key (shifted every chord) | ⚠ "that's a change of key", unticked |
| AI changed bar counts | Bars per part, before and after, shown |
| AI rewrote notation for no reason | ℹ "no need for that change" |
| AI dropped notes | Lost lines added back at the end |
| AI left settings out | Kept |
| AI set a different instrument | Warning |
| Edit list doesn't match the file | Listed as a problem; that edit isn't made |
| Extra files in the reply | Left out, and listed |
| Notes saved failed after Use | Status says the notes are in the editor but not saved yet |

### Lessons learned

1. **The AI will sound surer than its evidence.** A real review (`docs/mb/ChordMusic-AI-helper-review.md`, Don't Fear the Reaper) produced several confident arrangements, then labelled changes VERIFIED against scores with no trail showing it had inspected them. The fix was in the prompt: search for timing evidence **first**, name the source and the version, mark anything else PROPOSED or UNRESOLVED, and never call a guess verified. Separately, the app checks what it can measure. Don't rely on the AI's own labels for anything the app can check.
2. **Your software's defaults aren't facts.** If a missing value has a default (here, "a chord fills a bar"), tell the AI that default exists and that it isn't evidence.
3. **Keep "easier" separate from "different".** The AI read "beginner" as permission to rewrite the arrangement. Ask for faithful results by default, and offer simplifications (a slower practice tempo, an easier strum) separately.
4. **Make the AI list what it changed or guessed, every time.** It tells the user where to check. Give it a plain name: "Check by ear" made users think the AI had listened.
5. **Don't let the AI rewrite things that already work.** Chats "tidy" equivalent notation. The prompt says not to, and the check flags it as unnecessary.
6. **Be generous in what you accept back.** Users will paste the whole reply, part of it, a code block, or files. Parsing many shapes is most of the return-trip work, and it pays off.
7. **Ask for a format you can apply partially.** The lettered edit list lets the user accept rows A and D and not B. Whole-file replacements can't do that.
8. **Keep the prompts as plain text files**, one copy each, with the filled-in lines documented and tested. The owner can improve the prompt without touching code.
9. **Name things for users, not developers.** "Pick checks" became "Choose the jobs" because "pick" means fingerpicking to a guitarist. Put AI features where the work happens (editing the song), not under Export (5.13 moved them).
10. **One small job, one small prompt.** Converting a messy sheet is a separate prompt from reviewing a song.

---

## 10. Reusing the pattern: a checklist

- [ ] Decide what your app can **detect** itself (what's missing, what's wrong) and put that in the prompt, so the AI gets a specific job.
- [ ] Write the prompt as a **plain-text file** with a few fixed lines the app fills in. Document and test those lines.
- [ ] Offer a **small menu of jobs**, with a sensible default, and let the prompt work without the app (the AI asks if no choice is filled in).
- [ ] Put **your format and your app's behaviour** in the prompt, including what defaults mean.
- [ ] Tell the AI what it **must not change**, and to **list what it changed or guessed**, with how sure and why.
- [ ] For anything risky, ask for **a table to approve first**, then apply.
- [ ] Ask for answers in **shapes you can parse**: one code block, named files, or a line-addressed edit list with row ids.
- [ ] Send context as **text** for any chat and as **files** for chats that take them; keep the files in your app's own layout.
- [ ] On the way back, **accept many shapes**, sort by name and content, and say what you ignored.
- [ ] **Check with your own engine**: compare, measure, flag. Untick anything flagged.
- [ ] **Never write until the user says so**, and keep what the reply left out.
- [ ] Keep the build and check code **pure** (no file system, no UI), so it can be shared across platforms and tested directly. ChordMusic's tests for this are `test/v49924.test.js` to `test/v49928.test.js`, `test/v570.test.js`, `test/v5130.test.js` and `test/v5162.test.js`.

---

## 11. How editing a song sheet works (desktop and web)

The AI features sit on top of an ordinary text editor. This section explains that editor, which libraries it uses, and how the same code runs inside Electron (the desktop app) and in a browser (the web player).

### 11.1 The idea: the song is plain text

A song is a plain-text file (section 2). The user edits the text, and everything else (the rendered chord sheet, playback, karaoke, PDFs) is **derived from the text** each time it changes. There's no separate document model to keep in step. That's also why the AI round trip is simple: the AI reads and returns text, and Bring back compares text.

The loop, in both apps:

```
 user types (or the AI's answer is used, or a chord is dragged on the sheet)
        │
        ▼
 editor text ──(300 ms pause)──▶ parse (src/parser.js) ──▶ IR (a list of nodes:
        ▲                                                   chords, words, headings,
        │                                                   directives…)
        │                                                        │
        │                                                        ▼
        │                                  render (src/renderer-html.js) ──▶ the sheet
        │                                  schedule (src/playback-schedule.js) ──▶ playback
        └────── edits made on the sheet go back into the text (src/chord-edit.js)
```

On the desktop the pause and re-render are `scheduleRender()` (300 ms debounce) and `renderPreviewNow()` in `index.html`, which call `window.ukemusic.parseSong(...)` and then the HTML renderer.

### 11.2 The libraries

From `package.json`, the app's runtime dependencies are only:

| Library | Used for |
|---|---|
| `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language` (CodeMirror 6) | The text editor |
| `ini` | Reading and writing `song.ini` and `config.ini` |

The build and packaging tools are dev dependencies: `electron` (45) and `electron-builder` for the desktop app, and **esbuild** for the web build (installed on demand: `npm install --no-save --prefix web esbuild@0.24.0`, per `web/make.js`). The other dev dependencies are for audio and chord data, not editing.

Everything else is the project's own plain JavaScript in `src/`: the parser, the renderers, chord diagrams, transposing, playback scheduling and so on. There is no UI framework (no React or Vue): the desktop window is one large `index.html` and the web player is `web/app.html`, both plain HTML, CSS and script.

### 11.3 The editor: CodeMirror 6 with a textarea fallback

`src/codemirror-ukemusic.js` builds the editor (`createUkemusicEditor`). What it adds to plain CodeMirror:

- **Highlighting for the song format**: headings, `[chords]`, bar lines, strum patterns, tab blocks, and **bold/italic/underline** markers. This is done with a CodeMirror `ViewPlugin` that adds decorations line by line using the app's own patterns (`chord-names.js`, `song-syntax.js`, `rich-text.js`), **not** a Lezer grammar. (`@codemirror/language` is listed in `package.json`, but nothing in `src/`, `web/`, `tools/` or `main.js` imports it, so it looks unused.)
- **Undo/redo** (`history()`), the default key bindings, line wrapping, an active-line highlight, and Ctrl/Cmd+B, I, U to wrap the selection in the bold, italic or underline markers.
- **Tab overtype**: inside a tab block, typing overwrites rather than inserts, so the columns of a guitar tab stay lined up.
- **Light and dark themes**, switched live through a CodeMirror `Compartment`.
- An **update listener** that reports "the document changed" or "the selection moved" back to the page.

**Fallback.** `loadCodeMirror()` wraps the `require` calls in a `try`. If CodeMirror can't load, `createUkemusicEditor` returns nothing and the app shows a plain `<textarea id="editorFallback">` instead. The page code never talks to CodeMirror directly: it calls small wrappers (`getEditorValue()`, `setEditorValue()`, `focusEditor()`, `getEditorCursor()` in `index.html`; `editorText()` in `web/app.html`) that use CodeMirror when `usingCodeMirror` is true and the textarea otherwise.

**Programmatic changes** (the AI's answer being used, a chord dropped on the sheet, a strum inserted from the library) go through the same editor API (`setEditorProgrammatically`, `editorInsert`) so they become ordinary edits: they can be undone, they mark the song as changed, and they re-render the sheet. A different song is loaded with `editorLoadValue`, which starts a fresh undo history.

### 11.4 Editing on the sheet as well as in the text

Since 4.77 the user can also edit chords directly on the rendered sheet: drag a chord along the words, click it to change or remove it, click in the words to add one, or drag a chord diagram onto the words.

- `src/sheet-chord-editor.js` handles the pointer work on the sheet. The sheet is rendered with `{ editable: true }`, so each chord carries which letter of its line it sits on (`data-at`).
- It produces a small **operation** (`move`, `remove`, `change`, `insert`, with line and letter positions).
- `src/chord-edit.js` `apply(text, op)` is a pure function that turns the operation into a change to the song **text**, as if typed (it also writes a chord back in the song's own key if the sheet is shown transposed).

So the text stays the one source of truth: the sheet never holds state of its own.

### 11.5 One codebase, two apps

ChordMusic is one program in two forms (from `AGENTS.md` and the build files):

| | Desktop (Electron) | Web player (browser) |
|---|---|---|
| Page | `index.html` | `web/app.html` |
| Shared logic | `src/*.js` (parser, renderers, editor, AI, playback…) | the same `src/*.js`, bundled |
| How `src/` is loaded | `src/preload.js` is Electron's **preload script**. It `require`s the `src/` modules (and CodeMirror from `node_modules`) and exposes them to the page as `window.ukemusic` with `contextBridge.exposeInMainWorld` | `web/entry.js` `require`s the **same** `src/preload.js`; esbuild bundles it into one script (`umw.js`, global `UMW`), which `web/build.js` inlines into the page |
| Talking to the system | `ipcRenderer.invoke(...)` to the main process (`main.js`), which does the file work: e.g. `saveSong` → `song:save` → `songs.saveSong(...)` writes the song file | Browser APIs directly in `web/app.html` |
| Where songs are kept | Folders of files in the user's songs folder (`src/song-library.js`, called from `main.js`) | **IndexedDB** in the browser (one record per song: title, text, settings, notes), with an optional **Dropbox** sync into the desktop app's own songs folder (`src/cloud-sync.js` plans it; the Dropbox calls are in `app.html`), and files in and out as backups or zips |
| Saving | Explicit Save (the song and its settings), with a changed marker | Autosave through a save queue (`UkeSongUI.createSaveQueue` in `src/song-ui.js`) showing "Saving… / Saved / Not saved" |
| Clipboard | `window.ukemusic.copyText` (native), then `navigator.clipboard` as a fallback | `navigator.clipboard` |
| PDFs, printing, menus | `main.js` | The browser's own print |
| Offline | Installed app | A service worker (`sw.js`, written by `web/make.js` from `web/sw-template.js`) and a web manifest, so it can be installed and used offline |

**How the same preload works in a browser.** esbuild is told to swap Node and Electron modules for small stand-ins in `web/stubs/` (`alias` in `web/make.js`):

- `stubs/electron.js`: `contextBridge.exposeInMainWorld` simply sets `window[name] = api`, so the page still gets `window.ukemusic`; `ipcRenderer.invoke` throws "Not available on the web", so anything that needs the main process fails clearly rather than silently.
- `stubs/fs.js`: a tiny in-memory file system holding what `src/` reads at start-up (the chord libraries, `WRITING.md`, the AI prompt `.txt` files, `practice.json`, which is also kept in `localStorage`). This is how `src/ai-prompt.js` can `fs.readFileSync` the prompt files on the web too: `web/entry.js` puts them into this file system first, and esbuild loads `.txt` and `.md` files as text.
- `stubs/path.js`, `stubs/zlib.js`: just enough of those modules (zlib isn't available, so library packs are desktop-only).

The result is that the pure functions in `src/` (parsing, rendering, the editor, the AI prompt building and Bring back checks) are literally the same code in both apps, while each page supplies its own storage and file handling. The rule in `AGENTS.md` is to change shared logic once in `src/`, and to change both pages together when a feature is in both.

**The build.** `npm run build:web` runs `web/make.js`, which:

1. syncs the shared practice and karaoke fragments between the two pages (`tools/sync-practice.js`, `tools/sync-karaoke.js`),
2. bundles `web/entry.js` with esbuild into `umw.js`,
3. runs `web/build.js` to inline that bundle and the shared UI scripts (including `sheet-chord-editor.js`) and CSS into `web/out/index.html`,
4. converts the sound samples to WAV, writes the starter songs file and the offline service worker.

GitHub Actions (`.github/workflows/web.yml`) runs the same on every push to `main` and publishes `web/out` with GitHub Pages. The desktop app needs no bundling: Electron loads `src/` directly through the preload, and `electron-builder` packages it.

**Security settings (desktop).** The main window uses `contextIsolation: true` and `nodeIntegration: false`, so the page itself can't use Node; it only gets what the preload exposes on `window.ukemusic`. `sandbox` is `false`, which is what lets the preload `require` the `src/` modules and CodeMirror at runtime (`main.js`, `webPreferences`).

### 11.6 What to take from this for another project

- **Keep the document as plain text, and derive everything from it.** Editing, AI round trips, diffs and undo all become simple.
- **Put the logic in pure modules** with no DOM or file access, and give each platform a thin layer for storage and files.
- **One API object for the page** (`window.ukemusic` here). On the desktop the preload fills it with real IPC; on the web the same preload is bundled with stubs. The page code doesn't need to know which it's running in, except where a feature truly differs.
- **Wrap the editor** behind a few functions (get, set, insert, focus, cursor) so you can fall back to a textarea and so programmatic edits behave like typing.

---

## Sources in the repository

- `src/ai-prompts/ai-practice.txt`, `src/ai-prompts/ai-convert.txt`, `src/ai-prompts/README.md`
- `src/ai-prompt.js`, `src/ai-helper.js`, `src/ai-bundle.js`, `src/ai-review.js`
- `index.html` (AI Helper tab, Bring back dialog), `web/app.html` (Help from an AI chat)
- `docs/song-prep-prompt.md`, `docs/explanation/fixing-a-chord-sheet.md`, `docs/explanation/the-chord-sheet-gap.md`, `docs/mb/ChordMusic-AI-helper-review.md`
- Editing: `package.json`, `src/codemirror-ukemusic.js`, `src/preload.js`, `src/sheet-chord-editor.js`, `src/chord-edit.js`, `main.js` (`webPreferences`, `song:save`), `web/make.js`, `web/build.js`, `web/entry.js`, `web/stubs/`, `web/README.md`, `AGENTS.md`
- `HANDOVER.md` version rows 4.56, 4.64, 4.99.23 to 4.99.26, 5.7.0, 5.13.0, 5.13.3, 5.16.2
