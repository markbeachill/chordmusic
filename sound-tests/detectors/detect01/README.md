# detect01 — ChordMusic production baseline

Version: the ChordMusic package version recorded with each run. Detects onsets, pitch classes and chords.

This detector calls the production `onsetTracker`, `fluxTracker`, `spectrumOf`, `chromaOf`, `notesHeard` and `identify` functions directly. It does not contain copies of those algorithms. The runner supplies every detected stroke to the chord functions; production exercises choose fewer moments according to the exercise.

The unrestricted result listens for the same 36 major, minor and seventh chords as Test the chord listener. When a recording declares expected chords, a separately labelled `exerciseAwareChord` reproduces the advantage an exercise has when it listens only for those chords. It is never mixed into the unrestricted result.

Limitations: chroma loses octave and string identity; harmonics can look like extra pitch classes; confident selection among 36 similar templates is deliberately strict. The detector version records the production release so later comparisons remain interpretable.
