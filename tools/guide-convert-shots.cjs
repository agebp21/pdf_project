/* The real converter screens the home tutorial "Cara konversi PDF" (assets/home-guide.js, the "convert" slot) shows (owner, 14 Dec 2026:
   "iki tutorial convert pdf", on the thumbnail of the uploaded magazine sample), and that slot's cover. Drives converter.html of a local
   server with a signed-in account faked, in Indonesian and English (PDF to Word really converts, in the browser), and saves full-window
   PNGs (1280x800, 2x) in <tmp>/mf-guide-shots (c*-*.png, cover-convert.png). Each tutorial picture is framed around the control the cursor
   visits: crops-convert-<lang>.json (read by tools/guide-crop.py, which cuts assets/guide/<id|en>/conv-*.webp and
   assets/samples/convert/cover.webp) and points-convert.json (the cursor and ring places, to paste into the bk() calls of assets/home-guide.js).
   Run again whenever the converter (its tool list, file box, options, result card) changes:
     python server.py --port 8080        (another shell)
     node tools/guide-convert-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
const POINTS = {};
const TEXT = {
  id: { file: 'laporan-penjualan.pdf', title: 'Laporan Penjualan', lead: 'Ringkasan penjualan toko bulan ini.', cols: ['Produk', 'Jumlah', 'Harga'], rows: [['Kopi', '120', '62000'], ['Teh', '80', '35000']], photo: 'foto-produk' },
  en: { file: 'sales-report.pdf', title: 'Sales Report', lead: 'This month’s shop sales at a glance.', cols: ['Product', 'Quantity', 'Price'], rows: [['Coffee', '120', '62000'], ['Tea', '80', '35000']], photo: 'product-photo' }
};
// the slot's cover: the four formats around the swap between them, in the colours the converter gives its tools
const COVER = () => {
  const tile = (letter, name, color, size) => `<div style="position:relative;width:352px;height:352px;background:${color};border-radius:22px;clip-path:polygon(0 0,77% 0,100% 23%,100% 100%,0 100%);color:#fff">
    <i style="position:absolute;right:0;top:0;width:81px;height:81px;background:#ffffff59;border-bottom-left-radius:16px"></i>
    <b style="position:absolute;left:36px;top:62px;font:700 ${size}px/1 Georgia,serif">${letter}</b>
    <span style="position:absolute;left:38px;bottom:38px;font:700 34px Arial">${name}</span></div>`;
  return `<body style="margin:0;width:910px;height:1286px;background:#F4F1EA;color:#1C1917;font-family:Arial;position:relative;overflow:hidden">
    <h1 style="margin:0;padding:84px 78px 0;font:600 128px/1 Georgia,serif;letter-spacing:-1px">Konversi<br>PDF</h1>
    <p style="margin:28px 80px 0;font-size:34px;color:#57534E">Ke Word, Excel, gambar, dan sebaliknya</p>
    <div style="position:absolute;left:78px;top:462px;display:grid;grid-template-columns:352px 352px;gap:50px">
      ${tile('W', 'Word', '#1D4ED8', 170)}${tile('X', 'Excel', '#15803D', 170)}${tile('P', 'PowerPoint', '#C2410C', 170)}${tile('JPG', 'Gambar', '#A16207', 118)}</div>
    <div style="position:absolute;left:363px;top:747px;width:184px;height:184px;border-radius:50%;background:#1C1917;border:14px solid #F4F1EA;box-sizing:border-box;display:grid;place-items:center">
      <svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg></div></body>`;
};
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 { const pg = await b.newPage({ viewport: { width: 910, height: 1286 } }); await pg.setContent(COVER()); await pg.screenshot({ path: path.join(OUT, 'cover-convert.png') }); await pg.close(); }
 for (const lang of LANGS) {
  const D = TEXT[lang];
  // the source PDF: three pages with a small table, and three pictures for Image to PDF
  const src = path.join(OUT, D.file);
  { const pg = await b.newPage();
    await pg.setContent('<style>body{font:16px Arial;margin:0}section{break-after:page;padding:60px}table{border-collapse:collapse}td,th{border:1px solid #333;padding:7px 22px}</style>'
      + [1, 2, 3].map(i => `<section><h1>${D.title} ${i}</h1><p>${D.lead}</p><table><tr>${D.cols.map(c => '<th>' + c + '</th>').join('')}</tr>${D.rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('')}</table></section>`).join(''));
    await pg.pdf({ path: src, format: 'A4' }); await pg.close(); }
  const photos = [];
  for (const [i, color] of ['#c2410c', '#15803d', '#1d4ed8'].entries()) {
    const pg = await b.newPage({ viewport: { width: 600, height: 800 } }); await pg.setContent(`<body style="margin:0;height:800px;background:${color}"></body>`);
    photos.push({ name: `${D.photo}-${i + 1}.png`, mimeType: 'image/png', buffer: await pg.screenshot() }); await pg.close();
  }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/visit', r => r.fulfill({ status: 204 }));
  const crops = {};
  const shot = async name => { await p.mouse.move(1278, 798); await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  // one tutorial picture: a 4:3 piece of the shot around the control `el`; its place (for the ring and the cursor) in percent of the piece
  const point = async (key, shotName, el, { w = 620, x = null, y = null } = {}) => {
    const h = w * 3 / 4, r = await el.boundingBox();
    const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
    const cx = x === null ? clamp(r.x + r.width / 2 - w / 2, 1280 - w) : x, cy = y === null ? clamp(r.y + r.height / 2 - h * 0.55, 800 - h) : y;
    crops[key] = [shotName, [cx, cy, w, h], 650 / w];
    const pc = (v, full) => Math.round(v / full * 1000) / 10;
    const box = [pc(r.x - cx, w), pc(r.y - cy, h), pc(r.width, w), pc(r.height, h)];
    (POINTS[key] ||= {})[lang] = [Math.round((box[0] + box[2] * 0.6) * 10) / 10, Math.round((box[1] + box[3] * 0.65) * 10) / 10, ...box];
  };
  const row = id => p.locator(`#toolList .cl-row[onclick="setTool('${id}')"]`);
  const open = async id => { await p.goto(BASE + '/converter.html?tool=' + id, { waitUntil: 'load' }); await p.waitForTimeout(2200); };
  // 01: pick the tool, then the file
  await open('jpg-to-pdf'); await shot('c0-list');
  await point('conv-pick-a', 'c0-list', row('pdf-to-word'), { w: 520, x: 0, y: 68 });
  await row('pdf-to-word').click(); await p.waitForTimeout(1200); await shot('c1-empty');
  await point('conv-pick-b', 'c1-empty', p.locator('#pickBtn'), { w: 660, x: 450 });
  // 02: PDF to Word
  await p.setInputFiles('#fileInput', { name: D.file, mimeType: 'application/pdf', buffer: fs.readFileSync(src) }); await p.waitForTimeout(2500);
  await shot('c2-file');
  await point('conv-word-a', 'c2-file', p.locator('#opt-word-mode'), { w: 760, x: 400, y: 80 });
  await point('conv-word-b', 'c2-file', p.locator('#convertBtn'), { w: 760, x: 400 });
  // 03: the result
  await p.click('#convertBtn'); await p.waitForSelector('#downloadBtn', { state: 'visible', timeout: 90000 }); await p.waitForTimeout(2500);
  await p.locator('#downloadBtn').evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); await shot('c3-done');
  await point('conv-done-a', 'c3-done', p.locator('#downloadBtn'), { w: 760, x: 400 });
  await point('conv-done-b', 'c3-done', p.locator('#makeFlipbook'), { w: 760, x: 400 });
  // 04: PDF to JPG
  await open('pdf-to-jpg'); await shot('c4-jpg');
  await point('conv-jpg-a', 'c4-jpg', p.locator('#opt-quality'), { w: 760, x: 400, y: 80 });
  await point('conv-jpg-b', 'c4-jpg', p.locator('#opt-format'), { w: 760, x: 400, y: 80 });
  // 05: Word, PowerPoint and Excel to PDF
  await open('word-to-pdf'); await shot('c5-office');
  await point('conv-office-a', 'c5-office', row('word-to-pdf'), { w: 520, x: 0, y: 68 });
  await point('conv-office-b', 'c5-office', p.locator('#pickBtn'), { w: 660, x: 450, y: 180 });
  // 06: pictures to PDF
  await open('jpg-to-pdf');
  await p.setInputFiles('#fileInput', photos); await p.waitForTimeout(2000); await shot('c6-img');
  await point('conv-img-a', 'c6-img', p.locator('#opt-size'), { w: 760, x: 400, y: 80 });
  await point('conv-img-b', 'c6-img', p.locator('#convertBtn'), { w: 760, x: 400 });
  fs.writeFileSync(path.join(OUT, `crops-convert-${lang}.json`), JSON.stringify(crops, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close();
 }
 fs.writeFileSync(path.join(OUT, 'points-convert.json'), JSON.stringify(POINTS));
 await b.close(); })();
