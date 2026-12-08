'use strict';
// 5.19.0: "Add from the Songbook": find a public-domain song in the ChordMusic Songbook and bring
// it in. The Songbook publishes catalogue-v2.json (songs, each with its arrangements and a ZIP for
// ChordMusic). Only the Songbook's own site is ever fetched, and only its song ZIPs are opened.
// Used by the website (web/app.html) and the desktop app (index.html).
const SONGBOOK_SITE = 'https://markbeachill.github.io/chordmusic-songs/';
const CATALOGUE_URL = SONGBOOK_SITE + 'catalogue-v2.json';
const { songbookZipUrl } = require('./song-files');

const plain = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Songs for a search: every word typed must appear in the title, an alternate title or the writer.
// Title starts rank first. An empty search lists the first `limit` songs in the Songbook's order.
function searchCatalogue(catalogue, query, limit = 30) {
  const works = catalogue && Array.isArray(catalogue.songs) ? catalogue.songs : [];
  const words = plain(query).split(' ').filter(Boolean);
  const hits = [];
  for (const work of works) {
    const arrangements = (work.arrangements || [])
      .map((a) => ({ id: a.id, label: a.label || '', url: SONGBOOK_SITE + String(a.chordMusic || '') }))
      .filter((a) => songbookZipUrl('#import=' + a.url));
    if (!arrangements.length || !work.title) continue;
    const titles = [work.title, ...(work.alternateTitles || [])].map(plain);
    const haystack = [...titles, plain(work.by)].join(' ');
    if (!words.every((w) => haystack.includes(w))) continue;
    const rank = !words.length ? 2 : titles.some((t) => t.startsWith(words.join(' '))) ? 0 : titles.some((t) => t.includes(words.join(' '))) ? 1 : 2;
    hits.push({ rank, hit: { id: work.id, title: work.title, by: work.by || '', arrangements } });
  }
  return hits.map((h, i) => ({ ...h, i })).sort((a, b) => a.rank - b.rank || a.i - b.i).slice(0, limit).map((h) => h.hit);
}

// The Songbook's catalogue, fetched once. `fetchImpl` is fetch (injected so it can be tested).
let cached = null;
async function loadCatalogue(fetchImpl = fetch) {
  if (cached) return cached;
  const response = await fetchImpl(CATALOGUE_URL, { credentials: 'omit' });
  if (!response.ok) throw new Error('the Songbook answered ' + response.status);
  const data = await response.json();
  if (!data || !Array.isArray(data.songs)) throw new Error('the Songbook list is not in the expected form');
  cached = data;
  return data;
}

// A song's ZIP, as the bytes the importers read: { name, bytes }.
async function loadSongZip(url, fetchImpl = fetch) {
  if (!songbookZipUrl('#import=' + url)) throw new Error('that is not a Songbook song');
  const response = await fetchImpl(url, { credentials: 'omit' });
  if (!response.ok) throw new Error('the Songbook answered ' + response.status);
  return { name: url.split('/').pop(), bytes: new Uint8Array(await response.arrayBuffer()) };
}

// Fill `list` with the matching songs: a button for each song, or one for each arrangement when a
// song has more than one ("Strummer" first). Only text is inserted, never HTML.
function renderResults(list, hits, onPick) {
  const doc = list.ownerDocument;
  list.textContent = '';
  if (!hits.length) {
    const none = doc.createElement('li');
    none.className = 'songbook-none';
    none.textContent = 'No song found. Try a shorter word, or the writer.';
    list.appendChild(none);
    return;
  }
  for (const hit of hits) {
    const item = doc.createElement('li');
    const info = doc.createElement('div');
    info.className = 'songbook-hit';
    const name = doc.createElement('strong');
    name.textContent = hit.title;
    info.appendChild(name);
    if (hit.by) info.appendChild(doc.createTextNode(' ' + hit.by));
    item.appendChild(info);
    for (const arrangement of hit.arrangements) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'songbook-add';
      button.textContent = hit.arrangements.length > 1 && arrangement.label ? 'Add: ' + arrangement.label : 'Add';
      button.addEventListener('click', () => onPick(arrangement.url, hit.title));
      item.appendChild(button);
    }
    list.appendChild(item);
  }
}

module.exports = { SONGBOOK_SITE, CATALOGUE_URL, searchCatalogue, loadCatalogue, loadSongZip, renderResults };
