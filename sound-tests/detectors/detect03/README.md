# detect03 — Guitar Audio Kit

Uses [Guitar Audio Kit](https://github.com/kretoffer/guitar-audio-kit) 0.0.2 (MIT) for multi-pitch detection with harmonic cancellation and chord matching. ChordMusic’s FluxTracker selects the attacks, then the kit takes an 8192-sample window starting 25 ms after each attack. The adapter uses the library’s general pitch and chord APIs without supplying target frets.
