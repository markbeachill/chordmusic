# ChordMusic sound detection summary

Seven methods ran on three recordings. The production baseline gave the clearest chord sequence on the new multi-chord strum. Flux Neural gave the clearest combination of attack timing and octave-specific pitches on the open-string sample.

## Combination test across all three recordings

Each recording ran through all 18 pairs of onset detector and recognizer. The totals below are candidate attacks before pitch or chord recognition.

| Recording | Production | FluxTracker alone | Waveform edge alone |
| --- | ---: | ---: | ---: |
| [sound001 · Baritone G strum](../results/sound001/run004/stages.json) | 79 | 87 | 38 |
| [sound002 · Open strings A–E–C–G](../results/sound002/run004/stages.json) | 61 | 38 | 35 |
| [sound003 · Strum with chord changes](../results/sound003/run004/stages.json) | 66 | 64 | 49 |

- **Baritone G strum.** With FluxTracker’s 87 candidates, the production chord listener labelled 84 as G and Flux Chroma labelled 83. One candidate was too close to the end for those methods to read a window. The reference count is 85 strokes.
- **Picked open strings.** The production onset detector flagged 23 candidates before five seconds. FluxTracker alone and waveform edge alone both flagged zero. Compare the note sequences for this recording, where the player picked individual notes.
- **Strum with chord changes.** Guitar Audio Kit’s most frequent label was Cmaj7 with production or FluxTracker timing, and D with edge-only timing. Changing the timing stage can change the recognizer’s overall result.

The recordings have no hand-marked attack times, so the counts and labels describe what each pair reported. They cannot establish which pair was most accurate.

## Scored against the 85 measured strokes (5.63.1)

sound001 now has reference stroke times, so `node sound-tests/stages.js sound001 both` scores it (within 50 ms, each stroke used once):

| Attack finder | Strokes found | Extra |
| --- | ---: | ---: |
| Production | 76 of 85 | 3 |
| FluxTracker alone | 80 of 85 | 7 |
| Waveform edge alone | 38 of 85 | 0 |

Chord labels at the 85 reference times: production 84, Flux Chroma 83, Flux Neural 76, Guitar Audio Kit 54, Flux Harmonic 49. FluxTracker alone has no turn-up for quiet sound: on the same recording 40 dB quieter it finds none, while production still finds most. The 23 production attacks before five seconds in sound002 were the room's own sounds turned up 30 times. 5.63.1 fixes this in the app (2 remain).

| Detector | How it listens |
| --- | --- |
| **01 · ChordMusic production baseline** | Uses the app’s strum detector and chord listener. |
| **02 · PitchPlease** | Uses its Fast neural model to track active notes and hold a chord label across frames. |
| **03 · Guitar Audio Kit** | Uses FluxTracker’s attack times and the library’s pitch and chord detectors. |
| **04 · Basic Pitch** | Uses Spotify’s neural model to transcribe individual notes with start times and durations. |
| **05 · Flux Neural** | Uses FluxTracker for attacks and PitchPlease to identify the pitches around each attack. |
| **06 · Flux Harmonic** | Uses FluxTracker for attacks and estimates pitches from their overtones. |
| **07 · Flux Chroma** | Uses FluxTracker for attacks and measures energy across the twelve pitch classes to guess chords. |

## Sample 1 — Baritone ukulele, Island strum in G

| Detector | What it heard |
| --- | --- |
| 01 · Production baseline | G at 77 of 79 candidate attacks. |
| 02 · PitchPlease | G in 1,960 of 2,018 sounding frames. Reported 93 groups of new notes. |
| 03 · Guitar Audio Kit | G at 48 of 86 candidate attacks. It also reported several other chords. |
| 04 · Basic Pitch | 247 individual note events, almost all in the G chord’s pitch classes. |
| 05 · Flux Neural | G at 75 of 87 candidate attacks. |
| 06 · Flux Harmonic | G at 47 of 86 candidate attacks, Em at 10, unsure at 29. |
| 07 · Flux Chroma | G at 80 of 86 candidate attacks. |

**Best for consistent chord labels on detected attacks: production baseline** (77 of 79). **Most G-labelled attacks: Flux Chroma** (80), with 86 candidates against a reference count of 85 strokes. Hand-marked stroke times are needed to rank timing accuracy. PitchPlease counts frames or groups of notes, and Basic Pitch counts individual notes. [Full run](../results/sound001/run002/run.json) · [Guitar Audio Kit rerun](../results/sound001/run003/detect03.json)

## Sample 2 — Standard ukulele, open strings A–E–C–G

