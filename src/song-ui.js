// Shared browser-side behaviour for the desktop and web song workspaces.
(function (root) {
  function createSaveQueue({ read, write, status = () => {} }) {
    let revision = 0, saved = 0, pending = null;
    return {
      get dirty() { return revision !== saved; },
      changed() { revision += 1; status('saving'); },
      flush() {
        if (pending) return pending;
        pending = (async () => {
          while (saved !== revision) {
            const current = revision;
            // Freeze this attempt; typing during a write belongs to the next attempt.
            const snapshot = JSON.parse(JSON.stringify(read()));
            let ok = false;
            try { ok = (await write(snapshot)) !== false; } catch (_error) { /* keep dirty */ }
            if (!ok) { status('failed'); return false; }
            saved = current;
          }
          status('saved');
          return true;
        })().finally(() => { pending = null; });
        return pending;
      }
    };
  }
  // 4.57: a song's settings as one string, to tell whether they changed since the last save.
  // The order of keys, a number vs the same number as text, empty values and the settings
  // format number are not differences.
  function settingsKey(settings) {
    const norm = (value) => {
      if (value === undefined || value === null || value === '') return undefined;
      if (Array.isArray(value)) return value.map(norm);
      if (typeof value === 'object') {
        const out = {};
        for (const key of Object.keys(value).sort()) {
          if (key === 'settings_format') continue;
          const v = norm(value[key]);
          if (v !== undefined) out[key] = v;
        }
        return Object.keys(out).length ? out : undefined;
      }
      return String(value);
    };
    return JSON.stringify(norm(settings) || {});
  }
  function deletionInfo(song, linked) {
    const title = song?.title || 'this song';
    if (linked && song?.cloud?.folder) return {
      label: 'Archive in shared Dropbox',
      note: 'This archives the song in the shared Dropbox folder at the next sync. Other devices and folder members are affected. Restore it from Archived songs in Dropbox or the desktop library.',
      confirm: `Archive “${title}” in the shared Dropbox folder? It will leave this device and move to Archived songs when synced. This affects other devices and folder members.`
    };
    return { label: 'Remove from this device', note: 'It goes to Recently deleted, below the song list, for 30 days: bring it back from there.', confirm: `Remove “${title}” from this device? It stays in Recently deleted, below the song list, for 30 days.` };
  }
  // 5.20: Recently deleted (the web player): a song you delete is kept on this device for 30 days,
  // newest first, so it can come back. Pure helpers; the list itself is kept by the page.
  const BIN_DAYS = 30;
  const DAY = 24 * 60 * 60 * 1000;
  /** The list without entries older than 30 days (or broken ones) */
  function binPurge(list, now = Date.now()) {
    return (Array.isArray(list) ? list : []).filter((e) => e && e.song && typeof e.song.title === 'string' && typeof e.deletedAt === 'number' && now - e.deletedAt < BIN_DAYS * DAY);
  }
  /** Add a deleted song (a copy); one entry per song id, the newest kept */
  function binAdd(list, song, extra = {}, now = Date.now()) {
    const entry = { key: `${song.id}-${now}`, song: JSON.parse(JSON.stringify(song)), deletedAt: now, ...extra };
    return [entry, ...binPurge(list, now).filter((e) => e.song.id !== song.id)];
  }
  /** Take one entry out by its key: { entry, list } */
  function binTake(list, key) {
    const all = Array.isArray(list) ? list : [];
    return { entry: all.find((e) => e && e.key === key) || null, list: all.filter((e) => !e || e.key !== key) };
  }
  /** "today", "yesterday", "3 days ago"; and how many days are left */
  function binWhen(entry, now = Date.now()) {
    const days = Math.floor((now - entry.deletedAt) / DAY);
    const ago = days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
    return { ago, left: Math.max(0, BIN_DAYS - days) };
  }
  // 5.21: Back up everything (the web player). When you last backed up, in words, and whether to
  // remind you: songs changed since, and 30 days or more since the last backup (or since this
  // device first opened ChordMusic), and not put off ("Not now") in the last 30 days.
  function backupAgo(last, now = Date.now()) {
    if (!last) return '';
    const days = Math.floor((now - last) / DAY);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 14) return `${days} days ago`;
    if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
    return `${Math.floor(days / 30)} months ago`;
  }
  function backupDue({ last = 0, firstSeen = 0, lastChange = 0, putOff = 0, now = Date.now() } = {}) {
    if (!lastChange || lastChange <= last) return false;
    const since = last || firstSeen || now;
    if (now - since < BIN_DAYS * DAY) return false;
    return !putOff || now - putOff >= BIN_DAYS * DAY;
  }
  /** What a Back up everything file holds, in words: "12 songs, 2 setlists, practice and settings" */
  function backupContents(data = {}) {
    const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
    const parts = [n((data.songs || []).length, 'song')];
    if ((data.setlists || []).length) parts.push(n(data.setlists.length, 'setlist'));
    if (data.practice) parts.push('practice');
    if (data.settings) parts.push('settings');
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  }
  function enterOverlay(element) {
    const previous = document.activeElement;
    const changed = [];
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children || []) {
        if (sibling !== node && !['SCRIPT', 'STYLE', 'LINK'].includes(sibling.tagName)) {
          changed.push([sibling, sibling.inert]); sibling.inert = true;
        }
      }
    }
    element.setAttribute('aria-modal', 'true'); element.setAttribute('tabindex', '-1');
    const visible = () => [...element.querySelectorAll('button, a[href], input, select, summary, [tabindex="0"]')].filter((el) => !el.disabled && el.getClientRects().length);
    const trap = (event) => {
      if (event.key !== 'Tab' || document.querySelector('dialog[open]')) return;
      const items = visible(); const first = items[0], last = items[items.length - 1];
      if (!items.length) { event.preventDefault(); element.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === element)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    element.addEventListener('keydown', trap);
    (visible()[0] || element).focus();
    return () => {
      element.removeEventListener('keydown', trap);
      for (const [el, inert] of changed.reverse()) el.inert = inert;
      if (previous?.isConnected) previous.focus();
    };
  }
  function memoryPlayLabel(stage) {
    return stage === 'numbers' ? 'Play with chord numbers' : stage === 'none' ? 'Play without chords' : 'Play with fewer chords';
  }
  function setControlLabel(button, text) {
    if (!button.classList.contains('rib-button')) { button.textContent = text; return; }
    let label = button.querySelector('.rib-button-label');
    if (!label) {
      label = document.createElement('span'); label.className = 'rib-button-label';
      for (const node of [...button.childNodes]) if (node.nodeType === 3) node.remove();
      button.append(label);
    }
    label.textContent = text;
    button.classList.toggle('rib-button-wide', text.length > 21);
  }
  function updateTransport(player) {
    const label = player.playing ? (player.paused ? 'Resume' : 'Pause') : 'Play';
    for (const id of ['playButton', 'quickPlay', 'pickPlayButton', 'karaokePlay', 'playBtn']) {
      const button = document.getElementById(id);
      if (button) { setControlLabel(button, label); button.disabled = false; }
    }
    for (const id of ['quickStop', 'stopButton', 'pickStopButton', 'karaokeStop']) {
      const button = document.getElementById(id);
      if (button) button.disabled = !player.playing;
    }
  }
  const api = { createSaveQueue, settingsKey, deletionInfo, BIN_DAYS, binPurge, binAdd, binTake, binWhen, backupAgo, backupDue, backupContents, enterOverlay, updateTransport, memoryPlayLabel, setControlLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UkeSongUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
