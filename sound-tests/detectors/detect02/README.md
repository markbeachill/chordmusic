# detect02 — PitchPlease

Uses [PitchPlease](https://github.com/markusstrasser/pitchplease) 3.2.0 (MIT) and its bundled Fast neural model through the Node recording API. Reports the model’s active notes and held chord for each sounding frame. A note-on event groups notes that turn on in the same frame. A repeated pluck can merge with a note already ringing. This adapter runs offline.
