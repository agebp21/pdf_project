/* The real MyFlipbook screens the home tutorial ("Cara buat katalog", assets/home-guide.js, steps 02-05) shows, so that it shows the
   app as it is (owner, 7 Dec 2026: "UI-nya semua persis di flipbook"). Drives flipbook.html and library.html of a local server with
   the account, library, share and export-viewer answers faked, in Indonesian and English, and saves full-window PNGs (1000x760,
   2x) in <tmp>/mf-guide-shots. tools/guide-crop.py then cuts them into assets/guide/<id|en>/*.webp.
   Run again whenever the sidebar, the add window, the reader buttons, My Library or the share window change:
     python server.py --port 8080        (another shell)
     node tools/guide-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080.
   The sample book is the Nivora catalog of assets/samples/catalog-1 (12 pages, with an invisible text layer so it isn't read as a scan). */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const PDF = path.join(OUT, 'katalog-nivora-home.pdf'), NAME = 'katalog-nivora-home.pdf';
const LANGS = (process.env.LANGS || 'id,en').split(',');
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 // a PDF with real (invisible) text over the pictures, so it is read as a digital file and not as a scan (no OCR card in the sidebar)
 { const pg = await b.newPage(); const words = 'Furniture Catalog Nivora Home beautiful spaces for everyday living sofa table chair lamp shelf rug bed desk cabinet oak linen walnut price order WhatsApp delivery showroom collection 2026 '.repeat(3);
   const html = '<style>@page{size:910px 1286px;margin:0}body{margin:0}.p{position:relative;width:910px;height:1286px;page-break-after:always;overflow:hidden}.p img{width:910px;height:1286px;display:block}.p span{position:absolute;left:30px;top:30px;width:850px;font:18px Arial;color:transparent}</style>'
     + Array.from({length: 12}, (_, i) => '<div class="p"><img src="data:image/webp;base64,' + fs.readFileSync(path.join(ROOT, 'assets/samples/catalog-1/page-' + String(i + 1).padStart(2, '0') + '.webp')).toString('base64') + '"><span>' + words + '</span></div>').join('');
   await pg.setContent(html); await pg.waitForTimeout(800); await pg.pdf({ path: PDF, width: '910px', height: '1286px', printBackground: true }); await pg.close(); }
 for (const lang of LANGS) {
  const ctx = await b.newContext({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); localStorage.setItem('mf-flipbook-guide-off', '1'); localStorage.setItem('mf-flipbook-guide-show', 'false'); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/capabilities', async r => { const res = await r.fetch(); const j = await res.json(); j.paywall = false; j.entitlements = ['ai', 'library', 'share', 'export']; r.fulfill({ json: j }); });
  // the export viewer is served to members only: hand it over from the disk
  await p.route('**/assets/export/**', r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); if (!fs.existsSync(f)) return r.continue(); r.fulfill({ body: fs.readFileSync(f), contentType: /\.js$/.test(f) ? 'text/javascript' : /\.css$/.test(f) ? 'text/css' : 'text/html' }); });
  let saved = false;
  await p.route('**/api/library/save', r => { saved = true; r.fulfill({ json: { id: 'b1' } }); });
  await p.route('**/api/library/b1/cover', async r => { if (r.request().method() === 'POST') return r.fulfill({ json: {} });
    r.fulfill({ body: fs.readFileSync(path.join(ROOT, 'assets/samples/catalog-1/page-01.webp')), contentType: 'image/webp' }); });
  await p.route(/\/api\/library$/, r => r.fulfill({ json: { books: saved ? [{ id: 'b1', title: 'katalog-nivora-home', folder: null, hasCover: true, pageCount: 12, updatedAt: Date.now() / 1000 - 90, createdAt: Date.now() / 1000 - 90, size: 3200000, exports: [] }] : [], folders: [],
    usage: { books: saved ? 1 : 0, maxBooks: 10, bytes: 3200000, maxBytes: 524288000, plan: 'pro', planName: 'Pro' } } }));
  await p.route('**/api/share', r => r.fulfill({ json: { id: 'k8d2Qm4Z', url: '/s/k8d2Qm4Z', title: 'katalog-nivora-home' } }));
  const boxes = {};
  const box = async (state, sel) => { boxes[state + ' ' + sel] = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }, sel); };
  const shot = async name => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  await p.goto(BASE + '/flipbook.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1800);
  const skip = await p.$('text=Lewati'); if (skip) { try { await skip.click({ timeout: 1500 }); } catch (e) {} }
  await shot('1-empty'); await box('empty', '#add-file');
  await p.click('#add-file'); await p.waitForTimeout(600);
  await shot('2-modal');
  await box('modal', '#add-drop'); await box('modal', '.add-card');
  await p.evaluate(() => document.getElementById('add-drop').classList.add('is-over')); await shot('3-over');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.getElementById('add-dialog'); if (d && !d.hidden) document.getElementById('add-close').click(); });
  await p.setInputFiles('#pdf-file', { name: NAME, mimeType: 'application/pdf', buffer: fs.readFileSync(PDF) });
  await p.waitForTimeout(6000);
  await shot('4-cover'); for (const sel of ['#save-library', '#next', '#fullscreen', '#share-link-top', '#bookmark', '.controls']) await box('cover', sel);
  await p.click('#next'); await p.waitForTimeout(1500); await shot('5-spread');
  await p.click('#home'); await p.waitForTimeout(1500);
  await p.click('#save-library'); await p.waitForTimeout(2500); await shot('6-saved'); await box('saved', '#save-library'); await box('saved', '#archive-status');
  // share (a fresh book is not needed: the popup works on the open one)
  await p.click('#share-link-top'); await p.waitForTimeout(6000);
  await p.evaluate(() => { const u = document.getElementById('share-popup-url'); if (u) u.value = 'https://myflipbookpro.com/s/k8d2Qm4Z'; });
  await shot('7-share'); await box('share', '.share-card'); await box('share', '#share-popup-copy');
  await p.click('#share-popup-copy').catch(() => {}); await p.waitForTimeout(500); await shot('8-copied');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.goto(BASE + '/library.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await shot('9-library'); await box('library', '.book'); fs.writeFileSync(path.join(OUT, `boxes-${lang}.json`), JSON.stringify(boxes, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close();
 }
 await b.close(); })();
