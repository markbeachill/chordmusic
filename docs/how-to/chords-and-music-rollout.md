# ChordMusic rollout

ChordMusic is one app with Guitar Edition and Ukulele Edition as starting setups. Both use the same song and setlist formats. ChordMusic has its own desktop identity and starts with a fresh settings profile. Leave your ukemusic installation available while you try it. To use your songs, choose your existing songs folder in ChordMusic. Use a copy of that folder to try edits independently.

The new site uses GitHub Pages from `markbeachill/chordmusic`. Keep the ukemusic site and Git repository available. In the same browser profile, the two GitHub Pages paths can share songs because they use the same host. ChordMusic keeps its instrument and edition choices separately. Back up your songs from the old player before trying the new one. If you switch to a custom domain or another browser profile, import the backup there. You can export and restore My Practice separately from the practice home screen.

## Build and publish a fork

Fork the repo, clone it locally and run `npm ci`, `npm test` and `npm start`. To publish an independent copy, change these settings in `package.json`.

| Setting | Purpose |
| --- | --- |
| `project.productName` | App and installer display name. Choose a name players can distinguish from the upstream app. |
| `project.appId` | A unique installer ID and settings profile name, such as `io.github.yourname.yourapp`. |
| `website` | Your GitHub Pages or custom site base URL, with its final slash. |
| `repository` | The public GitHub repository where you will publish releases. |

Set the npm `name` and update the lockfile with `npm install --package-lock-only` if you also want to rename the package. Keep `LICENSE` and `THIRD_PARTY_NOTICES.md` with your build.

- Run `npm run build` for an unpacked desktop app. The platform packaging scripts and Installers workflow produce installers. Confirm that Help opens your own site and that the update checker reads your releases.
- Run `npm run site-check` to build and verify the website and web player. See [maintenance tasks](maintenance-tasks.md) for the web build tools. To export the same tree GitHub uses, run `node tools/prepare-site.js _site` after `npm run build:web`.
- In the fork, enable Actions and choose GitHub Actions as the Pages source. The Website workflow publishes the static site from `main`. It includes the web player under `app/`. Dropbox sync is optional and works with your own Dropbox app key.

## Pilot and release

1. Open Guitar Edition and Ukulele Edition on desktop and web. Try the suggested song, play along, practise a change and print a chart.
2. Open the same song on guitar and ukulele, check the sounding key and diagrams, and try a capo on one device.
3. Use AI Helper with a public-domain or invented chart. Check the prompt names the selected instrument and that the app flags a proposed instrument change before applying it.
4. Install Windows, macOS and Linux builds alongside ukemusic. Confirm the new settings profile and open a copy of an existing songs folder. Try a web backup and restore across the old and new sites.
5. Run the Installers workflow by hand before publishing a release. Verify Help, updates, downloads and the Pages site after publication.
