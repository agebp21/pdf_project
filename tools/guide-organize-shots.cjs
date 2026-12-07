/* The real MyFlipbook screens the home tutorial "Cara gabung, pisah, dan atur PDF" (assets/home-guide.js, the former "Katalog 2" slot) shows
   (owner, 7 Dec 2026: "gae infografig gae covert"). Drives converter.html?tool=organize-pdf (Atur PDF) and the page editor it opens, with only
   the account faked (the PDF work happens in the browser), in Indonesian and English, and saves PNGs (1280x800 at 2x; the editor 960x720) in
   <tmp>/mf-guide-shots (<lang>-o*.png) with the boxes of the controls the cursor visits (boxes-org-<lang>.json).
   tools/guide-crop.py then cuts them into assets/guide/<id|en>/org-*.webp.
   Run again whenever Atur PDF (tabs, page cards, side column, result buttons) or the editor window changes:
     python server.py --port 8080        (another shell)
     node tools/guide-organize-shots.cjs && python tools/guide-crop.py
   Playwright: `npm i playwright` or MF_PLAYWRIGHT_MODULE=<path to the module>; MF_BASE changes http://127.0.0.1:8080; LANGS=id changes the languages. */
const { chromium } = require(process.env.MF_PLAYWRIGHT_MODULE || 'playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const OUT = path.join(os.tmpdir(), 'mf-guide-shots'), BASE = process.env.MF_BASE || 'http://127.0.0.1:8080';
fs.mkdirSync(OUT, { recursive: true });
const LANGS = (process.env.LANGS || 'id,en').split(',');
// the example: three files of one proposal (name, heading colour, pages)
const DOCS = {
  id: { word: 'Halaman', files: [['Proposal', '#1E5A36', 3], ['Anggaran', '#ea580c', 2], ['Lampiran', '#2563eb', 2]] },
  en: { word: 'Page', files: [['Proposal', '#1E5A36', 3], ['Budget', '#ea580c', 2], ['Appendix', '#2563eb', 2]] }
};
// the cover of the slot (thumbnail and page 1): three files (the ones of the screens) going into one
async function cover(b) {
  const sheet = (x, y, r, c) => `<div style="position:absolute;left:${x}px;top:${y}px;width:190px;height:262px;border-radius:12px;background:#FFFDF8;transform:rotate(${r}deg);box-shadow:0 18px 40px rgba(40,10,0,.35)">
    <div style="margin:18px 18px 0;height:78px;border-radius:7px;background:${c}"></div>${'<div style="height:11px;margin:17px 18px 0;border-radius:6px;background:#E7DFD3"></div>'.repeat(5)}</div>`;
  const pg = await b.newPage({ viewport: { width: 910, height: 1286 } });
  await pg.goto(BASE + '/privacy.html', { waitUntil: 'domcontentloaded' });          // a page of the site, so that its logo and fonts load
  await pg.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Plus+Jakarta+Sans:wght@500;800&display=swap">
    <style>*{margin:0;box-sizing:border-box}body{width:910px;height:1286px;position:relative;overflow:hidden;background:#9A3412;color:#FFF6EC;font-family:'Plus Jakarta Sans',Arial}</style>
    <div style="position:absolute;left:70px;top:70px;display:flex;align-items:center;gap:18px;font-weight:800;font-size:32px"><span style="display:grid;place-items:center;width:70px;height:70px;border-radius:16px;background:#FFF6EC"><img src="${BASE}/assets/img/logo-icon.png" style="width:52px"></span>MyFlipbook Pro</div>
    <div style="position:absolute;left:66px;top:208px;font:600 196px/.98 Fraunces,Georgia,serif;letter-spacing:-3px">Atur<br>PDF</div>
    <div style="position:absolute;left:70px;top:640px;font-weight:800;font-size:39px;color:#E4F3C2">Gabung, pisah, edit, kompres</div>
    ${sheet(60, 762, -13, '#1E5A36')}${sheet(150, 800, -3, '#EA580C')}${sheet(238, 848, 8, '#2563EB')}
    <svg style="position:absolute;left:466px;top:892px" width="130" height="80" viewBox="0 0 130 80" fill="none" stroke="#E4F3C2" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="M8 40h108M82 10l34 30-34 30"/></svg>
    <div style="position:absolute;right:62px;top:790px;width:230px;height:318px;border-radius:14px;background:#FFFDF8;box-shadow:14px 14px 0 #E4F3C2,0 24px 46px rgba(40,10,0,.4)">
      ${['#1E5A36', '#EA580C', '#2563EB'].map(c => `<div style="margin:20px 20px 0;height:48px;border-radius:7px;background:${c}"></div><div style="height:11px;margin:13px 20px 0;border-radius:6px;background:#E7DFD3"></div>`).join('')}</div>
    <div style="position:absolute;left:70px;right:70px;bottom:62px;display:flex;justify-content:space-between;font-weight:500;font-size:27px;border-top:2px solid rgba(255,246,236,.35);padding-top:26px"><span>Panduan bergambar</span><span>myflipbookpro.com</span></div>`, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(800);
  await pg.screenshot({ path: path.join(OUT, 'cover-organize.png') }); await pg.close();
}
(async () => { const b = await chromium.launch({ channel: 'msedge' });
 await cover(b);
 for (const lang of LANGS) {
  const D = DOCS[lang], dir = path.join(OUT, 'org-' + lang); fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [name, color, n] of D.files) {
    const pg = await b.newPage(), file = path.join(dir, name + '.pdf');
    const photo = await pg.evaluate(c => { const v = document.createElement('canvas'); v.width = 1800; v.height = 660; const g = v.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, v.width, v.height);
      const d = g.getImageData(0, 0, v.width, v.height); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 14; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); return v.toDataURL('image/png'); }, color);
    await pg.setContent(Array.from({ length: n }, (_, i) => `<div style="page-break-after:always;height:1000px;font-family:Arial;padding:50px"><img src="${photo}" style="display:block;width:100%;height:260px;border-radius:12px"><h1 style="font-size:60px">${name}</h1><h2 style="font-size:36px;color:#555">${D.word} ${i + 1}</h2>${'<div style="height:16px;background:#ddd;margin:18px 0;border-radius:8px"></div>'.repeat(8)}</div>`).join(''));
    await pg.pdf({ path: file, format: 'A4', printBackground: true }); await pg.close(); files.push(file);
  }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.addInitScript(l => localStorage.setItem('pdf-tools-lang', l), lang);
  await ctx.route('**/api/auth/me', r => r.fulfill({ json: { user: { email: 'toko@contoh.id', name: 'Toko Anda', plan: 'pro', planName: 'Pro', verified: true } } }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const boxes = {};
  const box = async (key, locator) => { const r = await locator.first().boundingBox().catch(() => null); boxes[key] = r && [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  // the pointer rests at the edge before a shot, unless the shot is of what shows under the pointer
  const shot = async (name, keep) => { if (!keep) await p.mouse.move(2, 600); await p.waitForTimeout(600); await p.screenshot({ path: path.join(OUT, `${lang}-${name}.png`) }); };
  const open = async (mode) => {
    await p.goto(BASE + '/converter.html?tool=organize-pdf&mode=merge', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2200);
    if (!mode) return align();
    await p.setInputFiles('#fileInput', files); await p.waitForTimeout(3200);
    if (mode !== 'merge') { await p.click(`#orgTabs [data-mode="${mode}"]`); await p.waitForTimeout(1500); }
    await align();
  };
  const card = n => p.locator('#organizeGrid > *').nth(n);
  // the workspace sits at the same height in both languages (the text above it wraps differently), so one crop serves both
  const align = async () => { await p.evaluate(() => { const w = document.querySelector('.org-ws'); if (w) window.scrollBy(0, w.getBoundingClientRect().top - 150); }); await p.waitForTimeout(500); };
  // the result line that lists the internal page numbers of the 2nd and 3rd file ("1000001-1000002", a glitch of the app) is left out of the picture
  const tidy = () => p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = []; while (w.nextNode()) if (/\d{7}/.test(w.currentNode.nodeValue)) found.push(w.currentNode); found.forEach(t => { t.nodeValue = ''; }); });
  const flip = () => p.getByText(/Jadikan Flipbook|Make.*[Ff]lipbook|Turn.*[Ff]lipbook|Open.*[Ff]lipbook/).locator('visible=true');
  const centre = async () => { await flip().first().evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); };
  const result = async (key) => { await box(key + ' download', p.getByText(/Unduh hasil|Download result|Download file/).locator('visible=true')); await box(key + ' flipbook', flip()); };
  // 01: the empty workspace, then the three files in it
  await open(); await shot('o0-empty');
  await box('empty upload', p.locator('button:visible', { hasText: /Unggah|Upload/ })); await box('empty tab', p.locator('#orgTabs [data-mode="merge"]'));
  await open('merge'); await shot('o1-files'); await box('files go', p.locator('.org-go:visible')); await box('files card1', card(0)); await box('files add', p.locator('[onclick="addMoreFiles()"]'));
  // 02: Gabungkan PDF
  await p.click('.org-go'); await p.waitForTimeout(4000); await tidy(); await shot('o2-merged'); await result('merged');
  // 03: Pisah: the pages to take out, then the button
  await open('split'); await p.click('[onclick="orgSplitView(\'pages\')"]'); await p.waitForTimeout(900);
  await align(); await shot('o3-split'); await box('split tab', p.locator('#orgTabs [data-mode="split"]')); await box('split card4', card(3)); await box('split card5', card(4));
  await card(3).click(); await card(4).click(); await p.waitForTimeout(900); await align();
  await p.evaluate(() => { const e = document.querySelector('.org-go'); e && e.scrollIntoView({ block: 'nearest' }); }); await p.waitForTimeout(500);
  await shot('o4-selected'); await box('selected go', p.locator('.org-go:visible'));
  await p.click('.org-go'); await p.waitForTimeout(4000); await centre(); await tidy(); await shot('o5-splitdone'); await result('splitdone');
  // 04: the buttons on a page: rotate, delete
  await open('edit'); await card(1).hover(); await p.waitForTimeout(500);
  await shot('o6-hover', true);
  const btns = card(1).locator('button:visible'); console.log('page buttons', await btns.count());
  await box('hover rotate', btns.nth(0)); await box('hover delete', btns.nth(1));
  await btns.nth(0).click(); await p.waitForTimeout(1500); await shot('o7-rotated');
  await card(2).hover(); await p.waitForTimeout(400); await box('rotated delete', card(2).locator('button:visible').nth(1));
  await card(2).locator('button:visible').nth(1).click(); await p.waitForTimeout(1500); await shot('o8-deleted');
  // 05: a click on a page opens the editor
  await open('edit');
  const [ed] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), card(0).click()]);
  await ed.setViewportSize({ width: 960, height: 720 }); await ed.waitForTimeout(6000);
  await ed.screenshot({ path: path.join(OUT, `${lang}-o9-editor.png`) });
  await ed.mouse.click(366, 636); await ed.waitForTimeout(1500);
  await ed.screenshot({ path: path.join(OUT, `${lang}-o10-editing.png`) }); await ed.close();
  // 06: Kompres PDF, then the result
  await open('compress'); await shot('o11-compress'); await box('compress go', p.locator('.org-go:visible')); await box('compress tab', p.locator('#orgTabs [data-mode="compress"]'));
  await p.click('.org-go'); await p.waitForTimeout(8000); await centre(); await tidy(); await shot('o12-compressed'); await result('compressed');
  fs.writeFileSync(path.join(OUT, `boxes-org-${lang}.json`), JSON.stringify(boxes, null, 1));
  console.log(lang, 'ERRS', errs.join(' ; ')); await ctx.close();
 }
 await b.close(); })();
