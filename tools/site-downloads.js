// Point the home page's download buttons at the newest installers as the website is published, so they
// download the file even before (or without) the page's script asking GitHub. Run by web.yml:
//   node tools/site-downloads.js _site
// If GitHub doesn't answer, the buttons stay on the releases page and the website is still published.
const fs = require('fs');
const path = require('path');

// The address of each button's file (data-file is the end of its name) in the newest release that has it
function pointDownloads(html, releases) {
  const out = releases.filter((rel) => !rel.draft && !rel.prerelease);
  return html.replace(/<a [^>]*data-file="([^"]+)"[^>]*>/g, (tag, end) => {
    const file = out.flatMap((rel) => rel.assets || []).find((a) => a.state === 'uploaded' && a.name.endsWith(end));
    return file ? tag.replace(/href="[^"]*"/, () => `href="${file.browser_download_url}"`) : tag;
  });
}

async function main(site) {
  const repo = process.env.GITHUB_REPOSITORY || 'markbeachill/chordmusic';
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'site-downloads' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const page = path.join(site, 'index.html');
  const html = pointDownloads(fs.readFileSync(page, 'utf8'), await res.json());
  fs.writeFileSync(page, html);
  for (const [tag] of html.matchAll(/<a [^>]*data-file="[^"]+"[^>]*>/g)) console.log(/href="([^"]*)"/.exec(tag)[1]);
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Pass the prepared site\'s folder.');
  main(path.resolve(process.argv[2])).catch((e) => console.log(`::warning::Download buttons left on the releases page: ${e.message}`));
}

module.exports = { pointDownloads };
