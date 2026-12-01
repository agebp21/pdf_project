// Reader bookmarks: ribbons, list, jumping, removal, persistence per book.
const assert = require('node:assert/strict');
const { JSDOM } = require('../.build/qa-runtime/node_modules/jsdom');
const dom = new JSDOM('<!doctype html><body><button id="mark"></button><button id="list"></button></body>', { url: 'http://localhost/' });
const w = dom.window;
global.window = w; global.document = w.document; global.localStorage = w.localStorage;
require('../assets/export/layout.js');
const B = global.FlipbookBookmarks;

const pages = Array.from({ length: 6 }, (_, i) => {
  const page = w.document.createElement('article'); const img = w.document.createElement('img');
  img.src = `blob:page-${i}`; page.appendChild(img); w.document.body.appendChild(page); return page;
});
let visible = [0], jumped = null;
const key = B.key('Laporan', 6, 0.707);
assert.equal(key, B.key('Laporan', 6, 0.707), 'same book, same key');
assert.notEqual(key, B.key('Laporan 2', 6, 0.707), 'different book, different key');
const bind = () => B.bind({ key, pages, visible: () => visible, goPage: i => { jumped = i; }, toggle: w.document.getElementById('mark'), open: w.document.getElementById('list') });
let marks = bind();
const mark = w.document.getElementById('mark'), list = w.document.getElementById('list');
const panelOf = () => w.document.querySelector('.book-marks');
const picks = () => [...w.document.querySelectorAll('.book-mark-pick')];
const jumps = () => [...w.document.querySelectorAll('.book-mark-go:not(.book-mark-pick)')];
w.document.documentElement.lang = 'en'; marks.refresh();
// One button: the separate list button is hidden; the count shows only when there are bookmarks.
assert.equal(list.hidden, true, 'separate list button hidden');
assert.equal(mark.textContent, '🔖 Bookmarks'); assert.equal(mark.querySelector('.book-mark-count'), null);

// One page on screen: the panel marks it, then lists it.
visible = [0]; mark.click();
assert.ok(panelOf(), 'button opens the panel'); assert.equal(mark.getAttribute('aria-expanded'), 'true');
assert.deepEqual(picks().map(p => p.querySelector('span').textContent), ['Bookmark cover']);
assert.equal(panelOf().querySelector('.book-marks-title'), null, 'no headings');
assert.equal(panelOf().querySelector('.book-marks-empty').textContent, 'No bookmarks yet.');
picks()[0].click();
assert.deepEqual(marks.marks(), [0], 'a single page is marked from the panel');
assert.equal(picks()[0].getAttribute('aria-pressed'), 'true', 'panel stays open and shows the state');
assert.deepEqual(jumps().map(r => r.textContent), ['Cover'], 'and lists it');
assert.equal(mark.querySelector('.book-mark-count').textContent, '1');
assert.equal(mark.getAttribute('aria-pressed'), 'true');
picks()[0].click(); assert.deepEqual(marks.marks(), [], 'and unmarked again');
mark.click(); assert.equal(panelOf(), null, 'button again closes the panel');

// A spread: left and/or right can be marked.
visible = [3, 4]; marks.refresh(); mark.click();
assert.deepEqual(picks().map(p => p.querySelector('span').textContent), ['p. 4', 'p. 5']);
assert.equal(panelOf().querySelector('img'), null, 'no thumbnails');
picks()[1].click(); assert.deepEqual(marks.marks(), [4], 'right page of a spread can be marked');
picks()[0].click(); assert.deepEqual(marks.marks(), [3, 4], 'both pages of a spread');
picks()[1].click(); assert.deepEqual(marks.marks(), [3], 'unmark one side only');
assert.ok(pages[3].querySelector('.book-ribbon'), 'ribbon on the marked page');
assert.equal(pages[4].querySelector('.book-ribbon'), null);
visible = [1, 2]; marks.refresh(); picks()[0].click();
assert.deepEqual(marks.marks(), [1, 3]); assert.equal(mark.querySelector('.book-mark-count').textContent, '2');
assert.deepEqual(JSON.parse(localStorage.getItem(key)), [1, 3], 'saved on this device');

const rows = jumps();
assert.deepEqual(rows.map(r => r.textContent), ['Page 2', 'Page 4']);
rows[1].click();
assert.equal(jumped, 3, 'jumps to the bookmarked page'); assert.equal(panelOf(), null, 'panel closes');

mark.click(); w.document.querySelector('.book-mark-remove').click();
assert.deepEqual(marks.marks(), [3], 'removed from the list');
assert.equal(pages[1].querySelector('.book-ribbon'), null, 'ribbon removed');
w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape' }));
assert.equal(panelOf(), null, 'Escape closes');

// Nothing on screen (mid-turn): no empty section.
visible = []; marks.refresh(); mark.click();
assert.equal(w.document.querySelector('.bm-picks'), null); mark.click();
// Indonesian page: Indonesian labels.
w.document.documentElement.lang = 'id'; visible = [3]; marks.refresh(); mark.click();
assert.ok(mark.textContent.startsWith('🔖 Penanda'));
assert.equal(picks()[0].querySelector('span').textContent, 'Halaman 4 ditandai');
assert.deepEqual(jumps().map(r => r.textContent), ['Halaman 4']);
mark.click(); w.document.documentElement.lang = 'en';

// Opening the same book again (preview rebinds buttons per PDF): no duplicate handlers.
marks = bind();
assert.deepEqual(marks.marks(), [3], 'bookmarks survive reopening the book');
visible = [5]; marks.refresh(); mark.click(); picks()[0].click();
assert.deepEqual(marks.marks(), [3, 5], 'one click adds exactly one bookmark after rebinding');
assert.equal(w.document.querySelectorAll('.book-marks').length, 1);
mark.click();
localStorage.setItem(key, 'not json');
assert.deepEqual(B.load(key), [], 'corrupt storage is ignored');
// Every book reaches a lone back cover: odd page counts need one blank,
// even page counts need an inside sheet and a separate closing sheet.
const L = global.FlipbookLayout;
const make = n => Array.from({ length: n }, () => w.document.createElement('article'));
const odd = make(11), sheets = L.withBackCover(odd, 'page');
assert.equal(sheets.length, 12); assert.equal(sheets[11].className, 'page book-back-blank');
assert.equal(odd.length, 11, 'document pages untouched');
const even = L.withBackCover(make(12), 'page');
assert.equal(even.length, 14); assert.equal(even[12].className, 'page book-back-blank');
assert.equal(even[13].getAttribute('aria-label'), 'Back cover');
assert.equal(L.withBackCover(make(1), 'page').length, 1, 'a single page stays alone');
assert.equal(L.withBackCover(make(2), 'page').length, 2, 'too short for a back cover');
console.log('PASS bookmarks: ribbons, left/right picker on spreads, list jump/remove, Escape, persistence per book, rebind without duplicates');
