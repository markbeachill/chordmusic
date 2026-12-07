// 5.17: bring your settings from ukemusic. ChordMusic keeps its own settings folder (5.15), so
// it starts fresh; the first time it starts, when ukemusic's settings folder is there, it offers
// to copy them across (your songs folder, look, style sets, your chord shapes, club logo). They
// are copied, never moved: ukemusic keeps its own. Pure apart from the file copying; unit tested.
const fs = require('fs');
const path = require('path');

const LEGACY_FOLDER = 'ukemusic';   // ukemusic's settings folder, in the system's app data folder
// Settings files and folders worth bringing; not Electron's own caches, logs or the window's place
const FILE_RE = /^(config\.ini|style\.css|chords(-[\w-]+)?\.json|club-logo\.[a-z]+)$/i;
const FOLDERS = ['styles'];

function legacyFolder(appDataFolder) {
  return path.join(appDataFolder, LEGACY_FOLDER);
}

/** What would be copied from `from` (names, top level only); empty when there's no config.ini */
function settingsToCopy(from) {
  if (!from || !fs.existsSync(path.join(from, 'config.ini'))) return [];
  return fs.readdirSync(from, { withFileTypes: true })
    .filter((e) => (e.isFile() && FILE_RE.test(e.name)) || (e.isDirectory() && FOLDERS.includes(e.name)))
    .map((e) => e.name)
    .sort();
}

/** Copies them into `to` (an empty, new settings folder); returns the names copied */
function copySettings(from, to) {
  const names = settingsToCopy(from);
  fs.mkdirSync(to, { recursive: true });
  for (const name of names) {
    const source = path.join(from, name), target = path.join(to, name);
    if (fs.existsSync(target)) continue;
    fs.cpSync(source, target, { recursive: true });
  }
  return names;
}

module.exports = { LEGACY_FOLDER, legacyFolder, settingsToCopy, copySettings };
