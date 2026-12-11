// The Stage copy fitted to pages (4.54), for a music stand with no page to turn. Runs in the page
// that prints it (main.js renderPdf, printStyle 'stage2' or 5.7 'stage1'): main.js runs this file
// there, then calls UkeTwoPager.fit(...).
//
// The document holds the song more than once (renderer: twoPagerDocument): each version is a
// <div class="tp-variant" data-cols="1|2" data-once="0|1" data-chords="own|in">, the same song
// laid out for one column or two, with every chorus or repeated choruses as "as before", and
// (5.7, one page only) with the chords in the words. fit() tries these in order and keeps the
// first that fits (stepsFor):
//   1. one column, the usual spacing, the text as big as it will go (down to the smallest size);
//   2. one column, the gaps closed up (blank lines gone, less space between parts);
//   3. two columns a page, gaps closed;
//   4. the same with repeated choruses printed once (if the song has any), one column then two;
//   one page only (5.7):
//   5. the chords in the words, rather than above them;
//   6. smaller chord shapes;
//   7. the part names as small labels in the margin, rather than a line of their own;
//   8. still too long: the text below the smallest size (down to floorPx), and small: true.
// "2 pages" (5.7) is the biggest text on two pages or fewer; before 5.7 the two-page copy went on
// one page whenever it could at the smallest size, which could make the text smaller than needed.
// At each step the text is the biggest size, in half-pixel steps, that fits. A part (verse,
// chorus…) is never split across columns or pages unless it's taller than a whole column.
// 5.12: the page filled. The text may now grow past the Stage size (up to growPx) as long as no
// line breaks that didn't already (a long line wrapping, a row of chords too wide for the
// column); then whatever room is left on the page goes between the lines and the parts, so the
// copy reaches the bottom margin rather than stopping part-way down.
//   -> { cols, once, spacing, px, pages, fits, limit, chordsIn, diagrams, headings, small, spread }
(function (root) {
  const GUTTER = 22; // between the two columns (px)

  // The blocks a version is made of: what comes before the first part (title, chord shapes,
  // strum) spans the page at the top of page 1; then each part; then the shorthand key, if any.
  // 5.17.1: a song with no part names ([[Verse]], [[Chorus]]) has no parts, and all its lines
  // used to count as the top of the page: they were never measured against the page, so the
  // copy came out at the biggest size, cut off at the foot of page 1. Now the top of the page
  // stops at the first line of the song, and lines that aren't in a part are made into parts
  // of their own, one for each run of lines between blank lines (tp-loose).
  const isLine = (el) => el.matches('.line-group') && !el.querySelector('.strum-box') && el.textContent.trim() !== '';
  const isBlank = (el) => el.matches('.line-group') && !el.querySelector('.strum-box') && el.textContent.trim() === '';
  function blocksOf(variant) {
    const head = [];
    const parts = [];
    let seenPart = false;
    let loose = null;
    const end = () => { loose = null; };
    for (const el of [...variant.children]) {
      if (el.matches('.song-section')) { seenPart = true; end(); parts.push(el); continue; }
      if (!seenPart && !isLine(el)) { head.push(el); continue; }
      seenPart = true;
      if (isLine(el) || (loose && isBlank(el))) {
        if (!loose) {
          loose = document.createElement('div');
          loose.className = 'song-section tp-loose';
          parts.push(loose);
        }
        loose.append(el.cloneNode(true));
        // a blank line ends the run (it stays with it: hidden once the gaps are closed)
        if (isBlank(el)) end();
      } else { end(); parts.push(el); }
    }
    return { head, parts };
  }

  // How tall each element is, laid out in a column this wide (with its margins)
  function heights(nodes, width, probe) {
    probe.style.width = `${width}px`;
    probe.replaceChildren(...nodes.map((n) => n.cloneNode(true)));
    const out = [];
    let last = probe.getBoundingClientRect().top;
    // the space each one takes, margins and all, measured from one to the next
    const marker = document.createElement('div');
    marker.style.cssText = 'height:0;margin:0;padding:0;clear:both';
    probe.append(marker);
    const kids = [...probe.children];
    // 5.12: one that isn't shown (display: none, as blank lines are once the gaps are closed)
    // takes no room; its box is all zeros, which used to throw the measure out by a page
    const shown = (el) => el === marker || el.getClientRects().length > 0;
    for (let i = 0; i < kids.length - 1; i += 1) {
      if (!shown(kids[i])) { out.push(0); continue; }
      let j = i + 1;
      while (!shown(kids[j])) j += 1;
      const next = kids[j].getBoundingClientRect().top;
      out.push(Math.max(0, next - last));
      last = next;
    }
    return out;
  }

  // A part taller than a column is split between its lines (its heading stays with the first)
  function splitPart(part, width, colH, probe) {
    const lines = [...part.children];
    const hs = heights(lines, width, probe);
    const pieces = [];
    let cur = [];
    let h = 0;
    lines.forEach((line, i) => {
      if (cur.length && h + hs[i] > colH && !(cur.length === 1 && cur[0].matches('h2, h3, .section'))) {
        pieces.push(cur); cur = []; h = 0;
      }
      cur.push(line); h += hs[i];
    });
    if (cur.length) pieces.push(cur);
    return pieces.map((nodes) => {
      const piece = part.cloneNode(false);
      piece.classList.add('tp-piece');
      piece.append(...nodes.map((n) => n.cloneNode(true)));
      return piece;
    });
  }

  /** Lay a version out in pages: [{ head: [nodes], cols: [[nodes]...] }] */
  function pack(variant, { W, H, cols, probe, longPart = LONG_PART }) {
    // eslint-disable-next-line no-shadow
    const LONG_PART = longPart; // 5.61: less on one page (LONG_PART_ONE_PAGE)
    const { head, parts } = blocksOf(variant);
    const colW = cols === 2 ? Math.floor((W - GUTTER) / 2) : W;
    const headH = head.length ? heights(head, W, probe).reduce((a, b) => a + b, 0) : 0;
    let blocks = parts.map((p) => p.cloneNode(true));
    let hs = heights(blocks, colW, probe);
    // split anything taller than a whole column
    const fullH = H;
    const out = [];
    blocks.forEach((b, i) => {
      if (hs[i] > fullH - 4 && b.matches('.song-section')) for (const piece of splitPart(b, colW, fullH - 8, probe)) out.push(piece);
      else out.push(b);
    });
    blocks = out;
    hs = heights(blocks, colW, probe);
    const pages = [];
    // 5.17.1: anything that can't fit where it goes (the top of the page taller than the page, a
    // block taller than a column that can't be split) would be cut off in print: counted, so a
    // layout with any is never taken as fitting
    let over = headH > H + 1 ? 1 : 0;
    let page = { head: head.map((n) => n.cloneNode(true)), cols: [[]], room: H - headH };
    let colRoom = page.room;
    pages.push(page);
    const queue = blocks.map((b, i) => [b, hs[i]]);
    while (queue.length) {
      let [b, h] = queue.shift();
      // (5.17.1: or under the top of page 1, where a column has less than a whole page's room)
      if (h > colRoom && (page.cols[page.cols.length - 1].length || colRoom < H)) {
        // 5.12: a long part (over a third of a column: a song with few headings has long ones)
        // starts in the room that's left and goes on in the next column, rather than leaving
        // that room empty; a short part keeps together
        const split = h > H * LONG_PART && b.matches('.song-section') ? splitAt(b, colW, colRoom, probe) : null;
        if (split) {
          page.cols[page.cols.length - 1].push(split.first);
          colRoom = 0;
          [b, h] = [split.rest, heights([split.rest], colW, probe)[0]];
        }
        if (page.cols.length < cols) { page.cols.push([]); colRoom = page.room; } else {
          page = { head: [], cols: [[]], room: H };
          pages.push(page);
          colRoom = H;
        }
        if (split && h > colRoom) { queue.unshift([b, h]); continue; }
      }
      if (h > colRoom + 1) over += 1;
      page.cols[page.cols.length - 1].push(b);
      colRoom -= h;
    }
    return { pages, colW, over };
  }

  // 5.12: a part may break between its lines when it's taller than this share of a column
  const LONG_PART = 0.35;
  // 5.61: on one page, a shorter part may break too (at least 4 lines a side, as before), so the
  // second column fills up rather than ending with room to spare while the first is full (the text
  // is then as big as the room allows)
  const LONG_PART_ONE_PAGE = 0.18;

  // 5.12: a part split so its first piece fits in `room`: { first, rest }, or null when fewer
  // than two lines (besides its heading) would fit on either side
  function splitAt(part, width, room, probe) {
    const lines = [...part.children];
    const piece = (nodes, i) => {
      const el = part.cloneNode(false);
      el.classList.add('tp-piece');
      if (i) el.classList.add('tp-rest');
      el.append(...nodes.map((n) => n.cloneNode(true)));
      return el;
    };
    const visible = (nodes) => nodes.filter((n) => !n.matches('h2, h3, .section') && n.textContent.trim()).length;
    // the most lines whose piece (margins and all) fits the room
    const fits = (k) => heights([piece(lines.slice(0, k), 0)], width, probe)[0] <= room;
    let lo = 0;
    let hi = lines.length - 1;
    while (hi > 1 && visible(lines.slice(hi)) < 2) hi -= 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid; else hi = mid - 1;
    }
    if (lo < 2 || visible(lines.slice(0, lo)) < 2) return null;
    return { first: piece(lines.slice(0, lo), 0), rest: piece(lines.slice(lo), 1) };
  }

  // 5.7: the levers a step pulls: spacing ('normal' | 'tight'), the chord shapes ('normal' |
  // 'small') and the part names ('normal' | 'labels': small, sideways in the margin)
  // (the chords in the words: the Stage format's CSS goes by <html data-stage-format>, so that
  // changes to 'compact' with them, and back)
  let ownFormat;
  function setSize(px, step) {
    const d = document.documentElement.dataset;
    if (ownFormat === undefined) ownFormat = d.stageFormat || '';
    if (ownFormat) d.stageFormat = step.chords === 'in' ? 'compact' : ownFormat;
    document.documentElement.style.setProperty('--stage-size', `${px}px`);
    d.tpSpacing = step.spacing;
    d.tpDiagrams = step.diagrams || 'normal';
    d.tpHeadings = step.headings || 'normal';
    document.documentElement.style.setProperty('--tp-spread', '0');
  }

  // 5.12: how many lines break, laid out at the size set now: each line of words that runs onto a
  // second row, and each row of chords (a table, a tab block) wider than its column
  function breaksIn(variant, colW, probe) {
    probe.style.width = `${colW}px`;
    probe.replaceChildren(...blocksOf(variant).parts.map((n) => n.cloneNode(true)));
    let n = 0;
    for (const el of probe.querySelectorAll('.inline-line, .lyric-line, .lyrics')) {
      const h = el.getBoundingClientRect().height;
      if (!h) continue;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      n += Math.max(0, Math.round(h / lh) - 1);
    }
    for (const el of probe.querySelectorAll('table, pre, .tab-block')) if (el.getBoundingClientRect().width > colW + 1) n += 1;
    // 5.61: and each row of tab, which comes in more rows as the text grows (src fitTabs)
    n += variant.querySelectorAll('[data-tp-tab]').length;
    return n;
  }

  /**
   * The steps to try, in order, for a page limit. Two pages (and before 5.7, both): the usual
   * spacing, gaps closed, two columns, repeated choruses once. 5.7, one page: then the chords in
   * the words, then smaller chord shapes, then the part names as small labels in the margin.
   */
  function stepsFor(limit, { hasOnce, hasIn }) {
    const steps = [
      { cols: 1, once: '0', spacing: 'normal' },
      { cols: 1, once: '0', spacing: 'tight' },
      { cols: 2, once: '0', spacing: 'tight' }
    ];
    if (hasOnce) steps.push({ cols: 1, once: '1', spacing: 'tight' }, { cols: 2, once: '1', spacing: 'tight' });
    if (limit !== 1) return steps.map((s) => ({ chords: 'own', ...s }));
    const once = hasOnce ? '1' : '0';
    const chords = hasIn ? 'in' : 'own';
    if (hasIn) steps.push({ cols: 1, once, spacing: 'tight', chords }, { cols: 2, once, spacing: 'tight', chords });
    for (const cols of [1, 2]) steps.push({ cols, once, spacing: 'tight', chords, diagrams: 'small' });
    for (const cols of [1, 2]) steps.push({ cols, once, spacing: 'tight', chords, diagrams: 'small', headings: 'labels' });
    return steps.map((s) => ({ chords: 'own', ...s }));
  }

  /**
   * fit({ W, H, minPx, maxPx, pages, floorPx })
   *   pages 2 (5.7: "Stage PDF, 2 pages"): the biggest text that goes on two pages or fewer
   *   pages 1 (5.7: "Stage PDF, 1 page"): always one page; past every lever the text goes below
   *           minPx (down to floorPx), and small says so
   */
  // 5.61: tab, fitted to the column. A tab block is printed in a fixed-width font, as wide as it
  // was written: in a column (or at a bigger size) a row of four bars was wider than the column,
  // and the browser either let it run off or scaled the whole block down. Now each tab block is
  // split at its bar lines into rows that fit the column at the size being tried, the chord names
  // on the line above a row and the words on the line below going with it (as src/tab.js wrapTab
  // does for other prints). And each piece is a line of its own, so a long block can go on in the
  // next column or page, as words do.
  const TAB_STRING = /^(\s*[A-Ga-g][#♯b♭]?\s*[|:])(.*)$/;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tabLineHtml = (line) => {
    const m = line.match(TAB_STRING);
    if (!m) return esc(line);
    const body = esc(m[2]).replace(/-+/g, (d) => `<span class="tab-dash">${d}</span>`).replace(/[0-9]+/g, (d) => `<span class="tab-fret">${d}</span>`);
    return `<span class="tab-string">${esc(m[1])}</span>${body}`;
  };
  const chordsOnly = (t) => t.trim().split(/\s+/).every((w) => /^([A-G][#b♯♭]?[a-z0-9+#°ø()]*(\/[A-G][#b]?)?|N\.?C\.?|[|%x\d]+)$/.test(w));
  /** Tab text split at bar lines into rows of at most `chars` characters: [{ lines, gap }, …] */
  function tabPieces(text, chars) {
    const items = [];
    for (const line of text.split('\n')) {
      const m = line.match(TAB_STRING);
      if (m) {
        const last = items[items.length - 1];
        if (last && last.kind === 'system') last.lines.push({ label: m[1], body: m[2] });
        else items.push({ kind: 'system', lines: [{ label: m[1], body: m[2] }] });
      } else items.push({ kind: 'text', text: line });
    }
    const isText = (it) => it && it.kind === 'text' && it.text.trim() !== '';
    const below = new Map();
    const above = new Map();
    items.forEach((it, i) => {
      const next = items[i + 1];
      if (it.kind === 'system' && isText(next) && !(chordsOnly(next.text) && items[i + 2] && items[i + 2].kind === 'system')) below.set(i, i + 1);
    });
    const belowSet = new Set(below.values());
    items.forEach((it, i) => { if (it.kind === 'system' && isText(items[i - 1]) && !belowSet.has(i - 1)) above.set(i, i - 1); });
    const taken = new Set([...belowSet, ...above.values()]);
    // each piece: { lines, gap } (gap: a blank line above it, as written or between split rows)
    const pieces = [];
    let loose = [];
    let gap = false;
    const flush = () => { if (loose.some((l) => l.trim())) { pieces.push({ lines: loose, gap }); gap = false; } loose = []; };
    items.forEach((it, i) => {
      if (it.kind === 'text') {
        if (taken.has(i)) return;
        if (it.text.trim()) loose.push(it.text); else { flush(); gap = true; }
        return;
      }
      flush();
      const pre = Math.max(...it.lines.map((l) => l.label.length));
      const room = Math.max(8, chars - pre);
      const body = it.lines[0].body;
      const cuts = [];
      let a = 0;
      while (a < body.length) {
        let b = Math.min(body.length, a + room);
        if (b < body.length) {
          let at = -1;
          for (let c = b; c > a; c -= 1) if (it.lines.every((l) => l.body[c - 1] === '|')) { at = c; break; }
          // no bar line in reach: between notes (a dash on every string), never through a number
          if (at < 0) for (let c = b; c > a + 1; c -= 1) if (it.lines.every((l) => !/[0-9]/.test(l.body[c - 1] || '') || !/[0-9]/.test(l.body[c] || ''))) { at = c; break; }
          if (at > a) b = at;
        }
        cuts.push([a, b]);
        a = b;
      }
      if (!cuts.length) cuts.push([0, 0]);
      const top = above.has(i) ? items[above.get(i)].text : null;
      const foot = below.has(i) ? items[below.get(i)].text : null;
      const pad = ' '.repeat(pre);
      const cut = (line, x, y, last) => {
        const piece = last ? line.slice(pre + x) : line.slice(pre + x, pre + y);
        return piece.trim() ? `${pad}${piece}`.replace(/\s+$/, '') : null;
      };
      cuts.forEach(([x, y], n) => {
        const last = n === cuts.length - 1;
        const out = [];
        if (top !== null) { const t = cut(top, x, y, last); if (t) out.push(t); }
        for (const l of it.lines) out.push(`${l.label}${l.body.slice(x, y)}`);
        if (foot !== null) { const f = cut(foot, x, y, last); if (f) out.push(f); }
        pieces.push({ lines: out, gap: gap || n > 0 });
        gap = false;
      });
    });
    flush();
    return pieces;
  }

  // the tab blocks of each version, as written: { key, text } (taken once, before any fitting)
  let tabKeys = 0;
  function markTabs(variant) {
    for (const pre of [...variant.querySelectorAll('.line-group > pre.tab')]) {
      const group = pre.parentElement;
      if (group.children.length !== 1 || group.dataset.tpTab) continue;
      tabKeys += 1;
      tabSource.set(String(tabKeys), { text: pre.textContent, group: group.cloneNode(false), pre: pre.cloneNode(false) });
      group.dataset.tpTab = String(tabKeys);
      group.dataset.tpTabFirst = '1';
    }
  }
  const tabSource = new Map();
  // how wide a character of tab is now (the size, the font, View → Tab → Size), in px
  // (and how much narrower a part is than its column: the part names in the margin take room)
  function tabCharW(probe) {
    const section = document.createElement('div');
    section.className = 'song-section';
    const group = document.createElement('div');
    group.className = 'line-group';
    const pre = document.createElement('pre');
    pre.className = 'tab';
    pre.style.cssText = 'display:inline-block;margin:0;padding:0;border:0';
    pre.textContent = '-'.repeat(40);
    group.append(pre);
    section.append(group);
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;visibility:hidden;width:2000px';
    holder.append(section);
    probe.append(holder);
    const w = pre.getBoundingClientRect().width / 40;
    const cs = getComputedStyle(section);
    const inset = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    holder.remove();
    return { w: w || 10, inset };
  }
  // every tab block of a version split again into rows that fit `width`
  function fitTabs(variant, width, probe) {
    if (!variant || !variant.querySelector('[data-tp-tab]')) return;
    const { w, inset } = tabCharW(probe);
    const chars = Math.max(10, Math.floor((width - inset - 4) / w));
    if (variant.dataset.tpTabChars === String(chars)) return;
    variant.dataset.tpTabChars = String(chars);
    for (const first of [...variant.querySelectorAll('[data-tp-tab-first]')]) {
      const key = first.dataset.tpTab;
      const src = tabSource.get(key);
      const groups = tabPieces(src.text, chars).map(({ lines, gap }, i) => {
        const g = src.group.cloneNode(false);
        g.dataset.tpTab = key;
        if (i) g.classList.add(gap ? 'tp-tab-more' : 'tp-tab-next'); else g.dataset.tpTabFirst = '1';
        const p = src.pre.cloneNode(false);
        p.innerHTML = lines.map(tabLineHtml).join('\n');
        g.append(p);
        return g;
      });
      groups.slice(0, -1).forEach((g) => g.classList.add('tp-tab-cont'));
      const old = [...variant.querySelectorAll(`[data-tp-tab="${key}"]`)];
      first.replaceWith(...groups);
      for (const o of old) if (o !== first) o.remove();
    }
  }

  function fit({ W, H, minPx = 16, maxPx = 20, pages: limit = 2, floorPx = 8, growPx = maxPx, spreadEm = 0.6, cols: wantCols = 'auto', capPx = 0 } = {}) {
    // 5.61: Biggest (Export → Stage on 1 or 2 pages): the text grows no bigger than capPx
    if (capPx > 0) {
      const cap = Math.max(minPx, capPx);
      maxPx = Math.min(maxPx, cap);
      growPx = Math.min(growPx, cap);
    }
    ownFormat = undefined;
    const variants = [...document.querySelectorAll('.tp-variant')];
    variants.forEach(markTabs);
    const probe = document.createElement('div');
    probe.className = 'tp-probe';
    document.body.append(probe);
    const chordsOf = (v) => v.dataset.chords || 'own';
    const find = (step) => variants.find((v) => Number(v.dataset.cols) === step.cols && v.dataset.once === step.once && chordsOf(v) === step.chords) || null;
    const hasOnce = variants.some((v) => v.dataset.once === '1');
    const hasIn = variants.some((v) => chordsOf(v) === 'in');
    const allSteps = stepsFor(limit, { hasOnce, hasIn });
    // 5.61: Columns chosen (Export → Stage on 1 or 2 pages): only the layouts with that many
    // columns, unless none of them fits (then every layout, and colsChanged says so)
    const forced = Number(wantCols) === 1 || Number(wantCols) === 2 ? Number(wantCols) : 0;
    let steps = forced ? allSteps.filter((st) => st.cols === forced) : allSteps;
    let longPart = LONG_PART;
    const longPartOf = () => longPart;
    const colWOf = (step) => (step.cols === 2 ? Math.floor((W - GUTTER) / 2) : W);
    // the size, and the tab split again to fit the column at it
    const sizeTo = (px, step) => {
      setSize(px, step);
      fitTabs(find(step), colWOf(step), probe);
    };
    const pagesAt = (step, px) => {
      sizeTo(px, step);
      const { pages, over } = pack(find(step), { W, H, cols: step.cols, probe, longPart: longPartOf(step) });
      return pages.length + (over ? 1 : 0);
    };
    // the biggest text (half-pixel steps) from lo to hi at which a step goes on `limit` pages
    const biggest = (step, lo, hi, n) => {
      if (pagesAt(step, hi) <= n) return hi;
      while (hi - lo > 0.5) {
        const mid = Math.round(((lo + hi) / 2) * 2) / 2;
        if (pagesAt(step, mid) <= n) lo = mid; else hi = mid;
      }
      return lo;
    };
    // 5.12: the biggest text from px up to growPx that still goes on n pages with no more lines
    // broken than at px
    // the top of the page (title, chord shapes, strum): what's taller for its size than at the
    // start has broken onto another line
    const headShape = (step, px2) => {
      sizeTo(px2, step);
      const { head } = blocksOf(find(step));
      return head.length ? heights(head, W, probe).map((h) => h / px2) : [];
    };
    const grow = (step, px, n) => {
      const head0 = headShape(step, px);
      sizeTo(px, step);
      const base = breaksIn(find(step), colWOf(step), probe);
      const headOk = (size) => headShape(step, size).every((r, i) => r <= head0[i] * 1.06 + 0.5 / size);
      const ok = (size) => headOk(size) && pagesAt(step, size) <= n && breaksIn(find(step), colWOf(step), probe) <= base;
      let lo = px;
      let hi = growPx;
      if (ok(hi)) return hi;
      while (hi - lo > 0.5) {
        const mid = Math.round(((lo + hi) / 2) * 2) / 2;
        if (ok(mid)) lo = mid; else hi = mid;
      }
      return lo;
    };
    // The first layout (in the order above) that fits on `n` pages at the smallest size, with
    // the biggest text that still fits
    const fitIn = (n, list = steps) => {
      for (const step of list) {
        if (!find(step)) continue;
        if (pagesAt(step, minPx) > n) continue;
        let px = biggest(step, minPx, maxPx, n);
        // 5.12: room to spare at the Stage size: bigger still, while no line breaks that didn't
        if (px >= maxPx && growPx > maxPx) px = grow(step, px, n);
        return { ...step, px };
      }
      return null;
    };
    let chosen = fitIn(limit);
    let small = false;
    let colsChanged = false;
    if (!chosen && forced) {
      // the columns asked for won't go on the pages at the smallest size: the other number of
      // columns, if that would (1 page: the levers come first, below)
      const other = fitIn(limit, allSteps);
      if (other) { chosen = other; colsChanged = true; }
    }
    if (!chosen && limit === 1) {
      // 5.7: one page whatever it takes: every lever, then text below the smallest size
      const smallest = (list) => {
        let best = null;
        for (const step of list.slice(-2)) {
          if (!find(step) || pagesAt(step, floorPx) > 1) continue;
          const px = biggest(step, floorPx, minPx, 1);
          if (!best || px > best.px) best = { ...step, px };
        }
        return best;
      };
      let best = smallest(steps);
      // 5.61: not even then in the columns asked for: the other number, if that goes on one page
      if (!best && forced) { best = smallest(allSteps); if (best) colsChanged = true; }
      if (best) { chosen = best; small = true; }
    }
    if (!chosen) {
      // too long even at the smallest size: the fewest pages
      let best = null;
      const px = limit === 1 ? floorPx : minPx;
      for (const step of steps) {
        if (!find(step)) continue;
        const n = pagesAt(step, px);
        if (!best || n < best.n) best = { ...step, px, n };
      }
      chosen = best;
      small = limit === 1;
    }
    // 5.61: one page in two columns: the layout is chosen as before, then shorter parts may go on in
    // the next column too, so the second column fills and the text grows into the room
    if (limit === 1 && chosen.cols === 2 && !small) {
      longPart = LONG_PART_ONE_PAGE;
      if (pagesAt(chosen, chosen.px) <= 1) {
        let px = biggest(chosen, chosen.px, Math.max(chosen.px, maxPx), 1);
        if (px >= maxPx && growPx > maxPx) px = grow(chosen, px, 1);
        chosen = { ...chosen, px: Math.max(px, chosen.px) };
      } else longPart = LONG_PART;
    }
    sizeTo(chosen.px, chosen);
    // 5.12: the room left at the foot of the page shared out between the lines (--tp-spread: a
    // gap under each line, as a share of the text size), as much as keeps the same number of
    // pages: on two pages, parts move over to the second page as the first one opens out
    let spread = 0;
    if (spreadEm > 0) {
      const layoutOf = (em) => {
        document.documentElement.style.setProperty('--tp-spread', String(em));
        const { pages: ps, over } = pack(find(chosen), { W, H, cols: chosen.cols, probe, longPart: longPartOf(chosen) });
        if (over) return -1;
        // one column: the same number of pages; two: the same number of columns used, too
        return ps.length * 10 + ps[ps.length - 1].cols.length;
      };
      const want = layoutOf(0);
      let lo = 0;
      let hi = spreadEm;
      if (want < 0) hi = 0; // 5.17.1: already more than fits: no room to share out
      else if (layoutOf(hi) === want) lo = hi;
      else while (hi - lo > 0.02) {
        const mid = (lo + hi) / 2;
        if (layoutOf(mid) === want) lo = mid; else hi = mid;
      }
      spread = Math.floor(lo * 100) / 100;
      document.documentElement.style.setProperty('--tp-spread', String(spread));
    }
    const { pages, colW } = pack(find(chosen), { W, H, cols: chosen.cols, probe, longPart: longPartOf(chosen) });
    probe.remove();
    // the pages themselves, in place of the versions
    const book = document.createElement('div');
    book.className = 'tp-book';
    for (const p of pages) {
      const el = document.createElement('div');
      el.className = 'tp-page';
      el.style.height = `${H}px`;
      if (p.head.length) {
        const head = document.createElement('div');
        head.className = 'tp-head';
        head.append(...p.head);
        el.append(head);
      }
      const row = document.createElement('div');
      row.className = `tp-cols tp-cols-${chosen.cols}`;
      row.style.gap = `${GUTTER}px`;
      for (const c of p.cols) {
        const col = document.createElement('div');
        col.className = 'tp-col';
        col.style.width = `${colW}px`;
        col.append(...c);
        row.append(col);
      }
      el.append(row);
      book.append(el);
    }
    for (const v of variants) v.remove();
    document.body.append(book);
    // anything wider than its column (a strum box, a long tab line) is scaled down to fit it
    // (5.12: and a strum box at the top of the page wider than the page, now the text can grow)
    for (const col of book.querySelectorAll('.tp-col, .tp-head')) {
      const room = col.matches('.tp-head') ? W : colW;
      for (const el of col.querySelectorAll('.strum-box, pre, table, .tab-block')) {
        const w = el.getBoundingClientRect().width;
        if (w > room + 1) el.style.zoom = String(Math.max(0.5, room / w));
      }
    }
    return {
      wantCols: forced || 'auto', colsChanged: colsChanged && chosen.cols !== forced,
      cols: chosen.cols, once: chosen.once === '1', spacing: chosen.spacing, px: chosen.px, pages: pages.length, fits: pages.length <= limit,
      limit, chordsIn: chosen.chords === 'in', diagrams: chosen.diagrams || 'normal', headings: chosen.headings || 'normal', small, spread
    };
  }

  const api = { fit, pack, stepsFor, breaksIn, blocksOf, tabPieces, GUTTER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UkeTwoPager = api;
})(typeof window !== 'undefined' ? window : globalThis);
