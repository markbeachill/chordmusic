#!/usr/bin/env node
// 5.64.0: the website before 5.64 (the "previous site"), kept at /old/ as a frozen copy.
// Run once, from a build of the old site (node web/make.js on 5.63.1), to write site/old/:
//   node tools/old-site.js
// Each page keeps its words and look. Links between its own pages stay inside old/; links to
// pictures, the gallery, the web player (app/) and downloads go to the live site, one folder up.
// Every page gets a line at the top that points to the new site, a canonical address of its own
// and "noindex", so search engines send people to the new pages. Don't edit site/old/ by hand.
const fs = require('fs');
const path = require('path');
const SITE = path.join(__dirname, '..', 'site');
const OUT = path.join(SITE, 'old');
const SITE_URL = 'https://markbeachill.github.io/chordmusic/';

function oldPages() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(SITE, full).split(path.sep).join('/');
      if (e.isDirectory()) { if (!/^(old|gallery|img)$/.test(rel)) walk(full); }
      else if (e.name.endsWith('.html')) out.push(rel);
    }
  })(SITE);
  return out.sort();
}

const BANNER_CSS = '.old-site-note { margin: 0; padding: 8px 16px; border-bottom: 1px solid #becaca; font: 14px/1.5 system-ui, sans-serif; text-align: center; }';

function convert(rel, pages) {
  let html = fs.readFileSync(path.join(SITE, rel), 'utf8');
  const depth = rel.split('/').length - 1;            // practice/index.html is one folder down
  const up = '../'.repeat(depth);
  // links and pictures: a page of the old site stays in old/; anything else is one folder up
  html = html.replace(/((?:href|src)=")([^"]*)"/gi, (all, attr, ref) => {
    if (!ref || /^(#|[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(ref)) return all;
    const [p, rest = ''] = ref.split(/(?=[?#])/);
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), p || path.posix.basename(rel)));
    const asPage = target.endsWith('/') || target === '.' ? path.posix.join(target, 'index.html') : (pages.includes(target + '/index.html') ? target + '/index.html' : target);
    if (pages.includes(asPage.replace(/^\.\//, ''))) return all;
    return `${attr}../${ref}"`;
  });
  html = html.replace(/(<link rel="canonical" href=")https:\/\/markbeachill\.github\.io\/chordmusic\/([^"]*)"/, (_m, a, p) => `${a}${SITE_URL}old/${p}"`);
  html = html.replace(/(<meta property="og:url" content=")https:\/\/markbeachill\.github\.io\/chordmusic\/([^"]*)"/, (_m, a, p) => `${a}${SITE_URL}old/${p}"`);
  html = html.replace(/<meta name="google-site-verification"[^>]*>\n?/, '');
  html = html.replace(/<head>/i, '<head>\n<meta name="robots" content="noindex">');
  html = html.replace(/<\/style>/i, `${BANNER_CSS}\n</style>`);
  const target = rel.replace(/(^|\/)index\.html$/, '$1');
  html = html.replace(/<body([^>]*)>/i, (b) => `${b}\n<p class="old-site-note">This is the previous ChordMusic website, kept for reference. <a href="${up}../${target}">Go to the new website</a>.</p>`);
  return html;
}

if (require.main === module) {
  const pages = oldPages();
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const rel of pages) {
    const dest = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, convert(rel, pages));
  }
  console.log('old site:', pages.length, 'pages in site/old/');
}
module.exports = { convert, oldPages };
