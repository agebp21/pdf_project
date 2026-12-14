/* The real MyFlipbook screens the home tutorial "Cara membuat e-book" (assets/home-guide.js, the "Buku" slot) shows, so that it shows the
   app as it is (owner, 7 Dec 2026: "kasih tutorial create ebook"). Drives notebook.html?mode=book (Buat Buku) and flipbook.html of a local
   server with the account, the AI (/api/ask: outline and chapter text) and the PDF maker (/api/convert/html-to-pdf) faked, in Indonesian and
   English, and saves full-window PNGs (1280x800, 2x; the flipbook ones 1100x825) in <tmp>/mf-guide-shots (b*-*.png). Each tutorial picture is
   framed around the control the cursor visits: crops-book-<lang>.json (read by tools/guide-crop.py, which cuts assets/guide/<id|en>/book-*.webp)
   and points-book.json (the cursor and ring places, to paste into the bk() calls of assets/home-guide.js).
   Run again whenever Buat Buku (the four steps Theme, Chapters, Cover, Print; sources, outline, chapter rows, export buttons) changes:
     python server.py --port 8080        (another shell)
     node tools/guide-book-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
const POINTS = {};
// the example: a beginner's travel guide (the "Buku" sample of the home page is a travel book, Jelajah Nusantara)
const TEXT = {
  id: {
    title: 'Jelajah Yogyakarta', sub: 'Panduan wisata untuk pemula', about: 'Sejarah singkat kota, musim terbaik untuk berkunjung, dan cara tiba.', prompt: 'Buatkan buku panduan wisata Yogyakarta untuk pemula, 6 bab', file: 'panduan-wisata-diy.pdf',
    chapters: ['Kenali Jogja', 'Pusat kota', 'Candi & alam', 'Kuliner', 'Oleh-oleh', 'Tips hemat'],
    chapter: 'Yogyakarta adalah kota budaya yang mudah dijelajahi. Jarak antartempat wisatanya dekat, transportasinya beragam, dan suasananya ramah bagi pelancong pemula.\n\nKenali dulu sejarah singkat kota, musim terbaik untuk berkunjung, dan cara tiba dengan kereta, pesawat, atau bus.\n\nSiapkan dua sampai empat hari agar Anda sempat menikmati kota tanpa terburu-buru.'
  },
  en: {
    title: 'Exploring Yogyakarta', sub: 'A travel guide for beginners', about: 'A short history of the city, the best season to visit and how to get there.', prompt: 'Write a beginner travel guide to Yogyakarta, 6 chapters', file: 'yogyakarta-travel-guide.pdf',
    chapters: ['Meet Jogja', 'Old town', 'Temples', 'Local food', 'Souvenirs', 'Budget tips'],
    chapter: 'Yogyakarta is a cultural city that is easy to explore. The sights are close together, transport is varied, and the mood is friendly to first-time travellers.\n\nStart with a short history of the city, the best season to visit, and how to arrive by train, plane or bus.\n\nPlan two to four days so you can enjoy the city without hurrying.'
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
  await ctx.route('**/api/team', r => r.fulfill({ json: { books: [] } }));
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); localStorage.setItem('mf-flipbook-guide-off', '1'); localStorage.setItem('mf-flipbook-guide-show', 'false'); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/capabilities', async r => { const res = await r.fetch(); const j = await res.json(); j.paywall = false; j.entitlements = ['ai', 'library', 'share', 'export']; r.fulfill({ json: j }); });
  await p.route('**/api/ask', async r => {
    const body = JSON.parse(r.request().postData() || '{}'); await new Promise(k => setTimeout(k, 600));
    if (body.createFromPrompt === 'outline') return r.fulfill({ json: { answer: D.chapters.map((t, i) => (i + 1) + '. ' + t).join('\n'), citations: [] } });
    r.fulfill({ json: { answer: /deskripsi singkat|short description/i.test(body.question || '') ? D.about : D.chapter, citations: [] } });
  });
  await p.route('**/api/convert/html-to-pdf', async r => {
    await maker.setContent(r.request().postData() || '<p>-</p>'); await maker.waitForTimeout(500);
    r.fulfill({ body: await maker.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }), contentType: 'application/pdf' });
  });
  const crops = {};
  // the pointer rests at the edge before each shot: no button looks hovered
  const shot = async name => { await p.mouse.move(2, 600); await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  // one tutorial picture: a 4:3 piece of the shot around the control `el`; its place (for the ring and the cursor) in percent of the piece
  const frame = async (out, src, el, { w = 500, W = 1280, H = 800, whole = false, under = null } = {}) => {
    const h = w * 3 / 4, r = el ? await el.boundingBox() : null;
    let x = 0, y = 0;
    if (!whole) {
      x = !r ? 278 : r.x + r.width / 2 < 280 ? 0 : r.x + r.width / 2 < 770 ? Math.min(Math.max(270, 530 - w / 2), W - w) : W - w;
      y = Math.round(Math.min(Math.max(r ? (under === null ? r.y + r.height / 2 - h * 0.62 : r.y + r.height + under - h) : 72, 72), H - h));      // under: room kept below the control
    }
    x = Math.round(x);
    crops[out] = [src, [x, y, w, h], whole ? 0.75 : 650 / w];
    if (!r) return null;
    const pc = (v, full) => Math.round(v / full * 1000) / 10;
    const box = [pc(r.x - x, w), pc(r.y - y, h), pc(r.width, w), pc(r.height, h)];
    return [Math.round((box[0] + box[2] * 0.6) * 10) / 10, Math.round((box[1] + box[3] * 0.65) * 10) / 10, ...box];
  };
  const point = async (key, ...args) => { const v = await frame(key, ...args); if (v) (POINTS[key] ||= {})[lang] = v; };
  const centre = async loc => { await loc.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); };
  const rest = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  // the two cover pictures the writer "uploads"
  const art = async back => { const pg = await b.newPage({ viewport: { width: 620, height: 877 } });
    await pg.setContent(`<body style="margin:0;width:620px;height:877px;background:linear-gradient(160deg,#1f6258,#0f3b34);color:#f3ecc8;font-family:Georgia,serif;position:relative;overflow:hidden">
      <i style="position:absolute;width:560px;height:560px;border-radius:50%;background:#e8a23a;right:-190px;bottom:-200px;opacity:.9"></i><i style="position:absolute;width:420px;height:420px;border-radius:50%;background:#ffffff14;left:-160px;bottom:40px"></i>
      ${back ? `<p style="position:absolute;left:60px;right:60px;top:110px;font-size:30px;line-height:1.6">${D.about}</p>` : `<h1 style="position:absolute;left:60px;right:60px;top:110px;font-size:74px;line-height:1.1;margin:0">${D.title}</h1><p style="position:absolute;left:62px;right:60px;top:330px;font:600 24px Arial">${D.sub}</p>`}</body>`);
    const buf = await pg.screenshot(); await pg.close(); return { name: back ? 'belakang.png' : 'depan.png', mimeType: 'image/png', buffer: buf }; };

  await p.goto(BASE + '/notebook.html?mode=book', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // 01: a new book; the theme and the title
  await rest(); await shot('b0-start');
  await point('book-new-a', 'b0-start', p.locator('button', { hasText: lang === 'id' ? 'Buku baru' : 'New book' }).first(), { w: 600 });
  await p.fill('#book-prompt', D.prompt); await p.fill('#draft-title', D.title); await p.fill('#book-subtitle', D.sub);
  await centre(p.locator('#book-title-gen')); await rest(); await shot('b1-title');
  await point('book-new-b', 'b1-title', p.locator('#book-title-gen'));
  // 02: the reading source, then Generate
  await p.evaluate(() => { document.querySelector('#refs-collapse').open = true; });
  await p.setInputFiles('#refs-file', { name: D.file, mimeType: 'application/pdf', buffer: fs.readFileSync(ref) }); await p.waitForTimeout(3500);
  await centre(p.locator('#refs-pdf')); await rest(); await shot('b2-sources');
  await point('book-src-a', 'b2-sources', p.locator('#refs-pdf'));
  await point('book-src-b', 'b2-sources', p.locator('#book-outline'), { w: 600 });
  // 03: the outline; a chapter opened: what it covers, its sub chapters
  await p.click('#book-outline'); await p.waitForTimeout(2000);
  const dialog = p.locator('.mfd-back button'); if (await dialog.count()) { await dialog.last().click(); await p.waitForTimeout(1200); }
  await rest(); await shot('b3-rows');
  const first = p.locator('#book-chapters .book-chapter').first();
  await point('book-out-a', 'b3-rows', first.locator('.chap-edit'));
  await first.locator('.chap-edit').click(); await p.waitForTimeout(800);
  await centre(p.locator('.chap-panel .cm-ai').first()); await rest(); await shot('b3-panel');
  await point('book-out-b', 'b3-panel', p.locator('.chap-panel .cm-ai').first());
  await p.locator('.chap-panel .cm-ai').first().click(); await p.waitForTimeout(1500);
  await p.locator('.chap-panel .cm-sub-add').click(); await p.locator('.chap-panel .cm-sub').fill(lang === 'id' ? 'Musim terbaik' : 'Best season');
  await centre(p.locator('.chap-panel .cmd-done')); await rest(); await shot('b3-save');
  await point('book-out-c', 'b3-save', p.locator('.chap-panel .cmd-done'), { w: 600 });
  await p.locator('.chap-panel .cmd-done').click(); await p.waitForTimeout(1200);
  // 04: a chapter written with AI
  await centre(first); await rest(); await shot('b4-before');
  await point('book-wr-a', 'b4-before', first.locator('.chap-gen'));
  await first.locator('.chap-gen').click(); await p.waitForTimeout(3000); await centre(first); await rest(); await shot('b4-done');
  await point('book-wr-b', 'b4-done', p.locator('#book-chapters .chap-state.done').first());
  await p.click('[data-draft-view="text"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const h = [...document.querySelectorAll('#draft-text *')].find(e => /^(Bab|Chapter)\s*1(?!\d)/i.test(e.textContent.trim()) && e.textContent.trim().length < 60); if (!h) return; let box = h.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement; if (box) box.scrollTop += h.getBoundingClientRect().top - 262; window.scrollTo(0, 0); });      // the chapter's start, under the format bar
  await p.waitForTimeout(500);
  await rest(); await shot('b4-text');
  await point('book-wr-c', 'b4-text', p.locator('[data-draft-view="text"]'));
  await p.click('[data-draft-view="pages"]'); await p.waitForTimeout(800);
  // 05: the cover: two pictures, then Save
  await p.locator('.phase-step').nth(2).click(); await p.waitForTimeout(1500); await rest(); await shot('b5-empty');
  await point('book-ed-a', 'b5-empty', p.locator('#fase3 .slot[data-slot="cover"]'), { w: 540, under: 40 });
  await p.setInputFiles('#cover-image', await art(false)); await p.waitForTimeout(1200);
  await p.setInputFiles('#back-image', await art(true)); await p.waitForTimeout(2000); await rest(); await shot('b5-cover');
  await point('book-ed-b', 'b5-cover', p.locator('#fase3 .slot[data-slot="back"]'), { w: 540, under: 40 });
  // 06: printing, then Jadikan Flipbook
  await p.click('#f3-save'); await p.waitForTimeout(1500);
  await centre(p.locator('#print-inside')); await rest(); await shot('b6-print');
  await point('book-fb-a', 'b6-print', p.locator('#print-inside'));
  await p.setViewportSize({ width: 1100, height: 825 }); await p.waitForTimeout(800);
  await centre(p.locator('#draft-to-flipbook').first());
  await p.locator('#draft-to-flipbook').first().click(); await p.waitForURL('**/flipbook.html**', { timeout: 60000 }); await p.waitForTimeout(7000);
  const skip = await p.$('text=Lewati'); if (skip) { try { await skip.click({ timeout: 1500 }); } catch (e) {} }
  await shot('b7-flipbook');
  await point('book-fb-b', 'b7-flipbook', p.locator('#next'), { w: 1100, W: 1100, H: 825, whole: true });
  await p.click('#next'); await p.waitForTimeout(1500); await p.click('#next'); await p.waitForTimeout(1800); await shot('b8-chapter');
  await frame('book-fb-c', 'b8-chapter', null, { w: 1100, whole: true });
  fs.writeFileSync(path.join(OUT, `crops-book-${lang}.json`), JSON.stringify(crops, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close(); await maker.close();
 }
 fs.writeFileSync(path.join(OUT, 'points-book.json'), JSON.stringify(POINTS));
 await b.close(); })();
