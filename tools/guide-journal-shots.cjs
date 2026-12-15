/* The real "Cari Jurnal & Buku Digital" screens the home tutorial "Cara mencari jurnal" (assets/home-guide.js, the "search" slot) shows
   (owner, 14 Dec 2026: "cari jurnal lur yang ini ya", on the thumbnail of the uploaded photo album), and that slot's cover. Drives
   journals.html of a local server with the account and the search answers (/api/journals, /api/ebooks) faked, in Indonesian and English;
   the articles and books are made-up examples ("Jurnal Contoh ..."), never real records. Saves full-window PNGs (1280x800, 2x) in
   <tmp>/mf-guide-shots (j*-*.png, cover-search.png). Each tutorial picture is framed around the control the cursor visits:
   crops-search-<lang>.json (read by tools/guide-crop.py, which cuts assets/guide/<id|en>/jrn-*.webp and assets/samples/search/cover.webp)
   and points-search.json (the cursor and ring places, to paste into the bk() calls of assets/home-guide.js).
   Run again whenever the search page (tabs, search box, filters, result cards, citations) changes:
     python server.py --port 8080        (another shell)
     node tools/guide-journal-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
const POINTS = {};
const TEXT = {
  id: {
    q: 'pembelajaran berbasis proyek', lang: 'id',
    journal: 'Jurnal Contoh Pendidikan',
    titles: ['Pembelajaran Berbasis Proyek di Sekolah Menengah', 'Dampak Proyek Kelompok pada Keaktifan Siswa', 'Menilai Karya Proyek: Panduan untuk Guru'],
    abstract: 'Contoh abstrak: studi ini mengamati bagaimana tugas proyek membantu siswa bekerja sama, bertanya, dan menyelesaikan masalah nyata di sekitar mereka.',
    books: ['Dasar-dasar Menulis', 'Sejarah Kota Lama', 'Matematika Sehari-hari', 'Cerita dari Desa', 'Belajar Meneliti', 'Alam di Sekitar Kita'],
    mags: ['Foto Kita', 'Sains Ringan', 'Desain Rumah', 'Radio Hobi', 'Kebun Kecil', 'Jalan Jalan']
  },
  en: {
    q: 'project based learning', lang: 'en',
    journal: 'Sample Journal of Education',
    titles: ['Project Based Learning in Secondary School', 'How Group Projects Change Student Engagement', 'Assessing Project Work: A Guide for Teachers'],
    abstract: 'Sample abstract: this study looks at how project tasks help students work together, ask questions and solve real problems around them.',
    books: ['Writing Basics', 'Old Town History', 'Everyday Mathematics', 'Stories from a Village', 'Learning Research', 'The Nature Around Us'],
    mags: ['Our Photos', 'Easy Science', 'Home Design', 'Radio Hobby', 'Small Garden', 'Day Trips']
  }
};
const TINT = ['#5B1E2D', '#1F6258', '#2B3266', '#A16207', '#7C2D12', '#365314'];
const art = (title, i) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"><rect width="300" height="420" fill="${TINT[i % 6]}"/><rect x="22" y="22" width="256" height="376" fill="none" stroke="#ffffff55" stroke-width="3"/>`
  + title.split(' ').map((w, k) => `<text x="40" y="${90 + k * 44}" font-family="Georgia" font-size="34" fill="#fff">${w}</text>`).join('') + '</svg>');
// the slot's cover: result cards under a reading glass, in the burgundy of a bound volume
const COVER = () => {
  const card = (left, top, tag) => `<div style="position:absolute;left:${left}px;top:${top}px;width:620px;height:236px;background:#FBF7EE;border-radius:14px;padding:34px 40px;box-sizing:border-box;box-shadow:0 24px 44px #2a0a1366">
    <i style="display:block;width:76%;height:24px;border-radius:8px;background:#5B1E2D"></i>
    <i style="display:block;width:48%;height:14px;margin-top:22px;border-radius:7px;background:#B9AFA0"></i>
    <i style="display:block;width:92%;height:12px;margin-top:18px;border-radius:6px;background:#DED7C9"></i>
    <i style="display:block;width:84%;height:12px;margin-top:14px;border-radius:6px;background:#DED7C9"></i>
    ${tag ? '<b style="position:absolute;right:30px;bottom:24px;padding:8px 18px;border-radius:99px;background:#DCFCE7;color:#166534;font:700 22px Arial">Open access</b>' : ''}</div>`;
  return `<body style="margin:0;width:910px;height:1286px;background:#5B1E2D;color:#fff;font-family:Arial;position:relative;overflow:hidden">
    <h1 style="margin:0;padding:84px 78px 0;font:600 128px/1 Georgia,serif;letter-spacing:-1px">Cari<br>Jurnal</h1>
    <p style="margin:28px 80px 0;font-size:34px;color:#EBCFD4">Jurnal, ebook, dan majalah akses terbuka</p>
    ${card(214, 478)}${card(146, 664)}${card(78, 850, true)}
    <svg style="position:absolute;left:446px;top:548px;filter:drop-shadow(0 26px 30px #1a050b80)" width="420" height="470" viewBox="0 0 420 470">
      <path d="M292 292l92 116" stroke="#E3AE4A" stroke-width="50" stroke-linecap="round"/><circle cx="178" cy="178" r="146" fill="#ffffff30" stroke="#E3AE4A" stroke-width="30"/>
      <path d="M92 150a94 94 0 0 1 66-66" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round" opacity=".9"/></svg></body>`;
};
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 { const pg = await b.newPage({ viewport: { width: 910, height: 1286 } }); await pg.setContent(COVER()); await pg.screenshot({ path: path.join(OUT, 'cover-search.png') }); await pg.close(); }
 for (const lang of LANGS) {
  const D = TEXT[lang];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(l => { localStorage.setItem('pdf-tools-lang', l); }, lang);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  await p.route('**/api/visit', r => r.fulfill({ status: 204 }));
  const people = [['A. Pratama', 'S. Wulandari'], ['R. Hidayat'], ['N. Lestari', 'B. Santoso']];
  await p.route('**/api/journals?**', r => r.fulfill({ json: { total: 128, results: D.titles.map((title, i) => ({ id: 'contoh' + i, title, authors: people[i], year: 2025 - i, journal: D.journal, oa: true, license: 'cc by', cited: [24, 11, 7][i], language: D.lang, source: 'crossref', link: 'https://example.org/' + i, pdf: 'https://example.org/' + i + '.pdf', doi: '', abstract: D.abstract })) } }));
  await p.route('**/api/ebooks?**', r => r.fulfill({ json: { browse: !/[?&]q=[^&]/.test(r.request().url()), more: false, results: (names => names.concat(names))(/magazine/.test(r.request().url()) ? D.mags : D.books).map((title, i) => ({ source: i % 2 ? 'openlibrary' : 'archive', id: 'b' + i + title, title, authors: [people[i % 3][0]], year: 1998 + i, cover: art(title, i), language: D.lang, series: '' })) } }));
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
  const rest = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const button = name => p.locator('#list article').first().getByRole('button', { name });
  // 01: the words to look for
  await p.goto(BASE + '/journals.html', { waitUntil: 'load' }); await p.waitForTimeout(2200);
  await p.fill('#q', D.q); await rest(); await shot('j1-type');
  await point('jrn-find-a', 'j1-type', p.locator('#q'), { w: 960, x: 260, y: 40 });
  await point('jrn-find-b', 'j1-type', p.locator('#search button[type=submit]'), { w: 900, x: 370, y: 40 });
  // 02: the filters
  await p.click('#search button[type=submit]'); await p.waitForSelector('#list article'); await p.waitForTimeout(1500); await p.evaluate(() => window.scrollTo(0, 0)); await rest(); await shot('j2-result');
  await point('jrn-filter-a', 'j2-result', p.locator('#indonesia').locator('xpath=..'), { w: 780, x: 260 });
  await point('jrn-filter-b', 'j2-result', p.locator('#sort'), { w: 780, x: 260 });
  // 03: a result: its PDF, or straight into a flipbook
  const save = button(/Unduh PDF|Download PDF/);
  await save.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); await rest(); await shot('j3-card');
  await point('jrn-get-a', 'j3-card', save, { w: 780, x: 250 });
  await point('jrn-get-b', 'j3-card', button(/Jadikan Flipbook|Make a flipbook/), { w: 780, x: 250 });
  // 04: the citation of an article: copy it in APA, or take it as a file (the export bar for picked articles is hidden in the app)
  await button(/Kutip|Cite/).click(); await p.waitForTimeout(600);
  const cite = p.locator('#list .cite-box button');
  await cite.first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); await rest(); await shot('j4-cite');
  await point('jrn-cite-a', 'j4-cite', cite.first(), { w: 780, x: 250 });
  await point('jrn-cite-b', 'j4-cite', cite.nth(2), { w: 780, x: 250 });
  // 05: the ebook shelf
  await p.evaluate(() => window.scrollTo(0, 0)); await p.fill('#q', ''); await p.click('#tab-ebook'); await p.waitForSelector('#list .tile', { timeout: 20000 }); await p.waitForTimeout(1500); await rest(); await shot('j5-books');
  await point('jrn-book-a', 'j5-books', p.locator('#tab-ebook'), { w: 700, y: 40 });
  const tile = p.locator('#list .tile').nth(1);
  await tile.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600); await shot('j5-shelf');
  await point('jrn-book-b', 'j5-shelf', tile, { w: 780, x: 250 });
  // 06: magazines, by subject (the Authors tab is hidden in the app)
  await p.evaluate(() => window.scrollTo(0, 0)); await p.click('#tab-magazine'); await p.waitForTimeout(1800); await rest(); await shot('j6-mags');
  await point('jrn-more-a', 'j6-mags', p.locator('#tab-magazine'), { w: 700, y: 40 });
  await point('jrn-more-b', 'j6-mags', p.locator('#cats .chip').nth(3), { w: 780, x: 260 });
  fs.writeFileSync(path.join(OUT, `crops-search-${lang}.json`), JSON.stringify(crops, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close();
 }
 fs.writeFileSync(path.join(OUT, 'points-search.json'), JSON.stringify(POINTS));
 await b.close(); })();
