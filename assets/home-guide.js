/* "Cara buat katalog" sample on the home hero (owner, 5 Dec 2026): a tutorial on making a product catalog with the flipbook,
   laid out like the Nivora catalog sample, made of HTML pages so every page moves (a cursor works a small MyFlipbook) as soon
   as it shows. Content: the article "Cara Membuat Katalog Produk Digital (Flipbook) untuk UMKM" (articles.py). Styles:
   home-guide.css. The flipbook hides pages it isn't showing (display:none), so each page's animation starts again whenever
   it appears. It is what the catalog slot ("interior", the Nivora thumbnail) opens: the owner wanted no slot of its own.
   The "Buku" slot ("travel", the Jelajah thumbnail) opens a second one (owner, 7 Dec 2026: "untuk buku ini kasih tutorial create ebook"):
   how to make an e-book with Buat Buku (notebook.html?mode=book), also with the app's real screens (assets/guide/<id|en>/book-*.webp, taken by
   tools/guide-book-shots.cjs); its page 1 is the cover the hero already shows for that slot. */
(function () {
  'use strict';
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  // a text in both languages (assets/i18n.js swaps data-en)
  var T = function (tag, id, en, cls) { return '<' + tag + (cls ? ' class="' + cls + '"' : '') + ' data-en="' + esc(en) + '">' + id + '</' + tag + '>'; };
  var I = {
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    device: '<rect x="2" y="4" width="13" height="10" rx="1.5"/><path d="M5.5 18h6M8.5 14v4"/><rect x="17" y="8" width="5" height="11" rx="1"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 17.8 9.2 4.4 4.4 0 0 1 17.5 18z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
    title: '<path d="M5 7V4h14v3M12 4v16M9 20h6"/>',
    book: '<path d="M2 5.5c3-1.3 6.5-1.3 10 1 3.5-2.3 7-2.3 10-1v13c-3-1.3-6.5-1.3-10 1-3.5-2.3-7-2.3-10-1z"/><path d="M12 6.5v13"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    usb: '<rect x="7" y="9" width="10" height="12" rx="2"/><path d="M9 9V3h6v6M11 5v1M13 5v1"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
    cover: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
    squeeze: '<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/>',
    leaf: '<path d="M5 19C5 11 11 5 20 5c0 9-6 15-14 15"/><path d="M5 19c4-4 7-6 10-8"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
    photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
    at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1"/>',
    store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9"/><path d="M5.5 11.5V20h13v-8.5M10 20v-5h4v5"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
    focus: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><rect x="7" y="6" width="10" height="8" rx="1"/><path d="M7 17.5h6"/>',
    mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    spark: '<path d="M11 3l1.9 5.6L18.5 10.5l-5.6 1.9L11 18l-1.9-5.6L3.5 10.5l5.6-1.9z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4.5 4.5"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    swap: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 3h4M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>'
  };
  var icon = function (name, cls) { return '<svg class="' + (cls || 'gd-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[name] + '</svg>'; };
  // the app's own screens (assets/guide/<id|en>/<name>.webp, taken from the real flipbook.html / library.html by tools/guide-shots.cjs)
  var GS = 'assets/guide/', GSV = '3';
  var gs = function (name, cls) { return '<img class="gs' + (cls ? ' ' + cls : '') + '" data-gs="' + name + '" alt="" decoding="async" draggable="false">'; };
  var gsPaint = function (page) {
    var l = window.I18N && I18N.get && I18N.get() === 'en' ? 'en' : 'id';
    page.querySelectorAll('img[data-gs]').forEach(function (im) { var u = GS + l + '/' + im.dataset.gs + '.webp?v=' + GSV; if (im.getAttribute('src') !== u) im.setAttribute('src', u); });
  };
  var cursor = '<svg class="gd-cur" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6.2 1.6L9.6 19z" fill="#1F1D1A" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  // the shop's products: a jar of tarts, a pouch of coffee, a bottle of chili sauce, a woven bag
  var SHAPE = {
    jar: '<rect x="8" y="3.5" width="8" height="3" rx="1"/><path d="M6.5 8h11v11.5a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/>',
    pouch: '<path d="M7 3h10l1.2 4.5L17 21H7L5.8 7.5z"/>',
    bottle: '<path d="M10 2.5h4v3.5l2 3v12.5H8V9l2-3z"/>',
    bag: '<path d="M4.5 9.5h15l-1.3 11.5H5.8z"/><path d="M8.5 9.5V7.5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/>'
  };
  var PROD = [['jar', 'a', 'Nastar Keju', 'Cheese tarts', 'Rp 85.000'], ['pouch', 'b', 'Kopi Gayo 250 g', 'Gayo coffee 250 g', 'Rp 62.000'],
    ['bottle', 'c', 'Sambal Bawang', 'Garlic chili', 'Rp 28.000'], ['bag', 'd', 'Tas Anyaman', 'Woven bag', 'Rp 145.000']];
  var shape = function (k) { return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SHAPE[k] + '</svg>'; };
  // a product card: photo, name, price. o: cls, i (stagger index), badge (on the photo), price (in place of the usual one)
  var prod = function (n, o) {
    var p = PROD[n]; o = o || {};
    return '<span class="pr pr-' + p[1] + (o.cls ? ' ' + o.cls : '') + '"' + (o.i != null ? ' style="--i:' + o.i + '"' : '') + '><span class="pr-ph">'
      + (o.badge || '') + shape(p[0]) + '</span>' + T('span', p[2], p[3], 'pr-n') + '<b class="pr-p">' + (o.price || p[4]) + '</b></span>';
  };
  // a catalog page in miniature: a heading bar and n small product tiles
  var cat = function (n, from) {
    var s = '<b class="pg-h"></b><span class="mg">';
    for (var i = 0; i < n; i++) { var p = PROD[((from || 0) + i) % 4]; s += '<span class="mg-t pr-' + p[1] + '"><span class="mg-ph">' + shape(p[0]) + '</span><i></i><i></i></span>'; }
    return s + '</span>';
  };

  var head = function (no, book) {
    return '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + (book === 5 ? T('span', 'Panduan cari jurnal', 'Search guide') : book === 4 ? T('span', 'Panduan konversi', 'Conversion guide') : book === 3 ? T('span', 'Panduan AI Ringkasan', 'AI Summarizer guide') : book === 2 ? T('span', 'Panduan atur PDF', 'PDF guide') : book ? T('span', 'Panduan e-book', 'E-book guide') : T('span', 'Panduan katalog', 'Catalog guide')) + '<i></i>' + T('span', 'Halaman ' + no, 'Page ' + no) + '</span></div>';
  };
  var foot = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari PDF jadi katalog digital', 'From PDF to a digital catalog') + '</div>';
  var footBook = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari satu ide jadi e-book', 'From one idea to an e-book') + '</div>';
  var step = function (no, kid, ken, id, en, lid, len) {
    return '<div class="gd-top">' + T('p', kid, ken, 'gd-kicker') + '<h3 class="gd-h">' + (no ? '<b class="gd-no">' + no + '</b>' : '') + T('span', id, en) + '</h3>'
      + T('p', lid, len, 'gd-lead') + '</div>';
  };
  var trio = function (items, cls) {
    return '<div class="gd-trio ' + (cls || '') + '">' + items.map(function (it) {
      return '<div class="gd-item"><span class="gd-dot">' + icon(it[0]) + '</span>' + T('b', it[1], it[2]) + T('small', it[3], it[4]) + '</div>';
    }).join('') + '</div>';
  };
  var grid = function (items) {
    return '<div class="gd-grid">' + items.map(function (it) {
      return '<div class="gd-item"><span class="gd-dot">' + icon(it[0]) + '</span><span>' + T('b', it[1], it[2]) + T('small', it[3], it[4]) + '</span></div>';
    }).join('') + '</div>';
  };
  // a book page whose leaf keeps turning
  var spread = function (cls) {
    return '<span class="' + cls + '"><span class="cv-page cv-l">' + cat(4) + '</span><span class="cv-page cv-r">' + cat(4, 2) + '</span>'
      + '<span class="cv-leaf"><span class="cv-face">' + cat(4, 1) + '</span><span class="cv-face cv-back">' + cat(4, 3) + '</span></span></span>';
  };

  var PAGES = [
    // 1 cover: a catalog PDF slides into a book whose page keeps turning
    ['gd-cover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan untuk UMKM', 'For small businesses') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara membuat', 'How to make a', 'gd-kicker')
      + T('h2', 'Katalog<br>Digital', 'Digital<br>Catalog', 'gd-title') + T('p', 'dengan fitur flipbook', 'with the flipbook', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Satukan semua produk dalam satu tautan yang rapi dan enak dibolak-balik. Kirim lewat WhatsApp atau pasang di bio Instagram, tanpa mengirim foto satu per satu.',
        'Put every product in one tidy link that turns like a book. Send it on WhatsApp or put it in your Instagram bio, instead of sending photos one by one.', 'gd-lead')
      + '<div class="gd-art cv-art" aria-hidden="true"><span class="cv-pdf"><b>PDF</b>' + cat(4) + '</span>' + spread('cv-book') + '</div>'
      + '<ol class="gd-steps">' + [['Siapkan PDF', 'Prepare a PDF'], ['Tambah sumber', 'Add source'], ['Periksa', 'Check'], ['Simpan', 'Save'], ['Bagikan', 'Share']]
        .map(function (s, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', s[0], s[1]) + '</li>'; }).join('') + '</ol>' + foot],
    // 2 what goes in: a catalog page fills up, product by product, then prices and the order button
    ['gd-isi', head('03') + step('', 'Sebelum mulai', 'Before you start', 'Isi katalog yang menjual', 'What a catalog needs',
      'Pembeli ingin melihat produk, harga, dan cara memesan tanpa harus bertanya dulu.',
      'Buyers want to see the product, the price and how to order without having to ask first.')
      + '<div class="gd-art is-art" aria-hidden="true"><span class="is-page"><span class="is-hd"><span class="is-logo">T</span>' + T('b', 'Toko Anda', 'Your Shop')
      + '<small>Ramadan 2026</small></span><span class="is-row">' + [0, 1, 2, 3].map(function (i) { return prod(i, {i: i}); }).join('') + '</span>'
      + '<span class="is-wa">' + icon('chat') + T('span', 'Pesan lewat WhatsApp', 'Order on WhatsApp') + '<em>08xx-xxxx-xxxx</em></span></span></div>'
      + grid([['camera', 'Foto terang &amp; seragam', 'Bright, matching photos', 'Latar polos, cahaya cukup.', 'Plain background, good light.'],
        ['tag', 'Nama, varian &amp; harga', 'Name, variant and price', 'Atau kisaran harganya.', 'Or a price range.'],
        ['chat', 'Cara memesan', 'How to order', 'Nomor WhatsApp, lokasi, area kirim.', 'WhatsApp number, location, delivery area.'],
        ['cover', 'Sampul berlogo', 'A cover with your logo', 'Logo dan nama usaha di depan.', 'Logo and business name up front.']]) + foot],
    // 3 step 01: the catalog laid out in an app and saved as a PDF; the file name is the book's title
    ['gd-s1', head('04') + step('01', 'Langkah pertama', 'Step one', 'Siapkan PDF-nya', 'Prepare the PDF',
      'Susun katalog di aplikasi yang biasa Anda pakai dan simpan sebagai PDF. Beri nama file yang jelas: nama file menjadi judul buku.',
      'Lay out the catalog in the app you already use and save it as a PDF. Give the file a clear name: the file name becomes the book title.')
      + '<div class="gd-art pf-art" aria-hidden="true"><span class="pf-apps"><span style="--i:0">Canva</span><span style="--i:1">PowerPoint</span><span style="--i:2">Word</span></span>'
      + '<svg class="pf-arrow" viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h42M35 4l9 8-9 8"/></svg>'
      + '<span class="pf-file"><span class="pf-pdf">PDF</span><b>katalog-nivora-home.pdf</b><i>✓</i></span>'
      + T('small', 'Nama file = judul buku', 'File name = book title', 'pf-note') + '</div>'
      + trio([['layout', 'Canva', 'Canva', 'Unduh, pilih tipe file PDF.', 'Download, choose PDF as the file type.'],
        ['file', 'PowerPoint / Word', 'PowerPoint / Word', 'Simpan sebagai PDF, atau unggah filenya langsung.', 'Save as PDF, or upload the file as it is.'],
        ['photo', 'Foto produk saja', 'Only photos', 'Pilih semuanya sekaligus, jadi satu katalog.', 'Pick them all at once; they become one catalog.']]) + foot],
    // 4 step 02: Tambah sumber (the real sidebar), its window, the file dropped on the box, the book loaded
    ['gd-s2', head('05') + step('02', 'Langkah kedua', 'Step two', 'Tambah sumber', 'Add a source',
      'Buka Flipbook, tekan Tambah sumber, lalu unggah file katalog. Halaman pertama langsung tampil.',
      'Open Flipbook, press Add source and upload the catalog file. The first page shows right away.')
      + '<div class="gd-art gs-art gs-add" aria-hidden="true">' + gs('side-empty', 'ga-a') + gs('modal', 'ga-b') + gs('modal-over', 'ga-c') + gs('side-book', 'ga-d')
      + '<span class="ga-chip"><span class="fc"><b>PDF</b><span>katalog-nivora-home.pdf</span></span>' + cursor + '</span>' + cursor.replace('gd-cur', 'gd-cur ga-cur') + '</div>'
      + trio([['device', 'Unggah file', 'Upload file', 'Pilih file di komputer atau HP.', 'Pick a file on your computer or phone.'],
        ['cloud', 'Google Drive', 'Google Drive', 'Ambil langsung dari Drive.', 'Take it straight from Drive.'],
        ['link', 'Tempel tautan', 'Paste a link', 'PDF atau halaman web.', 'A PDF or a web page.']]) + foot],
    // 5 step 03: the real window; the camera goes to the buttons under the book, a page is turned, then full screen
    ['gd-s3', head('06') + step('03', 'Langkah ketiga', 'Step three', 'Periksa seperti pembeli', 'Check it like a buyer',
      'Balik halamannya, lalu pastikan urutan produk, harga, dan foto terbaca jelas.',
      'Turn the pages and make sure the order of products, prices and photos read clearly.')
      + '<div class="gd-art gs-art gs-read" aria-hidden="true"><span class="gs-cam">' + gs('win-cover', 'gr-a') + gs('win-spread', 'gr-b')
      + '<span class="gs-ring gr-r1"></span><span class="gs-ring gr-r2"></span>' + cursor.replace('gd-cur', 'gd-cur gr-cur') + '</span></div>'
      + trio([['book', 'Balik halaman', 'Turn the pages', 'Tombol → atau geser halamannya.', 'The → button, or swipe the page.'],
        ['mark', 'Penanda', 'Mark', 'Tandai halaman yang perlu diperbaiki.', 'Mark pages that need fixing.'],
        ['full', 'Layar penuh', 'Full screen', 'Pastikan foto dan harga terbaca.', 'Make sure photos and prices read well.']]) + foot],
    // 6 step 04: Simpan ke My Library (the real sidebar, before and after), then Perpustakaan Saya
    ['gd-s4', head('07') + step('04', 'Langkah keempat', 'Step four', 'Simpan ke My Library', 'Save to My Library',
      'Katalog tersimpan di akun Anda dan bisa dibuka lagi kapan saja dari Perpustakaan Saya, tanpa mengunggah ulang.',
      'The catalog is kept in your account and opens again any time from My Library, without uploading it again.')
      + '<div class="gd-art gs-art gs-save" aria-hidden="true">' + gs('side-book', 'gv-a') + gs('side-saved', 'gv-b') + gs('library', 'gv-c') + cursor.replace('gd-cur', 'gd-cur gv-cur') + '</div>'
      + '<blockquote class="gd-quote">' + icon('leaf', 'gd-leaf') + T('span', '“Semua katalog toko Anda di satu rak.”', '“Every catalog of your shop on one shelf.”') + '</blockquote>' + foot],
    // 7 step 05: Bagikan (top right of the real window), the real window with the link and Salin tautan, then the link in a chat
    ['gd-s5', head('08') + step('05', 'Langkah kelima', 'Step five', 'Bagikan ke pembeli', 'Share it with buyers',
      'Tekan Bagikan di kanan atas, lalu salin tautannya. Pembeli membukanya di browser HP tanpa login.',
      'Press Share at the top right, then copy the link. Buyers open it in their phone browser without logging in.')
      + '<div class="gd-art gs-art gs-share" aria-hidden="true"><span class="gs-cam gh-cam">' + gs('win-cover', 'gh-a') + '<span class="gs-ring gh-ring"></span>' + cursor.replace('gd-cur', 'gd-cur gh-cur') + '</span>'
      + gs('share', 'gh-b') + gs('copied', 'gh-c') + cursor.replace('gd-cur', 'gd-cur gh-cur2')
      + '<span class="sh-phone">' + T('span', 'Kak, ada katalognya?', 'Hi, do you have a catalog?', 'sh-in')
      + '<span class="sh-msg"><span class="sh-card"><span class="sh-cv"><i></i></span><span>' + T('b', 'Katalog Nivora Home', 'Nivora Home Catalog') + '<small>myflipbookpro.com</small></span></span><em>✓✓</em></span>'
      + T('span', 'Pesan no. 3, dua ya', 'Two of no. 3, please', 'sh-in sh-in2') + '</span></div>'
      + trio([['chat', 'WhatsApp', 'WhatsApp', 'Kirim ke pelanggan dan grup.', 'Send it to customers and groups.'],
        ['at', 'Bio Instagram / TikTok', 'Instagram / TikTok bio', 'Pasang link di profil toko.', 'Put the link on your profile.'],
        ['store', 'Marketplace', 'Marketplace', 'Tulis di deskripsi toko.', 'Add it to the shop description.']]) + foot],
    // 8 offline: no signal on the phone, the catalog still turns; the showroom screen too
    ['gd-off', head('09') + step('', 'Tanpa internet', 'Offline', 'Untuk tim sales &amp; toko', 'For sales teams and shops',
      'Sales di daerah tanpa sinyal atau komputer kasir di showroom? Katalog bisa dibawa sebagai file atau aplikasi.',
      'Sales staff out of signal range, or a till computer in the showroom? Take the catalog along as a file or an app.')
      + '<div class="gd-art of-art" aria-hidden="true"><span class="of-phone"><span class="of-st"><span class="of-sig"><i></i><i></i><i></i><i></i></span>'
      + T('span', 'Tanpa sinyal', 'No signal', 'of-chip') + '</span><span class="of-scr"><span class="of-pg">' + cat(4, 2) + '</span>'
      + '<span class="of-leaf">' + cat(4) + '</span></span></span>'
      + '<span class="of-mon"><span class="of-mp">' + cat(4) + '</span><span class="of-mp">' + cat(4, 2) + '</span></span><span class="of-stand"></span>'
      + '<span class="of-ok">✓</span></div>'
      + trio([['usb', 'Simpan HTML offline', 'Save offline HTML', 'Satu file, dibuka tanpa internet.', 'One file that opens without internet.'],
        ['phone', 'Buat APK Android', 'Build Android APK', 'Untuk HP tim sales (paket Pro).', 'For the sales team’s phones (Pro plan).'],
        ['monitor', 'Buat EXE Windows', 'Build Windows EXE', 'Untuk komputer kasir &amp; showroom (paket Business).', 'For till and showroom computers (Business plan).']]) + foot],
    // 9 tips: the best seller moves to the front, a price is brought up to date
    ['gd-tips', head('10') + step('', 'Tips', 'Tips', 'Katalog yang bikin pembeli pesan', 'A catalog that gets orders',
      'Empat kebiasaan kecil dari katalog yang laris.',
      'Four small habits of catalogs that sell.')
      + '<div class="gd-art tp-art" aria-hidden="true">'
      + prod(1, {cls: 'tp-c p1', price: '<s>Rp 68.000</s><span class="tp-new">Rp 62.000</span>'}) + prod(2, {cls: 'tp-c p2'})
      + prod(0, {cls: 'tp-c p3', badge: T('span', 'Terlaris', 'Best seller', 'tp-star')})
      + '<span class="tp-ok">✓</span></div>'
      + grid([['focus', 'Satu halaman, satu fokus', 'One page, one focus', 'Foto besar, teks secukupnya.', 'A big photo, just enough text.'],
        ['star', 'Terlaris di depan', 'Best sellers first', 'Produk andalan di halaman awal.', 'Top products on the first pages.'],
        ['refresh', 'Perbarui harga', 'Keep prices current', 'Ubah PDF, simpan lagi, bagikan tautan terbaru.', 'Edit the PDF, save again, share the newest link.'],
        ['squeeze', 'Kompres PDF besar', 'Compress big PDFs', 'Agar cepat dibuka di HP.', 'So it opens fast on phones.']]) + foot],
    // 11 what buyers ask (the FAQ of the article), so that the book has an even number of pages after the Nivora cover
    ['gd-faq', head('11') + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda membagikan katalog.',
      'Three short answers before you share your catalog.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['phone', 'Apakah pembeli harus mengunduh katalog?', 'Do buyers have to download the catalog?', 'Tidak. Pembeli membaca katalog di browser HP lewat tautan, tanpa mengunduh apa pun.', 'No. They read it in their phone browser through the link, with nothing to download.'],
        ['refresh', 'Bagaimana kalau harga berubah?', 'What if a price changes?', 'Perbarui file katalog, simpan lagi, lalu bagikan tautan terbaru.', 'Update the catalog file, save it again, then share the newest link.'],
        ['usb', 'Bisa dibuka tanpa internet?', 'Can it open without internet?', 'Bisa, lewat HTML offline, aplikasi Android (paket Pro), atau Windows (paket Business).', 'Yes, as offline HTML, an Android app (Pro plan) or a Windows app (Business plan).']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + foot],
    // 10 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap membuat katalog toko Anda?', 'Ready to make your shop’s catalog?', 'gd-title')
      + T('p', 'Pembeli cukup membuka tautan, tanpa mengunduh aplikasi apa pun.', 'Buyers just open a link, with no app to download.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="flipbook.html">' + T('span', 'Buat katalog', 'Make a catalog') + '</a>'
      + '<a class="gd-more" href="/artikel/cara-membuat-katalog-produk-digital">' + T('span', 'Baca panduan lengkap', 'Read the full guide') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  // ---- "Cara membuat e-book" (the "Buku" slot): the real Buat Buku screens, a cursor that clicks, a ring on what it clicks
  // pts: one {i: [x, y, ringLeft, ringTop, ringWidth, ringHeight], e: [...]} per click (percent of the screen; e: where the English screen differs)
  var bkVars = function (pre, a) { return a ? '--' + pre + 'x:' + a[0] + '%;--' + pre + 'y:' + a[1] + '%;--' + pre + 'rx:' + a[2] + '%;--' + pre + 'ry:' + a[3] + '%;--' + pre + 'rw:' + a[4] + '%;--' + pre + 'rh:' + a[5] + '%;' : ''; };
  var bk = function (shots, pts) {
    var n = shots.length, out = '<div class="gd-art gs-art bk-art bk-n' + n + '" aria-hidden="true">';
    shots.forEach(function (name, i) { out += gs(name, 'bk-' + 'abc'.charAt(i) + (i === n - 1 ? ' bk-last' : '')); });
    pts.forEach(function (pt, i) {
      if (!pt) return;
      var v = bkVars('i', pt.i) + bkVars('e', pt.e);
      out += '<span class="gs-ring bk-ring bk-r' + (i + 1) + '" style="' + v + '"></span>' + cursor.replace('class="gd-cur"', 'class="gd-cur bk-cur bk-k' + (i + 1) + '" style="' + v + '"');
    });
    return out + '</div>';
  };
  var lines = function (n) { var s = ''; for (var i = 0; i < n; i++) s += '<i class="tx"></i>'; return s; };
  // a text page in miniature (a book of words, where the catalog's pages are tiles)
  var tpage = function (n) { return '<b class="pg-h"></b>' + lines(n); };
  var tspread = function (cls) {
    return '<span class="' + cls + '"><span class="cv-page cv-l">' + tpage(7) + '</span><span class="cv-page cv-r">' + tpage(8) + '</span>'
      + '<span class="cv-leaf"><span class="cv-face">' + tpage(6) + '</span><span class="cv-face cv-back">' + tpage(8) + '</span></span></span>';
  };
  var AN = [['cv', 'Sampul depan', 'Front cover', 'Judul, gambar, warna.', 'Title, picture, colour.'], ['pf', 'Kata Pengantar', 'Preface', 'Ditulis AI atau Anda.', 'By AI, or by you.'],
    ['toc', 'Daftar Isi', 'Contents', 'Otomatis, bernomor halaman.', 'Automatic, with page numbers.'], ['ch', 'Bab', 'Chapters', 'Dari outline Anda.', 'From your outline.'],
    ['rf', 'Daftar Pustaka', 'References', 'Otomatis dari sumber.', 'Automatic, from sources.'], ['bc', 'Sampul belakang', 'Back cover', 'Sinopsis, tentang penulis.', 'Synopsis, about the author.']];

  var BOOK = [
    // 2 title: an idea types itself into a prompt card, a book appears whose page keeps turning
    ['gd-cover gd-ecover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan untuk penulis', 'For writers') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara membuat', 'How to make an', 'gd-kicker')
      + T('h2', 'E-book<br>dengan AI', 'E-book<br>with AI', 'gd-title') + T('p', 'di Buat Buku', 'with Make a Book', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Dari satu ide menjadi buku lengkap: sampul, kata pengantar, daftar isi, dan bab-babnya. Anda tinggal memeriksa dan merapikan, lalu membagikannya sebagai flipbook.',
        'From one idea to a complete book: cover, preface, contents and chapters. You only check and polish it, then share it as a flipbook.', 'gd-lead')
      + '<div class="gd-art cv-art ec-art" aria-hidden="true"><span class="cv-pdf ec-prompt"><b>AI</b>' + lines(5) + '<em></em></span>' + tspread('cv-book') + '</div>'
      + '<ol class="gd-steps n6">' + [['Tema', 'Theme'], ['Sumber', 'Sources'], ['Outline', 'Outline'], ['Tulis bab', 'Write'], ['Sampul', 'Cover'], ['Cetak', 'Print']]
        .map(function (st, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', st[0], st[1]) + '</li>'; }).join('') + '</ol>' + footBook],
    // 3 what a book is made of: its six parts appear one after the other
    ['gd-isi gd-an', head('03', 1) + step('', 'Sebelum mulai', 'Before you start', 'Satu buku, enam bagian', 'One book, six parts',
      'Buat Buku menyiapkan semuanya. Anda cukup membawa idenya.', 'Make a Book prepares all of it. You only bring the idea.')
      + '<div class="gd-art an-art" aria-hidden="true">' + AN.map(function (a, i) {
        return '<span class="an-c" style="--i:' + i + '"><span class="an-pg an-' + a[0] + '">' + lines(4) + '</span><span class="an-t">' + T('b', a[1], a[2]) + T('small', a[3], a[4]) + '</span></span>';
      }).join('') + '</div>'
      + grid([['bulb', 'Satu ide cukup', 'One idea is enough', 'Topik, pembaca, jumlah bab, dan gaya tulisan.', 'Topic, readers, number of chapters and writing style.'],
        ['file', 'PDF referensi', 'Reference PDFs', 'Opsional. Isi buku mengikuti sumber Anda.', 'Optional. The book follows your sources.'],
        ['photo', 'Gambar sampul', 'Cover picture', 'Opsional, untuk sampul depan dan belakang.', 'Optional, for the front and back cover.'],
        ['spark', 'Fitur AI', 'The AI features', 'Setiap permintaan AI memakai kredit paket Anda.', 'Each AI request uses credits from your plan.']]) + footBook],
    // 4 step 01 (phase 1, Tema): a new book, its theme and title
    ['gd-s1', head('04', 1) + step('01', 'Langkah pertama', 'Step one', 'Tema dan judul', 'Theme and title',
      'Buka Buat Buku, tekan Buku baru, lalu tulis tema bukunya. Judul dan subjudul bisa diketik sendiri, atau tekan Generate.',
      'Open Make a Book, press New book and write the book theme. Type the title and subtitle yourself, or press Generate.')
      + bk(['book-new-a', 'book-new-b'], [{i: [27.7, 16.7, 1.7, 11.8, 43.3, 7.6]}, {i: [81.3, 66.7, 64.5, 46.1, 28, 31.7]}])
      + trio([['bulb', 'Tulis temanya', 'Write the theme', 'Sebut pembaca dan jumlah babnya.', 'Say who reads it and how many chapters.'],
        ['title', 'Judul', 'Title', 'Ketik sendiri, atau Generate.', 'Type it, or Generate.'],
        ['list', 'Empat tahap', 'Four steps', 'Tema, Bab, Sampul, Cetak di bagian atas.', 'Theme, Chapters, Cover, Print at the top.']]) + footBook],
    // 5 step 02: the reading source, then Generate makes the outline
    ['gd-s2', head('05', 1) + step('02', 'Langkah kedua', 'Step two', 'Sumber, lalu Generate', 'Sources, then Generate',
      'Unggah PDF referensi atau cari literatur bila ada, pilih gaya penulisan dan jumlah bab, lalu tekan Generate.',
      'Add reference PDFs or find literature if you like, choose the writing style and number of chapters, then press Generate.')
      + bk(['book-src-a', 'book-src-b'], [{i: [29.3, 63.3, 8, 57.1, 35.5, 9.6], e: [29.7, 63.3, 8, 57.1, 36.1, 9.6]}, {i: [51.2, 86.2, 5.7, 78.5, 75.8, 11.8], e: [51.2, 89.8, 5.7, 82.1, 75.8, 11.8]}])
      + trio([['file', 'Unggah PDF', 'Upload PDFs', 'Isi buku mengikuti referensi Anda.', 'The book follows your references.'],
        ['search', 'Cari literatur', 'Find literature', 'Cari artikel dan buku untuk jadi sumber.', 'Search articles and books to use as sources.'],
        ['pen', 'Gaya tulisan', 'Writing style', 'Populer, akademik, naratif, dan lainnya.', 'Popular, academic, narrative and more.']]) + footBook],
    // 6 step 03 (phase 2, Bab): the outline; a chapter opened with the pencil
    ['gd-s3', head('06', 1) + step('03', 'Langkah ketiga', 'Step three', 'Atur outline per bab', 'Shape the chapters',
      'Daftar bab muncul. Tekan ikon pensil untuk mengisi yang dibahas dan sub babnya, lalu tekan Save.',
      'The chapter list appears. Press the pencil to fill in what a chapter covers and its sub chapters, then press Save.')
      + bk(['book-out-a', 'book-out-b', 'book-out-c'], [{i: [61.3, 53.6, 56.7, 47, 7.6, 10.1]}, {i: [85.7, 63.3, 76, 57.9, 16.2, 8.3]}])
      + trio([['spark', 'Yang dibahas', 'What it covers', 'Ketik, atau tekan Generate.', 'Type it, or press Generate.'],
        ['list', 'Sub bab', 'Sub chapters', 'Masing-masing bisa diberi deskripsi.', 'Each can have its own description.'],
        ['plus', 'Tambah, hapus', 'Add, delete', '+ Add menambah bab, × menghapusnya.', '+ Add adds a chapter, × deletes it.']]) + footBook],
    // 7 step 04: Generate on a chapter (Selesai), its text in Edit teks
    ['gd-s4', head('07', 1) + step('04', 'Langkah keempat', 'Step four', 'Tulis tiap bab', 'Write each chapter',
      'Tekan Generate di tiap bab. Bab yang jadi ditandai Selesai, dan isinya bisa diubah di Edit teks.',
      'Press Generate on each chapter. A finished chapter is marked Done and you can change its text in Edit text.')
      + bk(['book-wr-a', 'book-wr-b', 'book-wr-c'], [{i: [76.7, 53.4, 65.7, 47.2, 18.3, 9.6]}, {i: [63.1, 62.2, 18.4, 59.3, 74.5, 4.5]}])
      + trio([['pen', 'Edit teks', 'Edit text', 'Tebal, miring, daftar, dan gambar.', 'Bold, italic, lists and pictures.'],
        ['layout', 'Halaman', 'Pages', 'Halaman seperti buku jadinya.', 'The pages as the finished book.'],
        ['chat', 'Bagikan', 'Share', 'Kerjakan satu buku bersama tim.', 'Work on one book as a team.']]) + footBook],
    // 8 step 05 (phase 3, Sampul): the covers and the book's parts
    ['gd-s5', head('08', 1) + step('05', 'Langkah kelima', 'Step five', 'Pasang sampul', 'Add the covers',
      'Klik Sampul depan dan Sampul belakang untuk memasang gambar. Atur kelengkapan bukunya, lalu tekan Save.',
      'Click Front cover and Back cover to add pictures. Set up the book’s other parts, then press Save.')
      + bk(['book-ed-a', 'book-ed-b'], [{i: [73.7, 62.4, 48.5, 10.9, 42, 79.2]}, {i: [31.5, 62.4, 6.3, 10.9, 42, 79.2]}])
      + trio([['photo', 'Gambar sampul', 'Cover pictures', 'Gambar tegak (A4) paling pas.', 'Portrait (A4) pictures fit best.'],
        ['book', 'Sisi buku', 'Spine', 'Tebalnya dihitung dari jumlah halaman.', 'Its width follows the page count.'],
        ['pen', 'Kata Pengantar', 'Preface', 'Tulis dengan Generate, plus Daftar Isi.', 'Write it with Generate, plus Contents.']]) + footBook],
    // 9 step 06 (phase 4, Cetak): print files, then Jadikan Flipbook
    ['gd-s6', head('09', 1) + step('06', 'Langkah keenam', 'Step six', 'Cetak dan flipbook', 'Print and flipbook',
      'Unduh PDF isi dan PDF sampul untuk percetakan, atau tekan Jadikan Flipbook agar bukunya siap dibalik.',
      'Download the inside and cover PDFs for the printer, or press Make this document a flipbook to turn its pages.')
      + bk(['book-fb-a', 'book-fb-b', 'book-fb-c'], [{i: [20.8, 63.3, 8, 57.1, 21.3, 9.6], e: [25.8, 63.3, 8, 57.1, 29.7, 9.6]}, {i: [42.7, 96.7, 38.1, 94.6, 7.7, 3.2], e: [42.5, 96.7, 38.1, 94.6, 7.4, 3.2]}])
      + trio([['file', 'PDF cetak', 'Print PDFs', 'Isi buku dan sampul terpisah.', 'The inside and the cover apart.'],
        ['tag', 'Data penerbit', 'Publisher', 'Jadi halaman hak cipta di buku.', 'Becomes the copyright page.'],
        ['link', 'Bagikan tautan', 'Share the link', 'Tombol Bagikan di flipbook.', 'The Share button in the flipbook.']]) + footBook],
    // 10 tips: a specific idea types itself in, then its details
    ['gd-tips gd-tk', head('10', 1) + step('', 'Tips', 'Tips', 'Buku yang enak dibaca', 'A book worth reading',
      'Empat kebiasaan kecil supaya hasilnya rapi.', 'Four small habits for a tidy result.')
      + '<div class="gd-art tk-art" aria-hidden="true"><span class="tk-box">' + T('small', 'Tulis tema bukunya', 'Write the book theme')
      + '<span class="tk-txt">' + T('span', 'Panduan wisata Yogyakarta untuk pemula, 6 bab', 'A beginner travel guide to Yogyakarta, 6 chapters') + '</span>'
      + '<span class="tk-chips">' + T('em', '6 bab', '6 chapters') + T('em', 'Populer, mudah dipahami', 'Popular nonfiction') + T('em', '+ PDF referensi', '+ reference PDF') + '</span></span>'
      + '<span class="tp-ok">✓</span></div>'
      + grid([['bulb', 'Ide yang spesifik', 'A specific idea', 'Sebut pembaca, jumlah bab, dan gaya.', 'Name the readers, chapter count and style.'],
        ['file', 'Sertakan referensi', 'Add references', 'Isi mengikuti sumber; pustaka otomatis.', 'The text follows your sources; references are automatic.'],
        ['search', 'Periksa faktanya', 'Check the facts', 'AI bisa keliru: cek nama, angka, tanggal.', 'AI can be wrong: check names, numbers and dates.'],
        ['save', 'Simpan sebelum pergi', 'Save before you leave', 'Draf ada di browser ini; simpan ke My Library.', 'The draft lives in this browser; save it to My Library.']]) + footBook],
    // 11 what writers ask
    ['gd-faq', head('11', 1) + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda menerbitkan.', 'Three short answers before you publish.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['spark', 'Apakah AI menulis seluruh bukunya?', 'Does the AI write the whole book?', 'AI menyusun outline dan menulis tiap bab. Anda tetap memeriksa dan mengedit sebelum menerbitkan.', 'The AI drafts the outline and each chapter. You still check and edit before you publish.'],
        ['save', 'Di mana bukunya tersimpan?', 'Where is my book kept?', 'Draf tersimpan di browser ini. Simpan ke My Library (paket Medium atau Pro) agar bisa dibuka lagi dari akun Anda.', 'The draft is kept in this browser. Save it to My Library (Medium or Pro plan) to open it again from your account.'],
        ['file', 'Bisa disunting di Word?', 'Can I edit it in Word?', 'Bisa. Tekan DOCX untuk mengunduh buku sebagai dokumen Word.', 'Yes. Press DOCX to download the book as a Word document.']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + footBook],
    // 12 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap menulis e-book pertama Anda?', 'Ready to write your first e-book?', 'gd-title')
      + T('p', 'Cukup satu ide. Outline, bab, dan flipbook-nya dibantu AI.', 'One idea is enough. The outline, the chapters and the flipbook come with the AI’s help.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="notebook.html?mode=book">' + T('span', 'Buat e-book', 'Make an e-book') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  // ---- "Cara meringkas dokumen" (the "summary" slot, in place of the journal sample; owner, 14 Dec 2026: "ini untuk infographic
  // dan tutorial ai ringkasan"): an infographic page, then the real AI Ringkasan screens (tools/guide-summary-shots.cjs)
  var footSum = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari dokumen panjang ke intinya', 'From a long document to its point') + '</div>';
  var smPage = function (n, marks) {
    var s = ''; for (var i = 0; i < n; i++) s += '<i class="tx' + (marks.indexOf(i) >= 0 ? ' sm-hl" style="--i:' + marks.indexOf(i) : '') + '"></i>';
    return s;
  };
  var SUM = [
    // 2 title: a page whose key lines get marked, and the three of them taken out
    ['gd-cover gd-ecover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan untuk pembaca', 'For readers') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara meringkas', 'How to summarize', 'gd-kicker')
      + T('h2', 'Dokumen<br>dengan AI', 'Documents<br>with AI', 'gd-title') + T('p', 'di AI Ringkasan', 'with AI Summarizer', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Masukkan PDF, Word, atau PowerPoint. AI menulis intinya, menjawab pertanyaan Anda, dan membantu menyusun dokumen baru.',
        'Add a PDF, Word or PowerPoint file. AI writes its main points, answers your questions and helps you draft a new document.', 'gd-lead')
      + '<div class="gd-art sm-art" aria-hidden="true"><span class="sm-page">' + smPage(11, [2, 6, 9]) + '</span><span class="sm-card">'
      + [1, 2, 3].map(function (n) { return '<span style="--i:' + (n - 1) + '"><b>' + n + '</b><i></i></span>'; }).join('') + '</span></div>'
      + '<ol class="gd-steps n6">' + [['Sumber', 'Sources'], ['Bagian', 'Part'], ['Ringkas', 'Summary'], ['Simpan', 'Keep'], ['Tanya', 'Ask'], ['Dokumen', 'Draft']]
        .map(function (st, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', st[0], st[1]) + '</li>'; }).join('') + '</ol>' + footSum],
    // 3 the infographic: what goes in, what comes out, and the choices in numbers
    ['gd-isi gd-info', head('03', 3) + step('', 'Infografis', 'Infographic', 'Sekali lihat', 'At a glance',
      'Yang Anda masukkan, yang Anda dapat, dan pilihan yang tersedia.', 'What goes in, what comes out, and the choices you have.')
      + '<div class="gd-art sf-art" aria-hidden="true">'
      + '<span class="sf-col">' + ['PDF', 'Word', 'PowerPoint'].map(function (n, i) { return '<span class="sf-in" style="--i:' + i + '">' + icon('file') + '<b>' + n + '</b></span>'; }).join('') + '</span>'
      + '<span class="sf-arrow"></span><span class="sf-ai">AI</span><span class="sf-arrow"></span>'
      + '<span class="sf-col">' + [['list', 'Ringkasan', 'Summary'], ['chat', 'Jawaban', 'Answers'], ['pen', 'Dokumen', 'Draft']].map(function (o, i) {
        return '<span class="sf-out" style="--i:' + (i + 3) + '">' + icon(o[0]) + T('b', o[1], o[2]) + '</span>'; }).join('') + '</span></div>'
      + '<div class="sf-nums">'
      + '<div><b>3</b>' + T('span', 'panjang ringkasan', 'summary lengths') + T('small', 'Pendek, Sedang, Panjang', 'Short, Medium, Long') + '</div>'
      + '<div><b>5</b>' + T('span', 'gaya bahasa', 'writing styles') + T('small', 'Standar, Formal, Santai, Pelajar, Eksekutif', 'Standard, Formal, Casual, Student, Executive') + '</div>'
      + '<div><b class="sf-cite">1</b>' + T('span', 'nomor sumber', 'source numbers') + T('small', 'Jawaban chat menunjuk halamannya', 'Chat answers point to their page') + '</div>'
      + '</div>' + footSum],
    // 4 step 01: add a source
    ['gd-s1', head('04', 3) + step('01', 'Langkah pertama', 'Step one', 'Tambah sumber', 'Add a source',
      'Buka AI Ringkasan, tekan Tambah sumber, lalu pilih file. Kartu “Ringkas bagian mana?” muncul.',
      'Open AI Summarizer, press Add sources and pick a file. The “Summarize which part?” card appears.')
      + bk(['sum-add-a', 'sum-add-b'], [{i: [31.9, 34.6, 1.9, 27.9, 50, 10.3]}, {i: [49.9, 62.9, 6.6, 9, 72.2, 82.9]}])
      + trio([['file', 'Jenis file', 'File types', 'PDF, Word, atau PowerPoint.', 'PDF, Word or PowerPoint.'],
        ['plus', 'Lebih dari satu', 'More than one', 'Beberapa dokumen bisa diringkas sekaligus.', 'Summarize several documents together.'],
        ['camera', 'Hasil scan', 'Scans', 'Halaman gambar ikut dibaca.', 'Picture pages are read too.']]) + footSum],
    // 5 step 02: the part to summarise
    ['gd-s2', head('05', 3) + step('02', 'Langkah kedua', 'Step two', 'Pilih bagiannya', 'Choose the part',
      'Klik halaman di daftar sebelah kiri (Ctrl+klik menambah), ketik nomornya, atau pilih Seluruh dokumen.',
      'Click a page in the list on the left (Ctrl+click adds more), type page numbers, or choose Whole document.')
      + bk(['sum-pick-a', 'sum-pick-b'], [{i: [31.9, 56.6, 1.9, 49.4, 50, 11]}, {i: [57.2, 56.4, 14.5, 50.5, 71.1, 9]}])
      + trio([['list', 'Daftar halaman', 'Page list', 'Shift+klik memilih satu rentang.', 'Shift+click picks a range.'],
        ['pen', 'Ketik nomor', 'Type numbers', 'Contoh: 1-3, 7.', 'Example: 1-3, 7.'],
        ['book', 'Semua isi', 'Everything', 'Dokumen tebal dibaca per bab.', 'Thick documents are read by chapter.']]) + footSum],
    // 6 step 03: length and style
    ['gd-s3', head('06', 3) + step('03', 'Langkah ketiga', 'Step three', 'Panjang dan gaya', 'Length and style',
      'Pilih panjang ringkasan dan gaya bahasanya, lalu tekan Buat ringkasan.',
      'Choose how long the summary is and how it is written, then press Make summary.')
      + bk(['sum-len-a', 'sum-len-b'], [{i: [18.6, 56, 9.8, 51, 14.6, 7.7], e: [17, 56, 9.8, 51, 12, 7.7]}, {i: [57.5, 56.4, 12.1, 50.5, 75.7, 9]}])
      + trio([['squeeze', 'Pendek', 'Short', 'Hanya yang paling penting.', 'Only what matters most.'],
        ['list', 'Panjang', 'Long', 'Lebih rinci, untuk bahan belajar.', 'More detail, for study notes.'],
        ['pen', 'Gaya', 'Style', 'Sesuaikan dengan pembacanya.', 'Match the people who read it.']]) + footSum],
    // 7 step 04: read, copy, add another part
    ['gd-s4', head('07', 3) + step('04', 'Langkah keempat', 'Step four', 'Baca dan simpan', 'Read and keep',
      'Klik teks ringkasan untuk mengeditnya. Salin, unduh .txt, atau tambah ringkasan bagian lain di bawahnya.',
      'Click the summary text to edit it. Copy it, download .txt, or add the summary of another part below.')
      + bk(['sum-read-a', 'sum-read-c'], [{i: [14.9, 56.1, 6.5, 51, 14, 7.9], e: [15.4, 56.3, 6.5, 51.2, 14.8, 7.9]}, {i: [24.4, 56.4, 6.2, 50.4, 30.4, 9.2], e: [26, 56.4, 6.2, 50.4, 33, 9.2]}])
      + trio([['save', 'Salin atau .txt', 'Copy or .txt', 'Bawa ke mana saja.', 'Take it anywhere.'],
        ['plus', 'Tambah bagian', 'Add a part', 'Ringkasan bertambah di bawahnya.', 'It is added below.'],
        ['refresh', 'Mulai baru', 'Start over', 'Mengosongkan ringkasan.', 'Clears the summary.']]) + footSum],
    // 8 step 05: ask the document
    ['gd-s5', head('08', 3) + step('05', 'Langkah kelima', 'Step five', 'Tanya dokumennya', 'Ask the document',
      'Ketik pertanyaan di kotak bawah. Klik nomor kecil pada jawaban untuk membuka halaman sumbernya.',
      'Type a question in the box below. Click a small number in the answer to open its source page.')
      + bk(['sum-ask-a', 'sum-ask-b'], [{i: [89.6, 91.7, 85.2, 85.4, 7.3, 9.7]}, {i: [64.3, 43.9, 62.6, 41.4, 2.9, 3.8], e: [29.1, 43.8, 27.4, 41.3, 2.9, 3.8]}])
      + trio([['chat', 'Tanya apa saja', 'Ask anything', 'Tentang isi dokumen Anda.', 'About what is in your document.'],
        ['mark', 'Cek sumbernya', 'Check the source', 'Nomor menunjuk halaman.', 'The number points to the page.'],
        ['refresh', 'Chat baru', 'New chat', 'Mulai topik lain.', 'Start another topic.']]) + footSum],
    // 9 step 06: a new document, then a flipbook
    ['gd-s6', head('09', 3) + step('06', 'Langkah keenam', 'Step six', 'Jadikan dokumen', 'Draft a document',
      'Tekan + untuk dokumen baru, lalu Generate. Hasilnya bisa diunduh sebagai DOCX atau PDF, atau dijadikan flipbook.',
      'Press + for a new document, then Generate. Download it as DOCX or PDF, or turn it into a flipbook.')
      + bk(['sum-doc-a', 'sum-doc-b', 'sum-doc-c'], [{i: [27.6, 24.7, 23.5, 19.7, 6.9, 7.7], e: [31.9, 24.7, 27.8, 19.7, 6.9, 7.7]}, {i: [14.6, 68.2, 5.7, 63.1, 14.8, 7.9], e: [14.6, 83, 5.7, 77.9, 14.8, 7.9]}])
      + trio([['layout', 'Jenisnya', 'Its kind', 'Laporan, proposal, dan lainnya.', 'Report, proposal and more.'],
        ['file', 'DOCX dan PDF', 'DOCX and PDF', 'Siap dikirim atau dicetak.', 'Ready to send or print.'],
        ['book', 'Flipbook', 'Flipbook', 'Halamannya bisa dibalik.', 'Its pages can be turned.']]) + footSum],
    // 10 tips: a clear question types itself in
    ['gd-tips gd-tk', head('10', 3) + step('', 'Tips', 'Tips', 'Hasil yang pas', 'Results that fit',
      'Empat kebiasaan kecil supaya ringkasannya berguna.', 'Four small habits for a useful summary.')
      + '<div class="gd-art tk-art" aria-hidden="true"><span class="tk-box">' + T('small', 'Tanyakan dengan jelas', 'Ask clearly')
      + '<span class="tk-txt">' + T('span', 'Sebutkan 3 temuan utama beserta angkanya', 'List the 3 main findings with their figures') + '</span>'
      + '<span class="tk-chips">' + T('em', 'Halaman 3-4', 'Pages 3-4') + T('em', 'Pendek', 'Short') + T('em', 'Eksekutif', 'Executive') + '</span></span>'
      + '<span class="tp-ok">✓</span></div>'
      + grid([['focus', 'Pilih seperlunya', 'Pick what you need', 'Bagian yang tepat memberi hasil lebih tajam.', 'The right pages give a sharper result.'],
        ['bulb', 'Tanya yang spesifik', 'Ask something specific', 'Sebut angka, nama, atau topiknya.', 'Name the figure, person or topic.'],
        ['search', 'Cek aslinya', 'Check the original', 'AI bisa keliru: cocokkan angka penting.', 'AI can be wrong: check key figures.'],
        ['save', 'Simpan dulu', 'Keep it first', 'Salin atau unduh sebelum Mulai baru.', 'Copy or download before Start over.']]) + footSum],
    // 11 what readers ask
    ['gd-faq', head('11', 3) + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda mulai.', 'Three short answers before you start.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['camera', 'Bisa untuk PDF hasil scan?', 'Does it work on scanned PDFs?', 'Bisa. Halaman berupa gambar dibaca dulu; makin jelas scan-nya, makin baik hasilnya.', 'Yes. Picture pages are read first; a clearer scan gives a better result.'],
        ['search', 'Apakah hasilnya pasti benar?', 'Is the result always right?', 'Tidak selalu. AI bisa keliru, jadi cocokkan angka dan nama penting dengan dokumen aslinya.', 'Not always. AI can be wrong, so check key figures and names against the original.'],
        ['spark', 'Apakah memakai kredit?', 'Does it use credits?', 'Ya. Setiap permintaan AI memakai kredit paket Anda.', 'Yes. Each AI request uses credits from your plan.']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + footSum],
    // 12 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap meringkas dokumen pertama Anda?', 'Ready to summarize your first document?', 'gd-title')
      + T('p', 'Masukkan filenya, pilih bagiannya, dan baca intinya.', 'Add the file, pick the part and read what matters.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="notebook.html">' + T('span', 'Buka AI Ringkasan', 'Open AI Summarizer') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  // ---- "Cara konversi PDF" (the "convert" slot, owner 14 Dec 2026: "iki tutorial convert pdf"): both directions on one page,
  // then the real converter screens (tools/guide-convert-shots.cjs)
  var footCv = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Satu tempat untuk ganti format', 'One place to change formats') + '</div>';
  var CVF = [['W', 'Word', 'Word', '#1D4ED8'], ['X', 'Excel', 'Excel', '#15803D'], ['P', 'PowerPoint', 'PowerPoint', '#C2410C'], ['JPG', 'Gambar', 'Images', '#A16207']];
  var CONV = [
    // 2 title: one PDF, four formats coming out of it
    ['gd-cover gd-ecover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan untuk semua', 'For everyone') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara mudah', 'The easy way', 'gd-kicker')
      + T('h2', 'Konversi<br>PDF', 'Convert<br>PDF', 'gd-title') + T('p', 'ke Word, Excel, PowerPoint, dan gambar', 'to Word, Excel, PowerPoint and images', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Ubah PDF jadi file yang bisa diedit, atau jadikan dokumen dan gambar sebagai PDF. Taruh file, tekan Konversi, lalu unduh.',
        'Turn a PDF into a file you can edit, or turn documents and pictures into a PDF. Drop the file, press Convert, then download.', 'gd-lead')
      + '<div class="gd-art cvt-art" aria-hidden="true"><span class="cvt-pdf">PDF</span><span class="sf-arrow"></span>'
      + CVF.map(function (f, i) { return '<span class="cvt-file" style="--i:' + i + ';--c:' + f[3] + '"><b>' + f[0] + '</b></span>'; }).join('') + '</div>'
      + '<ol class="gd-steps n6">' + [['Alat', 'Tool'], ['Word', 'Word'], ['Unduh', 'Save'], ['JPG', 'JPG'], ['Ke PDF', 'To PDF'], ['Gambar', 'Images']]
        .map(function (st, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', st[0], st[1]) + '</li>'; }).join('') + '</ol>' + footCv],
    // 3 the infographic: into PDF on the left, out of PDF on the right
    ['gd-isi gd-info', head('03', 4) + step('', 'Infografis', 'Infographic', 'Dua arah', 'Both ways',
      'Dokumen dan gambar masuk menjadi PDF. PDF keluar menjadi file yang bisa dipakai lagi.', 'Documents and pictures go in as PDF. A PDF comes out as a file you can work with.')
      + '<div class="gd-art sf-art sf-cv" aria-hidden="true">'
      + '<span class="sf-col">' + CVF.map(function (f, i) { return '<span class="sf-in" style="--i:' + i + ';--c:' + f[3] + '">' + icon(i === 3 ? 'photo' : 'file') + T('b', f[1], f[2]) + '</span>'; }).join('') + '</span>'
      + '<span class="sf-arrow"></span><span class="sf-ai">PDF</span><span class="sf-arrow"></span>'
      + '<span class="sf-col">' + CVF.map(function (f, i) { return '<span class="sf-out" style="--i:' + (i + 4) + ';--c:' + f[3] + '">' + icon(i === 3 ? 'photo' : 'file') + '<b>' + (i === 3 ? 'JPG' : f[1]) + '</b></span>'; }).join('') + '</span></div>'
      + '<div class="sf-nums sf-cv">'
      + '<div><b>5</b>' + T('span', 'sumber jadi PDF', 'sources into PDF') + T('small', 'Word, Excel, PowerPoint, gambar, HTML', 'Word, Excel, PowerPoint, images, HTML') + '</div>'
      + '<div><b>5</b>' + T('span', 'hasil dari PDF', 'results from PDF') + T('small', 'Word, Excel, PowerPoint, JPG, Markdown', 'Word, Excel, PowerPoint, JPG, Markdown') + '</div>'
      + '<div><b>ZIP</b>' + T('span', 'banyak file sekaligus', 'many files at once') + T('small', 'Hasilnya diunduh dalam satu berkas', 'The results come in one download') + '</div>'
      + '</div>' + footCv],
    // 4 step 01: the tool, then the file
    ['gd-s1', head('04', 4) + step('01', 'Langkah pertama', 'Step one', 'Pilih alatnya', 'Pick the tool',
      'Buka konverter, pilih alat di daftar sebelah kiri, lalu tekan Pilih file atau seret filenya.',
      'Open the converter, pick a tool in the list on the left, then press Choose files or drop them in.')
      + bk(['conv-pick-a', 'conv-pick-b'], [{i: [31.9, 47, 1.9, 40.3, 50, 10.3]}, {i: [35.6, 56.2, 27.4, 50.7, 13.7, 8.4], e: [38.5, 56.3, 27.6, 50.8, 18.2, 8.4]}])
      + trio([['list', 'Daftar alat', 'Tool list', 'Dikelompokkan menurut jenis.', 'Grouped by kind.'],
        ['plus', 'Banyak file', 'Several files', 'Tiap file diubah, hasilnya satu ZIP.', 'Each is converted; you get one ZIP.'],
        ['book', 'My Library', 'My Library', 'File tersimpan bisa langsung dipakai.', 'Use a saved file straight away.']]) + footCv],
    // 5 step 02: PDF to Word
    ['gd-s2', head('05', 4) + step('02', 'Langkah kedua', 'Step two', 'PDF ke Word', 'PDF to Word',
      'Pilih tata letaknya, tampilan asli atau teks mengalir, lalu tekan Konversi sekarang.',
      'Choose the layout, original look or flowing text, then press Convert now.')
      + bk(['conv-word-a', 'conv-word-b'], [{i: [61, 28.1, 33.5, 24.8, 45.9, 5.1], e: [59.2, 31.8, 35.6, 28.5, 39.3, 5.1]}, {i: [59.5, 56.3, 2.8, 50.6, 94.5, 8.8]}])
      + trio([['layout', 'Tampilan asli', 'Original look', 'Mirip PDF, teks tetap bisa diedit.', 'Like the PDF, text stays editable.'],
        ['pen', 'Teks mengalir', 'Flowing text', 'Paling enak diedit, tanpa gambar.', 'Easiest to edit, no pictures.'],
        ['camera', 'Hasil scan', 'Scans', 'Teks di gambar ikut dibaca.', 'Text in pictures is read.']]) + footCv],
    // 6 step 03: the result
    ['gd-s3', head('06', 4) + step('03', 'Langkah ketiga', 'Step three', 'Unduh hasilnya', 'Download the result',
      'Setelah selesai, tekan Unduh hasil. PDF sumbernya juga bisa langsung dijadikan flipbook.',
      'When it is done, press Download result. The source PDF can also become a flipbook.')
      + bk(['conv-done-a', 'conv-done-b'], [{i: [13.1, 56, 3.3, 51.3, 16.3, 7.3], e: [15.6, 56.1, 3.3, 51.4, 20.5, 7.3]}, {i: [39.7, 56, 20.7, 51.3, 31.7, 7.3], e: [44, 56.1, 24.8, 51.4, 32, 7.3]}])
      + trio([['save', 'Unduh', 'Download', 'File masuk ke folder unduhan.', 'The file goes to your downloads.'],
        ['book', 'Flipbook', 'Flipbook', 'Dari PDF yang sama.', 'From the same PDF.'],
        ['refresh', 'Konversi lagi', 'Convert again', 'Ganti file atau pilihannya.', 'Change the file or the option.']]) + footCv],
    // 7 step 04: PDF to pictures
    ['gd-s4', head('07', 4) + step('04', 'Langkah keempat', 'Step four', 'PDF ke JPG', 'PDF to JPG',
      'Tiap halaman menjadi satu gambar. Atur kualitas dan formatnya, lalu taruh filenya.',
      'Each page becomes a picture. Set the quality and format, then add your file.')
      + bk(['conv-jpg-a', 'conv-jpg-b'], [{i: [40.9, 26.8, 34.6, 24.8, 10.5, 3], e: [42, 26.8, 36.2, 24.8, 9.7, 3]}, {i: [66.2, 26.8, 56.5, 24.8, 16.2, 3], e: [65.3, 26.8, 57.3, 24.8, 13.4, 3]}])
      + trio([['photo', 'JPG atau PNG', 'JPG or PNG', 'JPG kecil, PNG tanpa susut.', 'JPG is small, PNG lossless.'],
        ['focus', 'Kualitas', 'Quality', 'Standar, Tinggi, atau Ultra.', 'Standard, High or Ultra.'],
        ['file', 'Excel dan PPT', 'Excel and PPT', 'Alatnya ada di daftar yang sama.', 'Their tools are in the same list.']]) + footCv],
    // 8 step 05: office documents to PDF
    ['gd-s5', head('08', 4) + step('05', 'Langkah kelima', 'Step five', 'Dokumen ke PDF', 'Documents to PDF',
      'Pilih Word, PowerPoint, atau Excel ke PDF, masuk ke akun Anda, lalu tekan Pilih file.',
      'Pick Word, PowerPoint or Excel to PDF, log in to your account, then press Choose files.')
      + bk(['conv-office-a', 'conv-office-b'], [{i: [31.9, 36.8, 1.9, 30.1, 50, 10.3]}, {i: [35.6, 51.2, 27.4, 45.7, 13.7, 8.4], e: [38.5, 51.2, 27.6, 45.7, 18.2, 8.4]}])
      + trio([['layout', 'Desain tetap', 'Design kept', 'Tata letak dokumen dipertahankan.', 'The document layout is kept.'],
        ['lock', 'Perlu login', 'Log in first', 'Dikonversi di server MyFlipbook.', 'Converted on the MyFlipbook server.'],
        ['file', 'HTML juga', 'HTML too', 'Halaman web tersimpan jadi PDF.', 'Saved web pages become PDF.']]) + footCv],
    // 9 step 06: pictures to PDF
    ['gd-s6', head('09', 4) + step('06', 'Langkah keenam', 'Step six', 'Gambar ke PDF', 'Images to PDF',
      'Masukkan beberapa gambar, atur ukuran dan marginnya, lalu tekan Konversi sekarang.',
      'Add several pictures, set the size and margin, then press Convert now.')
      + bk(['conv-img-a', 'conv-img-b'], [{i: [65, 26.8, 46.8, 24.8, 30.4, 3], e: [62.9, 26.8, 49.2, 24.8, 22.8, 3]}, {i: [59.5, 61.1, 2.8, 55.4, 94.5, 8.8]}])
      + trio([['photo', 'Banyak jenis', 'Many kinds', 'JPG, PNG, TIFF, sampai HEIC iPhone.', 'JPG, PNG, TIFF, even iPhone HEIC.'],
        ['layout', 'Ukuran', 'Size', 'Ikuti gambar, A4, atau Letter.', 'Follow the image, A4 or Letter.'],
        ['camera', 'Scan ke PDF', 'Scan to PDF', 'Foto dokumen dengan kamera HP.', 'Photograph documents with a phone.']]) + footCv],
    // 10 tips
    ['gd-tips gd-tk', head('10', 4) + step('', 'Tips', 'Tips', 'Hasil yang rapi', 'A tidy result',
      'Empat hal kecil sebelum file dikirim.', 'Four small things before you send the file.')
      + '<div class="gd-art tk-art" aria-hidden="true"><span class="tk-box">' + T('small', 'PDF ke Word', 'PDF to Word')
      + '<span class="tk-txt">' + T('span', 'laporan-penjualan.pdf', 'sales-report.pdf') + '</span>'
      + '<span class="tk-chips">' + T('em', 'Tampilan asli', 'Original look') + T('em', 'Teks bisa diedit', 'Editable text') + T('em', '.docx', '.docx') + '</span></span>'
      + '<span class="tp-ok">✓</span></div>'
      + grid([['focus', 'Scan yang jelas', 'A clear scan', 'Halaman terang dan tegak terbaca lebih baik.', 'Bright, upright pages read better.'],
        ['search', 'Periksa hasilnya', 'Check the result', 'Cek angka dan tabel setelah dikonversi.', 'Check figures and tables afterwards.'],
        ['squeeze', 'File kebesaran?', 'Too big?', 'Kecilkan dengan Kompres PDF.', 'Shrink it with Compress PDF.'],
        ['pen', 'Ubah sedikit saja?', 'A small change?', 'Edit PDF langsung, tanpa konversi.', 'Use Edit PDF, no converting.']]) + footCv],
    // 11 what people ask
    ['gd-faq', head('11', 4) + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda mulai.', 'Three short answers before you start.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['lock', 'Apakah file saya diunggah?', 'Is my file uploaded?', 'Tergantung alatnya. PDF ke Word dan Gambar ke PDF diproses di browser Anda; Word, PowerPoint, dan Excel ke PDF dikonversi di server MyFlipbook.', 'It depends on the tool. PDF to Word and Image to PDF run in your browser; Word, PowerPoint and Excel to PDF are converted on the MyFlipbook server.'],
        ['plus', 'Bisa banyak file sekaligus?', 'Can I convert many files?', 'Bisa. Tiap file diubah dengan pilihan yang sama dan diunduh sebagai satu ZIP; gambar digabung jadi satu PDF.', 'Yes. Each file gets the same options and they download as one ZIP; pictures are joined into one PDF.'],
        ['search', 'Apakah hasilnya persis sama?', 'Is the result identical?', 'Tata letak dijaga sebisanya, tetapi huruf dan tabel bisa sedikit berbeda. Periksa sebelum dikirim.', 'The layout is kept as far as possible, but fonts and tables can differ a little. Check before sending.']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + footCv],
    // 12 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap mengubah file pertama Anda?', 'Ready to convert your first file?', 'gd-title')
      + T('p', 'Pilih alatnya, taruh filenya, dan unduh hasilnya.', 'Pick the tool, drop the file and download the result.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="converter.html?tool=pdf-to-word">' + T('span', 'Buka konverter', 'Open the converter') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  // ---- "Cara mencari jurnal" (the "search" slot, owner 14 Dec 2026: "cari jurnal"): an infographic page, then the real
  // Cari Jurnal screens (tools/guide-journal-shots.cjs)
  var footSj = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari kata kunci sampai daftar pustaka', 'From a keyword to your references') + '</div>';
  var SJ = [
    // 2 title: words typed in a search box, the results arriving under it
    ['gd-cover gd-ecover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan untuk peneliti', 'For researchers') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara mencari', 'How to find', 'gd-kicker')
      + T('h2', 'Jurnal<br>&amp; Ebook', 'Journals<br>&amp; Ebooks', 'gd-title') + T('p', 'di Cari Jurnal', 'with Find Journal &amp; Ebook', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Satu kotak pencarian untuk artikel jurnal, ebook, dan majalah. Unduh PDF yang terbuka, jadikan flipbook, dan salin sitasinya.',
        'One search box for journal articles, ebooks and magazines. Download the open PDFs, turn them into flipbooks and copy their citations.', 'gd-lead')
      + '<div class="gd-art sj-art" aria-hidden="true"><span class="sj-bar"><span>' + T('span', 'pembelajaran berbasis proyek', 'project based learning') + '</span><i>' + icon('search') + '</i></span>'
      + [0, 1, 2].map(function (i) { return '<span class="sj-hit" style="--i:' + i + '"><i></i><i></i><b>Open access</b></span>'; }).join('') + '</div>'
      + '<ol class="gd-steps n6">' + [['Cari', 'Search'], ['Saring', 'Filter'], ['Ambil', 'Get'], ['Kutip', 'Cite'], ['Ebook', 'Ebook'], ['Majalah', 'Magazines']]
        .map(function (st, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', st[0], st[1]) + '</li>'; }).join('') + '</ol>' + footSj],
    // 3 the infographic: where it looks, what you take away
    ['gd-isi gd-info', head('03', 5) + step('', 'Infografis', 'Infographic', 'Satu kotak cari', 'One search box',
      'Dari mana datanya, dan apa yang bisa Anda bawa pulang.', 'Where it looks, and what you can take away.')
      + '<div class="gd-art sf-art sf-sj" aria-hidden="true">'
      + '<span class="sf-col">' + ['DOAJ', 'Crossref', 'Open Library', 'Internet Archive'].map(function (n, i) { return '<span class="sf-in" style="--i:' + i + '">' + icon(i < 2 ? 'file' : 'book') + '<b>' + n + '</b></span>'; }).join('') + '</span>'
      + '<span class="sf-arrow"></span><span class="sf-ai">' + icon('search') + '</span><span class="sf-arrow"></span>'
      + '<span class="sf-col">' + [['save', 'PDF', 'PDF'], ['book', 'Flipbook', 'Flipbook'], ['pen', 'Sitasi', 'Citation']].map(function (o, i) {
        return '<span class="sf-out" style="--i:' + (i + 4) + '">' + icon(o[0]) + T('b', o[1], o[2]) + '</span>'; }).join('') + '</span></div>'
      + '<div class="sf-nums sf-sj">'
      + '<div><b>3</b>' + T('span', 'jenis koleksi', 'kinds of collection') + T('small', 'Jurnal, ebook, majalah', 'Journals, ebooks, magazines') + '</div>'
      + '<div><b>3</b>' + T('span', 'format sitasi', 'citation formats') + T('small', 'APA, BibTeX, RIS', 'APA, BibTeX, RIS') + '</div>'
      + '<div><b>DOI</b>' + T('span', 'langsung ketemu', 'goes straight there') + T('small', 'Tempel nomornya di kotak cari', 'Paste it in the search box') + '</div>'
      + '</div>' + footSj],
    // 4 step 01: the words
    ['gd-s1', head('04', 5) + step('01', 'Langkah pertama', 'Step one', 'Ketik kata kuncinya', 'Type your keywords',
      'Buka Cari Jurnal, ketik kata kunci, judul, topik, atau DOI, lalu tekan Cari.',
      'Open Find Journal & Ebook, type keywords, a title, a topic or a DOI, then press Search.')
      + bk(['jrn-find-a', 'jrn-find-b'], [{i: [57.8, 30.5, 5.7, 26.4, 86.9, 6.3], e: [56.6, 30.5, 5.7, 26.4, 84.9, 6.3]}, {i: [92, 32.5, 87.5, 28.1, 7.5, 6.7], e: [91.2, 32.5, 85.4, 28.1, 9.6, 6.7]}])
      + trio([['search', 'Topik atau judul', 'Topic or title', 'Bahasa Indonesia atau Inggris.', 'In Indonesian or English.'],
        ['link', 'DOI', 'DOI', 'Tempel satu atau beberapa sekaligus.', 'Paste one or several at once.'],
        ['file', 'Cari juga di', 'Also search on', 'Scholar, Scopus, dan Garuda.', 'Scholar, Scopus and Garuda.']]) + footSj],
    // 5 step 02: the filters
    ['gd-s2', head('05', 5) + step('02', 'Langkah kedua', 'Step two', 'Saring hasilnya', 'Narrow it down',
      'Pilih jurnal terbitan Indonesia, bahasa, dan tahun, lalu atur urutan hasilnya.',
      'Choose journals published in Indonesia, a language and years, then set the order.')
      + bk(['jrn-filter-a', 'jrn-filter-b'], [{i: [40.6, 52.3, 27.4, 50.2, 22, 3.2], e: [42.4, 52.3, 26.2, 50.2, 27, 3.2]}, {i: [26.7, 55.9, 13.9, 52.3, 21.3, 5.5], e: [20.3, 55.9, 11.1, 52.3, 15.4, 5.5]}])
      + trio([['lock', 'Open access', 'Open access', 'Aktif sejak awal: bebas dibaca.', 'On from the start: free to read.'],
        ['list', 'Tahun', 'Years', 'Batasi dari dan sampai.', 'Set from and to.'],
        ['star', 'Urutan', 'Order', 'Relevan, banyak dikutip, atau terbaru.', 'Relevant, most cited or newest.']]) + footSj],
    // 6 step 03: the article
    ['gd-s3', head('06', 5) + step('03', 'Langkah ketiga', 'Step three', 'Ambil artikelnya', 'Get the article',
      'Tekan Unduh PDF, atau Jadikan Flipbook supaya halamannya bisa langsung dibalik.',
      'Press Download PDF, or Make a flipbook to turn its pages straight away.')
      + bk(['jrn-get-a', 'jrn-get-b'], [{i: [36.1, 55.9, 28.2, 52.1, 13.2, 5.8], e: [37.3, 55.9, 27.6, 52.1, 16.1, 5.8]}, {i: [19.6, 55.9, 8.3, 52.1, 18.9, 5.8], e: [19.2, 55.9, 8.3, 52.1, 18.2, 5.8]}])
      + trio([['save', 'Unduh PDF', 'Download PDF', 'Masuk ke folder unduhan.', 'Goes to your downloads.'],
        ['book', 'Flipbook', 'Flipbook', 'PDF-nya dibuka sebagai buku.', 'The PDF opens as a book.'],
        ['link', 'Situs penerbit', 'Publisher site', 'Untuk melihat halaman aslinya.', 'To see the original page.']]) + footSj],
    // 7 step 04: the citation
    ['gd-s4', head('07', 5) + step('04', 'Langkah keempat', 'Step four', 'Salin sitasinya', 'Copy the citation',
      'Tekan Kutip pada artikel, lalu salin format APA atau unduh berkas BibTeX dan RIS.',
      'Press Cite on an article, then copy the APA line or download a BibTeX or RIS file.')
      + bk(['jrn-cite-a', 'jrn-cite-b'], [{i: [15.9, 55.7, 10.1, 52.9, 9.7, 4.3], e: [16.2, 55.7, 10.1, 52.9, 10.2, 4.3]}, {i: [32.6, 55.7, 29.4, 52.9, 5.4, 4.3], e: [33.1, 55.7, 29.9, 52.9, 5.4, 4.3]}])
      + trio([['pen', 'APA', 'APA', 'Tinggal tempel ke daftar pustaka.', 'Paste into your references.'],
        ['file', 'BibTeX', 'BibTeX', 'Untuk penulisan LaTeX.', 'For LaTeX writing.'],
        ['list', 'RIS', 'RIS', 'Untuk Mendeley dan Zotero.', 'For Mendeley and Zotero.']]) + footSj],
    // 8 step 05: ebooks
    ['gd-s5', head('08', 5) + step('05', 'Langkah kelima', 'Step five', 'Cari ebook', 'Find ebooks',
      'Buka tab Ebook. Pilih buku di rak, atau cari judul dan penulisnya.',
      'Open the Ebook tab. Pick a book from the shelf, or search by title or author.')
      + bk(['jrn-book-a', 'jrn-book-b'], [{i: [51.4, 27.7, 43.1, 23.6, 13.9, 6.3], e: [51.3, 27.7, 43, 23.6, 13.9, 6.3]}, {i: [44.3, 63.1, 30.6, 28.4, 22.9, 53.4]}])
      + trio([['book', 'Rak buku', 'The shelf', 'Buku klasik yang banyak dibaca.', 'Widely read classics.'],
        ['search', 'Sumber', 'Sources', 'Open Library, Google Books, dan lainnya.', 'Open Library, Google Books and more.'],
        ['tag', 'Lisensi', 'Licence', 'Tertera di keterangan buku.', 'Shown in the book’s details.']]) + footSj],
    // 9 step 06: magazines
    ['gd-s6', head('09', 5) + step('06', 'Langkah keenam', 'Step six', 'Baca majalah', 'Read magazines',
      'Buka tab Majalah, lalu pilih kategori yang Anda suka.',
      'Open the Magazines tab, then pick a category you like.')
      + bk(['jrn-more-a', 'jrn-more-b'], [{i: [51.4, 27.7, 42.4, 23.6, 15, 6.3], e: [51.8, 27.7, 41.2, 23.6, 17.7, 6.3]}, {i: [60.6, 55.8, 54.4, 52.5, 10.3, 5], e: [64.6, 55.8, 56.7, 52.5, 13.2, 5]}])
      + trio([['photo', 'Kategori', 'Categories', 'Teknologi, foto, sains, dan lainnya.', 'Technology, photography, science and more.'],
        ['layout', 'Seri', 'Series', 'Edisi satu seri dikelompokkan.', 'Issues of a series are grouped.'],
        ['mark', 'Cek lisensi', 'Check the licence', 'Dinyatakan oleh pengunggahnya.', 'As stated by the uploader.']]) + footSj],
    // 10 tips
    ['gd-tips gd-tk', head('10', 5) + step('', 'Tips', 'Tips', 'Cepat ketemu', 'Find it faster',
      'Empat kebiasaan kecil saat mencari.', 'Four small habits when searching.')
      + '<div class="gd-art tk-art" aria-hidden="true"><span class="tk-box">' + T('small', 'Kata kunci yang jelas', 'Clear keywords')
      + '<span class="tk-txt">' + T('span', 'pembelajaran berbasis proyek SMP', 'project based learning high school') + '</span>'
      + '<span class="tk-chips">' + T('em', 'Open access', 'Open access') + T('em', '2021–2026', '2021–2026') + T('em', 'Indonesia', 'Indonesia') + '</span></span>'
      + '<span class="tp-ok">✓</span></div>'
      + grid([['bulb', 'Dua-tiga kata', 'Two or three words', 'Lebih kena daripada kalimat panjang.', 'Better than a long sentence.'],
        ['search', 'Coba bahasa Inggris', 'Try English', 'Hasilnya sering lebih banyak.', 'It often finds more.'],
        ['refresh', 'Hasil sedikit?', 'Too few results?', 'Matikan “Hanya open access”.', 'Turn off “Open access only”.'],
        ['pen', 'Kutip saat itu juga', 'Cite right away', 'Salin sitasinya sebelum lupa.', 'Copy it before you forget.']]) + footSj],
    // 11 what people ask
    ['gd-faq', head('11', 5) + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda mencari.', 'Three short answers before you search.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['save', 'Apakah semua bisa diunduh?', 'Can everything be downloaded?', 'Tidak. Unduh PDF tersedia untuk karya yang aksesnya terbuka; sebagian penerbit hanya mengizinkan dibuka di browser Anda.', 'No. Downloads are for openly available work; some publishers only let it open in your own browser.'],
        ['search', 'Dari mana datanya?', 'Where does it come from?', 'Artikel dari DOAJ dan Crossref; buku dari Open Library, Google Books, Internet Archive, dan DOAB.', 'Articles from DOAJ and Crossref; books from Open Library, Google Books, Internet Archive and DOAB.'],
        ['tag', 'Boleh dipakai untuk apa?', 'What may I use it for?', 'Ikuti lisensi yang tertera pada tiap karya, misalnya CC BY, dan selalu sebutkan sumbernya.', 'Follow the licence shown on each work, such as CC BY, and always name the source.']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + footSj],
    // 12 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap mencari referensi pertama Anda?', 'Ready to find your first reference?', 'gd-title')
      + T('p', 'Ketik topiknya, pilih artikelnya, dan salin sitasinya.', 'Type the topic, pick an article and copy its citation.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="journals.html">' + T('span', 'Cari sekarang', 'Search now') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  // ---- "Cara gabung, pisah, dan atur PDF" (the former "Katalog 2" slot, owner 7 Dec 2026): the real Atur PDF screens
  var footOrg = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari banyak file jadi satu yang rapi', 'From many files to one tidy PDF') + '</div>';
  var JOBS = [['file', 'Gabung', 'Merge', 'Banyak file jadi satu.', 'Many files into one.'], ['list', 'Pisah', 'Split', 'Ambil halaman tertentu.', 'Take out pages.'],
    ['refresh', 'Putar', 'Rotate', 'Tegakkan yang miring.', 'Turn pages upright.'], ['trash', 'Hapus', 'Delete', 'Buang halaman lebih.', 'Drop extra pages.'],
    ['pen', 'Edit', 'Edit', 'Teks dan gambar.', 'Text and pictures.'], ['squeeze', 'Kompres', 'Compress', 'Ukuran lebih kecil.', 'A smaller file.']];
  var ogSheet = function (i) { return '<span class="og-s og-s' + i + '"><b></b>' + lines(5) + '</span>'; };
  var ORG = [
    // 2 title: three files slide into one
    ['gd-cover gd-ecover', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan praktis', 'A practical guide') + '<i></i><span>2026</span></span></div>'
      + T('p', 'Cara mudah', 'The easy way to', 'gd-kicker')
      + T('h2', 'Atur<br>PDF Anda', 'Organize<br>your PDF', 'gd-title') + T('p', 'langsung di browser', 'right in the browser', 'gd-sub') + '<span class="gd-rule"></span>'
      + T('p', 'Gabungkan beberapa file, ambil halaman tertentu, putar atau hapus, ubah tulisannya, lalu kecilkan ukurannya. Tanpa memasang aplikasi.',
        'Merge files, take out pages, rotate or delete them, change the text, then make the file smaller. Nothing to install.', 'gd-lead')
      + '<div class="gd-art og-art" aria-hidden="true">' + ogSheet(1) + ogSheet(2) + ogSheet(3)
      + '<svg class="og-arrow" viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h42M35 4l9 8-9 8"/></svg>'
      + '<span class="og-out"><b style="--i:0"></b><i></i><b style="--i:1"></b><i></i><b style="--i:2"></b><i></i></span></div>'
      + '<ol class="gd-steps n6">' + [['Pilih file', 'Pick files'], ['Gabung', 'Merge'], ['Pisah', 'Split'], ['Rapikan', 'Tidy up'], ['Edit', 'Edit'], ['Kompres', 'Compress']]
        .map(function (st, i) { return '<li><b>0' + (i + 1) + '</b>' + T('span', st[0], st[1]) + '</li>'; }).join('') + '</ol>' + footOrg],
    // 3 the six jobs, one after the other
    ['gd-isi gd-an', head('03', 2) + step('', 'Sebelum mulai', 'Before you start', 'Satu tempat, enam pekerjaan', 'One place, six jobs',
      'Semuanya ada di menu Atur PDF. Siapkan saja file PDF-nya.', 'It is all in the Organize PDF menu. Just have your PDFs ready.')
      + '<div class="gd-art an-art og-jobs" aria-hidden="true">' + JOBS.map(function (a, i) {
        return '<span class="an-c" style="--i:' + i + '"><span class="gd-dot">' + icon(a[0]) + '</span><span class="an-t">' + T('b', a[1], a[2]) + T('small', a[3], a[4]) + '</span></span>';
      }).join('') + '</div>'
      + grid([['monitor', 'Di browser', 'In the browser', 'Tidak perlu memasang aplikasi.', 'No app to install.'],
        ['lock', 'File tetap di perangkat', 'Files stay with you', 'Gabung, pisah, dan kompres tanpa diunggah.', 'Merge, split and compress without uploading.'],
        ['file', 'PDF hasil scan', 'Scanned PDFs', 'Scan dan foto dokumen juga bisa.', 'Scans and document photos work too.'],
        ['squeeze', 'Banyak file sekaligus', 'Several files at once', 'Pilih semuanya dalam satu kali.', 'Pick them all in one go.']]) + footOrg],
    // 4 step 01: Unggah, the files appear
    ['gd-s1', head('04', 2) + step('01', 'Langkah pertama', 'Step one', 'Pilih file PDF', 'Pick your PDFs',
      'Buka Atur PDF, tekan Unggah, lalu pilih satu atau beberapa file. Isinya langsung tampil.',
      'Open Organize PDF, press Upload and pick one or more files. They show right away.')
      + bk(['org-up-a', 'org-up-b'], [{i: [39.2, 53.7, 31.7, 49.9, 15.3, 7.7], e: [39.4, 49.5, 32, 45.7, 14.8, 7.7]}])
      + trio([['device', 'Unggah', 'Upload', 'Dari komputer atau HP.', 'From your computer or phone.'],
        ['cloud', 'Google Drive', 'Google Drive', 'Ambil langsung dari Drive.', 'Take it straight from Drive.'],
        ['plus', 'Tambah file', 'Add file', 'Tambah lagi kapan saja.', 'Add more at any time.']]) + footOrg],
    // 5 step 02: Gabungkan PDF, the result buttons
    ['gd-s2', head('05', 2) + step('02', 'Langkah kedua', 'Step two', 'Gabungkan jadi satu', 'Merge into one',
      'Urutkan filenya, lalu tekan Gabungkan PDF. Hasilnya satu file yang siap diunduh.',
      'Put the files in order, then press Merge PDFs. You get one file, ready to download.')
      + bk(['org-merge-a', 'org-merge-b'], [{i: [66.8, 51.2, 40.8, 45.9, 51.8, 10.7]}, {i: [66.8, 70.9, 40.8, 65.9, 51.8, 10.1]}])
      + trio([['swap', 'Atur urutan', 'Reorder', 'Seret kartu filenya.', 'Drag the file cards.'],
        ['save', 'Unduh hasil', 'Download', 'Satu PDF gabungan.', 'One merged PDF.'],
        ['book', 'Jadi flipbook', 'Flipbook', 'Dibalik seperti buku.', 'It turns like a book.']]) + footOrg],
    // 6 step 03: Pisah: click the pages, press the button
    ['gd-s3', head('06', 2) + step('03', 'Langkah ketiga', 'Step three', 'Pisahkan halaman', 'Split out pages',
      'Buka tab Pisah, klik halaman yang mau diambil, lalu tekan Pisah halaman pilihan.',
      'Open the Split tab, click the pages you want, then press Split selected pages.')
      + bk(['org-split-a', 'org-split-b', 'org-split-c'], [{i: [18.1, 79.3, 7.6, 59.8, 43.6, 39.1]}, {i: [66.8, 94.7, 40.8, 89.3, 51.8, 10.4]}])
      + trio([['list', 'Klik halaman', 'Click pages', 'Pilih satu per satu.', 'Pick them one by one.'],
        ['focus', 'Rentang', 'Range', 'Atau tulis, misalnya 1-3.', 'Or type one, e.g. 1-3.'],
        ['file', 'Satu PDF baru', 'One new PDF', 'Halaman pilihan jadi satu.', 'The picked pages in one file.']]) + footOrg],
    // 7 step 04: the buttons on a page
    ['gd-s4', head('07', 2) + step('04', 'Langkah keempat', 'Step four', 'Putar dan hapus', 'Rotate and delete',
      'Arahkan kursor ke sebuah halaman. Tombol putar dan hapus muncul di pojoknya.',
      'Point at a page. The rotate and delete buttons appear in its corner.')
      + bk(['org-page-a', 'org-page-b', 'org-page-c'], [{i: [55.2, 9.2, 52.9, 6.2, 4.6, 6.2]}, {i: [92.3, 9.2, 90, 6.2, 4.6, 6.2]}])
      + trio([['refresh', 'Putar', 'Rotate', 'Halaman miring jadi tegak.', 'Set sideways pages upright.'],
        ['trash', 'Hapus', 'Delete', 'Buang yang tidak perlu.', 'Drop what you do not need.'],
        ['swap', 'Urutkan', 'Reorder', 'Seret ke tempat baru.', 'Drag a page to a new place.']]) + footOrg],
    // 8 step 05: a click on a page opens the editor
    ['gd-s5', head('08', 2) + step('05', 'Langkah kelima', 'Step five', 'Edit teks dan gambar', 'Edit text and pictures',
      'Di tab Edit, klik halamannya. Editor terbuka di jendela baru: klik tulisan untuk mengetik.',
      'In the Edit tab, click a page. The editor opens in a new window: click any text to type.')
      + bk(['org-ed-a', 'org-ed-b'], [{i: [41, 88.6, 30.2, 85.6, 21.7, 6.1]}])
      + trio([['pen', 'Ketik langsung', 'Type on the page', 'Klik teks mana saja.', 'Click any text.'],
        ['photo', 'Gambar', 'Pictures', 'Seret untuk memindahkan.', 'Drag to move them.'],
        ['save', 'Simpan PDF', 'Save PDF', 'Atau tekan Unduh PDF.', 'Or press Download PDF.']]) + footOrg],
    // 9 step 06: Kompres PDF, the result
    ['gd-s6', head('09', 2) + step('06', 'Langkah keenam', 'Step six', 'Kompres PDF', 'Compress the PDF',
      'Buka tab Kompres dan tekan Kompres PDF. Unduh hasilnya, atau jadikan flipbook.',
      'Open the Compress tab and press Compress PDF. Download the result, or turn it into a flipbook.')
      + bk(['org-zip-a', 'org-zip-b'], [{i: [66.8, 51.2, 40.8, 45.9, 51.8, 10.7]}, {i: [36.6, 27.3, 23.9, 22.9, 25.3, 8.8], e: [42.2, 27.1, 28.9, 22.7, 26.4, 8.8]}])
      + trio([['squeeze', 'Lebih ringan', 'Smaller', 'Mudah dikirim lewat chat.', 'Easy to send in a chat.'],
        ['save', 'Unduh hasil', 'Download', 'PDF di perangkat Anda.', 'The PDF on your device.'],
        ['book', 'Jadi flipbook', 'Flipbook', 'Tampil seperti buku.', 'Shown like a book.']]) + footOrg],
    // 10 tips: three files, one clear name
    ['gd-tips', head('10', 2) + step('', 'Tips', 'Tips', 'Rapi sebelum dikirim', 'Tidy before you send',
      'Empat kebiasaan kecil supaya penerima nyaman.', 'Four small habits that help whoever receives it.')
      + '<div class="gd-art pf-art" aria-hidden="true"><span class="pf-apps">' + [['Proposal', 'Proposal'], ['Anggaran', 'Budget'], ['Lampiran', 'Appendix']].map(function (n, i) { return '<span style="--i:' + i + '" data-en="' + n[1] + '">' + n[0] + '</span>'; }).join('') + '</span>'
      + '<svg class="pf-arrow" viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h42M35 4l9 8-9 8"/></svg>'
      + '<span class="pf-file"><span class="pf-pdf">PDF</span>' + T('b', 'proposal-lengkap-2026.pdf', 'full-proposal-2026.pdf') + '<i>✓</i></span>'
      + T('small', 'Satu file, satu nama yang jelas', 'One file, one clear name', 'pf-note') + '</div>'
      + grid([['file', 'Nama file jelas', 'A clear file name', 'Penerima langsung tahu isinya.', 'The reader knows what is inside.'],
        ['swap', 'Cek urutan halaman', 'Check the page order', 'Lihat lagi sebelum menggabungkan.', 'Look again before you merge.'],
        ['squeeze', 'Kompres paling akhir', 'Compress last', 'Setelah halamannya sudah final.', 'Once the pages are final.'],
        ['save', 'Simpan file aslinya', 'Keep the originals', 'Hasil olahan adalah file baru.', 'The result is a new file.']]) + footOrg],
    // 11 what people ask
    ['gd-faq', head('11', 2) + step('', 'Pertanyaan umum', 'Common questions', 'Yang sering ditanyakan', 'What people ask',
      'Tiga jawaban singkat sebelum Anda mulai.', 'Three short answers before you start.')
      + '<div class="fq-list" aria-hidden="true">' + [
        ['lock', 'Apakah file saya diunggah ke server?', 'Are my files uploaded to a server?', 'Gabung, pisah, dan kompres dikerjakan di browser Anda; filenya tidak diunggah.', 'Merging, splitting and compressing run in your browser; the files are not uploaded.'],
        ['monitor', 'Harus memasang aplikasi?', 'Do I have to install anything?', 'Tidak. Cukup buka myflipbookpro.com di browser.', 'No. Just open myflipbookpro.com in your browser.'],
        ['file', 'Bisa untuk PDF hasil scan?', 'Do scanned PDFs work?', 'Bisa. PDF hasil scan dan foto dokumen juga bisa diatur.', 'Yes. Scans and photos of documents can be organized too.']
      ].map(function (q, i) { return '<div class="fq-row" style="--i:' + i + '"><span class="gd-dot">' + icon(q[0]) + '</span><span>' + T('b', q[1], q[2]) + T('small', q[3], q[4]) + '</span></div>'; }).join('') + '</div>' + footOrg],
    // 12 back cover
    ['gd-back', '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span></div>'
      + T('h2', 'Siap merapikan PDF Anda?', 'Ready to tidy your PDFs?', 'gd-title')
      + T('p', 'Pilih file, atur halamannya, lalu unduh.', 'Pick the files, arrange the pages, download.', 'gd-lead')
      + '<span class="gd-ctas"><a class="gd-cta" href="converter.html?tool=organize-pdf">' + T('span', 'Atur PDF', 'Organize PDF') + '</a></span>'
      + '<span class="gd-mark">' + icon('book') + '</span><p class="gd-url">myflipbookpro.com</p>']
  ];

  function build(spec) {
    var page = document.createElement('div');
    page.className = 'hh-page hh-guide-page';
    page.dataset.density = 'soft';
    page.innerHTML = '<div class="gd ' + spec[0] + '">' + spec[1] + '</div>';
    if (window.I18N && I18N.both) I18N.both(page);
    gsPaint(page);
    // the links on the back cover are links, not a page corner to turn
    page.querySelectorAll('a').forEach(function (a) {
      ['mousedown', 'touchstart', 'pointerdown'].forEach(function (ev) { a.addEventListener(ev, function (e) { e.stopPropagation(); }, {passive: true}); });
    });
    return page;
  }
  var fontAsked = false;
  function font() {          // the serif of the catalog look, only once someone reaches for the guide
    if (fontAsked) return; fontAsked = true;
    var link = document.createElement('link'); link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..600;1,9..144,400&display=swap';
    document.head.appendChild(link);
  }
  // the pages of a guide: `first` is page 1 (the cover of the thumbnail), then the guide's own pages; the last one is the hard back cover
  var make = function (specs, first) {
    font();
    var list = [first].concat(specs.map(function (spec) { return build(spec); }));
    list[list.length - 1].dataset.density = 'hard';
    return list;
  };
  // (owner, 7 Dec 2026: "cover sama kaya thumbnail lainnya") page 1 is the cover of the thumbnail, the Nivora catalog;
  // the guide's own title page is page 2
  var catalogCover = function () {
    var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
    var image = document.createElement('img'); image.src = 'assets/samples/catalog-1/page-01.webp'; image.alt = 'Nivora Home · 1'; image.decoding = 'async'; cover.appendChild(image);
    return cover;
  };
  var organizeCover = function () {
    var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
    var image = document.createElement('img'); image.src = 'assets/samples/organize/cover.webp'; image.alt = 'Atur PDF · 1'; image.decoding = 'async'; cover.appendChild(image);
    return cover;
  };
  var summaryCover = function () {
    var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
    var image = document.createElement('img'); image.src = 'assets/samples/summary/cover.webp'; image.alt = 'AI Ringkasan · 1'; image.decoding = 'async'; cover.appendChild(image);
    return cover;
  };
  var convertCover = function () {
    var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
    var image = document.createElement('img'); image.src = 'assets/samples/convert/cover.webp'; image.alt = 'Konversi PDF · 1'; image.decoding = 'async'; cover.appendChild(image);
    return cover;
  };
  var searchCover = function () {
    var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
    var image = document.createElement('img'); image.src = 'assets/samples/search/cover.webp'; image.alt = 'Cari Jurnal · 1'; image.decoding = 'async'; cover.appendChild(image);
    return cover;
  };
  window.HomeGuide = {
    // the "search" slot: Cari Jurnal
    search: { count: SJ.length + 1, pages: function () { return make(SJ, searchCover()); } },
    // the "convert" slot: the converter
    convert: { count: CONV.length + 1, pages: function () { return make(CONV, convertCover()); } },
    // the "summary" slot: AI Ringkasan
    summary: { count: SUM.length + 1, pages: function () { return make(SUM, summaryCover()); } },
    // the former "Katalog 2" slot ("magazine"): Atur PDF
    organize: { count: ORG.length + 1, pages: function () { return make(ORG, organizeCover()); } },
    // the catalog slot ("interior")
    catalog: { count: PAGES.length + 1, pages: function () { return make(PAGES, catalogCover()); } },
    // the "Buku" slot ("travel"): page 1 is the book cover the hero already has for it (home-hero.js hands it over)
    book: { count: BOOK.length + 1, pages: function (cover) { return make(BOOK, cover); } },
    font: font,
    relabel: function (pages) { pages.forEach(function (p) { if (!p.classList.contains('hh-guide-page')) return; if (window.I18N && I18N.both) I18N.both(p); gsPaint(p); }); }
  };
  ['interior', 'travel', 'magazine', 'summary', 'convert', 'search'].forEach(function (slot) {
    var thumb = document.querySelector('.hh-sample[data-sample="' + slot + '"]');
    if (thumb) ['pointerenter', 'focus', 'touchstart'].forEach(function (ev) { thumb.addEventListener(ev, font, {once: true, passive: true}); });
  });
})();
