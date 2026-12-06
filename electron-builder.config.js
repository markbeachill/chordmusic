const path = require('path');
const { build, project } = require('./package.json');
const { sourcePath, listPublicSongs } = require('./src/public-songs');

const root = path.join(__dirname, sourcePath);
const songFiles = ['*-song.txt', 'song.ini', 'notes.txt', 'links.txt', 'learn/practice-plan.txt'];
const filter = listPublicSongs(root).flatMap(({ folder }) => songFiles.map((file) =>
  path.basename(folder) + '/' + file));
const publicLibrary = { from: sourcePath, to: sourcePath, filter };

module.exports = { ...build, ...project, extraResources: [...build.extraResources, publicLibrary] };
