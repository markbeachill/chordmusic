# sound002 — Standard ukulele open strings

The player supplied `samples/Recording (3).m4a` and described single open-string notes in A–E–C–G order. The run decoded 24.85 seconds at 48 kHz from a stereo source.

## First offline run

| Detector | Candidate onsets | Picked-note observations |
| --- | ---: | --- |
| detect01 — production baseline | 61 | The strongest pitch class follows six clear A–E–C–G passes from about 8.8 to 22.2 s. One other pass has no clear E onset around 15.4 s. One starts with E ranked above A at 16.56 s. |
| detect02 — harmonic notes | 38 | Many candidate pitches are implausibly low for open ukulele strings. E attacks often rank A2 highest, and G attacks often rank C3 highest. |
| detect03 — semitone chroma | 38 | Chord labels only. This detector provides no picked-note sequence. |

Twenty-three of detect01's onsets are before 5 seconds. The two Flux-only alternatives report their first onset just after 5.2 seconds. The reference gives the note order but no hand-marked attack times, so these counts are candidate events. The six passes are a reading of the strongest pitch classes in the saved output. They are not a formal accuracy score.

The baseline here combines the production strum onset tracker with the production chord listener's pitch classes. The kit does not exercise My Practice's exercise-aware picked-string scoring. Chord guesses are retained in the raw results for inspection.

[Run metadata and source fingerprint](../../results/sound002/run001/run.json)
