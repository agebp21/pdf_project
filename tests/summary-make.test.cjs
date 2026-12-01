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
  assert.deepEqual(made, { length: 'detail', style: 'santai', pages: null }, 'no pages() option: the whole book');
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
  b.click();
  // the summary's own questions replace the general chips
  const bq = w.document.createElement('button'); w.document.body.appendChild(bq);
  const vq = S.bind({ summary: { text: 'Isi.', questions: ['Apa itu primbon?', 'Siapa penulisnya?'] }, button: bq, onAsk: () => Promise.resolve('ok') });
  vq.open();
  assert.deepEqual([...w.document.querySelectorAll('.book-note-chat-chip')].map(c => c.textContent), ['Apa itu primbon?', 'Siapa penulisnya?']);
  vq.close();

  // Batal closes the menu; with cost(), Ringkas first says it uses 1 AI credit and what is left
  const bc = w.document.createElement('button'); w.document.body.appendChild(bc);
  let costMade = 0, costInfo = { text: 'Penggunaan kuota AI: 3 dari 50' };
  S.bind({ summary: () => null, button: bc, make: () => { costMade++; return Promise.resolve(); }, cost: () => Promise.resolve(costInfo) });
  bc.click(); $('.book-sum-cancel').click();
  assert.equal($('.book-sum-picker'), null, 'Batal closes the menu'); assert.equal(costMade, 0);
  bc.click(); $('.book-sum-go').click(); await tick(); await tick();
  assert.equal(costMade, 0, 'nothing is written before the member agrees');
  assert.match($('.book-sum-cost').textContent, /Memakai 1 kredit AI/);
  assert.match($('.book-sum-picked').textContent, /^Semua halaman · Panjang · Santai$/);
  assert.equal($('.book-sum-hint').textContent, 'Penggunaan kuota AI: 3 dari 50');
  $('.book-sum-cancel').click(); assert.ok($('.book-sum-chip'), 'Kembali goes back to the choices');
  $('.book-sum-go').click(); await tick(); await tick();
  $('.book-sum-go').click(); await tick();
  assert.equal(costMade, 1, 'Ya, ringkas writes it'); assert.equal($('.book-sum-picker'), null);
  costInfo = { out: true, text: 'Kuota AI bulan ini habis', link: { text: 'Beli kredit AI', href: 'account.html#ai-credits' } };
  bc.click(); $('.book-sum-go').click(); await tick(); await tick();
  assert.equal($('.book-sum-go').disabled, true, 'no allowance left: cannot go on');
  assert.equal($('.book-sum-buy').getAttribute('href'), 'account.html#ai-credits');
  $('.book-sum-cancel').click(); $('.book-sum-cancel').click();

  // Pages: whole book, the pages on screen, or a range (owner, 1 Dec 2026)
  const b2 = w.document.createElement('button'); w.document.body.appendChild(b2);
  let got = null, shown = [4, 5];
  S.bind({ summary: () => got && { text: 'Isi.', length: 'sedang', style: 'formal', pages: got.pages }, button: b2,
    pages: () => ({ total: 20, visible: shown }), make: c => { got = c; return Promise.resolve(); } });
  b2.click();
  assert.deepEqual([...w.document.querySelectorAll('.book-sum-chip')].slice(0, 3).map(c => c.textContent), ['Semua halaman', 'Halaman ini', 'Pilih halaman']);
  $('.book-sum-go').click(); await tick(); await tick();
  assert.equal(got.pages, null, 'whole book by default');
  b2.click(); b2.click(); chip('Halaman ini').click();
  assert.match($('.book-sum-hint').textContent, /Halaman 4–5/);
  $('.book-sum-go').click(); await tick(); await tick();
  assert.deepEqual(got.pages, [4, 5]);
  assert.match($('.book-note-card-title').textContent, /Ringkasan · Halaman 4–5/);
  b2.click(); b2.click(); chip('Pilih halaman').click();
  const [from, to] = w.document.querySelectorAll('.book-sum-range input');
  from.value = '12'; from.dispatchEvent(new w.Event('input')); to.value = '99'; to.dispatchEvent(new w.Event('input'));
  $('.book-sum-go').click(); await tick(); await tick();
  assert.deepEqual(got.pages, [12, 20], 'a range is kept inside the book');
  b2.click(); b2.click(); chip('Halaman ini').click(); shown = []; got = null;
  $('.book-sum-go').click(); await tick();
  assert.equal(got, null, 'no page on screen: nothing is asked'); assert.ok($('.book-sum-picker'));
  // 🔊 Dengarkan: reads the summary paragraph by paragraph, without page references; stops on close
  const b3 = w.document.createElement('button'); w.document.body.appendChild(b3);
  const said = [], waits = []; let stopped = 0, listened = 0;
  const voice = { speak: (text, lang, done) => { said.push([text, lang]); waits.push(done); }, stop: () => { stopped++; } };
  const v3 = S.bind({ summary: { lang: 'id-ID', text: 'Satu dua tiga empat lima (hlm. 4).\n\nEnam tujuh delapan [2].' }, button: b3, voice, onListen: () => listened++ });
  v3.open();
  const listenBtn = $('.book-sum-listen');
  assert.equal(listenBtn.textContent, '🔊 Dengarkan');
  listenBtn.click();
  assert.equal(listened, 1, 'other audio stops first'); assert.equal(listenBtn.textContent, '⏹ Berhenti');
  assert.deepEqual(said[0], ['Satu dua tiga empat lima.', 'id-ID']);
  assert.ok($('.book-summary-text p').classList.contains('is-reading'));
  waits[0](true); assert.equal(said[1][0], 'Enam tujuh delapan.');
  waits[1](true); assert.equal(listenBtn.textContent, '🔊 Dengarkan', 'done at the end');
  listenBtn.click(); v3.close(); assert.ok(stopped >= 1, 'closing the card stops the voice');
  // Gemini's voice (options.audio): one request per paragraph, a heading goes with its paragraph,
  // hearing it again asks nothing; when the AI voice fails, the device's voice reads on.
  const played = [];
  w.Audio = function (url) { const a = { url, pause() { a.paused = true; }, play() { played.push(a); return Promise.resolve(); } }; return a; };
  global.Audio = w.Audio;
  const asks = []; let failAudio = false;
  const said2 = [], waits2 = [];
  const v4 = S.bind({ summary: { lang: 'id-ID', text: 'Ringkasan isi\nSatu dua tiga empat lima (hlm. 4).\n\nEnam tujuh delapan sembilan.' }, button: w.document.createElement('button'),
    voice: { speak: (text, lang, done) => { said2.push(text); waits2.push(done); }, stop() {} },
    audio: text => { asks.push(text); return failAudio ? Promise.reject(Error('sibuk')) : Promise.resolve('blob:' + asks.length); } });
  v4.open(); const lb = $('.book-sum-listen'); lb.click(); await tick(); await tick();
  assert.deepEqual(asks, ['Ringkasan isi. Satu dua tiga empat lima.', 'Enam tujuh delapan sembilan.'], 'first and next paragraph asked');
  assert.equal(played.length, 1); assert.equal(played[0].url, 'blob:1');
  played[0].onended(); await tick(); await tick();
  assert.equal(played.length, 2); assert.equal(asks.length, 2, 'the prefetched one is reused');
  played[1].onended(); assert.equal(lb.textContent, '🔊 Dengarkan');
  lb.click(); await tick(); await tick(); assert.equal(asks.length, 2, 'hearing it again asks nothing');
  lb.click(); v4.close();
  const v5 = S.bind({ summary: { lang: 'id-ID', text: 'Paragraf baru yang panjang sekali isinya.' }, button: w.document.createElement('button'),
    voice: { speak: (text, lang, done) => { said2.push(text); waits2.push(done); }, stop() {} },
    audio: () => Promise.reject(Error('sibuk')) });
  v5.open(); $('.book-sum-listen').click(); await tick(); await tick(); await tick();
  assert.deepEqual(said2, ['Paragraf baru yang panjang sekali isinya.'], 'the device voice takes over');
  v5.close();
  // 🎙 Duo: the summary becomes a two-host talk (options.duo), read a few turns per voice request,
  // the turns shown as a caption; without the AI voice, Bima speaks in the device's man's voice.
  const duoLines = [{ s: 'A', t: 'Halo, aku Rina.' }, { s: 'B', t: 'Aku Bima.' }, { s: 'A', t: 'Buku ini tentang primbon.' }, { s: 'B', t: 'Menarik.' }, { s: 'A', t: 'Sampai jumpa.' }];
  const voiceAsks = []; let duoAsks = 0;
  const v6 = S.bind({ summary: { lang: 'id-ID', text: 'Isi ringkasan yang cukup panjang untuk dibahas.' }, button: w.document.createElement('button'),
    voice: { speak() {}, stop() {} },
    duo: () => { duoAsks++; return Promise.resolve(duoLines); },
    audio: (text, lang, lines) => { voiceAsks.push(lines); return Promise.resolve('blob:duo' + voiceAsks.length); } });
  v6.open();
  const duoBtn = $('.book-sum-duo'); assert.equal(duoBtn.textContent, '🎙 Duo');
  played.length = 0; duoBtn.click(); await tick(); await tick(); await tick();
  assert.equal(duoBtn.textContent, '⏹ Berhenti'); assert.equal(duoAsks, 1);
  assert.deepEqual(voiceAsks.map(l => l.length), [4, 1], 'four turns, then the rest');
  assert.match($('.book-sum-caption').textContent, /^Rina: Halo, aku Rina\.\nBima: Aku Bima\./);
  $('.book-sum-listen').click(); assert.equal(duoBtn.textContent, '🎙 Duo', 'one voice at a time');
  assert.equal($('.book-sum-caption').hidden, true);
  $('.book-sum-listen').click(); duoBtn.click(); await tick(); await tick(); assert.equal(duoAsks, 1, 'the talk is made once');
  v6.close();
  const spoken = [];
  const v7 = S.bind({ summary: { lang: 'id-ID', text: 'Isi ringkasan yang cukup panjang untuk dibahas.' }, button: w.document.createElement('button'),
    voice: { speak: (text, lang, done, gender) => { spoken.push([text, gender]); setTimeout(() => done(true), 0); }, stop() {} },
    duo: () => Promise.resolve(duoLines.slice(0, 2)), audio: () => Promise.reject(Error('sibuk')) });
  v7.open(); $('.book-sum-duo').click();
  for (let k = 0; k < 8; k++) await tick();
  assert.deepEqual(spoken, [['Halo, aku Rina.', 'female'], ['Aku Bima.', 'male']]);
  v7.close();
  console.log('summary-make ok');
})().catch(e => { console.error(e); process.exit(1); });
