const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const songs = require('./song-library');
const libraries = require('./libraries');

const sourcePath = 'public domain songs/Public Domain Songs';
const name = 'Public-domain songs';

function listPublicSongs(root) {
  return songs.listSongs(root).filter((entry) => !/needs words/i.test(String(entry.tags || ''))
    && songs.readSongSettings(entry.folder)?.song?.licence === 'public-domain');
}

function copyPublicSongs(root, destination, title) {
  const available = listPublicSongs(root);
  const chosen = title === undefined ? available : available.filter((entry) => entry.title === title);
  if (!chosen.length) throw new Error('No matching public-domain songs were found.');
  const added = [], skipped = [];
  for (const entry of chosen) {
    const result = libraries.copySong(entry.folder, destination);
    (result.clash ? skipped : added).push(entry.title);
  }
  return { added, skipped };
}

// 5.17: the public-domain library is copied into the settings folder the first time it's opened.
// STAMP_FILE records the version it came from and a fingerprint of each file as copied, so a later
// version can bring in new songs and corrections. A file you've changed since is left as it is.
const STAMP_FILE = 'public-songs.json';
const ARCHIVE_DIR = songs.ARCHIVE_DIR || 'Archived songs';
const SONG_FILES = (folder) => {
  const out = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.isFile() && (/-song\.txt$/i.test(entry.name) || ['song.ini', 'notes.txt', 'links.txt'].includes(entry.name))) out.push(entry.name);
  }
  const plan = path.join('learn', 'practice-plan.txt');
  if (fs.existsSync(path.join(folder, plan))) out.push(plan);
  return out;
};
const fingerprint = (file) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex');
const key = (folderName, file) => folderName + '/' + file.split(path.sep).join('/');

function readStamp(destination) {
  try { return JSON.parse(fs.readFileSync(path.join(destination, STAMP_FILE), 'utf8')); } catch (_e) { return null; }
}

/**
 * Bring the copy in `destination` up to date with the songs in `root`. A song that's missing is
 * copied; a file that's the same as when it was copied (or that was copied before the stamp
 * existed and still matches nothing newer) is replaced; a file you've changed is kept.
 * Returns { added, updated, kept } (song titles) and writes the new stamp.
 */
function refreshPublicSongs(root, destination, version) {
  const stamp = readStamp(destination);
  if (stamp && stamp.version === version) return { added: [], updated: [], kept: [], unchanged: true };
  const before = (stamp && stamp.files) || {};
  const files = {};
  const added = [], updated = [], kept = [], putAway = [];
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of listPublicSongs(root)) {
    const folderName = path.basename(entry.folder);
    const target = path.join(destination, folderName);
    if (!fs.existsSync(target)) {
      // 5.20: a song you archived (or archived and then deleted for good) stays away: it is in
      // Archived songs, or the last stamp had it and it has gone since
      const hadIt = Object.keys(before).filter((id) => id.startsWith(folderName + '/'));
      if (hadIt.length || isArchived(destination, folderName)) {
        for (const id of hadIt) files[id] = before[id];
        putAway.push(entry.title);
        continue;
      }
      libraries.copySong(entry.folder, destination);
      for (const file of SONG_FILES(target)) files[key(folderName, file)] = fingerprint(path.join(target, file));
      added.push(entry.title);
      continue;
    }
    let changed = false, mine = false;
    for (const file of SONG_FILES(entry.folder)) {
      const from = path.join(entry.folder, file), to = path.join(target, file), id = key(folderName, file);
      const fresh = fingerprint(from);
      if (!fs.existsSync(to)) {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, to);
        files[id] = fresh; changed = true;
        continue;
      }
      const now = fingerprint(to);
      if (now === fresh) { files[id] = fresh; continue; }
      // Without a stamp (copied by 5.16), a difference can't be told from your own change: keep it
      if (before[id] && now === before[id]) { fs.copyFileSync(from, to); files[id] = fresh; changed = true; }
      else { files[id] = before[id] || now; mine = true; }
    }
    if (changed) updated.push(entry.title);
    if (mine) kept.push(entry.title);
  }
  fs.writeFileSync(path.join(destination, STAMP_FILE), JSON.stringify({ version, files }, null, 2));
  return { added, updated, kept, putAway };
}

/** 5.20: is this song folder in the library's Archived songs (as itself, or as "Name (2)"…)? */
function isArchived(destination, folderName) {
  const archive = path.join(destination, ARCHIVE_DIR);
  try {
    return fs.readdirSync(archive).some((n) => n === folderName || (n.startsWith(folderName + ' (') && /\(\d+\)$/.test(n)));
  } catch (_e) { return false; }
}

module.exports = { ARCHIVE_DIR, sourcePath, name, STAMP_FILE, listPublicSongs, copyPublicSongs, refreshPublicSongs };
