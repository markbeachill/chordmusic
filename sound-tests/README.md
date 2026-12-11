# ChordMusic Sound Detection Test Kit

[Read the short summary of the recorded tests.](simpleresults/human-read-summary.md)

This isolated research kit compares ways of hearing what a player played and when they played it. It does not change My Practice, production microphone behaviour, or player feedback. Integration is a later decision.

## What is being tested

Every available detector receives the same decoded mono samples and timing. It returns:

- `observations`: what it thought was sounding at a timestamp;
- `events`: discrete onsets, notes or chord changes;
- `final`: counts and a compact summary;
- `raw`: method-specific provenance or diagnostic values.

The stored JSON is evidence, not a score. Confidence values from different methods are not automatically comparable. Reference labels such as the expected chord and intended stroke count are kept in the recording manifest. They are not given to normal unrestricted detection.

`detectNN` identifies a method in the original seven-detector design, `soundNNN` a recording, and `runNNN` one execution. The first experimental runs used `detect02` and `detect03` for the methods now numbered `detect06` and `detect07`. Use the stored detector name and version when reading those runs.

## Run it

Install the repository dependencies first. WAV is decoded directly. M4A/AAC is decoded locally by `@audio/decode-aac`; audio is not uploaded. Its AAC path uses FAAD2 under GPL-2.0 and is a development/test dependency, not part of the packaged ChordMusic app.

```text
node sound-tests/runner.js --list
node sound-tests/runner.js sound001
node sound-tests/runner.js sound001 --detector detect01
node sound-tests/runner.js sound001 --detector detect01,detect03 --mode simulated-live
```

Results go to `sound-tests/results/sound001/runNNN/`. `run.json` records the timestamp, source SHA-256, audio facts, ChordMusic version, Git revision, mode and detector versions. Each detector has a separate result file. Runs are append-only; the runner chooses the next number and does not overwrite old evidence.

`offline` runs all seven detectors by default. `simulated-live` selects the fixed-window methods detect01, detect03, detect06 and detect07 by default. The neural adapters in this runner use their recording APIs and are listed as offline.

## Initial methods

### Test timing and recognition separately

```text
node sound-tests/stages.js sound003 onsets
node sound-tests/stages.js sound003 recognition
node sound-tests/stages.js sound003 matrix
node sound-tests/stages.js sound003 both
```

- **Onset detection** asks when a note or strum started. It compares the full production attack detector, FluxTracker alone and the production edge detector alone. With hand-marked times, the runner pairs attacks in time order within 50 ms, uses each attack once, and reports misses, extras and mean absolute timing error.
- **Pitch and chord recognition** asks what was played. All methods get the same timestamps. The window-based methods get the same audio window. The two neural methods keep their native analysis and are read shortly after each timestamp. PitchPlease is represented by the Flux Neural pitch stage, using the shared timestamps in place of its own or FluxTracker's. Basic Pitch supplies active notes at 60 ms after each timestamp. The report keeps each recognizer's chord vocabulary. Chord scores require exact label spelling, while note scores compare pitch classes and ignore octaves.
- **Combination matrix** feeds each onset method's own timestamps to all six recognizers, producing 18 combinations. The seven full-pipeline entries include PitchPlease twice, once alone and once behind FluxTracker. They share one pitch model in the matrix. With labelled attacks, a combination gets credit only if it finds the attack within 50 ms and recognises its label. Missed attacks remain in the denominator. Extra attacks appear in the timing score.

Add `referenceEvents` to the recording manifest to score the stages. For example, `"referenceEvents": [{"time": 1.25, "chord": "G", "notes": ["G", "B", "D"]}]`. Use seconds from the recording start. Label all attacks in the recording for the timing score. Chord and note labels are optional on each attack. With no marked attacks, recognition uses the production candidate times for every method, and the runner leaves accuracy scores empty.

Stage runs write `stages.json` in the next numbered results folder. `both` includes the isolated tests and the combination matrix. The original seven-detector runner remains available for full-pipeline comparisons.

### Full-pipeline detector registry

| ID | Name | What supplies “when” | What supplies “what” | Status |
| --- | --- | --- | --- | --- |
| detect01 | ChordMusic production baseline | Production strum `onsetTracker` plus production FluxTracker | Production FFT peak chroma and chord templates | Runnable |
| detect02 | PitchPlease | Model note activations | PitchPlease Fast model and chord matching | Runnable |
| detect03 | Guitar Audio Kit | Production FluxTracker | Guitar Audio Kit multi-pitch and chord matching | Runnable |
| detect04 | Basic Pitch | Model transcription | Spotify Basic Pitch note pitches and durations | Runnable |
| detect05 | Flux Neural | Production FluxTracker | PitchPlease Fast model at each attack | Runnable |
| detect06 | Flux Harmonic | Production FluxTracker | Six-partial multi-pitch salience, then chord templates | Runnable |
| detect07 | Flux Chroma | Production FluxTracker | Direct semitone filter bank, then chord templates | Runnable |

See each detector's README for method, configuration and limitations. detect01 reports an additional `exerciseAwareChord` only when a manifest supplies expected chords. This is kept separate because production exercises often know which small set of chords is relevant; unrestricted detectors do not.

## Architecture

```text
recording.json -> common audio decoder -> detector registry -> selected detectors
                                            |                    |
                                            +-> common schema <-+
                                                     |
                                             timestamped JSON runs
```

The registry is the only list the runner knows. A detector module exports identity, version, capabilities, modes and `analyse(audio, context)`. Production source is required, not copied, by detect01. Alternative methods may share production FluxTracker intentionally so pitch identification can be compared without changing onset timing.

## Add a detector

1. Choose the next unused `detectNN` and create `detectors/detectNN/detector.js` and `README.md`.
2. Return timestamped `observations`, `events`, `final` and optional `raw` data; do not invent unsupported fields.
3. Register the module in `registry.js`. Mark a proposed library unavailable instead of placing a different algorithm under its name.
4. Add deterministic tests and record dependencies, licences, latency, pitch range, training assumptions and known failure cases.

## Add a recording

Create `recordings/soundNNN/recording.json` with a file path, description and any reference labels. Keep user recordings out of production source and do not overwrite them. Labels must say where they came from and whether any detector receives them.

Useful evaluation needs independently checked ground truth: onset timestamps, notes/chords, instrument and tuning. A detector finding the described chord does not by itself prove accuracy. For timing, compare events within a declared tolerance and report missed, extra and matched events. For pitch, compare note and chord labels separately. Always retain failures and the exact detector version.

## Present limitations

- The first recording contains one known chord, so it can test consistency and onset timing but not chord discrimination.
- `fluxOnsets` (FluxTracker alone, behind detect03, 05, 06 and 07) leaves out the production turn-up of quiet sound, so those methods hear less than the app when a recording is quiet.
- Since 5.63.1 sound001 carries its 85 strokes as `referenceEvents`, so `node sound-tests/stages.js sound001 both` scores missed and extra strokes and chord labels. Those times were measured by spectral flux fitted to the Island pattern, not marked by ear, so they lean slightly towards flux-based onset methods. sound002 and sound003 still have no marked times.
- Model note events, held chord frames and candidate strum attacks measure different things. Compare like events when evaluating timing.
- The three methods share ChordMusic code for onsets and/or chord labelling. Results isolate parts of the pipeline; they are not three wholly independent systems.
- Microphone gain, room sound, instrument overtones and ringing strings can change results. Keep the source SHA-256 with every run.
