# detect06 — Flux Harmonic

Version: 1.0.0. Detects onsets, octave-specific note candidates and chords.

Production FluxTracker supplies when a new sound begins. At each onset this detector scores every chromatic note from D2 to B5 by energy at its first six harmonics. It rejects likely upper-harmonic duplicates, retains up to six candidates, folds them into pitch classes and uses ChordMusic's chord templates only for the final label.

This is an implemented conventional multi-pitch experiment, not an external library and not a renamed substitute for one. It tests whether a harmonic pitch stage improves “what” while keeping FluxTracker's “when”.

Limitations: a salience threshold is not a calibrated probability; notes sharing harmonics remain difficult; the fixed pitch range suits guitar and ukulele better than other instruments; ringing notes can remain in the window. It is suitable for simulated live use but has not been tuned on a labelled corpus.
