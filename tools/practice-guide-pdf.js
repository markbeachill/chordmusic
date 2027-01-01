#!/usr/bin/env node
// The website's My Practice guide as one PDF to download and print: site/practice-guide.pdf.
// It's the website's pages (PRACTICE_GUIDE_PAGES in web/pages.js) one after another on A4, with page
// numbers where the pages have links. So change the words there, never here, then run:
//
//   npm run practice-guide-pdf        (a few seconds; needs playwright and pdfjs-dist, like the pictures)
//
// npm run practice-pictures makes it again by itself when it has finished. The PDF ends with a mark of the
// words it was made from, and test/practice-guide.test.js fails if the guide's words have changed since.
// The app gives the same PDF: My Practice → Exercises, at the foot (5.76.0). The desktop app has it inside, the
// web player opens the website's.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const PDF = path.join(SITE, 'practice-guide.pdf');

const CSS = `
@page { size: A4; margin: 14mm 14mm 16mm; }
:root { --line: #d1d5db; --muted: #4b5563; }
* { box-sizing: border-box; }
body { font: 10.5pt/1.45 system-ui, "Segoe UI", Arial, sans-serif; color: #111827; background: #fff; margin: 0; }
a { color: #1d4ed8; text-decoration: none; }
h1 { font-size: 20pt; line-height: 1.2; margin: 0 0 2mm; } h2 { font-size: 13pt; line-height: 1.3; margin: 0 0 1mm; } h3 { font-size: 10.5pt; margin: 3mm 0 0.5mm; }
h1, h2, h3 { break-after: avoid; }
p { margin: 0 0 2mm; } .lede { font-size: 12pt; } .muted, .pg-level, figcaption { color: var(--muted); font-size: 9.5pt; }
.part { break-before: page; } .part:first-child { break-before: auto; }
section { margin-top: 6mm; }
.pg-ex { display: grid; grid-template-columns: minmax(0, 1fr) 104mm; gap: 6mm; align-items: start; break-inside: avoid; }
section:has(> .wrap > #all) { break-inside: avoid; }
.part > section:has(> .pg-ex) { border-top: 0.2mm solid var(--line); padding-top: 4mm; margin-top: 4mm; }
.pg-steps { list-style: none; margin: 2mm 0; padding: 0; counter-reset: pg; }
.pg-steps li { counter-increment: pg; position: relative; padding-left: 7.5mm; margin: 0 0 1.5mm; break-inside: avoid; }
.pg-steps li::before { content: counter(pg); position: absolute; left: 0; top: 0; width: 5mm; height: 5mm; border-radius: 50%; background: #111827; color: #fff; font-weight: 700; font-size: 8.5pt; line-height: 5mm; text-align: center; }
img.shot { display: block; width: 100%; height: auto; border: 0.2mm solid var(--line); }
figure { margin: 4mm 0 0; } figure img.shot { width: 150mm; }
.pg-fix { border-collapse: collapse; width: 100%; } .pg-fix tr { break-inside: avoid; }
.pg-fix th, .pg-fix td { padding: 1.5mm 4mm 1.5mm 0; border-bottom: 0.2mm solid var(--line); text-align: left; vertical-align: top; }
.pg-fix tbody th { font-weight: 400; width: 45%; }
.pg-marks { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 2mm 6mm; }
.pg-marks li { display: grid; grid-template-columns: 14mm 1fr; gap: 3mm; align-items: center; break-inside: avoid; }
.pg-mark { display: block; line-height: 6mm; border: 0.5mm solid; border-radius: 1.5mm; text-align: center; font-weight: 700; font-size: 9pt; }
.pg-mark.good { background: #dcfce7; border-color: #15803d; color: #14532d; }
.pg-mark.near { background: #ffedd5; border-color: #c2410c; color: #7c2d12; }
.pg-mark.miss { background: #fff; border-color: #b91c1c; border-style: dashed; color: #b91c1c; }
.pg-hands { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
.pg-hands li { break-inside: avoid; } .pg-hands p { margin: 2mm 0 0; }
.pg-hands .pg-pic { border: 0.2mm solid var(--line); color: #2155b5; padding: 2mm 5mm; } .pg-hands svg { display: block; width: 100%; height: auto; max-height: 34mm; }
.pn { color: var(--muted); white-space: nowrap; }`;

