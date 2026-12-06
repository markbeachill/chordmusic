const { build, project } = require('./package.json');

module.exports = { ...build, ...project };
