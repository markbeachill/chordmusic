const path = require('path');
const { build, project } = require('./package.json');
const { sourcePath, listPublicSongs } = require('./src/public-songs');

const root = path.join(__dirname, sourcePath);
const starterFiles = listPublicSongs(root).map(({ folder }) => ({
  from: path.relative(__dirname, folder),
  to: sourcePath + '/' + path.basename(folder),
  filter: ['*-song.txt', 'song.ini', 'notes.txt', 'links.txt', 'learn/practice-plan.txt']
}));

module.exports = { ...build, ...project, extraResources: [...build.extraResources, ...starterFiles] };
