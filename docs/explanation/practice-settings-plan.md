# Practice settings and instrument plan

Status: plan only, nothing built. Written 2026-12-10 after the review of main 5.42.0 (unreleased).

## Principle

Practice should pick up where the player left off. A setting follows the exercise and the instrument, not the way the exercise was opened.

## What the code does today

- Exercises tab: settings are saved per exercise, separately for uke and guitar.
- Today and song steps: they do not use the saved settings. A routine item uses its own settings, a song step uses the song plan's. Changes are not kept.
- Song page buttons (Shape drill, One-minute changes, To a beat) behave like the Exercises tab, so they overwrite saved settings with the song's chords and a default tempo. This is a bug.
- My setup (left-handed, headphones, click, how strict) and the mic switch are saved once for everything.
- Volume is never saved. Practice Instrument is forgotten when My Practice closes.
- Desktop practice uses the instrument of whichever song is open in the main window, even for Today and Exercises. The web switches to the player's instrument when My Practice opens from the song list.
- Song plans and routine items store no instrument.

## Settings rules

1. Last used wins from every entry point (Exercises, Today, song). A change made anywhere updates that exercise's saved set.
2. Saved sets are kept per instrument. Switching instrument loads that instrument's last-used set.
3. Song values (its chords, its tempo) are kept per song and never overwrite the exercise's saved set. Settings that are not about the song (notes a beat, Speed up, and so on) follow the exercise.
4. Routine items start from the exercise's last-used settings. Locked routine items are not needed (decided 2026-12-10).
   A routine can still hold the same exercise twice. Each item keeps its own chords (decided 2026-12-10); everything else follows the exercise's last-used settings.
5. Automatic tempo rises during a session are not saved. The tempo the player sets is saved, and each session starts from it.
6. My setup stays shared across exercises and instruments. Mic switch and timing check stay global.
7. Volume is not saved (decided 2026-12-10).
8. Adding an exercise to a routine stores the chords picked at the time with that item. Everything else follows rule 4.

## Instrument rules

1. One global instrument, the one being played now. Saved across restarts.
2. Today, Exercises and song steps all open on it. Desktop copies the web: open on the player's instrument unless started from a song.
3. A song can have its own instrument, set on purpose (for example baritone). It applies to that song's practice only and never changes the global instrument or exercise settings.
4. Practice history is tagged with the instrument.
5. Decided 2026-12-10, changed 2026-12-11 (5.59.0): the baritone keeps its own saved practice settings, as the guitar does; soprano, concert, tenor and low G share one set. (2026-12-10 had all ukes as one family, but a baritone visit then saved its G-family chords for the soprano.) Original note: Catch: the hardest chord change differs between soprano and baritone, so the exercises that pick a hardest switch must use the song's or player's actual tuning, not the saved family.
6. Decided 2026-12-10: the instrument choice should be saved across devices. Nothing syncs settings today (Dropbox holds songs and set lists only), so this needs a sync route first.

## UI (kept tight, no explanatory wording)

- One instrument selector at the top of My Practice and on the song list. It shows only the instrument name.
- A song override shows as the song's instrument name next to the title, with a way to change it. No sentence.
- Switching instrument stops the running exercise and loads that instrument's settings.
- Where a value comes from a song, show the value itself (for example the chord names and bpm) and nothing else.

## Reset

- Reset this exercise (in More): restores defaults for the current instrument only. Asks first, with a short Undo afterwards. Keeps My setup, history, songs.
- Back to song settings (song steps only): clears that song's saved values.
- Reset everything (My Practice settings): all exercise settings, asks first. Never touches history, set lists, songs or My setup.

## Build order (stacked PRs)

1. Fix the overwrite bug: song values stored per song, never written to the exercise's saved set. Tests for Shape drill, One-minute changes and To a beat.
2. Make Today and song steps read and write the exercise's saved set (rule 1, 4, 5).
3. Instrument: one global choice, desktop opens on it, selector at the top, saved sets keyed by instrument, history tagged.
4. Reset buttons.
5. Checks: practice-steady jump check, a migration for old saved settings, and a real-instrument try.

## Open questions

- Cross-device sync must cover desktop and web (decided 2026-12-10), so it needs a route both can read.
- None besides sync. Locked routine items are not needed and routine items keep their own chords (both decided 2026-12-10).

## Song plan lines and routine wording (checked 2026-12-10)

- A song's plan lines (learn/practice-plan.txt, e.g. "2 min Change G7 to C at 60" or "3 min Strum at 70%") already hold the song's tempo and chords. The text is the song's values: a change made in practice either rewrites that line or is not kept. There is no second per-song copy of tempo.
- The copy of the plan stored in practice.json goes stale when the lines or the song's chords change. It should refresh without pressing Practise this song again.
- Steps are identified by their wording, so a change in the chords loses a step's switched-off state. Anything saved per song must not be keyed that way.
- Routine item wording (for example "Am -> F · 70 bpm") must be built from the item's own chords plus the exercise's live settings, not stored text.
- Wording to change: "Save these settings to my routine", "Trying it out: your routine isn't changed", the "Add and set it up" tip, and the bpm shown on the song page.

## Sync (checked 2026-12-10)

- practice.json already syncs both ways: desktop keeps it in the songs folder (Dropbox), and the web player's Dropbox sync has carried it since 5.4. History is merged, settings come from whichever device changed last. The instrument choice can go in practice.json, so no new sync route is needed.
- Catch 1: settings merge as one block, so a phone change can replace a different exercise's change made on the PC between syncs. Consider merging per exercise.
- Catch 2: a song's own instrument syncs on desktop (song.ini) but is kept on one device on the web. Make them match.
