/* The real MyFlipbook screens the home tutorial "Cara membuat e-book" (assets/home-guide.js, the "Buku" slot) shows, so that it shows the
   app as it is (owner, 7 Dec 2026: "kasih tutorial create ebook"). Drives notebook.html?mode=book (Buat Buku) and flipbook.html of a local
   server with the account, the AI (/api/ask: outline and chapter text) and the PDF maker (/api/convert/html-to-pdf) faked, in Indonesian and
   English, and saves full-window PNGs (1280x800, 2x; the flipbook ones 1100x825) in <tmp>/mf-guide-shots (b*-*.png) with the boxes of the controls the cursor visits
   (boxes-book-<lang>.json). tools/guide-crop.py then cuts them into assets/guide/<id|en>/book-*.webp.
   Run again whenever Buat Buku (sidebar, cover, sources, outline, chapter rows, view tabs, export buttons) changes:
     python server.py --port 8080        (another shell)
     node tools/guide-book-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
// the example: a beginner's travel guide (the "Buku" sample of the home page is a travel book, Jelajah Nusantara)
const TEXT = {
  id: {
    title: 'Jelajah Yogyakarta', prompt: 'Buatkan buku panduan wisata Yogyakarta untuk pemula, 6 bab', file: 'panduan-wisata-diy.pdf',
    chapters: ['Kenali Jogja', 'Pusat kota', 'Candi & alam', 'Kuliner', 'Oleh-oleh', 'Tips hemat'],
    chapter: 'Yogyakarta adalah kota budaya yang mudah dijelajahi. Jarak antartempat wisatanya dekat, transportasinya beragam, dan suasananya ramah bagi pelancong pemula.\n\nBab ini memperkenalkan sejarah singkat kota, musim terbaik untuk berkunjung, dan cara tiba dengan kereta, pesawat, atau bus.\n\nSiapkan dua sampai empat hari agar Anda sempat menikmati kota tanpa terburu-buru.'
  },
  en: {
    title: 'Exploring Yogyakarta', prompt: 'Write a beginner travel guide to Yogyakarta, 6 chapters', file: 'yogyakarta-travel-guide.pdf',
    chapters: ['Meet Jogja', 'Old town', 'Temples', 'Local food', 'Souvenirs', 'Budget tips'],
    chapter: 'Yogyakarta is a cultural city that is easy to explore. The sights are close together, transport is varied, and the mood is friendly to first-time travellers.\n\nThis chapter gives a short history of the city, the best season to visit, and how to arrive by train, plane or bus.\n\nPlan two to four days so you can enjoy the city without hurrying.'
  }
};
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 for (const lang of LANGS) {
  const D = TEXT[lang];
  // the reference PDF, with real text so that it is read as a digital file
  const ref = path.join(OUT, D.file);
  { const pg = await b.newPage(); await pg.setContent('<style>body{font:16px Arial;margin:40px}</style><h1>Yogyakarta</h1>' + '<p>Yogyakarta Malioboro Keraton Prambanan Parangtritis gudeg bakpia culture history transport train Tugu station travel guide. </p>'.repeat(25));
    await pg.pdf({ path: ref, format: 'A4' }); await pg.close(); }
  const maker = await b.newPage();              // turns the book's HTML into the PDF the real server would make
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); localStorage.setItem('mf-flipbook-guide-off', '1'); localStorage.setItem('mf-flipbook-guide-show', 'false'); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/capabilities', async r => { const res = await r.fetch(); const j = await res.json(); j.paywall = false; j.entitlements = ['ai', 'library', 'share', 'export']; r.fulfill({ json: j }); });
  await p.route('**/api/ask', async r => {
    const body = JSON.parse(r.request().postData() || '{}'); await new Promise(k => setTimeout(k, 600));
    if (body.createFromPrompt === 'outline') return r.fulfill({ json: { answer: D.chapters.map((t, i) => (i + 1) + '. ' + t).join('\n'), citations: [] } });
    r.fulfill({ json: { answer: D.chapter, citations: [] } });
  });
  await p.route('**/api/convert/html-to-pdf', async r => {
    await maker.setContent(r.request().postData() || '<p>-</p>'); await maker.waitForTimeout(500);
    r.fulfill({ body: await maker.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }), contentType: 'application/pdf' });
  });
  const boxes = {};
  const box = async (state, sel) => { boxes[state + ' ' + sel] = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }, sel); };
  // the pointer rests at the edge before each shot: no button looks hovered
  const shot = async name => { await p.mouse.move(2, 600); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  const top = async sel => { await p.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'start' }), sel); await p.waitForTimeout(400); };
  await p.goto(BASE + '/notebook.html?mode=book', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // 01: a new book: the title, then the front cover (Desain + gambar)
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await shot('b0-start'); for (const s of ['.sh-links a[href*="mode=book"]', '#draft-title', '#cover-tools summary', '#book-prompt', '#refs-pdf', '#refs-find']) await box('start', s);
  await p.click('#draft-title', { clickCount: 3 }); await p.keyboard.type(D.title); await p.waitForTimeout(300);
  await p.click('#cover-tools summary'); await p.waitForTimeout(400); await p.click('[data-cover-mode="design"]'); await p.waitForTimeout(700);
  await shot('b1-cover'); for (const s of ['#draft-title', '#cover-tools summary', '[data-cover-mode="none"]', '[data-cover-mode="image"]', '[data-cover-mode="design"]', '#cover-preview']) await box('cover', s);
  await p.click('#cover-tools summary'); await p.waitForTimeout(300);
  // 02: the idea and the reading source
  await p.setInputFiles('#refs-file', { name: D.file, mimeType: 'application/pdf', buffer: fs.readFileSync(ref) }); await p.waitForTimeout(3500);
  await p.fill('#book-prompt', D.prompt); await p.fill('#book-chapters-n', '6'); await p.waitForTimeout(300);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await shot('b2-ide'); for (const s of ['#refs-box', '#refs-pdf', '#refs-find', '#book-prompt', '#book-style', '#book-chapters-n', '#book-outline']) await box('ide', s);
  // 03: the outline: the button, the answer window, the chapter rows
  await p.click('#book-outline'); await p.waitForSelector('.mfd-back', { timeout: 8000 }); await p.waitForTimeout(600);
  await shot('b3-dialog'); await box('dialog', '.mfd-back button:nth-of-type(1)'); await box('dialog', '.mfd-back button:nth-of-type(2)'); await box('dialog', '.mfd-card, .mfd-box, .mfd-back > div');
  await p.click('.mfd-back button >> nth=0'); await p.waitForTimeout(1200);
  await top('#book-outline'); await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await shot('b3-rows'); for (const s of ['#book-chapters', '#book-chapters .book-chapter:nth-child(1)', '#book-chapters .book-chapter:nth-child(1) .chap-gen', '#book-chapters .book-chapter:nth-child(1) input', '#book-chapters .book-chapter:nth-child(1) .chap-up', '#book-add-chapter', '#book-write-all']) await box('rows', s);
  // 04: one chapter written with AI; its text in "Edit teks"
  await p.click('#book-chapters .book-chapter .chap-gen >> nth=0'); await p.waitForTimeout(2500);
  await p.click('[data-draft-view="text"]'); await p.waitForTimeout(1200); await top('#book-outline');
  await shot('b4-written'); for (const s of ['#book-chapters .book-chapter:nth-child(1)', '#draft-status', '[data-draft-view="pages"]', '[data-draft-view="text"]', '[data-draft-view="preview"]', '#draft-docx', '#draft-pdf', '#draft-to-flipbook', '#draft-library']) await box('written', s);
  // 05: the page view
  await p.click('[data-draft-view="pages"]'); await p.waitForTimeout(2500); await top('#draft-title');
  await p.evaluate(() => { for (let e = document.querySelector('#draft-pages'); e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4) e.scrollTop = 1912; }); await p.waitForTimeout(600);
  if (process.env.PROBE) console.log(await p.evaluate(() => { const h = document.querySelector('#draft-pages'); const r = h.shadowRoot || h; const pg = [...r.querySelectorAll('*')].filter(x => x.getBoundingClientRect().height > 400 && x.getBoundingClientRect().width > 300).slice(0, 14); let sc = null; for (let e = h; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4) { sc = e.tagName + '#' + e.id + '.' + e.className + ' top=' + e.scrollTop + ' h=' + e.clientHeight; break; } return sc + ' | ' + pg.map(x => x.tagName + '.' + x.className + ':' + Math.round(x.getBoundingClientRect().top) + '+' + Math.round(x.getBoundingClientRect().height)).join(' ; '); }));
  await shot('b5-pages'); for (const s of ['[data-draft-view="pages"]', '#draft-pages']) await box('pages', s);
  // 06: Jadikan Flipbook: the book opens in the flipbook reader (a 4:3 window, so that the whole window is one picture)
  await p.setViewportSize({ width: 1100, height: 825 }); await p.waitForTimeout(500);
  await p.click('#draft-to-flipbook'); await p.waitForURL('**/flipbook.html**', { timeout: 60000 }); await p.waitForTimeout(6000);
  const skip = await p.$('text=Lewati'); if (skip) { try { await skip.click({ timeout: 1500 }); } catch (e) {} }
  await shot('b6-flipbook'); for (const s of ['#next', '#save-library', '#share-link-top', '#fullscreen', '.controls']) await box('flip', s);
  await p.click('#next'); await p.waitForTimeout(1500); await shot('b7-spread');
  await p.click('#next'); await p.waitForTimeout(1500); await shot('b8-chapter');
  fs.writeFileSync(path.join(OUT, `boxes-book-${lang}.json`), JSON.stringify(boxes, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close(); await maker.close();
 }
 await b.close(); })();
