# Chords and Music rollout

One app with Guitar Edition and Ukulele Edition as starting setups. Both can use the same songs and setlists. The operating system still sees the existing ukemusic installation, and this release uses the current repository, download and player addresses.

## Pilot tasks

1. On a fresh profile, try each edition page. Open the web player from that page and choose the suggested setup. Open the suggested song, press Play, try a capo, practise a change and print a chart.
2. From Guitar, open a ukulele song and select a guitar to play it. Bring the song to AI Helper and check that the request says guitar. For this test, use a made-up chart or a public-domain song. Bring back a trial reply with a proposed change of instrument and review the warning before applying any changes.
3. Open the same shared setlist on guitar and uke. Confirm the same sounding key and separate chord diagrams. Try a capo on one device and check that the other player still sees the shapes they expect.
4. Upgrade a copy of an existing installation. Check the songs folder, notes, saved key and capo, custom shapes, setlists, My Practice history and backups. Check an existing web library and its installed player before testing any new address.
5. Check that the edition can be changed in Settings and the instrument for an individual song can still be chosen independently.

Ask each tester which setup they expected, whether they could tell that both editions are the same app, and where they got stuck. Save reproducible issues with the platform and version.

## Release rehearsal

Use the existing Installers workflow in manual mode to build all three platforms without creating a release. On Windows, macOS and Linux, install over a copy of the previous installation and open the same songs folder. Check the default instrument, custom shapes, saved capo, notes, setlist and practice history. If a platform needs to be checked on real hardware, record it as pending. The pilot web build is the same static site layout as the Website workflow, with the contents of `web/out/` under `app/`.

## Release and repo move

- Build the Windows, Mac and Linux installers with the existing workflow. Confirm clean upgrades and reuse the existing app identity and data paths. Publish only after the pilot and checks pass.
- Keep a verified Git bundle and the last known working release. Never add private songs, review files or backups to Git.
- Audit `package.json`, the version-check code, `main.js`, `tools/release-notes.js`, `web/pages.js`, `site/index.html`, the manifest and both release workflows for old repository and site addresses. Keep the desktop app ID and current user-data location unless an upgrade test supports changing them.
- Before renaming the project to `chordsandmusic`, decide which host will serve the existing Pages and player addresses. Retest the old updater, Help links, guide links, sitemap and downloads. Existing browser libraries need a working old-player backup and new-player restore path if the origin changes.
- Use a single release stream. If a deployed preview fails, keep the current player available and hold the cutover. The owner publishes and tags the approved release.