/** The whole guide as one page to print. pageOf: the page each part is on, by its id (the second time round). */
function guidePrintHtml(pageOf = null) {
  const { PRACTICE_GUIDE_PAGES, SITE_URL } = require('../web/pages');
  const idOf = (file) => file.replace(/\.html$/, '');
  const files = PRACTICE_GUIDE_PAGES.map((p) => p.file);
  const parts = PRACTICE_GUIDE_PAGES.map((p) => {
    const body = p.body()
      .replace(/<style>[\s\S]*?<\/style>/g, '')
      .replace(/<p class="pg-pdf">[\s\S]*?<\/p>/g, '')
      .replace(/<div class="cta">[\s\S]*?<\/div>/g, '')
      .replace(/<p><a href="practice-guide\.html">My Practice guide<\/a><\/p>/g, '')          // the way back up
      .replace(/<section><div class="wrap">\s*<p><strong>More exercises:[\s\S]*?<\/section>/g, '')
      .replace(/ Press a picture to see it bigger\. <a [^>]*>How to use an exercise<\/a>\./g, '')
      .replace('Each kind has a page that says', 'The rest of this guide says')
      .replace(/<a class="pg-shot"[^>]*>([\s\S]*?)<\/a>/g, '$1')
      .replace(/ loading="lazy"/g, '')
      .replace(/<h1>/, `<h1 id="${idOf(p.file)}">`)
      .replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, (all, href, text) => {
        const [file, id] = href.split('#');
        if (!files.includes(file)) return /^https?:/.test(href) ? all : `<a href="${SITE_URL}${href}">${text}</a>`;
        const to = id || idOf(file);
        return `<a href="#${to}">${text}</a> <span class="pn">p${pageOf ? pageOf[to] : '00'}</span>`;
      });
    return `<div class="part">${body}</div>`;
  });
  parts[0] = parts[0].replace('</h1>', `</h1>\n<p class="muted">ChordMusic, for ukulele and guitar. Open it in your browser: <a href="${SITE_URL}app/#practice">${SITE_URL.replace(/^https?:\/\//, '')}app/</a></p>`);
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>My Practice guide · ChordMusic</title><style>${CSS}</style></head><body>\n${parts.join('\n')}\n</body></html>`;
}

const wordsMark = () => crypto.createHash('sha256').update(guidePrintHtml()).digest('hex').slice(0, 16);
/** What the PDF was made from: { mark, pages, bytes }, or null if there isn't one */
function pdfInfo() {
  if (!fs.existsSync(PDF)) return null;
  const b = fs.readFileSync(PDF);
  const m = b.toString('latin1', Math.max(0, b.length - 200)).match(/%guide ([0-9a-f]{16}) (\d+) pages/);
  return m ? { mark: m[1], pages: Number(m[2]), bytes: b.length } : null;
}

async function makeGuidePdf() {
  const { chromium } = require('playwright');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-pdf-'));
  const browser = await chromium.launch();
  try {
    const print = async (pageOf) => {
      const file = path.join(dir, 'guide.html');
      fs.writeFileSync(file, guidePrintHtml(pageOf).replace(/src="(img\/[^"]+)"/g, (_m, f) => `src="data:image/webp;base64,${fs.readFileSync(path.join(SITE, f), 'base64')}"`));
      const page = await browser.newPage({ colorScheme: 'light' });
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
      // as JPEGs, which go into the PDF as they are: a WebP is unpacked there, and the file is three times the size
      await page.evaluate(async () => {
        for (const img of document.images) {
          await img.decode();
          const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
          const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
          img.src = c.toDataURL('image/jpeg', 0.82);
          await img.decode();
        }
      });
      const pdf = await page.pdf({
        preferCSSPageSize: true, printBackground: true, tagged: true, outline: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
        footerTemplate: '<div style="width:100%;font:8pt system-ui,Arial,sans-serif;color:#4b5563;padding:0 14mm;display:flex;justify-content:space-between"><span>ChordMusic · My Practice guide</span><span class="pageNumber"></span></div>'
      });
      await page.close();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
      const on = {};
      for (const [id, dest] of Object.entries(await doc.getDestinations())) on[id] = 1 + await doc.getPageIndex(dest[0]);
      const pages = doc.numPages;
      await doc.destroy();
      return { pdf, on, pages };
    };
    const first = await print();
    const done = await print(first.on);
    if (JSON.stringify(first.on) !== JSON.stringify(done.on)) throw new Error('The page numbers moved a heading to another page');
    fs.writeFileSync(PDF, Buffer.concat([done.pdf, Buffer.from(`\n%guide ${wordsMark()} ${done.pages} pages\n`)]));
    return { pages: done.pages, bytes: fs.statSync(PDF).size, on: done.on };
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  makeGuidePdf().then((r) => console.log(`site/practice-guide.pdf: ${r.pages} pages, ${(r.bytes / 1e6).toFixed(1)} MB. Look through it, then build the site: node web/make.js`))
    .catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { guidePrintHtml, wordsMark, pdfInfo, makeGuidePdf };
