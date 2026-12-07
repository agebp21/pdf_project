/* "Cara buat katalog" sample on the home hero (owner, 5 Dec 2026): a tutorial on making a product catalog with the flipbook,
   laid out like the Nivora catalog sample, made of HTML pages so every page moves (a cursor works a small MyFlipbook) as soon
   as it shows. Content: the article "Cara Membuat Katalog Produk Digital (Flipbook) untuk UMKM" (articles.py). Styles:
   home-guide.css. The flipbook hides pages it isn't showing (display:none), so each page's animation starts again whenever
   it appears. It is what the catalog slot ("interior", the Nivora thumbnail) opens: the owner wanted no slot of its own. */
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
    mark: '<path d="M6 3h12v18l-6-4-6 4z"/>'
  };
  var icon = function (name, cls) { return '<svg class="' + (cls || 'gd-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[name] + '</svg>'; };
  // the app's own screens (assets/guide/<id|en>/<name>.webp, taken from the real flipbook.html / library.html by tools/guide-shots.cjs)
  var GS = 'assets/guide/', GSV = '1';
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

  var head = function (no) {
    return '<div class="gd-head"><span class="gd-brand"><img src="assets/img/logo-icon.png" alt="">MyFlipbook Pro</span>'
      + '<span class="gd-meta">' + T('span', 'Panduan katalog', 'Catalog guide') + '<i></i>' + T('span', 'Halaman ' + no, 'Page ' + no) + '</span></div>';
  };
  var foot = '<div class="gd-foot"><span>myflipbookpro.com</span>' + T('span', 'Dari PDF jadi katalog digital', 'From PDF to a digital catalog') + '</div>';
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
  window.HomeGuide = {
    count: PAGES.length + 1,                 // the Nivora cover, then the guide's pages
    pages: function () {
      font();
      // (owner, 7 Dec 2026: "cover sama kaya thumbnail lainnya") page 1 is the cover of the thumbnail, the Nivora catalog;
      // the guide's own title page is page 2
      var cover = document.createElement('div'); cover.className = 'hh-page hh-catalog-page'; cover.dataset.density = 'soft';
      var image = document.createElement('img'); image.src = 'assets/samples/catalog-1/page-01.webp'; image.alt = 'Nivora Home · 1'; image.decoding = 'async'; cover.appendChild(image);
      var list = [cover].concat(PAGES.map(function (spec) { return build(spec); }));
      list[list.length - 1].dataset.density = 'hard';
      return list;
    },
    font: font,
    relabel: function (pages) { pages.forEach(function (p) { if (window.I18N && I18N.both) I18N.both(p); gsPaint(p); }); }
  };
  var thumb = document.querySelector('.hh-sample[data-sample="interior"]');
  if (thumb) ['pointerenter', 'focus', 'touchstart'].forEach(function (ev) { thumb.addEventListener(ev, font, {once: true, passive: true}); });
})();
