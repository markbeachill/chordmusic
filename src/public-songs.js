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

module.exports = { sourcePath, name, listPublicSongs, copyPublicSongs };
