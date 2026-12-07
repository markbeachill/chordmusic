// ChordMusic web player: the offline copy (4.45). Written by web/make.js into web/out/sw.js, with
// the version and the files filled in. Once the player has been opened with a connection, it
// opens and plays with none: the page, the starter songs, the sounds, the icons and the fonts.
// The page and the song list come from the network when it's there (so updates arrive), from
// the copy when it isn't; the sounds and icons from the copy.
const VERSION = '__VERSION__';
const HASHES = __FILES__;            // 5.2: each file and its fingerprint
const FILES = Object.keys(HASHES);
// 5.17: the copies are named after this app. ukemusic's web player is on the same website and named
// its copies "ukemusic-…" too, and each deleted the other's as "an old copy". ChordMusic's own older
// copies (5.16 and before, also "ukemusic-…") are told apart by the address of the files in them.
const PREFIX = '__CACHE_PREFIX__-';
const CACHE = PREFIX + VERSION;
const FONTS = PREFIX + 'fonts';
const LEGACY = 'ukemusic-';
async function oursFromBefore(key) {
  if (!key.startsWith(LEGACY) || key === LEGACY + 'fonts') return false;
  try {
    const scope = self.registration ? self.registration.scope : new URL('./', self.location.href).href;
    const requests = await (await caches.open(key)).keys();
    return requests.length > 0 && requests.every((r) => r.url.startsWith(scope));
  } catch (_e) { return false; }
}
const LIST = './offline-files.json'; // kept in each copy: the fingerprints it was made from

// 5.2: a new copy takes the files that haven't changed from the copy before, and fetches only the
// rest, so a website update doesn't download the sounds (and everything else) again
async function fillCopy() {
  const cache = await caches.open(CACHE);
  const old = [];
  for (const key of await caches.keys()) {
    if (key === CACHE || key === FONTS || !(key.startsWith(PREFIX) || await oursFromBefore(key))) continue;
    try {
      const c = await caches.open(key);
      const list = await c.match(LIST);
      if (list) old.push({ cache: c, hashes: await list.json() });
    } catch (_e) { /* an old copy that can't be read: fetch instead */ }
  }
  await Promise.all(FILES.map(async (file) => {
    for (const o of old) {
      if (o.hashes[file] !== HASHES[file]) continue;
      const hit = await o.cache.match(file);
      if (hit) { await cache.put(file, hit); return; }
    }
    const response = await fetch(new Request(file, { cache: 'no-cache' }));
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    await cache.put(file, response);
  }));
  await cache.put(LIST, new Response(JSON.stringify(HASHES), { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(fillCopy().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(async (keys) => {
      const old = [];
      for (const k of keys) {
        if (k === CACHE || k === FONTS) continue;
        if (k.startsWith(PREFIX) || await oursFromBefore(k)) old.push(k);
      }
      return Promise.all(old.map((k) => caches.delete(k)));
    })
    .then(() => self.clients.claim()));
});

// the network, but not for ever: on a weak connection the copy answers after a few seconds
function fresh(request, wait = 4000) {
  return new Promise((resolve) => {
    let done = false;
    const fallback = () => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('./'));
    const timer = setTimeout(() => { if (!done) { done = true; fallback().then(resolve); } }, wait);
    fetch(request).then((response) => {
      if (response && response.ok) { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {}); }
      if (!done) { done = true; clearTimeout(timer); resolve(response); }
    }).catch(() => { if (!done) { done = true; clearTimeout(timer); fallback().then(resolve); } });
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Google Fonts: the copy at once, refreshed behind it
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(caches.open(FONTS).then((cache) => cache.match(request).then((hit) => {
      const net = fetch(request).then((response) => { if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone()); return response; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' || url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(fresh(request));
    return;
  }
  event.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).then((response) => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {}); }
    return response;
  })));
});
