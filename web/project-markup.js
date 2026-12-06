const { name, siteUrl, repoUrl } = require('../src/project');

// The checked-in pages show the upstream project. Render them for the current build.
const upstreamSite = "https://markbeachill.github.io/chordmusic/";
const upstreamRepo = "https://github.com/markbeachill/chordmusic";
const upstreamName = /\bChordMusic\b/g;

function replaceProject(text, displayName = name) {
  return text.replaceAll(upstreamSite, () => siteUrl).replaceAll(upstreamRepo, () => repoUrl)
    .replace(upstreamName, () => displayName);
}

function markup(text) {
  const escaped = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  return text.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/gi).map((part, index) => {
    if (index % 2 === 0) return replaceProject(part, escaped);
    if (!/^<script\b[^>]*type="application\/ld\+json"/i.test(part)) return part;
    const jsonName = JSON.stringify(name).slice(1, -1).replace(/</g, "\\u003c");
    return replaceProject(part, jsonName);
  }).join('');
}

module.exports = { markup, replaceProject };
