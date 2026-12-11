# detect04 — Basic Pitch

Uses [Spotify Basic Pitch](https://github.com/spotify/basic-pitch-ts) 1.0.1 (Apache-2.0) with the model bundled in the npm package. The adapter converts audio to 22,050 Hz and uses the library’s default note extraction settings. Each event is an individual note with an onset, duration and MIDI pitch. Runs offline and reports no chord labels.
