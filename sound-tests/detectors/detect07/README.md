# detect07 — Flux Chroma

Version: 1.0.0. Detects onsets and chords.

Production FluxTracker supplies event times. At each event a small log-frequency filter bank measures every semitone from D2 to B5 directly, adds modest second-harmonic support and folds the result into twelve pitch classes. ChordMusic's templates turn the chroma into a chord label.

The filters capture energy between FFT bins and report pitch classes without octaves.

Limitations: direct filters cost more CPU than one FFT; harmonic energy still leaks into unrelated pitch classes; it recognises only the chord vocabulary in `TEST_CHORDS`; confidence is template similarity, not a probability.
