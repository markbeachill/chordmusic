# sound001 — Baritone G Island strum

`samples/sound002.m4a` is a 48 kHz stereo AAC recording supplied by the owner (originally `Recording (2).m4a`). It is not copied or changed by the kit.

The player describes one G major chord in the Island pattern, starting near 119 bpm and increasing to about 167 bpm. ChordMusic's 5.62.0 work records 85 intended strokes. These values are reference labels for later evaluation, not results produced by this kit.

Only detect01 reports an additional, explicitly labelled exercise-aware chord result using the expected chord list. All normal detector results are unrestricted.

## Reference strokes (5.63.1)

`recording.json` now has `referenceEvents`: the 85 strokes measured for ChordMusic 5.62.0 by spectral flux, fitted bar by bar to the Island pattern (D-DU-UDU) and checked against it. They were not marked by ear. 20 ms was taken off each measured time because that measurement used the middle of a 1024-sample frame and a 10 ms flux lag. Each stroke is labelled D or U, chord G and the notes of a baritone G (D3 G3 B3 G4). The 42 up-strokes are lighter than the 43 downs.
