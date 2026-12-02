// 🌐 Translate menu (owner, 1 Dec 2026): a press opens a menu — target language (9; the free machine
// only for ID/EN/MS), pages (whole book / this page / a range), AI or the free machine — then a check
// that says what it costs (AI credits, the allowance left) before anything is translated.
const assert = require('node:assert/strict');
const { JSDOM } = require('../.build/qa-runtime/node_modules/jsdom');
const w = new JSDOM('<!doctype html><html lang="id"><body><button id="ed"></button></body></html>', { url: 'http://localhost/' }).window;
global.window = w; global.document = w.document; global.localStorage = w.localStorage;
require('../assets/export/layout.js');
const ED = global.FlipbookEditions;
const tick = () => new Promise(r => setTimeout(r, 0));
const $ = s => w.document.querySelector(s);
const chip = text => [...w.document.querySelectorAll('.book-sum-chip')].find(c => c.textContent === text);

(async () => {
  const button = $('#ed');
  const made = [], shown = [];
  let locked = false, versions = {}, allowance = { used: 10, limit: 50, text: 'Penggunaan kuota AI: 10 dari 50' };
  const ed = ED.bind({ button, original: 'id-ID', menu: true,
    ready: () => Object.keys(versions), langs: ['id-ID', 'en-US', 'ms-MY', 'es-ES', 'ar-SA', 'zh-CN', 'ja-JP', 'ko-KR'], free: ['id-ID', 'en-US', 'ms-MY'],
    pages: () => ({ total: 12, visible: [4, 5] }),
    status: lang => (versions[lang] ? 'done' : null),
    estimate: (lang, range) => ({ pages: range ? range[1] - range[0] + 1 : 12, credits: range ? 1 : 3 }),
    cost: () => Promise.resolve(allowance),
    guard: () => !locked,
    apply: lang => shown.push(lang),
    make: (lang, progress, how) => { made.push([lang, how]); versions[lang] = true; return Promise.resolve(); } });
  assert.equal(button.hidden, false, 'shown when there is something to translate into');

  locked = true; button.click(); assert.equal($('.book-sum-picker'), null, 'a locked plan opens nothing'); locked = false;

  button.click();
  assert.ok($('.book-sum-picker'), 'a press opens the menu');
  const langChips = [...w.document.querySelectorAll('.book-sum-chips')][0];
  assert.deepEqual([...langChips.children].map(c => c.textContent), ['Inggris', 'Melayu', 'Spanyol', 'Arab', 'Mandarin', 'Jepang', 'Korea'], 'no "Show" row yet, the original is left out');
  assert.ok(chip('⚡ Terjemahan biasa'), 'English: the free machine is offered');
  chip('Jepang').click();
  assert.equal(chip('⚡ Terjemahan biasa'), undefined, 'Japanese: AI only');
  chip('Halaman ini').click();
  assert.match($('.book-sum-hint').textContent, /Halaman 4–5/);
  $('.book-sum-cancel').click(); assert.equal($('.book-sum-picker'), null, 'Batal closes');

  button.click(); assert.equal(chip('Jepang').getAttribute('aria-checked'), 'true', 'the choice is kept');
  $('.book-sum-go').click(); await tick(); await tick();
  assert.match($('.book-sum-picked').textContent, /^Jepang · Halaman 4–5 \(2 hlm\. diproses\) · AI$/);
  assert.match($('.book-sum-cost').textContent, /Perkiraan ± 1 kredit AI\./);
  assert.equal($('.book-sum-hint').textContent, 'Penggunaan kuota AI: 10 dari 50');
  assert.equal(made.length, 0, 'nothing is translated before Ya');
  $('.book-sum-go').click(); await tick(); await tick();
  assert.deepEqual(made[0], ['ja-JP', { pages: [4, 5], engine: 'ai' }]);
  assert.equal(shown[shown.length - 1], 'ja-JP', 'the edition shows when done');
  assert.match(button.textContent, /(Translate|Terjemahkan) · JA/);

  // A made edition can be shown from the menu; the free machine for English costs nothing
  button.click();
  assert.ok(chip('Asli · ID') && chip('Jepang'), 'Show row: the original and the editions');
  chip('Asli · ID').click(); assert.equal(shown[shown.length - 1], 'id-ID');
  button.click(); chip('Inggris').click(); chip('Semua halaman').click(); chip('⚡ Terjemahan biasa').click();
  $('.book-sum-go').click(); await tick();
  assert.match($('.book-sum-cost').textContent, /Tanpa kredit AI/);
  $('.book-sum-go').click(); await tick(); await tick();
  assert.deepEqual(made[1], ['en-US', { pages: null, engine: 'free' }]);

  // More credits than are left: a warning; none left: cannot go on
  button.click(); chip('Arab').click(); chip('Semua halaman').click();
  allowance = { used: 49, limit: 50, text: 'Penggunaan kuota AI: 49 dari 50' };
  $('.book-sum-go').click(); await tick(); await tick();
  assert.match($('.book-sum-warn').textContent, /Kuota mungkin tidak cukup/);
  $('.book-sum-cancel').click();
  allowance = { out: true, text: 'Kuota AI habis', link: { text: 'Beli kredit AI', href: 'account.html#ai-credits' } };
  $('.book-sum-go').click(); await tick(); await tick();
  assert.equal($('.book-sum-go').disabled, true);
  ed.close(); assert.equal($('.book-sum-picker'), null);
  // Without cost() (the Flipbook, owner 1 Dec 2026): Terjemahkan goes straight on, no credit notice
  const b2 = w.document.createElement('button'); w.document.body.appendChild(b2);
  const made2 = [];
  ED.bind({ button: b2, original: 'id-ID', menu: true, ready: () => [], langs: ['id-ID', 'en-US', 'ja-JP'], free: ['id-ID', 'en-US'],
    pages: () => ({ total: 3, visible: [1] }), make: (lang, progress, how) => { made2.push([lang, how]); return Promise.resolve(); } });
  b2.click(); chip('Jepang').click();
  assert.equal($('.book-sum-hint').textContent, 'Lebih natural dan rapi', 'no credit word under AI');
  $('.book-sum-go').click(); await tick();
  assert.equal($('.book-sum-cost'), null); assert.equal($('.book-sum-picker'), null);
  assert.deepEqual(made2, [['ja-JP', { pages: null, engine: 'ai' }]]);
  console.log('translate-menu ok');
})().catch(e => { console.error(e); process.exit(1); });
