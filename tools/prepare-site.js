const fs = require('fs');
const path = require('path');
const { markup, replaceProject } = require('../web/project-markup');

function prepareSite(repo, output) {
  fs.cpSync(path.join(repo, 'site'), output, { recursive: true });
  for (const file of fs.readdirSync(output, { recursive: true })) {
    if (!/\.html$|^sitemap\.xml$/.test(file)) continue;
    const dest = path.join(output, file);
    const text = fs.readFileSync(dest, 'utf8');
    fs.writeFileSync(dest, file.endsWith('.html') ? markup(text) : replaceProject(text));
  }
  fs.cpSync(path.join(repo, 'web', 'out'), path.join(output, 'app'), { recursive: true });
  fs.rmSync(path.join(output, 'app', 'ukemusic-web.html'), { force: true });
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Pass an output folder for the prepared site.');
  prepareSite(path.join(__dirname, '..'), path.resolve(process.argv[2]));
}

module.exports = { prepareSite };
