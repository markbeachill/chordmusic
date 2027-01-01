        // ── Practice: a menu of exercises, and one player for them all ──────────────
        // src/practice-catalog.js lists the exercises; each opens one of the trainers
        // (pr.mode) with its preset. Chord trainers (strum, blues, change, drill, noodle) play
        // song text through the usual playback; note trainers (spider, notes) play a note list
        // (src/finger-exercises.js, src/note-exercises.js) on the animated fretboard; the
        // metronome and one-minute changes have their own little engines. Progress (time, tempos,
        // clean rounds, scores, routines) is kept in practice.json in the songs folder.
        const practiceEl = document.getElementById('practice');
        const T = window.ukemusic.training;
        const F = window.ukemusic.fingers;
        const NL = window.ukemusic.notesLib;
        const PL = window.ukemusic.practiceLib;
        const PP = window.ukemusic.practiceProgress;
        const PLN = window.ukemusic.practicePlan;      // 4.87: the path, today's session, your week
        const CE = window.ukemusic.chordEar;
        const PE = window.ukemusic.pickEar;            // 5.22: hearing your picking: each note, and which string
        const PSIM = window.ukemusic.practicePicture;   // 5.48.0: picture mode, for the website's pictures only
        const EQ = window.ukemusic.earQuiz;             // 5.71.0: the listening exercises (Ear training)
        const SE = window.ukemusic.strumEar;           // 5.5: every stroke of a strum pattern           // 5.1: which chord the microphone hears
        const PIC = window.ukemusic.practicePictures;  // 4.87: the drawings on cards and slides
        const pr = { view: 'home', cat: null, mode: 'strum', exId: null, schedule: null, from: 0, raf: null, stopping: false, shown: {}, changesBase: 0, barBase: 0, tick: null, progress: null, session: null, routine: null };
        const $p = (id) => document.getElementById(id);
        const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
        const todayKey = () => {
          const d = new Date();
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        };
        const fmtClock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

        function escapeHtmlText(text) {
          return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }
        function prStrumOptions(select, preferred, { extra = [] } = {}) {
          const strums = window.ukemusic.strums;
          // 4.99.4: and My strums (the strum builder), after the library
          const mine = (window.ukeMyStrums ? window.ukeMyStrums() : []).filter((m) => !strums.some((x) => x.pattern === m.pattern));
          const mineGroup = mine.length ? [Object.assign(document.createElement('optgroup'), { label: 'My strums' })] : [];
          if (mineGroup.length) mineGroup[0].append(...mine.map((m) => new Option(`${m.name} · ${m.pattern}${m.beats !== 4 ? ` (${m.beats === 6 ? '6/8' : `${m.beats}/4`})` : ''}`, m.pattern)));
          select.replaceChildren(...strums.map((s) => new Option(`${s.name} · ${s.pattern}${s.beats !== 4 ? ` (${s.beats === 6 ? '6/8' : `${s.beats}/4`})` : ''}`, s.pattern)), ...mineGroup, ...extra.map(([v, l]) => new Option(l, v)));
          const pick = strums.find((s) => s.name === preferred || s.pattern === preferred);
          if (pick) select.value = pick.pattern;
        }
        // 5.53.0 (Mark's practice feedback): the quick chord sets for the instrument (src/practice-catalog.js
        // chordChips): a baritone or guitar gets the G family, not A D E7 or Dm Bb C F
        function prRenderChips() {
          const family = PL.instrumentFamily(prInstrument()) === 'uke' ? 'uke' : 'g';
          if (pr.chipsFamily === family) return;
          pr.chipsFamily = family;
          const sets = PL.chordChips(prInstrument());
          const chips = (holder, input, list) => holder.replaceChildren(...list.map((set) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = set;
            b.addEventListener('click', () => { $p(input).value = set; if (input === 'prChords') $p('prProgression').value = ''; prChanged(); });
            return b;
          }));
          chips($p('prChordSets'), 'prChords', sets.chords);
          chips($p('prDrillSets'), 'prDrillSet', sets.drill);
          chips($p('prPickSets'), 'prPickChords', sets.chords);   // 5.40.0: as strumming has
        }
        function prChordSelects(rootSel, typeSel, chord) {
          if (!rootSel.options.length) {
            rootSel.replaceChildren(...T.ROOTS.map((r) => new Option(r, r)));
            typeSel.replaceChildren(...T.TYPES.map((t) => new Option(t.label, t.suffix)));
          }
          const m = String(chord).match(/^([A-G][#b]?)(.*)$/);
          if (m) {
            rootSel.value = T.ROOTS.includes(m[1]) ? m[1] : ({ Db: 'C#', 'D#': 'Eb', Gb: 'F#', 'G#': 'Ab', 'A#': 'Bb' }[m[1]] || 'C');
            typeSel.value = T.TYPES.some((t) => t.suffix === m[2]) ? m[2] : '';
          }
        }
        const prChordOf = (rootSel, typeSel) => `${rootSel.value}${typeSel.value}`;
        // 4.99.5: the second strum for Strum switch: none, or any strum (keeps its choice)
        function prStrumOptionsB() {
          const sel = $p('prStrumB');
          if (!sel) return;
          const was = sel.value;
          prStrumOptions(sel, '', {});
          sel.prepend(new Option('None: just the one', ''));
          sel.value = [...sel.options].some((o) => o.value === was) ? was : '';
        }
        // 4.99.2: the shapes you know on another instrument (Bari, uke shapes) practise as the instrument
        // whose shapes they are: My Practice drills shapes, so it's the ukulele's
        const prShapesOf = (id) => window.ukemusic.instrument?.(id)?.shapesFrom || id;
        function prInstrument() { return $p('prInstrument')?.value || prGlobalInstrument(); }
        // 5.45.0 (the settings plan): one instrument, the one you play now, kept in practice.json (so it
        // goes with your practice to the other devices) and chosen at the top of My Practice. Today,
        // Exercises and songs open on it; a song's practice uses the song's instrument (pr.songInstrument).
        // Before any choice: the app's own default (Settings, or the web player's Your instrument).
        const prMainInstrument = (id) => (window.ukemusic.instruments || []).some((i) => i.id === id && !i.shapesFrom);
        function prGlobalInstrument() {
          const kept = pr.progress?.preferences?.instrument;
          if (prMainInstrument(kept)) return kept;
          const own = window.ukemusicDefaultInstrument ? window.ukemusicDefaultInstrument() : songInstrument(effectiveConfig()).id;
          return prShapesOf(own);
        }
        function prSyncInstrument() {
          const id = pr.songInstrument || prGlobalInstrument();
          const sel = $p('prInstrument');
          if (sel && sel.value !== id) sel.value = id;
          if (sel) {
            sel.disabled = Boolean(pr.songInstrument);
            sel.title = pr.songInstrument ? 'The song’s instrument' : 'Instrument';
          }
          prPickNames();
        }
        // a choice: kept, and (the web player) its Your instrument too
        function prChooseInstrument(id) {
          if (!prMainInstrument(id) || !pr.progress) return;
          pr.progress.preferences = pr.progress.preferences || {};
          if (pr.progress.preferences.instrument === id) return;
          pr.progress.preferences.instrument = id;
          prSaveProgress();
          if (window.ukemusicInstrumentChosen) window.ukemusicInstrumentChosen(id);
        }
        window.ukemusicPracticeInstrument = (id) => {   // the web player's Your instrument changed
          if (!pr.progress) prLoadProgress();
          prChooseInstrument(prShapesOf(id));
          if (!practiceEl.hidden && !pr.songInstrument) prSyncInstrument();
        };
        function prPickNames() {
          const options = [...($p('prPickPattern')?.options || [])];
          if (!options.length) return;
          const tuning = prTuning();
          for (const o of options) o.textContent = NL.pickPatternName(o.value, tuning) || o.textContent;
        }
        const prFamily = () => PL.instrumentFamily(prInstrument());
        // Your own changes to an exercise, kept for each tuning family; saved under the family the exercise
        // was opened for (pr.prefFamily), even if the instrument menu has since changed. 5.59.0 (Mark:
        // baritone fully separate): high-G and low-G ukulele share the unsuffixed key; baritone and guitar
        // each have their own. The baritone's key is @baritone-dgbe, not @baritone, so an older app syncing
        // through Dropbox (which folds @baritone into the ukulele's) leaves it alone; practice-progress.js
        // normalise moves an old @baritone entry there.
        const prPrefKey = (id, family = pr.prefFamily || prFamily()) => {
          if (family === 'uke') return id;
          return `${id}@${family === 'baritone' ? 'baritone-dgbe' : family}`;
        };
        const prExerciseFor = (e) => PL.exerciseFor(e, prInstrument());
        function prLibrary() { return chordLibraryFor(prInstrument()); }
        function prTuning() { return window.ukemusic.instrument(prInstrument()).strings; }
        function prDiagram(name, frets = null, fingers = null, { named = false } = {}) {
          const library = prLibrary();
          const definition = frets ? T.definitionFromFrets(frets, name, fingers) : window.ukemusic.chordDefinition(library, name);
          if (!definition) return `<div class="pr-note">No diagram for ${escapeHtmlText(name)} on this instrument.</div>`;
          return window.ukemusic.diagramSvg({ ...definition, name }, { left_handed: $p('prLeftHanded')?.checked, show_fingers: true, hide_name: !named, min_rows: 4 }); // 5.1: on the stage the name is big above it; 5.10.1: every chord four frets high, so the stage doesn't jump
        }
        // 5.10.1: no chord to show (none next, N.C.): an empty diagram's room, kept, so nothing moves
        function prBlankDiagram() {
          const strings = (window.ukemusic.instrument(prInstrument()).strings || [0, 0, 0, 0]).length;
          return window.ukemusic.diagramSvg({ name: '', frets: Array(strings).fill(0) }, { show_fingers: false, hide_name: true, min_rows: 4 }).replace('<div class="chord-diagram', '<div aria-hidden="true" class="pr-diagram-blank chord-diagram');
        }
        const chordList = (text) => String(text || '').split(/[\s,|]+/).filter((c) => c && window.ukemusic.parseSong(`[${c}]`, { useDelimiters: false }).some((n) => n.type === 'chord'));
        const strumBeats = (pattern) => (window.ukemusic.strums.find((s) => s.pattern === pattern)?.beats) || 4;

        // ── Progress (practice.json in the songs folder) ──
        function prLoadProgress() {
          try {
            pr.progress = PP.read(songsFolder());
          } catch (_err) {
            pr.progress = { version: 1, exercises: {}, days: {}, routines: PP.defaults() };
          }
          return pr.progress;
        }
        // 5.21: the web player's Back up everything keeps practice in the same file as the songs,
        // setlists and settings, and puts it back from there
        window.ukemusicPracticeData = {
          data: () => JSON.parse(JSON.stringify(pr.progress || prLoadProgress())),
          restore: (data) => {
            pr.progress = PP.normalise(data);
            const ok = prSaveProgress();
            try { if (pr.view === 'home' && typeof prRenderHome === 'function') prRenderHome(); } catch (_e) { /* drawn when next opened */ }
            return ok;
          }
        };
        function prSaveProgress() {
          try {
            const saved = PP.write(songsFolder(), pr.progress);
            // 5.4: what another device saved meanwhile is merged in: keep the same object, with it
            if (saved && typeof saved === 'object' && saved !== pr.progress) {
              for (const k of Object.keys(pr.progress)) delete pr.progress[k];
              Object.assign(pr.progress, saved);
            }
            return true;
          } catch (error) {
            window.ukemusicLogError('Could not save practice progress', error);
            $p('prSaveStatus').textContent = 'Practice could not be saved. Export a backup before closing.';
            return false;
          }
        }
        function prRefreshToday() {
          if (!pr.progress) return;
          const today = todayKey();
          const secs = PP.todaySeconds(pr.progress, today) + prSessionSeconds();
          const streak = PP.streak(pr.progress, today);
          $p('prToday').textContent = `Today ${PP.formatMinutes(secs)}${streak > 1 ? ` · ${streak} days in a row` : ''}`;
        }
        // Time on an exercise counts while it plays; it's logged when it stops
        function prSessionStart() {
          if (!pr.exId) return;
          pr.finishedSeconds = 0;
          pr.session = pr.session && pr.session.exId === pr.exId ? pr.session : { exId: pr.exId, seconds: 0, since: null };
          pr.session.since = performance.now();
          pr.session.tempo = ['oneminute', 'quiz'].includes(pr.mode) ? null : prTempo();
          pr.session.instrument = prInstrument();
        }
        function prSessionPause() {
          if (pr.session && pr.session.since) {
            pr.session.seconds += (performance.now() - pr.session.since) / 1000;
            pr.session.since = null;
          }
        }
        function prSessionSeconds() {
          if (!pr.session) return 0;
          return pr.session.seconds + (pr.session.since ? (performance.now() - pr.session.since) / 1000 : 0);
        }
        function prSessionEnd() {
          prSessionPause();
          if (pr.session && pr.session.seconds >= 5 && pr.progress) {
            const step = pr.routine?.routine.steps[pr.routine.step];
            const song = step?.songTitle || pr.routine?.songTitle || '';   // 5.3: the history says which song a step was for
            pr.progress = PP.logSession(pr.progress, pr.session.exId, { date: todayKey(), time: prNowTime(), seconds: pr.session.seconds, tempo: pr.session.tempo ? prTempo() : null, song, instrument: pr.session.instrument });
            prSaveProgress();
          }
          pr.session = null;
          prRefreshToday();
        }
        setInterval(() => {
          if (practiceEl.hidden || pr.view !== 'player') return;
          const s = pr.session ? prSessionSeconds() : (pr.finishedSeconds || 0);
          prUpdateMobile();
          if (!pr.demoPlaying && pr.schedule && player?.playing && player.position() >= pr.cleanAfter) { pr.cleanReady = true; $p('prClean').disabled = false; }
          $p('prTimer').textContent = `⏱ ${fmtClock(s)}`;
          if (pr.session && pr.session.since) prRefreshToday();
          prRoutineTick();
        }, 500);

        function prCaptureSettings({ withInstrument = false } = {}) {
          return Object.fromEntries([...practiceEl.querySelectorAll('.practice-controls select, .practice-controls input')]
            .filter((el) => el.id && el.id !== 'prVolume' && el.id !== 'prInstrument')
            .filter((el) => !el.closest('#prSetup'))   // 5.40.0: My setup is kept once, not with each exercise
            .map((el) => [el.id, el.type === 'checkbox' ? el.checked : el.value])
            .concat(withInstrument ? [['prInstrument', prInstrument()]] : [])   // 5.45.0: it's at the top now, not in the settings
            .concat([['_v', SETTINGS_V]]));
        }
        // 5.40.0 (the settings review; UI checklist 10: old saved settings onto the new defaults): every
        // exercise saves every setting, so a default that changed, or a setting that moved to My setup,
        // is dropped from settings saved before it
        const SETTINGS_V = 6;
        // 5.53.0: the defaults that changed, by exercise: a saved value equal to the old default is dropped
        const SETTINGS_V3_OLD = {
          'down-up': { prChords: ['C Am F G', 'G Em C D'], prTempo: ['70'] },
          island: { prTempo: ['80'] },
          'shape-drill': { prBars: ['8'] },
          'chord-change': { prEvery: ['bar'], prTempo: ['70'] },   // 5.56.0: every 2 bars at 60 to start
          'spider-1234': { prSound: ['once'] }, 'c-major': { prSound: ['once'] }, 'single-string': { prPerBeat: ['2'], prSound: ['once'] }   // 5.55.0: Step by step first
        };
        // 5.60.0 (v4; the 5.58 review): the same for the beginner exercises the feedback fixes hadn't reached
        const SETTINGS_V4_OLD = {
          island: { prChords: ['C Am F G', 'G Em C D'] },
          downs: { prChords: ['C Am F G', 'G Em C D'], prTempo: ['70'] },
          alternating: { prPerBeat: ['2'], prSound: ['once'] },
          'spider-4321': { prSound: ['once'] },
          'spider-warmup': { prTempo: ['70'] }
        };
        // 5.59.0 (v5): from 5.45 to 5.58 every ukulele shared one set, so a visit on a baritone saved its
        // G-family chords and keys for the soprano too. Once, in a ukulele's set, a chord setting equal to
        // the baritone's starting value (and not the ukulele's) is dropped, so the ukulele's preset shows.
        const BARITONE_CHORD_IDS = ['prChords', 'prDrillSet', 'prPickChords', 'prFromRoot', 'prFromType', 'prToRoot', 'prToType', 'prProgKey', 'prBluesKey', 'prNoodleKey', 'prScaleRoot'];
        function prDropBaritoneChords(out, exId) {
          const ex = PL.EXERCISES.find((x) => x.id === exId);
          if (!ex) return;
          const uke = ex.set || {}, bari = PL.exerciseFor(ex, 'baritone').set || {};
          for (const id of BARITONE_CHORD_IDS) {
            if (id in bari && id in out && String(out[id]) === String(bari[id]) && String(bari[id]) !== String(uke[id] ?? '')) delete out[id];
          }
        }
        // 5.70.0 (v6): call and response starts with two notes
        const SETTINGS_V6_OLD = { ear: { prEarLength: ['3'] } };
        const SETTINGS_V2_DROP = ['prPickOpen', 'prAutoFaster', 'prNotesToo', 'prPickClick', 'prBand', 'prInRow', 'prLeftHanded'];
        function prMigrate(settings, mode, exId = '', family = 'uke') {
          if (!settings || (Number(settings._v) || 0) >= SETTINGS_V) return settings;
          const out = { ...settings };
          // 5.53.0 (v3; Mark's practice feedback): an old default that changed goes, so the new one shows
          // (a value you chose yourself stays)
          const was = Number(settings._v) || 0;
          if (was < 3) for (const [id, olds] of Object.entries(SETTINGS_V3_OLD[exId] || {})) if (olds.includes(String(out[id]))) delete out[id];
          if (was < 4) for (const [id, olds] of Object.entries(SETTINGS_V4_OLD[exId] || {})) if (olds.includes(String(out[id]))) delete out[id];
          if (was < 6) for (const [id, olds] of Object.entries(SETTINGS_V6_OLD[exId] || {})) if (olds.includes(String(out[id]))) delete out[id];
          if (was < 5 && family === 'uke') prDropBaritoneChords(out, exId);
          if ((mode === 'spider' || mode === 'notes') && out.prBars === '8') delete out.prBars;   // picking went 8 times round by mistake: now twice
          for (const id of SETTINGS_V2_DROP) delete out[id];
          if (out.prSound === 'off') delete out.prSound;   // the "just watch" choice is gone: Show me does it
          return out;
        }
        // 5.40.0: My setup: the same for every exercise
        const SETUP_IDS = ['prLeftHanded', 'prHeadphones', 'prPickClick', 'prBand', 'prInRow'];
        function prSetupSave() {
          if (!pr.progress) return;
          pr.progress.preferences = pr.progress.preferences || {};
          pr.progress.preferences.setup = Object.fromEntries(SETUP_IDS.map((id) => [id, $p(id).type === 'checkbox' ? $p(id).checked : $p(id).value]));
          prSaveProgress();
        }
        function prSetupApply() {
          const setup = pr.progress?.preferences?.setup;
          if (!setup) return;
          for (const id of SETUP_IDS) {
            const el = $p(id);
            if (!(id in setup)) continue;
            if (el.type === 'checkbox') el.checked = Boolean(setup[id]);
            else if ([...el.options].some((o) => o.value === String(setup[id]))) el.value = String(setup[id]);
          }
        }
        // Spider: one choice for each time round, kept in the two ticks the exercises and old settings use
        function prSpiderMoveFromTicks() { $p('prSpiderMove').value = $p('prMoveUp').checked ? 'up' : $p('prStretch').checked ? 'down' : 'same'; }
        function prSpiderMoveToTicks() { const v = $p('prSpiderMove').value; $p('prMoveUp').checked = v === 'up'; $p('prStretch').checked = v === 'down'; }
        function prApplySettings(settings) {
          for (const [id, value] of Object.entries(settings || {})) {
            const el = $p(id);
            if (!el || id === 'prInstrument' || !el.closest('.practice-controls') || !['INPUT', 'SELECT'].includes(el.tagName)) continue;
            if (el.type === 'checkbox') el.checked = Boolean(value);
            else if (id === 'prSound' && value === 'demo') el.value = 'once';   // 5.33.0: every other round is gone: listen once, then yours
            else if (el.tagName !== 'SELECT' || [...el.options].some((o) => o.value === String(value))) el.value = String(value);
          }
        }
        // 5.43.0 (the settings plan, rule 3): a song's own values (its chords, its tempo) are kept with
        // the song, never in the exercise's saved settings. pr.ctx says where the exercise was opened
        // from: null (the exercise's own), or { song, key, own } where `own` lists the song's values.
        const prSongSaved = (title, key) => pr.progress?.songSettings?.[title]?.[key] || null;
        const prPick = (settings, ids) => Object.fromEntries(Object.entries(settings || {}).filter(([id]) => ids.includes(id)));
        const prOmit = (settings, ids) => Object.fromEntries(Object.entries(settings || {}).filter(([id]) => !ids.includes(id)));
        const CHANGE_IDS = ['prFromRoot', 'prFromType', 'prToRoot', 'prToType'];
        // 5.44.0 (rule 4): what a routine item keeps of its own: its chords (or key); the rest of it
        // follows the exercise's last-used settings
        const ITEM_IDS = [...CHANGE_IDS, 'prChords', 'prProgression', 'prProgKey', 'prDrillSet', 'prDrillOrder', 'prPickChords', 'prBluesKey', 'prNoodleKey', 'prScaleRoot', 'prQuizChords'];
        // 5.44.0: a song's step, by what it practises (not its wording, which has the chords' names in it)
        const prSongStepKey = (st) => PLN.practisesKey(st);   // 5.47.0: the same words as a step's switch (src/practice-plan.js)
        function prSaveSettings() {
          if (!pr.exId || !pr.progress || pr.restoring) return;
          const ctx = pr.ctx;
          if (!ctx && (pr.routine || pr.editItem)) return;
          const all = prCaptureSettings();
          // 5.44.0 (rule 5): the tempo you set is kept, not where Speed up has taken it; Keep going
          // in a routine isn't kept either
          if (pr.baseTempo) all.prTempo = String(pr.baseTempo);
          if (ctx && ctx.bars !== undefined) all.prBars = ctx.bars;
          pr.progress.preferences = pr.progress.preferences || {};
          if (ctx && ctx.song) {
            const songs = pr.progress.songSettings = pr.progress.songSettings || {};
            const kept = songs[ctx.song] = songs[ctx.song] || {};
            kept[ctx.key] = prPick(all, ctx.own);
          }
          const item = ctx && ctx.item ? prMyItems().find((it) => it.key === ctx.item) : null;
          if (item) item.settings = prPick(all, ctx.own);
          const saved = prMigrate(pr.progress.preferences[prPrefKey(pr.exId)], pr.mode, pr.exId, pr.prefFamily || prFamily()) || {};
          pr.progress.preferences[prPrefKey(pr.exId)] = ctx ? { ...saved, ...prOmit(all, ctx.own) } : all;
          prSaveProgress();
        }
        function prContext() {
          const settings = prCaptureSettings({ withInstrument: true }); // best tempos: for each instrument, as before
          for (const id of Object.keys(settings)) {
            const el = $p(id);
            let parent = el;
            let hidden = false;
            while (parent && parent.id !== 'prControls') { if (parent.hidden) hidden = true; parent = parent.parentElement; }
            if (hidden || ['prTempo', 'prBars', 'prCountIn', 'prClick', 'prAutoFaster', 'prSound', 'prSpeedUp', 'prSpeedStep', 'prSpiderMove', 'prEarPace', 'prEarGrow', '_v'].includes(id)) delete settings[id];
          }
          return JSON.stringify(settings);
        }
        function prCancelAttempt() {
          prStepEnd();   // 5.55.0
          prEchoEnd();   // 5.70.0
          prQuizStop();   // 5.71.0
          prBeatEarStop();
          prRhythmStop({ done: false });
          prPickStop({ done: false });   // 5.22
          clearTimeout(pr.tick);
          pr.tick = null;
          pr.pendingScore = null;
          $p('prScoreEntry').hidden = true;
          if (pr.oneMinute?.running) prOneMinuteStop(false);
          if (player?.playing) prStop();
          cancelAnimationFrame(pr.raf);
          pr.cleanReady = false;
          $p('prClean').disabled = true;
        }
        const prColour = (cat) => PLN.COLOURS[cat] || 'var(--accent)';
        function prShortcut(id) {
          const e = PL.EXERCISES.find((x) => x.id === id);
          if (!e) return null;
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'pr-chip'; b.style.setProperty('--pr-cat', prColour(e.cat));
          b.textContent = prExerciseFor(e).title;
          b.addEventListener('click', () => prOpen(id));
          return b;
        }
        // ── 5.3: My Practice: your routine (one list you tick), the songs you're working on, your history ──
        const prNowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
        const prDayLabel = (key) => { const d = new Date(`${key}T12:00:00`); return key === todayKey() ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
        const prExTitle = (id) => { const e = PL.EXERCISES.find((x) => x.id === id); return e ? prExerciseFor(e).title : id; };
        function prMyItems() {
          if (!Array.isArray(pr.progress.myRoutine)) {   // the first time: from what Today's practice would have been, and your old routines (unticked)
            pr.progress.myRoutine = PLN.startingRoutine(pr.progress, todayKey());
            prSaveProgress();
          }
          return pr.progress.myRoutine;
        }
        const prSongEntry = (title) => (pr.progress.songPlans || []).find((p) => p.title === title) || null;
        function prItemTitle(item) { return item.song ? item.song : prExTitle(item.id); }
        function prItemWhat(item) {
          if (item.song) {
            const plan = PLN.songPlanOf(pr.progress, item.song);
            return plan ? `A song: its plan, ${plan.steps.length} steps` : 'A song: practise it from the song first (Learn → Practise this song)';
          }
          return prSettingsDescription(item.id, item.settings);
        }
        function prItemColour(item) {
          if (item.song) return PLN.COLOURS.melody;
          return prColour(PL.EXERCISES.find((x) => x.id === item.id)?.cat);
        }
        function prRenderMine() {
          prMyItems();
          prRenderRoutine();
          prRenderSuggestions();
          prRenderSongPlans();
          prRenderHistory();
          prMineTab(pr.mineTab || 'routine');
        }
        // 5.6: four tabs on every screen (Today, Exercises, Songs, History): one part at a time
        function prMineTab(tab) {
          pr.mineTab = tab;
          $p('prMine').dataset.tab = tab;
          for (const b of $p('prMine').querySelectorAll('[role="tab"]')) {
            b.setAttribute('aria-selected', String(b.dataset.tab === tab));
            b.tabIndex = b.dataset.tab === tab ? 0 : -1;
          }
          const home = $p('prHome');
          if (home && home.scrollTop > $p('prMine').offsetTop) home.scrollTop = $p('prMine').offsetTop;   // the tab's top, not halfway down the last one
        }
        function prRenderRoutine() {
          const items = prMyItems();
          const today = todayKey();
          const done = PP.doneToday(pr.progress, today);
          const list = $p('prRoutineList');
          list.replaceChildren(...items.map((item, k) => {
            const li = document.createElement('li');
            li.className = `pr-item${item.on ? '' : ' off'}${done[item.key] ? ' done' : ''}`;
            li.dataset.key = item.key;
            li.style.setProperty('--pr-cat', prItemColour(item));
            const title = prItemTitle(item);
            const tick = Object.assign(document.createElement('input'), { type: 'checkbox', checked: item.on, className: 'pr-item-tick' });
            tick.setAttribute('aria-label', `Play ${title} in my routine`);
            tick.addEventListener('change', () => { item.on = tick.checked; prSaveProgress(); prRenderRoutine(); prRenderSuggestions(); });
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'pr-item-open';
            open.title = item.song ? `${title}: its plan, in Songs` : `Open ${title}`;
            open.innerHTML = `<strong>${item.song ? '<span class="pr-item-kind">Song:</span> ' : ''}${escapeHtmlText(title)}</strong><span class="pr-item-what">${escapeHtmlText(prItemWhat(item))}</span>`;
            open.addEventListener('click', () => prOpenItem(item));
            const right = document.createElement('span');
            right.className = 'pr-item-right';
            if (done[item.key]) right.appendChild(Object.assign(document.createElement('span'), { className: 'pr-item-done', textContent: `✓ done ${done[item.key] === '✓' ? 'today' : done[item.key]}` }));
            if (item.song || item.id === 'one-minute') {
              right.appendChild(Object.assign(document.createElement('span'), { className: 'pr-item-min', textContent: `${PLN.itemMinutes(pr.progress, item)} min` }));
            } else {
              const mins = document.createElement('select');
              mins.className = 'pr-item-min';
              mins.setAttribute('aria-label', `Minutes for ${title}`);
              mins.append(...[1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30].map((m) => new Option(`${m} min`, String(m))));
              if (![...mins.options].some((o) => o.value === String(item.minutes))) mins.appendChild(new Option(`${item.minutes} min`, String(item.minutes)));
              mins.value = String(item.minutes);
              mins.addEventListener('change', () => { item.minutes = Number(mins.value); prSaveProgress(); prRenderRoutine(); });
              right.appendChild(mins);
            }
            const move = (to) => { const [x] = items.splice(k, 1); items.splice(to, 0, x); prSaveProgress(); prRenderRoutine(); list.querySelector(`[data-key="${CSS.escape(item.key)}"] .pr-item-${to < k ? 'up' : 'down'}`)?.focus(); };
            const up = Object.assign(document.createElement('button'), { type: 'button', className: 'pr-item-up', textContent: '↑', disabled: k === 0, title: 'Move up' });
            up.setAttribute('aria-label', `Move ${title} up`);
            up.addEventListener('click', () => move(k - 1));
            const down = Object.assign(document.createElement('button'), { type: 'button', className: 'pr-item-down', textContent: '↓', disabled: k === items.length - 1, title: 'Move down' });
            down.setAttribute('aria-label', `Move ${title} down`);
            down.addEventListener('click', () => move(k + 1));
            const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'pr-item-remove', textContent: '✕', title: 'Take it out of my routine' });
            remove.setAttribute('aria-label', `Take ${title} out of my routine`);
            remove.addEventListener('click', () => { items.splice(k, 1); prSaveProgress(); prRenderRoutine(); prRenderSuggestions(); prRenderSongPlans(); prRenderAddCounts(); });
            const tools = document.createElement('span');
            tools.className = 'pr-item-tools';
            tools.append(up, down, remove);
            right.appendChild(tools);
            li.append(tick, open, right);
            return li;
          }));
          if (!items.length) list.appendChild(Object.assign(document.createElement('li'), { className: 'pr-item-empty muted', textContent: 'Nothing here yet. Add an exercise or a song (the Exercises and Songs tabs), or take a suggestion below.' }));
          // the button: what's left today, or all of it again
          const left = PLN.runSteps(pr.progress, items, { today, skipDone: true });
          const all = PLN.runSteps(pr.progress, items, { today });
          const play = $p('prPlayRoutine');
          play.disabled = !all.steps.length;
          const someDone = items.some((it) => it.on && done[it.key]);
          play.textContent = !all.steps.length ? 'Tick something to play'
            : !left.steps.length ? `▶ Play it again · ${all.minutes} min`
              : someDone ? `▶ Carry on · ${left.minutes} min` : `▶ Play my routine · ${left.minutes} min`;
        }
        function prPlayMine() {
          const items = prMyItems();
          const today = todayKey();
          let run = PLN.runSteps(pr.progress, items, { today, skipDone: true });
          if (!run.steps.length) run = PLN.runSteps(pr.progress, items, { today });
          if (!run.steps.length) return;
          $p('prRunDone').hidden = true;
          pr.routine = { routine: { name: 'My routine', steps: run.steps }, step: 0, mine: true };
          prRoutineStep();
        }
        // an item: open it (5.44.0: its chords, the exercise's last-used rest; a change is kept as you make it); a song: its plan
        function prOpenItem(item) {
          if (item.song) { prShowSong(item.song); return; }   // 5.8: its page
          prOpen(item.id, { item: item.key });
        }
        // in an exercise, outside a run: it's in My routine, or + Add to my routine
        function prShowMineNote() {
          const box = $p('prPlanNote');
          if (pr.view !== 'player' || pr.routine || !pr.progress) return;
          const items = prMyItems();
          const item = pr.editItem ? items.find((it) => it.key === pr.editItem) : null;
          const row = document.createElement('div');
          row.className = 'pr-mine-note';
          const say = Object.assign(document.createElement('span'), { className: 'pr-mine-say', role: 'status' });
          const b = Object.assign(document.createElement('button'), { type: 'button' });
          // 5.44.0: an item keeps its chords as you change them, and the rest is the exercise's: nothing to save
          if (item) {
            say.textContent = '✓ In my routine';
            row.append(say);
          } else {
            b.textContent = '+ Add to my routine';
            b.title = 'Add this exercise to My routine, with these chords (ticked)';
            b.addEventListener('click', () => {
              const id = pr.exId;
              const key = PLN.newKey(id);
              prMyItems().push({ key, id, minutes: id === 'one-minute' ? 1 : 3, settings: prPick(prCaptureSettings(), ITEM_IDS), on: true });   // (not the list as drawn: a save since may have replaced it)
              prSaveProgress();
              pr.editItem = key;
              pr.ctx = { item: key, own: ITEM_IDS };
              prShowMineNote();
            });
            row.append(say, b);
          }
          box.replaceChildren(row);
          box.hidden = false;
        }
        // 5.6: + Add, in Exercises: an exercise into My routine, as often as you like (One-minute
        // changes for Am → F and again for C → G7, say): each copy keeps its own settings
        function prAddItem(id, minutes = 3) {
          const items = prMyItems();
          const saved = pr.progress.preferences?.[prPrefKey(id, prFamily())];
          const item = { key: PLN.newKey(id), id, minutes: id === 'one-minute' ? 1 : minutes, on: true, ...(saved ? { settings: prPick(saved, ITEM_IDS) } : {}) };
          items.push(item);
          prSaveProgress();
          prRenderRoutine();
          prRenderSuggestions();
          return item;
        }
        const prCountInRoutine = (id) => (pr.progress ? prMyItems().filter((it) => it.id === id).length : 0);
        const prInRoutineText = (n) => (n ? `✓ In my routine${n > 1 ? ` ×${n}` : ''}` : '');
        function prRenderAddCounts() {
          for (const c of practiceEl.querySelectorAll('.pr-card-count[data-ex]')) c.textContent = prInRoutineText(prCountInRoutine(c.dataset.ex));
        }
        function prAddFoot(id, title) {
          const foot = document.createElement('div');
          foot.className = 'pr-card-foot';
          const count = Object.assign(document.createElement('span'), { className: 'pr-card-count', role: 'status' });
          count.dataset.ex = id;
          const add = Object.assign(document.createElement('button'), { type: 'button', className: 'pr-card-add', textContent: '+ Add' });
          add.title = `Add ${title} to My routine. Add it again for another copy with other settings (other chords, say)`;
          add.setAttribute('aria-label', `Add ${title} to my routine`);
          const plain = () => { count.textContent = prInRoutineText(prCountInRoutine(id)); foot.replaceChildren(count, add); };
          add.addEventListener('click', () => {
            const form = document.createElement('div');
            form.className = 'pr-add-form';
            const parts = [];
            let mins = null;
            if (id !== 'one-minute') {
              mins = document.createElement('select');
              mins.setAttribute('aria-label', `Minutes for ${title}`);
              mins.append(...[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((m) => new Option(`${m} min`, String(m))));
              mins.value = '3';
              parts.push(mins);
            }
            const yes = Object.assign(document.createElement('button'), { type: 'button', className: 'primary', textContent: 'Add' });
            yes.title = 'Into My routine, ticked';
            yes.addEventListener('click', () => { prAddItem(id, Number(mins?.value || 3)); plain(); count.textContent = `${prInRoutineText(prCountInRoutine(id))} · added`; add.focus(); });
            const setUp = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Add and set it up…' });
            setUp.title = 'Add it, then open it to choose its chords';
            setUp.addEventListener('click', () => { const item = prAddItem(id, Number(mins?.value || 3)); prOpen(id, { item: item.key }); });
            const no = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Cancel' });
            no.addEventListener('click', () => { plain(); add.focus(); });
            form.append(...parts, yes, setUp, no);
            foot.replaceChildren(form);
            yes.focus();
          });
          plain();
          return foot;
        }
        // the app suggests; you choose (Not now: not for a week)
        function prRenderSuggestions() {
          const box = $p('prSuggestions');
          const list = PLN.suggestions(pr.progress, todayKey());
          box.replaceChildren(...list.map((sg) => {
            const card = document.createElement('div');
            card.className = 'pr-suggestion';
            const text = Object.assign(document.createElement('p'), { textContent: sg.text });
            text.prepend(Object.assign(document.createElement('b'), { textContent: 'Suggestion: ' }));
            const yes = Object.assign(document.createElement('button'), { type: 'button', className: 'primary', textContent: sg.add ? 'Add' : 'Tick it' });
            yes.addEventListener('click', () => {
              const items = prMyItems();
              if (sg.add) items.push({ key: sg.add.song ? `song:${sg.add.song}` : PLN.newKey(sg.add.id), ...sg.add });
              else { const it = items.find((x) => x.key === sg.tick); if (it) it.on = true; }
              prSaveProgress();
              prRenderHome();
            });
            const no = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Not now' });
            no.title = 'Hide this suggestion for a week';
            no.addEventListener('click', () => { pr.progress.dismissed = { ...(pr.progress.dismissed || {}), [sg.key]: todayKey() }; prSaveProgress(); prRenderSuggestions(); });
            const row = document.createElement('span');
            row.className = 'pr-suggestion-actions';
            row.append(yes, no);
            card.append(text, row);
            return card;
          }));
        }
        // ── History: your week, a trend, and every day (from the log of sessions, 5.3) ──
        function prRenderHistory() {
          prRenderWeek();
          prRenderTrend();
          if (!$p('prHistoryDays').hidden) prRenderHistoryDays();
        }
        function prTrendPick() {
          // the one-minute pair you played last, else the exercise you've played most with a tempo
          const log = pr.progress.log || [];
          const lastScore = [...log].reverse().find((e) => e.id === 'one-minute' && typeof e.score === 'number');
          if (lastScore) return { id: 'one-minute', label: lastScore.label || '', name: `One-minute changes ${String(lastScore.label || '').replace('>', ' → ')}`, unit: 'changes in a minute' };
          const counts = new Map();
          for (const e of log) if (e.tempo || e.clean) counts.set(e.id, (counts.get(e.id) || 0) + 1);
          const top = [...counts].sort((a, b) => b[1] - a[1])[0];
          return top ? { id: top[0], label: null, name: prExTitle(top[0]), unit: 'bpm' } : null;
        }
        function prRenderTrend() {
          const box = $p('prTrend');
          const pick = prTrendPick();
          const points = pick ? PLN.trend(pr.progress, pick.id, { label: pick.label }) : [];
          if (!pick || points.length < 2) {
            box.innerHTML = `<p class="muted pr-trend-empty">${pick ? `${escapeHtmlText(pick.name)}: play it on another day to see a trend.` : 'Your results show here as a line once you’ve played on a few days: one-minute scores, or the tempo you played cleanly.'}</p>`;
            return;
          }
          const values = points.map((x) => x.value);
          const lo = Math.min(...values); const hi = Math.max(...values);
          const span = hi - lo || 1;
          const w = 300; const h = 56;
          const xy = points.map((pt, i) => [Math.round((i / (points.length - 1)) * (w - 8)) + 4, Math.round(h - 6 - ((pt.value - lo) / span) * (h - 14))]);
          box.innerHTML = `<div class="pr-trend-head"><span>${escapeHtmlText(pick.name)}</span><b>${values[0]} → ${values[values.length - 1]}</b></div>
            <svg class="pr-trend-line" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${escapeHtmlText(`${pick.name}: ${values.join(', ')} ${pick.unit}`)}"><polyline points="${xy.map((p) => p.join(',')).join(' ')}" /><circle cx="${xy[xy.length - 1][0]}" cy="${xy[xy.length - 1][1]}" r="3.5" /></svg>
            <span class="muted pr-trend-note">Best each day, ${points.length} days · ${escapeHtmlText(pick.unit)}</span>`;
        }
        function prRenderHistoryDays() {
          const box = $p('prHistoryDays');
          const days = PLN.historyDays(pr.progress, { days: 60 });
          if (!days.length) { box.innerHTML = '<p class="muted">Nothing yet. Each exercise you play is kept here, day by day.</p>'; return; }
          box.innerHTML = days.map((d) => `<div class="pr-day-block"><h3>${escapeHtmlText(prDayLabel(d.date))}<span class="muted"> · ${PP.formatMinutes(d.seconds)}</span></h3><ul>${d.lines.map((l) => {
            const bits = [];
            if (typeof l.score === 'number' && l.score !== null) bits.push(PL.EXERCISES.find((x) => x.id === l.id)?.mode === 'quiz' ? `${l.score} of ${EQ.QUESTIONS}` : `${l.score} changes`);
            if (l.clean) bits.push(`✓ clean ${l.clean > 1 ? `${l.clean} times ` : ''}at ${l.tempo}`);
            else if (l.tempo) bits.push(`${l.tempo} bpm`);
            if (l.seconds) bits.push(PP.formatMinutes(l.seconds));
            const title = prExTitle(l.id);
            const name = `${title}${l.label && l.label !== title ? `${PL.EXERCISES.find((x) => x.id === l.id)?.mode === 'quiz' ? ':' : ''} ${l.label.replace('>', ' → ')}` : ''}`;   // 5.72.0: a listening exercise's level
            return `<li><span>${l.song ? `<span class="muted">${escapeHtmlText(l.song)}:</span> ` : ''}${escapeHtmlText(name)}</span><span class="muted">${escapeHtmlText(bits.join(' · '))}</span></li>`;
          }).join('')}</ul></div>`).join('');
        }
        function prRenderWeek() {
          const today = todayKey();
          const days = PLN.week(pr.progress, today);
          const streak = PP.streak(pr.progress, today);
          const secs = PP.todaySeconds(pr.progress, today);
          const tried = PLN.tried(pr.progress);
          $p('prWeek').innerHTML = `<span class="pr-kicker">Your week</span>
            <div class="pr-week-days">${days.map((d) => `<span class="pr-day${d.seconds ? ' on' : ''}${d.today ? ' today' : ''}" title="${d.seconds ? PP.formatMinutes(d.seconds) : 'No practice'}"><i>${d.seconds ? '✓' : ''}</i><b>${d.letter}</b></span>`).join('')}</div>
            <p class="pr-week-line"><strong>${secs ? PP.formatMinutes(secs) + ' today' : 'Nothing yet today'}</strong>${streak > 1 ? ` · ${streak} days in a row` : ''}</p>
            <p class="pr-week-line muted">${tried} of ${PL.EXERCISES.length} exercises tried</p>`;
        }
        // Getting started: a suggested order for a beginner (nothing is locked). The next step stands out; done steps are ticked.
        function prRenderPath() {
          const steps = PLN.pathState(pr.progress);
          const doneCount = steps.filter((x) => x.state === 'done').length;
          $p('prPathNote').textContent = doneCount === steps.length ? 'All done ✓' : `${doneCount} of ${steps.length} done.`;
          pr.pathDone = doneCount === steps.length;
          $p('prPath').replaceChildren(...steps.map((st) => {
            const li = document.createElement('li');
            const b = document.createElement('button');
            b.type = 'button'; b.className = `pr-path-step ${st.state}`; b.dataset.ex = st.id; b.style.setProperty('--pr-cat', prColour(st.cat));
            b.title = st.why;
            b.innerHTML = `<span class="pr-path-num">${st.number}</span>${st.state === 'done' ? '<span class="pr-path-tick" aria-label="done">✓</span>' : ''}<span class="pr-path-words"><strong>${escapeHtmlText(st.name)}</strong><span>${escapeHtmlText(st.state === 'next' ? st.why : prExerciseFor(PL.EXERCISES.find((x) => x.id === st.id)).title)}</span></span>`;
            b.addEventListener('click', () => prOpen(st.id));
            li.append(b, prAddFoot(st.id, st.name));   // 5.6
            return li;
          }));
        }
        function prUpdateMobile() {
          const visible = pr.view === 'player';
          $p('prSettingsToggle').hidden = !visible;
          $p('prMobileGo').hidden = !visible;
          $p('prMobileTempo').textContent = pr.mode === 'oneminute' ? '60 seconds' : pr.mode === 'quiz' ? '10 questions' : prTempo() + ' bpm';
          $p('prMobileStart').disabled = $p('prStart').disabled;
          $p('prMobileStop').disabled = $p('prStop').disabled;
          $p('prMobileSlower').hidden = $p('prMobileFaster').hidden = pr.mode === 'oneminute' || pr.mode === 'quiz';
          // 5.60.0 (the 5.58 review: Step by step was stuck on a phone): Next note, and at the end Now try
          // it in time, take Start's place in the phone's bar too; no speed to set while it runs
          const stepNext = $p('prStepNext');
          const stepping = Boolean(pr.step || pr.echo) && !stepNext.hidden;
          $p('prMobileStepNext').hidden = !stepping;
          $p('prMobileStepNext').textContent = stepNext.textContent;
          $p('prMobileStepNext').disabled = stepNext.disabled;
          $p('prMobileEchoAgain').hidden = !pr.echo;   // 5.70.0: call and response: in the tempo's place
          $p('prMobileEchoAgain').disabled = $p('prEchoAgain').disabled;
          $p('prMobileGo').classList.toggle('echo', Boolean(pr.echo));
          $p('prMobileStart').hidden = stepping;
          $p('prMobileTempo').parentElement.hidden = pr.mode === 'oneminute' ? false : prStepMode();
        }
        // 5.60.0: Step by step (the picking, scale and finger exercises; not Ear): no clock, so the aim
        // says so rather than "in time"
        const prStepMode = () => (pr.mode === 'notes' || pr.mode === 'spider') && $p('prSound')?.value === 'step' && $p('prNotesKind')?.value !== 'ear';
        function prGoalShow() {
          if (!pr.exId) return;
          $p('prGoal').textContent = prStepMode() ? 'Play each note clearly, one at a time. No clock: take your time.' : window.ukemusic.practiceHelp.forExercise(pr.exId).goal;
        }
        // ── The menu ──
        function prRenderHome() {
          prLoadProgress();
          prRefreshToday();
          prRenderMine();   // 5.3: My Practice (it was Today's practice, Carry on with and Practise a song)
          prRenderPath();
          for (const holder of practiceEl.querySelectorAll('.pr-foot-pic[data-pic]')) if (!holder.firstChild) holder.innerHTML = PIC.named(holder.dataset.pic);
          prUpdateMobile();
          if (pr.cat === 'routine') pr.cat = 'warmup';   // 5.3: routines are My routine now
          if (!pr.cat) pr.cat = pr.pathDone ? 'warmup' : 'start';   // 5.6: Getting started first, until it's done
          const START = { id: 'start', name: 'Getting started', aim: '', colour: 'var(--accent)' };
          $p('prCats').replaceChildren(...[START, ...PL.CATEGORIES.filter((c) => c.id !== 'routine')].map((c) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `pr-cat${c.id === pr.cat ? ' active' : ''}`;
            b.dataset.cat = c.id;
            b.style.setProperty('--pr-cat', c.colour || prColour(c.id));
            b.setAttribute('aria-pressed', String(c.id === pr.cat));
            const count = c.id === 'start' ? $p('prPath').children.length : PL.EXERCISES.filter((e) => e.cat === c.id).length;
            b.innerHTML = `<span class="pr-cat-dot" aria-hidden="true"></span><span>${escapeHtmlText(c.name)}</span><span class="pr-cat-count">${count}</span>`;
            b.addEventListener('click', () => { pr.cat = c.id; prRenderHome(); });
            return b;
          }));
          const cat = pr.cat === 'start' ? START : (PL.CATEGORIES.find((c) => c.id === pr.cat) || PL.CATEGORIES[0]);
          $p('prCatTitle').textContent = cat.name;
          $p('prCatAim').textContent = cat.aim;
          $p('prPathSection').hidden = cat.id !== 'start';
          practiceEl.querySelector('.pr-home-main').style.setProperty('--pr-cat', cat.colour || prColour(cat.id));
          // 5.6: a card opens the exercise; its + Add puts it in My routine (again and again, if you like)
          $p('prCards').replaceChildren(...PL.EXERCISES.filter((x) => x.cat === cat.id).map((x) => prExerciseFor(x)).map((e) => {
            const card = document.createElement('article');
            card.className = 'pr-card';
            card.dataset.ex = e.id;
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'pr-card-open';
            const p = pr.progress.exercises[e.id];
            const meta = [];
            if (p && p.last_date) meta.push(`last ${p.last_date.slice(5).split('-').reverse().join('/')}`);
            if (p && p.last_tempo) meta.push(`${p.last_tempo} bpm`);
            const best = p?.contexts?.[p.last_context]?.best_tempo;
            if (best) meta.push(`best ${best} bpm for last setup`);
            else if (p?.best_tempo) meta.push(`earlier best ${p.best_tempo} bpm`);
            if (e.mode === 'oneminute') {
              const pair = p?.scores?.[p.scores.length - 1]?.label;
              const best = PP.bestScore(pr.progress, e.id, pair || null);
              if (best !== null) meta.push(`best ${best} changes${pair ? ' (' + pair.replace('>', ' → ') + ')' : ''}`);
            }
            if (e.mode === 'quiz' && p?.scores?.length) { const last = p.scores[p.scores.length - 1]; meta.push(`${last.label && last.label !== e.title ? `${last.label}: ` : ''}${last.count} of ${EQ.QUESTIONS}`); }
            if (p && p.seconds) meta.push(PP.formatMinutes(p.seconds));
            const state = PLN.cardState(pr.progress, e.id);
            card.classList.add(`pr-card-${state}`);   // 5.8.1: was pr-clean, the That was clean button's class: a clean card became a green circle
            open.innerHTML = `<span class="pr-card-pic">${PIC.forExercise(e, prFamily())}<span class="pr-state ${state}">${{ new: 'New', tried: 'Started', clean: '✓ Clean' }[state]}</span></span>
              <span class="pr-card-top"><strong>${escapeHtmlText(e.title)}</strong><span class="pr-badge ${e.level.toLowerCase()}">${e.level}</span></span>
              <span class="pr-card-aim">${escapeHtmlText(e.aim)}</span>
              <span class="pr-card-meta">${meta.length ? escapeHtmlText(meta.join(' · ')) : 'Not tried yet'}</span>`;
            open.addEventListener('click', () => prOpen(e.id));
            card.append(open, prAddFoot(e.id, e.title));
            return card;
          }));
          if (cat.id === 'chords') $p('prCards').appendChild(prChartCard());
        }
        // ── 4.61: Chords by key, to print: two pages for your instrument (src/key-charts.js) ──
        function prChartCard() {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'pr-card pr-card-print';
          card.id = 'prChartPrint';
          const name = window.ukemusic.instrument(prInstrument()).name;
          card.innerHTML = `<span class="pr-card-pic">${PIC.named('numerals')}<span class="pr-state new">To print</span></span><span class="pr-card-top"><strong>Chords by key, to print</strong><span class="pr-badge beginner">Sheet</span></span>
              <span class="pr-card-aim">Two pages for ${escapeHtmlText(name)}: the chords that belong together in each key, and the common progressions written out in every key, major and minor.</span>
              <span class="pr-card-meta">${window.ukemusic.isWeb ? 'Opens your browser\'s Print (save as PDF there)' : 'A PDF in your songs folder, in Practice sheets'}</span>`;
          card.addEventListener('click', prPrintChart);
          return card;
        }
        async function prPrintChart() {
          const inst = window.ukemusic.instrument(prInstrument());
          const html = window.ukemusic.keyCharts.chartHtml({ instrumentId: inst.id, instrumentName: inst.name, diagram: (name) => prDiagram(name, null, null, { named: true }) });
          if (window.ukemusic.isWeb) {
            const frame = document.createElement('iframe');
            frame.title = 'Print chords by key';
            frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px';
            frame.onload = () => { frame.contentWindow.addEventListener('afterprint', () => frame.remove(), { once: true }); frame.contentWindow.focus(); frame.contentWindow.print(); };
            frame.srcdoc = html;
            document.body.append(frame);
            return;
          }
          const meta = $p('prChartPrint')?.querySelector('.pr-card-meta');
          if (meta) meta.textContent = 'Making the PDF…';
          try {
            const file = await window.ukemusic.practiceChartPdf({ songsFolder: songsFolder(), fileName: `Chords by key (${inst.name}).pdf`, html });
            if (meta) meta.textContent = file ? `Saved: ${file}` : 'Not saved';
          } catch (error) {
            if (meta) meta.textContent = `Couldn't make the PDF: ${String(error.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`;
          }
        }
        // 4.88: the screen stays on in an exercise (an iPad or a phone dims while your hands are on the strings)
        async function prKeepAwake(on) {
          pr.wantAwake = on;
          try {
            if (on && !pr.wake && navigator.wakeLock && document.visibilityState === 'visible') {
              const wake = await navigator.wakeLock.request('screen');
              if (!pr.wantAwake) { wake.release(); return; }
              pr.wake = wake;
              wake.addEventListener('release', () => { if (pr.wake === wake) pr.wake = null; });
            } else if (!on && pr.wake) {
              const wake = pr.wake;
              pr.wake = null;
              await wake.release();
            }
          } catch (_error) { /* the screen may dim: nothing else to do */ }
        }
        document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'visible' && pr.wantAwake) prKeepAwake(true); });
        function prShowHome() {
          prKeepAwake(false);
          prSaveSettings();
          prCancelAttempt();
          prSessionEnd();
          prDelayShow(false);   // 5.4
          pr.view = 'home';
          pr.exId = null;
          pr.editItem = null;
          pr.ctx = null;
          pr.songInstrument = null;   // 5.45.0: home: your instrument
          prSyncInstrument();
          if (!pr.routine) $p('prPlanNote').hidden = true;   // 5.3: My Practice's note goes with the exercise
          $p('prHome').hidden = false;
          practiceEl.querySelector('.practice-body').hidden = true;
          $p('prBack').hidden = true;
          $p('prLevel').hidden = true;
          $p('prTimer').hidden = true;
          $p('prClean').hidden = true;
          $p('prTitle').textContent = 'My Practice';
          practiceEl.dataset.view = 'home';
          practiceEl.style.removeProperty('--pr-cat');
          prRenderHome();
          $p('prHelpButton').focus();
          prIntro('tour');
        }

        // 5.8.1: ← says where it goes: the song's page, Today, or the tab you opened the exercise from
        function prBackLabel() {
          const r = pr.routine;
          const tabs = { routine: 'Today', exercises: 'Exercises', songs: 'Songs', history: 'History' };
          const to = r && r.songTitle && !r.mine ? r.songTitle : (r && r.mine ? 'Today' : tabs[pr.mineTab] || 'My Practice');
          const btn = $p('prBack');
          const label = btn.querySelector?.('.pr-wide-label');
          if (label) label.textContent = ` ${to}`;
          btn.title = r ? `Stop here and go back to ${r.songTitle && !r.mine ? `${to}'s page` : 'Today'} (Esc)` : `Back to ${to} (Esc)`;
          btn.setAttribute?.('aria-label', `Back to ${to}`);
        }
        // Open an exercise: its trainer, with its preset (and your last tempo)
        function prOpen(exId, { keepGoing = false, settings = null, reset = false, item = null, song = null } = {}) {
          if (!PL.EXERCISES.some((x) => x.id === exId)) return;
          pr.passage = null;   // 4.99.21: a song's passage is only for its plan step
          if (!reset) prSaveSettings();
          prEarTestShow(false);
          prCancelAttempt();
          prSessionEnd();
          pr.editItem = pr.routine ? null : item;   // 5.3: opened from My routine (its settings), or trying it out
          // 5.43.0: from a song: the exercise's own settings, then the song's values over them
          pr.ctx = song ? { song: song.title, key: song.key, own: [...new Set([...Object.keys(song.values || {}), ...(song.from ? CHANGE_IDS : []), ...(song.strum ? ['prStrum', 'prStrumOwn'] : [])])] } : null;
          // 5.44.0: a routine item (or a step of an older routine): its chords, then the exercise's last-used rest
          const itemNow = item && pr.progress ? prMyItems().find((it) => it.key === item) : null;
          if (!song && (itemNow || settings)) { pr.ctx = { item: itemNow ? item : null, own: ITEM_IDS }; settings = prPick(itemNow ? itemNow.settings : settings, ITEM_IDS); }
          prSetup();
          pr.openArgs = { exId, item, song, settings };   // 5.45.0: to open it again on another instrument
          pr.songInstrument = song && prMainInstrument(prShapesOf(song.instrument)) ? prShapesOf(song.instrument) : null;
          prSyncInstrument();
          const e = prExerciseFor(PL.EXERCISES.find((x) => x.id === exId)); // its chords and keys for your instrument (4.60)
          pr.restoring = true;
          prApplySettings(pr.defaults);
          pr.view = 'player';
          pr.exId = e.id;
          pr.exDef = e;
          prKeepAwake(true);
          practiceEl.dataset.view = 'player';
          practiceEl.style.setProperty('--pr-cat', prColour(e.cat));
          $p('prHome').hidden = true;
          practiceEl.querySelector('.practice-body').hidden = false;
          $p('prBack').hidden = false;
          prBackLabel();
          $p('prTitle').textContent = e.title;
          $p('prLevel').textContent = e.level;
          $p('prLevel').className = `pr-level pr-badge ${e.level.toLowerCase()}`;
          $p('prLevel').hidden = false;
          $p('prTimer').hidden = false;
          $p('prTimer').textContent = '⏱ 0:00';
          pr.finishedSeconds = 0;
          $p('prClean').hidden = ['oneminute', 'metronome', 'noodle', 'quiz'].includes(e.mode);
          pr.cleanHeard = e.id === 'change-beat' || STRUM4.includes(e.mode);   // 5.35.0: strumming too (the score marks each round)   // 5.4: heard there, when the microphone and the timing are on (prShowClean)
          prShowMode(e.mode, { quiet: true });
          prRenderChips();   // 5.53.0: for this instrument
          prListenTitle(e);   // 5.53.0: what the microphone hears here
          if (e.mode === 'spider' || e.mode === 'notes') $p('prBars').value = '2';   // 5.40.0: twice round, then the card's own or yours (it kept the 8 bars of the last chord exercise)
          for (const row of practiceEl.querySelectorAll('.pr-memory-row')) row.hidden = !e.memory; // 4.61
          for (const row of practiceEl.querySelectorAll('.pr-strum-extra')) row.hidden = !['learn-strum', 'strum-switch', 'metronome-strum'].includes(e.id); // 4.99.5
          // 5.3: Changes on the beat: the click on 1 (off by default), and listening, as in One-minute changes
          for (const row of practiceEl.querySelectorAll('.pr-beat-extra')) row.hidden = e.id !== 'change-beat';
          // 5.56.0: every 2 bars is for Chord switching and Barre chords; Changes on the beat listens bar by bar
          const everyTwo = $p('prEvery')?.querySelector?.('option[value="two"]');
          if (everyTwo) everyTwo.hidden = e.id === 'change-beat';
          const listenRow = practiceEl.querySelector('.pr-listen-row');
          if (listenRow) listenRow.hidden = !(e.mode === 'oneminute' || STRUM4.includes(e.mode));   // 5.5: strumming too; 5.36.0: every chord exercise
          for (const row of practiceEl.querySelectorAll('.pr-rhythm-extra')) row.hidden = !STRUM4.includes(e.mode) || e.id === 'change-beat';   // 5.36.0: the chord changes listen stroke by stroke too
          if ($p('prBeatHeard')) $p('prBeatHeard').hidden = true;
          if ($p('prRhythm')) $p('prRhythm').hidden = true;   // 5.10: the last strum exercise's result doesn't stay on another one
          prDelayShow(false);   // 5.10: nor its timing check (in a routine, one step opens the next)
          for (const [id, value] of Object.entries(e.set || {})) {
            const el = $p(id);
            if (!el) continue;
            if (el.type === 'checkbox') el.checked = Boolean(value);
            else if (el.tagName === 'SELECT' && ![...el.options].some((o) => o.value === String(value))) {
              if (id === 'prStrum') {
                el.value = 'own';
                $p('prStrumOwn').value = String(value);
              } else {
                el.appendChild(new Option(String(value), String(value)));
                el.value = String(value);
              }
            } else el.value = String(value);
          }
          if (!(e.set && e.set.prSpeedUp)) $p('prSpeedUp').value = STRUM4.includes(e.mode) ? 'off' : 'each';   // 5.42.1 (Mark): picking speeds up after each round; strumming and the chord exercises start with it off
          if (e.set && e.set.prProgression !== undefined) prApplyProgression();
          pr.prefFamily = prFamily();
          const saved = pr.progress?.preferences?.[prPrefKey(e.id)];
          if (reset !== true) prApplySettings(prMigrate(pr.ctx ? saved : settings || saved, e.mode, e.id, pr.prefFamily));   // 5.46.0: reset 'song' keeps the exercise's
          if (pr.ctx && !song) prApplySettings(settings);   // an item's chords are its own, reset or not
          if (song) {
            prApplySettings(song.values);
            if (song.from && song.to) prSetExerciseChange(song.from, song.to);
            if (song.strum) {
              const sel = $p('prStrum');
              if ([...sel.options].some((o) => o.value === song.strum)) sel.value = song.strum;
              else { sel.value = 'own'; $p('prStrumOwn').value = song.strum; }
              sel.dispatchEvent(new Event('change'));
            }
            if (reset !== 'song') prApplySettings(prPick(prSongSaved(song.title, song.key), pr.ctx.own));
          }
          prSetupApply();   // 5.40.0
          if (e.id === 'change-beat' && $p('prEvery')?.value === 'two') $p('prEvery').value = 'bar';   // 5.56.0
          prSpiderMoveFromTicks();
          // 5.1: counting by listening is one choice for every exercise and instrument, kept when you change it
          const listen = pr.progress?.preferences?.micListen;
          if (typeof listen === 'boolean') $p('prListen').checked = listen;
          pr.restoring = false;
          pr.baseTempo = prTempo();
          if (keepGoing && $p('prBars').querySelector('option[value="0"]')) {
            if (pr.ctx) pr.ctx.bars = $p('prBars').value;
            $p('prBars').value = '0';
          }
          $p('prNoodleSave').hidden = !e.create;
          pr.shown = {};
          pr.fret = null;
          prKindRows();
          prPreview();
          pr.earCache = null;
          pr.earRepeat = false;
          pr.echoRow = 0;   // 5.70.0
          pr.cleanReady = false;
          $p('prClean').disabled = true;
          prGoalShow();   // 5.60.0: Step by step has its own
          $p('prSaveStatus').textContent = '';
          // 4.87: the settings stay open beside the exercise where there's room, and out of the way where there isn't
          prSettingsOpen(Boolean(window.matchMedia?.('(min-width: 1100px)').matches));
          prUpdateMobile();
          prShowMineNote();   // 5.3: In my routine, or + Add to my routine
          prResetRow();   // 5.46.0
          prShowClean();   // 5.4
          $p('prHelpButton').focus();
          prIntro(e.mode);
        }
        function prSettingsOpen(open) {
          practiceEl.classList.toggle('pr-settings-open', open);
          $p('prSettingsLabel').textContent = open ? ' Hide settings' : ' Settings';
          $p('prSettingsToggle').setAttribute('aria-expanded', String(open));
        }
        // The first time My Practice opens, and the first time each kind of exercise does: its slides
        function prIntro(key) {
          if (!pr.progress || pr.restoring) return;
          if (pr.routine || pr.songPlanOpening) return;   // 4.99.20: not in the middle of a plan (a line above the exercise says ? explains it)
          pr.progress.seen = pr.progress.seen || {};
          if (pr.progress.seen[key]) return;
          pr.progress.seen[key] = true;
          prSaveProgress();
          prHelp();
        }

        // ── 5.46.0 (the settings plan): Reset this exercise, Back to song settings, Reset all exercise settings ──
        // Reset this exercise: its settings for this instrument back to how it started (not My setup, history,
        // songs, a routine item's chords or a song's values). Back to song settings: a song's step as the song
        // has it. Both ask first, and offer Undo for a while after.
        function prResetRow(state = null) {
          const row = $p('prResetRow');
          if (!row) return;
          clearTimeout(pr.resetTimer);
          const button = (text, fn, cls = '') => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className: cls }); b.addEventListener('click', fn); return b; };
          if (state?.ask) {
            row.replaceChildren(button(state.ask === 'song' ? 'Back to song settings' : 'Reset to how it started', () => prResetDo(state.ask), 'pr-danger'), button('Cancel', () => { prResetRow(); $p(state.ask === 'song' ? 'prSongReset' : 'prReset')?.focus(); }));
            row.firstChild.focus();
            return;
          }
          if (state?.undo) {
            const say = Object.assign(document.createElement('span'), { role: 'status', textContent: 'Reset.' });
            row.replaceChildren(say, button('Undo', () => { state.undo(); prResetRow(); }));
            pr.resetTimer = setTimeout(() => { const had = row.contains(document.activeElement); prResetRow(); if (had) $p('prReset')?.focus(); }, 12000);
            return;
          }
          const reset = button('Reset this exercise', () => prResetAsk('exercise'));
          reset.id = 'prReset';
          const song = button('Back to song settings', () => prResetAsk('song'));
          song.id = 'prSongReset';
          song.hidden = !pr.ctx?.song;
          row.replaceChildren(reset, song);
        }
        function prResetAsk(kind) { prResetRow({ ask: kind }); }
        function prResetDo(kind) {
          if (!pr.exId || !pr.progress) return;
          const a = pr.openArgs || { exId: pr.exId };
          const reopen = (extra = {}) => prOpen(a.exId, { item: a.item, song: a.song, settings: a.settings, keepGoing: Boolean(pr.routine), ...extra });
          const prefs = pr.progress.preferences = pr.progress.preferences || {};
          const songs = pr.progress.songSettings = pr.progress.songSettings || {};
          let undo;
          if (kind === 'song' && pr.ctx?.song) {
            const title = pr.ctx.song, key = pr.ctx.key;
            const was = songs[title]?.[key];
            if (songs[title]) delete songs[title][key];
            prSaveProgress();
            reopen({ reset: 'song' });
            prSaveSettings();
            undo = () => { const now = pr.progress.songSettings = pr.progress.songSettings || {}; if (was) { now[title] = now[title] || {}; now[title][key] = was; prSaveProgress(); } pr.restoring = true; reopen(); };   // (pr.progress's parts are fresh after a save; restoring: what's on screen isn't saved over it first)   // (restoring: what's on screen isn't saved over it first)
          } else {
            const key = prPrefKey(pr.exId);
            const was = prefs[key];
            delete prefs[key];
            prSaveProgress();
            reopen({ reset: true });
            prSaveSettings();
            undo = () => { const now = pr.progress.preferences = pr.progress.preferences || {}; if (was) now[key] = was; else delete now[key]; prSaveProgress(); pr.restoring = true; reopen(); };
          }
          prResetRow({ undo });
          $p('prResetRow').querySelector('button')?.focus();
        }
        // Reset all exercise settings (History → Keep your practice safe): every exercise's settings, for
        // every instrument, and the songs' values. Not My setup, the instrument, history, routines or songs.
        function prResetAllAsk() {
          const at = $p('prResetAll');
          const status = $p('prStorageStatus');
          if (at.dataset.ask !== 'yes') {
            at.dataset.ask = 'yes';
            at.textContent = 'Reset all exercise settings: are you sure?';
            at.classList.add('pr-danger');
            clearTimeout(pr.resetAllTimer);
            pr.resetAllTimer = setTimeout(() => { delete at.dataset.ask; at.textContent = 'Reset all exercise settings'; at.classList.remove('pr-danger'); }, 8000);
            return;
          }
          clearTimeout(pr.resetAllTimer);
          delete at.dataset.ask;
          at.textContent = 'Reset all exercise settings';
          at.classList.remove('pr-danger');
          const prefs = pr.progress.preferences || {};
          const KEEP = ['setup', 'micListen', 'instrument'];
          pr.progress.preferences = Object.fromEntries(Object.entries(prefs).filter(([k]) => KEEP.includes(k)));
          pr.progress.songSettings = {};
          prSaveProgress();
          status.textContent = 'Every exercise is back to how it started.';
        }

        // ── Routines: what an item's settings are, in a few words ──
        function prSettingsDescription(id, settings) {
          const e = PL.EXERCISES.find((item) => item.id === id);
          if (!e) return '';
          const saved = prMigrate(pr.progress?.preferences?.[prPrefKey(id, prFamily())], e.mode, id, prFamily()) || {};
          const values = { ...prExerciseFor(e).set, ...saved, ...prPick(settings, ITEM_IDS) };   // 5.44.0: the item's chords, with the exercise's settings as they are now
          const parts = []; // (the instrument is yours, not the routine's: 4.60)
          if (['change','oneminute'].includes(e.mode)) parts.push((values.prFromRoot || 'C') + (values.prFromType || '') + ' → ' + (values.prToRoot || 'F') + (values.prToType || ''));
          if (e.mode === 'strum') parts.push(values.prChords || 'C', values.prStrum === 'own' ? values.prStrumOwn : values.prStrum);
          if (e.mode === 'spider') parts.push('start at fret ' + (values.prStartFret || 1));
          if (e.mode === 'drill') parts.push(values.prDrillSet);
          if (e.mode === 'blues') parts.push(values.prBluesKey && 'key ' + values.prBluesKey);
          if (e.mode === 'noodle') parts.push(values.prNoodleKey && 'key ' + values.prNoodleKey, PL.NOODLE_SETS[values.prNoodleNotes]?.name);
          if (e.mode === 'notes') parts.push(values.prNotesKind === 'picking' ? values.prPickChords : values.prScaleRoot && 'key ' + values.prScaleRoot);
          if (e.id === 'change-beat') parts.push({ bar: 'every bar', half: 'every 2 beats', beat: 'every beat' }[values.prEvery] || 'every bar');
          if (e.id === 'chord-change' && values.prEvery && values.prEvery !== 'two') parts.push({ bar: 'every bar', half: 'every 2 beats', beat: 'every beat' }[values.prEvery]);   // 5.56.0
          if (e.mode === 'quiz') parts.push(EQ.kindOf(e.quiz).levels ? EQ.labelOf(e.quiz, values.prQuizLevel) : '', e.quiz === 'song' ? values.prQuizChords : '');
          if (!['oneminute', 'quiz'].includes(e.mode) && values.prTempo) parts.push(values.prTempo + ' bpm');
          return parts.filter(Boolean).join(' · ') || e.aim;
        }
        // ── 4.99.6: Practise a song (src/song-practice.js): a song's plan runs as a routine, and is kept ──
        // 5.8: a song's Practise opens My Practice on that song's own page (Songs → the song): its
        // steps, each with a switch (off = skipped) and ▶ (just that one), Practise all, and Edit (the
        // app's plan editor, in place). { preview: false } starts it at once.
        function prSongPractice(plan, { preview = true, step = 0 } = {}) {
          if (!plan || !plan.steps || !plan.steps.length) return;
          pr.songPlanOpening = true;   // the first-time tour waits for another time
          try { openPractice(); } finally { pr.songPlanOpening = false; }
          if (!pr.progress) prLoadProgress();
          prKeepSongPlan(plan);
          pr.fromSong = plan.title;   // Back to the song
          if (preview) {
            prShowSong(plan.title);
            return;
          }
          prRunSongPlan(plan.title, step);
        }
        // into Songs I'm working on (the newest first), keeping the steps you've switched off
        function prKeepSongPlan(plan) {
          const was = prSongEntry(plan.title);
          const others = (pr.progress.songPlans || []).filter((p) => p.title !== plan.title);
          pr.progress.songPlans = [{ title: plan.title, date: todayKey(), routine: plan, ...(was?.off?.length ? { off: was.off } : {}) }, ...others].slice(0, PP.SONG_PLANS || 12);
          prSaveProgress();
        }
        function prRunSongPlan(title, step = 0) {
          const plan = PLN.songPlanOf(pr.progress, title);
          if (!plan || !plan.steps.length) return;
          const entry = prSongEntry(title);
          if (entry) { entry.date = todayKey(); prSaveProgress(); }
          $p('prRunDone').hidden = true;
          pr.routine = { routine: plan, step: Math.max(0, Math.min(plan.steps.length - 1, step)), songTitle: title };
          prRoutineStep();
        }
        // 5.8: ▶ on a step: just that step (switched off or not), then back to the song's page
        function prRunSongStep(title, i) {
          const plan = PLN.songPlanOf(pr.progress, title, { all: true });
          if (!plan || !plan.steps[i]) return;
          $p('prRunDone').hidden = true;
          pr.routine = { routine: plan, step: i, only: true, back: true, songTitle: title };
          prRoutineStep();
        }
        // 5.8: the song's page, on the Songs tab (null: the list of songs)
        function prShowSong(title) {
          if (pr.planEditing && pr.planEditing !== title) prSongEditDone();
          if (pr.openSong !== title) $p('prSongDrills').open = false;
          pr.openSong = title && prSongEntry(title) ? title : null;
          if (pr.openSong) prRefreshSongPlan(pr.openSong);   // 5.47.0
          prMineTab('songs');
          prRenderSongPlans();
          if (pr.openSong) $p('prSongPlayAll').focus();
          else if (title) prFocusSong(title);
          const home = $p('prHome');
          if (home && home.scrollTop > $p('prMine').offsetTop) home.scrollTop = $p('prMine').offsetTop;
        }
        // 5.47.0: the copy of a song's plan kept in practice.json is brought up to date when its song is
        // the one open (its plan lines or its chords may have changed since Practise this song)
        async function prRefreshSongPlan(title) {
          const entry = prSongEntry(title);
          if (!entry || !window.ukemusicFreshSongPlan) return;
          let fresh = null;
          try { fresh = await window.ukemusicFreshSongPlan(entry.routine.song); } catch (_e) { return; }
          const now = prSongEntry(title);   // (a save meanwhile may have replaced it)
          if (!now || !fresh || !Array.isArray(fresh.steps) || !fresh.steps.length || fresh.title !== title) return;
          if (JSON.stringify(fresh) === JSON.stringify(now.routine)) return;
          now.routine = fresh;
          prSaveProgress();
          if (!practiceEl.hidden && pr.view === 'home' && !pr.planEditing) { prRenderSongPlans(); prRenderRoutine(); }
        }
        function prFocusSong(title) {
          const row = [...$p('prSongPlanCards').querySelectorAll('.pr-song-row')].find((c) => c.dataset.title === title);
          if (!row) return;
          row.scrollIntoView?.({ block: 'nearest' });
          row.focus();
        }
        const prShortDate = (key) => key.slice(5).split('-').reverse().join('/');
        const prSongMeta = (p) => {
          const ticked = PLN.songPlanOf(pr.progress, p.title);
          const n = p.routine.steps.length;
          return `${ticked.steps.length === n ? `${n} steps` : `${ticked.steps.length} of ${n} steps`} · about ${PLN.planMinutes(ticked)} min`;
        };
        function prRenderSongPlans() {
          const plans = (pr.progress && pr.progress.songPlans) || [];
          const items = prMyItems();
          if (pr.openSong && !prSongEntry(pr.openSong)) pr.openSong = null;
          $p('prSongPlansNote').hidden = plans.length > 0;
          // 5.8.1: just Songs (it said Songs 7)
          $p('prSongList').hidden = Boolean(pr.openSong);
          $p('prSongPage').hidden = !pr.openSong;
          // the list: a row for each song; tap it for its page
          $p('prSongPlanCards').replaceChildren(...plans.map((p) => {
            const li = document.createElement('li');
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'pr-song-row';
            row.dataset.title = p.title;
            const inRoutine = items.find((it) => it.song === p.title);
            row.innerHTML = `<span class="pr-song-row-text"><strong>${escapeHtmlText(p.title)}</strong><span class="muted">${prSongMeta(p)}${p.date ? ` · last ${prShortDate(p.date)}` : ''}${inRoutine?.on ? ' · in my routine' : ''}</span></span><span class="pr-song-chev" aria-hidden="true">›</span>`;
            row.addEventListener('click', () => prShowSong(p.title));
            li.appendChild(row);
            return li;
          }));
          if (pr.openSong) prRenderSongPage(prSongEntry(pr.openSong), items);
        }
        function prRenderSongPage(p, items) {
          const editing = pr.planEditing === p.title;
          const off = p.off || [];
          const ticked = PLN.songPlanOf(pr.progress, p.title);
          const inRoutine = items.find((it) => it.song === p.title);
          $p('prSongTitle').textContent = p.title;
          $p('prSongMeta').textContent = prSongMeta(p);
          $p('prSongBackSong').hidden = !(p.routine.song && window.ukemusicOpenSong);
          // 5.8.3: Back to the song when you came here from it; Open the song when you came from the list
          $p('prSongBackSong').textContent = pr.fromSong === p.title ? 'Back to the song' : 'Open the song';
          $p('prSongPlayAll').textContent = `▶ Practise all · ${PLN.planMinutes(ticked)} min`;
          $p('prSongPlayAll').disabled = !ticked.steps.length;
          $p('prSongPlayAll').hidden = editing;
          $p('prSongEdit').hidden = editing;
          // 5.10: Edit becomes Done in the same place, and the line under it says what to do, so the page doesn't jump
          $p('prSongEditDone').hidden = !editing;
          $p('prSongEditTitle').hidden = !editing;
          $p('prSongHint').textContent = editing ? 'Change the steps below, then press Done.' : 'Switch a step off to skip it. ▶ plays just that one.';
          $p('prSongSteps').hidden = editing;
          prRenderSongDrills(p.routine.drills, editing);
          $p('prSongFoot').hidden = editing;
          $p('prSongEditBox').hidden = !editing;
          const add = $p('prSongRoutine');
          add.textContent = inRoutine ? (inRoutine.on ? '✓ In my routine' : 'Tick it in my routine') : '+ Add to my routine';
          add.disabled = Boolean(inRoutine?.on);
          // its steps: a switch (off: skipped by Practise all, and next time) and ▶ (just this one)
          $p('prSongSteps').replaceChildren(...p.routine.steps.map((st, i) => {
            const key = PLN.stepKey(st, i, p.routine.steps);
            const old = PLN.oldStepKey(st, i);   // 5.47.0: switched off before, by its wording
            const on = !off.includes(key) && !off.includes(old);
            const name = st.label || prExTitle(st.id);
            const li = document.createElement('li');
            li.className = `pr-song-step${on ? '' : ' off'}`;
            const sw = Object.assign(document.createElement('input'), { type: 'checkbox', checked: on, className: 'pr-switch' });
            sw.setAttribute('role', 'switch');
            sw.setAttribute('aria-label', `Play ${name} in Practise all`);
            sw.addEventListener('change', () => {
              const now = new Set(p.off || []);
              now.delete(old);
              if (sw.checked) now.delete(key); else now.add(key);
              p.off = [...now];
              if (!p.off.length) delete p.off;
              prSaveProgress();
              prRenderSongPlans();
              prRenderRoutine();
              $p('prSongSteps').children[i]?.querySelector('.pr-switch')?.focus();
            });
            const text = document.createElement('span');
            text.className = 'pr-song-step-text';
            const tempo = prSongSaved(p.title, prSongStepKey(st))?.prTempo || st.settings?.prTempo;   // 5.44.0: as you last set it for this song
            text.innerHTML = `<strong>${escapeHtmlText(name)}</strong><span class="muted">${st.minutes || 2} min${tempo ? ` · ${escapeHtmlText(String(tempo))} bpm` : ''}${on ? '' : ' · skipped'}${st.note ? ` · ${escapeHtmlText(st.note)}` : ''}</span>`;
            const play = Object.assign(document.createElement('button'), { type: 'button', className: 'pr-icon-square', textContent: '▶', title: `Play just this step: ${name}` });
            play.setAttribute('aria-label', `Play just ${name}`);
            play.addEventListener('click', () => prRunSongStep(p.title, i));
            li.append(sw, text, play);
            return li;
          }));
          // Edit: the app's own plan editor, in place (simple view: no plan editing, Remove only)
          const canEdit = Boolean(p.routine.song && window.ukemusicEditSongPlan && (!window.ukemusicCanEditSongPlan || window.ukemusicCanEditSongPlan()));
          $p('prSongEditSimple').hidden = canEdit;
          $p('prSongEditTitle').textContent = 'Editing its steps';
        }
        function prRenderSongDrills(drills, editing) {
          const chords = Array.isArray(drills?.chords) ? drills.chords : [];
          const shapes = $p('prSongShapes');
          $p('prSongDrills').hidden = editing || !chords.length;
          const songTitle = pr.openSong;
          // 5.43.0: the song's chords are the song's: the Shape drill's own settings aren't overwritten
          const songInst = prSongEntry(songTitle)?.routine?.instrument;   // 5.45.0: the song's instrument
          shapes.onclick = () => prOpen('shape-drill', { song: { title: songTitle, key: 'shape-drill', values: { prDrillSet: chords.join(' '), prDrillOrder: 'mix' }, instrument: songInst } });
          const changes = Array.isArray(drills?.changes) ? drills.changes : [];
          $p('prSongChanges').replaceChildren(...changes.map((change) => {
            const row = document.createElement('li');
            const title = document.createElement('strong');
            const tip = document.createElement('p');
            title.textContent = `${change.from} → ${change.to} · ${change.count === 1 ? 'once' : `${change.count} times`} in the song`;
            tip.textContent = change.missing ? 'A chord shape is missing for this instrument.' : change.tip;
            const diagrams = document.createElement('div');
            diagrams.className = 'pr-song-change-shapes';
            for (const name of [change.from, change.to]) {
              const shape = drills?.shapes?.[name];
              if (Array.isArray(shape?.frets)) diagrams.insertAdjacentHTML('beforeend', prDiagram(name, shape.frets, shape.fingers, { named: true }));
            }
            const detail = document.createElement('div');
            const actions = document.createElement('div');
            actions.className = 'pr-song-change-actions';
            detail.append(tip, actions);
            row.append(title, diagrams, detail);
            for (const [exercise, label] of [['one-minute', 'One-minute changes'], ['change-beat', 'To a beat']]) {
              const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label, disabled: Boolean(change.missing) });
              button.setAttribute('aria-label', `${label}: ${change.from} to ${change.to}`);
              button.addEventListener('click', () => {
                prOpen(exercise, { song: { title: songTitle, key: `${exercise}:${change.from}>${change.to}`, from: change.from, to: change.to, instrument: songInst } });
                prPreview();
              });
              actions.append(button);
            }
            return row;
          }));
        }

        // 5.8: Edit, on the song's page: the app puts its plan editor (with the song loaded) in prPlanHost
        async function prSongEdit() {
          const p = prSongEntry(pr.openSong);
          if (!p) return;
          const canEdit = Boolean(p.routine.song && window.ukemusicEditSongPlan && (!window.ukemusicCanEditSongPlan || window.ukemusicCanEditSongPlan()));
          let ok = false;
          if (canEdit) { try { ok = await window.ukemusicEditSongPlan(p.routine.song, $p('prPlanHost')); } catch (_e) { ok = false; } }
          if (!ok) $p('prPlanHost').replaceChildren();
          pr.planEditing = p.title;
          pr.planEditor = ok;
          prRenderSongPlans();
          $p('prSongEditDone').focus();
        }
        // Done: the app saves, takes its editor back and gives the fresh plan
        async function prSongEditDone() {
          if (!pr.planEditing) return;
          const title = pr.planEditing;
          const editor = pr.planEditor;
          pr.planEditing = null;
          pr.planEditor = false;
          let plan = null;
          if (editor) { try { plan = window.ukemusicSongPlanDone ? await window.ukemusicSongPlanDone() : null; } catch (_e) { plan = null; } }
          if (plan && plan.steps && plan.steps.length) prKeepSongPlan(plan);
          if (practiceEl.hidden) return;
          if (pr.openSong === title || !pr.openSong) pr.openSong = plan?.title || title;
          prRenderSongPlans();
          prRenderRoutine();
          if (!$p('prSongPage').hidden) $p('prSongEdit').focus();
        }
        function prSongRemove() {
          const title = pr.openSong;
          if (!title) return;
          if (pr.planEditing) prSongEditDone();
          pr.progress.songPlans = (pr.progress.songPlans || []).filter((x) => x.title !== title);
          pr.progress.myRoutine = prMyItems().filter((it) => it.song !== title);
          prSaveProgress();
          pr.openSong = null;
          prRenderHome();
          $p('prTabSongs').focus();
        }
        // 5.8: Back to the song: My Practice closes on that song, in its key
        function prSongBack() {
          const p = prSongEntry(pr.openSong);
          if (!p || !window.ukemusicOpenSong) { closePractice(); return; }
          const song = p.routine.song;
          closePractice();
          window.ukemusicOpenSong(song);
        }
        // 5.6: Go to my songs (no songs yet): the song list, to press Practise beside one
        function prGoSongs() {
          closePractice();
          if (window.ukemusicShowSongs) window.ukemusicShowSongs();
        }
        window.ukemusicPractiseSong = prSongPractice;
        // A run: the steps one after another, each for its minutes (counted while playing). 5.3: an
        // item of My routine is done today when its last step has been played for a while.
        function prStepDone(r, step) {
          if (!r || !step) return;
          const date = todayKey();
          let key = null;
          if (r.mine && step.item && step.last) key = step.item;
          else if (r.songTitle && r.step === r.routine.steps.length - 1) key = prMyItems().find((it) => it.song === r.songTitle)?.key;
          if (key) { PP.markDone(pr.progress, key, { date, time: prNowTime() }); prSaveProgress(); }
        }
        function prSetExerciseChange(from, to) {
          prChordSelects($p('prFromRoot'), $p('prFromType'), from);
          prChordSelects($p('prToRoot'), $p('prToType'), to);
          for (const id of ['prFromRoot', 'prFromType', 'prToRoot', 'prToType']) $p(id).dispatchEvent(new Event('change'));
        }

        function prRoutineStep() {
          const r = pr.routine;
          if (!r) return;
          const step = r.routine.steps[r.step];
          if (!step) {
            prRoutineEnd(true);
            return;
          }
          if (!PL.EXERCISES.some((e) => e.id === step.id)) { r.step += 1; prRoutineStep(); return; }
          // 5.44.0: a song's step: the exercise's last-used settings with the song's values over them;
          // an item of My routine: its chords; an older routine's step: its chords
          const songTitle = step.songTitle || (!r.mine ? r.songTitle : null);
          if (songTitle) prOpen(step.id, { keepGoing: true, song: { title: songTitle, key: prSongStepKey(step), values: step.settings || {}, from: step.from, to: step.to, strum: step.strum, instrument: step.songInstrument || r.routine.instrument } });
          else prOpen(step.id, { keepGoing: true, item: step.item || null, settings: step.settings || {} });
          if (step.label) $p('prTitle').textContent = step.heading || step.label;   // 4.99.20: the step (G7 → C), not the exercise's name
          pr.passage = step.passage || null;   // 4.99.21: a passage of the song
          if (step.passage) { prPreview(); $p('prGoal').textContent = 'Play it as the song does, with its words. Go round until it\'s clean.'; }
          if (step.label) prSettingsOpen(false);   // 4.99.20: a song's step: the exercise's settings out of the way (Settings shows them)
          prShowPlanNote(r, step);   // 4.99.17
          // 4.99.6: Practise a song: a step can bring its change (from, to) and the song's strum (5.44.0: set by prOpen, as the song's)
          if (step.from || step.strum) prPreview();
          r.started = false;
          r.finishRound = false;
          // 4.88: a few seconds to read the new exercise and move your hand before it starts
          if (r.step > 0) $p('prWhere').textContent = `Next: ${step.label || prExerciseFor(PL.EXERCISES.find((x) => x.id === step.id)).title}. It starts in a moment.`;
          $p('prRoutineBar').hidden = false;
          $p('prRoutineBack').disabled = r.step === 0;   // 4.99.9
          // 5.8: one step on its own (▶ on a song's step, or Do one step again): Done, and back
          $p('prRoutineBack').hidden = Boolean(r.only);
          $p('prRoutineEnd').hidden = Boolean(r.only);
          $p('prRoutineSkip').textContent = r.only ? 'Done' : 'Next step ▶';
          prRoutineTick();
          const stepIndex = r.step;
          const go = () => {
            if (!(pr.routine === r && r.step === stepIndex && pr.view === 'player')) return;
            if ($p('prHelpDialog').open) { $p('prHelpDialog').addEventListener('close', () => setTimeout(go, 400), { once: true }); return; } // first time: read the slides first
            r.started = true;
            if (pr.mode === 'oneminute') prOneMinuteStart();
            else prStart();
          };
          setTimeout(go, r.step > 0 ? 3000 : 600);
        }
        // 4.99.17: a song plan's words, shown above the exercise: the plan's opening words (with its
        // first step), the step's note, and a chord the song no longer has
        function prShowPlanNote(r, step) {
          const box = $p('prPlanNote');
          const lines = [];
          if (r && r.step === 0 && r.routine.intro) lines.push([r.routine.intro, '']);
          if (step && step.note) lines.push([step.note, '']);
          if (step && step.warning) lines.push([`Note: ${step.warning}.`, 'warn']);
          // 4.99.20: help isn't opened in the middle of a plan: a line says where it is instead
          if (r && step && !step.passage && pr.mode && pr.progress && !(pr.progress.seen || {})[pr.mode]) lines.push(['New to this exercise? The ? button explains it.', 'pr-plan-hint']);
          box.replaceChildren(...lines.map(([text, cls]) => Object.assign(document.createElement('p'), { textContent: text, className: cls })));
          box.hidden = true;   // 5.3: as before 5.3 (only a passage shows it); My Practice's note shows it outside a run
          // 4.99.21: a passage goes round until it's clean: Again, Slower, That was clean
          if (step && step.passage) {
            const row = document.createElement('div'); row.className = 'pr-passage-actions';
            const button = (text, title, fn, cls = '') => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, title, className: cls }); b.addEventListener('click', fn); return b; };
            row.append(
              button('↺ Again', 'From the top of the passage', () => { pr.userStopped = true; if (player?.playing) { pr.stopping = true; player.stop(); } prStart({ fromBar: 0 }); }),
              button('Slower', '5 bpm slower', () => $p('prSlower').click()),
              button('✓ That was clean', 'It went cleanly: mark it, then go on (Next step) or a little faster', () => {
                if (!pr.cleanReady) { say.textContent = 'Play it right through once, then mark it clean.'; return; }
                prMarkClean();
                say.textContent = 'Clean! Go on with Next step, or try it a little faster (+).';
              }, 'primary'));
            const say = Object.assign(document.createElement('span'), { className: 'pr-passage-say', role: 'status' });
            row.appendChild(say);
            if (!lines.length) box.replaceChildren();
            box.appendChild(row);
            box.hidden = false;
          }
        }
        function prRoutineTick() {
          const r = pr.routine;
          if (!r) {
            $p('prRoutineBar').hidden = true;
            return;
          }
          const step = r.routine.steps[r.step];
          if (!step) return;
          const over = step.minutes * 60 - prSessionSeconds(); // below 0: time's up, finishing the round
          const left = Math.max(0, over);
          // 4.99.20: its own line: the plan, the step (its name is the heading), the time left
          const when = r.finishRound ? 'last round' : `${fmtClock(left)} left`;
          $p('prRoutineText').textContent = r.only
            ? `${r.back ? `${r.songTitle}, just step ${r.step + 1}` : `Step ${r.step + 1} again`}${step.kind ? ` · ${step.kind}` : ''} · ${when}`
            : r.mine   // 5.3: My routine: where you are in it, and the song a step belongs to
              ? `My routine · ${r.step + 1} of ${r.routine.steps.length}: ${step.songTitle ? `${step.songTitle}, ${step.heading || step.label || prExTitle(step.id)}` : prExTitle(step.id)} · ${when}`
            : step.label
              ? `Step ${r.step + 1} of ${r.routine.steps.length}${step.kind ? ` · ${step.kind}` : ''} · ${when}`
              : `${r.routine.name} · ${r.step + 1} of ${r.routine.steps.length}: ${prExerciseFor(PL.EXERCISES.find((x) => x.id === step.id)).title} · ${when}`;
          // 4.88: time's up: finish the round you're in (up to half a minute more), then go on
          if (step.untilClean && left <= 0) {   // 4.99.21: a passage: the time is a guide; you say when it's clean
            $p('prRoutineText').textContent = `Step ${r.step + 1} of ${r.routine.steps.length} · time's up: Next step when it's clean`;
            return;
          }
          if (r.started && left <= 0 && pr.mode !== 'oneminute') {
            // 5.72.0: a listening round is finished (its score counts), up to two minutes over
            if (pr.mode === 'quiz' && pr.quiz?.list && over > -120) { r.finishRound = true; return; }
            if (player?.playing && pr.schedule && over > -30 && !r.finishRound) r.finishRound = true;
            else if (!player?.playing || over <= -30) prRoutineNext();
          }
        }
        function prRoutineNext() {
          const r = pr.routine;
          if (!r) return;
          if (prSessionSeconds() >= 20) prStepDone(r, r.routine.steps[r.step]);   // 5.3: played, not just passed by
          prCancelAttempt();
          prSessionEnd();
          if (r.only) { prRoutineEnd(!r.back); return; }   // 4.99.20: one step again, then back to the end (5.8: ▶ on a step: back to its page)
          r.step += 1;
          prRoutineStep();
        }
        // 4.99.9: back a step, to go through it again
        function prRoutineBack() {
          const r = pr.routine;
          if (!r) return;
          prCancelAttempt();
          prSessionEnd();
          r.step = Math.max(0, r.step - 1);
          prRoutineStep();
        }
        function prRoutineEnd(finished = false) {
          const r = pr.routine;
          pr.routine = null;
          prShowPlanNote(null, null);
          $p('prRoutineBar').hidden = true;
          if (player && player.playing) prStop();
          pr.songPlanOpening = Boolean(r);   // 4.99.20: the end of a plan isn't the moment for My Practice's tour
          try { prShowHome(); } finally { pr.songPlanOpening = false; }
          if (r && r.songTitle && !r.mine && prSongEntry(r.songTitle)) prShowSong(r.songTitle);   // 5.8: a song's run ends on its page
          if (finished && r) {
            const done = document.createElement('div'); done.className = 'pr-well-done'; done.setAttribute('role', 'status');
            const say = document.createElement('p');
            say.textContent = r.routine.after ? `Finished: ${r.routine.name}. ${r.routine.after}` : `Finished: ${r.routine.name}. Well done!`;
            done.append(say);
            // 4.99.9: a song's plan ends at the song: play it from memory, or go through a step again
            if (r.routine.song && window.ukemusicPlayFromMemory) {
              const row = document.createElement('div'); row.className = 'pr-well-done-actions';
              const play = Object.assign(document.createElement('button'), { type: 'button', className: 'primary', textContent: `Play ${r.routine.title || 'the song'} from memory` });
              play.title = 'Back to the song, in the key you practised it in: karaoke with the chords shown the first time each part comes, then ?';
              play.addEventListener('click', () => window.ukemusicPlayFromMemory(r.routine.song));
              // 4.99.20: and with the chords, for when it isn't in your memory yet
              const chords = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Play it with the chords' });
              chords.title = 'Back to the song: karaoke with all the chords shown';
              chords.addEventListener('click', () => window.ukemusicPlayFromMemory(r.routine.song, { chords: true }));
              const again = document.createElement('select'); again.setAttribute('aria-label', 'Do one step again');
              again.append(new Option('Do one step again…', ''), ...r.routine.steps.map((st, i) => new Option(`${i + 1}. ${st.label || st.id}`, String(i))));
              again.addEventListener('change', () => { if (again.value === '') return; done.remove(); pr.routine = { routine: r.routine, step: Number(again.value), only: true, songTitle: r.songTitle }; prRoutineStep(); });
              row.append(play, chords, again);
              done.append(row);
            }
            // 5.3: back to the song it came from (My Practice closes; the song is where you left it)
            if (r.songTitle && (pr.fromSong === r.songTitle || (r.routine.song && window.ukemusicOpenSong))) {
              const back = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Back to the song' });   // 5.8: one filled button (Play from memory)
              back.addEventListener('click', () => { const song = r.routine.song; closePractice(); if (song && window.ukemusicOpenSong) window.ukemusicOpenSong(song); });
              const row = done.querySelector('.pr-well-done-actions') || Object.assign(document.createElement('div'), { className: 'pr-well-done-actions' });
              row.prepend(back);
              done.append(row);
            }
            $p('prRunDone').replaceChildren(done); $p('prRunDone').hidden = false; $p('prHome').scrollTop = 0;
            done.querySelector('button')?.focus();
          }
        }

        // ── Setup (once) ──
        function prSetup() {
          if (pr.ready) return;
          pr.ready = true;
          prStrumOptions($p('prStrum'), 'Island (calypso)', { extra: [['ladder', 'Rhythm ladder (5 steps)'], ['own', 'Type your own…']] })
          prStrumOptionsB();;
          prStrumOptions($p('prBluesStrum'), 'Swing / shuffle');
          prStrumOptions($p('prChangeStrum'), 'Simple');
          prStrumOptions($p('prNoodleStrum'), 'Island (calypso)');
          $p('prProgression').replaceChildren(new Option('Your own chords', ''), ...PL.PROGRESSIONS.map((p) => new Option(p.name, p.id)));
          $p('prProgKey').replaceChildren(...PL.KEYS.map((k) => new Option(`in ${k}`, k)));   // 5.10: "in C": it can sit on a line of its own
          $p('prNoodleBacking').replaceChildren(...PL.PROGRESSIONS.map((p) => new Option(p.name, p.id)), new Option('12-bar blues', 'blues'), new Option('One chord (a drone)', 'drone'));
          $p('prNoodleKey').replaceChildren(...PL.KEYS.map((k) => new Option(`in ${k}`, k)));
          $p('prNoodleNotes').replaceChildren(...Object.entries(PL.NOODLE_SETS).map(([id, s]) => new Option(s.name, id)));
          $p('prSpider').replaceChildren(...F.PATTERNS.map((p) => new Option(p.name, p.id)));
          $p('prScaleRoot').replaceChildren(...PL.KEYS.map((k) => new Option(k, k)));
          $p('prScale').replaceChildren(...Object.entries(NL.SCALES).map(([id, s]) => new Option(s.name, id)));
          $p('prPickPattern').replaceChildren(...NL.PICK_PATTERNS.map((p) => new Option(p.name, p.id)));
          $p('prMelody').replaceChildren(...NL.MELODIES.map((m) => new Option(m.name, m.id)));
          $p('prBluesKey').replaceChildren(...Object.keys(T.BLUES_KEYS).map((k) => new Option(`${k}  (${T.BLUES_KEYS[k].join(', ')})`, k)));
          prChordSelects($p('prToRoot'), $p('prToType'), 'F');
          prChordSelects($p('prFromRoot'), $p('prFromType'), 'C');
          prRenderChips();
          $p('prInstrument').replaceChildren(...window.ukemusic.instruments.filter((i) => !i.shapesFrom).map((i) => new Option(i.name, i.id)));   // 5.45.0: the name only
          $p('prInstrument').value = prGlobalInstrument();
          // another instrument for this session: the exercise starts again for it (its chords, your changes for it)
          // 5.45.0: one instrument for everything: a change is kept, stops what's playing and opens the
          // exercise again with that instrument's settings (a song's own instrument isn't changed here)
          $p('prInstrument').addEventListener('change', () => {
            if (pr.songInstrument) return;
            prChooseInstrument($p('prInstrument').value);
            prPickNames();
            if (pr.exId && pr.view === 'player') { const a = pr.openArgs || { exId: pr.exId }; prOpen(a.exId, { item: a.item, song: a.song, settings: a.settings, keepGoing: Boolean(pr.routine) }); }
            else if (pr.view === 'home') prRenderHome();
          });
          $p('prLeftHanded').checked = Boolean(effectiveConfig()?.diagrams?.left_handed);
          $p('prSettingsToggle').addEventListener('click', () => prSettingsOpen(!practiceEl.classList.contains('pr-settings-open')));
          $p('prSlideBack').addEventListener('click', () => prSlide(pr.slide - 1));
          $p('prSlideNext').addEventListener('click', () => { if (pr.slide >= pr.slides.length - 1) $p('prHelpDialog').close(); else prSlide(pr.slide + 1); });
          $p('prHelpDialog').addEventListener('keydown', (event) => {
            if (event.key === 'ArrowRight') { event.preventDefault(); prSlide(pr.slide + 1); }
            else if (event.key === 'ArrowLeft') { event.preventDefault(); prSlide(pr.slide - 1); }
          });
          $p('prTourButton').addEventListener('click', () => prHelp());
          for (const id of ['prSetupMic', 'prEarTestButton']) {
            $p(id).addEventListener('click', () => prEarTestShow($p('prEarTest').hidden));
          }
          $p('prSetupTiming').addEventListener('click', () => {
            prEarTestStop();
            prDelayShow($p('prDelayCheck').hidden);
            if (!$p('prDelayCheck').hidden) $p('prDelayStart').focus();
          });
          $p('prEarTestStart').addEventListener('click', () => prEarTestStart());
          $p('prEarTestStop').addEventListener('click', () => prEarTestStop());
          $p('prEarTestClear').addEventListener('click', () => { $p('prEarTestList').replaceChildren(); pr.earTestCount = 0; });
          $p('prGuidePrint').addEventListener('click', prPrintGuide);
          $p('prResetAll').addEventListener('click', prResetAllAsk);   // 5.46.0 (the exercise's own Reset: prResetRow)
          for (const [mobile, original] of [['prMobileStart','prStart'],['prMobileStop','prStop'],['prMobileSlower','prSlower'],['prMobileFaster','prFaster']]) $p(mobile).addEventListener('click', () => { $p(original).click(); prUpdateMobile(); });
          $p('prHelpDialog').addEventListener('close', () => { $p('prHelpButton').focus(); });
          $p('prEarRepeat').addEventListener('click', () => { pr.earRepeat = true; prStart(); });
          $p('prEarNew').addEventListener('click', () => { pr.earRepeat = false; pr.earCache = null; prStart(); });
          $p('prScoreSave').addEventListener('click', prSaveEnteredScore);
          $p('prExport').addEventListener('click', () => {
            if (window.ukemusicFullBackup) { window.ukemusicFullBackup(); return; }   // 5.21: the web: one file for everything
            const data = JSON.stringify({ format: 'ukemusic-practice', data: pr.progress }, null, 2);
            const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
            a.href = url; a.download = 'chordmusic-practice.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
            $p('prStorageStatus').textContent = 'Practice backup download requested.';
          });
          $p('prImport').addEventListener('change', async (event) => {
            const file = event.target.files[0]; if (!file) return;
            try {
              const backup = JSON.parse(await file.text());
              // 5.21: a full backup from the web player (Back up everything) holds practice too
              const full = backup && backup.format === 'ukemusic-web-songs' && backup.practice;
              if (backup.format !== 'ukemusic-practice' && !full) throw new Error('Choose a ChordMusic or ukemusic practice backup, or a Back up everything file.');
              const restored = PP.normalise(full ? backup.practice : backup.data);
              const question = 'Replace practice progress, recent exercises and routines on this device with this backup?\n\nSongs are kept.';
              if (!(await window.ukemusicAskConfirm(question, { ok: 'Replace', danger: true }))) return; // the app's own question (4.87)
              pr.progress = restored;
              if (!prSaveProgress()) throw new Error('The backup could not be saved on this device.');
              prRenderHome();
              $p('prStorageStatus').textContent = 'Practice backup restored.';
            } catch (error) { $p('prStorageStatus').textContent = 'Could not restore: ' + error.message; }
            finally { event.target.value = ''; }
          });
          $p('prStorageNote').textContent = location.protocol === 'file:' ? 'Progress and routines are saved in practice.json in your songs folder. Export a backup to move your personal practice history.' : (window.ukemusicFullBackup ? 'Progress, recent exercises and routines are saved in this browser on this device. Back up everything keeps them in one file with your songs, setlists and settings: do it before clearing browser data or changing devices. Restore takes just the practice from that file.' : 'Progress, recent exercises and routines are saved in this browser on this device. They are separate from songs and Dropbox sync. Export a practice backup before clearing browser data or changing devices.');
          if (window.ukemusicFullBackup) $p('prExport').textContent = 'Back up everything';
          pr.defaults = prCaptureSettings();
          $p('prShowMe').addEventListener('click', () => prStart({ demo: true }));
          $p('prSound').addEventListener('change', () => { prPickListenShow(); prGoalShow(); prUpdateMobile(); });
          $p('prMobileStepNext').addEventListener('click', () => prStepAdvance());   // 5.60.0: the phone's bar
          // 5.55.0: Step by step: Next note (then Now try it in time), Space or → on the keyboard, or a tap on the fretboard
          $p('prStepNext').addEventListener('click', () => prStepAdvance());
          // 5.72.0: another level, note names or chords: the round stops, and the new ones are ready to hear
          for (const id of ['prQuizLevel', 'prQuizNames', 'prQuizChords']) $p(id).addEventListener('change', () => { prQuizStop(); pr.quiz = null; prQuizPreview(); });
          $p('prQuizAgain').addEventListener('click', () => prQuizPlay(pr.quiz?.list ? pr.quiz.list[pr.quiz.k] : pr.quiz?.example));
          $p('prQuizNext').addEventListener('click', () => prQuizNext());
          for (const id of ['prEchoAgain', 'prMobileEchoAgain']) $p(id).addEventListener('click', () => prEchoAgain());   // 5.70.0
          $p('prFret').addEventListener('click', () => { if (pr.step && !pr.step.done && !pr.step.ear) prStepAdvance(); });   // (Space and a pedal: the keys below)   // 5.32.0: Show me only where it adds something
          $p('prProgression').addEventListener('change', prApplyProgression);
          $p('prProgKey').addEventListener('change', prApplyProgression);
          $p('prNotesKind').addEventListener('change', prKindRows);
          for (const el of practiceEl.querySelectorAll('.practice-controls select, .practice-controls input')) {
            if (el.id === 'prVolume') continue;
            if (el.id === 'prSpiderMove') el.addEventListener('change', prSpiderMoveToTicks);
            if (SETUP_IDS.includes(el.id)) el.addEventListener('change', prSetupSave);   // 5.40.0
            if (el.id === 'prTempo') el.addEventListener('change', () => { pr.baseTempo = prTempo(); });   // 5.44.0: the tempo you set
            el.addEventListener('change', prChanged);
          }
          for (const id of ['prSpeedUp', 'prEarPace']) $p(id).addEventListener('change', () => prSpeedRows());
          $p('prVolume').addEventListener('input', () => {
            $p('prVolumeText').textContent = `${$p('prVolume').value}%`;
            if (player) player.setVolume(Number($p('prVolume').value) / 100);
          });
          $p('prSlower').addEventListener('click', () => { $p('prTempo').value = String(prTempo() - 5); pr.baseTempo = prTempo(); prChanged(); });
          $p('prFaster').addEventListener('click', () => { $p('prTempo').value = String(prTempo() + 5); pr.baseTempo = prTempo(); prChanged(); });
          $p('prStart').addEventListener('click', () => (pr.mode === 'oneminute' ? prOneMinuteStart() : prStart()));
          $p('prStop').addEventListener('click', () => (pr.mode === 'oneminute' ? prOneMinuteStop(false) : prStop()));
          $p('prCount').addEventListener('click', () => prOneMinuteCount());
          $p('prListen').addEventListener('change', () => { prListenSave(); prListenShow(); prShowClean(); prSpeedRows(); prChanged(); });
          $p('prCountIn').addEventListener('change', () => prShowClean());   // 5.35.0: strumming: a count-in times the run, so the microphone scores it
          // 5.4: the timing check: offered at Start, and again from the settings or the listening box
          $p('prDelayStart').addEventListener('click', () => prDelayStart({ along: !$p('prDelayAlongHow').hidden }));
          $p('prDelayAlong').addEventListener('click', () => prDelayStart({ along: true }));
          $p('prDelaySkip').addEventListener('click', () => {
            prDelayShow(false);
            if (pr.view === 'home') { $p('prSetupTiming').focus(); return; }
            pr.delaySkipped = true;
            if (prNeedsTiming()) prStart();
          });
          $p('prDelayRedo').addEventListener('click', () => { if (player?.playing) prStop(); prDelayShow(true); });
          $p('prBeatHeard').addEventListener('click', (event) => { if (!event.target.closest?.('[data-delay-check]')) return; if (player?.playing) prStop(); prDelayShow(true); });
          $p('prRhythm').addEventListener('click', (event) => { const b = event.target.closest?.('[data-copy-report]'); if (b) prCopyPickReport(b); });   // 5.22.2
          $p('prBack').addEventListener('click', () => { if (pr.routine) prRoutineEnd(); else prShowHome(); });
          $p('practiceClose').addEventListener('click', closePractice);
          $p('prHelpButton').addEventListener('click', () => prHelp());
          $p('prHelpButton2').addEventListener('click', () => prHelp());
          $p('prClean').addEventListener('click', prMarkClean);
          // 5.1: the phone's bar (and a PC's with the settings hidden) has its own That was clean, kept
          // the same as the one under the settings; and the stage knows when an exercise is playing
          $p('prMobileClean').addEventListener('click', prMarkClean);
          const prMirror = () => {
            $p('prMobileClean').hidden = $p('prClean').hidden;
            $p('prMobileClean').disabled = $p('prClean').disabled;
            practiceEl.classList.toggle('pr-running', $p('prStop').disabled === false);
          };
          new MutationObserver(prMirror).observe($p('prClean'), { attributes: true, attributeFilter: ['hidden', 'disabled'] });
          new MutationObserver(prMirror).observe($p('prStop'), { attributes: true, attributeFilter: ['disabled'] });
          prMirror();
          $p('prRoutineSkip').addEventListener('click', prRoutineNext);
          // 5.3: My Practice
          $p('prPlayRoutine').addEventListener('click', prPlayMine);
          // 5.6: + Add an exercise / + Add a song: the tabs they're added from
          $p('prAddExercise').addEventListener('click', () => { prMineTab('exercises'); $p('prTabExercises').focus(); });
          $p('prAddSong').addEventListener('click', () => { prMineTab('songs'); $p('prTabSongs').focus(); });
          $p('prGoSongs').addEventListener('click', prGoSongs);
          // 5.8: a song's page: back to the list or the song, Practise all, Edit (in place), Done, Remove
          $p('prSongBackSong').addEventListener('click', prSongBack);
          $p('prSongPlayAll').addEventListener('click', () => { if (pr.openSong) prRunSongPlan(pr.openSong); });
          $p('prSongEdit').addEventListener('click', prSongEdit);
          $p('prSongEditDone').addEventListener('click', prSongEditDone);
          $p('prSongRemove').addEventListener('click', prSongRemove);
          $p('prSongRoutine').addEventListener('click', () => {
            const title = pr.openSong;
            if (!title) return;
            const items = prMyItems();
            const there = items.find((it) => it.song === title);
            if (there) there.on = true;
            else items.push({ key: `song:${title}`, song: title, on: true });
            prSaveProgress();
            prRenderRoutine();
            prRenderSongPlans();
          });
          const tabs = [...$p('prMine').querySelectorAll('[role="tab"]')];
          for (const b of tabs) {
            b.addEventListener('click', () => { if (b.dataset.tab === 'songs' && pr.mineTab === 'songs' && pr.openSong) { prShowSong(null); return; } prMineTab(b.dataset.tab); });   // 5.8: Songs again: the list
            b.addEventListener('keydown', (event) => {   // the arrow keys move along the tabs
              const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              if (!step) return;
              event.preventDefault();
              event.stopPropagation();
              const next = tabs[(tabs.indexOf(b) + step + tabs.length) % tabs.length];
              prMineTab(next.dataset.tab);
              next.focus();
            });
          }
          $p('prHistoryAll').addEventListener('click', () => {
            const box = $p('prHistoryDays');
            box.hidden = !box.hidden;
            $p('prHistoryAll').setAttribute('aria-expanded', String(!box.hidden));
            $p('prHistoryAll').textContent = box.hidden ? 'All history' : 'Hide history';
            if (!box.hidden) prRenderHistoryDays();
          });
          $p('prRoutineBack').addEventListener('click', prRoutineBack);   // 4.99.9
          $p('prRoutineEnd').addEventListener('click', () => prRoutineEnd());
          $p('prNoodleSave').addEventListener('click', prNoodleSave);
          $p('prSoloTap').addEventListener('click', () => $p('prTap').click());   // 5.75.0
          for (const b of practiceEl.querySelectorAll('.pr-solo-tempo [data-step]')) b.addEventListener('click', () => { $p('prTempo').value = String(Math.max(40, Math.min(220, prTempo() + Number(b.dataset.step)))); pr.baseTempo = prTempo(); prChanged(); });
          const taps = [];
          $p('prTap').addEventListener('click', () => {
            const now = performance.now();
            if (taps.length && now - taps[taps.length - 1] > 2500) taps.length = 0;
            taps.push(now);
            const bpm = PL.tapTempo(taps);
            const more = 3 - taps.length;   // 5.75.0: the big button says what it needs
            $p('prSoloTap').textContent = more > 0 ? `Tap tempo: ${more} more` : `${Math.max(40, Math.min(220, bpm))} bpm: keep tapping, or play`;
            clearTimeout(pr.tapWords);
            pr.tapWords = setTimeout(() => { $p('prSoloTap').textContent = 'Tap tempo: tap along to a song'; }, 2500);
            if (bpm) {
              $p('prTempo').value = String(bpm);
              pr.baseTempo = prTempo();
              prChanged();
            }
          });
        }
        const prTempo = () => Math.max(40, Math.min(220, Number($p('prTempo').value) || 80));
        function prApplyProgression() {
          const id = $p('prProgression').value;
          if (!id) return;
          $p('prChords').value = PL.progressionChords(id, $p('prProgKey').value).join(' ');
          prChanged();
        }
        // Rows of the Notes section that belong to one kind (scale, picking…)
        function prKindRows() {
          const kind = $p('prNotesKind').value;
          for (const row of practiceEl.querySelectorAll('[data-kind]')) row.hidden = pr.mode !== 'notes' || !row.dataset.kind.split(' ').includes(kind);
          for (const row of practiceEl.querySelectorAll('[data-not-kind]')) row.hidden = pr.mode === 'notes' && row.dataset.notKind.split(' ').includes(kind);
          prPickListenShow();   // 5.22
          prSpeedRows();   // 5.40.0
        }
        /** 5.40.0 (the settings review): which Speed, More and My setup rows the exercise shows. Picking
         * (the picking kinds and the spider) speeds up after each round; its count-in always plays (it
         * times the microphone) and its click is one choice in My setup */
        function prSpeedRows() {
          const pick = Boolean(prPickKind());
          const ear = pr.mode === 'notes' && $p('prNotesKind').value === 'ear';
          const chords = STRUM4.includes(pr.mode);   // 5.41.0: strumming, changes, the drill and the blues, the same way
          const speeds = (pick && !ear) || chords;
          const listen = $p('prListen').checked;
          const row = (id) => $p(id).closest('label');
          $p('prPerBeatRow').hidden = pr.mode !== 'notes' && pr.mode !== 'spider';
          $p('prSpeedUpRow').hidden = !speeds;
          $p('prSpeedStepRow').hidden = !speeds || $p('prSpeedUp').value === 'off';
          const notFor = (el) => (el.dataset.not || '').split(' ').includes(pr.mode);
          row('prAutoFaster').hidden = speeds || ear || notFor(row('prAutoFaster'));   // ear training: a phrase to hear, not a tempo to raise
          row('prCountIn').hidden = pick || notFor(row('prCountIn'));   // picking's count-in is always on: it times the microphone
          if (pick) $p('prCountIn').checked = true;
          if (speeds || ['noodle', 'oneminute'].includes(pr.mode)) $p('prClick').checked = true;   // the Click choice in My setup replaces the tick
          for (const el of practiceEl.querySelectorAll('.pr-mic-only')) el.hidden = !((pick || (chords && pr.exId !== 'change-beat')) && listen);
          for (const el of practiceEl.querySelectorAll('.pr-click-row')) el.hidden = !(pick || chords);
          for (const el of practiceEl.querySelectorAll('.pr-timing-extra')) el.hidden = !(((pick || chords) && listen) || pr.exId === 'change-beat');
          // More for this exercise: not shown when nothing in it is
          const more = $p('prMore');
          const shown = (el) => { for (let n = el; n && n !== more; n = n.parentElement) if (n.hidden) return false; return true; };
          const waits = ear && $p('prEarPace').value === 'wait';   // 5.70.0: its own buttons are beside Stop
          for (const el of practiceEl.querySelectorAll('.pr-ear-timed')) el.hidden = waits;
          row('prEarGrow').hidden = !waits || !listen;
          more.hidden = ![...more.querySelectorAll('select, input')].some((el) => shown(el) && !el.closest('.pr-store'));
          if (listen) row('prInRow').hidden = !(pick || pr.exId === 'change-beat') || ($p('prSpeedUp').value !== 'clean' && pr.exId !== 'change-beat');   // strumming doesn't count clean bars
        }
        /** 5.40.0 (Mark: speeding up is practice in itself): a step faster, after a round */
        function prSpeedStepUp({ restart = true } = {}) {
          const next = Math.min(220, prTempo() + (Number($p('prSpeedStep').value) || 5));
          if (next === prTempo()) return;
          $p('prTempo').value = String(next);
          if (restart) prChanged(); else prSaveSettings();
        }
        const prSpeedEach = (ex) => Boolean(ex && !ex.demo && !ex.ear && !ex.noodle && ex.kind !== 'metro' && (ex.kind === 'notes' ? prPickKind() : STRUM4.includes(pr.mode)) && $p('prSpeedUp').value === 'each');

        // "That was clean": log it, and go 5 bpm faster
        function prMarkClean() {
          if (!pr.exId || !pr.progress || !pr.cleanReady) return;
          const tempo = pr.playedTempo || prTempo();
          const context = pr.playedContext || prContext();
          const result = PP.logClean(pr.progress, pr.exId, { date: todayKey(), time: prNowTime(), tempo, context, settings: prCaptureSettings(), instrument: prInstrument() });
          pr.progress = result.data;
          // 5.40.0: picking: Speed up When it's clean, by its step (After each round has already moved it)
          const stepped = prPickKind() || STRUM4.includes(pr.mode);
          const faster = stepped ? $p('prSpeedUp').value === 'clean' : $p('prAutoFaster').checked;
          const next = stepped ? Math.min(220, tempo + (Number($p('prSpeedStep').value) || 5)) : result.next;
          if (faster) $p('prTempo').value = String(next);
          pr.cleanReady = false; $p('prClean').disabled = true;
          prSaveSettings();
          $p('prSaveStatus').textContent = 'Clean round recorded at ' + tempo + ' bpm for this setup. ' + (faster ? 'Next: ' + next + ' bpm.' : 'Repeat at this speed, or increase it when several rounds feel easy.');
          prChanged();
        }

        // ── Help ──
        function prHelp() {
          const id = pr.view === 'player' ? pr.exId : null;
          pr.slides = window.ukemusic.practiceHelp.slides(id, prInstrument());
          $p('prHelpTitle').textContent = id ? 'How it works' : 'How My Practice works';
          $p('prHelpDialog').style.setProperty('--pr-cat', id ? prColour(pr.exDef.cat) : 'var(--accent)');
          const dialog = $p('prHelpDialog');
          if (!dialog.open) dialog.showModal();
          prSlide(0);
        }
        function prSlide(index) {
          if (!pr.slides || index < 0 || index >= pr.slides.length) return;
          pr.slide = index;
          const slide = pr.slides[index];
          const last = index === pr.slides.length - 1;
          const content = $p('prHelpContent');
          content.innerHTML = `<div class="pr-slide-pic">${slide.picture}</div><p class="pr-slide-count">${index + 1} of ${pr.slides.length}</p><h3>${escapeHtmlText(slide.title)}</h3><p>${escapeHtmlText(slide.text)}</p>`;
          content.scrollTop = 0;
          $p('prSlideDots').innerHTML = pr.slides.map((_, i) => `<i class="${i === index ? 'on' : ''}"></i>`).join('');
          $p('prSlideBack').disabled = index === 0;
          $p('prSlideNext').textContent = last ? (pr.view === 'player' ? 'Got it' : 'Let’s go') : 'Next →';
          $p('prSlideNext').focus({ preventScroll: true });
        }
        // The guide to print: the same pictures and words, and every exercise (src/practice-help.js)
        async function prPrintGuide() {
          const html = window.ukemusic.practiceHelp.guideHtml({ made: `ukemusic ${window.ukemusic.appVersion || ''}`.trim() });
          const note = $p('prGuideNote');
          if (window.ukemusic.isWeb) {
            const frame = document.createElement('iframe');
            frame.title = 'Print the My Practice guide';
            frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px';
            frame.onload = () => { frame.contentWindow.addEventListener('afterprint', () => frame.remove(), { once: true }); frame.contentWindow.focus(); frame.contentWindow.print(); };
            frame.srcdoc = html;
            document.body.append(frame);
            return;
          }
          note.textContent = 'Making the PDF…';
          try {
            const file = await window.ukemusic.practiceChartPdf({ songsFolder: songsFolder(), fileName: 'My Practice guide.pdf', html });
            note.textContent = file ? `Saved: ${file}` : 'Not saved';
          } catch (error) {
            note.textContent = `Couldn't make the PDF: ${String(error.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`;
          }
        }

        // 5.35.0/5.36.0 (the UI checklist): the exercises laid out in the four sections with strum boxes:
        // strumming, and the chord changes (Chord switching, Barre chords, Changes on the beat, the shape drill)
        const STRUM4 = ['strum', 'change', 'drill', 'blues'];   // 5.37.0: the blues too (its 12 bars are the strip)
        // the ones the strum ear scores stroke by stroke (Changes on the beat has its own ear: the chord at each change)
        const prRhythmMode = () => STRUM4.includes(pr.mode) && pr.exId !== 'change-beat';
        const STAGE = {
          strum: ['shapes', 'steps'], blues: ['shapes', 'steps'], change: ['shapes', 'steps'],
          drill: ['shapes', 'steps'], spider: ['fret', 'legend', 'finger', 'tab', 'beats'], notes: ['fret', 'legend', 'finger', 'tab', 'beats'],
          noodle: ['fret', 'legend', 'finger', 'steps', 'beats'], metronome: ['big', 'beats'], oneminute: ['shapes', 'big'], quiz: ['quiz']
        };
        function prShowMode(mode, { quiet = false } = {}) {
          if (mode !== pr.mode && player && player.playing) prStop();
          pr.mode = mode;
          practiceEl.dataset.mode = mode;   // 5.1: One-minute changes has its own layout
          for (const sec of practiceEl.querySelectorAll('.pr-section[data-for]')) sec.hidden = !sec.dataset.for.split(' ').includes(mode);
          for (const row of practiceEl.querySelectorAll('[data-not]')) row.hidden = row.dataset.not.split(' ').includes(mode);
          const rounds = ['blues', 'spider', 'notes'].includes(mode);
          $p('prBarsLabel').textContent = mode === 'blues' ? 'Times round the 12 bars' : (rounds ? 'Times round' : 'Bars');
          const bars = $p('prBars');
          const keep = bars.value;
          bars.replaceChildren(...(rounds
            ? [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ...(mode !== 'blues' ? [['8', '8']] : []), ['0', 'Keep going']]
            : [['4', '4'], ['8', '8'], ['12', '12'], ['16', '16'], ['32', '32'], ['0', 'Keep going']]).map(([v, l]) => new Option(l, v)));
          bars.value = [...bars.options].some((o) => o.value === keep) ? keep : (rounds ? '2' : '8');
          const parts = STAGE[mode] || [];
          practiceEl.querySelector('.pr-shapes').hidden = !parts.includes('shapes');
          $p('prSteps').hidden = !parts.includes('steps');
          $p('prBeats').hidden = !parts.includes('beats');
          $p('prFret').hidden = !parts.includes('fret');
          $p('prFingerNow').hidden = !parts.includes('finger');
          $p('prTab').hidden = !parts.includes('tab');
          $p('prLegend').hidden = !parts.includes('legend');
          $p('prGrid').hidden = !parts.includes('grid');
          $p('prBig').hidden = !parts.includes('big');
          $p('prQuiz').hidden = !parts.includes('quiz');
          $p('prCount').hidden = mode !== 'oneminute';
          prListenShow();
          for (const span of practiceEl.querySelectorAll('[data-legend]')) span.hidden = span.dataset.legend !== (mode === 'noodle' ? 'noodle' : 'notes');
          $p('prNowCaption').textContent = mode === 'oneminute' ? 'From' : 'Now';
          $p('prNextCaption').textContent = mode === 'oneminute' ? 'To' : 'Next';
          pr.fret = null;
          prUpdateMobile();
          if (!quiet) prPreview();
        }

        // ── Exercises: what the controls describe ──
        // Chord trainers: { kind: 'chords', barList: [{ chords, pattern, label?, level? }], beats, … }
        // Note trainers:  { kind: 'notes', notes, names, tuning, beats: 4, key, tip }
        // 4.99.21: a song's passage (a song plan's step: Play the Chorus, Play the chords in order):
        // the song's own lines, played as the song plays them (its bars, strum and timing)
        function prPassageSchedule(P, { countIn = false } = {}) {
          let ir = window.ukemusic.parseSong(P.text, (P.parse && P.parse.options) || {});
          if (P.shift) ir = window.ukemusic.transposeIR(ir, P.shift, (P.parse && P.parse.transpose) || {});
          // 5.60.0 (the 5.58 review): a song's passage counts in two bars too, as the exercises do
          const pattern = String(P.pattern || ir.find?.((n) => n.type === 'strum')?.pattern || '').replace(/[^A-Za-z-]/g, '');
          const schedule = window.ukemusic.buildSchedule(ir, { library: prLibrary(), instrument: prInstrument(), tempo: prTempo(), countIn, ...(countIn ? { countInBars: 2, countInAnds: pattern.length >= 8 } : {}), startLine: P.from, endLine: P.to, swing: state.config?.playback?.swing || 'auto' });
          return { ir, schedule };
        }
        function prPassageExercise() {
          const P = pr.passage;
          const { schedule } = prPassageSchedule(P);
          const beats = schedule.beatsPerBar || schedule.bars[0]?.beats || 4;
          const barLen = (60 / schedule.tempo) * beats;
          const n = Math.max(1, Math.round((schedule.duration - schedule.countInDuration) / barLen));
          const barList = [];
          for (let k = 0; k < n; k += 1) {
            const at = schedule.countInDuration + k * barLen + 1e-6;
            let slot = schedule.bars[0];
            for (const b of schedule.bars) if (b.time <= at) slot = b;
            barList.push({ chords: [slot ? slot.chord : ''], pattern: slot ? slot.pattern : 'D', line: slot ? slot.line : 0 });
          }
          const words = {};
          String(P.text).split(/\r?\n/).forEach((l, i) => { words[i + 1] = l.replace(/\[[^\]]*\]/g, '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim(); });
          return { kind: 'chords', pattern: barList[0].pattern, beats, barList, passage: { ...P, words }, endless: false };
        }
        // 5.54.0 (Mark's practice feedback: not enough to hear the rhythm at the start): strumming and
        // Chord switching start with a Listen bar, as Learn a strum and picking do: the app strums the
        // first bar (louder), then every bar is yours. Only before the first round. Not where the bar
        // would give the game away (Progressions from memory) or already has its own (Learn a strum, the
        // ladder, Strum switch, Changes on the beat), nor in a song's passage.
        const prHearsFirst = (ex) => ex.kind === 'chords' && !ex.passage && !ex.steps && !ex.noodle && !ex.drill && !ex.switched && !ex.ladder
          && ['strum', 'change', 'blues'].includes(pr.mode) && pr.exId !== 'change-beat' && !pr.exDef?.memory;   // 5.60.0: the blues too
        function prExercise() {
          const ex = prExerciseBars();
          if (!prHearsFirst(ex) || !ex.barList.length) return ex;
          const first = ex.barList[0];
          return { ...ex, barList: [{ ...first, label: 'Listen', level: 'loud', step: 'listen' }, ...ex.barList], listenBars: 1 };
        }
        function prExerciseBars() {
          if (pr.passage && pr.mode === 'strum') return prPassageExercise();
          const count = Number($p('prBars').value);
          const endless = count === 0;
          const mode = pr.mode;
          if (mode === 'spider') return prMarkFirst({ ...prSpiderExercise(endless ? 16 : count), endless });
          if (mode === 'notes') return prMarkFirst({ ...prNotesExercise(endless ? 16 : count), endless });
          if (mode === 'quiz') return { kind: 'quiz', beats: 4 };
          if (mode === 'metronome') return { kind: 'metro', beats: Number($p('prMetroBeats').value) || 4, endless: true };
          if (mode === 'oneminute') return { kind: 'oneminute', from: prChordOf($p('prFromRoot'), $p('prFromType')), to: prChordOf($p('prToRoot'), $p('prToType')), beats: 4 };
          if (mode === 'blues') {
            const chart = T.bluesChart({ key: $p('prBluesKey').value, sevenths: $p('prSevenths').checked, quickChange: $p('prQuick').checked, turnaround: $p('prTurn').checked });
            const rounds = endless ? 4 : count;
            const pattern = $p('prBluesStrum').value;
            const barList = [];
            for (let r = 0; r < rounds; r += 1) for (const c of chart) barList.push({ chords: [c], pattern });
            const shapes = {};
            if ($p('prShuffle').checked) {
              for (const c of new Set(chart)) {
                const shape = T.shuffleShape(c, prLibrary(), prInstrument());
                if (shape) shapes[c] = shape;
              }
            }
            return { kind: 'chords', pattern, beats: strumBeats(pattern), barList, chart, shapes, endless };
          }
          if (mode === 'change') {
            const to = prChordOf($p('prToRoot'), $p('prToType'));
            const from = prChordOf($p('prFromRoot'), $p('prFromType'));
            const n = endless ? 32 : Math.max(2, count);
            const every = $p('prEvery').value;   // 5.3: every bar, every 2 beats or every beat
            const pattern = $p('prChangeStrum').value;
            const barList = Array.from({ length: n }, (_, i) => ({ chords: every === 'beat' ? [from, to, from, to] : every === 'half' ? [from, to] : [(every === 'two' ? Math.floor(i / 2) : i) % 2 ? to : from], pattern }));   // 5.56.0: every 2 bars, a whole bar to get there
            return { kind: 'chords', pattern, beats: strumBeats(pattern), barList, from, to, endless };
          }
          if (mode === 'drill') {
            const set = chordList($p('prDrillSet').value);
            const chords = set.length ? set : chordList(pr.exDef.set.prDrillSet);
            const n = Math.max(1, Math.round((endless ? 32 : count) / 2));
            const order = $p('prDrillOrder').value;
            // in turn: whole rounds of the chords as typed
            const picks = PL.drillChords(chords, order === 'order' && !endless ? Math.ceil(n / chords.length) * chords.length : n, order);
            const barList = [];
            for (const c of picks) {
              barList.push({ chords: ['N.C.'], pattern: 'D', label: 'form', target: c });
              barList.push({ chords: [c], pattern: 'D', label: 'strum', target: c });
            }
            return { kind: 'chords', pattern: 'D', beats: 4, barList, endless, drill: true };
          }
          if (mode === 'noodle') return prNoodleExercise(endless ? 32 : count, endless);
          // strum (and the rhythm ladder)
          let pattern = $p('prStrum').value;
          $p('prStrumOwnRow').hidden = pattern !== 'own';
          if (pattern === 'own') pattern = $p('prStrumOwn').value.trim() || 'D-DU-UDU';
          const list = chordList($p('prChords').value);
          const chords = list.length ? list : chordList(pr.exDef.set?.prChords || PL.chordChips(prInstrument()).chords[0]);
          const dynamics = $p('prDynamics').checked;
          const barList = [];
          const patternB = $p('prStrumB').value;   // 4.99.5: Strum switch
          if ($p('prStrumSteps').checked && pattern !== 'ladder') {
            // 4.99.5: Learn a strum: listen, muted, one chord, the changes; round again if it keeps going
            const rounds = endless ? 1 : Math.max(1, Math.round(count / 17));
            for (let r = 0; r < rounds; r += 1) barList.push(...PL.strumStepBars(pattern, chords, { listen: r === 0 }));   // 5.35.0: listen once, before round 1
            return { kind: 'chords', pattern, beats: strumBeats(pattern), barList, endless, steps: true };
          }
          if (patternB && pattern !== 'ladder' && strumBeats(patternB) === strumBeats(pattern)) {
            const n = endless ? 32 : Math.max(4, Math.ceil(count / 4) * 4);
            barList.push(...PL.switchBars(pattern, patternB, chords, n));
            if (dynamics) barList.forEach((b, i) => { b.level = Math.floor(i / 2) % 2 ? 'loud' : 'soft'; });
            return { kind: 'chords', pattern, beats: strumBeats(pattern), barList, endless, switched: true };
          }
          if (pattern === 'ladder') {
            const rounds = endless ? 4 : Math.max(1, Math.ceil(count / (PL.LADDER.length * 2)));
            for (let r = 0; r < rounds; r += 1) {
              for (const step of PL.LADDER) for (let b = 0; b < 2; b += 1) barList.push({ chords: [chords[barList.length % chords.length]], pattern: step.pattern, label: step.name });
            }
          } else {
            const n = endless ? 32 : count;
            for (let i = 0; i < n; i += 1) barList.push({ chords: [chords[i % chords.length]], pattern });
          }
          if (dynamics) barList.forEach((b, i) => { b.level = Math.floor(i / 2) % 2 ? 'loud' : 'soft'; });
          return { kind: 'chords', pattern: barList[0].pattern, beats: strumBeats(barList[0].pattern), barList, endless, ladder: pattern === 'ladder' };
        }

        function prSpiderExercise(rounds) {
          const tuning = prTuning();
          const names = F.stringNames(tuning);
          const id = $p('prSpider').value || '1234';
          const opts = { patternId: id, strings: tuning.length, startFret: Number($p('prStartFret').value), rounds, upAndBack: $p('prUpBack').checked, moveUp: $p('prMoveUp').checked, moveDown: $p('prStretch').checked, hop: $p('prHop').checked };
          const notes = F.spiderNotes(opts);
          let tip = F.PATTERNS.find((p) => p.id === id)?.tip || '';
          if (opts.hop) tip = 'String hopping: the picking hand jumps over a string with every note. Look at the arrow on the right, and keep the fretting fingers close to the strings.';
          if (opts.moveDown) tip = 'Stretching: up the neck the frets are close together; each round comes a fret lower, so the stretch grows a little at a time. Never force it: if it hurts, stop at that fret.';
          return { kind: 'notes', notes, names, tuning, beats: 4, key: JSON.stringify(opts) + tuning.join(','), tip };
        }
        /** 5.32.0 (Mark: the listening round was long): Hear it once is the first bar (a tune: once
         * through), not a whole round; marked on each note as first, and read where the app plays */
        function prMarkFirst(ex) {
          if (!ex?.notes?.length || ex.ear) return ex;
          ex.notes.forEach((n) => { n.first = false; });
          ex.listenCount = 0;
          // 5.33.0 (Mark: "why not listen once, then the number of rounds is clearer?"): with Hear it once,
          // the app plays an extra Listen bar before round 1 (a copy of the first bar it picks; a tune: once
          // through), not counted as a round and never marked; every round after it is all yours
          if ($p('prSound').value !== 'once') return ex;
          const perBar = (Number($p('prPerBeat').value) || 1) * 4;
          const tune = pr.mode === 'notes' && $p('prNotesKind').value === 'melody';
          let from = 0;
          while (!tune && from < ex.notes.length && ex.notes.slice(from, from + perBar).some((n) => n.rest)) from += perBar;
          const model = tune ? ex.notes.filter((n) => n.round === 0) : ex.notes.slice(from, from + perBar);
          if (!model.length || model.some((n) => n.rest)) return ex;
          const listen = model.map((n) => ({ ...n, round: 0, first: true, listen: true }));
          ex.notes = [...listen, ...ex.notes];
          ex.listenCount = listen.length;
          return ex;
        }
        /** 5.32.0: the picking finger(s): a pinch is p+a */
        const prRh = (n) => (n.with ? [n.rh, ...n.with.map((w) => w.rh)].join('+') : n.rh);
        const prFirstBar = (n) => (typeof n.first === 'boolean' ? n.first : n.round === 0);
        /** 5.38.0: ear training: each phase (listen, you, the answer) padded with silent gap notes to whole bars,
         * so a bar of the tab is one phase and the band changes with the bar (the UI checklist: one clear flow) */
        function prEarBars(notes, perBar) {
          const out = [];
          let k = 0;
          while (k < notes.length) {
            const group = [];
            const r = notes[k].round;
            while (k < notes.length && notes[k].round === r) { group.push(notes[k]); k += 1; }
            out.push(...group);
            const last = group[group.length - 1];
            for (let g = group.length; g % perBar; g += 1) out.push({ ...last, rest: true, gap: true, audible: false, with: undefined });
          }
          return out;
        }
        function prNotesExercise(rounds) {
          const tuning = prTuning();
          const names = F.stringNames(tuning);
          const kind = $p('prNotesKind').value;
          let notes = [];
          let tip = '';
          if (kind === 'scale') {
            notes = NL.scaleNotes({ root: $p('prScaleRoot').value, scale: $p('prScale').value, tuning, position: Number($p('prScalePos').value), rounds, upAndBack: $p('prScaleBack').checked, seq: Number($p('prSeq').value) });
            tip = 'One finger per fret in the box: say the note names as you play them. Keep the notes clear and even.';
          } else if (kind === 'picking') {
            const chords = chordList($p('prPickChords').value).map((name) => {
              const def = window.ukemusic.chordDefinition(prLibrary(), name);
              if (!def) return null;
              const base = Math.max(1, Number(def.base_fret) || 1);
              return { name, frets: def.frets.map((f) => (typeof f === 'number' && f > 0 ? f + base - 1 : f)), fingers: def.fingers || [] };
            }).filter(Boolean);
            // 5.33.0: time to fret the next chord: bars on each chord, open strings first, a get-ready bar (or 2 beats) before a change
            notes = chords.length ? NL.pickingNotes({ chords, patternId: $p('prPickPattern').value, rounds, strings: tuning.length, perBar: prPickPerBar(), each: Number($p('prPickEach').value) || 1, openFirst: $p('prPickOpen').checked ? 1 : 0, ready: $p('prPickReady').value || 'none' }) : [];
            tip = 'Hold the whole chord down with the left hand; the right hand picks one string at a time. Thumb (p) for the G string, index (i) C, middle (m) E, ring (a) A.' + ($p('prPickReady').value !== 'none' ? ' In a get-ready bar, don’t pick: fret the next chord, and start again on the next bar.' : '');
          } else if (kind === 'single') {
            notes = NL.singleStringNotes({ strings: tuning.length, rounds });
            tip = 'Index and middle take turns (i m i m), plucking up into the palm. Keep the other fingers resting lightly.';
          } else if (kind === 'alternate') {
            notes = NL.alternatingNotes({ strings: tuning.length, rounds: Math.max(1, Math.ceil(rounds / 2)), perBar: prPickPerBar() });
            tip = 'Two strings a bar: index on the lower, middle on the higher (i m i m). Then the next pair up, and back down: the right hand learns the jump between strings.';
          } else if (kind === 'updown') {
            notes = NL.upDownNotes({ strings: tuning.length, rounds });
            tip = 'Up the four strings and back down, index and middle taking turns: the same every bar. Keep the hand still: only the fingers move.';
          } else if (kind === 'melody') {
            notes = NL.melodyNotes({ id: $p('prMelody').value, tuning, rounds });
            tip = 'One finger per fret: index on fret 1, middle on 2, ring on 3. Hum along: it helps your ear and your timing.';
          } else if (kind === 'ear') {
            const earKey = [$p('prScaleRoot').value, $p('prEarLength').value, tuning.join(',')].join('|');
            if (!pr.earCache || pr.earCache.key !== earKey) pr.earCache = { key: earKey, notes: NL.callResponseNotes({ root: $p('prScaleRoot').value, scale: 'majorPent', tuning, phrases: 1, length: Number($p('prEarLength').value) }) };
            notes = prEarBars(pr.earCache.notes, 4);   // 5.38.0: each phase fills whole bars, so the tab's bar is one phase
            tip = $p('prEarPace').value === 'wait'
              ? 'Hum the phrase before you play it: a note you can sing is easier to find. It always starts on the key note.'
              : 'Listen to the phrase (the fretboard hides it), play it back in the gap, then see and hear the answer. It always starts on the key note.';
          }
          const key = [kind, $p('prScaleRoot').value, $p('prScale').value, $p('prScalePos').value, $p('prSeq').value, $p('prPickPattern').value, $p('prPickChords').value, $p('prMelody').value, $p('prPerBeat').value, $p('prPickEach').value, $p('prPickOpen').checked, $p('prPickReady').value, rounds, tuning.join(',')].join('|');
          return { kind: 'notes', notes, names, tuning, beats: 4, key, tip, ear: kind === 'ear', noLeftHand: ['single', 'alternate', 'updown'].includes(kind) };
        }

        // Noodling: a backing (chord loop) with the notes that fit shown on the fretboard
        function prNoodleExercise(count, endless) {
          const key = $p('prNoodleKey').value;
          const backing = $p('prNoodleBacking').value;
          let chords;
          if (backing === 'blues') chords = T.bluesChart({ key: T.BLUES_KEYS[key] ? key : 'C', sevenths: true });
          else if (backing === 'drone') chords = [key];
          else chords = PL.progressionChords(backing, key);
          const pattern = $p('prNoodleStrum').value;
          const n = endless ? 32 : Math.max(count, chords.length);
          const qa = $p('prNoodleQA').checked;
          const rhythm = $p('prNoodleRhythm').checked;
          const barList = Array.from({ length: n }, (_, i) => ({
            chords: [chords[i % chords.length]],
            pattern,
            label: qa ? (Math.floor(i / 2) % 2 ? 'answer' : 'question') : null,
            idea: rhythm ? PL.RHYTHM_IDEAS[Math.floor(i / 2) % PL.RHYTHM_IDEAS.length] : null
          }));
          return { kind: 'chords', noodle: true, pattern, beats: strumBeats(pattern), barList, endless, key, set: $p('prNoodleNotes').value, qa, chords, backing };
        }

        // ── Before starting: show the first chords / the first note and the tips ──
        function prPreview() {
          if (player && player.playing && pr.schedule) return;
          if (pr.mode === 'oneminute' && pr.oneMinute && pr.oneMinute.running) return;
          if (pr.mode === 'quiz') { prQuizPreview(); return; }   // 5.71.0
          const ex = prExercise();
          pr.ex = ex;
          pr.shown = {};
          pr.memo = pr.exDef?.memory ? prMemoryInfo() : null; // 4.61: before Start, just the numbers
          pr.memoryHide = true;
          if (ex.kind === 'notes') {
            pr.lastNote = null;
            pr.tabRound = null;
            if (ex.notes.length) prDrawSpider(ex, -1);
            if (ex.notes.length) prDrawCount(ex, -1);
            prDrawBeats(4, -1);
            $p('prWhere').textContent = ex.notes.length ? (ex.ear ? 'Press Start: listen to the phrase, then play it back.' : 'Press Start, or Show me to watch and hear one slow round first.') : 'Nothing to play: check the chords.';
            prTips(ex);
            return;
          }
          if (ex.kind === 'metro') {
            prDrawBeats(ex.beats, -1);
            $p('prBigMain').textContent = `${prTempo()}`;
            $p('prBigSub').textContent = 'beats per minute · press Start';
            pr.metroRun = null;
            prSoloMetro(ex, -1);
            $p('prScores').replaceChildren();
            $p('prWhere').textContent = '';
            prTips(ex);
            return;
          }
          if (ex.kind === 'oneminute') {
            prShowChords(ex, ex.from, ex.to);
            $p('prHeard').hidden = true; $p('prAdvice').hidden = true;
            $p('prBigMain').textContent = '1:00';
            $p('prBigSub').textContent = $p('prListen').checked
              ? `${ex.from} → ${ex.to}: press Start, then strum each chord. The app hears which chord it is and counts the changes.`
              : `${ex.from} → ${ex.to}: press Start, then strum once on each chord and count the changes in your head.`;
            $p('prCount').disabled = true;
            prListenShow();
            prDrawScores(ex);
            $p('prWhere').textContent = '';
            prTips(ex);
            return;
          }
          const first = ex.barList[0];
          if (ex.noodle) {
            prDrawNoodle(ex, first.chords[0], null);
            $p('prFingerNow').dataset.turn = ''; $p('prFingerNow').textContent = `Backing: ${ex.chords.join(' ')} · play any of the dots`;
            prSoloNoodle(ex, -1);
          } else {
            prShowChords(ex, ex.drill ? first.target : first.chords[0], ex.drill ? (ex.barList[2]?.target || '') : prNextChange(ex, 0));
          }
          pr.stepsKey = null;
          prDrawSteps(first.pattern, ex.beats, 1, -1);
          prDrawBeats(ex.beats, -1);
          prStrumHeardClear();
          if (STRUM4.includes(pr.mode)) prStrumTop(ex, -1);   // 5.35.0; 5.36.0 the chord changes too
          $p('prWhere').textContent = 'Press Start.';
          prGrid(ex, -1);
          prTips(ex);
        }

        function prTips(ex) {
          const tips = [];
          const mode = pr.mode;
          if (mode === 'change' || mode === 'oneminute') {
            for (const t of T.changeTips(ex.from, ex.to, prLibrary(), prInstrument())) tips.push(t);
            const partners = T.partnersFor(ex.to).filter((c) => window.ukemusic.chordDefinition(prLibrary(), c));
            $p('prPartners').replaceChildren(...partners.map((c) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.textContent = `from ${c}`;
              b.addEventListener('click', () => { prChordSelects($p('prFromRoot'), $p('prFromType'), c); prChanged(); });
              return b;
            }));
            if (!window.ukemusic.chordDefinition(prLibrary(), ex.to)) tips.unshift(`There's no ${ex.to} shape for this instrument: choose another chord.`);
            if (mode === 'oneminute') tips.push('Clean means every string rings: check before you count it. Try the same pair every day and watch the score climb.');
          }
          if (mode === 'blues' && $p('prShuffle').checked) tips.push('Shuffle: on beats 2 and 4, add the finger shown on the second diagram (two frets above the note it replaces), then lift it again.');
          if (ex.kind === 'notes') {
            if (ex.tip) tips.push(ex.tip);
            if (!ex.ear && $p('prSound').value === 'demo') tips.push('Sound: the notes play on the first round so you can hear it; on the next you play them yourself to the click, and so on.');
            if (!ex.ear && $p('prSound').value === 'once') tips.push(pr.mode === 'notes' && $p('prNotesKind').value === 'melody' ? 'Sound: the tune plays once so you can hear it; after that every round is yours, to the click.' : 'Sound: the first bar plays so you can hear it; after that it’s all yours, to the click.');   // 5.31.0; 5.32.0: one bar
          }
          if (mode === 'strum') {
            tips.push('Keep your hand moving down and up all the time, like the arrows: only touch the strings on the strokes shown. A dot is a miss.');
            if ($p('prStrum').value === 'ladder') tips.push('The ladder: the hand moves faster each step but stays relaxed. Count out loud.');
            if ($p('prDynamics').checked) tips.push('Soft bars: brush the strings lightly near the neck. Loud bars: more arm, not a tighter grip.');
          }
          if (mode === 'drill') tips.push('In the silent bar, put the shape down; strum once on the next bar and listen: every string should ring. Lift off completely before the next one.');
          if (mode === 'quiz') tips.push(prQuizKind().help, 'Not sure? Hear it again as often as you like: it isn’t counted. Humming what you heard helps.');
          if (mode === 'metronome') tips.push('Play anything: a strum, a scale, a song. Aim to land exactly on the click, so it seems to disappear.');
          if (ex.noodle) {
            tips.push('Any dot fits the backing. The big orange dots are the chord\'s own notes: landing on one when the chord changes sounds strong. The key note has a ring.');
            if (ex.qa) tips.push('Question and answer: two bars the app plays a short phrase (lit on the fretboard); the next two bars are yours. Answer with something similar but different.');
            if ($p('prNoodleRhythm').checked) tips.push('Rhythm ideas: ta is one beat, ti-ti two half beats, ta-a two beats. Keep to a few notes and play with the rhythm.');
            if (pr.exDef && pr.exDef.create) tips.push('Found something you like? Save as a new song, then write it in the tab block, so you won\'t forget it.');
          }
          $p('prTips').innerHTML = tips.map((t) => `<p>${escapeHtmlText(t)}</p>`).join('');
        }

        // ── Chord display ──
        // ── 4.61: Progressions from memory: the key and the numbers; the chords show later ──
        function prMemoryInfo() {
          const id = $p('prProgression').value;
          const prog = PL.PROGRESSIONS.find((p) => p.id === id);
          if (!prog) return null;
          const key = $p('prProgKey').value;
          const chords = PL.progressionChords(id, key);
          const numerals = prog.name.split(' ')[0].split('–');
          const names = {};
          chords.forEach((c, i) => { names[c] = numerals[i] || '?'; });
          const reveal = Number($p('prMemoryReveal').value);
          const keyLabel = prog.minor ? `${window.ukemusic.keyCharts.relativeMinor(key).replace(/m$/, '')} minor` : `${key} major`;
          return { names, numerals, keyLabel, hideBars: reveal ? reveal * chords.length : Infinity };
        }
        // Each Start: a progression and a key you haven't just had, for your instrument
        function prMemoryPick() {
          if (!$p('prMemoryNew').checked) return;
          const progs = PL.PROGRESSIONS.filter((p) => $p('prMemoryMinor').checked || !p.minor);
          const keys = window.ukemusic.keyCharts.chartKeys(prInstrument());
          const last = `${$p('prProgression').value}|${$p('prProgKey').value}`;
          let pick;
          for (let tries = 0; tries < 20; tries += 1) {
            pick = [progs[Math.floor(Math.random() * progs.length)].id, keys[Math.floor(Math.random() * keys.length)]];
            if (pick.join('|') !== last) break;
          }
          $p('prProgression').value = pick[0];
          if (![...$p('prProgKey').options].some((o) => o.value === pick[1])) $p('prProgKey').appendChild(new Option(pick[1], pick[1]));
          $p('prProgKey').value = pick[1];
          $p('prChords').value = PL.progressionChords(pick[0], pick[1]).join(' ');
        }
        /** 5.37.0: the blues' place, short enough for the band on a phone */
        // 5.60.0: the Listen bar before the first round isn't one of the 12
        const prBluesShort = (ex, i) => { const L = ex.listenBars || 0; const n = i - L; return n < 0 ? 'Listen: not counted' : `Bar ${(n % 12) + 1} of 12 · round ${Math.floor(n / 12) + 1}${ex.endless ? '' : `/${(ex.barList.length - L) / 12}`}`; };
        /** 5.37.0: the next chord that differs from the one at bar i (the strip's "next"); the old rule (the next bar) outside the four-part screens */
        function prNextChange(ex, i) {
          const list = ex.barList || [];
          const b = list[i] || { chords: [] };
          if (!STRUM4.includes(pr.mode)) return b.chords[1] || list[i + 1]?.chords[0] || '';
          const now = b.chords[0];
          for (const c of [...b.chords.slice(1), ...list.slice(i + 1).flatMap((x) => x.chords || [])]) if (c && c !== now) return c;
          return '';
        }
        function prShowChords(ex, nowName, nextName, { caption = null } = {}) {
          const memo = pr.exDef?.memory && pr.memoryHide !== false ? pr.memo : null;
          if (memo) {
            const numeral = (name) => (name ? memo.names[name] || '?' : '');
            const cap = `In ${memo.keyLabel}: ${memo.numerals.join(' – ')}`;
            if (pr.shown.now !== `?${nowName}`) {
              pr.shown.now = `?${nowName}`;
              $p('prNowCaption').textContent = cap;
              $p('prNowName').textContent = numeral(nowName) || '–';
              $p('prNowDiagram').innerHTML = nowName ? `${prBlankDiagram()}<div class="pr-memory-q" aria-label="Find this chord">?</div>` : prBlankDiagram();   // 5.10.1: in a diagram's room
              $p('prNowNote').textContent = '';
            }
            if (pr.shown.next !== `?${nextName}`) {
              pr.shown.next = `?${nextName}`;
              $p('prNextName').textContent = numeral(nextName) || '–';
              $p('prNextDiagram').innerHTML = prBlankDiagram();
            }
            return;
          }
          if (pr.exDef?.memory && pr.shown.now?.startsWith('?')) $p('prNowCaption').textContent = 'Now';
          const now = nowName || '';
          const next = nextName || '';
          if (caption !== null) $p('prNowCaption').textContent = caption;
          if (pr.shown.now !== now) {
            pr.shown.now = now;
            $p('prNowName').textContent = now || '–';
            const shape = ex.shapes && ex.shapes[now];
            if (shape) {
              $p('prNowDiagram').innerHTML = `<div>${prDiagram(now)}</div><div class="pr-shuffle">${prDiagram(`${now} +`, shape.frets, shape.fingers, { named: true })}</div>`;
              const names = (window.ukemusic.instrument(prInstrument()).strings || []).map((m) => NOTE_NAMES[m % 12]);
              const fingerName = { 1: 'first', 2: 'second', 3: 'third', 4: 'little' }[shape.finger] || 'another';
              $p('prNowNote').textContent = `Beats 2 and 4: add your ${fingerName} finger on the ${names[shape.string] || ''} string, fret ${shape.to} (finger ${shape.finger} on the second diagram).`;
            } else {
              $p('prNowDiagram').innerHTML = now && now !== 'N.C.' ? prDiagram(now) : prBlankDiagram();
              $p('prNowNote').textContent = ex.shapes && pr.mode === 'blues' && $p('prShuffle').checked ? 'No shuffle shape for this chord: play it as it is.' : '';
            }
          }
          if (pr.shown.next !== next) {
            pr.shown.next = next;
            $p('prNextName').textContent = next || '–';
            $p('prNextDiagram').innerHTML = next && next !== 'N.C.' ? prDiagram(next) : prBlankDiagram();
          }
        }
        function prDrawSteps(pattern, beats, share, lit) {
          const steps = stripSteps(pattern, beats);
          const shown = steps.slice(0, Math.max(1, Math.round(steps.length * share)));
          const key = `${pattern}|${shown.length}`;
          if (pr.stepsKey !== key) {
            pr.stepsKey = key;
            $p('prSteps').replaceChildren(...shown.map((s) => {
              const cell = document.createElement('span');
              cell.className = `k-step${s.accent ? ' accent' : ''}${s.stroke === '-' ? ' rest' : ''}`;
              cell.innerHTML = `<span class="sym">${window.UkeStrumSymbols ? window.UkeStrumSymbols.symbol(s.stroke) : s.stroke}</span><span class="num">${s.num || ''}</span>`;   // 4.99.16: ⇣ for palm-muted too
              return cell;
            }));
            // 5.35.0: a box for what was heard under each stroke box (the same widths, so they line up)
            $p('prStrumHeard').replaceChildren(...shown.map((s) => {
              const cell = document.createElement('span');
              cell.className = `k-step${s.stroke === '-' ? ' rest' : ''}`;
              return cell;
            }));
            pr.strumHeardKey = '';
            if (pr.rhythm) prStrumHeardDraw(pr.rhythm);
          }
          [...$p('prSteps').children].forEach((c, i) => c.classList.toggle('on', i === lit));
        }
        function prDrawBeats(beats, lit) {
          if ($p('prBeats').children.length !== beats) {
            $p('prBeats').replaceChildren(...Array.from({ length: beats }, (_, i) => {
              const dot = document.createElement('span');
              if (i === 0) dot.className = 'one';
              return dot;
            }));
          }
          [...$p('prBeats').children].forEach((d, i) => d.classList.toggle('on', i === lit));
        }
        function prGrid(ex, lit) {
          const grid = $p('prGrid');
          grid.hidden = pr.mode !== 'blues' || STRUM4.includes(pr.mode);   // 5.37.0: the strip shows the 12 bars
          if (grid.hidden) return;
          if (grid.dataset.key !== ex.chart.join(' ')) {
            grid.dataset.key = ex.chart.join(' ');
            grid.replaceChildren(...ex.chart.map((c) => { const s = document.createElement('span'); s.textContent = c; return s; }));
          }
          [...grid.children].forEach((c, i) => c.classList.toggle('on', i === lit));
        }

        // ── The fretboard (note trainers and noodling) ──
        const SVGNS = 'http://www.w3.org/2000/svg';
        const svgEl = (tag, attrs = {}, parent = null) => {
          const el = document.createElementNS(SVGNS, tag);
          for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
          if (parent) parent.appendChild(el);
          return el;
        };
        // Drawn once per exercise; the hand box, the finger dots and the arrow move on it
        function prFretboard(ex) {
          const strings = ex.tuning.length;
          const maxFret = ex.notes && ex.notes.length ? Math.max(...ex.notes.map((n) => n.fret)) : 7;
          // 5.34.0: picking: a board only as long as the exercise needs, its strings the tab's rows beside it (on a phone, shorter still)
          const four = !ex.noodle && Boolean(prPickKind());
          const slips = four && prFretSlips();
          const compact = four && window.innerWidth <= 600;
          const shapeMax = four ? Math.max(0, ...ex.notes.flatMap((n) => (n.shape || []).filter((f) => typeof f === 'number'))) : 0;
          const frets = four ? Math.max(compact ? 3 : 5, maxFret + (slips ? 1 : 0), shapeMax) : Math.max(8, maxFret + 1);
          const left = $p('prLeftHanded').checked;
          const key = `${strings}:${frets}:${ex.names.join('')}:${ex.noodle ? 'n' : 'x'}:${left}:${four ? (compact ? 'c' : 'f') : ''}`;
          if (pr.fret && pr.fret.key === key) return pr.fret;
          const W = compact ? (frets > 4 ? 26 : 34) : (frets > 6 ? 52 : 70);   // a long board: narrower frets, so the tab still fits beside it
          const X0 = compact ? 36 : 84;
          const Y0 = 132;   // room above the board for the hand
          const H = 34;
          const width = X0 + frets * W + (compact ? 50 : 130);   // room on the right for the plucking hand
          const height = Y0 + (strings - 1) * H + 40;
          const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'Fretboard' });
          svgEl('rect', { class: 'board', x: X0, y: Y0 - 14, width: frets * W, height: (strings - 1) * H + 28, rx: 4 }, svg);
          const yOf = (string) => Y0 + (strings - 1 - string) * H;   // highest string on top, as in tab
          const xOf = (fret) => (fret === 0 ? X0 - 22 : X0 + (fret - 0.5) * W);   // open strings just left of the nut
          for (const f of [3, 5, 7, 10, 12]) if (f <= frets) svgEl('circle', { class: 'inlay', cx: xOf(f), cy: Y0 + ((strings - 1) * H) / 2, r: 8 }, svg);
          for (let f = 1; f <= frets; f += 1) {
            svgEl('line', { class: 'fretwire', x1: X0 + f * W, y1: Y0 - 14, x2: X0 + f * W, y2: yOf(0) + 14 }, svg);
            const num = svgEl('text', { class: 'fretnum', x: xOf(f), y: height - 6 }, svg);
            num.textContent = f;
          }
          svgEl('line', { class: 'nut', x1: X0, y1: Y0 - 14, x2: X0, y2: yOf(0) + 14 }, svg);
          const plucks = [];
          for (let s = 0; s < strings; s += 1) {
            svgEl('line', { class: 'string', x1: X0 - 36, y1: yOf(s), x2: X0 + frets * W, y2: yOf(s), 'stroke-width': 1.4 + s * 0.15 }, svg);
            plucks.push(svgEl('line', { class: 'pluck', x1: X0 - 36, y1: yOf(s), x2: X0 + frets * W, y2: yOf(s) }, svg));
            if (!compact) { const name = svgEl('text', { class: 'strname', x: X0 - 44, y: yOf(s) }, svg); name.textContent = ex.names[s]; }   // on a phone the tab's names, just beside, do
          }
          const safe = svgEl('g', { class: 'safe-layer' }, svg);
          // The fretting hand, seen from the front as in tab: the fingers come over the edge of
          // the neck from above. The whole hand slides when the position moves up the neck;
          // each finger reaches down to its string when it's in use, and hovers when it isn't.
          const hand = svgEl('g', { class: 'hand' }, svg);
          svgEl('rect', { class: 'box', x: X0 + 3, y: Y0 - 18, width: 4 * W - 6, height: (strings - 1) * H + 34, rx: 10 }, hand);
          const knuckleY = Y0 - 62;
          svgEl('path', { class: 'palm', d: `M ${X0 + 4} ${knuckleY - 6} Q ${X0 + 2 * W} ${knuckleY - 40} ${X0 + 4 * W - 4} ${knuckleY - 6} L ${X0 + 4 * W - 4} ${knuckleY - 40} Q ${X0 + 2 * W} ${knuckleY - 76} ${X0 + 4} ${knuckleY - 40} Z` }, hand);
          const fingerEls = [];
          for (let f = 1; f <= 4; f += 1) {
            const x = X0 + (f - 0.5) * W;
            const finger = svgEl('path', { class: 'finger' }, hand);
            finger.style.d = `path("M ${x} ${knuckleY} L ${x} ${Y0 - 24}")`;
            svgEl('circle', { class: 'knuckle', cx: x, cy: knuckleY, r: 12 }, hand);
            const t = svgEl('text', { class: 'knuckle-num', x, y: knuckleY + 1 }, hand);
            t.textContent = `${f}`;
            fingerEls.push({ el: finger, x });
          }
          // The plucking hand, on the right: points at the string to pluck
          const pluckX = X0 + frets * W + (compact ? 10 : 14);
          const picker = svgEl('g', { class: 'picker' }, svg);
          svgEl('path', { class: 'pick-arrow', d: `M ${pluckX} 0 l 16 -10 l 0 6 l 26 0 l 0 8 l -26 0 l 0 6 z` }, picker);
          const pickText = svgEl('text', { class: 'pick-text', x: pluckX + 48, y: 1, ...(compact ? { visibility: 'hidden' } : {}) }, picker);
          pickText.textContent = 'pluck';
          const makeDot = (cls) => {
            const outer = svgEl('g', {}, svg);
            const inner = svgEl('g', { class: `dot ${cls}` }, outer);
            svgEl('circle', { cx: 0, cy: 0, r: 14 }, inner);
            const t = svgEl('text', { x: 0, y: 1 }, inner);
            return { outer, inner, text: t };
          };
          const held = Array.from({ length: Math.max(6, strings) }, () => makeDot('held'));
          const next = makeDot('next');
          const now = makeDot('now');
          if (left) {
            const drawing = svgEl('g', { transform: `translate(${width} 0) scale(-1 1)` }, svg);
            for (const child of [...svg.children]) if (child !== drawing) drawing.appendChild(child);
            for (const text of drawing.querySelectorAll('text')) {
              const x = Number(text.getAttribute('x')) || 0;
              text.setAttribute('transform', `translate(${2 * x} 0) scale(-1 1)`);
            }
          }
          if (four) {   // 5.34.0: drawn so each string is one row of the tab beside it (--pr-row a string): G lines up with G
            svg.classList.add('four');
            svg.style.setProperty('--rows', String((height - (Y0 - 34)) / H));
          }
          $p('prFret').replaceChildren(svg);
          pr.noodleKey = null;
          pr.fret = { svg, width, height, key, left, xOf, yOf, W, X0, Y0, hand, held, next, now, plucks, fingerEls, knuckleY, picker, pickText, safe };
          return pr.fret;
        }
        function prPlace(dot, note, fb, label = null) {
          if (!note) {
            dot.outer.setAttribute('visibility', 'hidden');
            return;
          }
          dot.outer.setAttribute('visibility', 'visible');
          dot.outer.setAttribute('transform', `translate(${fb.xOf(note.fret)} ${fb.yOf(note.string)})`);
          dot.text.textContent = label !== null ? label : (note.fret === 0 ? '0' : (note.finger || ''));
          dot.inner.classList.toggle('open', note.fret === 0);
        }
        function prFlash(fb, string) {
          const line = fb.plucks[string];
          if (!line) return;
          line.classList.remove('on');
          void line.getBBox();
          line.classList.add('on');
        }
        /** Show note i (and the next one); i = -1: before the start */
        function prDrawSpider(ex, i, { sounding = false, handAway = false } = {}) {
          const fb = prFretboard(ex);
          const note = ex.notes[Math.max(0, i)];
          const next = ex.notes[i + 1];
          if (!note) return;
          const withShape = Boolean(note.shape);
          const hidden = Boolean(note.hidden);
          const resting = Boolean(note.rest) && i >= 0;   // 5.33.0: get ready: the shape to fret, nothing to pick
          // 5.25.0: picking: no hand picture, so no room kept for one above the board (same every frame: nothing moves)
          // 5.30.0 kept the hand for scales, tunes and the spider; 5.34.0 (four sections): the finger is on the dot and under the tab
          const pickTrim = Boolean(prPickKind());
          const top = pickTrim ? fb.Y0 - 34 : 0;
          if ((fb.top || 0) !== top) { fb.top = top; fb.svg.setAttribute('viewBox', `0 ${top} ${fb.width} ${fb.height - top}`); }
          fb.hand.style.display = pickTrim || withShape || ex.noLeftHand || handAway ? 'none' : '';
          // 5.1: after the count-in the hand picture goes; 5.10: its room above the board stays, so the board doesn't move
          fb.hand.style.transform = `translateX(${(Math.max(1, note.position) - 1) * fb.W}px)`;
          // what's held down: the chord shape (picking), or fingers still down on this string
          let held = [];
          if (withShape) {
            note.shape.forEach((fret, string) => {
              if (typeof fret === 'number' && fret > 0) held.push({ string, fret, finger: (note.shapeFingers && note.shapeFingers[string]) || '' });
            });
            held = held.filter((h) => !(i >= 0 && !resting && h.string === note.string));
          } else if (i >= 0 && !hidden) {
            for (let k = i - 1; k >= 0 && held.length < 3; k -= 1) {
              const n = ex.notes[k];
              if (n.string !== note.string || n.round !== note.round || n.back !== note.back) break;
              if (n.fret > 0 && n.fret < note.fret) held.push(n);
            }
          }
          fb.held.forEach((dot, k) => prPlace(dot, held[k], fb, held[k] ? String(held[k].finger || '') : null));
          if (!withShape) {
            const down = new Map();
            if (i >= 0 && !hidden && note.fret > 0) down.set(note.finger, note.string);
            for (const n of held) down.set(n.finger, n.string);
            fb.fingerEls.forEach(({ el, x }, k) => {
              const string = down.get(k + 1);
              const tip = string === undefined ? fb.Y0 - 24 : fb.yOf(string);
              el.style.d = `path("M ${x} ${fb.knuckleY} L ${x} ${tip}")`;
              el.classList.toggle('pressing', k + 1 === note.finger && i >= 0 && note.fret > 0);
            });
          }
          // the right hand points at the string to pluck
          // 5.33.0: in a get-ready rest (or before the start), it points, waiting, at the first string to pick
          const realAfter = (k) => { let m = Math.max(0, k); while (m < ex.notes.length - 1 && ex.notes[m].rest) m += 1; return ex.notes[m]; };
          const target = i >= 0 && !resting ? note : realAfter(i >= 0 ? i : 0);
          fb.picker.style.transform = `translateY(${fb.yOf(target.string)}px)`;
          fb.pickText.textContent = hidden ? 'listen' : `${target.rh ? `${prRh(target)} · ` : 'pluck '}${ex.names[target.string]}${(target.with || []).map((w) => `+${ex.names[w.string]}`).join('')}`;
          fb.picker.classList.toggle('waiting', i < 0 || resting);
          fb.picker.style.display = hidden ? 'none' : '';
          const upcoming = i >= 0 && next?.rest ? realAfter(i + 1) : (i >= 0 ? next : realAfter(0));
          prPlace(fb.next, hidden || (next && next.hidden) ? null : upcoming, fb);
          prPlace(fb.now, i >= 0 && !hidden && !resting ? note : null, fb);
          if (i >= 0 && pr.lastNote !== i) {
            pr.lastNote = i;
            fb.now.inner.classList.remove('now');
            void fb.now.inner.getBBox();
            fb.now.inner.classList.add('now');
            if (!hidden && !resting) prFlash(fb, note.string);   // 5.32.0 (Mark): every note, yours too: a still board looked stuck
          }
          const first = ex.notes[0];
          const describe = (n) => {
            if (n.hidden) return n.phase === 'you' ? 'Your turn: play it back' : 'Listen…';
            const parts = [F.describeNote(n, ex.names)];
            if (n.chord) parts.unshift(`${n.chord} chord`);
            parts.push(`pluck the ${ex.names[n.string]} string${n.rh ? ` with your ${NL.FINGER_WORDS[n.rh]}` : ''}`);
            return parts.join(' · ');
          };
          $p('prFingerNow').textContent = i >= 0 ? describe(note) : `Start: ${describe(first)}`;
          // the tab: this round, the current note lit
          const round = note.round;
          if (pr.tabRound !== `${ex.key}:${round}`) {
            pr.tabRound = `${ex.key}:${round}`;
            const firstIndex = ex.notes.findIndex((n) => n.round === round);
            const roundNotes = ex.notes.filter((n) => n.round === round && !n.together);
            const tab = F.spiderTab(roundNotes, ex.names);
            pr.tabFirst = firstIndex;
            pr.tabMap = [];
            let k = -1;
            ex.notes.forEach((n, idx) => {
              if (n.round !== round) return;
              if (!n.together) k += 1;
              pr.tabMap[idx - firstIndex] = k;
            });
            const pre = $p('prTab');
            pre.textContent = '';
            const rows = tab.text.split('\n');
            const byRow = rows.map(() => []);
            tab.cells.forEach((c, n) => byRow[c.row].push({ ...c, n }));
            pr.tabCells = [];
            rows.forEach((rowText, r) => {
              if (r) pre.appendChild(document.createTextNode('\n'));
              let at = 0;
              for (const c of byRow[r]) {
                pre.appendChild(document.createTextNode(rowText.slice(at, c.col)));
                const span = document.createElement('span');
                span.className = 'cell';
                span.textContent = rowText.slice(c.col, c.col + c.len);
                pre.appendChild(span);
                pr.tabCells[c.n] = span;
                at = c.col + c.len;
              }
              pre.appendChild(document.createTextNode(rowText.slice(at)));
            });
          }
          const local = i >= 0 ? pr.tabMap[i - pr.tabFirst] : -1;
          (pr.tabCells || []).forEach((span, k) => {
            span.classList.toggle('on', k === local);
            span.classList.toggle('done', i >= 0 && k < local);
          });
          const on = pr.tabCells && pr.tabCells[local];
          if (on) {
            const pre = $p('prTab');
            const left = on.offsetLeft - pre.clientWidth / 2;
            if (Math.abs(pre.scrollLeft - left) > pre.clientWidth / 3) pre.scrollLeft = Math.max(0, left);
          }
        }

        // Noodling: the notes that fit, the chord's own notes bigger, the key note ringed
        function prDrawNoodle(ex, chord, playing) {
          const tuning = prTuning();
          const fb = prFretboard({ ...ex, tuning, names: F.stringNames(tuning), notes: [] });
          fb.hand.style.display = 'none';
          if (fb.top !== fb.Y0 - 34) { fb.top = fb.Y0 - 34; fb.svg.setAttribute('viewBox', `0 ${fb.top} ${fb.width} ${fb.height - fb.top}`); } // 5.1: no hand here, so no room for one
          fb.picker.style.display = playing ? '' : 'none';
          const key = `${ex.key}|${ex.set}|${chord}`;
          if (pr.noodleKey !== key) {
            pr.noodleKey = key;
            const dots = PL.safeNotes({ key: ex.key, set: ex.set, tuning, frets: 7, chord });
            const tones = PL.chordTones(chord);
            fb.safe.replaceChildren();
            for (const d of dots) {
              const tone = tones.includes(d.pc);
              const g = svgEl('g', { class: `safe${tone ? ' tone' : ''}${d.root ? ' root' : ''}`, transform: `translate(${fb.xOf(d.fret)} ${fb.yOf(d.string)})` }, fb.safe);
              svgEl('circle', { cx: 0, cy: 0, r: tone ? 13 : 9 }, g);
              const t = svgEl('text', { x: 0, y: 1 }, g);
              if (fb.left) t.setAttribute('transform', 'scale(-1 1)');
              t.textContent = NOTE_NAMES[d.pc];
            }
          }
          fb.held.forEach((dot) => prPlace(dot, null, fb));
          prPlace(fb.next, null, fb);
          prPlace(fb.now, playing, fb, playing ? NOTE_NAMES[(tuning[playing.string] + playing.fret) % 12] : null);
          if (playing) {
            fb.picker.style.transform = `translateY(${fb.yOf(playing.string)}px)`;
            fb.pickText.textContent = `listen · ${F.stringNames(tuning)[playing.string]}`;
          }
        }
        function prNoodleSave() {
          const ex = prExercise();
          const tuning = prTuning();
          const text = PL.melodySongText({ chords: ex.chords, pattern: ex.pattern, names: F.stringNames(tuning) });
          closePractice();
          confirmLoseChanges().then((okay) => {
            if (!okay) return;
            useScratchDocument(text, { suggestedTitle: `My melody in ${ex.key}`, markSaved: false });
            setStatusMessage('A new song with the backing chords and an empty tab block: write your melody in it, then Save.');
          });
        }

        // ── Playing ──
        function prSound() {
          const instrument = prInstrument();
          player.setSound(soundFor(instrument));
          player.setVolume(Number($p('prVolume').value) / 100);
        }
        // 5.53.0 (Mark's practice feedback: the island strum's timing was really difficult): an exercise
        // plays straight, so the up-strokes are where a beginner plays them (the Feel setting's "auto"
        // swings the island strum, about 60 ms late at 80 bpm); a song's practice keeps the song's feel
        // 5.54.0 (Mark's practice feedback: the count-in felt like 4, too short to settle): strumming and
        // the chord exercises count in two bars, the first to hear the speed, the second with soft clicks
        // on the "ands" when the strum is in eighths (1 & 2 & 3 & 4 &)
        function prCountInShape(ex, fromBar = 0) {
          if (!STRUM4.includes(pr.mode) || ex.noodle) return {};
          const pattern = String(ex.barList?.[fromBar]?.pattern || ex.pattern || '').replace(/[^A-Za-z-]/g, '');
          return { countInBars: 2, countInAnds: pattern.length >= (ex.beats || 4) * 2 };
        }
        const prSwing = () => (pr.ctx && pr.ctx.song ? (state.config?.playback?.swing || 'auto') : 'straight');
        async function prStart({ fromBar = 0, fromNote = 0, demo = false, countIn = $p('prCountIn').checked } = {}) {
          if (!player) return;
          if (pr.mode === 'oneminute') return;
          if (pr.mode === 'quiz') { prQuizStart(); return; }   // 5.71.0
          $p('prPcSay').textContent = '';   // 5.24.0: a fresh run, no word yet
          pr.saidFor = null;
          prStrumHeardClear();   // 5.35.0
          // 5.4: Changes on the beat with the microphone: the timing check comes first, once a device
          if (!demo && prNeedsTiming() && $p('prListen').checked && !prDelay() && !pr.delaySkipped) { prDelayShow(true); return; }
          prEchoHush();   // 5.70.0
          if (pr.mode === 'notes' && $p('prNotesKind').value === 'ear' && !pr.earRepeat) pr.earCache = null;
          prSaveSettings();
          if (player.playing) {
            pr.stopping = true;
            player.stop();
          }
          state.userStopped = true;
          if (pr.exDef?.memory && fromBar === 0 && !demo) { prMemoryPick(); prSaveSettings(); }
          pr.memo = pr.exDef?.memory ? prMemoryInfo() : null;
          pr.memoryHide = Boolean(pr.memo && !demo);
          let ex = prExercise();
          if (demo && ex.kind === 'notes') {
            const firstRound = ex.notes[0] ? ex.notes[0].round : 0;
            const notes = ex.notes.filter((n) => n.round === firstRound).map((n) => ({ ...n, audible: true, hidden: false }));
            ex = { ...ex, notes, demo: true };
          }
          if (pr.mode === 'change' && !window.ukemusic.chordDefinition(prLibrary(), ex.to)) {
            prTips(ex);
            return;
          }
          if (ex.kind === 'notes' && !ex.notes.length) return;
          prStepEnd();
          if (!demo && ex.ear && prEchoMode()) { prEchoStart(ex); return; }   // 5.70.0: waits for you
          prEchoEnd();
          if (!demo && ex.kind === 'notes' && !ex.ear && $p('prSound').value === 'step') { prStepStart(ex); return; }   // 5.55.0
          pr.ex = ex;
          const instrument = prInstrument();
          let schedule;
          if (ex.kind === 'metro') {
            pr.from = 0;
            schedule = PL.metronomeSchedule({ tempo: prTempo(), beats: ex.beats, bars: 64, sub: Number($p('prMetroSub').value) || 1, accent: $p('prMetroAccent').checked });
          } else if (ex.kind === 'notes') {
            pr.from = Math.min(fromNote, ex.notes.length - 1);
            pr.lastNote = null;
            schedule = F.spiderSchedule(ex.notes.slice(pr.from), {
              tuning: ex.tuning,
              tempo: demo ? Math.min(prTempo(), 70) : prTempo(),
              notesPerBeat: demo ? 1 : Number($p('prPerBeat').value),
              sound: demo ? 'notes' : (ex.ear ? 'notes' : $p('prSound').value),
              click: prPickKind() ? true : $p('prClick').checked,   // 5.40.0: picking: the Click choice in My setup
              countIn
            });
          } else if (ex.passage) {
            pr.from = 0;   // a passage plays from its top
            schedule = prPassageSchedule(ex.passage, { countIn }).schedule;
            if ($p('prClick').checked) schedule = { ...schedule, events: T.addClicks(schedule) };
          } else {
            pr.from = fromBar;
            const text = PL.planText(ex.barList.slice(fromBar));
            const ir = window.ukemusic.parseSong(text, { useDelimiters: false });
            schedule = window.ukemusic.buildSchedule(ir, { library: prLibrary(), instrument, tempo: prTempo(), beatsPerBar: ex.beats, countIn, ...prCountInShape(ex, fromBar), swing: prSwing() });
            if (Object.keys(ex.shapes || {}).length) schedule = { ...schedule, events: T.applyShuffle(schedule, ex.shapes, instrument) };
            const levels = ex.barList.slice(fromBar).map((b) => b.level || null);
            if (levels.some(Boolean)) schedule = { ...schedule, events: PL.applyDynamics(schedule, levels) };
            if (ex.noodle && ex.qa) schedule = prAddQuestions(schedule, ex, fromBar);
            if ($p('prClick').checked) schedule = { ...schedule, events: T.addClicks(schedule) };
            if (pr.exId === 'change-beat' && $p('prClick').checked && !$p('prClickOne').checked) schedule = { ...schedule, events: T.dropDownbeatClicks(schedule) };   // 5.3
          }
          // 5.5: listening to your strum: the app plays the click (and the Listen bars of Learn a strum), not the strum
          pr.rhythmOn = !demo && prHearsRhythm();
          if (pr.rhythmOn) schedule = prRhythmSchedule(schedule, ex, fromBar);
          if (!demo && ex.kind === 'chords' && !ex.noodle && STRUM4.includes(pr.mode)) {   // 5.41.0: the Click choice (My setup) for the chord exercises too
            schedule = { ...schedule, events: prClickLevel(schedule.events, schedule.countInDuration || 0) };
            if ($p('prPickClick').value === 'off' && pr.rhythmClicks) pr.rhythmClicks = pr.rhythmClicks.filter((t) => t < (schedule.countInDuration || 0));
          }
          // 5.22: listening to your picking: the app plays the click (and the Hear it rounds), not the notes you play
          pr.pickOn = !demo && ex.kind === 'notes' && prHearsPicking();
          if (pr.pickOn) schedule = prPickSchedule(schedule, ex);
          else if (!demo && ex.kind === 'notes' && prPickKind()) schedule = { ...schedule, events: prClickLevel(schedule.events, schedule.countInDuration || 0) };   // 5.40.0: the same click without the microphone
          pr.tickRound = null;   // 5.40.0: Speed up after each round
          pr.schedule = schedule;
          pr.stopping = false;
          prSound();
          $p('prStart').disabled = true;
          $p('prStop').disabled = false;
          prTips(ex);
          if (!demo) {
            prSessionPause(); prSessionStart();
            pr.progress = PP.markStarted(pr.progress, pr.exId); prSaveProgress();
            pr.playedTempo = prTempo(); pr.playedContext = prContext();
            pr.cleanReady = false; $p('prClean').disabled = true;
            const steps = ex.kind === 'notes' ? ex.notes.filter((n) => n.round === ex.notes[0]?.round).length : 16;
            pr.cleanAfter = schedule.countInDuration + (ex.kind === 'notes' ? steps * schedule.step : 16 * 60 / prTempo());
            if (ex.passage) pr.cleanAfter = Math.max(0, schedule.duration - (60 / schedule.tempo) * (ex.beats || 4));   // the whole passage, once (into its last bar)
          }
          pr.demoPlaying = demo;
          if (!demo && pr.exId === 'change-beat') { prShowClean(); prBeatListen(ex, fromBar); }   // 5.3
          if (pr.rhythmOn) prRhythmListen(); else prRhythmStop();   // 5.5
          if (pr.pickOn) prPickListen(); else prPickStop();   // 5.22
          // 5.25.0: the microphone ticked but not listening: say so, rather than play on in silence
          if (!pr.rhythmOn && !demo && prRhythmMode() && $p('prListen').checked) {   // 5.29.0: strumming too
            $p('prRhythm').hidden = false;
            $p('prRhythm').textContent = !prDelay() && !$p('prCountIn').checked
              ? 'Not listening: tick Count in (it measures the microphone’s timing), or check the timing.'
              : 'Not listening: the microphone couldn’t start here.';
          }
          if (!pr.pickOn && !demo && prPickKind() && $p('prListen').checked) {
            $p('prRhythm').hidden = false;
            $p('prRhythm').textContent = !prDelay() && !$p('prCountIn').checked
              ? 'Not listening: tick Count in (it measures the microphone’s timing), or check the timing.'
              : 'Not listening: the microphone couldn’t start here.';
          }
          prUpdateMobile();
          cancelAnimationFrame(pr.raf);
          pr.raf = requestAnimationFrame(prTick);
          await player.play(schedule, {
            onEnd: () => {
              if (pr.stopping) return;            // restarting at a new tempo
              cancelAnimationFrame(pr.raf);
              if (pr.routine?.finishRound && !pr.userStopped && !demo) { prRoutineNext(); return; }
              const through = Boolean(ex.passage && !pr.userStopped && !demo);   // 4.99.21: once right through
              if ((ex.endless || pr.routine) && !pr.userStopped && !demo) {
                if (ex.kind === 'chords') pr.barBase += ex.barList.length - fromBar;
                if (prSpeedEach(ex)) prSpeedStepUp({ restart: false });   // 5.40.0: round again, a step faster
                prStart({ fromBar: ex.listenBars || 0, fromNote: ex.listenCount || 0, countIn: false });   // 5.33.0: round and round: the Listen bar only once (5.54.0: strumming's too)
                if (through) { pr.cleanReady = true; $p('prClean').disabled = false; }   // (after Start, which clears it)
                return;
              }
              if (through) { pr.cleanReady = true; $p('prClean').disabled = false; }
              if (!pr.userStopped && prSpeedEach(ex)) prSpeedStepUp({ restart: false });   // 5.40.0: the last round done: the next Start is a step faster
              prEnded();
            }
          });
        }
        // Question and answer: in the question bars the app plays a phrase (single notes, louder
        // than the backing, which drops back)
        function prAddQuestions(schedule, ex, fromBar) {
          const tuning = prTuning();
          const beat = 60 / schedule.tempo;
          const events = schedule.events.map((e) => (e.kind === 'strum' && !e.tabNote ? { ...e, velocity: e.velocity * 0.55 } : e));
          pr.qaNotes = [];
          schedule.bars.forEach((bar, k) => {
            const b = ex.barList[fromBar + k];
            if (!b || b.label !== 'question' || ((fromBar + k) % 2)) return;
            const phrase = PL.qaPhrase({ key: ex.key, set: ex.set, tuning, length: 4 });
            const placed = NL.placeNotes(phrase, tuning, { position: 0 });
            placed.forEach((n, j) => {
              const notes = new Array(tuning.length);
              notes[n.string] = tuning[n.string] + n.fret;
              const time = bar.time + j * beat * (j < 3 ? 1 : 1);
              events.push({ time, kind: 'strum', direction: 'down', notes, velocity: 0.95, barIndex: k, tabNote: true, qa: true });
              pr.qaNotes.push({ time, string: n.string, fret: n.fret, until: time + beat * (j === placed.length - 1 ? 3 : 1) });
            });
          });
          events.sort((a, b) => a.time - b.time);
          return { ...schedule, events };
        }
        function prEnded() {
          prBeatEarStop();
          prRhythmStop();
          prPickStop();   // 5.22
          { const turn = $p('prPcTurn'); if (turn) { turn.textContent = ''; turn.dataset.turn = ''; } $p('prPickCount')?.classList.remove('apps-turn'); }   // 5.27
          if (!pr.userStopped && !pr.ex?.demo && pr.schedule && pr.schedule.duration >= pr.cleanAfter) {
            pr.cleanReady = true;
            $p('prClean').disabled = false;
          }
          prSessionPause();
          if (!pr.routine) {
            pr.finishedSeconds = prSessionSeconds();
            prSessionEnd();
          }
          $p('prStart').disabled = false;
          $p('prStop').disabled = true;
          prDrawBeats(pr.ex && pr.ex.beats ? pr.ex.beats : 4, -1);
          [...$p('prSteps').children].forEach((c) => c.classList.remove('on'));
          if (!pr.userStopped) {
            $p('prWhere').textContent = pr.ex && pr.ex.demo
              ? 'That was the demo. Now you: press Start and play along.'
              : `Done: ${pr.lastWhere || ''}. Press Start to go again${pr.mode !== 'noodle' && pr.mode !== 'metronome' ? ', or "✓ That was clean" if it was' : ''}.`;
          }
          pr.userStopped = false;
          pr.barBase = 0;
          pr.changesBase = 0;
          pr.schedule = null;
          prSoloRest();   // 5.75.0
          prUpdateMobile();
          prRefreshToday();
        }
        // ── 5.55.0 (Mark's practice feedback: "just do it" first, timing second): Step by step ──
        // The finger exercises, scales and picking without a clock: no click, no count-in. The next note
        // lights up when the microphone hears this one on the right string (or on Next note, Space or a
        // tap on the fretboard without it). A wrong string is named and it waits. At the end: the same
        // exercise in time. Nothing is scored or saved as a tempo.
        function prStepStart(ex) {
          const first = ex.notes.find((n) => !n.listen && !n.rest);
          const order = ex.notes.map((n, i) => ({ n, i })).filter(({ n }) => !n.listen && !n.rest && n.round === (first ? first.round : 0)).map(({ i }) => i);
          if (!order.length) return;
          pr.ex = ex;
          pr.userStopped = false;
          const step = pr.step = { ex, order, k: 0, wrong: 0, ear: null, quietUntil: 0, done: false, cleanWas: $p('prClean').hidden };
          $p('prClean').hidden = true;   // 5.60.0: nothing is logged as clean in Step by step, so no button for it
          $p('prStart').disabled = true;
          $p('prStart').hidden = true;   // Next note takes its place
          $p('prStop').disabled = false;
          prUpdateMobile();
          prStepShow();
          if ($p('prListen').checked && !pr.picture) {
            prNoteEar().then((ear) => {
              if (pr.step !== step) { prStrokeEarStop(ear); return; }
              step.ear = ear;
              ear.onStroke = (stroke) => prStepHeard(step, stroke);
              prStepShow();
            }).catch(() => { if (pr.step === step) { step.noMic = true; prStepShow(); } });
          }
        }
        function prStepNote(step = pr.step) { return step ? step.ex.notes[step.order[step.k]] : null; }
        function prStepName(note) {
          if (Number.isFinite(note?.pitch) && pr.exDef?.set?.prNotesKind === 'scale') return ` · ${NL.noteName(note.pitch % 12)}`;   // a scale: say the note
          return '';
        }
        function prStepShow(said = '') {
          const step = pr.step;
          if (!step) return;
          const turn = $p('prPcTurn');
          const next = $p('prStepNext');
          next.hidden = false;
          if (step.done) {
            next.textContent = 'Now try it in time →';
            if (turn) { turn.dataset.turn = 'you'; turn.textContent = `Done: all ${step.order.length} notes${step.wrong ? `, ${step.wrong} wrong on the way` : ''}. Now try it in time.`; }
            $p('prWhere').textContent = 'Step by step: done';
            prUpdateMobile();
            return;
          }
          const note = prStepNote(step);
          const listening = Boolean(step.ear);
          next.textContent = 'Next note →';
          prDrawSpider(step.ex, step.order[step.k], { sounding: false, handAway: true });
          prDrawCount(step.ex, step.order[step.k]);   // the tab and the words for this note (its band is set below)
          if (turn) {
            turn.dataset.turn = 'you';
            turn.textContent = said || `🎸 Note ${step.k + 1} of ${step.order.length}${prStepName(note)} · ${listening ? 'play it: I’ll move on when I hear it' : 'play it, then Next note (or Space, or tap the fretboard)'}`;
          }
          $p('prWhere').textContent = `Step by step · note ${step.k + 1} of ${step.order.length} · no timing`;
          prUpdateMobile();
        }
        function prStepAdvance() {
          if (pr.echo) { prEchoMain(); return; }   // 5.70.0: the same button: Answer, or Next
          const step = pr.step;
          if (!step) return;
          if (step.done) { prStepEnd(); $p('prSound').value = 'once'; prGoalShow(); prChanged(); prStart(); return; }   // in time now: Hear it once, then you
          step.k += 1;
          step.quietUntil = performance.now() + 140;   // the note just played still rings (it's heard 130 ms after it's played)
          if (step.k >= step.order.length) { step.done = true; prStepStopEar(step); }
          prStepShow();
        }
        function prStepHeard(step, stroke) {
          if (pr.step !== step || step.done || performance.now() < step.quietUntil || !stroke.after) return;
          const note = prStepNote(step);
          const tuning = step.ex.tuning || prTuning();
          const which = PE.whichString({ before: stroke.before, after: stroke.after, sampleRate: stroke.rate, note, tuning, shift: prSoundShift(), click: null, nearFrets: prFretSlips() });
          // 5.69.0: a pinch sounds two strings at once: the other one heard is right too, as in time (5.32.0)
          if (which.verdict === 'wrong' && (note.with || []).some((w) => w.string === which.string)) which.verdict = 'right';
          if (which.verdict === 'right') { prStepAdvance(); return; }
          if (which.verdict === 'wrong' && Number.isFinite(which.string)) {
            step.wrong += 1;
            const names = F.stringNames(tuning);
            // 5.69.0: the right string but a fret out says so (it named the same string as the wrong one)
            if (which.string === note.string && Number.isFinite(which.fret)) prStepShow(`That was ${which.fret ? `fret ${which.fret}` : 'the open string'}: try again ${note.fret ? `at fret ${note.fret}` : 'with the string open'}`);
            else prStepShow(`That was the ${names[which.string] || 'other'} string: try again on the ${names[note.string] || 'shown'} string`);
          }
        }
        function prStepStopEar(step) { if (step?.ear) { prStrokeEarStop(step.ear); step.ear = null; } }
        function prStepEnd() {
          const step = pr.step;
          if (!step) return;
          prStepStopEar(step);
          pr.step = null;
          $p('prClean').hidden = step.cleanWas;
          $p('prStepNext').hidden = true;
          $p('prStart').hidden = false;
          $p('prStart').disabled = false;
          $p('prStop').disabled = true;
          const turn = $p('prPcTurn');
          if (turn) { turn.textContent = ''; turn.dataset.turn = ''; }
          prUpdateMobile();
        }
        // ── 5.70.0: Call and response that waits for you ──
        // The phrase plays (hidden), then the app waits: each right note fills its place in the tab; any
        // other note says higher or lower, and it waits again. Then the answer shows and plays, and the
        // next phrase comes. No clock, so nothing is saved as a tempo. Three phrases in a row right first
        // time make the next one a note longer. Without the microphone: Show me the answer, when you've
        // played it. "In time" (Settings: Your turn) is the way it was: to the click, in one go.
        const prEchoMode = () => pr.mode === 'notes' && $p('prNotesKind').value === 'ear' && $p('prEarPace').value === 'wait';
        async function prEchoStart(ex) {
          const keep = pr.echo;
          const notes = ex.notes.map((n) => ({ ...n }));
          const at = (phase) => notes.map((n, i) => i).filter((i) => notes[i].phase === phase && !notes[i].gap);
          const echo = pr.echo = { ex: { ...ex, notes }, listen: at('listen'), you: at('you'), answer: at('answer'), phase: 'ready', k: 0, wrong: 0, tries: 0, marks: new Map(), shown: false, quiet: Infinity, ear: keep?.ear || null, noMic: Boolean(keep?.noMic), cleanWas: keep ? keep.cleanWas : $p('prClean').hidden, token: 0, key: prEchoKey() };
          pr.ex = echo.ex;
          pr.from = 0;
          pr.schedule = null;
          pr.stopping = false;
          pr.userStopped = false;
          pr.lastNote = null;
          $p('prClean').hidden = true;   // nothing at a tempo to call clean
          $p('prStart').disabled = true;
          $p('prStart').hidden = true;
          $p('prStop').disabled = false;
          $p('prPcCells').dataset.key = '';
          prTips(echo.ex);
          if (!keep) { prSessionPause(); prSessionStart(); pr.progress = PP.markStarted(pr.progress, pr.exId); prSaveProgress(); }
          prSound();
          prEchoShow(echo.listen[0], '🔊 Get ready to listen');
          if (echo.ear && !$p('prListen').checked) { prStrokeEarStop(echo.ear); echo.ear = null; }   // unticked part way
          if (!echo.ear && !echo.noMic && $p('prListen').checked) {
            try {
              const ear = await prNoteEar();
              if (pr.echo !== echo) { prStrokeEarStop(ear); return; }
              echo.ear = ear;
              ear.onStroke = (stroke) => prEchoHeard(stroke);
            } catch (_error) {
              if (pr.echo !== echo) return;
              echo.noMic = true;
            }
          }
          prEchoListen(echo);
        }
        /** The board, the tab (with what was heard under it), the band's words and the two buttons */
        function prEchoShow(i, text, { who = 'app' } = {}) {
          const echo = pr.echo;
          if (!echo) return;
          prDrawSpider(echo.ex, i, { handAway: true });
          prDrawCount(echo.ex, i);
          for (const cell of [...$p('prPcCells').children].slice(1)) {
            const mark = cell.querySelector('s');
            const own = Number(cell.dataset.i);
            const said = echo.marks.get(prEarYours(own));
            if (mark) { mark.textContent = said?.text || ''; mark.dataset.tone = said?.tone || ''; mark.className = said?.tone || ''; }
          }
          const turn = $p('prPcTurn');
          if (turn.textContent !== text) turn.textContent = text;
          turn.dataset.turn = who;
          $p('prPickCount').classList.toggle('apps-turn', who === 'app');
          practiceEl.classList.toggle('pr-apps-turn', who === 'app');
          const next = $p('prStepNext'), again = $p('prEchoAgain');
          const playing = echo.phase !== 'you' && echo.phase !== 'done';
          next.hidden = again.hidden = false;
          next.disabled = again.disabled = playing;
          next.textContent = echo.phase === 'done' || echo.phase === 'answer' ? 'Next →' : 'Answer';
          next.title = echo.phase === 'done' || echo.phase === 'answer' ? 'A new phrase' : 'Show and play the answer';
          $p('prWhere').textContent = `${echo.you.length} notes${echo.ear ? '' : echo.noMic ? ' · the microphone isn’t available: check yourself' : ' · no microphone: check yourself'}`;
          prUpdateMobile();
        }
        /** The app plays the phrase (or the answer), each note lit as it sounds; then(…) when it has */
        function prEchoPlay(echo, order, text, then) {
          const token = echo.token += 1;
          const list = order.map((i) => ({ ...echo.ex.notes[i], audible: true }));
          const schedule = F.spiderSchedule(list, { tuning: echo.ex.tuning, tempo: prTempo(), notesPerBeat: Number($p('prPerBeat').value) || 1, sound: 'notes', click: false, countIn: false });
          schedule.duration = list.length * schedule.step;   // no wait for the bar to fill
          const live = () => pr.echo === echo && echo.token === token;
          let lit = -1;
          clearInterval(echo.timer);
          echo.timer = setInterval(() => {
            if (!live()) return;
            const k = player.playing ? Math.min(list.length - 1, Math.floor(player.position() / schedule.step)) : -1;
            if (k >= 0 && k !== lit) { lit = k; prEchoShow(order[k], text); }
          }, 40);
          prEchoShow(order[0], text);
          player.play(schedule, { onEnd: () => { if (!live()) return; clearInterval(echo.timer); then(); } }).catch((error) => {
            if (!live()) return;
            prEchoEnd();
            $p('prWhere').textContent = String(error.message || error);
          });
        }
        function prEchoListen(echo = pr.echo) {
          if (!echo) return;
          echo.phase = 'listen';
          prEchoPlay(echo, echo.listen, '🔊 Listen: the phrase (hidden)', () => prEchoYours(echo));
        }
        function prEchoYours(echo) {
          echo.phase = 'you';
          echo.quiet = performance.now() + (prDelay()?.ms || 0) + 120;   // the phrase's last note, still on its way to the microphone
          prEchoAsk(echo);
        }
        const prEchoNote = (echo) => echo.ex.notes[echo.you[echo.k]];
        const prEchoName = (note) => NL.noteName(prTuning()[note.string] + note.fret);
        function prEchoAsk(echo, said = '') {
          const where = `${echo.k + 1} of ${echo.you.length}`;
          const text = echo.ear
            ? `🎸 Note ${where} · ${said || (echo.k ? 'I’m listening' : `it starts on ${prEchoName(prEchoNote(echo))}`)}`
            : `🎸 Your turn: play it back. It starts on ${prEchoName(prEchoNote(echo))}`;
          prEchoShow(echo.you[echo.k], text, { who: 'you' });
        }
        function prEchoHeard(stroke) {
          const echo = pr.echo;
          if (!echo || echo.phase !== 'you' || !stroke.after || stroke.perf < echo.quiet) return;
          const i = echo.you[echo.k];
          const note = echo.ex.notes[i];
          const shift = prSoundShift();
          const tuning = echo.ex.tuning;
          const low = Math.min(...tuning) + shift - 2, high = Math.max(...tuning) + shift + 7;
          const which = PE.whichNote({ before: stroke.before, after: stroke.after, sampleRate: stroke.rate, due: tuning[note.string] + note.fret + shift, midis: Array.from({ length: high - low + 1 }, (_, k) => low + k) });
          clearTimeout(echo.wait);
          if (which.verdict === 'unsure') { prEchoAsk(echo, 'not sure what that was: again?'); return; }
          if (which.verdict !== 'right') {
            echo.wrong += 1;
            echo.tries += 1;
            echo.marks.set(i, { text: which.verdict === 'low' ? '↑' : '↓', tone: 'wrong' });
            // three goes at one note: it's shown, and still waits for you to play it
            if (echo.tries >= 3 && note.hidden) { echo.ex.notes[i].hidden = false; $p('prPcCells').dataset.key = ''; pr.lastNote = null; }
            prEchoAsk(echo, `${which.verdict === 'low' ? 'too low: try higher' : 'too high: try lower'}${echo.tries >= 3 ? ` (it’s ${prEchoName(note)})` : ''}`);
            return;
          }
          echo.ex.notes[i].hidden = false;   // its place in the tab fills
          echo.marks.set(i, { text: '✓', tone: 'ok' });
          echo.tries = 0;
          echo.k += 1;
          echo.quiet = stroke.perf + 150;   // one pluck is one note
          $p('prPcCells').dataset.key = '';
          pr.lastNote = null;
          const last = echo.k >= echo.you.length;
          if (last) echo.phase = 'got';
          prEchoShow(i, `✓ ${prEchoName(note)}${last ? ': that’s the phrase' : ' · next note'}`, { who: 'you' });
          echo.wait = setTimeout(() => { if (pr.echo !== echo) return; if (last) prEchoAnswer(echo); else if (echo.phase === 'you') prEchoAsk(echo); }, last ? 700 : 450);
        }
        function prEchoAnswer(echo) {
          clearTimeout(echo.wait);
          if (echo.phase === 'you') echo.shown = true;   // asked for, or no microphone to say
          for (const i of echo.you) echo.ex.notes[i].hidden = false;
          echo.phase = 'answer';
          $p('prPcCells').dataset.key = '';
          pr.lastNote = null;
          prEchoPlay(echo, echo.answer, '🔊 The answer: compare', () => {
            echo.phase = 'done';
            const first = !echo.wrong && !echo.shown;
            let text = echo.shown ? (echo.ear ? 'That was the answer. Hear it again and try it?' : 'Was that what you played?')
              : first ? `✓ All ${echo.you.length} right first time` : `✓ Got it, with ${echo.wrong} other ${echo.wrong === 1 ? 'note' : 'notes'} on the way`;
            if (echo.ear) text += prEchoGrow(first);
            prEchoShow(echo.answer[echo.answer.length - 1], text, { who: 'you' });
            if (pr.routine?.finishRound) { prRoutineNext(); return; }
            // your hands are on the strings: the next phrase comes by itself (asked for the answer: you choose)
            if (!echo.shown) echo.wait = setTimeout(() => { if (pr.echo === echo && echo.phase === 'done') prEchoNew(); }, 2500);
          });
        }
        /** Three in a row right first time: the next phrase is a note longer (unless you've turned that off) */
        function prEchoGrow(first) {
          pr.echoRow = first ? (pr.echoRow || 0) + 1 : 0;
          const length = Number($p('prEarLength').value) || 2;
          if (pr.echoRow < 3 || length >= 6 || !$p('prEarGrow').checked) return '';
          pr.echoRow = 0;
          $p('prEarLength').value = String(length + 1);
          if (pr.echo) pr.echo.key = prEchoKey();
          prSaveSettings();
          return `. Three in a row: ${length + 1} notes next`;
        }
        function prEchoNew() { pr.earRepeat = false; prStart(); }
        function prEchoAgain() {
          const echo = pr.echo;
          if (!echo) return;
          clearTimeout(echo.wait);
          if (echo.phase === 'you') prEchoListen(echo);   // the notes you've found stay
          else if (echo.phase === 'done') { pr.earRepeat = true; prStart(); pr.earRepeat = false; }
        }
        function prEchoMain() {
          const echo = pr.echo;
          if (!echo) return;
          if (echo.phase === 'you') prEchoAnswer(echo);
          else if (echo.phase === 'done') prEchoNew();
        }
        /** What it's playing stops, and nothing more comes of it */
        function prEchoHush() {
          const echo = pr.echo;
          if (!echo) return;
          echo.token += 1;
          echo.phase = 'ready';
          clearInterval(echo.timer);
          clearTimeout(echo.wait);
          if (player?.playing) player.stop();
        }
        function prEchoEnd() {
          const echo = pr.echo;
          if (!echo) return;
          prEchoHush();
          pr.echo = null;
          if (echo.ear) prStrokeEarStop(echo.ear);
          $p('prClean').hidden = echo.cleanWas;
          $p('prStepNext').hidden = $p('prEchoAgain').hidden = true;
          $p('prStepNext').title = '';
          $p('prStepNext').disabled = false;
          $p('prStart').hidden = false;
          $p('prStart').disabled = false;
          $p('prStop').disabled = true;
          const turn = $p('prPcTurn');
          turn.textContent = ''; turn.dataset.turn = '';
          $p('prPickCount').classList.remove('apps-turn');
          practiceEl.classList.remove('pr-apps-turn');
          prSessionPause();
          if (!pr.routine) { pr.finishedSeconds = prSessionSeconds(); prSessionEnd(); }
          prUpdateMobile();
        }
        // ── 5.71.0: What do you hear? (src/ear-quiz.js): hear it, tap what it was, see and hear the answer ──
        // No microphone. The same four parts all through: the question, the picture (its room kept, the
        // answer drawn in it once you've tapped), the answer buttons, the score. Before Start the buttons
        // play an example of each. The score out of ten is kept as a one-minute score is.
        // 5.72.0: each exercise of Ear training is one kind (its card's `quiz`), some with levels. A
        // question with gaps takes a tap for each, left to right.
        const prQuizKind = () => EQ.kindOf(pr.exDef?.quiz);
        const prQuizLevel = () => EQ.levelOf(prQuizKind().id, $p('prQuizLevel').value);
        // 5.73.0: your own songs for the chord patterns: the songs you've pressed Practise this song on,
        // with the patterns found in them; the one you chose for a pattern takes the little song's place
        const prEarSongs = (id) => (pr.progress?.songPlans || []).flatMap((s) => (s.routine?.patterns || []).filter((x) => x.id === id).map((x) => ({ ...x, title: s.title })));
        function prEarAnchors() {
          const chosen = pr.progress?.preferences?.earAnchors || {};
          return Object.fromEntries(Object.entries(chosen).map(([id, title]) => [id, prEarSongs(id).find((s) => s.title === title)]).filter(([, s]) => s));
        }
        function prEarAnchor(id, title) {
          const prefs = pr.progress.preferences = pr.progress.preferences || {};
          prefs.earAnchors = { ...(prefs.earAnchors || {}) };
          if (title) prefs.earAnchors[id] = title; else delete prefs.earAnchors[id];
          prSaveProgress();
        }
        /** Settings: a song for each pattern of this level, where there's one of yours to choose */
        function prEarAnchorRows() {
          const now = prEarAnchors();
          $p('prQuizAnchors').replaceChildren(...EQ.EAR_PATTERNS.map((p) => ({ p, songs: prEarSongs(p.id) })).filter((x) => x.songs.length).map(({ p, songs }) => {
            const row = Object.assign(document.createElement('label'), { className: 'pr-field' });
            const select = document.createElement('select');
            select.append(new Option(p.title, ''), ...songs.map((s) => new Option(s.title, s.title)));
            select.value = now[p.id]?.title || '';
            select.dataset.pattern = p.id;
            select.addEventListener('change', () => { prEarAnchor(p.id, select.value); prQuizStop(); pr.quiz = null; prQuizPreview(); });
            row.append(`${p.name} goes like `, select);
            return row;
          }));
        }
        // Learn → Chord patterns → Hear it by ear: this song for that pattern, and the exercise
        window.ukemusicPatternByEar = (plan, id) => {
          pr.songPlanOpening = true;
          try { openPractice(); } finally { pr.songPlanOpening = false; }
          prKeepSongPlan(plan);
          prEarAnchor(id, plan.title);
          const level = EQ.SETS.findIndex((set) => set.includes(id)) + 1;
          prOpen('ear-pattern', { settings: { prQuizLevel: String(level) } });
          prQuizTap(id);
        };
        function prQuizSet() {
          const tuning = prTuning();
          const family = prFamily();
          const shapes = {};
          const sequence = chordList($p('prQuizChords').value);
          const anchors = prEarAnchors();
          for (const name of new Set([...EQ.chordsNeeded(family, sequence), ...sequence, ...Object.values(anchors).flatMap((a) => a.chords)])) {
            const def = window.ukemusic.chordDefinition(prLibrary(), name);
            if (!def) continue;
            const base = Math.max(1, Number(def.base_fret) || 1);
            shapes[name] = def.frets.map((f, s) => (typeof f === 'number' && f >= 0 ? tuning[s] + (f > 0 ? f + base - 1 : 0) : null));
          }
          return { tuning, family, chords: EQ.chordsFor(family), shapes, sequence, anchors, level: prQuizLevel(), names: $p('prQuizNames').value };
        }
        /** Settings: the rows this exercise has, and its levels' names */
        function prQuizRows() {
          const kind = prQuizKind();
          const levels = kind.levels || [];
          [...$p('prQuizLevel').options].forEach((o, i) => { o.hidden = o.disabled = i >= levels.length; o.textContent = levels[i] ? `${i + 1}. ${levels[i]}` : ''; });
          if (levels.length) $p('prQuizLevel').value = String(prQuizLevel());
          $p('prQuizLevelRow').hidden = !levels.length;
          $p('prQuizNamesRow').hidden = kind.id !== 'sing';
          $p('prQuizChordsRow').hidden = kind.id !== 'song';
          $p('prQuizAnchorsRow').hidden = kind.id !== 'pattern';
          if (kind.id === 'pattern') prEarAnchorRows();
          $p('prQuizSettings').hidden = pr.mode !== 'quiz' || !levels.length;
        }
        /** The strip: a box a bar (or a note). Before the answer, a gap is a ?, or what you've put in it */
        function prQuizStrip(q) {
          const quiz = pr.quiz;
          const asking = Boolean(quiz?.list) && quiz.tapped === null;
          const before = asking && q?.before;   // 5.73.0, What changed?: the pattern as written, until you've said
          // Which song does it go like?: four boxes while it's asked, whatever the pattern's length
          const strip = before || (asking && q?.pattern && q.kind === 'pattern' ? null : q?.strip) || [1, 2, 3, 4].map(() => null);
          const box = document.createElement('div');
          box.className = 'pr-quiz-strip';
          box.dataset.n = String(strip.length);
          const top = Math.max(0, ...strip.map((c) => c?.up || 0)) || 1;
          strip.forEach((c, i) => {
            const gap = q?.blanks ? q.blanks.indexOf(i) : -1;
            const filled = gap >= 0 ? quiz?.fill?.[gap] : undefined;
            const open = !c || (asking && !before && !q.self && (gap >= 0 || !q.blanks));
            const cell = document.createElement(asking && filled !== undefined ? 'button' : 'div');
            cell.className = 'pr-quiz-cell';
            cell.dataset.bar = String(i);
            if (cell.type === 'button' || cell.tagName === 'BUTTON') { cell.type = 'button'; cell.title = 'Take this one back'; cell.addEventListener('click', () => prQuizTakeBack(gap)); }
            if (asking && gap >= 0 && gap === (quiz.fill || []).length) cell.dataset.state = 'next';
            if (!asking && quiz?.list && gap >= 0) cell.dataset.state = filled === q.answers[gap] ? 'right' : 'wrong';
            if (!asking && quiz?.list && c?.changed) cell.dataset.state = quiz.tapped === q.answer ? 'right' : 'wrong';
            if (c?.home && !open) cell.dataset.home = 'yes';
            if (c?.up !== undefined) cell.style.setProperty('--up', String(c.up / top));
            const was = !asking && quiz?.list && gap >= 0 && filled !== q.answers[gap] ? `you said ${filled}` : '';
            cell.append(Object.assign(document.createElement('strong'), { textContent: open ? (filled ?? '?') : c.text }), Object.assign(document.createElement('small'), { textContent: open ? (q?.self ? '' : `bar ${i + 1}`) : was || c.sub || '' }));
            box.append(cell);
          });
          $p('prQuizPic').replaceChildren(box);
        }
        /** The picture: two dots on a short board, the chord's shape, or the strip; with nothing in it until you've answered */
        function prQuizPicture(q) {
          const kind = prQuizKind().id;
          const box = $p('prQuizPic');
          const shapes = (names, hint) => {   // 5.74.0: a PC's second section, when the strip or the strums have the first
            $p('prQuizShapes').innerHTML = names.length ? names.map((n) => `<figure><figcaption>${escapeHtmlText(n)}</figcaption><div class="pr-diagram">${prDiagram(n)}</div></figure>`).join('') : `<p>${hint}</p>`;
          };
          const shown = q && !(pr.quiz?.list && pr.quiz.tapped === null);
          const strip = q ? Boolean(q.strip) : ['home', 'progression', 'sing', 'pattern', 'variation'].includes(kind) || (kind === 'song' && prQuizLevel() !== 2);
          box.hidden = kind === 'strum';   // its answers are the picture: the strums, written out
          box.dataset.blank = '';
          $p('prQuiz').dataset.pic = kind === 'strum' ? 'none' : strip ? 'strip' : 'shape';
          if (kind === 'strum' || strip) shapes(kind === 'strum' ? [EQ.chordsFor(prFamily())[0]] : shown ? EQ.shapesOf(q) : [], `The ${kind === 'sing' ? 'home chord’s shape shows' : 'shapes show'} here once you’ve answered`);
          if (kind === 'strum') return;
          if (strip) { prQuizStrip(q); return; }
          if (['quality', 'chord', 'change', 'number', 'song'].includes(kind)) {
            $p('prQuizPic').dataset.blank = q ? '' : 'yes';
            const names = q ? q.chords : ['change', 'song'].includes(kind) ? ['', ''] : [''];
            box.innerHTML = names.map((name) => `<figure><figcaption>${name ? escapeHtmlText(name) : '?'}</figcaption><div class="pr-diagram">${name ? prDiagram(name) : prBlankDiagram()}</div></figure>`).join('');
            return;
          }
          const names = F.stringNames(prTuning());
          const n = names.length, left = $p('prLeftHanded').checked;
          const W = 56, H = 26, X0 = 56, Y0 = 18, frets = 5, w = X0 + frets * W + 16, h = Y0 + (n - 1) * H + 34;
          const x = (fret) => { const at = fret ? X0 + (fret - 0.5) * W : X0 - 18; return left ? w - at : at; };
          const y = (s) => Y0 + (n - 1 - s) * H;   // the highest string on top, as in tab
          const line = (f) => { const at = X0 + f * W; return left ? w - at : at; };
          let out = `<rect class="board" x="${Math.min(line(0), line(frets))}" y="${Y0 - 9}" width="${frets * W}" height="${(n - 1) * H + 18}" rx="3"/>`;
          for (let f = 0; f <= frets; f += 1) out += `<line class="${f ? 'fretwire' : 'nut'}" x1="${line(f)}" x2="${line(f)}" y1="${Y0 - 9}" y2="${y(0) + 9}"/>${f ? `<text class="fretnum" x="${x(f)}" y="${h - 4}">${f}</text>` : ''}`;
          for (let s = 0; s < n; s += 1) out += `<line class="string" x1="${left ? w - X0 + 28 : X0 - 28}" x2="${line(frets)}" y1="${y(s)}" y2="${y(s)}"/><text class="strname" x="${left ? w - 12 : 12}" y="${y(s) + 5}">${kind === 'string' && !q ? '' : names[s]}</text>`;
          for (const d of q?.dots || []) out += `<circle class="dot" cx="${x(d.fret)}" cy="${y(d.string)}" r="12"/><text class="dottext" x="${x(d.fret)}" y="${y(d.string) + 5}">${escapeHtmlText(d.label)}</text>`;
          box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${q ? 'Where it is on the fretboard' : 'The fretboard'}">${out}</svg>`;
        }
        /** The buttons (made once a kind; after that only their words and colour change), the question and the score */
        function prQuizShow({ said = '', tone = '' } = {}) {
          const quiz = pr.quiz;
          const kind = prQuizKind();
          const q = quiz?.list?.[quiz.k] || null;
          const list = q?.options || EQ.options(kind.id, prQuizSet());
          const filling = Boolean(q?.blanks);   // a tap a gap: the strip says which were right
          const row = $p('prQuizAnswers');
          const key = `${kind.id}|${list.map((o) => o.id).join(',')}`;
          row.dataset.wide = kind.id === 'pattern' || (kind.id === 'variation' && list.length === 4 && list[0].note) ? 'yes' : '';   // 5.73.0: names, two across
          row.dataset.quiz = kind.id;   // not data-kind: that shows and hides the settings' parts
          if (row.dataset.key !== key) {
            row.dataset.key = key;
            row.dataset.n = String(list.length);
            row.replaceChildren(...list.map((o) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.dataset.id = o.id;
              b.append(document.createElement('strong'), document.createElement('small'));
              b.addEventListener('click', () => prQuizTap(o.id));
              return b;
            }));
          }
          const answered = quiz?.tapped ?? null;
          [...row.children].forEach((b, i) => {
            const o = list[i];
            const right = answered !== null && !filling && o.id === (q.self ? answered : q.answer), wrong = answered === o.id && !right && !filling;
            const mark = right && !(q.self && o.id === 'no') ? '✓ ' : wrong ? '✗ ' : '';
            if (kind.id === 'strum') {   // the strokes over the count, in their own columns
              const cells = window.UkeStrumSymbols.steps(o.label, 4);
              b.querySelector('strong').innerHTML = cells.map((c) => `<span><b>${escapeHtmlText(c.symbol)}</b><i>${c.num}</i></span>`).join('');
              b.setAttribute('aria-label', `${o.note}: ${o.label}`);
            } else b.querySelector('strong').textContent = `${mark}${o.label}`;
            b.querySelector('small').textContent = `${kind.id === 'strum' ? mark : ''}${o.note || ''}`;
            b.dataset.state = right ? 'right' : wrong ? 'wrong' : '';
            b.disabled = answered !== null;
            b.title = q ? '' : `Hear an example: ${o.label}`;
          });
          const ask = $p('prQuizAsk');
          const text = said || (q ? q.ask : `${EQ.labelOf(kind.id, prQuizLevel())}${/[?]$/.test(EQ.labelOf(kind.id, prQuizLevel())) ? '' : ':'} ${kind.id === 'sing' ? 'Tap one to hear a tune' : 'Tap each to hear it'}, then Start`);
          if (ask.textContent !== text) ask.textContent = text;
          ask.dataset.tone = tone;
          const marks = quiz?.marks || [];
          $p('prQuizDots').innerHTML = Array.from({ length: EQ.QUESTIONS }, (_, i) => `<i class="${marks[i] === true ? 'right' : marks[i] === false ? 'wrong' : quiz && !quiz.done && i === quiz.k ? 'now' : ''}"><b>${marks[i] === true ? '✓' : marks[i] === false ? '✗' : ''}</b><span>${marks[i] === undefined ? i + 1 : escapeHtmlText(quiz.briefs?.[i] || '')}</span></i>`).join('');   // the words: on a PC
          const best = PP.bestScore(pr.progress, pr.exId, EQ.labelOf(kind.id, prQuizLevel()));
          $p('prQuizScore').textContent = quiz?.list && !quiz.done ? `Question ${quiz.k + 1} of ${EQ.QUESTIONS} · ${marks.filter(Boolean).length} right`
            : quiz?.done ? quiz.line : best === null ? 'Ten questions a round' : `Ten questions a round · your best: ${best} of ${EQ.QUESTIONS}`;
          // 5.74.0, a PC: whose turn, and how it went
          $p('prQuiz').dataset.turn = q && answered === null ? 'you' : quiz?.example ? 'app' : '';
          const level = kind.levels ? `${prQuizLevel()}. ${EQ.labelOf(kind.id, prQuizLevel())}` : kind.name;
          const say = quiz?.done ? { word: quiz.line, tip: kind.help }
            : answered !== null ? quiz.remark
            : { word: q && quiz.k && quiz.remark ? `Last one: ${quiz.marks[quiz.k - 1] ? 'right' : 'not quite'}${quiz.briefs[quiz.k - 1] ? `, ${quiz.briefs[quiz.k - 1]}` : ''}` : level, tip: kind.help };
          $p('prQuizSay').firstElementChild.textContent = say.word;
          $p('prQuizSay').lastElementChild.textContent = say.tip;
          $p('prQuizAgain').disabled = !q && !quiz?.example;
          const next = $p('prQuizNext');
          next.textContent = quiz?.done ? (quiz.next ? `Try ${quiz.next.name}` : 'Another ten →') : quiz && quiz.k === EQ.QUESTIONS - 1 ? 'See your score →' : 'Next →';
          next.disabled = !(quiz?.done || answered !== null);
          if (kind.id === 'pattern' && quiz?.example) {   // 5.73.0: a song learned in three steps, before Start
            next.textContent = ['Just its chords →', 'In another key →', '↻ The song again'][quiz.phase];
            next.disabled = false;
          }
        }
        function prQuizPlay(q) {
          if (!q || !player) return;
          prSound();
          const events = q.sounds.map((s) => (s.click ? { time: s.at, kind: 'click', accent: s.first, level: 0.35, barIndex: 0 }
            : { time: s.at, kind: 'strum', direction: s.up ? 'up' : 'down', notes: s.notes.map((m) => (m === null ? undefined : m)), velocity: s.quiet ? 0.42 : s.tune ? 0.95 : s.soft ? 0.7 : 0.9, barIndex: 0, tabNote: true }));
          // 5.72.0: the strip's box lights as its bar plays
          const bars = q.sounds.filter((s, i, all) => s.bar !== undefined && s.bar !== all[i - 1]?.bar).map((s) => ({ time: s.at, strip: s.bar }));
          const light = (bar) => {
            const cells = [...$p('prQuizPic').querySelectorAll('.pr-quiz-cell')];
            cells.forEach((c, i) => c.classList.toggle('lit', bar !== '' && i === bar % cells.length));
            // 5.73.0: a song's words, a line as its bar comes (an empty bar keeps the line before)
            if (q.words && bar !== '' && q.words[bar]) $p('prQuizAsk').textContent = q.words[bar];
          };
          player.play({ events, bars, duration: q.length, countInDuration: 0, tempo: 60, beatsPerBar: 4 }, { onBar: (bar) => light(bar ? bar.strip : ''), onEnd: () => { light(''); if (q.words && pr.quiz?.example === q) $p('prQuizAsk').textContent = `That was ${q.said}`; } }).catch((error) => { $p('prQuizScore').textContent = String(error.message || error); });
        }
        /** Before Start: nothing asked, the buttons play examples */
        function prQuizPreview() {
          if (pr.quiz && !pr.quiz.done && pr.quiz.list) return;
          pr.quiz = null;
          prQuizRows();
          prQuizPicture(null);
          prQuizShow();
          prTips({ kind: 'quiz' });
        }
        function prQuizStart() {
          if (!player) return;
          const kind = prQuizKind();
          prSaveSettings();
          pr.quiz = { list: EQ.makeRound(kind.id, prQuizSet()), k: 0, marks: [], briefs: [], tapped: null, fill: [], done: false };
          prSessionPause(); prSessionStart();
          pr.progress = PP.markStarted(pr.progress, pr.exId); prSaveProgress();
          $p('prStart').disabled = true;
          $p('prStop').disabled = false;
          prUpdateMobile();
          prTips({ kind: 'quiz' });
          prQuizAsk();
        }
        function prQuizAsk() {
          const q = pr.quiz.list[pr.quiz.k];
          pr.quiz.tapped = null;
          pr.quiz.fill = [];
          prQuizPicture(q.strip ? q : null);   // its boxes, with the gaps and nothing given away
          prQuizShow();
          prQuizPlay(q);
        }
        /** 5.72.0: a box you filled, tapped: it and the ones after it are empty again */
        function prQuizTakeBack(gap) {
          const quiz = pr.quiz;
          if (!quiz?.list || quiz.tapped !== null) return;
          quiz.fill = quiz.fill.slice(0, gap);
          prQuizPicture(quiz.list[quiz.k]);
        }
        function prQuizTap(id, phase = 0) {
          const quiz = pr.quiz;
          if (!quiz || quiz.done || !quiz.list) {   // an example, with its picture
            const example = EQ.example(prQuizKind().id, id, { ...prQuizSet(), phase });
            pr.quiz = { example, phase };
            prQuizPicture(example);
            prQuizShow({ said: `This is: ${example.said || `${EQ.options(prQuizKind().id, prQuizSet()).find((o) => o.id === id)?.label || id}${example.start ? ` (from ${example.start})` : ''}`}` });
            prQuizPlay(example);
            return;
          }
          if (quiz.tapped !== null) return;
          const q = quiz.list[quiz.k];
          if (q.blanks) {   // 5.72.0: a gap at a time; the last one answers it
            quiz.fill.push(id);
            if (quiz.fill.length < q.blanks.length) { prQuizPicture(q); return; }
          }
          quiz.tapped = id;
          const right = q.blanks ? q.answers.every((a, i) => a === quiz.fill[i]) : id === q.answer;
          quiz.marks[quiz.k] = right;
          const list = q.options || EQ.options(q.kind, prQuizSet());
          const streak = quiz.marks.length - 1 - quiz.marks.lastIndexOf(false);
          quiz.briefs[quiz.k] = EQ.briefOf(q, list);
          quiz.remark = EQ.remark(q, q.blanks ? quiz.fill : id, list, streak);
          const name = list.find((o) => o.id === q.answer) || { label: '' };
          prQuizPicture(q);
          prQuizShow({ said: q.self ? `${right ? 'Well sung' : 'Hear it once more'}: ${q.said}` : q.said ? `${right ? 'Yes' : 'It was'}: ${q.said}` : `${right ? 'Yes' : 'It was'}: ${name.note === 'high' || name.note === 'low' ? `${name.note} ` : ''}${name.label}${q.kind === 'quality' ? ` (${q.chords[0]})` : name.note === 'no change' ? ', no change' : ''}`, tone: right ? 'right' : q.self ? '' : 'wrong' });
          prQuizPlay(q);   // see it and hear it again, knowing what it is
          $p('prQuizNext').focus({ preventScroll: true });
        }
        function prQuizNext() {
          const quiz = pr.quiz;
          if (!quiz) return;
          if (quiz.example) { if (quiz.example.kind === 'pattern') prQuizTap(quiz.example.answer, (quiz.phase + 1) % 3); return; }   // 5.73.0
          if (quiz.done) {
            if (quiz.next?.level) { $p('prQuizLevel').value = String(quiz.next.level); pr.quiz = null; prSaveSettings(); prQuizPreview(); return; }   // its examples first
            if (quiz.next) { prOpen(quiz.next.kind.ex); return; }   // 5.72.0: the next exercise
            prQuizStart();
            return;
          }
          if (quiz.tapped === null) return;
          if (quiz.k + 1 < quiz.list.length) { quiz.k += 1; prQuizAsk(); return; }
          prQuizFinish();
        }
        function prQuizFinish() {
          const quiz = pr.quiz;
          const kind = prQuizKind();
          const count = quiz.marks.filter(Boolean).length;
          const level = prQuizLevel();
          const label = EQ.labelOf(kind.id, level);
          const best = PP.bestScore(pr.progress, pr.exId, label);
          player?.stop();
          pr.progress = PP.logScore(pr.progress, pr.exId, { date: todayKey(), time: prNowTime(), count, label, instrument: prInstrument() });
          prSaveProgress();
          quiz.done = true;
          quiz.list = null;
          quiz.tapped = null;
          quiz.next = EQ.nextUp(pr.progress.exercises[pr.exId].scores, kind.id, level);
          if (quiz.next?.kind && (pr.routine || pr.ctx)) quiz.next = null;   // in a routine or a song, its own next step comes
          quiz.line = best === null ? 'Your first score for this one' : count > best ? `Your best yet (it was ${best})` : `Your best: ${best} of ${EQ.QUESTIONS}`;
          prQuizPicture(null);
          prQuizShow({ said: `${count} of ${EQ.QUESTIONS}${quiz.next ? ': ready for the next one' : count >= EQ.GOOD ? ': well heard' : ''}`, tone: count >= EQ.GOOD ? 'right' : '' });
          prQuizIdle();
        }
        function prQuizIdle() {
          prSessionPause();
          if (!pr.routine) { pr.finishedSeconds = prSessionSeconds(); prSessionEnd(); }
          $p('prStart').disabled = false;
          $p('prStop').disabled = true;
          prUpdateMobile();
        }
        function prQuizStop() {
          if (pr.mode !== 'quiz' || !pr.quiz) return;
          const asking = Boolean(pr.quiz.list);
          pr.quiz = null;
          if (player?.playing) player.stop();
          if (asking) prQuizIdle();
          prQuizPreview();
        }
        function prStop() {
          if (pr.step) { prStepEnd(); $p('prWhere').textContent = 'Stopped. Press Start to go again.'; return; }   // 5.55.0
          if (pr.mode === 'quiz') { prQuizStop(); return; }   // 5.71.0
          if (pr.echo) { prEchoEnd(); $p('prWhere').textContent = 'Stopped. Press Start to go again.'; return; }   // 5.70.0
          pr.userStopped = true;
          if (player && player.playing) player.stop();
          else prEnded();
          $p('prWhere').textContent = 'Stopped. Press Start to go again.';
          prSoloRest();
        }
        // A setting changed: carry on from where it is if playing, otherwise show it
        const prEchoKey = () => ['prEarPace', 'prScaleRoot', 'prEarLength', 'prPerBeat', 'prListen'].map((id) => ($p(id).type === 'checkbox' ? $p(id).checked : $p(id).value)).join('|');
        function prChanged() {
          prSaveSettings();
          pr.cleanReady = false; $p('prClean').disabled = true;
          prUpdateMobile();
          if (pr.echo) {   // 5.70.0: another speed is for the next time it plays; another phrase (its key, its length) or way starts again
            const key = prEchoKey();
            if (pr.echo.key !== key) { prEchoHush(); clearTimeout(pr.tick); pr.tick = setTimeout(() => { if (pr.echo) { pr.earRepeat = false; prStart(); } }, 150); }
            return;
          }
          if (pr.mode === 'quiz') { if (!pr.quiz?.list) prPreview(); return; }   // 5.71.0
          if (pr.mode === 'oneminute') {
            if (!(pr.oneMinute && pr.oneMinute.running)) prPreview();
            return;
          }
          if (player && player.playing && pr.schedule && pr.ex) {
            if (pr.ex.demo) return;
            const t = player.position();
            clearTimeout(pr.tick);
            if (pr.ex.kind === 'notes') {
              const local = Math.max(0, Math.floor((t - pr.schedule.countInDuration) / pr.schedule.step));
              const at = pr.from + local;
              pr.tick = setTimeout(() => prStart({ fromNote: at, countIn: false }), 150);
              return;
            }
            if (pr.ex.kind === 'metro') {
              pr.tick = setTimeout(() => prStart({ countIn: false }), 150);
              return;
            }
            const beat = 60 / pr.schedule.tempo;
            const bar = Math.max(0, Math.floor((t - pr.schedule.countInDuration) / (beat * pr.ex.beats)));
            pr.changesBase += pr.changesNow || 0;
            pr.barBase += bar;
            pr.tick = setTimeout(() => prStart({ fromBar: Math.min(pr.from + bar, pr.ex.barList.length - 1), countIn: false }), 150);
            return;
          }
          pr.shown = {};
          prPreview();
        }

        function prTick() {
          const schedule = pr.schedule;
          if (!schedule) return;
          if (!player.playing) {
            // still starting (the sounds may be loading): look again next frame
            pr.raf = requestAnimationFrame(prTick);
            return;
          }
          const ex = pr.ex;
          const t = player.position();
          const beat = 60 / schedule.tempo;
          const barLen = beat * (ex.beats || 4);
          if (ex.kind === 'metro') {
            const n = Math.floor(t / beat + 1e-6);
            const inBar = n % ex.beats;
            prDrawBeats(ex.beats, inBar);
            $p('prBigMain').textContent = String(inBar + 1);
            $p('prBigMain').classList.toggle('one', inBar === 0);
            $p('prBigSub').textContent = `${schedule.tempo} bpm · bar ${Math.floor(n / ex.beats) + 1}`;
            prSoloMetro(ex, inBar, { bar: Math.floor(n / ex.beats) });
            pr.raf = requestAnimationFrame(prTick);
            return;
          }
          if (ex.kind === 'notes') {
            if (t < schedule.countInDuration) {
              prDrawBeats(4, Math.floor(t / beat));
              $p('prWhere').textContent = `Count-in… ${Math.floor(t / beat) + 1}`;
              prDrawSpider(ex, pr.from - 1);
              prDrawCount(ex, pr.from - 1, { countIn: Math.floor(t / beat) + 1 });
            } else {
              const local = Math.min(schedule.noteCount - 1, Math.floor((t - schedule.countInDuration) / schedule.step + 1e-6));
              const i = pr.from + local;
              const note = ex.notes[i];
              const sound = ex.demo ? 'notes' : $p('prSound').value;
              const audible = typeof note.audible === 'boolean' ? note.audible : (sound === 'notes' || (sound === 'demo' && note.round % 2 === 0) || (sound === 'once' && prFirstBar(note)));
              prDrawSpider(ex, i, { sounding: audible, handAway: true });
              prDrawCount(ex, i);
              // 5.40.0: Speed up after each round: a new round begins, a step faster (it carries on from here)
              if (prSpeedEach(ex) && note && !pr.stopping) {
                if (pr.tickRound == null) pr.tickRound = note.round;
                else if (note.round !== pr.tickRound) { pr.tickRound = note.round; prSpeedStepUp(); }
              }
              prDrawBeats(4, Math.floor(((t - schedule.countInDuration) % barLen) / beat));
              const rounds = ex.notes[ex.notes.length - 1].round + 1;
              let where;
              if (ex.ear) {
                where = `Phrase ${note.phrase + 1} · ${{ listen: 'listen', you: 'your turn: play it back', answer: 'the answer' }[note.phase]}`;
              } else {
                where = ex.demo ? 'Demo: watch and listen' : note.listen ? 'Listen bar (not counted)' : `Round ${note.round + 1}${ex.endless ? '' : ` of ${rounds}`}`;   // 5.33.0
                if (!ex.demo && note.rest) where += ` · get ready: fret ${note.chord}`;
                if (!ex.demo && sound === 'demo') where += (sound === 'once' ? prFirstBar(note) : note.round % 2 === 0) ? (pr.pick ? ' · my turn: listen (not marked)' : ' · listen and play along') : ' · your turn: you play the notes';   // 5.27.0: with the microphone, the app's round isn't marked
                if (!ex.demo && sound === 'click') where += ' · you play the notes';
                if (note.back) where += ' · coming back';
              }
              pr.lastWhere = where.split(' · ')[0];
              $p('prWhere').textContent = where;
            }
            pr.raf = requestAnimationFrame(prTick);
            return;
          }
          if (t < schedule.countInDuration) {
            prDrawBeats(ex.beats, Math.floor(t / beat));
            const per = ex.beats || 4;   // 5.54.0: two bars: each counted 1 2 3 4; the last says get ready
            const countBar = Math.floor(t / beat / per), countBars = Math.round(schedule.countInDuration / beat / per) || 1;
            $p('prWhere').textContent = `Count-in… ${Math.floor(t / beat) % per + 1}`;
            if (STRUM4.includes(pr.mode)) prStrumTop(ex, pr.from || 0, { countIn: Math.floor(t / beat) % per + 1, countFirst: countBar < countBars - 1, beat: Math.floor(t / beat) % per });
            const b = ex.barList[pr.from];
            if (ex.noodle) { prDrawNoodle(ex, b.chords[0], null); prSoloNoodle(ex, pr.from, { countIn: Math.floor(t / beat) % per + 1 }); }
            else prShowChords(ex, ex.drill ? b.target : b.chords[0], ex.drill ? (ex.barList[pr.from + 2]?.target || '') : prNextChange(ex, pr.from), ex.drill ? { caption: 'Get ready' } : {});
          } else {
            const music = t - schedule.countInDuration;
            const barNo = Math.floor(music / barLen);
            const beatNo = Math.floor((music % barLen) / beat);
            prDrawBeats(ex.beats, beatNo);
            let index = -1;
            schedule.bars.forEach((b, i) => { if (b.time <= t) index = i; });
            const slot = schedule.bars[index];
            const planBar = ex.barList[pr.from + barNo] || {};
            if (slot) {
              const next = schedule.bars[index + 1];
              if (ex.noodle) {
                const playing = (pr.qaNotes || []).find((q) => q.time <= t && t < q.until) || null;
                prDrawNoodle(ex, slot.chord, playing);
                const parts = [`${slot.chord}${next && next.chord !== slot.chord ? ` → ${next.chord}` : ''}`];
                if (planBar.label === 'question') parts.push('🔊 Question: listen');
                if (planBar.label === 'answer') parts.push('🎸 Your answer');
                { const who = planBar.label === 'question' ? 'app' : planBar.label === 'answer' ? 'you' : ''; if ($p('prFingerNow').dataset.turn !== who) $p('prFingerNow').dataset.turn = who; }   // 5.39.0: whose turn, coloured as the bands are
                if (planBar.idea) parts.push(`Rhythm: ${planBar.idea}`);
                $p('prFingerNow').textContent = parts.join(' · ');
                prSoloNoodle(ex, Math.min(pr.from + barNo, ex.barList.length - 1), { into: (music % barLen) / barLen });
              } else if (ex.drill) {
                const forming = planBar.label === 'form';
                prShowChords(ex, planBar.target, ex.barList[pr.from + barNo + (forming ? 2 : 1)]?.target || '', { caption: forming ? 'Form it now' : 'Strum it' });   // 5.36.0: the next chord shows in the form bar too
              } else {
                if (pr.memo) pr.memoryHide = pr.from + barNo < pr.memo.hideBars;
                prShowChords(ex, slot.chord, STRUM4.includes(pr.mode) ? (schedule.bars.slice(index + 1).find((b) => b.chord !== slot.chord)?.chord || '') : next ? next.chord : '');   // 5.37.0: the next CHANGE, as the strip shows it
              }
              const stepLen = barLen / stripSteps(slot.pattern, ex.beats).length;
              prDrawSteps(slot.pattern, ex.beats, slot.share || 1, Math.floor((t - slot.time) / stepLen));
              let changes = 0;
              for (let i = 1; i <= index; i += 1) if (schedule.bars[i].chord !== schedule.bars[i - 1].chord) changes += 1;
              pr.changesNow = changes;
              const absolute = pr.barBase + barNo;
              const total = ex.endless ? '' : ` of ${ex.barList.length}`;
              let where;
              if (pr.mode === 'blues') {
                const L = ex.listenBars || 0;   // 5.60.0: the Listen bar first
                const n = pr.from + barNo - L;
                where = n < 0 ? 'Listen (not counted)' : `Round ${Math.floor(n / 12) + 1}${ex.endless ? '' : ` of ${(ex.barList.length - L) / 12}`} · bar ${(n % 12) + 1} of 12`;
                prGrid(ex, n < 0 ? -1 : n % 12);
              } else {
                where = `Bar ${absolute + 1}${total}`;
              }
              if (pr.mode === 'change') where += ` · changes: ${pr.changesBase + changes}`;
              if (planBar.label && pr.mode === 'strum') where += ` · ${planBar.label}`;
              if (ex.passage) {   // 4.99.21: the words, the bar, and which time round
                const n = ex.barList.length;
                const round = Math.floor(absolute / n) + 1;
                where = `${slot.line && ex.passage.words[slot.line] ? `${ex.passage.words[slot.line]} · ` : ''}bar ${(absolute % n) + 1} of ${n}${round > 1 ? ` · time ${round}` : ''}`;
              }
              if (planBar.level && !planBar.step) where += ` · ${planBar.level === 'loud' ? 'LOUD' : 'soft'}`;
              pr.lastWhere = where;
              $p('prWhere').textContent = where;
              if (STRUM4.includes(pr.mode)) {
                prStrumTop(ex, pr.from + barNo, { into: (music % barLen) / barLen, beat: beatNo, where: pr.mode === 'blues' ? prBluesShort(ex, pr.from + barNo) : where });
                if (pr.rhythm) prStrumHeardDraw(pr.rhythm);
                else if (pr.beatEar && pr.barShown !== barNo) { pr.barShown = barNo; prBeatHeardRow(pr.beatEar); }
              }
            }
          }
          pr.raf = requestAnimationFrame(prTick);
        }

        // ── One-minute changes ──
        // 4.88: your hands are on the instrument for the whole minute, so nothing needs pressing in it.
        // Three beeps to get the first chord ready, a higher one for go, one at ten seconds to go and
        // three at the end; and, if you like, the microphone counts the changes (5.1: by the chord it hears).
        function prCue(beeps) {
          if (!player) return;
          const events = beeps.map(([time, accent, level = 1.6]) => ({ time, kind: 'click', accent, level }));
          player.play({ events, bars: [], duration: Math.max(...beeps.map((b) => b[0])) + 0.15 }).catch(() => {});
          const ear = pr.ear;
          if (ear) ear.quietUntil = performance.now() + Math.max(...beeps.map((b) => b[0])) * 1000 + 350; // not its own beeps
        }
        // Count strums: a sudden rise in loudness, at most one every 0.28 s, well above the room's hum.
        // 5.1: and hear which chord each one is: a moment after the strum, once the strings ring, the
        // notes in the sound are matched with the chords in `listenFor` (src/chord-ear.js). onChord gets
        // { name (null if not sure), guess, score, next, notes, at }.
        async function prEarStart({ listenFor = null } = {}) {
          if (pr.picture) { prEarStop(); await prPictureWait(); const ear = { ...prPictureEar(), listenFor, strums: 0 }; pr.ear = ear; return ear; }   // 5.48.0
          prEarStop();
          const request = pr.earRequest;
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the microphone.');
          const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
          if (request !== pr.earRequest) {
            for (const track of stream.getTracks()) track.stop();
            throw new Error('Microphone setup cancelled.');
          }
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          const spectrum = ctx.createAnalyser(); // the notes: a long look (about 0.17 s), so close notes are told apart
          spectrum.fftSize = ctx.sampleRate > 60000 ? 16384 : 8192;
          spectrum.smoothingTimeConstant = 0;
          const source = ctx.createMediaStreamSource(stream);
          source.connect(analyser);
          source.connect(spectrum);
          // 5.4: when the strum began, to a millisecond or two: the last 85 ms of sound, looked back through
          const onset = ctx.createAnalyser();
          onset.fftSize = 4096;
          source.connect(onset);
          const recent = new Float32Array(onset.fftSize);
          const data = new Float32Array(analyser.fftSize);
          const db = new Float32Array(spectrum.frequencyBinCount);
          const ear = { stream, ctx, strums: 0, floor: 0.004, prev: 0, last: 0, quietUntil: 0, onStrum: null, onChord: null, listenFor, heard: [], timers: new Set() };
          ear.hear = (at) => {
            spectrum.getFloatFrequencyData(db);
            const mags = CE.fromDecibels(db);
            const chroma = CE.chromaOf(mags, ctx.sampleRate);
            const result = CE.identify(chroma, ear.listenFor || CE.TEST_CHORDS);
            ear.onChord?.({ ...result, notes: CE.notesHeard(chroma), at, mags, chroma, rate: ctx.sampleRate });
          };
          ear.timer = setInterval(() => {
            analyser.getFloatTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
            const level = Math.sqrt(sum / data.length);
            const now = performance.now();
            if (now >= ear.quietUntil && level > Math.max(0.02, ear.floor * 5) && level > ear.prev * 1.8 && now - ear.last > 280) {
              ear.last = now;
              ear.strums += 1;
              onset.getFloatTimeDomainData(recent);
              const at = now - CE.onsetBack(recent, ctx.sampleRate, ear.floor) * 1000;   // 5.4: the strum's start
              ear.onStrum?.(ear.strums, at);
              const t = setTimeout(() => { ear.timers.delete(t); if (pr.ear === ear) ear.hear(at); }, 200);
              ear.timers.add(t);
            }
            if (level < ear.floor * 3) ear.floor = ear.floor * 0.97 + level * 0.03; // the room, between strums
            ear.prev = level;
            ear.level = level;   // 5.28.0: the timing check's microphone meter
          }, 20);
          pr.ear = ear;
          return ear;
        }
        // 5.1: a chord's shape on this instrument, and the note each string plays (as it sounds), to say
        // which string went wrong; null when there's no shape
        function prShapeNotes(name, shift = prSoundShift()) {
          const def = window.ukemusic.chordDefinition(prLibrary(), name);
          return def?.frets ? { frets: def.frets, notes: CE.shapeNotes(def.frets, prTuning(), shift) } : null;
        }
        // 5.1: your ukulele shapes on a baritone sound a fourth lower (Settings → instrument "Baritone,
        // ukulele shapes"), so a C shape is heard as a G: listen for the chord as it sounds
        function prSoundShift() {
          const inst = songInstrument(effectiveConfig());
          return inst.shapesFrom && inst.shapesFrom === prInstrument() ? (Number(inst.soundShift) || 0) : 0;
        }
        function prEarStop() {
          pr.earRequest = (pr.earRequest || 0) + 1;
          const ear = pr.ear;
          if (!ear) return;
          pr.ear = null;
          clearInterval(ear.timer);
          for (const t of ear.timers) clearTimeout(t);
          for (const track of ear.stream.getTracks()) track.stop();
          ear.ctx.close().catch(() => {});
        }
        // ── 5.3: Changes on the beat, listening: each strum's chord, and whether it's the chord due then ──
        // 5.4: and its timing (early, on time, late), clean heard rather than pressed, and clean in a row
        // moving the tempo up and partly back. The timing needs this device's delay (prDelayCheck).
        async function prBeatListen(ex, fromBar) {
          if (!$p('prListen').checked) { $p('prBeatHeard').hidden = true; return; }
          const every = $p('prEvery').value;
          const beats = every === 'beat' ? 1 : every === 'half' ? 2 : (ex.beats || 4);
          const offset = every === 'bar' ? fromBar : 0;
          const b = pr.beatEar;
          if (b && b.from === ex.from && b.to === ex.to) { b.beats = beats; b.offset = offset; prDrawBeatHeard(b); return; }   // still listening (it goes round again)
          prBeatEarStop();
          const shift = prSoundShift();
          const state = { from: ex.from, to: ex.to, beats, offset, list: [], errors: [], row: 0, moves: 0, note: '', ear: null };
          pr.beatEar = state;
          prDrawBeatHeard(state);
          let ear;
          try { ear = await prEarStart({ listenFor: [CE.shiftChord(ex.from, shift), CE.shiftChord(ex.to, shift)] }); }
          catch (error) {
            if (pr.beatEar === state) pr.beatEar = null;
            $p('prBeatHeard').hidden = false;
            $p('prBeatHeard').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}). Mark a clean round yourself.`;
            return;
          }
          if (pr.beatEar !== state || !player?.playing) { if (pr.ear === ear) prEarStop(); return; }
          state.ear = ear;
          const names = { [ear.listenFor[0]]: ex.from, [ear.listenFor[1]]: ex.to };
          const shapes = { [ex.from]: prShapeNotes(ex.from, shift), [ex.to]: prShapeNotes(ex.to, shift) };
          ear.onChord = (heard) => {
            if (pr.beatEar !== state || !player?.playing || !pr.schedule) return;
            const position = prSongTimeAt(heard.at);   // when the strum began, on the music's clock
            const countIn = pr.schedule.countInDuration || 0;
            const tempo = pr.schedule.tempo || prTempo();
            const name = heard.name ? names[heard.name] : null;
            const delay = prDelay();
            if (!delay) {   // no timing yet: the chord only (5.3)
              const due = T.expectedChange({ position, countIn, tempo, beats: state.beats, from: state.from, to: state.to, offset: state.offset });
              if (!due) return;   // the count-in
              state.list.push({ name, due: due.chord, right: name === due.chord, at: position });
              prDrawBeatHeard(state);
              return;
            }
            const timing = T.strumTiming({ position, countIn, tempo, beats: state.beats, offset: state.offset, delay: delay.ms / 1000, band: (Number($p('prBand').value) || 60) / 1000 });
            if (!timing || timing.verdict === 'stray') return;   // the count-in, or not a strum on a change (the click, most often)
            const due = timing.slot % 2 ? state.to : state.from;
            let strings = [];
            if (name === due && shapes[due] && heard.mags) {
              const check = CE.checkStrum(heard.mags, heard.rate, shapes[due].notes, heard.name, heard.chroma);
              strings = [...check.quiet.map((i) => `${CE.stringNames(prTuning(), shift)[i] || i + 1} string quiet`), ...check.extra.map((n) => `${n} extra`)];
            }
            const clean = T.cleanStrum({ chord: name, due, verdict: timing.verdict, strings });
            state.errors.push(timing.error);
            const need = Number($p('prInRow').value);
            const row = T.inRow(state.row, clean, need || 5);
            state.row = row.count;
            state.list.push({ name, due, right: name === due, error: timing.error, verdict: timing.verdict, clean, strings, at: position - delay.ms / 1000 });
            if (row.done) prBeatInRow(state, need);
            prDrawBeatHeard(state);
          };
          if (ear.picture) {   // 5.48.0: a strum on each change, a little either side of it
            const unit = (60 / (pr.schedule.tempo || prTempo())) * state.beats;
            const lag = (prDelay()?.ms || 0) / 1000;
            prPictureChords(ear, () => pr.beatEar === state, (k) => prPerfAt((pr.schedule.countInDuration || 0) + k * unit + lag), { from: ex.from, to: ex.to, offset: state.offset });
          }
        }
        /** 5.4: clean in a row: recorded as a clean round, and the tempo up and partly back (60, 64, 62, 66…) */
        function prBeatInRow(state, need) {
          const tempo = prTempo();
          if (pr.progress) {
            const result = PP.logClean(pr.progress, pr.exId, { date: todayKey(), time: prNowTime(), tempo, context: prContext(), settings: prCaptureSettings(), instrument: prInstrument() });
            pr.progress = result.data;
            prSaveProgress();
          }
          if (!need || $p('prSpeedUp').value !== 'clean') { state.note = `${need || 5} clean in a row at ${tempo} bpm: recorded.`; return; }   // 5.41.0: only Speed up When it's clean moves it
          state.moves += 1;
          const next = T.tempoStep(tempo, state.moves);
          state.note = `${need} clean in a row at ${tempo} bpm. ${next > tempo ? 'Up' : 'Back a little'} to ${next}.`;
          $p('prTempo').value = String(next);
          setTimeout(() => { if (pr.beatEar === state) prChanged(); }, 0);
        }
        function prBeatEarStop() {
          const b = pr.beatEar;
          if (!b) return;
          pr.beatEar = null;
          if (b.ear && pr.ear === b.ear) prEarStop();
          if (b.list.length) prDrawBeatHeard(b, { done: true });
        }
        const prMs = (s) => `${Math.round(Math.abs(s) * 1000)} ms`;
        function prDrawBeatHeard(state, { done = false } = {}) {
          const box = $p('prBeatHeard');
          box.hidden = false;
          const n = state.list.length;
          const right = state.list.filter((x) => x.right).length;
          const unsure = state.list.filter((x) => x.name === null).length;
          const timed = state.list.filter((x) => x.verdict);
          const clean = timed.filter((x) => x.clean).length;
          const title = !n
            ? 'Listening: strum once on each change'
            : timed.length
              ? `${done ? 'Heard' : 'Hearing'}: ${clean} of ${timed.length} clean${unsure ? ` · not sure ${unsure}` : ''}`
              : `${done ? 'Heard' : 'Hearing'}: ${right} of ${n} strum${n === 1 ? '' : 's'} the chord due${unsure ? ` · not sure ${unsure}` : ''}`;
          const list = done ? state.list.slice(-48) : state.list.slice(-16);
          let html = `<span class="pr-heard-title">${escapeHtmlText(title)}</span>${(STRUM4.includes(pr.mode) ? [] : list).map((h) => `<i class="${h.name === null ? 'unsure' : (h.name === state.from ? 'from' : 'to')}${h.name !== null && !h.right ? ' wrong' : ''}" title="${h.name === null ? 'Not sure which chord' : h.right ? `${escapeHtmlText(h.name)}, as due` : `${escapeHtmlText(h.name)}: ${escapeHtmlText(h.due)} was due`}">${escapeHtmlText(h.name ?? '?')}</i>`).join('')}`;
          if (prDelay()) {
            const band = (Number($p('prBand').value) || 60) / 1000;
            const place = (e) => 50 + Math.max(-1, Math.min(1, e / 0.25)) * 46;
            const last = timed[timed.length - 1];
            if (!STRUM4.includes(pr.mode)) html += `<div class="pr-lane" role="img" aria-label="Your last strums: left of the middle is early, right is late"><span class="pr-lane-band" style="left:${place(-band)}%;right:${100 - place(band)}%"></span><span class="pr-lane-mid"></span>${timed.slice(-8).map((x, i, arr) => `<i class="${x.clean === true ? 'clean' : x.clean === null ? 'unsure' : 'miss'}${i === arr.length - 1 ? ' last' : ''}" style="left:${place(x.error)}%"></i>`).join('')}<b class="early">early</b><b class="late">late</b></div>`;
            if (last) {
              const when = last.verdict === 'on' ? `on time (${prMs(last.error)} ${last.error < 0 ? 'early' : 'late'})` : `${prMs(last.error)} ${last.verdict}`;
              const what = last.name === null ? 'not sure which chord' : last.name !== last.due ? `${last.name}: ${last.due} was due` : last.strings.length ? last.strings.join(', ') : last.name;
              html += `<p class="pr-lane-last">Last strum: ${escapeHtmlText(when)} · ${escapeHtmlText(what)}</p>`;
            }
            const need = Number($p('prInRow').value) || 5;
            html += `<p class="pr-inrow" aria-label="${state.row} of ${need} clean in a row">Clean in a row: <span>${'●'.repeat(state.row)}${'○'.repeat(Math.max(0, need - state.row))}</span> at ${prTempo()} bpm</p>`;
            const tip = state.note || T.timingAdvice(state.errors);
            if (tip) html += `<p class="pr-lane-tip">${escapeHtmlText(tip)}</p>`;
          } else {
            html += `<p class="pr-lane-tip">To hear whether you're in time, the app needs this device's delay: <button type="button" class="link-button" data-delay-check>Check the timing (20 seconds)</button></p>`;
          }
          box.innerHTML = html;
          prBeatHeardRow(state);
        }
        /** 5.36.0 (the UI checklist: related things line up): Changes on the beat: under each strum box of the
         * bar now playing, the chord heard there and its timing (✓ on time, ± ms), in place of the early/late lane */
        function prBeatHeardRow(state) {
          const cells = [...$p('prStrumHeard').children];
          if (!cells.length || !pr.schedule) return;
          const countIn = pr.schedule.countInDuration || 0;
          const barLen = (60 / (pr.schedule.tempo || prTempo())) * (pr.ex?.beats || 4);
          const stepLen = barLen / cells.length;
          const barOf = (t) => Math.floor((t - countIn + stepLen / 2) / barLen);
          const now = barOf(prSongTimeAt(performance.now()));
          const marks = cells.map(() => ({ text: '', tone: '' }));
          for (const h of state.list) {
            if (!Number.isFinite(h.at) || barOf(h.at) !== now) continue;
            const c = Math.max(0, Math.min(cells.length - 1, Math.round((((h.at - countIn) % barLen) + barLen) % barLen / stepLen) % cells.length));
            const chord = h.name ?? '?';
            if (h.name !== null && !h.right) marks[c] = { text: chord, tone: 'miss' };
            else if (!h.verdict) marks[c] = { text: chord, tone: h.name === null ? 'weak' : 'ok' };
            else if (h.verdict === 'on') marks[c] = { text: `${chord} ✓`, tone: h.clean ? 'ok' : 'weak' };
            else marks[c] = { text: `${chord} ${h.error < 0 ? '−' : '+'}${Math.round(Math.abs(h.error) * 100) * 10}`, tone: 'off' };
          }
          cells.forEach((cell, k) => {
            if (cell.textContent !== marks[k].text) cell.textContent = marks[k].text;
            if (cell.dataset.tone !== marks[k].tone) cell.dataset.tone = marks[k].tone;
          });
        }

        // ── 5.5: hearing your strum (steps 4 and 5 of docs/explanation/my-practice-plan.md) ──
        // Every stroke, down to about 70 ms apart (src/strum-ear.js, in an AudioWorklet), against the
        // strokes the exercise asks for: played, missed or added, early or late, accents and chucks.
        const prNeedsTiming = () => pr.exId === 'change-beat' || (prRhythmMode() && !$p('prCountIn').checked) || (prPickKind() && !$p('prCountIn').checked);   // 5.29.0: strumming measures it from the count-in too   // 5.22: picking too; 5.25.0: not with a count-in, which measures it
        function prHearsRhythm() {
          // 5.29.0: as picking (5.25.0): the count-in measures the delay, so it listens without the timing check
          return prRhythmMode() && $p('prListen').checked && (Boolean(prDelay()) || $p('prCountIn').checked || Number.isFinite(pr.rhythm?.runDelay)) && Boolean(SE);
        }
        function prRhythmSchedule(schedule, ex, fromBar) {
          const listenBar = (i) => ex.barList?.[fromBar + i]?.step === 'listen';   // Learn a strum: hear it first
          let events = schedule.events;
          if (!$p('prHeadphones').checked) events = events.filter((e) => !((e.kind === 'strum' || e.kind === 'chuck') && e.barIndex >= 0 && !listenBar(e.barIndex)));
          let out = { ...schedule, events };
          if (!events.some((e) => e.kind === 'click' && e.time >= (schedule.countInDuration || 0))) out = { ...out, events: [...events, ...T.addClicks(schedule).filter((e) => e.kind === 'click' && e.time >= (schedule.countInDuration || 0))].sort((a, b) => a.time - b.time) };
          pr.rhythmExpected = SE.expectedStrokes(schedule).filter((s) => !listenBar(s.barIndex));
          pr.rhythmListenBars = new Set((schedule.bars || []).map((_, i) => i).filter(listenBar));   // 5.29.0: whose turn
          pr.rhythmClicks = out.events.filter((e) => e.kind === 'click' && !e.sub).map((e) => e.time);   // 5.54.0: not the count-in's soft "ands"
          return out;
        }
        /** The microphone, every stroke: an AudioWorklet where there is one */
        async function prStrokeEar() {
          if (pr.picture) { await prPictureWait(); return prPictureEar(); }   // 5.48.0
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the microphone.');
          const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          const source = ctx.createMediaStreamSource(stream);
          const sink = ctx.createGain();
          sink.gain.value = 0;
          sink.connect(ctx.destination);
          const ear = { stream, ctx, onStroke: null, node: null };
          // 5.57.0 (Mark's practice feedback: does it hear the chord?): the notes as well, a long look as the
          // chord ear has (prEarStart), so beat 1 of each bar can be checked for the chord due
          const spectrum = ctx.createAnalyser();
          spectrum.fftSize = ctx.sampleRate > 60000 ? 16384 : 8192;
          spectrum.smoothingTimeConstant = 0;
          source.connect(spectrum);
          const db = new Float32Array(spectrum.frequencyBinCount);
          ear.chroma = () => {
            spectrum.getFloatFrequencyData(db);
            const mags = CE.fromDecibels(db);
            return { mags, chroma: CE.chromaOf(mags, ctx.sampleRate), rate: ctx.sampleRate };
          };
          const deliver = (stroke) => {
            // the context's clock to the page's (as the chord ear does), then the music's
            const perf = performance.now() - (ctx.currentTime - stroke.time) * 1000;
            ear.onStroke?.({ ...stroke, perf });
          };
          if (ctx.audioWorklet && window.AudioWorkletNode) {
            const url = URL.createObjectURL(new Blob([SE.WORKLET_SOURCE], { type: 'application/javascript' }));
            try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
            ear.node = new AudioWorkletNode(ctx, 'uke-strokes');
            ear.node.port.onmessage = (event) => deliver(event.data);
          } else {
            const tracker = SE.onsetTracker({ sampleRate: ctx.sampleRate, flux: PE ? PE.fluxTracker({ sampleRate: ctx.sampleRate, ...SE.STRUM_FLUX }) : null });   // 5.62.0
            ear.node = ctx.createScriptProcessor(1024, 1, 1);
            ear.node.onaudioprocess = (event) => {
              const data = event.inputBuffer.getChannelData(0);
              for (const s of tracker.push(data, ctx.currentTime - data.length / ctx.sampleRate)) deliver(s);
            };
          }
          source.connect(ear.node);
          ear.node.connect(sink);
          return ear;
        }
        async function prRhythmListen() {
          const keep = pr.rhythm;
          const state = { expected: pr.rhythmExpected || [], clicks: pr.rhythmClicks || [], heard: [], graded: [], past: keep ? [...keep.past, ...(keep.graded || [])].slice(-200) : [], clickLevel: keep ? keep.clickLevel : 0, countIn: pr.schedule.countInDuration || 0, ear: keep?.ear || null, timer: null, cleanRow: keep ? keep.cleanRow : 0,
            // 5.29.0: the count-in's clicks, as heard (this run's delay); earlier tempos, for the report
            countErrs: [], runDelay: keep ? keep.runDelay : null, ignoredClicks: 0, tempo: pr.schedule.tempo || prTempo(), segments: keep ? [...(keep.segments || []), { tempo: keep.tempo, strokes: keep.graded || [], result: keep.result, extra: keep.extra || [] }].filter((g) => g.strokes.length) : [] };
          if (keep) { clearInterval(keep.timer); keep.ear = null; }
          pr.rhythm = state;
          prDrawRhythm(state);
          if (!state.ear) {
            try { state.ear = await prStrokeEar(); }
            catch (error) {
              if (pr.rhythm === state) pr.rhythm = null;
              $p('prRhythm').hidden = false;
              $p('prRhythm').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}).`;
              return;
            }
            if (pr.rhythm !== state) { prStrokeEarStop(state.ear); return; }
          }
          const delay = (prDelay()?.ms || 0) / 1000;
          state.ear.onStroke = (stroke) => {
            if (pr.rhythm !== state || !player?.playing) return;
            const raw = prSongTimeAt(stroke.perf);
            // the count-in: the app's own click, as the microphone hears it (so it isn't taken for a stroke).
            // 5.29.0: how late each is heard is this run's delay (the timing check is only a fallback)
            if (raw - (state.runDelay ?? delay) < state.countIn - 0.1) {
              const c = state.clicks.find((t) => t < state.countIn && raw - t > -0.08 && raw - t < 0.35);
              if (c === undefined) return;
              state.clickLevel = Math.max(state.clickLevel, stroke.peak);
              state.countErrs.push(raw - c);
              const run = PE ? PE.delayFromCountIn(state.countErrs) : null;
              if (run !== null) state.runDelay = run;
              return;
            }
            const time = raw - (state.runDelay ?? delay);
            // a sound near a click, no louder, that dies away at once and is a pure tone, not a strum's noise:
            // the click. 5.29.0: a strum on the beat rings on, so it stays (soft strums were dropped as clicks)
            const clickLike = stroke.decay !== null && stroke.decay !== undefined && stroke.decay < 0.3 && (stroke.zcr ?? 0) < 0.08;
            if (state.clickLevel && clickLike && stroke.peak < state.clickLevel * 1.5 && state.clicks.some((c) => c >= state.countIn && Math.abs(c - time) < 0.06)) { state.ignoredClicks += 1; return; }
            state.heard.push({ ...stroke, time });
            prStrumChordCheck(state, time, stroke.perf);   // 5.57.0
          };
          state.timer = setInterval(() => prRhythmGrade(state), 250);
          if (state.ear.picture) prPictureFeed(() => pr.rhythm === state, state, PSIM.rhythmHeard(state.expected));   // 5.48.0
        }
        /** 5.57.0 (Mark's practice feedback: the Island strum never says if the chord was wrong): the first
         * stroke near beat 1 of each bar is checked for the chord due then, as Changes on the beat does.
         * Its notes are taken 0.2 s after the strum, once the strings ring. Not on Listen bars. */
        function prStrumChordCheck(state, time, perf) {
          const ear = state.ear;
          if (!ear?.chroma || !pr.schedule?.bars) return;
          const bars = pr.schedule.bars;
          let index = -1;
          const drill = pr.mode === 'drill';   // 5.61.1: the drill's one strum may come any time in its bar
          bars.forEach((b, i) => { if (b.time - (drill ? DRILL_EARLY : 0.12) <= time) index = i; });
          const bar = bars[index];
          if (!bar?.chord || !CE.isKnownChord(bar.chord) || pr.rhythmListenBars?.has(index)) return;
          const beat = 60 / (pr.schedule.tempo || prTempo());
          if (time - bar.time > (drill ? bar.duration - DRILL_LATE : beat * 0.4)) return;   // beat 1, a little either side
          if (!state.expected.some((x) => x.bar === index)) return;   // a bar with nothing to strum (the drill's "form it" bar)
          state.chords = state.chords || [];
          if (state.chords.some((c) => c.bar === index)) return;   // the first strum of the bar only
          const shift = prSoundShift();
          const due = bar.chord;
          const names = [...new Set(bars.map((b) => b.chord).filter((c) => c && CE.isKnownChord(c)))];
          const listenFor = names.map((c) => CE.shiftChord(c, shift));
          const entry = { bar: index, due, name: undefined, right: null };
          state.chords.push(entry);
          const wait = Math.max(0, 200 - (performance.now() - perf));
          const t = setTimeout(() => {
            ear.timers?.delete(t);
            if (pr.rhythm !== state) return;
            const heard = ear.chroma();
            const result = CE.identify(heard.chroma, listenFor);
            const name = result.name ? names[listenFor.indexOf(result.name)] ?? null : null;
            entry.name = name;
            entry.right = name === null ? null : name === due;
            pr.strumHeardKey = '';   // draw it now
          }, wait);
          ear.timers = ear.timers || new Set();
          ear.timers.add(t);
        }
        /** 5.57.0: the chords heard, bar by bar: "Chords on beat 1: 5 of 6 right", and the last one that wasn't */
        function prStrumChordLine(state) {
          const list = (state.chords || []).filter((c) => c.name !== undefined);
          if (!list.length) return '';
          const right = list.filter((c) => c.right).length;
          const unsure = list.filter((c) => c.name === null).length;
          const wrong = [...list].reverse().find((c) => c.right === false);
          return `${pr.mode === 'drill' ? 'Chords heard' : 'Chords on beat 1'}: ${right} of ${list.length} right${unsure ? ` · not sure ${unsure}` : ''}${wrong ? ` · bar ${wrong.bar + 1} sounded like ${wrong.name}, ${wrong.due} was due` : ''}`;
        }
        /** 5.61.1 (Mark: the Chord shapes drill didn't hear the strum at all): the drill asks for one strum
         * in the bar after the shape goes down, with no rush, but it was marked as a stroke due on beat 1
         * within about 0.18 s, so a strum a moment later was "Nothing heard". Now the first sound from just
         * before the bar to near its end is that bar's strum (moved onto beat 1, so it isn't timed); any
         * more in the bar are extras. */
        const DRILL_EARLY = 0.3;
        const DRILL_LATE = 0.1;
        function prDrillHeard(expected, heard, barLen) {
          const out = [...heard];
          const taken = new Set();
          for (const s of expected) {
            const k = heard.findIndex((h, i) => !taken.has(i) && h.time >= s.time - DRILL_EARLY && h.time < s.time + barLen - DRILL_LATE);
            if (k < 0) continue;
            taken.add(k);
            out[k] = { ...heard[k], time: s.time, heardAt: heard[k].time };
          }
          return out;
        }
        function prRhythmGrade(state, { done = false } = {}) {
          if (!player?.playing && !done) return;
          const now = done ? (pr.userStopped && Number.isFinite(state.lastTime) ? state.lastTime - 0.15 : Infinity) : prSongTimeAt(performance.now()) - 0.15;   // 5.29.0: Stop part way doesn't count the rest as missed
          const drill = pr.mode === 'drill';
          const barLen = (60 / (pr.schedule?.tempo || 80)) * (pr.ex?.beats || 4);
          let heard = state.heard.filter((h) => h.time < now + 0.1);
          if (drill) heard = prDrillHeard(state.expected, heard, barLen);
          // 5.61.1: the drill's strum is marked once heard, or missed at the bar's end
          const struck = (s) => drill && heard.some((h) => h.heardAt !== undefined && h.time === s.time);
          const due = state.expected.filter((s) => struck(s) || (s.time < now && (!drill || s.time + barLen - DRILL_LATE < now)));
          // 5.29.0: a stroke counts as played within ~half an eighth of its place (was 70 ms, so a steady
          // player a little fast lost strokes); how even it was is against the bar's own steady beat
          const eighth = 60 / (pr.schedule?.tempo || 80) / 2;
          const result = SE.gradeRhythm({ expected: due, heard, window: Math.min(0.18, eighth * 0.45) });
          state.lastTime = prSongTimeAt(performance.now());
          state.graded = result.strokes;
          state.extra = result.extra;
          state.result = result;
          prDrawRhythm(state, { done });
        }
        function prStrokeEarStop(ear) {
          if (!ear) return;
          for (const t of ear.timers || []) clearTimeout(t);   // 5.57.0
          try { ear.node?.disconnect(); } catch (_e) { /* gone */ }
          for (const track of ear.stream.getTracks()) track.stop();
          ear.ctx.close().catch(() => {});
        }
        function prRhythmStop({ done = true } = {}) {
          const state = pr.rhythm;
          if (!state) return;
          prKeepRunDelay(state);   // 5.31.0
          clearInterval(state.timer);
          if (done) prRhythmGrade(state, { done: true });
          pr.rhythm = null;
          prStrokeEarStop(state.ear);
          if (!done) $p('prRhythm').hidden = true;
        }
        /** The last two bars as a grid of eighths: played, missed, added; then a line and a tip */
        function prDrawRhythm(state, { done = false } = {}) {
          const box = $p('prRhythm');
          box.hidden = false;
          const graded = state.graded || [];
          const turn = '';   // 5.35.0: whose turn is in section 1 (prStrumTop), each stroke under its box (prStrumHeardDraw)
          prStrumHeardDraw(state);
          if (!graded.length) { box.innerHTML = `${turn}<span class="pr-heard-title">${state.clickLevel ? 'Listening (it heard the click, and leaves it out)' : 'Listening: play along after the count-in'}</span>`; return; }
          const bars = [...new Set(state.expected.map((s) => s.bar))].filter((b) => graded.some((s) => s.bar === b)).slice(-2);
          const symbol = (s) => window.UkeStrumSymbols?.symbol(s) || s;
          const rows = bars.map((b) => {
            const asked = state.expected.filter((s) => s.bar === b);
            const slots = asked[0]?.slots || 8;
            const barTime = asked[0]?.barTime ?? 0;
            const slotLen = (60 / (pr.schedule?.tempo || 80)) * (pr.ex?.beats || 4) / slots;
            const cells = [];
            for (let k = 0; k < slots; k += 1) {
              const g = graded.find((s) => s.bar === b && s.slot === k);
              const a = asked.find((s) => s.slot === k);
              const added = (state.extra || []).some((h) => Math.round((h.time - barTime) / slotLen) === k && h.time >= barTime && h.time < barTime + slots * slotLen);
              const cls = !a ? (added ? 'extra' : 'rest') : !g ? 'pending' : g.result;
              const tips = [];
              const even = g?.even ?? g?.error;   // 5.22.1: against the bar's own beat
              if (g?.result === 'hit') tips.push(Math.abs(even) < 0.025 ? 'even' : `${Math.round(Math.abs(even) * 1000)} ms ${even < 0 ? 'early' : 'late'}`);
              if (g?.result === 'missed') tips.push('missed');
              if (g?.accentOk === false) tips.push('accent not heard');
              if (g?.chuckOk === false) tips.push('rang (not a chuck)');
              if (added) tips.push('an extra stroke');
              cells.push(`<i class="${cls}${a?.accent ? ' accent' : ''}${g?.accentOk === false || g?.chuckOk === false ? ' weak' : ''}${added && a ? ' plus' : ''}" title="${escapeHtmlText(SE.slotName(k, slots))}${tips.length ? `: ${escapeHtmlText(tips.join(', '))}` : ''}">${a ? escapeHtmlText(symbol(a.stroke)) : (added ? '+' : '·')}</i>`);
            }
            return `<div class="pr-rhythm-bar">${cells.join('')}</div>`;
          });
          // the line: the last bar played right through
          const whole = bars.filter((b) => graded.filter((s) => s.bar === b).length === state.expected.filter((s) => s.bar === b).length);
          const last = whole[whole.length - 1];
          const info = last === undefined ? null : state.result?.bars?.[last];
          const extraIn = (b) => (state.extra || []).filter((h) => { const a = state.expected.find((s) => s.bar === b); return a && h.time >= a.barTime && h.time < a.barTime + (60 / (pr.schedule?.tempo || 80)) * (pr.ex?.beats || 4); }).length;
          let line = '';
          if (info) {
            const missed = graded.filter((s) => s.bar === last && s.result === 'missed').length;
            const extras = extraIn(last);
            line = `Bar ${last + 1}: ${info.hits} of ${info.asked} strokes${missed ? ` · ${missed} missed` : ''}${extras ? ` · ${extras} extra` : ''}${info.drift !== null ? ` · ${Math.abs(info.drift) < 0.02 ? 'in time' : `${Math.round(Math.abs(info.drift) * 1000)} ms ${info.drift < 0 ? 'early' : 'late'} on average`}` : ''}`;
          }
          const all = [...state.past, ...graded];
          const heardAll = graded.filter((s) => s.result === 'hit').length;
          const title = done ? `Heard ${heardAll} of ${graded.length} strokes` : (state.result?.quiet ? 'It’s quiet here: move nearer the microphone' : 'Hearing your strum');
          const drill = pr.mode === 'drill';   // 5.61.1: one strum a shape, not timed
          const tip = drill ? '' : SE.rhythmAdvice(all);
          // 5.29.0 (as picking): a word on the last bar, the score with what it's made of, and the report
          const band = (Number($p('prBand').value) || 60) / 1000;
          const said = info ? (drill ? (info.hits ? { text: 'Heard it ✓ Lift off and get ready for the next shape', tone: 'good' } : { text: 'No strum heard in that bar: strum once while the shape is down, a little firmer', tone: 'miss' }) : SE.strumBarPrompt(info, { band })) : null;
          const sc = SE.strumScore(graded, { band });
          const scoreLine = sc && drill ? `<p class="pr-lane-score">Shapes strummed: ${sc.good} of ${sc.strokes}</p>` : sc ? `<p class="pr-lane-score" title="Score = strokes played and within ${Math.round(band * 1000)} ms of your own steady beat, out of 10">Played ${sc.played}% · Even ${sc.even}% → Score ${sc.score}/10 <small>(${sc.good} of ${sc.strokes} played and even)</small></p>` : '';
          let report = '';
          if (done && graded.length) {
            pr.pickReportText = prStrumReport(state);
            report = `<p class="pr-lane-tip"><button type="button" class="link-button" data-copy-report>Copy a detailed report</button></p>`;
          }
          const chordLine = prStrumChordLine(state);   // 5.57.0
          box.innerHTML = `${turn}<span class="pr-heard-title">${escapeHtmlText(title)}</span>${STRUM4.includes(pr.mode) ? '' : rows.join('')}${chordLine ? `<p class="pr-lane-last">${escapeHtmlText(chordLine)}</p>` : ''}${said ? `<p class="pr-lane-say" data-tone="${said.tone}">${escapeHtmlText(said.text)}</p>` : line ? `<p class="pr-lane-last">${escapeHtmlText(line)}</p>` : ''}${scoreLine}${tip ? `<p class="pr-lane-tip">${escapeHtmlText(tip)}</p>` : ''}${report}`;
          if (done) state.past = all.slice(-200);
        }

        /** 5.35.0 (the UI checklist: related things line up; feedback moves with every stroke): under each
         * stroke box of the bar now playing, what the microphone made of it: ✓ even, ms early (−) or late (+),
         * – missed, ✓? for an accent or a chuck that didn't come out, + an extra stroke where none was asked */
        function prStrumHeardDraw(state) {
          const row = $p('prStrumHeard');
          const cells = [...row.children];
          if (!cells.length) return;
          const t = prSongTimeAt(performance.now());
          let index = -1;
          (pr.schedule?.bars || []).forEach((b, i) => { if (b.time <= t) index = i; });
          const asked = (state?.expected || []).filter((s) => s.bar === index);
          const listen = pr.rhythmListenBars?.has(index);
          const chordHeard = (state?.chords || []).find((c) => c.bar === index && c.name !== undefined);   // 5.57.0
          const key = `${index}|${(state?.graded || []).filter((g) => g.bar === index).length}|${(state?.extra || []).length}|${listen}|${chordHeard ? chordHeard.name : ''}`;
          if (pr.strumHeardKey === key) return;
          pr.strumHeardKey = key;
          row.classList.toggle('listen', Boolean(listen));
          const band = (Number($p('prBand').value) || 60) / 1000;
          const bar = pr.schedule?.bars?.[index];
          const slots = asked[0]?.slots || cells.length;
          const slotLen = bar ? bar.duration / slots : 0;
          const at = (k) => Math.round((k * cells.length) / slots);
          const marks = cells.map(() => ({ text: '', tone: '' }));
          if (bar && !listen) {
            for (const h of state?.extra || []) {
              if (h.time < bar.time || h.time >= bar.time + bar.duration) continue;
              const c = at(Math.round((h.time - bar.time) / slotLen));
              if (marks[c] && !marks[c].text) marks[c] = { text: '+', tone: 'extra' };
            }
            for (const g of (state?.graded || []).filter((x) => x.bar === index)) {
              const c = at(g.slot);
              if (!marks[c]) continue;
              const even = g.even ?? g.error ?? 0;
              if (g.result === 'missed') marks[c] = { text: '–', tone: 'miss' };
              else if (g.accentOk === false || g.chuckOk === false) marks[c] = { text: '✓?', tone: 'weak' };
              else if (Math.abs(even) <= band) marks[c] = { text: '✓', tone: 'ok' };
              else marks[c] = { text: `${even < 0 ? '−' : '+'}${Math.round(Math.abs(even) * 100) * 10}`, tone: 'off' };
            }
            // 5.57.0: the chord heard on beat 1 goes in the first box, as Changes on the beat shows it; a wrong one in red
            if (chordHeard && marks[0]) {
              const chord = chordHeard.name ?? '?';
              if (chordHeard.right === false) marks[0] = { text: chord, tone: 'miss' };
              else marks[0] = { text: `${chord} ${marks[0].text || ''}`.trim(), tone: marks[0].tone || (chordHeard.name === null ? 'weak' : 'ok') };
            }
          }
          cells.forEach((cell, k) => {
            if (cell.textContent !== marks[k].text) cell.textContent = marks[k].text;
            if (cell.dataset.tone !== marks[k].tone) cell.dataset.tone = marks[k].tone;
          });
        }
        function prStrumHeardClear() {
          for (const cell of $p('prStrumHeard').children) { cell.textContent = ''; cell.dataset.tone = ''; }
          pr.strumHeardKey = '';
        }
        /** 5.35.0: section 1 for strumming: whose turn (the band), the chords as a karaoke strip (the chord
         * now filling up bar by bar to the change, the next one waiting beside it, two more after) and the
         * beat. barNo: the bar in ex.barList (-1 before Start); into: how far through it (0 to 1) */
        function prStrumTop(ex, barNo, { into = 0, beat = -1, countIn = 0, countFirst = false, where = '' } = {}) {
          if ($p('prFourTop').hidden || !ex?.barList?.length) return;
          const list = ex.barList;
          if (!pr.strumRuns || pr.strumRuns.list !== list) {
            const runs = [];
            list.forEach((b, i) => {
              const chord = b.target || b.chords?.[0] || '';   // the shape drill: the chord being formed and strummed
              const listen = b.step === 'listen';
              const last = runs[runs.length - 1];
              if (last && last.chord === chord && last.listen === listen) last.to = i;   // Learn a strum's steps are in the band, not the strip
              else runs.push({ chord, listen, step: b.step || '', from: i, to: i });
            });
            pr.strumRuns = { list, runs };
          }
          const runs = pr.strumRuns.runs;
          const at = Math.max(0, Math.min(list.length - 1, barNo < 0 ? (pr.from || 0) : barNo));
          const r = Math.max(0, runs.findIndex((run) => at >= run.from && at <= run.to));
          const run = runs[r];
          const memo = pr.exDef?.memory && pr.memoryHide !== false ? pr.memo : null;
          const name = (c) => (!c ? '' : memo ? memo.names[c] || '?' : c);   // Progressions from memory: the numbers, not the chords
          const playing = barNo >= 0 && !countIn;
          const bars = run.to - run.from + 1;
          const k = at - run.from;
          const set = (id, text) => { const el = $p(id); if (el.textContent !== text) el.textContent = text; };
          set('prStripNow', name(run.chord) || '–');
          set('prStripNowTag', run.listen ? 'listen' : 'now');
          set('prStripBar', run.listen ? 'my turn' : bars > 1 ? `bar ${k + 1} of ${bars}` : '');
          $p('prStripFill').style.width = `${Math.max(0, Math.min(100, playing ? ((k + into) / bars) * 100 : 0))}%`;
          $p('prStripNowBox').dataset.state = run.listen ? 'listen' : 'now';
          const after = runs[r + 1];
          set('prStripNext', after ? name(after.chord) : '');
          set('prStripNextTag', after ? (after.listen ? 'listen' : 'next') : '');
          $p('prStripNextBox').classList.toggle('soon', Boolean(after) && playing && at === run.to && into > 0.5);
          [...$p('prStripLater').children].forEach((el, j) => { const later = runs[r + 2 + j]; const text = later ? name(later.chord) : ''; if (el.textContent !== text) el.textContent = text; });
          const dots = $p('prStripBeats');
          const n = ex.beats || 4;
          if (dots.children.length !== n) dots.replaceChildren(...Array.from({ length: n }, () => document.createElement('i')));
          [...dots.children].forEach((d, j) => d.classList.toggle('on', j <= beat));
          // the band: whose turn
          const turn = $p('prPcTurn');
          let who = '', text = '';
          if (countIn) {
            who = 'count';
            text = `Count-in ${countIn}: ${countFirst ? 'hear the speed' : list[pr.from || 0]?.step === 'listen' ? 'my turn first, then yours' : 'get ready'}`;   // 5.54.0: two bars
          } else if (playing) {
            const mine = list[at]?.step === 'listen';
            const next = list[at + 1];
            const soon = next && (next.step === 'listen') !== mine && into > 0.75;
            if (mine) { who = 'app'; text = `My turn: listen (not marked)${soon ? ' · yours next' : ''}`; }
            else if (list[at]?.label === 'form') { who = 'ready'; text = `Form it now: ${name(list[at].target)} · don’t strum`; }   // 5.36.0: the shape drill's silent bar
            else { who = 'you'; text = `${pr.rhythm ? 'Your turn · I’m listening · ' : ''}${where}`; }
          }
          if (turn.textContent !== text) turn.textContent = text;
          if (turn.dataset.turn !== who) turn.dataset.turn = who;
        }
        // ── 5.75.0 (Mark: the four sections, and use the width of a PC): noodling and the metronome ──
        // Drawn always, shown on a wide window only (pr-solo-… in the CSS); phones keep the line of words.
        const prSoloText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
        function prSoloSay(left, leftTip, right, rightTip) {
          const box = $p('prSoloSay');
          [left, right].forEach((text, i) => prSoloText(box.children[i].children[0], text));
          [leftTip, rightTip].forEach((text, i) => prSoloText(box.children[i].children[1], text));
        }
        function prSoloBand(who, text, side = '') {
          const band = $p('prSoloTurn');
          if (band.dataset.turn !== who) band.dataset.turn = who;
          prSoloText(band.children[0], text);
          prSoloText(band.children[1], side);
        }
        /** the boxes across: cells = [{ big, small, state: 'now' | 'next' | '' }] */
        function prSoloBoxes(cells, into = 0) {
          const row = $p('prSoloBoxes');
          if (row.children.length !== cells.length) {
            row.replaceChildren(...cells.map(() => { const c = document.createElement('div'); c.append(...['strong', 'small', 'i'].map((t) => document.createElement(t))); return c; }));
            row.dataset.n = String(cells.length);
          }
          cells.forEach((c, i) => {
            const el = row.children[i];
            prSoloText(el.children[0], c.big);
            prSoloText(el.children[1], c.small);
            if (el.dataset.state !== c.state) el.dataset.state = c.state;
            el.children[2].style.width = c.state === 'now' ? `${Math.round(Math.min(1, into) * 100)}%` : '0';
          });
        }
        /** the chord's own notes that are among the dots, in the chord's order: the big orange ones */
        const prStrong = (ex, chord) => {
          const shown = new Set(PL.safeNotes({ key: ex.key, set: ex.set, tuning: [60], frets: 11, chord }).map((d) => d.pc));
          return PL.chordTones(chord).filter((pc) => shown.has(pc)).map((pc) => NOTE_NAMES[pc]);
        };
        const prNoodlePage = (n) => (n >= 4 ? n : n * Math.ceil(4 / Math.max(1, n)));   // the whole progression across; one chord: four bars of it
        /** Noodling. bar: which of ex.barList is playing (-1 before Start); into: how far through it; countIn: the beat counted */
        function prSoloNoodle(ex, bar, { into = 0, countIn = 0, note = '' } = {}) {
          const list = ex.barList, playing = bar >= 0 && !countIn;
          const at = Math.max(0, bar);
          const page = prNoodlePage(ex.chords.length);
          const first = Math.floor(at / page) * page;
          const gone = playing ? (pr.barBase || 0) - (pr.from || 0) : 0;   // bars already played in earlier rounds (Keep going)
          const barAt = (i) => (i < list.length ? list[i] : ex.endless ? list[i % list.length] : null);
          const role = { question: 'question', answer: 'your answer' };
          const cells = Array.from({ length: page }, (_, k) => {
            let i = first + k;
            let state = '';
            if (playing && i === at) state = 'now';
            else if (i === (playing ? at + 1 : at)) state = 'next';
            else if (playing && k === 0 && at === first + page - 1 && barAt(at + 1)) { i = at + 1; state = 'next'; }   // the last box: what comes next is back at the first
            const b = barAt(i);
            return b ? { big: b.chords[0], small: [`bar ${i + gone + 1}`, page > 6 && b.label ? b.label : role[b.label]].filter(Boolean).join(page > 6 ? ' ' : ' · '), state } : { big: '', small: '', state: 'none' };
          });
          prSoloBoxes(cells, into);
          const now = list[at], next = barAt(at + 1);
          const chord = now.chords[0];
          const strong = prStrong(ex, chord);
          const box = $p('prSoloStrong');
          prSoloText(box.children[0], `Strong notes on ${chord}`);
          const key = strong.join(' ');
          if (box.dataset.key !== key) {
            box.dataset.key = key;
            box.children[1].replaceChildren(...(strong.length ? strong : ['any dot']).map((name) => { const b = document.createElement('b'); b.textContent = name; if (!strong.length) b.className = 'any'; return b; }));
          }
          const where = `Bar ${at + gone + 1}${ex.endless ? '' : ` of ${list.length}`}`;
          const idea = now.idea && now.idea.split(': ');
          if (countIn) prSoloBand('count', `Count-in ${countIn}: ${now.label === 'question' ? 'my turn first, then yours' : idea ? idea[0] : 'get ready'}`);
          else if (!playing) prSoloBand('', note || (now.label ? 'Press Start: I ask, you answer' : 'Press Start, then play any of the dots'));
          else if (now.label === 'question') prSoloBand('app', '🔊 My turn: listen to the question', where);
          else if (now.label === 'answer') prSoloBand('you', '🎸 Your turn: answer it', where);
          else if (idea) prSoloBand('you', `Your rhythm: ${idea[0]}`, where);
          else prSoloBand('you', 'Your turn: play any of the dots', where);
          // section 4: what's coming, and something to try
          const names = (c) => prStrong(ex, c);
          const land = (c) => (names(c).length ? `Land on ${names(c).join(', ').replace(/, ([^,]*)$/, ' or $1')} as it changes: the big orange dots then.` : 'Any dot fits; the ringed one feels like home.');
          let left, leftTip;
          if (now.label) {
            const answers = list.slice(at).find((b) => b.label === 'answer') || (ex.endless ? list[2] : null);
            left = now.label === 'answer' && playing ? `Your answer, on ${chord}` : `Your turn next, on ${(answers || now).chords[0]}`;
            leftTip = 'Answer with something like the question, but different. Any dot fits; the big orange ones sound strongest when the chord changes.';
          } else if (!playing) {
            left = `The backing: ${ex.chords.length > 8 ? `a 12-bar blues in ${ex.key}` : ex.chords.join(' ')}`;
            leftTip = 'Any dot fits. The big orange ones sound strongest when the chord changes.';
          } else if (!next) { left = 'Last bar'; leftTip = 'End on the ringed note: it sounds finished.'; }
          else if (next.chords[0] === chord) { left = `Next: ${chord} again`; leftTip = 'The chord stays, so move about: any dot fits.'; }
          else { left = `Next: ${next.chords[0]}`; leftTip = land(next.chords[0]); }
          let right = 'Something to try', rightTip;
          if (idea) {
            right = `${idea[1][0].toUpperCase()}${idea[1].slice(1)}`;
            const turn = Math.floor(at / 2) * 2 + 2, after = barAt(turn);
            rightTip = `${after?.idea ? `From bar ${turn + gone + 1}: ${after.idea.split(': ')[0]}. ` : ''}ta is a beat, ti-ti two halves, ta-a two beats.`;
          } else if (now.label) { right = 'Ideas for your answer'; rightTip = 'Its rhythm with other notes, or its notes backwards. End on a ringed note.'; }
          else if (pr.exDef?.create) { right = 'Found something you like?'; rightTip = 'Play it three times so it sticks, then press Create song template and write it down.'; }
          else if (ex.set === 'three') rightTip = 'Three notes are plenty: change their order, hold one, leave one out, play one twice.';
          else rightTip = 'Play a short phrase, leave a gap, then play it again with one note changed.';
          prSoloSay(left, leftTip, right, rightTip);
        }
        /** The metronome. beat: the one sounding (-1: not playing); bar: which bar */
        function prSoloMetro(ex, beat, { bar = 0, note = '' } = {}) {
          const bpm = prTempo(), playing = beat >= 0;
          const sub = { 2: ' · &', 3: ' · and · a' }[$p('prMetroSub').value] || '';
          const loud = $p('prMetroAccent').checked;
          prSoloBoxes(Array.from({ length: ex.beats }, (_, i) => ({ big: String(i + 1), small: `${i === 0 && loud ? 'louder' : 'click'}${sub}`, state: i === beat ? 'now' : '' })), 1);
          prSoloText($p('prSoloBpm'), String(bpm));
          $p('prBig').dataset.idle = playing ? '' : 'yes';
          if (playing) { if (!pr.metroRun || pr.metroRun.bpm !== bpm) pr.metroRun = { bpm, since: performance.now() }; }   // another speed: the minute starts again
          const run = pr.metroRun;
          const seconds = run ? Math.floor(((run.until || performance.now()) - run.since) / 1000) : 0;
          prSoloBand(playing ? 'play' : '', playing ? 'Play along: land right on the click' : note || 'Press Start, then play along', playing ? `bar ${bar + 1} · ${bpm} bpm` : `${bpm} bpm`);
          const up = Math.min(220, bpm + 5);
          prSoloSay('Keep it up for a minute', 'Play anything: a strum, a scale, a song. When you land exactly on the click it seems to disappear.',
            run ? `${fmtClock(seconds)} ${playing ? 'so far ' : ''}at ${run.bpm} bpm` : 'The clock starts with the click',
            run && seconds >= 60 ? (up > bpm ? `A whole minute. Was it steady? Try ${up}.` : 'A whole minute, at the fastest there is.') : 'Steady for a minute? Try 5 bpm more.');
        }
        /** Stopped, or the last bar done: the band says so; the boxes go back to the start */
        function prSoloRest() {
          if (pr.metroRun && !pr.metroRun.until) pr.metroRun.until = performance.now();
          if (pr.mode !== 'noodle' && pr.mode !== 'metronome') return;
          const ex = prExercise(), note = pr.userStopped === false && /^Done/.test($p('prWhere').textContent) ? 'Done. Press Start to go again' : 'Stopped. Press Start to go again';
          if (ex.noodle) { prSoloNoodle(ex, -1, { note }); if ($p('prSoloBoxes').offsetParent) prDrawNoodle(ex, ex.barList[0].chords[0], null); } else prSoloMetro(ex, -1, { note });
        }
        /** 5.29.0: whose turn, for an exercise with Listen bars (Learn a strum): the app's bars aren't marked */
        function prStrumTurn(state, { done = false } = {}) {
          const listen = pr.rhythmListenBars;
          if (done || !listen || !listen.size || !player?.playing) return '';
          const t = prSongTimeAt(performance.now());
          if (t < state.countIn) return '<div class="pr-strum-turn" data-turn="count">Count-in: get ready</div>';
          let index = -1;
          (pr.schedule?.bars || []).forEach((b, i) => { if (b.time <= t) index = i; });
          const mine = listen.has(index);
          const next = (pr.schedule?.bars || [])[index + 1];
          const soon = next && listen.has(index + 1) !== mine && t > next.time - 60 / (pr.schedule?.tempo || 80);
          return mine
            ? `<div class="pr-strum-turn" data-turn="app">🔊 My turn: listen (not marked)${soon ? ' · yours next' : ''}</div>`
            : `<div class="pr-strum-turn" data-turn="you">🎸 Your turn: play · I’m listening${soon ? ' · my turn next' : ''}</div>`;
        }
        /** 5.29.0: the strumming run as plain text (src/strum-ear.js strumReport) */
        function prStrumReport(state) {
          const inst = window.ukemusic.instrument(prInstrument());
          const delay = prDelay();
          return SE.strumReport({
            head: {
              version: window.ukemusic.appVersion || '',
              exercise: pr.exDef?.title || 'Strumming',
              instrument: inst.label || inst.name || prInstrument(),
              tempo: state.tempo,
              pattern: pr.schedule?.bars?.[0]?.pattern || '',
              chords: ($p('prChords')?.value || '').trim(),
              delayMs: delay ? delay.ms : null,
              runDelayMs: Number.isFinite(state.runDelay) ? Math.round(state.runDelay * 1000) : null,
              bandMs: Number($p('prBand').value) || 60,
              when: new Date().toLocaleString(),
              diag: [
                `Count-in clicks heard at (raw, ms after each played): ${(state.countErrs || []).map((e) => Math.round(e * 1000)).join(', ') || 'none heard'}`,
                `Strokes heard: ${(state.heard || []).length} · used: ${(state.graded || []).filter((g) => g.result === 'hit').length} · extra: ${(state.extra || []).length} · clicks left out: ${state.ignoredClicks || 0}`
              ]
            },
            segments: [...(state.segments || []), { tempo: state.tempo, strokes: state.graded || [], result: state.result, extra: state.extra || [] }].filter((g) => g.strokes.length)
          });
        }

        // ── 5.22: hearing your picking (the Fingerpicking exercises and Chord arpeggios) ──
        // Each note, as the strum ear hears each stroke (src/pick-ear.js, in an AudioWorklet), with the
        // sound around it: played, missed, early or late, and which string. Clean bars in a row move the
        // tempo, as in Changes on the beat. It can't hear which finger picked a note.
        // 5.30.0: scales, tunes and the spider too: one note at a time, each with its string and fret
        const PICK_KINDS = ['single', 'alternate', 'updown', 'picking', 'scale', 'melody', 'ear'];   // 5.38.0: ear training too (the UI checklist, step 4)
        const prPickKind = () => pr.mode === 'spider' || (pr.mode === 'notes' && PICK_KINDS.includes($p('prNotesKind').value));
        /** 5.30.0: a note can be a fret out (not with a chord shape held, as in picking a chord) */
        const prFretSlips = () => pr.mode === 'spider' || (pr.mode === 'notes' && ['scale', 'melody', 'ear'].includes($p('prNotesKind').value));
        function prHearsPicking() {
          // 5.25.0: the count-in measures the delay, so picking listens without the timing check
          return Boolean(prPickKind()) && $p('prListen').checked && (Boolean(prDelay()) || $p('prCountIn').checked) && Boolean(PE) && Boolean(SE);
        }
        /** The microphone row, Play the notes too and the clean-in-a-row settings, for the picking kinds */
        function prPickListenShow() {
          if (pr.mode !== 'notes' && pr.mode !== 'spider') {   // 5.30.0: the spider too; any other exercise drops the picking layout
            practiceEl.classList.remove('pr-picking');
            $p('prPickCount').hidden = true;
            // 5.35.0 (the UI checklist): strumming in the same four sections: 1 whose turn and the chords
            // (karaoke strip, the beat), 2 the chord shapes, 3 the strum with what was heard under each
            // stroke, 4 how it went
            const strum4 = STRUM4.includes(pr.mode);   // 5.36.0: and the chord changes
            practiceEl.classList.toggle('pr-strum4', strum4);
            $p('prFourTop').hidden = !strum4;
            $p('prPcStrip').hidden = !strum4;
            $p('prFourTop').classList.toggle('has-strip', strum4);
            prShowClean();
            return;
          }
          practiceEl.classList.remove('pr-strum4');
          const on = prPickKind();
          const listenRow = practiceEl.querySelector('.pr-listen-row');
          if (listenRow) listenRow.hidden = !on;
          // 5.24.0: picking counts the bar out, in place of the four beat dots
          $p('prPickCount').hidden = !on;
          $p('prFourTop').hidden = !on;   // 5.34.0: section 1, whose turn and which chord
          practiceEl.classList.toggle('pr-picking', on);   // a phone drops the long sentence for it
          $p('prBeats').hidden = on || !(STAGE[pr.mode] || []).includes('beats');
          $p('prTab').hidden = on || !(STAGE[pr.mode] || []).includes('tab');   // 5.25.0: the count says the same, with room for what was heard
          // 5.32.0 (Mark: watch, practise, score?): Show me repeats what Hear it once (or every other round) already plays
          $p('prShowMe').hidden = on && (['once', 'demo'].includes($p('prSound').value) || $p('prNotesKind').value === 'ear');   // 5.38.0: ear training plays the phrase and the answer itself
          pr.cleanHeard = on;   // heard, with the microphone on and this device's delay known (prShowClean)
          if (!on) $p('prClean').hidden = false;
          prShowClean();
        }
        // ── 5.24.0: picking: when to play ──
        // The bar counted out (1 & 2 & 3 & 4 &), the note now lit with its string under it, the chord now
        // and, from the bar's last beat, the chord coming; with the microphone, a word after each bar.
        function prPickPerBar() {
          return (Number($p('prPerBeat').value) || 2) * 4;
        }
        function prDrawCount(ex, i, { countIn = 0 } = {}) {
          if ($p('prPickCount').hidden || !ex?.notes?.length) return;
          const perBeat = Number($p('prPerBeat').value) || 2;
          const perBar = perBeat * 4;
          const at = Math.max(i, pr.from || 0);
          const start = at - (at % perBar);
          // 5.33.0: a whole get-ready bar shows the bar coming, greyed: which strings you'll pick on the new chord
          const preview = ex.notes.slice(start, start + perBar).every((n) => n.rest) && ex.notes[start + perBar] ? perBar : 0;
          const key = `${ex.key}|${start}|${perBar}|${preview}`;
          const cells = $p('prPcCells');
          if (cells.dataset.key !== key) {
            cells.dataset.key = key;
            // 5.32.0 (Mark): the count as a tab: a line per string (the highest on top), the fret on the
            // string picked (0 open; a pinch, both), the picking finger under it (or, for scales, tunes and
            // the spider, the fretting finger), and what the microphone heard under that
            const labels = PE.countLabels(perBeat, 4);
            const strings = ex.names.length;
            const rows = [...Array(strings).keys()].reverse();
            const fretting = prFretSlips();
            const head = document.createElement('span');
            head.className = 'pr-tab-names';
            const tabHead = document.createElement('div');
            tabHead.className = 'pr-tab-lines';
            for (const r of rows) { const em = document.createElement('em'); em.textContent = ex.names[r]; tabHead.append(em); }
            const fingerHead = document.createElement('u');
            fingerHead.textContent = fretting ? 'finger' : 'pick';
            const heardHead = document.createElement('s');
            heardHead.textContent = 'heard';
            head.append(document.createElement('b'), tabHead, fingerHead, heardHead);
            cells.replaceChildren(head, ...labels.map((label, k) => {
              const note = ex.notes[start + preview + k];
              const cell = document.createElement('span');
              cell.className = `${k % perBeat === 0 ? 'beat' : ''}${preview ? ' preview' : ''}${note?.rest ? ' rest' : ''}`.trim();
              cell.dataset.i = String(start + preview + k);
              const count = document.createElement('b');
              count.textContent = label;
              const tab = document.createElement('div');
              tab.className = 'pr-tab-lines';
              const on = new Map();
              if (note && !note.hidden && !note.rest) for (const n of [note, ...(note.with || [])]) on.set(n.string, Number.isFinite(n.fret) ? n.fret : 0);
              for (const r of rows) {
                const em = document.createElement('em');
                if (on.has(r)) { const v = document.createElement('var'); v.textContent = String(on.get(r)); em.append(v); }
                tab.append(em);
              }
              const finger = document.createElement('u');
              finger.textContent = note && !note.hidden && !note.rest ? (note.rh ? prRh(note) : (fretting && note.fret > 0 && note.finger ? String(note.finger) : '')) : '';
              const heard = document.createElement('s');
              cell.append(count, tab, finger, heard);
              return cell;
            }));
            prTabHeard();
          }
          const local = i >= start && !preview ? i - start : -1;
          [...cells.children].slice(1).forEach((c, k) => { c.classList.toggle('on', k === local); c.classList.toggle('done', local >= 0 && k < local); });
          prDrawTurn(ex, i, { countIn, start, perBar });
          prDrawStrip(ex, i, { countIn, start, perBar, perBeat });
          const cue = PE.chordCue(ex.notes, i >= 0 ? i : start, perBar, perBeat);
          $p('prPcNow').textContent = countIn ? `Count-in… ${countIn}` : (cue?.chord || '');
          // 5.25.0: which finger and which string, in words, for the note now (the first while waiting)
          let now = ex.notes[i >= 0 ? i : start];
          const then = Boolean(now?.rest);   // 5.33.0: getting ready: the first note after it, as "Then: …"
          if (then) { let m = i >= 0 ? i : start; while (m < ex.notes.length - 1 && ex.notes[m].rest) m += 1; now = ex.notes[m]; }
          const word = now && !now.hidden && now.rh ? NL.FINGER_WORDS[now.rh].replace(' finger', '') : '';   // Middle (m)
          const LH = ['open', 'index', 'middle', 'ring', 'little'];
          const fretWords = now && !now.rh && prFretSlips() && Number.isFinite(now.fret) ? (now.fret ? ` · fret ${now.fret}${LH[now.finger] && now.finger ? `, ${LH[now.finger]} finger` : ''}` : ' · open') : '';   // 5.30.0
          const pinch = now?.with?.length ? now.with : null;   // 5.32.0: Thumb + ring · G + A strings
          const pinchWords = pinch && word ? pinch.map((w) => ` + ${(NL.FINGER_WORDS[w.rh] || w.rh).replace(/ finger| \(.\)/g, '')}`).join('') : '';
          $p('prPcFinger').textContent = now && !now.hidden ? `${then ? 'Then: ' : ''}${word ? `${word.charAt(0).toUpperCase()}${word.slice(1)}${pinchWords} · ` : ''}${ex.names[now.string]}${pinch ? pinch.map((w) => ` + ${ex.names[w.string]}`).join('') + ' strings' : ' string'}${fretWords}` : '';
          const next = $p('prPcNext');
          next.textContent = !countIn && cue?.next ? `Next: ${cue.next}` : '';
          next.classList.toggle('soon', Boolean(cue?.soon) && !countIn);
          if (cue?.soon && pr.saidFor !== `${start}:${cue.next}` && player?.playing && $p('prSayChord').checked) {
            pr.saidFor = `${start}:${cue.next}`;
            prSayChord(cue.next);
          }
        }
        /** 5.34.0 (Mark: the mockup's "end bit"): the chords as a karaoke strip. The chord now fills up to
         * the change, bar by bar; the one coming waits beside it (dashed when a get-ready bar comes first),
         * then the two after, and the beat of the bar. A get-ready bar belongs to the chord it gets ready for */
        function prStripRuns(ex, perBar) {
          if (pr.stripRuns && pr.stripRuns.notes === ex.notes && pr.stripRuns.perBar === perBar) return pr.stripRuns.list;
          const list = [];
          for (let b = 0; b * perBar < ex.notes.length; b += 1) {
            const bar = ex.notes.slice(b * perBar, (b + 1) * perBar);
            const ready = bar.every((n) => n.rest);
            const listen = Boolean(bar[0].listen);
            const chord = (bar.find((n) => !n.rest) || bar[0]).chord || '';
            const last = list[list.length - 1];
            if (!last || listen || last.listen) list.push({ chord, listen, from: b, to: b, onlyReady: ready });
            else if (ready) {
              if (last.onlyReady && last.chord === chord) last.to = b;
              else list.push({ chord, listen: false, from: b, to: b, onlyReady: true });
            } else if (last.onlyReady || last.chord === chord) { last.to = b; last.chord = chord; last.onlyReady = false; }
            else list.push({ chord, listen: false, from: b, to: b, onlyReady: false });
          }
          // a get-ready bar and the bars on its chord make one run: count its get-ready bars
          for (const r of list) {
            r.readyBars = 0;
            for (let b = r.from; b <= r.to && ex.notes.slice(b * perBar, (b + 1) * perBar).every((n) => n.rest); b += 1) r.readyBars += 1;
          }
          pr.stripRuns = { notes: ex.notes, perBar, list };
          return list;
        }
        function prDrawStrip(ex, i, { countIn = 0, start = 0, perBar = 8, perBeat = 2 } = {}) {
          const strip = $p('prPcStrip');
          const chorded = ex.notes.some((n) => n.chord && n.shape);   // picking a chord's shapes (Fingerpicking, Chord arpeggios)
          if (strip.hidden === chorded) strip.hidden = !chorded;
          $p('prFourTop').classList.toggle('has-strip', chorded);
          if (!chorded) return;
          const runs = prStripRuns(ex, perBar);
          const bar = Math.floor(Math.max(0, start) / perBar);
          const r = Math.max(0, runs.findIndex((run) => bar >= run.from && bar <= run.to));
          const run = runs[r];
          const short = (name) => (name === 'Open strings' ? 'Open' : name || '–');
          const inReady = bar < run.from + run.readyBars;
          const playing = i >= start && !countIn;
          const into = playing ? (i - start + 1) / perBar : 0;
          let now, nowTag, barText, fill;
          if (run.listen) { now = short(run.chord); nowTag = 'listen'; barText = 'my turn'; fill = into * 100; }
          else if (inReady) {
            const left = run.from + run.readyBars - bar;
            now = short(run.chord); nowTag = 'fret it now'; barText = 'don’t pick'; fill = ((run.readyBars - left + into) / run.readyBars) * 100;
          } else {
            const bars = run.to - run.from + 1 - run.readyBars;
            const k = bar - run.from - run.readyBars;
            now = short(run.chord); nowTag = 'now'; barText = `bar ${k + 1} of ${bars}`; fill = ((k + into) / bars) * 100;
          }
          const set = (id, text) => { const el = $p(id); if (el.textContent !== text) el.textContent = text; };
          set('prStripNow', now); set('prStripNowTag', nowTag); set('prStripBar', barText);
          $p('prStripFill').style.width = `${Math.max(0, Math.min(100, fill))}%`;
          $p('prStripNowBox').dataset.state = run.listen ? 'listen' : inReady ? 'ready' : 'now';
          const after = runs[r + 1];
          set('prStripNext', after ? short(after.chord) : '');
          set('prStripNextTag', after ? (after.readyBars ? 'get-ready bar' : 'next') : '');
          $p('prStripNextBox').classList.toggle('soon', Boolean(after) && !inReady && bar === run.to && playing);
          [...$p('prStripLater').children].forEach((el, k) => { const later = runs[r + 2 + k]; const text = later ? short(later.chord) : ''; if (el.textContent !== text) el.textContent = text; });
          // the beat of the bar, lit up to now
          const beats = Math.max(1, Math.round(perBar / perBeat));
          const dots = $p('prStripBeats');
          if (dots.children.length !== beats) dots.replaceChildren(...Array.from({ length: beats }, () => document.createElement('i')));
          const beat = playing ? Math.floor((i - start) / perBeat) : -1;
          [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= beat));
        }
        /** 5.32.0 (Mark: the early/late picture didn't always move): under each note of the tab, what the
         * microphone made of it: ✓ even, how many ms early (−) or late (+), the string it heard instead,
         * or – missed. As soon as it hears a sound (against the click), then as graded (against your own beat) */
        /** 5.38.0: ear training: under the answer's notes, what was heard in your turn (the same place in
         * the phrase), so the two can be compared note for note; any other note: itself */
        function prEarYours(i) {
          const notes = pr.ex?.notes || [];
          const n = notes[i];
          if (!pr.ex?.ear || n?.phase !== 'answer') return i;
          const len = notes.filter((m) => m.round === n.round).length;
          return notes[i - len]?.phase === 'you' ? i - len : i;
        }
        function prTabHeard() {
          const cells = $p('prPcCells');
          const state = pr.pick;
          const band = (Number($p('prBand').value) || 60) / 1000;
          const names = pr.ex?.names || [];
          const from = pr.from || 0;
          const graded = new Map((state?.graded || []).map((n) => [from + n.index, n]));
          const expected = new Map((state?.expected || []).map((n) => [from + n.index, n]));
          const heard = new Map();
          for (const h of state?.heard || []) {
            const at = from + h.forIndex;
            if (!heard.has(at) || (h.flux || 0) > (heard.get(at).flux || 0)) heard.set(at, h);
          }
          const ms = (e) => `${e < 0 ? '−' : '+'}${Math.round(Math.abs(e) * 100) * 10}`;
          for (const cell of [...cells.children].slice(1)) {
            const mark = cell.querySelector('s');
            if (!mark) continue;
            const at = prEarYours(Number(cell.dataset.i));   // 5.38.0: under the answer, what you played back
            const g = graded.get(at);
            const h = heard.get(at);
            const want = expected.get(at);
            let text = '', tone = '';
            if (g && g.result === 'missed') { text = '–'; tone = 'miss'; }
            else if ((g && g.result === 'hit') || (h && want)) {
              const pick = g ? g.pick : h.pick;
              const err = g ? (g.even ?? g.error ?? 0) : h.time - want.time;
              const heardString = g ? g.heardString : h.heardString;
              if (pick === 'wrong') { text = Number.isFinite(heardString) ? (names[heardString] || '?') : '✗'; tone = 'wrong'; }
              else if (Math.abs(err) <= band) { text = pick === 'unsure' ? '✓?' : '✓'; tone = 'ok'; }
              else { text = ms(err); tone = 'off'; }
            }
            if (mark.textContent !== text) mark.textContent = text;
            mark.dataset.tone = tone;
          }
        }
        /** 5.27.0 (Mark): whose turn it is, in a band over the count: in Hear it, then you, the app's
         * rounds are only for listening (nothing is heard or marked), so say so, and when yours comes */
        function prPickAppPlays(n) {
          if (pr.ex?.demo) return true;   // Show me: the app plays it all
          const sound = $p('prSound').value;
          return typeof n.audible === 'boolean' ? n.audible : sound === 'notes' || (sound === 'demo' && n.round % 2 === 0) || (sound === 'once' && prFirstBar(n));
        }
        function prDrawTurn(ex, i, { countIn = 0, start = 0, perBar = 8 } = {}) {
          const turn = $p('prPcTurn');
          const box = $p('prPickCount');
          const sound = ex.demo ? 'demo' : $p('prSound').value;
          const playing = Boolean(player?.playing);
          const note = i >= 0 ? ex.notes[i] : null;
          let who = '', text = '';
          if (!playing) { who = ''; text = ''; }
          else if (countIn) {
            who = 'count';
            text = `Count-in ${countIn}: ${(sound === 'demo' || sound === 'once') && ex.notes[pr.from || 0] && prPickAppPlays(ex.notes[pr.from || 0]) ? 'my turn first, then yours' : 'get ready'}`;
            // 5.28.0: the count-in's clicks as the microphone hears them (how the run learns its delay)
            if (pr.pick) {
              const heard = (pr.pick.countErrs || []).length;
              const d = Number.isFinite(pr.pick.runDelay) ? ` · ${Math.round(pr.pick.runDelay * 1000)} ms` : '';
              text += ` · 🎤 ${'●'.repeat(Math.min(heard, countIn))}${'○'.repeat(Math.max(0, countIn - heard))}${d}`;
            }
          }
          else if (ex.ear && note) {   // 5.38.0: ear training: whose turn by phase (a gap note belongs to its phase)
            const nextBar = ex.notes[start + perBar];
            const soon = nextBar && nextBar.phase !== note.phase && i - start >= perBar - 1;
            const after = { listen: 'your turn next', you: 'the answer next', answer: '' }[note.phase];
            who = note.phase === 'you' ? 'you' : 'app';
            text = { listen: '🔊 Listen: the phrase (hidden)', you: `🎸 Your turn: play it back${pr.pick ? ' · I’m listening' : ''}`, answer: '🔊 The answer: compare' }[note.phase] + (soon && after ? ` · ${after}` : '');
          }
          else if (note?.rest) {   // 5.33.0: a get-ready rest: fret the next chord, don't pick (nothing is marked)
            let left = 0;
            for (let k = i; k < ex.notes.length && ex.notes[k].rest; k += 1) left += 1;
            const per = Number($p('prPerBeat').value) || 2;
            who = 'ready';
            text = `Get ready: fret ${note.chord} · don’t pick · ${Math.ceil(left / per)}`;
          }
          else if (sound === 'off') { who = 'app'; text = 'Watch only: no sound'; }
          else if ((sound === 'demo' || sound === 'once') && note) {
            const mine = prPickAppPlays(note);
            const next = ex.notes[start + perBar];
            const soon = next && prPickAppPlays(next) !== mine && i - start >= perBar - Math.max(2, perBar / 4);
            who = mine ? 'app' : 'you';
            text = mine ? `🔊 My turn: listen${soon ? ' · yours next' : pr.pick ? ' (not marked)' : ''}` : `🎸 Your turn: play${pr.pick ? ' · I’m listening' : ''}${soon ? ' · my turn next' : ''}`;
          } else if (note) { who = 'you'; text = `🎸 Your turn: play${pr.pick ? ' · I’m listening' : ''}`; }
          if (turn.textContent !== text) turn.textContent = text;
          turn.dataset.turn = who;
          box.classList.toggle('apps-turn', who === 'app');
          practiceEl.classList.toggle('pr-apps-turn', who === 'app');   // 5.34.0: the tab sits beside the fretboard now, outside the box
        }
        function prSayChord(name) {
          try {
            if (!('speechSynthesis' in window)) return;
            const say = new SpeechSynthesisUtterance(window.ukemusic.spokenChord ? window.ukemusic.spokenChord(name) : name);
            say.rate = 1.15;
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(say);
          } catch (_e) { /* no voice on this device */ }
        }
        function prPickSay(state) {
          const say = $p('prPcSay');
          const stats = $p('prPcStats');
          const score = $p('prPcScore'), why = $p('prPcWhy');
          if (!state || $p('prPickCount').hidden) { say.textContent = ''; say.dataset.tone = ''; score.textContent = ''; why.textContent = ''; return; }
          const band = (Number($p('prBand').value) || 60) / 1000;
          // 5.26.0: in the app's own round (Hear it, then you) there's nothing to hear: say so, so a still chart isn't a mystery
          state.listenIdx = state.listenIdx || new Set(state.expected.map((n) => n.index));
          const at = Number.isFinite(state.lastTime) ? Math.floor((state.lastTime - state.countIn) / state.step) : -1;
          const appsRound = at >= 0 && at < (pr.ex?.notes?.length || 0) - (pr.from || 0) && !state.listenIdx.has(at) && !pr.ex.notes[(pr.from || 0) + at]?.rest;   // 5.33.0: a get-ready rest isn't the app's turn
          const last = Math.max(-1, ...state.barsDone);
          const words = last >= 0 ? PE.barPrompt(state.result?.bars?.[last], { band }) : null;
          const lastWords = words ? `Last bar: ${words.text.charAt(0).toLowerCase()}${words.text.slice(1)}` : '';
          const restNow = at >= 0 && pr.ex?.notes?.[(pr.from || 0) + at]?.rest;
          say.textContent = restNow ? (lastWords || (pr.ex.notes[(pr.from || 0) + at].gap ? '' : 'Fret the next chord')) : appsRound ? (lastWords || '')   // 5.39.0: the band says whose turn; once is enough
            : words ? words.text : 'Listening…';
          say.dataset.tone = appsRound || restNow ? '' : words ? words.tone : '';
          // 5.26.0 (Mark): as you go, the share right and a score out of 10 (right and even)
          // 5.27.0 (Mark: "why 5/10?"): what it's made of, under it
          const live = PE.liveScore(state.graded, { band });
          score.textContent = live ? `${prFretSlips() ? 'Right note' : 'Right string'} ${live.right}% · Even ${live.even}% → Score ${live.score}/10` : '';   // 5.30.0: a scale's slip is a note
          why.textContent = live ? `Score = notes ${prFretSlips() ? 'right' : 'on the right string'} and within ${Math.round(band * 1000)} ms of your steady beat, out of 10 (${live.good} of ${live.notes})` : '';
          stats.title = why.textContent;
        }
        /** 5.40.0: the click after the count-in, as My setup's Click says (the count-in always clicks) */
        function prClickLevel(events, countIn) {
          const level = $p('prPickClick').value;
          if (level === 'off') return events.filter((e) => !(e.kind === 'click' && e.time >= countIn));
          if (level === 'quiet') return events.map((e) => (e.kind === 'click' && e.time >= countIn ? { ...e, level: (e.level ?? 1) * 0.3 } : e));
          return events;
        }
        function prPickSchedule(schedule, ex) {
          const sound = $p('prSound').value;
          const notes = ex.notes.slice(pr.from);
          // Hear it, then you: the app plays its rounds as before, and listens in yours
          const appPlays = (n) => (typeof n.audible === 'boolean' ? n.audible : sound === 'notes' || (sound === 'demo' && n.round % 2 === 0) || (sound === 'once' && prFirstBar(n)));
          const hearIt = sound === 'demo' || sound === 'once' || Boolean(ex.ear);   // 5.31.0: Hear it once, then you; 5.38.0: ear training's phrase and answer are the app's
          pr.pickExpected = PE.expectedNotes(notes, schedule, { heard: (n) => !n.rest && !(hearIt && appPlays(n)) });   // 5.33.0: a get-ready rest isn't marked
          let events = schedule.events;
          if (!hearIt && !$p('prHeadphones').checked) events = events.filter((e) => !(e.kind === 'strum' && e.tabNote));   // 5.40.0: with headphones the app can play along (the microphone won't hear it)
          const countIn = schedule.countInDuration || 0;
          if (!events.some((e) => e.kind === 'click' && e.time >= countIn)) events = [...events, ...T.addClicks(schedule).filter((e) => e.time >= countIn)].sort((a, b) => a.time - b.time);
          // 5.25.0: the click after the count-in: as it was, quieter, or none (watch the count instead).
          // The count-in always clicks: it gives the beat and is how the run learns the click and its delay
          const clickLevel = $p('prPickClick').value;
          pr.pickClicks = events.filter((e) => e.kind === 'click').map((e) => e.time);   // where the clicks fall, heard or not
          if (clickLevel === 'off') events = events.filter((e) => !(e.kind === 'click' && e.time >= countIn));
          else if (clickLevel === 'quiet') events = events.map((e) => (e.kind === 'click' && e.time >= countIn ? { ...e, level: (e.level ?? 1) * 0.3 } : e));
          const out = { ...schedule, events };
          if (clickLevel === 'off') pr.pickClicks = pr.pickClicks.filter((t) => t < countIn);
          return out;
        }
        /** The microphone, every note with the sound around it: an AudioWorklet where there is one */
        async function prNoteEar() {
          if (pr.picture) { await prPictureWait(); return prPictureEar(); }   // 5.48.0
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use the microphone.');
          const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
          const Ctx = window.AudioContext || window.webkitAudioContext;
          const ctx = new Ctx();
          const source = ctx.createMediaStreamSource(stream);
          const sink = ctx.createGain();
          sink.gain.value = 0;
          sink.connect(ctx.destination);
          const ear = { stream, ctx, onStroke: null, node: null };
          const deliver = (note) => {
            const perf = performance.now() - (ctx.currentTime - note.time) * 1000;
            ear.onStroke?.({ ...note, perf, rate: note.rate || ctx.sampleRate });
          };
          if (ctx.audioWorklet && window.AudioWorkletNode) {
            const url = URL.createObjectURL(new Blob([PE.WORKLET_SOURCE], { type: 'application/javascript' }));
            try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
            ear.node = new AudioWorkletNode(ctx, 'uke-notes');
            ear.node.port.onmessage = (event) => deliver(event.data);
          } else {
            const tracker = PE.fluxTracker({ sampleRate: ctx.sampleRate });
            const ring = PE.sampleRing(32768);
            const waiting = [];   // notes found, until the sound after them has come in
            let frame = null;
            ear.node = ctx.createScriptProcessor(1024, 1, 1);
            ear.node.onaudioprocess = (event) => {
              const data = event.inputBuffer.getChannelData(0);
              const start = Math.round((ctx.currentTime - data.length / ctx.sampleRate) * ctx.sampleRate);
              frame = frame === null ? start : frame;
              ring.push(data, frame);
              for (const s of tracker.push(data, frame / ctx.sampleRate)) waiting.push(s);
              frame += data.length;
              while (waiting.length && ring.end >= (waiting[0].time + 0.13) * ctx.sampleRate) { const s = waiting.shift(); deliver({ ...s, ...PE.noteWindows(ring, s.time, ctx.sampleRate) }); }
            };
          }
          source.connect(ear.node);
          ear.node.connect(sink);
          return ear;
        }
        async function prPickListen() {
          const keep = pr.pick;
          const state = { expected: pr.pickExpected || [], clicks: pr.pickClicks || [], heard: [], graded: [], past: keep ? [...keep.past, ...(keep.graded || [])].slice(-200) : [], clickLevel: keep ? keep.clickLevel : 0, countIn: pr.schedule.countInDuration || 0, step: pr.schedule.step || 0.5, ear: keep?.ear || null, timer: null, row: 0, moves: keep ? keep.moves : 0, note: keep ? keep.note : '', barsDone: new Set(), countErrs: [], clickWins: keep ? keep.clickWins : [], clickFluxes: keep ? keep.clickFluxes : [], runDelay: keep ? keep.runDelay : null, tempo: pr.schedule.tempo || prTempo(), segments: keep ? [...keep.segments, { tempo: keep.tempo, notes: keep.graded || [], result: keep.result, heard: keep.heard || [] }].filter((g) => g.notes.length) : [] };   // 5.22.2: segments: earlier tempos, for the report
          if (keep) { clearInterval(keep.timer); keep.ear = null; }
          pr.pick = state;
          prDrawPick(state);
          if (!state.ear) {
            try { state.ear = await prNoteEar(); }
            catch (error) {
              if (pr.pick === state) pr.pick = null;
              $p('prRhythm').hidden = false;
              $p('prRhythm').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}).`;
              return;
            }
            if (pr.pick !== state) { prStrokeEarStop(state.ear); return; }
          }
          const delay = (prDelay()?.ms || 0) / 1000;
          const tuning = pr.ex?.tuning || prTuning();
          const shift = prSoundShift();
          const half = state.step / 2;
          const clickLevel = $p('prPickClick').value;
          const listen = PE.listenFor(state.step);   // 5.69.0: 120 ms of each note, or 80 when the next one comes too soon
          state.ear.onStroke = (heard) => {
            if (pr.pick !== state || !player?.playing) return;
            const stroke = { ...heard, after: PE.shortWindow(heard.after, heard.rate, listen) };
            const raw = prSongTimeAt(stroke.perf);
            // 5.25.0: the count-in: the app's own click, as the microphone hears it. How late each is heard
            // is this run's own delay (the timing check is only a fallback), and its sound is learned, to be
            // taken out of the notes that fall on a click
            if (raw - delay < state.countIn - 0.1) {
              // 5.27.0: only a sound that is the click (its own pitch, not a string's), heard a likely
              // delay after it: a string touched in the count-in isn't the click, and mustn't be learned as it
              const c = state.clicks.find((t) => t < state.countIn && raw - t > -0.08 && raw - t < 0.35);
              if (c === undefined) return;
              const like = stroke.after ? PE.clickLike({ before: stroke.before, after: stroke.after, sampleRate: stroke.rate, midis: PE.stringNotes(tuning, shift) }) : 3;
              if (like < 2) { state.countOthers = (state.countOthers || 0) + 1; return; }
              state.countErrs.push(raw - c);
              state.clickLevel = Math.max(state.clickLevel, stroke.peak);
              if (stroke.after) { state.clickWins = [...state.clickWins, heard.after].slice(-4); state.clickFluxes = [...state.clickFluxes, stroke.flux || 0].slice(-4); }
              const run = PE.delayFromCountIn(state.countErrs);
              if (run !== null) state.runDelay = run;
              return;
            }
            const time = raw - (state.runDelay ?? delay);
            // the note it's nearest, within half a note: none is the app's own round (Hear it, then you)
            let due = null;
            for (const n of state.expected) if (Math.abs(n.time - time) < half && (!due || Math.abs(n.time - time) < Math.abs(due.time - time))) due = n;
            if (!due) return;
            // a click on this sound, or inside the stretch after it that the string check listens to
            const learned = state.clickWins.length > 0;
            const onClick = learned && state.clicks.some((c) => c >= state.countIn && Math.abs(c - time) < 0.035);
            const inWindow = learned && state.clicks.some((c) => c >= state.countIn && c - time > -0.035 && c - time < listen + 0.01);
            const click = inWindow ? { windows: state.clickWins.map((w) => PE.shortWindow(w, stroke.rate, listen)), sampleRate: stroke.rate } : null;
            let which = PE.whichString({ before: stroke.before, after: stroke.after, sampleRate: stroke.rate, note: due, tuning, shift, click, nearFrets: prFretSlips() });
            // 5.32.0: a pinch sounds two strings at once: the other one heard is right too
            if (which.verdict === 'wrong' && (due.with || []).includes(which.string)) which = { ...which, verdict: 'right', string: due.string };
            // on a click with nothing left once the click's own sound is taken out: the click, not you
            if (onClick && which.string === null) { state.ignoredClicks = (state.ignoredClicks || 0) + 1; return; }
            // 5.27.0: near a click (the microphone hears a click up to ~100 ms either way) and sounding like
            // one: its own pitch grew far more than any string's note. The click, not you
            const nearClick = clickLevel !== 'off' && state.clicks.some((c) => c >= state.countIn && Math.abs(c - time) < 0.1);
            if (nearClick && stroke.after) {
              const like = PE.clickLike({ before: stroke.before, after: stroke.after, sampleRate: stroke.rate, midis: PE.candidates(due, tuning, shift).filter(Boolean).map((c) => c.midi) });
              if (like >= 2.5) { state.ignoredClicks = (state.ignoredClicks || 0) + 1; state.clickBySound = (state.clickBySound || 0) + 1; return; }
            }
            if (!learned && state.clickLevel && stroke.peak < state.clickLevel * 1.5 && which.clarity < 2 && state.clicks.some((c) => Math.abs(c - time) < 0.04)) return;
            const clickFlux = onClick ? [...state.clickFluxes].sort((a, b) => a - b)[Math.floor(state.clickFluxes.length / 2)] || 0 : 0;
            const flux = Math.max((stroke.flux || 0) - clickFlux, (stroke.flux || 0) * 0.25);   // a note on a click counts as the note, not the click
            state.heard.push({ time, peak: stroke.peak, flux, onClick, forIndex: due.index, pick: which.verdict, heardString: which.string, ...(Number.isFinite(which.fret) ? { heardFret: which.fret } : {}), top: Math.max(0, ...which.scores), scores: which.scores.map((x) => Math.round(x * 1e5) / 1e5) });
          };
          state.timer = setInterval(() => prPickGrade(state), 250);
          if (state.ear.picture) prPictureFeed(() => pr.pick === state, state, PSIM.pickHeard(state.expected, { strings: tuning.length }));   // 5.48.0
        }
        function prPickGrade(state, { done = false } = {}) {
          if (!player?.playing && !done) return;
          if (player?.playing) state.lastTime = prSongTimeAt(performance.now());
          // at the end: the notes due up to where it stopped (Stop part way through doesn't count the rest as missed)
          const now = done ? (pr.userStopped ? (state.lastTime ?? -Infinity) : Infinity) : state.lastTime;
          // 5.22.1: by order and spacing: each note takes the strongest sound within half a note of it
          const result = PE.gradePicking({ expected: state.expected, heard: state.heard, now, step: state.step });
          state.graded = result.notes;
          state.result = result;
          // a bar is done when the next one has begun: clean bars in a row move the tempo
          const band = (Number($p('prBand').value) || 60) / 1000;
          const need = Number($p('prInRow').value);
          const bars = [...new Set(state.expected.map((n) => n.bar))];
          for (const b of bars) {
            if (state.barsDone.has(b)) continue;
            if (!result.bars[b]?.done) break;   // its last note isn't half a note behind yet
            state.barsDone.add(b);
            const row = PE.barsInRow(state.row, PE.cleanBar(state.graded.filter((n) => n.bar === b), band), need || 5);
            state.row = row.count;
            if (row.done && !done) prPickInRow(state, need);
          }
          prDrawPick(state, { done });
          prPickSay(state);
          prTabHeard();
        }
        /** 5.26.0: what the microphone did, for the report: to tell the app's faults from the player's */
        function prPickDiag(state) {
          const mid = (xs) => { const a = xs.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
          const r = (x, d = 1) => (x === null ? '–' : x.toFixed(d));
          const lines = [];
          lines.push(`Count-in clicks heard at (raw, ms after each played): ${(state.countErrs || []).map((e) => Math.round(e * 1000)).join(', ') || 'none heard'}`);
          lines.push(`Click strength (flux), middle of the count-in: ${r(mid(state.clickFluxes || []))} · your notes, middle: ${r(mid((state.heard || []).map((h) => h.flux)))}`);
          const used = (state.graded || []).filter((n) => n.result === 'hit').length;
          lines.push(`Sounds heard in your rounds: ${(state.heard || []).length} · used as notes: ${used} · clicks taken out and ignored: ${state.ignoredClicks || 0} · on a click, kept as a note: ${(state.heard || []).filter((h) => h.onClick).length}`);
          lines.push(`Told apart by sound (5.27): clicks recognised by their own pitch: ${state.clickBySound || 0} · count-in sounds that weren't the click (left out): ${state.countOthers || 0}`);
          lines.push(`Listening: ${state.ear?.node ? 'AudioWorklet' : 'ScriptProcessor'} · sample rate ${state.ear?.ctx?.sampleRate || '?'} Hz · notes ${Math.round(state.step * 1000)} ms apart`);
          return lines;
        }
        /** 5.22.2: the run as plain text (src/pick-ear.js pickReport) */
        function prPickReport(state) {
          const inst = window.ukemusic.instrument(prInstrument());
          const delay = prDelay();
          const kind = $p('prNotesKind').value;
          const sound = $p('prSound');
          const head = {
            exercise: pr.exDef?.title || 'Picking',
            instrument: inst.label || inst.name || prInstrument(),
            tuning: (pr.ex?.names || []).join(' '),
            tempo: state.tempo,
            perBeat: Number($p('prPerBeat').value),
            chords: kind === 'picking' ? $p('prPickChords').value : '',
            delayMs: delay ? delay.ms : null,
            runDelayMs: Number.isFinite(state.runDelay) ? Math.round(state.runDelay * 1000) : null,
            version: window.ukemusic.appVersion || '',
            diag: prPickDiag(state),
            clickLearned: state.clickWins?.length || 0,
            clickLevel: $p('prPickClick').options[$p('prPickClick').selectedIndex]?.text || '',
            delayDate: delay?.date || '',
            sound: sound.options[sound.selectedIndex]?.text || sound.value,
            notesToo: $p('prHeadphones').checked,
            bandMs: Number($p('prBand').value) || 60,
            when: new Date().toLocaleString()
          };
          return PE.pickReport({ head, segments: [...state.segments, { tempo: state.tempo, notes: state.graded || [], result: state.result, heard: state.heard || [] }].filter((g) => g.notes.length), names: pr.ex?.names || null });
        }
        async function prCopyPickReport(button) {
          const text = pr.pickReportText;
          if (!text) return;
          try { await navigator.clipboard.writeText(text); button.textContent = 'Copied: paste it anywhere, or into an AI chat'; }
          catch (_e) { button.textContent = 'Couldn’t copy here'; }
        }
        /** Clean bars in a row: recorded as a clean round, and the tempo up and partly back (60, 64, 62, 66…) */
        function prPickInRow(state, need) {
          const tempo = prTempo();
          if (pr.progress) {
            const result = PP.logClean(pr.progress, pr.exId, { date: todayKey(), time: prNowTime(), tempo, context: prContext(), settings: prCaptureSettings(), instrument: prInstrument() });
            pr.progress = result.data;
            prSaveProgress();
          }
          if (!need || $p('prSpeedUp').value !== 'clean') { state.note = `${need || 5} clean bars in a row at ${tempo} bpm: recorded.`; return; }   // 5.40.0: Speed up When it's clean moves it; After each round already does
          state.moves += 1;
          const next = T.tempoStep(tempo, state.moves);
          state.note = `${need} clean bars in a row at ${tempo} bpm. ${next > tempo ? 'Up' : 'Back a little'} to ${next}.`;
          $p('prTempo').value = String(next);
          setTimeout(() => { if (pr.pick === state) prChanged(); }, 0);
        }
        /** 5.31.0 (Mark: no long lead-in): a delay the count-in measured is kept on this device, so a later
         * run without a count-in, or Changes on the beat, needs no timing check */
        function prKeepRunDelay(state) {
          if (!state || !Number.isFinite(state.runDelay)) return;
          const agree = (state.countErrs || []).filter((e) => Math.abs(e - state.runDelay) <= 0.03).length;
          if (agree >= 3) prDelaySave({ ms: Math.round(state.runDelay * 1000), date: todayKey(), how: 'count-in' });
        }
        function prPickStop({ done = true } = {}) {
          const state = pr.pick;
          if (!state) return;
          prKeepRunDelay(state);
          clearInterval(state.timer);
          if (done) prPickGrade(state, { done: true });
          pr.pick = null;
          prStrokeEarStop(state.ear);
          if (!done) $p('prRhythm').hidden = true;
        }
        /** The last two bars of notes, by string: heard, missed or the wrong string; the timing lane; clean in a row */
        function prDrawPick(state, { done = false } = {}) {
          const box = $p('prRhythm');
          box.hidden = false;
          const graded = state.graded || [];
          const names = pr.ex?.names || null;
          const name = (s) => (names && names[s]) || String(s + 1);
          if (!graded.length && !done) { box.innerHTML = `<span class="pr-heard-title">${state.clickLevel ? 'Listening (it heard the click, and leaves it out)' : 'Listening: pick along after the count-in'}</span>`; return; }
          const bars = [...new Set(state.expected.map((n) => n.bar))].filter((b) => graded.some((n) => n.bar === b)).slice(-2);
          const rows = bars.map((b) => {
            const cells = state.expected.filter((n) => n.bar === b).map((a) => {
              const g = graded.find((n) => n.index === a.index);
              const cls = !g ? 'pending' : g.result !== 'hit' ? g.result : g.pick === 'wrong' ? 'wrongstring' : 'hit';
              const tips = [];
              const even = g?.even ?? g?.error;   // 5.22.1: against the bar's own beat
              if (g?.result === 'hit') tips.push(Math.abs(even) < 0.025 ? 'even' : `${Math.round(Math.abs(even) * 1000)} ms ${even < 0 ? 'early' : 'late'}`);
              if (g?.pick === 'wrong') tips.push(Number.isFinite(g.heardFret) && g.heardString === a.string ? `heard fret ${g.heardFret}: a fret out` : `heard the ${name(g.heardString)} string`);
              if (g?.result === 'missed') tips.push('missed');
              return `<i class="${cls}" title="${escapeHtmlText(`${name(a.string)} string${a.fret ? `, fret ${a.fret}` : ''}`)}${tips.length ? `: ${escapeHtmlText(tips.join(', '))}` : ''}">${escapeHtmlText(g?.pick === 'wrong' ? `${name(g.heardString)}${Number.isFinite(g.heardFret) && g.heardString === a.string ? g.heardFret : ''}` : name(a.string))}</i>`;
            });
            return `<div class="pr-rhythm-bar pr-pick-bar">${cells.join('')}</div>`;
          });
          const all = [...state.past, ...graded];
          const band = (Number($p('prBand').value) || 60) / 1000;
          const title = done ? PE.pickSummary(graded, { names, band }) : `Hearing your picking: ${state.result?.onNotes || 0} of ${graded.length} notes`;
          let html = `<span class="pr-heard-title">${escapeHtmlText(title)}</span>${rows.join('')}`;
          const place = (e) => 50 + Math.max(-1, Math.min(1, e / 0.25)) * 46;
          const hits = graded.filter((n) => n.result === 'hit');
          const even = (n) => n.even ?? n.error;
          const clean = (n) => Math.abs(even(n)) <= band && n.pick !== 'wrong';
          // 5.22.1: how even, against the bar's own beat (the click's place is only a hint)
          html += `<div class="pr-lane" role="img" aria-label="Your last notes against your own beat: left of the middle is early, right is late"><span class="pr-lane-band" style="left:${place(-band)}%;right:${100 - place(band)}%"></span><span class="pr-lane-mid"></span>${hits.slice(-8).map((n, i, arr) => `<i class="${clean(n) ? 'clean' : 'miss'}${i === arr.length - 1 ? ' last' : ''}" style="left:${place(even(n))}%"></i>`).join('')}<b class="early">early</b><b class="late">late</b></div>`;
          const heardLine = done && state.result ? PE.soundsLine(state.result) : null;   // 5.22.1: missed: nothing heard there, or only something faint
          if (heardLine) html += `<p class="pr-lane-last">${escapeHtmlText(heardLine)}</p>`;
          const need = Number($p('prInRow').value) || 5;
          html += `<p class="pr-inrow" aria-label="${state.row} of ${need} clean bars in a row">Clean bars in a row: <span>${'●'.repeat(state.row)}${'○'.repeat(Math.max(0, need - state.row))}</span> at ${prTempo()} bpm</p>`;
          const tip = state.note || PE.pickAdvice(all.slice(-64), { names });
          if (tip) html += `<p class="pr-lane-tip">${escapeHtmlText(tip)}</p>`;
          // 5.22.2: the whole run as text, to keep or to paste into an AI chat
          if (done && graded.length) {
            pr.pickReportText = prPickReport(state);
            html += `<p class="pr-lane-tip"><button type="button" class="link-button" data-copy-report>Copy a detailed report</button></p>`;
          }
          box.innerHTML = html;
          if (done) state.past = all.slice(-200);
        }

        // ── 5.4: the strum-along check: how late this device hears, kept on this device only ──
        // (speakers or headphones, Bluetooth, the microphone: a PC tens of ms, Bluetooth 200 or more)
        // 5.17: kept under the app's own name (ukemusic's web player shares the website's storage)
        const DELAY_KEY = (window.ukemusic?.project?.appId || 'chordmusic') + '.micDelay';
        function prDelay() {
          try { const d = JSON.parse(localStorage.getItem(DELAY_KEY) ?? localStorage.getItem('ukemusic.micDelay') ?? 'null'); return d && Number.isFinite(d.ms) ? d : null; } catch (_e) { return null; }
        }
        function prDelaySave(d) { try { localStorage.setItem(DELAY_KEY, JSON.stringify(d)); } catch (_e) { /* asked again next time */ } }
        /** A moment (performance.now) as a time in the music, as it was heard: the output's own clock where there is one */
        // ── 5.48.0: picture mode, for the website's pictures only (tools/site-pictures.js) ──
        // Off unless a picture script calls window.ukemusicPracticePicture(). Then nothing listens: a
        // made-up player (src/practice-picture.js) is fed, as the music plays, into the same marking and
        // drawing the microphone uses, so a picture shows the marks as they look. Never on for a player.
        function prPictureEar() {
          return { stream: { getTracks: () => [] }, ctx: { close: () => Promise.resolve() }, node: null, onStroke: null, onChord: null, listenFor: null, timers: new Set(), picture: true };
        }
        // as long as a microphone takes to open, so the music has started, as it has for a real one
        const prPictureWait = () => new Promise((resolve) => { setTimeout(resolve, 400); });
        /** a moment in the music (s) as a performance.now() time */
        function prPerfAt(songTime) { const now = performance.now(); return now - (prSongTimeAt(now) - songTime) * 1000; }
        /** strokes or notes, each handed over once the music reaches it */
        function prPictureFeed(alive, state, list) {
          state.runDelay = 0;
          let i = 0;
          const timer = setInterval(() => {
            if (!alive()) { clearInterval(timer); return; }
            if (!player?.playing) return;
            const now = prSongTimeAt(performance.now()) - 0.03;
            while (i < list.length && list[i].time <= now) { state.heard.push(list[i]); i += 1; }
          }, 50);
        }
        /** a strum at each moment perfAt(k) gives, as the chord listener would report it */
        function prPictureChords(ear, alive, perfAt, { from, to, offset = 0 }) {
          let k = 0;
          const timer = setInterval(() => {
            if (!alive() || pr.ear !== ear) { clearInterval(timer); return; }
            while (perfAt(k) <= performance.now()) {
              const s = PSIM.chordStrum(k + offset, { from, to });
              const name = s.name === null ? null : ear.listenFor?.[s.name === from ? 0 : 1] ?? s.name;
              ear.onChord?.({ name, guess: null, next: null, score: 0.9, notes: [], at: perfAt(k) + s.error * 1000, mags: null, picture: true });
              k += 1;
            }
          }, 50);
        }
        window.ukemusicPracticePicture = (on = true) => {
          pr.picture = Boolean(on);
          if (pr.picture && !prDelay()) prDelaySave({ ms: 60, spread: 4, how: 'picture' });
          return pr.picture;
        };
        function prSongTimeAt(perfMs) {
          try {
            const ts = player?.ctx?.getOutputTimestamp?.();
            if (ts && ts.performanceTime > 0 && ts.contextTime > 0) return ts.contextTime + (perfMs - ts.performanceTime) / 1000 - player.startTime;
          } catch (_e) { /* below */ }
          return player.position() - (performance.now() - perfMs) / 1000;
        }
        function prDelayShow(open) {
          clearTimeout(pr.delayResume);
          if (!open) prDelayCancel();
          const inSetup = pr.view === 'home';
          const panel = $p('prDelayCheck');
          const home = $p('prDelayHome');
          if (open && inSetup) home.append(panel);
          else if (panel.parentElement === home) $p('prDelayExercise').append(panel);
          panel.hidden = !open;
          $p('prSetupTiming').setAttribute('aria-expanded', String(open && inSetup));
          $p('prDelaySkip').textContent = inSetup ? 'Close timing check' : 'Not now';
          if (open) {
            $p('prDelayStatus').textContent = prDelay() ? `Now: ${prDelay().ms} ms late, measured ${prDelay().date || 'before'}.` : '';
            $p('prDelayStart').disabled = false;
            $p('prDelayStart').textContent = '▶ Start the check';
            $p('prDelayAlong').hidden = false;   // 5.23.0: always there, for headphones
            $p('prDelayAlongHow').hidden = true;
            $p('prDelayViz').hidden = true;   // 5.28.0: drawn from Start
            if (inSetup) $p('prDelayCheck').scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });   // 5.25.0: over an exercise it's a sheet: scrolling moved the stage
          }
        }
        function prDelayCancel() {
          const c = pr.delayCheck;
          if (!c) return;
          c.cancelled = true;
          pr.delayCheck = null;
          player?.stop();
          prEarStop();
        }
        // 5.23.0: the app times its own clicks through the speaker and microphone first (nothing to play, so
        // nobody's reaction is measured); playing along (a chuck on each silent beat 1) is for headphones
        async function prDelayStart({ along = false } = {}) {
          if (!player || pr.delayCheck) return;
          if (player.playing) { pr.userStopped = true; player.stop(); }
          prBeatEarStop();
          const tempo = along ? 96 : 120, beats = 4, bars = along ? 8 : 2;   // 5.31.0 (Mark: no long lead-in): 8 clicks in 4 seconds, was 12 in 7   // along: two bars to get ready, then six chucks
          const beatLen = 60 / tempo;
          const barLen = beats * beatLen;
          const schedule = PL.metronomeSchedule({ tempo, beats, bars, accent: along });
          if (along) schedule.events = schedule.events.filter((e) => !(e.accent && e.barIndex >= 2));   // beat 1 is yours after two bars
          const check = { errors: [], slots: new Set(), cancelled: false, along };
          pr.delayCheck = check;
          $p('prDelayStart').disabled = true;
          $p('prDelayAlong').hidden = true;
          $p('prDelayAlongHow').hidden = !along;
          $p('prDelayStatus').textContent = 'Asking for the microphone…';
          let ear;
          try { ear = await prEarStart({ listenFor: CE.TEST_CHORDS }); }
          catch (error) {
            if (pr.delayCheck !== check) return;
            pr.delayCheck = null;
            $p('prDelayStart').disabled = false;
            $p('prDelayStatus').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}).`;
            return;
          }
          if (check.cancelled) { if (pr.ear === ear) prEarStop(); return; }
          const total = along ? bars - 2 : beats * bars;
          prDelayViz(check, { total, unit: along ? barLen : beatLen, along });
          $p('prDelayStatus').textContent = along
            ? 'Get ready: two bars of clicks, then chuck on each silent beat 1.'
            : `Listening to the app’s own clicks: keep quiet for ${Math.ceil(bars * barLen)} seconds.`;
          ear.onStrum = (_n, at) => {
            if (pr.delayCheck !== check || !player?.playing) return;
            const pos = prSongTimeAt(at);
            const got = T.delayCheckSound(pos, { unit: along ? barLen : beatLen, total, along });
            if (!got || check.slots.has(got.slot)) return;   // the clicks, or a second sound
            const { slot, error } = got;
            check.slots.add(slot);
            check.errors.push(error);
            prDelayMark(check, slot, error);
            $p('prDelayStatus').textContent = along ? `Heard ${check.errors.length} of 6.` : `Heard ${check.errors.length} of ${total} clicks.`;
          };
          prSound();
          if (!along) player.setVolume(Math.max(0.9, Number($p('prVolume').value) / 100));   // loud enough to hear itself
          await player.play(schedule, { onEnd: () => prDelayDone(check) });
        }
        // ── 5.28.0 (Mark: "not very visual"): the timing check, drawn: a dot a click (lit as it plays, green
        // when heard), the microphone's level, and a lane from 0 to 400 ms with a tick where each was heard ──
        const DELAY_LANE = { from: -100, to: 400 };
        const laneAt = (ms) => `${Math.max(0, Math.min(100, ((ms - DELAY_LANE.from) / (DELAY_LANE.to - DELAY_LANE.from)) * 100)).toFixed(1)}%`;
        function prDelayViz(check, { total, unit, along }) {
          const viz = $p('prDelayViz');
          viz.hidden = false;
          $p('prDelayDots').replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
          $p('prDelayTicks').replaceChildren();
          $p('prDelayLine').hidden = true;
          $p('prDelayResult').textContent = '';
          $p('prDelayBeat').hidden = !along;
          viz.dataset.state = 'running';
          clearInterval(pr.delayVizTimer);
          pr.delayVizTimer = setInterval(() => {
            if (pr.delayCheck !== check) { clearInterval(pr.delayVizTimer); $p('prDelayMeter').style.width = '0%'; return; }
            // the microphone's level: a bar that jumps with sound (nothing moving: it hears nothing)
            const level = pr.ear?.level || 0;
            $p('prDelayMeter').style.width = `${Math.min(100, Math.round(Math.sqrt(level / 0.3) * 100))}%`;
            if (!player?.playing) return;
            const pos = prSongTimeAt(performance.now());
            const ready = along ? 2 : 0;
            const slot = Math.floor(pos / unit) - ready;
            [...$p('prDelayDots').children].forEach((d, k) => d.classList.toggle('now', k === slot));
            if (along) {
              const beat = $p('prDelayBeat');
              const inBar = pos / unit - Math.floor(pos / unit);
              const yours = slot >= 0 && slot < total;
              beat.textContent = slot < 0 ? `Get ready… ${-slot}` : yours ? 'Chuck now' : 'Done';
              beat.classList.toggle('flash', yours && inBar < 0.18);
            }
          }, 40);
        }
        function prDelayMark(check, slot, error) {
          const dot = $p('prDelayDots').children[slot];
          if (dot) dot.classList.add('heard');
          const tick = document.createElement('i');
          tick.style.left = laneAt(error * 1000);
          tick.title = `${Math.round(error * 1000)} ms`;
          $p('prDelayTicks').append(tick);
        }
        /** The result on the lane: the line at the delay, and whether the ticks agree */
        function prDelayVizDone(result) {
          clearInterval(pr.delayVizTimer);
          $p('prDelayMeter').style.width = '0%';
          $p('prDelayBeat').hidden = true;
          const viz = $p('prDelayViz');
          if (!result) { viz.dataset.state = 'failed'; return; }
          const ms = Math.round(result.delay * 1000);
          const line = $p('prDelayLine');
          line.hidden = false;
          line.style.left = laneAt(ms);
          const steady = result.spread <= 0.04;
          viz.dataset.state = steady ? 'good' : 'spread';
          $p('prDelayResult').textContent = steady
            ? `This device hears ${ms} ms late. The ticks are close together: a solid result.`
            : `About ${ms} ms late, but the ticks are spread out (±${Math.round(result.spread * 1000)} ms). Turn the sound up or move nearer, and try again.`;
        }
        function prDelayDone(check) {
          if (check.cancelled || pr.delayCheck !== check) return;
          pr.delayCheck = null;
          prEarStop();
          prSound();
          const result = T.delayFromStrums(check.errors, { min: 5 });
          prDelayVizDone(result);
          $p('prDelayStart').disabled = false;
          if (!result) {
            if (check.along) {
              $p('prDelayStart').textContent = '▶ Try again';
              $p('prDelayStatus').textContent = check.errors.length < 5
                ? `Heard ${check.errors.length} of 6 chucks: not enough. Chuck a little louder, nearer the microphone, and try again.`
                : 'The chucks were too far apart to agree. Try again, chucking with the beat you feel from the clicks.';
            } else {
              $p('prDelayStart').textContent = '▶ Try again';
              $p('prDelayAlong').hidden = false;
              $p('prDelayStatus').textContent = check.errors.length < 5
                ? `The microphone heard ${check.errors.length} of the 8 clicks. Turn the sound up and try again, or, with headphones on, play along instead.`
                : 'The clicks came back at different times (a noisy room?). Try again in a quiet moment, or play along instead.';
            }
            return;
          }
          const ms = Math.round(result.delay * 1000);
          prDelaySave({ ms, spread: Math.round(result.spread * 1000), date: todayKey(), how: check.along ? 'along' : 'clicks' });
          $p('prDelayStatus').textContent = `Timing saved on this device${check.along ? ' (from your chucks)' : ' (timed from its own clicks)'}.`;   // 5.28.0: the result itself is on the lane
          $p('prDelayStart').textContent = '▶ Check again';
          // a spread-out result stays open, to try again; a solid one goes on to the exercise once it's been seen
          if (pr.view === 'player' && result.spread <= 0.04) pr.delayResume = setTimeout(() => { prDelayShow(false); if (pr.view === 'player' && prNeedsTiming()) prStart(); }, 2500);
        }
        // ── 5.1: Test the chord listener (the foot of the home screen) ──
        // Each strum, listed with the chord heard: to see whether the microphone hears your chords
        function prEarTestShow(open) {
          $p('prEarTest').hidden = !open;
          for (const id of ['prSetupMic', 'prEarTestButton']) $p(id).setAttribute('aria-expanded', String(open));
          if (!open && $p('prDelayCheck').parentElement === $p('prDelayHome')) prDelayShow(false);
          if (open) { $p('prEarTest').scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); $p('prEarTestStart').focus(); } else prEarTestStop();
        }
        async function prEarTestStart() {
          if (pr.oneMinute?.running || pr.earTestRequest) return;
          if ($p('prDelayCheck').parentElement === $p('prDelayHome')) prDelayShow(false);
          const shift = prSoundShift();
          const typed = $p('prEarTestChords').value.split(/[\s,]+/).filter((c) => CE.isKnownChord(c));
          const listenFor = typed.length ? typed.map((c) => CE.shiftChord(c, shift)) : CE.TEST_CHORDS;
          $p('prEarTestNote').textContent = 'Asking for the microphone…';
          const request = {};
          pr.earTestRequest = request;
          $p('prEarTestStart').disabled = true;
          let ear;
          try { ear = await prEarStart({ listenFor }); }
          catch (error) {
            if (pr.earTestRequest !== request) return;
            pr.earTestRequest = null;
            $p('prEarTestStart').disabled = false;
            $p('prEarTestNote').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}).`;
            return;
          }
          if (pr.earTestRequest !== request) { if (pr.ear === ear) prEarStop(); return; }
          pr.earTestRequest = null;
          pr.earTest = ear;
          pr.earTestCount = pr.earTestCount || 0;
          $p('prEarTestStart').disabled = true;
          $p('prEarTestStop').disabled = false;
          $p('prEarTestChords').disabled = true;
          $p('prEarTestNote').textContent = `Listening for ${typed.length ? typed.join(', ') : 'any major, minor or 7th chord'}${shift ? ' (your ukulele shapes, as they sound on a baritone)' : ''}. Strum.`;
          ear.onChord = (heard) => {
            if (pr.earTest !== ear) return;
            const shown = (name) => (name ? CE.shiftChord(name, -shift) : null);
            const name = shown(heard.name);
            pr.earTestCount += 1;
            const pct = `${Math.round(heard.score * 100)}%`;
            practiceEl.querySelector('.pr-ear-chord').textContent = name || '?';
            $p('prEarTestNote').textContent = name ? `match ${pct}` : `not sure: maybe ${shown(heard.guess) || '?'}`;
            const li = document.createElement('li');
            li.value = pr.earTestCount;
            li.className = name ? 'sure' : 'unsure';
            // which strings rang, against the shape of the chord heard (or nearly heard) on your instrument
            const meant = name || shown(heard.guess);
            const shape = meant ? prShapeNotes(meant, shift) : null;
            const check = shape ? CE.checkStrum(heard.mags, heard.rate, shape.notes, heard.name || heard.guess, heard.chroma) : null;
            const strings = CE.stringNames(prTuning(), shift);
            const problems = check ? [...check.quiet.map((i) => `${strings[i]} string quiet`), ...check.extra.map((n) => `extra ${n}`)] : [];
            li.innerHTML = `<b>${escapeHtmlText(meant || '?')}</b> ${name ? `match ${pct}` : `not sure (${pct})`}${heard.next ? ` · next best ${escapeHtmlText(shown(heard.next))}` : ''} · notes heard: ${escapeHtmlText(heard.notes.join(' ') || 'none')}${check ? ` · ${problems.length ? escapeHtmlText(problems.join(', ')) : 'every string rang'}` : ''}`;
            const list = $p('prEarTestList');
            list.prepend(li);
            while (list.children.length > 60) list.lastChild.remove();
          };
        }
        function prEarTestStop() {
          if (!pr.earTest && !pr.earTestRequest) return;
          if (pr.earTestRequest || pr.ear === pr.earTest) prEarStop();
          pr.earTestRequest = null;
          pr.earTest = null;
          $p('prEarTestStart').disabled = false;
          $p('prEarTestStop').disabled = true;
          $p('prEarTestChords').disabled = false;
          $p('prEarTestNote').textContent = 'Stopped. Press Start listening to listen again.';
        }
        /** 5.4: Changes on the beat hears clean itself (the microphone on, this device's delay known): no button then */
        function prShowClean() {
          if (!pr.cleanHeard) return;
          // 5.35.0 (the UI checklist: one clear flow): strumming with the microphone is scored by it (the
          // count-in measures the delay), so no second way to mark a round
          const timed = Boolean(prDelay()) || (prRhythmMode() && $p('prCountIn').checked);
          $p('prClean').hidden = $p('prListen').checked && timed;
          prUpdateMobile();
        }
        function prListenSave() {
          if (!pr.progress) return;
          pr.progress.preferences = pr.progress.preferences || {};
          pr.progress.preferences.micListen = $p('prListen').checked;
          prSaveProgress();
        }
        // 5.53.0 (Mark's practice feedback: does the island strum hear the chords?): say what the microphone
        // hears here. Only Changes on the beat and One-minute changes check the chord; strumming and the
        // other chord exercises hear each stroke and its timing.
        const LISTEN_CHORDS = 'The microphone hears which chord you strum: it counts your changes and says whether each strum was in time';
        const LISTEN_STROKES = 'The microphone hears each strum and whether it was in time. It doesn’t check which chord you play.';
        // 5.57.0: strumming checks the chord on beat 1 of each bar too
        const LISTEN_BARS = 'The microphone hears each strum and whether it was in time, and on beat 1 of each bar which chord you play.';
        function prListenTitle(e) {
          const row = practiceEl.querySelector('.pr-listen-row');
          if (row) row.title = e.id === 'change-beat' || e.mode === 'oneminute' ? LISTEN_CHORDS : STRUM4.includes(e.mode) ? LISTEN_BARS : LISTEN_STROKES;
        }
        function prListenShow() {
          const on = $p('prListen').checked;
          $p('prCount').hidden = pr.mode !== 'oneminute' || on;
        }
        // 5.1: a change is counted when the chord heard is the other one of the pair (strumming C, C, C counts none)
        const prHeardChanges = (om) => CE.countChanges(om.heard, om.from, om.to);
        const prOneMinuteText = (om) => {
          if (!om.ear) return `${om.count} change${om.count === 1 ? '' : 's'}${om.count ? '' : ' (count in your head)'}`;
          const n = om.heard.length;
          const changes = prHeardChanges(om);
          const last = n ? ` · heard ${om.heard[n - 1] ?? '?'}` : '';
          return `${changes} change${changes === 1 ? '' : 's'} (${n} strum${n === 1 ? '' : 's'})${last}`;
        };
        async function prOneMinuteStart() {
          const ex = prExercise();
          prCancelAttempt();
          $p('prHeard').hidden = true; $p('prAdvice').hidden = true;
          if (!window.ukemusic.chordDefinition(prLibrary(), ex.to)) {
            prTips(ex);
            return;
          }
          pr.ex = ex;
          prSaveSettings(); pr.progress = PP.markStarted(pr.progress, pr.exId); prSaveProgress();
          const token = {};
          pr.oneMinuteToken = token;
          let ear = null;
          if ($p('prListen').checked) {
            $p('prBigSub').textContent = 'Asking for the microphone…';
            const shift = prSoundShift();
            try { ear = await prEarStart({ listenFor: [CE.shiftChord(ex.from, shift), CE.shiftChord(ex.to, shift)] }); }
            catch (error) {
              $p('prWhere').textContent = `The microphone isn’t available (${String(error.message || error.name || error).slice(0, 90)}): count in your head instead.`;
            }
            if (pr.oneMinuteToken !== token || pr.view !== 'player') { prEarStop(); return; }
          }
          const lead = pr.leadMs ?? 3000; // the beeps before go
          pr.oneMinute = { exId: pr.exId, from: ex.from, to: ex.to, routine: pr.routine, step: pr.routine?.step, running: true, count: 0, ear, heard: [], checks: [], starts: performance.now() + lead, ends: performance.now() + lead + (pr.minuteMs || 60000), warned: false, label: `${ex.from}>${ex.to}${prFamily() === 'uke' ? '' : ` (${prFamily()})`}` };
          prSessionStart();
          $p('prStart').disabled = true;
          $p('prStop').disabled = false;
          $p('prCount').disabled = false;
          $p('prListen').disabled = true;
          $p('prStop').focus();
          if (ear) {
            // the chord each strum sounds like, by the names on the screen (your shapes, not how they sound)
            const names = { [ear.listenFor[0]]: ex.from, [ear.listenFor[1]]: ex.to };
            const shapes = Object.fromEntries([ex.from, ex.to].map((c) => [c, prShapeNotes(c)]).filter(([, v]) => v));
            pr.oneMinute.shapes = shapes;
            ear.onChord = (heard) => {
              const om = pr.oneMinute;
              if (!om?.running || om.ear !== ear || heard.at < om.starts) return;
              om.heard.push(heard.name ? names[heard.name] : null);
              // which strings rang, against the chord it was (or nearly was): for the advice at the end
              const meant = names[heard.name || heard.guess];
              if (meant && shapes[meant] && heard.mags) om.checks.push({ chord: meant, ...CE.checkStrum(heard.mags, heard.rate, shapes[meant].notes, heard.name || heard.guess, heard.chroma) });
              $p('prBigSub').textContent = prOneMinuteText(om);
              prDrawHeard(om);
            };
            prDrawHeard(pr.oneMinute);
            if (ear.picture) { const om = pr.oneMinute; prPictureChords(ear, () => pr.oneMinute === om && om.running, (k) => om.starts + 700 + k * 1600, { from: ex.from, to: ex.to }); }   // 5.48.0
          }
          if (lead > 0) prCue([[0, false], [lead / 3000, false], [2 * lead / 3000, false], [lead / 1000, true, 2.4]]);
          const tick = () => {
            const om = pr.oneMinute;
            if (!om || !om.running) return;
            const now = performance.now();
            if (now < om.starts) {
              $p('prBigMain').textContent = String(Math.ceil((om.starts - now) / 1000));
              $p('prBigSub').textContent = `Get your hand on ${om.from}…`;
              om.raf = requestAnimationFrame(tick);
              return;
            }
            const left = Math.max(0, om.ends - now);
            if (!om.warned && left <= 10000 && (pr.minuteMs || 60000) > 20000) { om.warned = true; prCue([[0, true, 1.4]]); }
            $p('prBigMain').textContent = fmtClock(Math.ceil(left / 1000));
            $p('prBigSub').textContent = prOneMinuteText(om);
            if (left <= 0) {
              prCue([[0, true, 2.4], [0.25, true, 2.4], [0.5, true, 2.4]]);
              prOneMinuteStop(true);
              return;
            }
            om.raf = requestAnimationFrame(tick);
          };
          tick();
        }
        // 5.1: the chords heard, as they come, beside the count (the last 24; all of them at the end)
        function prDrawHeard(om, { done = false } = {}) {
          const box = $p('prHeard');
          box.hidden = !om?.ear;
          if (box.hidden) return;
          const list = om.heard.slice(-8);   // 5.39.0 (the UI checklist: fixed sections): one row, the last 8, so the count beside it never moves; the title has the totals
          const title = om.heard.length ? `Heard: ${CE.heardSummary(om.heard)}` : (done ? 'It didn’t hear any strums: is the microphone near the instrument?' : 'Chords heard come here as you strum');
          box.innerHTML = `<span class="pr-heard-title">${escapeHtmlText(title)}</span>${list.map((h) => `<i class="${h === null ? 'unsure' : (h === om.from ? 'from' : 'to')}" title="${h === null ? 'Not sure which chord' : escapeHtmlText(h)}">${escapeHtmlText(h ?? '?')}</i>`).join('')}`;
        }
        // 5.1: after the minute: a string that was often quiet, or a note that shouldn't be there
        function prDrawAdvice(om) {
          const box = $p('prAdvice');
          const shapes = om.shapes || {};
          const tips = Object.keys(shapes).length ? CE.advice(om.checks, shapes, CE.stringNames(prTuning(), prSoundShift())) : [];
          const unsure = om.heard.filter((h) => h === null).length;
          const items = [];
          if (unsure >= 2) items.push(`${unsure} strum${unsure === 1 ? '' : 's'} didn’t sound clearly like ${om.from} or ${om.to}: often a muted or buzzing string, or a strum before the fingers landed.`);
          items.push(...tips);
          if (!items.length && om.checks.length >= 6) items.push('Every string rang on both chords. Well done!');
          box.hidden = !items.length;
          box.innerHTML = items.map((t, i) => `<li${!tips.length && !unsure && i === 0 ? ' class="good"' : ''}>${escapeHtmlText(t)}</li>`).join('');
        }
        function prOneMinuteCount() {
          const om = pr.oneMinute;
          if (!om || !om.running || performance.now() < om.starts) return;
          om.count += 1;
          $p('prBigSub').textContent = prOneMinuteText(om);
          const b = $p('prCount');
          b.classList.remove('bump');
          void b.offsetWidth;
          b.classList.add('bump');
        }
        function prOneMinuteStop(finished) {
          pr.oneMinuteToken = null;
          const om = pr.oneMinute;
          if (!om || !om.running) { prEarStop(); return; }
          om.running = false;
          cancelAnimationFrame(om.raf);
          const heard = om.ear ? prHeardChanges(om) : null;
          prEarStop();
          $p('prListen').disabled = false;
          if (!finished && player?.playing) player.stop(); // the beeps
          prSessionPause();
          if (!pr.routine) {
            pr.finishedSeconds = prSessionSeconds();
            prSessionEnd();
          }
          $p('prStart').disabled = false;
          $p('prStop').disabled = true;
          $p('prCount').disabled = true;
          if (finished) {
            pr.pendingScore = { exId: om.exId, label: om.label, from: om.from, to: om.to, routine: om.routine, step: om.step };
            $p('prBigMain').textContent = 'Done';
            $p('prBigSub').textContent = heard !== null
              ? `Heard ${heard} change${heard === 1 ? '' : 's'}. Take off any that weren’t clean, then save.`
              : 'How many clean changes? Enter them below and save.';
            // 5.1: what it heard, strum by strum, and what went wrong most often
            if (om.ear) { prDrawHeard(om, { done: true }); prDrawAdvice(om); }
            $p('prScoreTotal').value = String(heard !== null ? heard + om.count : om.count);
            $p('prScoreEntry').hidden = false;
            $p('prScoreTotal').focus();
          } else {
            $p('prBigSub').textContent = 'Stopped: not counted. Press Start for a full minute.';
          }
          prUpdateMobile();
        }
        function prSaveEnteredScore() {
          const attempt = pr.pendingScore;
          const raw = $p('prScoreTotal').value;
          const count = Number(raw);
          if (!attempt || raw === '' || !Number.isInteger(count) || count < 0 || count > 999) { $p('prSaveStatus').textContent = 'Enter a whole number from 0 to 999.'; return; }
          const best = PP.bestScore(pr.progress, attempt.exId, attempt.label);
          pr.progress = PP.logScore(pr.progress, attempt.exId, { date: todayKey(), time: prNowTime(), count, label: attempt.label, instrument: prInstrument() });
          prSaveProgress(); pr.pendingScore = null; $p('prScoreEntry').hidden = true;
          $p('prBigMain').textContent = String(count);
          $p('prBigSub').textContent = best === null ? 'Your first score for this pair' : 'Clean changes (earlier best ' + best + ')';
          prDrawScores(attempt);
          if (attempt.routine && pr.routine === attempt.routine && pr.routine.step === attempt.step) prRoutineNext();
        }
        function prDrawScores(ex) {
          const label = `${ex.from}>${ex.to}`;
          const scores = ((pr.progress?.exercises?.[pr.exId || 'one-minute']?.scores) || []).filter((s) => s.label === label).slice(-12);
          const holder = $p('prScores');
          if (!scores.length) {
            holder.replaceChildren();
            return;
          }
          const max = Math.max(...scores.map((s) => s.count), 1);
          holder.innerHTML = `<div class="pr-scores-title">Your scores, ${escapeHtmlText(ex.from)} → ${escapeHtmlText(ex.to)}</div><div class="pr-bars">${scores.map((s) => `<span title="${escapeHtmlText(s.date)}: ${s.count}" style="height:${Math.max(6, Math.round((s.count / max) * 60))}px"><b>${s.count}</b></span>`).join('')}</div>`;
        }

        function openPractice(exId = null) {
          if (player && player.playing) stopPlayback();
          prSetup();
          // 4.99.4: My strums may have changed since (the strum builder): list them again, keeping the choice
          { const sel = $p('prStrum'); const was = sel.value; prStrumOptions(sel, was, { extra: [...sel.options].filter((o) => !o.parentElement || o.parentElement === sel).filter((o) => !window.ukemusic.strums.some((x) => x.pattern === o.value) && !(window.ukeMyStrums ? window.ukeMyStrums() : []).some((m) => m.pattern === o.value)).map((o) => [o.value, o.textContent]) }); if ([...sel.options].some((o) => o.value === was)) sel.value = was; }
          prStrumOptionsB();
          if (!pr.progress) prLoadProgress(); // opened straight into an exercise (from a song): Start needs it (4.60)
          // 5.45.0: the instrument chosen on another device came with practice.json: the web player's Your instrument follows it
          const kept = pr.progress?.preferences?.instrument;
          if (prMainInstrument(kept) && window.ukemusicInstrumentChosen && window.ukemusicDefaultInstrument && prShapesOf(window.ukemusicDefaultInstrument()) !== kept) window.ukemusicInstrumentChosen(kept);
          prSyncInstrument();
          const tempo = Number(effectiveConfig()?.song?.tempo);
          if (!pr.opened && tempo) $p('prTempo').value = String(Math.max(50, Math.min(120, tempo)));
          pr.opened = true;
          // 4.94.2: already open (an exercise opened from My Practice's home, say): the page behind
          // stays as it is (taking it again would keep it inert after Close)
          const already = !practiceEl.hidden;
          if (!already) pr.returnFocus = document.activeElement;
          // 5.8.2: never a dialog (About, Settings, Learn, How it works…): one opened from here, or from
          // the menu, would show over My Practice but take no clicks or keys, and the app would look stuck
          if (!already) pr.inertElements = [...document.body.children].filter((el) => el !== practiceEl && el.tagName !== 'DIALOG' && !['SCRIPT','STYLE'].includes(el.tagName) && !el.contains(practiceEl)).map((el) => ({ el, inert: el.inert }));
          if (!already) for (const item of pr.inertElements) item.el.inert = true;
          practiceEl.hidden = false;
          practiceEl.focus();
          if (typeof exId === 'string' && PL.EXERCISES.some((e) => e.id === exId)) prOpen(exId);
          else prShowHome();
        }
        function closePractice() {
          prKeepAwake(false);
          prEarTestShow(false);
          prDelayShow(false);
          prSaveSettings();
          pr.songInstrument = null; // next time: your instrument again
          prCancelAttempt();
          if (player && player.playing) prStop();
          prSessionEnd();
          if (pr.planEditing) prSongEditDone();   // 5.8: an edit in progress is saved
          pr.routine = null;
          pr.fromSong = null;   // 5.3
          pr.openSong = null;
          $p('prRoutineBar').hidden = true;
          practiceEl.hidden = true;
          for (const item of pr.inertElements || []) item.el.inert = item.inert;
          if (pr.returnFocus?.isConnected) pr.returnFocus.focus();
        }
        window.ukemusicPractice = openPractice;
        window.ukemusicPracticeState = pr;   // for the tests
        pr.save = () => prSaveProgress();    // for the tests and the UI review
        document.getElementById('practiceButton')?.addEventListener('click', () => openPractice()); // 4.19: Practice is on the songs screen
        document.getElementById('libPractice').addEventListener('click', () => openPractice());
        // 5.4: practice from another device came in through Dropbox: show it, if the home is showing
        window.addEventListener('ukemusic-practice-synced', () => { if (!practiceEl.hidden && pr.view === 'home') prRenderHome(); });
        // 4.88: a page-turner pedal (it sends one of these keys) works like Space: Start and Stop, or +1 change
        const PEDAL_KEYS = ['PageDown', 'PageUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'];
        window.addEventListener('keydown', (event) => {
          if (practiceEl.hidden || document.querySelector('dialog[open]')) return;
          if (event.key === 'Tab') {
            const focusable = [...practiceEl.querySelectorAll('button, input, select, summary, [tabindex]')].filter((el) => !el.disabled && el.getClientRects().length);
            const first = focusable[0], last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === practiceEl)) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          } else if (event.key === 'Escape') {
            event.preventDefault();
            if (pr.view === 'player') {
              if (pr.routine) prRoutineEnd();
              else prShowHome();
            } else {
              closePractice();
            }
          } else if ((event.key === ' ' || event.code === 'Space' || (PEDAL_KEYS.includes(event.key) && !event.target.closest?.('#prControls'))) && pr.view === 'player' && !/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) {
            event.preventDefault();
            if (pr.mode === 'quiz') { if (pr.quiz?.list) { if (pr.quiz.tapped !== null) prQuizNext(); else prQuizPlay(pr.quiz.list[pr.quiz.k]); } else prQuizStart(); return; }   // 5.71.0: Space: hear it again, then Next
            if (pr.echo) { prEchoAgain(); return; }   // 5.70.0: Space or a pedal: Hear it again
            if (pr.step) { if (!pr.step.done) prStepAdvance(); return; }   // 5.55.0: Step by step: Space or a pedal is Next note
            if (pr.mode === 'oneminute') {
              if (pr.oneMinute && pr.oneMinute.running) prOneMinuteCount();
              else prOneMinuteStart();
              return;
            }
            if (player && player.playing) prStop();
            else prStart();
          }
        });