| Detector | What it heard |
| --- | --- |
| 01 · Production baseline | Strongest pitch classes followed A–E–C–G in six clear passes. It flagged 23 candidate attacks before five seconds. |
| 02 · PitchPlease | G4, A4, C4 and E4 were its four most frequent notes. It reported 63 groups of new notes, including 16 before five seconds. |
| 03 · Guitar Audio Kit | Used 38 candidate attacks. It frequently picked up extra pitches including A5 and C♯4. |
| 04 · Basic Pitch | Reported 78 notes. The four intended notes were its most frequent, with octave guesses such as E5 and A5 also appearing. |
| 05 · Flux Neural | Used 38 candidate attacks and picked up the intended octave-specific pitches in the repeated passes. Some previous notes carried over. |
| 06 · Flux Harmonic | Used 38 candidate attacks. It often guessed notes too low for the open strings. |
| 07 · Flux Chroma | Used 38 candidate attacks and produced chord labels only. |

**Best candidate for picked-note feedback in this run: Flux Neural.** It paired usable attack times with the intended octave-specific pitches and reported zero attacks before five seconds. The recording gives the intended order. A timing accuracy comparison still needs marked pluck times. [Full run](../results/sound002/run002/run.json) · [Guitar Audio Kit rerun](../results/sound002/run003/detect03.json)

The first runs used IDs 02 and 03 for the harmonic and chroma experiments. Those are 06 and 07 in the seven-detector registry. The saved first runs retain their original names and IDs.

## Sample 3 — Identify the chords and strum from the recording

**Likely chord sequence:** C → F → G → E7 → C → G7 → G → Dm → D. The first clear attacks for those sections were at about 2.20, 8.11, 11.86, 16.58, 19.40, 23.16, 26.99, 31.82 and 35.37 seconds. Basic Pitch's most common notes in those sections support the same reading, including F natural in Dm and F♯ in D. A possible final E7 at 38.98 seconds is less certain.

**Likely rhythm in two clear passages:** `● – ● ● ● ● ● ●` on an eight-slot grid, where `●` is an attack and `–` is a gap. The F passage at 8.11 seconds and the D passage at 35.37 seconds fit this rhythm, with slots about 0.30 and 0.26 seconds apart respectively. Other passages had different detected attacks. The current detectors do not identify downstrokes or upstrokes, so the exact named pattern and whether it was played throughout are still open.

| Detector | What it recovered |
| --- | --- |
| 01 · Production baseline | 66 candidate attacks. Recovered all nine chord sections and all seven attacks in both clear passages. |
| 02 · PitchPlease | 145 groups of new notes. Clearly named C, F, G, G7, Dm and D, but split the E7 section across labels and left the later G section unnamed. Its count groups note starts rather than strums. |
| 03 · Guitar Audio Kit | 64 candidate attacks. Found the seven attacks in F and six in D. Often labelled C as Cmaj7 and the Dm passage as D or D7. |
| 04 · Basic Pitch | 190 individual note events. Supports the nine chord sections when notes are grouped by passage. Reports individual notes and durations. |
| 05 · Flux Neural | 64 candidate attacks, with the same seven in F and six in D. Identified several main chords, but often gave no label and split E7 between E and Dsus2. |
| 06 · Flux Harmonic | 64 candidate attacks, with the same seven in F and six in D. Chord labels were unreliable, including Cm over parts of the opening C and Bm through much of the final D. |
| 07 · Flux Chroma | 64 candidate attacks, with the same seven in F and six in D. It was the strongest alternative for chord labels, though it gave no label during the later G section. |

**Best on this recording:** the production baseline for chord labels and the attack grid. The rhythm was read from candidate attack timestamps. The chord sequence, stroke directions and bar lines still need the player's reference for an accuracy check. [Saved run](../results/sound003/run001/run.json)

**Separate timing and recognition run.** The full production onset detector found 66 candidates, FluxTracker alone found 64, and the waveform edge detector alone found 49. All six recognition methods then evaluated the same 66 timestamps. The counts show where the methods differ. Scoring missed strokes and correct labels requires hand-marked reference events. [Stage results](../results/sound003/run002/stages.json)

**Combination run.** Each recognizer also evaluated the timestamps from each onset detector. The table shows the most frequent chord label across the recording for all 18 pairings. This label can change when the timing stage selects different attacks. It is not an accuracy score.

| Recognizer | Production (66 attacks) | FluxTracker alone (64) | Waveform edge alone (49) |
| --- | --- | --- | --- |
| Production chord listener | C | C | C |
| Guitar Audio Kit | Cmaj7 | Cmaj7 | D |
| Basic Pitch | Notes only | Notes only | Notes only |
| PitchPlease Fast | C | C | C |
| Flux Harmonic | Cm | Cm | Cm |
| Flux Chroma | C | C | C |

[Saved combination results](../results/sound003/run003/stages.json)
