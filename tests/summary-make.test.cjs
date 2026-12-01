// ✨ Ringkas buku (owner, 1 Dec 2026): the button opens a menu (length + writing style); "Ringkas"
// asks the server's AI (make, with the choice) and the summary opens in a chat card; a failure is
// reported and the button returns; a locked plan (guard) opens nothing.
const assert = require('node:assert/strict');
const { JSDOM } = require('../.build/qa-runtime/node_modules/jsdom');
const w = new JSDOM('<!doctype html><html lang="id"><body></body></html>', { url: 'http://localhost/' }).window;
global.window = w; global.document = w.document; global.localStorage = w.localStorage;
require('../assets/export/layout.js');
const S = global.FlipbookSummary;
const tick = () => new Promise(r => setTimeout(r, 0));
const $ = s => w.document.querySelector(s);
const chip = text => [...w.document.querySelectorAll('.book-sum-chip')].find(c => c.textContent === text);

(async () => {
  const b = w.document.createElement('button'); w.document.body.appendChild(b);
  let summary = null, calls = 0, fail = true, errors = [], asked = [], locked = false, release, made = null;
  S.bind({ summary: () => summary, button: b, onError: m => errors.push(m), guard: () => !locked,
    labels: { make: '✨ Ringkas buku', making: '⏳ Meringkas…' },
    onAsk: q => { asked.push(q); return Promise.resolve({ text: 'Jawaban.', suggestions: ['Lanjut?'] }); },
    make: choice => new Promise((ok, no) => { calls++; made = choice; release = () => (fail ? no(Error('Kuota habis')) : (summary = { lang: 'id-ID', text: 'Isi buku.\n- A', ...choice }, ok())); }) });
  assert.equal(b.hidden, false, 'make offered without a summary');
  assert.equal(b.textContent, '✨ Ringkas buku');

  locked = true; b.click(); assert.equal($('.book-sum-picker'), null, 'a locked plan opens nothing'); locked = false;

  b.click();
  assert.ok($('.book-sum-picker'), 'menu opens'); assert.equal(calls, 0, 'nothing is written yet');
  assert.deepEqual([...w.document.querySelectorAll('.book-sum-chip')].map(c => c.textContent),
    ['Pendek', 'Sedang', 'Panjang', 'Formal', 'Santai', 'Pelajar', 'Eksekutif']);
  assert.equal(chip('Sedang').getAttribute('aria-checked'), 'true', 'medium by default');
  chip('Panjang').click(); chip('Santai').click();
  assert.equal(chip('Panjang').getAttribute('aria-checked'), 'true');
  assert.match($('.book-sum-hint').textContent, /teman/);
  $('.book-sum-go').click();
  assert.equal($('.book-sum-picker'), null, 'menu closes');
  assert.deepEqual(made, { length: 'detail', style: 'santai' });
  assert.equal(b.textContent, '⏳ Meringkas…'); assert.equal(b.disabled, true);
  b.click(); assert.equal(calls, 1, 'no second request while one runs');
  release(); await tick(); await tick();
  assert.deepEqual(errors, ['Kuota habis']);
  assert.equal(b.disabled, false); assert.equal(b.textContent, '✨ Ringkas buku');
  assert.equal($('.book-summary'), null);

  fail = false; b.click();
  assert.equal(chip('Panjang').getAttribute('aria-checked'), 'true', 'the last choice is remembered');
  $('.book-sum-go').click(); release(); await tick(); await tick();
  assert.equal(calls, 2);
  const card = $('.book-summary');
  assert.ok(card && card.classList.contains('is-chat'), 'summary opens in a chat card');
  assert.match($('.book-note-card-title').textContent, /Panjang · Santai/);
  assert.deepEqual([...card.querySelectorAll('li')].map(li => li.textContent), ['A']);
  card.querySelector('input').value = 'Apa intinya?'; card.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await tick(); await tick();
  assert.equal(asked[0].question, 'Apa intinya?'); assert.match(asked[0].summary, /Isi buku/);
  assert.deepEqual([...card.querySelectorAll('.book-note-chat-msg')].map(m => m.textContent), ['Apa intinya?', 'Jawaban.']);
  b.click(); assert.equal($('.book-summary'), null, 'the button closes the card');
  b.click(); assert.ok($('.book-sum-last'), 'menu offers the last summary');
  $('.book-sum-last').click(); assert.ok($('.book-summary')); assert.equal(calls, 2, 'seeing it again writes nothing');
  console.log('summary-make ok');
})().catch(e => { console.error(e); process.exit(1); });
