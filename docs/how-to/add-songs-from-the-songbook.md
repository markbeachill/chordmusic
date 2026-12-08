# Add songs from the ChordMusic Songbook

The [ChordMusic Songbook](https://markbeachill.github.io/chordmusic-songs/) is a free catalogue of
public-domain songs. Each song comes with its chords, beats, tempo and strum already in the chart,
so it plays and practises straight away. Some songs have a simplified **Strummer** version (about
one chord a bar) as well as the full arrangement; the Strummer one is offered first.

There are four ways to bring a Songbook song into ChordMusic. The first is the easiest.

## 1. In the app: New song → Add from the Songbook

Works on the website, the desktop app and (as the website) on phones and tablets. It needs the internet.

1. Choose **New song**, then **Add from the Songbook**. (It is the last choice on purpose: the
   Songbook is an option, not the main way in.)
2. Type part of a title or a writer. Choose **Add** beside the song, or **Add: Strummer** / **Add: UVA**
   when it has more than one version.
3. **Website:** the song is added to your songs and opened. If you already had it, it is brought up
   to date, unless you changed your copy here, in which case your copy is kept.
   **Desktop:** the song opens as a new, unsaved song. Press play, then save it under its title.

## 2. From the Songbook website: Play in ChordMusic

On any song page, **Play in ChordMusic** opens the web player at
`https://markbeachill.github.io/chordmusic/app/#import=<the song's ZIP address>` and adds the song
(ChordMusic 5.18 or later on the website). Only ZIPs on the Songbook's own site are accepted.

## 3. Download the ZIP and import it

On the song page choose **Download for ChordMusic**. In the desktop app or on the website use
**Import songs** / **Add songs from files** and open the ZIP. This is the exact file the Songbook
makes, so nothing is lost. Use it when you are offline or want the file for a phone.

## 4. Copy or download the ChordPro text

Each song page has a **ChordPro text** section with **Copy ChordPro** and **Download ChordPro**.
In ChordMusic use **New song → Paste from a website** (paste) or **Add songs from files** (the
`.chordpro` file). ChordPro is a shared format, so other apps read it too. Beats, tempo, strum and a
swing feel come across; the ZIP is still the most exact way.

## For developers

- `src/songbook.js` reads `catalogue-v2.json` from the Songbook site and searches it. It only fetches
  `https://markbeachill.github.io/chordmusic-songs/` and checks every ZIP address with
  `songbookZipUrl` (src/song-files.js) before fetching it.
- The website opens a chosen song with `openFromSongbook` (web/app.html), the same code as the
  `#import=` link. The desktop app uses `addFromSongbook` (index.html).
- A song is in the catalogue only when it is public domain in the UK and the US; see the Songbook's
  README for how songs are chosen.
