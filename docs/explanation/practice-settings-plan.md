# Practice settings and instrument plan

Current rules as of 5.59.0. The original review was written on 10 Dec 2026 for 5.42.0.

## Principle

Practice should pick up where the player left off. A setting follows the exercise and the instrument, not the way the exercise was opened.

## Where settings are kept

| Where you practise | What it keeps |
|---|---|
| Exercises | The chords, keys, tempo, count-in, Speed up and other choices for that exercise and tuning. A fresh exercise starts with its preset for that tuning. |
| Today | Each routine item keeps its own chord choices. A Chord shapes drill item also keeps its chord order. Other settings follow the exercise and tuning you are playing. |
| A song's step or drill | Choices supplied by the song, including its chords, tempo or drill order, stay with that song's step or drill. Other settings follow the exercise and the song's tuning. |
| My setup | Shared across exercises and instruments. The microphone switch and timing check are also shared. |

## Settings rules

1. An exercise's settings follow it across Exercises, Today and Songs, except for choices owned by a song or a routine item.
2. Saved sets are kept by tuning family. High-G and low-G ukulele share a set. Baritone ukulele and guitar each have their own set.
3. Song values (its chords, its tempo) are kept per song and never overwrite the exercise's saved set. Settings that are not about the song (notes a beat, Speed up, and so on) follow the exercise.
4. Routine items start from the exercise's last-used settings. Locked routine items are not needed (decided 2026-12-10).
   A routine can hold the same exercise twice. Each copy can keep its own chords and, for the shape drill, its own order.
5. The player sets the starting tempo. Speed up and the tempo shown in practice history do not set the starting tempo of the next run.
6. My setup stays shared across exercises and instruments. Mic switch and timing check stay global.
7. Volume is not saved (decided 2026-12-10).
8. Adding a song's shape drill to Today copies its chords and order into that routine item. Opening the copy brings back those choices. The regular exercise keeps its own chord list and order.

## Instrument rules

1. One global instrument, the one being played now. Saved across restarts.
2. Today, Exercises and song steps all open on it. Desktop copies the web: open on the player's instrument unless started from a song.
3. A song can have its own instrument, set on purpose (for example baritone). Its practice uses that instrument's exercise settings and the song's own choices. The player's chosen instrument stays the same.
4. Practice history is tagged with the instrument.
5. Exercises that pick a hardest switch use the song's or player's actual tuning.
6. The chosen instrument is saved in practice.json and travels with practice settings through Dropbox.

## Older saved settings

Earlier versions shared saved settings across all ukuleles. The old shared entries stay with high-G and low-G ukulele. A baritone entry already saved separately moves to a new key that older apps leave alone during sync. If there is no separate entry, the exercise starts at its baritone preset. This avoids importing an old chord list or tempo whose tuning is unknown. Once (settings version 5), a chord setting in the shared ukulele set that equals the baritone's preset, and not the ukulele's, is dropped, because from 5.45 to 5.58 a baritone visit saved it there.

Before 5.43.0, a song's drill could overwrite the regular exercise's settings. An old list already saved there may be a list you chose yourself, so it is kept. **Reset this exercise** restores the preset for the current tuning. Before 5.59.0, adding a song's shape drill to Today could also change the regular drill's order to Mixed up.

## UI (kept tight, no explanatory wording)

- One instrument selector at the top of My Practice and on the song list. It shows only the instrument name.
- A song override shows as the song's instrument name next to the title, with a way to change it. No sentence.
- Switching instrument stops the running exercise and loads that instrument's settings.
- Where a value comes from a song, show the value itself (for example the chord names and bpm) and nothing else.

## Reset

- Reset this exercise (in More): restores defaults for the current instrument only. Asks first, with a short Undo afterwards. Keeps My setup, history, songs.
- Back to song settings (song steps only): clears that song's saved values.
- Reset everything (My Practice settings): all exercise settings, asks first. Never touches history, set lists, songs or My setup.

## Original build plan (December 2026)

1. Fix the overwrite bug: song values stored per song, never written to the exercise's saved set. Tests for Shape drill, One-minute changes and To a beat.
2. Make Today and song steps read and write the exercise's saved set (rule 1, 4, 5).
3. Instrument: one global choice, desktop opens on it, selector at the top, saved sets keyed by instrument, history tagged.
4. Reset buttons.
5. Checks: practice-steady jump check, a migration for old saved settings, and a real-instrument try.

## Original notes on song plans (10 Dec 2026)

- A song's plan lines (learn/practice-plan.txt, e.g. "2 min Change G7 to C at 60" or "3 min Strum at 70%") already hold the song's tempo and chords. The text is the song's values: a change made in practice either rewrites that line or is not kept. There is no second per-song copy of tempo.
- The copy of the plan stored in practice.json goes stale when the lines or the song's chords change. It should refresh without pressing Practise this song again.
- Steps are identified by their wording, so a change in the chords loses a step's switched-off state. Anything saved per song must not be keyed that way.
- Routine item wording (for example "Am -> F · 70 bpm") must be built from the item's own chords plus the exercise's live settings, not stored text.
- Wording to change: "Save these settings to my routine", "Trying it out: your routine isn't changed", the "Add and set it up" tip, and the bpm shown on the song page.

## Sync

- Desktop keeps practice.json in the songs folder, and the web player reads and writes it through Dropbox sync. History is merged.
- Exercise settings sync by exercise and tuning. If two devices change the same set, the later change wins. Changes to different sets can sync independently.
