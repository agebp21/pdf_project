/* The real "AI Ringkasan" screens the home tutorial "Cara meringkas dokumen" (assets/home-guide.js, the "summary" slot) shows
   (owner, 14 Dec 2026: "ini untuk infographic dan tutorial ai ringkasan"), and that slot's cover. Drives notebook.html of a local server
   with the account and the AI (/api/summary, /api/ask) faked, in Indonesian and English, and saves full-window PNGs (1280x800, 2x) in
   <tmp>/mf-guide-shots (s*-*.png, cover-summary.png). Each tutorial picture is framed around the control the cursor visits:
   crops-summary-<lang>.json (read by tools/guide-crop.py, which cuts assets/guide/<id|en>/sum-*.webp and assets/samples/summary/cover.webp)
   and points-summary.json (the cursor and ring places, to paste into the bk() calls of assets/home-guide.js).
   Run again whenever AI Ringkasan (sources, page picking, length and style, the summary's buttons, chat, new document) changes:
     python server.py --port 8080        (another shell)
     node tools/guide-summary-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
const POINTS = {};
// the example: a short study about impulse buying in online shops
const TEXT = {
  id: {
    file: 'riset-belanja-online.pdf', title: 'Belanja Impulsif di Toko Daring',
    heads: ['Latar belakang', 'Metode', 'Diskon', 'Ponsel', 'Kepercayaan', 'Kesimpulan'],
    body: ['Toko daring membuat orang mudah membeli barang tanpa rencana. Studi ini mencari tahu penyebabnya.',
      'Peneliti menyurvei 320 pembeli daring dan mencatat kebiasaan belanja mereka selama tiga bulan.',
      'Potongan harga dengan batas waktu menaikkan pembelian impulsif sebesar 42 persen.',
      'Pembeli lewat ponsel lebih sering membeli tanpa rencana daripada pembeli lewat komputer.',
      'Kepercayaan pada penjual dan kemudahan membayar adalah faktor yang paling kuat.',
      'Penjual perlu memberi informasi yang jujur, dan pembeli perlu memberi jeda sebelum membayar.'],
    summary: 'Studi ini menyurvei 320 pembeli daring untuk mencari penyebab belanja tanpa rencana.\n\nPotongan harga berbatas waktu menaikkan pembelian impulsif sebesar 42 persen, dan pembeli lewat ponsel lebih sering melakukannya.\n\nDua faktor terkuat adalah kepercayaan pada penjual dan kemudahan membayar.',
    q: 'Apa faktor yang paling kuat?', answer: 'Dua faktor yang paling kuat adalah kepercayaan pada penjual dan kemudahan membayar [1].\n\nPotongan harga juga berpengaruh: pembelian impulsif naik 42 persen [2].',
    draft: 'Laporan: Belanja Impulsif di Toko Daring\n\nLatar belakang\nToko daring membuat orang mudah membeli tanpa rencana.\n\nTemuan\nDiskon berbatas waktu menaikkan pembelian impulsif 42 persen. Kepercayaan pada penjual dan kemudahan membayar paling berpengaruh.\n\nKesimpulan\nBeri jeda sebelum membayar.'
  },
  en: {
    file: 'online-shopping-study.pdf', title: 'Impulse Buying in Online Shops',
    heads: ['Background', 'Method', 'Discounts', 'Phones', 'Trust', 'Conclusion'],
    body: ['Online shops make it easy to buy things without a plan. This study looks for the reasons.',
      'The researchers surveyed 320 online shoppers and followed their shopping habits for three months.',
      'Time-limited discounts raised impulse purchases by 42 percent.',
      'Shoppers on phones bought without a plan more often than shoppers on computers.',
      'Trust in the seller and ease of payment were the strongest factors.',
      'Sellers should give honest information, and shoppers should pause before they pay.'],
    summary: 'This study surveyed 320 online shoppers to find why people buy without a plan.\n\nTime-limited discounts raised impulse purchases by 42 percent, and phone shoppers did it more often.\n\nThe two strongest factors were trust in the seller and ease of payment.',
    q: 'Which factor is the strongest?', answer: 'The two strongest factors are trust in the seller and ease of payment [1].\n\nDiscounts matter too: impulse purchases rose by 42 percent [2].',
    draft: 'Report: Impulse Buying in Online Shops\n\nBackground\nOnline shops make it easy to buy without a plan.\n\nFindings\nTime-limited discounts raised impulse purchases by 42 percent. Trust in the seller and ease of payment matter most.\n\nConclusion\nPause before you pay.'
  }
};
// the slot's cover: a page of text whose key lines are marked with a highlighter, and the three of them taken out
const COVER = () => {
  const line = (w, mark) => `<i style="display:block;height:13px;margin-top:17px;width:${w}%;border-radius:9px;background:${mark ? '#2B3266' : '#D9D6CC'};${mark ? 'box-shadow:0 0 0 11px #F6C445;' : ''}"></i>`;
  const page = [[92], [100], [78, 1], [96], [88], [100], [64], [94, 1], [99], [82], [90], [58, 1], [97]].map(l => line(l[0], l[1])).join('');
  const point = (n, t) => `<div style="display:flex;align-items:center;gap:26px;margin-top:24px"><b style="flex:none;width:58px;height:58px;border-radius:50%;background:#F6C445;color:#2B3266;font:800 30px/58px Arial;text-align:center">${n}</b><i style="flex:1;height:18px;border-radius:9px;background:#ffffffd9;max-width:${t}%"></i></div>`;
  return `<body style="margin:0;width:910px;height:1286px;background:#2B3266;color:#fff;font-family:Arial;position:relative;overflow:hidden">
    <h1 style="margin:0;padding:84px 78px 0;font:600 128px/1 Georgia,serif;letter-spacing:-1px">Ringkas<br>dengan AI</h1>
    <p style="margin:28px 80px 0;font-size:34px;color:#C9CDEB">Dokumen panjang, langsung ke intinya</p>
    <div style="position:absolute;left:78px;right:78px;top:474px;height:452px;background:#FBF9F3;border-radius:14px;padding:26px 56px;box-sizing:border-box;box-shadow:0 30px 60px #10143366">${page}</div>
    <div style="position:absolute;left:78px;right:78px;top:958px">${point(1, 100)}${point(2, 78)}${point(3, 88)}</div></body>`;
};
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 { const pg = await b.newPage({ viewport: { width: 910, height: 1286 } }); await pg.setContent(COVER()); await pg.screenshot({ path: path.join(OUT, 'cover-summary.png') }); await pg.close(); }
 for (const lang of LANGS) {
  const D = TEXT[lang];
  // the source PDF, six pages with real text
  const src = path.join(OUT, D.file);
  { const pg = await b.newPage();
    await pg.setContent('<style>body{font:17px/1.8 Georgia;margin:0}section{break-after:page;padding:60px}h1{font-size:30px}h2{font-size:22px}</style>'
      + D.heads.map((h, i) => `<section>${i ? '' : `<h1>${D.title}</h1>`}<h2>${h}</h2>${('<p>' + D.body[i] + '</p>').repeat(5)}</section>`).join(''));
    await pg.pdf({ path: src, format: 'A4' }); await pg.close(); }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route('**/api/team', r => r.fulfill({ json: { books: [] } }));
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); localStorage.setItem('mf-flipbook-guide-off', '1'); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/capabilities', async r => { const res = await r.fetch(); const j = await res.json(); j.paywall = false; j.entitlements = ['ai', 'library', 'share', 'export']; j.ai = true; j.aiReady = true; r.fulfill({ json: j }); });
  await p.route('**/api/summary', async r => { await new Promise(k => setTimeout(k, 600)); r.fulfill({ json: { text: D.summary, lang: lang === 'id' ? 'id-ID' : 'en-US' } }); });
  await p.route('**/api/ask', async r => {
    const body = JSON.parse(r.request().postData() || '{}'); await new Promise(k => setTimeout(k, 600));
    const draft = /berjudul/.test(body.question || '');
    r.fulfill({ json: { answer: draft ? D.draft : D.answer, citations: draft ? [] : [{ n: 1, source: D.file, page: 5 }, { n: 2, source: D.file, page: 3 }] } });
  });
  const crops = {};
  // the pointer rests at the edge before each shot: no button looks hovered
  const shot = async name => { await p.mouse.move(1278, 798); await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  // one tutorial picture: a 4:3 piece of the shot around the control `el`; its place (for the ring and the cursor) in percent of the piece
  const point = async (key, shotName, el, { w = 520, x = null, y = null } = {}) => {
    const h = w * 3 / 4, r = await el.boundingBox();
    const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
    const cx = x === null ? clamp(r.x + r.width / 2 - w / 2, 1280 - w) : x, cy = y === null ? clamp(r.y + r.height / 2 - h * 0.55, 800 - h) : y;
    crops[key] = [shotName, [cx, cy, w, h], 650 / w];
    const pc = (v, full) => Math.round(v / full * 1000) / 10;
    const box = [pc(r.x - cx, w), pc(r.y - cy, h), pc(r.width, w), pc(r.height, h)];
    (POINTS[key] ||= {})[lang] = [Math.round((box[0] + box[2] * 0.6) * 10) / 10, Math.round((box[1] + box[3] * 0.65) * 10) / 10, ...box];
  };
  const rest = () => p.evaluate(() => document.activeElement && document.activeElement.blur());

  await p.goto(BASE + '/notebook.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  // 01: add a source
  await rest(); await shot('s0-empty');
  await point('sum-add-a', 's0-empty', p.locator('#drop'), { w: 520 });
  await p.setInputFiles('#file', { name: D.file, mimeType: 'application/pdf', buffer: fs.readFileSync(src) });
  await p.waitForSelector('#sc-go', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(3500);
  await rest(); await shot('s1-source');
  await point('sum-add-b', 's1-source', p.locator('#summary-choose'), { w: 640, x: 270, y: 200 });
  // 02: the part to summarise: pages ticked in the list
  const pages = p.locator('#page-nav-list button');
  await pages.nth(2).click(); await p.waitForTimeout(500); await pages.nth(3).click({ modifiers: ['Control'] }); await p.waitForTimeout(1200);
  await rest(); await shot('s2-pick');
  await point('sum-pick-a', 's2-pick', pages.nth(3), { w: 520, x: 0 });
  await point('sum-pick-b', 's2-pick', p.locator('#sc-pages'), { w: 560 });
  // 03: length and style
  const chip = p.locator('#sc-len-chips .sc-chip').first(); await chip.click(); await p.waitForTimeout(500);
  await p.locator('#sc-go').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await rest(); await shot('s3-options');
  await point('sum-len-a', 's3-options', chip, { w: 520, x: 280 });
  await point('sum-len-b', 's3-options', p.locator('#sc-go'), { w: 560 });
  // 04: the summary: copy, save, add another part
  await p.click('#sc-go'); await p.waitForSelector('#summary-copy', { state: 'visible', timeout: 30000 }); await p.waitForTimeout(2000);
  await rest(); await shot('s4-result');
  await point('sum-read-a', 's4-result', p.locator('#summary-copy'), { w: 520, x: 280 });
  await point('sum-read-c', 's4-result', p.locator('#sc-open'), { w: 520, x: 280 });
  // 05: ask about the document
  const form = p.locator('#ask-send').locator('xpath=ancestor::form[1]');
  await form.locator('textarea, input[type=text]').first().fill(D.q); await rest(); await shot('s5-ask');
  await point('sum-ask-a', 's5-ask', p.locator('#ask-send'), { w: 520, x: 280 });
  await p.click('#ask-send'); await p.waitForTimeout(3000);
  await rest(); await shot('s5-answer');
  await p.evaluate(() => { const n = [...document.querySelectorAll('a,button,sup,span')].filter(e => { const r = e.getBoundingClientRect(); return e.textContent.trim() === '1' && r.width && r.x > 300 && r.x < 800 && r.y > 300; }); n[n.length - 1].dataset.shot = 'cite'; });
  await point('sum-ask-b', 's5-answer', p.locator('[data-shot=cite]'), { w: 520, x: 280, y: 410 });
  // 06: a new document from the source, then a flipbook
  await p.click('.vtabs [role=tab]'); await p.waitForTimeout(600); await rest(); await shot('s6-plus');
  await point('sum-doc-a', 's6-plus', p.locator('#draft-plus'), { w: 520, x: 280 });
  await p.click('#draft-plus'); await p.waitForTimeout(1200);
  await p.locator('#draft-generate').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await rest(); await shot('s6-new');
  await point('sum-doc-b', 's6-new', p.locator('#draft-generate'), { w: 560, x: 280 });
  await p.click('#draft-generate'); await p.waitForTimeout(3000);
  await p.locator('#draft-to-flipbook').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await rest(); await shot('s6-done');
  await point('sum-doc-c', 's6-done', p.locator('#draft-to-flipbook'), { w: 560, x: 280 });
  fs.writeFileSync(path.join(OUT, `crops-summary-${lang}.json`), JSON.stringify(crops, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close();
 }
 fs.writeFileSync(path.join(OUT, 'points-summary.json'), JSON.stringify(POINTS));
 await b.close(); })();
