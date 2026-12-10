// Barengan (assets/team-merge.js): two people on one book are joined chapter by chapter; the same chapter changed by both
// keeps the server's and is reported, so the page can keep the other as a copy.
const assert = require('node:assert/strict');
require('../assets/team-merge.js');
const { merge, split } = global.TeamMerge;

const book = (chapters, extra = {}) => ({
  title: 'Buku', prompt: '', refs: [], chapterInfo: {}, chapterLit: {}, bookChapters: chapters.map(c => c[0]),
  text: 'Buku\n\n' + chapters.map(([t, body], i) => `Bab ${i + 1}\n${t}` + (body ? '\n\n' + body : '')).join('\n\n') + '\n\n', ...extra,
});
const bodies = d => split(d).parts.map(p => p.body);
const base = book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]);

// each writes their own chapter
let r = merge(base, book([['Satu', 'isi satu A'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]),
  book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', 'ditulis B']]));
assert.deepEqual(r.conflicts, []);
assert.deepEqual(bodies(r.draft), ['isi satu A', '### 2.1 Anak\n\nisi dua', 'ditulis B']);

// the same chapter: the server's stays, and it is named
r = merge(base, book([['Satu', 'punya A'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]),
  book([['Satu', 'punya B'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]));
assert.deepEqual(r.conflicts, ['Satu']);
assert.equal(bodies(r.draft)[0], 'punya B');

// extra blank lines from the editor are not a change
r = merge(base, book([['Satu', 'isi satu A'], ['Dua', '### 2.1 Anak\n\n\nisi dua  '], ['Tiga', '']]),
  book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua B'], ['Tiga', '']]));
assert.deepEqual(r.conflicts, []);
assert.deepEqual(bodies(r.draft), ['isi satu A', '### 2.1 Anak\n\nisi dua B', '']);

// one deletes the first chapter while the other writes in the second: the numbers follow, the writing stays
r = merge(base, book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua A'], ['Tiga', '']]),
  book([['Dua', '### 1.1 Anak\n\nisi dua'], ['Tiga', '']]));
assert.deepEqual(r.conflicts, []);
assert.deepEqual(r.draft.bookChapters, ['Dua', 'Tiga']);
assert.match(r.draft.text, /Bab 1\nDua\n\n### 1\.1 Anak\n\nisi dua A\n\nBab 2\nTiga/);

// deleted by one, being written by the other: it is not lost
r = merge(base, book([['Satu', 'isi satu'], ['Tiga', '']]),
  book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua B'], ['Tiga', '']]));
assert.deepEqual(r.draft.bookChapters, ['Satu', 'Dua', 'Tiga']);
assert.deepEqual(r.conflicts, ['Dua']);

// both add a chapter
const add = (name, body) => book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', ''], [name, body]]);
r = merge(base, add('Bab baru', 'punya A'), add('Lampiran', 'punya B'));
assert.equal(r.draft.bookChapters.length, 5);
assert.ok(bodies(r.draft).includes('punya A') && bodies(r.draft).includes('punya B'));

// one renames a chapter, the other writes it
r = merge(base, book([['Satu', 'isi satu A'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]),
  book([['Pembuka', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']]));
assert.deepEqual(r.conflicts, []);
assert.equal(r.draft.bookChapters[0], 'Pembuka');
assert.equal(bodies(r.draft)[0], 'isi satu A');

// the popup's details and the other fields, each from whoever changed them
const withInfo = (info, extra) => book([['Satu', 'isi satu'], ['Dua', '### 2.1 Anak\n\nisi dua'], ['Tiga', '']], { chapterInfo: info, ...extra });
r = merge(base, withInfo({ satu: { desc: 'dari A' } }, { title: 'Judul A', refs: [{ id: 'a' }] }),
  withInfo({ dua: { desc: 'dari B' } }, { prompt: 'tema B', refs: [{ id: 'b' }] }));
assert.deepEqual(r.conflicts, []);
assert.deepEqual(r.draft.chapterInfo, { satu: { desc: 'dari A' }, dua: { desc: 'dari B' } });
assert.equal(r.draft.title, 'Judul A');
assert.equal(r.draft.prompt, 'tema B');
assert.deepEqual(r.draft.refs.map(x => x.id), ['b', 'a']);

// the bibliography is not part of the last chapter
assert.deepEqual(bodies({ ...base, text: base.text + 'Daftar Pustaka\n\nPenulis. (2020).\n' }), ['isi satu', '### 2.1 Anak\n\nisi dua', '']);

// nothing of mine changed: theirs as it is
const theirs = add('Baru', 'x');
assert.equal(merge(base, base, theirs).draft, theirs);
console.log('team merge ok');
