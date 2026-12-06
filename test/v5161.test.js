const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');

test('the public-domain menus copy one song and keep the Songs list compact', () => {
  const desktop = read('index.html'), web = read('web/app.html'), main = read('main.js');
  assert.doesNotMatch(desktop, /libCopyPublic|Copy the whole public-domain library/);
  assert.doesNotMatch(web, /copyAllPublic|Copy the whole library/);
  assert.match(desktop, /Copy to my library[^\n]+copyPublicSongs\(song\.title\)/);
  assert.match(web, /<div class="song-actions"><button class="song-practise"[\s\S]*?<button class="song-more"/);
  assert.match(web, /<button id="publicSongCopy"[^>]*>Copy to my library<\/button>/);
  assert.match(main, /if \(typeof title !== 'string' \|\| !title\.trim\(\)\) throw/);
});
