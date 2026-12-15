/* Local HTML samples: no account, upload or external document required. */
(() => {
  'use strict';
  const hero = document.querySelector('.hh');
  if (!hero) return;
  const en = () => window.I18N && I18N.get() === 'en';
  const samples = {
    interior: {title:['Ruang untuk hidup.','Room for living.'], topics:[['Ruang keluarga','Living room'],['Material alami','Natural materials'],['Kursi santai','Lounge chair'],['Meja serbaguna','Versatile table'],['Palet hangat','Warm palette'],['Pencahayaan','Lighting'],['Ukuran ruang','Room dimensions'],['Rancang ruang Anda','Plan your room']], intro:['Katalog konsep interior: kayu, tekstur, dan bentuk sederhana untuk ruang yang nyaman.','An interior concept catalog: wood, texture, and simple forms for comfortable spaces.']},
    fashion: {title:['Bentuk. Gaya. Cerita.','Form. Style. Story.'],topics:[['Koleksi harian','Everyday collection'],['Lapisan ringan','Light layers'],['Warna netral','Neutral colors'],['Detail jahitan','Stitch details'],['Padu padan','Mix and match'],['Bahan pilihan','Selected fabrics'],['Panduan ukuran','Size guide'],['Rawat koleksi Anda','Care for your collection']],intro:['Katalog konsep busana dengan potongan sederhana, warna tenang, dan pilihan gaya sehari-hari.','A fashion concept catalog with simple silhouettes, calm colors, and everyday styling ideas.']},
    travel: {title:['Buat Buku.','Make a Book.'],topics:[['Awal perjalanan','Beginning the journey'],['Pesisir dan laut','Coast and sea'],['Jejak pegunungan','Mountain trails'],['Ruang budaya','Cultural spaces'],['Rasa setempat','Local flavors'],['Catatan perjalanan','Travel notes'],['Perjalanan bijak','Thoughtful travel'],['Cerita untuk dibawa pulang','Stories to take home']],intro:['Buku perjalanan contoh untuk menjelajahi bentang alam, budaya, dan cerita Nusantara.','A sample travel book exploring the landscapes, culture, and stories of the archipelago.']},
    magazine: {title:['Katalog Kuliner.','Food Catalog.'],topics:[['Menu pilihan','Featured menu'],['Rasa favorit','Favorite flavors'],['Paket hemat','Value meals'],['Minuman segar','Fresh drinks'],['Camilan','Snacks'],['Cerita rasa','Flavor stories'],['Pilihan keluarga','Family picks'],['Terima kasih','Thank you']],intro:['Sampel katalog makanan dan minuman RushBite Express.','A RushBite Express food and drink catalog sample.']},
    learning: {title:['Belajar dari ide.','Learning through ideas.'],topics:[['Tujuan belajar','Learning goals'],['Amati sekitar','Observe your surroundings'],['Susun pertanyaan','Ask questions'],['Eksperimen kecil','Small experiments'],['Catat temuan','Record findings'],['Diskusi bersama','Discuss together'],['Coba mandiri','Practice independently'],['Refleksi belajar','Learning reflection']],intro:['Modul contoh untuk mengembangkan ide: amati, coba, catat, lalu bagikan hasil belajar.','A sample module for developing ideas: observe, experiment, record, and share what you learn.']},
    summary: {title:['Ringkas dengan AI.','Summarize with AI.'],topics:[['Tambah sumber','Add a source'],['Pilih bagian','Choose the part'],['Panjang dan gaya','Length and style'],['Baca dan simpan','Read and keep'],['Tanya dokumen','Ask the document'],['Jadikan dokumen','Draft a document'],['Tips','Tips'],['Pertanyaan umum','Common questions']],intro:['Dokumen panjang, langsung ke intinya.','A long document, straight to its point.']},
    convert: {title:['Konversi PDF.','Convert PDF.'],topics:[['Pilih alatnya','Pick the tool'],['PDF ke Word','PDF to Word'],['Unduh hasilnya','Download the result'],['PDF ke JPG','PDF to JPG'],['Dokumen ke PDF','Documents to PDF'],['Gambar ke PDF','Images to PDF'],['Tips','Tips'],['Pertanyaan umum','Common questions']],intro:['Ganti format file tanpa repot.','Change a file format without fuss.']},
    search: {title:['Cari Jurnal.','Find Journals.'],topics:[['Ketik kata kunci','Type keywords'],['Saring hasil','Narrow it down'],['Ambil artikel','Get the article'],['Salin sitasi','Copy the citation'],['Cari ebook','Find ebooks'],['Baca majalah','Read magazines'],['Tips','Tips'],['Pertanyaan umum','Common questions']],intro:['Referensi yang terbuka, dari satu kotak cari.','Open references from one search box.']}
  };
  const uploaded = {};
  const labels = {};
  const defaultLabels = {interior:['Katalog','Catalog'],travel:['Buat Buku','Make a Book'],magazine:['Atur PDF','Organize PDF'],summary:['AI Ringkasan','AI Summarizer'],convert:['Konversi PDF','Convert PDF'],search:['Cari Jurnal','Find Journals']};
  const name = slot => {
    const item = uploaded[slot];
    if (item) return (en() ? item.titleEn : item.title) || item.title;
    const value = labels[slot];
    if (value) return typeof value === 'string' ? (en() ? defaultLabels[slot]?.[1] || value : value) : (en() ? value.en : value.id);
    return defaultLabels[slot]?.[en() ? 1 : 0] || slot;
  };
  function paintLabels() {
    grid.querySelectorAll('.hh-sample').forEach(button => {
      const label = button.querySelector('b');
      if (label) { label.removeAttribute('data-en'); label.textContent = name(button.dataset.sample); }
    });
  }
  window.HomeSampleOverrides = uploaded;
  window.HomeSampleLabels = labels;
  const grid = document.querySelector('.hh-sample-grid');
  if (typeof fetch === 'function') fetch('/api/home-samples').then(response => response.ok ? response.json() : {items: []}).then(data => {
    Object.assign(labels, data.labels || {});
    (data.items || []).forEach(item => {
      if (!item || !item.id || !item.cover || !item.pageBase || !Number.isInteger(item.pages)) return;
      const key = item.slot;
      uploaded[key] = item;
      let button = Array.from(grid.querySelectorAll('.hh-sample')).find(node => node.dataset.sample === key);
      if (!button) {
        button = document.createElement('button'); button.type = 'button'; button.className = 'hh-sample'; button.dataset.sample = key;
        button.setAttribute('aria-pressed', 'false');
        button.innerHTML = '<span class="hh-sample-cover" aria-hidden="true"></span><b></b>';
        grid.append(button);
        button.addEventListener('click', select);
      }
      const cover = button.querySelector('.hh-sample-cover');
      cover.replaceChildren();
      const image = document.createElement('img'); image.src = item.cover; image.alt = ''; image.loading = 'lazy'; cover.append(image);
    });
    paintLabels();
    render();
  }).catch(() => {});
  let selected = null;
  const closedCover = document.querySelector('#hh-book .hh-cover');
  const originalCover = closedCover ? closedCover.innerHTML : '';
  const demoCover = document.querySelector('#hh-demo-book .hh-page-cover .hh-cover');
  const originalDemoCover = demoCover ? demoCover.innerHTML : '';
  function render() {
    if (!selected) return;
    const override = uploaded[selected];
    if (override) {
      hero.dataset.sample = selected;
      [closedCover, demoCover].forEach(cover => {
        if (!cover) return;
        cover.replaceChildren();
        const image = document.createElement('img'); image.src = override.cover; image.alt = name(selected);
        image.className = 'hh-upload-cover'; cover.append(image);
      });
      document.querySelectorAll('.hh-sample').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sample === selected)));
      const note = document.getElementById('hh-sample-notice'); note.removeAttribute('data-en');
      note.textContent = name(selected) + ' · ' + override.pages + (en() ? ' pages' : ' halaman');
      return;
    }
    const sample = samples[selected], lang = en() ? 1 : 0;
    hero.dataset.sample = selected;
    if (demoCover) {
      if (selected === 'magazine') {
        demoCover.replaceChildren();
        const cover = document.createElement('img'); cover.src = 'assets/samples/organize/cover.webp'; cover.alt = 'Atur PDF cover';
        cover.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; demoCover.append(cover);
      } else if (selected === 'summary') {
        demoCover.replaceChildren();
        const cover = document.createElement('img'); cover.src = 'assets/samples/summary/cover.webp'; cover.alt = 'AI Ringkasan cover';
        cover.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; demoCover.append(cover);
      } else if (selected === 'convert') {
        demoCover.replaceChildren();
        const cover = document.createElement('img'); cover.src = 'assets/samples/convert/cover.webp'; cover.alt = 'Konversi PDF cover';
        cover.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; demoCover.append(cover);
      } else if (selected === 'search') {
        demoCover.replaceChildren();
        const cover = document.createElement('img'); cover.src = 'assets/samples/search/cover.webp'; cover.alt = 'Cari Jurnal cover';
        cover.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'; demoCover.append(cover);
      } else if (demoCover.querySelector('img[alt="Atur PDF cover"],img[alt="AI Ringkasan cover"],img[alt="Konversi PDF cover"],img[alt="Cari Jurnal cover"],.hh-upload-cover')) demoCover.innerHTML = originalDemoCover;
    }
    if (selected === 'interior') {
      if (closedCover) {
        closedCover.replaceChildren();
        const image = document.createElement('img'); image.src = 'assets/samples/catalog-1/page-01.webp'; image.alt = 'Nivora Home furniture catalog'; image.className = 'hh-catalog-cover'; closedCover.append(image);
      }
      document.querySelectorAll('.hh-sample').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sample === selected)));
      const note = document.getElementById('hh-sample-notice'); note.removeAttribute('data-en');
      // (owner, 5 Dec 2026) the catalog slot opens the guide to making a catalog (assets/home-guide.js); (7 Dec) its cover is the
      // thumbnail's: the Nivora catalog cover, then the guide's own pages
      if (window.HomeGuide) note.textContent = en() ? `Making a catalog with the flipbook · ${HomeGuide.catalog.count} pages` : `Cara membuat katalog dengan fitur flipbook · ${HomeGuide.catalog.count} halaman`;
      else note.textContent = labels[selected] ? name(selected) + (en() ? ' · 12 pages' : ' · 12 halaman') : en() ? 'Nivora Home catalog · 12 pages' : 'Katalog Nivora Home · 12 halaman';
      return;
    }
    if (closedCover && closedCover.querySelector('.hh-catalog-cover,.hh-magazine-cover,.hh-summary-cover,.hh-convert-cover,.hh-search-cover,.hh-upload-cover,.gd')) closedCover.innerHTML = originalCover;
    if (selected === 'magazine' && closedCover) {
      closedCover.replaceChildren();
      const image = document.createElement('img'); image.src = 'assets/samples/organize/cover.webp'; image.alt = 'Atur PDF cover'; image.className = 'hh-magazine-cover'; closedCover.append(image);
    }
    if (selected === 'summary' && closedCover) {
      closedCover.replaceChildren();
      const image = document.createElement('img'); image.src = 'assets/samples/summary/cover.webp'; image.alt = 'AI Ringkasan cover'; image.className = 'hh-summary-cover'; closedCover.append(image);
    }
    if (selected === 'convert' && closedCover) {
      closedCover.replaceChildren();
      const image = document.createElement('img'); image.src = 'assets/samples/convert/cover.webp'; image.alt = 'Konversi PDF cover'; image.className = 'hh-convert-cover'; closedCover.append(image);
    }
    if (selected === 'search' && closedCover) {
      closedCover.replaceChildren();
      const image = document.createElement('img'); image.src = 'assets/samples/search/cover.webp'; image.alt = 'Cari Jurnal cover'; image.className = 'hh-search-cover'; closedCover.append(image);
    }
    // the cover of the opened book too, even while the flipbook has it put away (the guides keep it as their first page)
    const titles = new Set(hero.querySelectorAll('.hh-cover-title strong')), demoTitle = demoCover && demoCover.querySelector('.hh-cover-title strong');
    if (demoTitle) titles.add(demoTitle);
    titles.forEach(node => { node.removeAttribute('data-en'); node.textContent = sample.title[lang]; });
    const pages = hero.querySelectorAll('#hh-demo-book .hh-in:not(.hh-back)');
    pages.forEach((page,index) => {
      const title = page.querySelector('strong'), body = page.querySelector('span');
      if (title) { title.removeAttribute('data-en'); title.textContent = sample.topics[index][lang]; }
      if (body) {
        body.removeAttribute('data-en'); body.classList.remove('hh-list');
        body.textContent = sample.intro[lang] + ' ' + (en() ? 'Explore this chapter page by page.' : 'Jelajahi bagian ini halaman demi halaman.');
      }
    });
    document.querySelectorAll('[data-sample].hh-sample').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sample === selected)));
    const notice = document.getElementById('hh-sample-notice'); notice.removeAttribute('data-en');
    notice.textContent = (en() ? 'Preview selected: ' : 'Contoh dipilih: ') + (labels[selected] ? name(selected) : sample.title[lang]);
    // (owner, 14 Dec 2026) the "summary" slot opens the guide to AI Ringkasan
    if (selected === 'summary' && window.HomeGuide && HomeGuide.summary) notice.textContent = en() ? `Summarizing documents with AI · ${HomeGuide.summary.count} pages` : `Cara meringkas dokumen dengan AI · ${HomeGuide.summary.count} halaman`;
    if (selected === 'convert' && window.HomeGuide && HomeGuide.convert) notice.textContent = en() ? `Converting PDF files · ${HomeGuide.convert.count} pages` : `Cara konversi PDF · ${HomeGuide.convert.count} halaman`;
    if (selected === 'search' && window.HomeGuide && HomeGuide.search) notice.textContent = en() ? `Finding journals and ebooks · ${HomeGuide.search.count} pages` : `Cara mencari jurnal dan ebook · ${HomeGuide.search.count} halaman`;
    // (owner, 7 Dec 2026) the "Buku" slot opens the guide to making an e-book (assets/home-guide.js)
    // the former "Katalog 2" slot opens the guide to Atur PDF
    if (selected === 'magazine' && window.HomeGuide && HomeGuide.organize) notice.textContent = en() ? `Merging, splitting and organizing PDFs · ${HomeGuide.organize.count} pages` : `Cara gabung, pisah, dan atur PDF · ${HomeGuide.organize.count} halaman`;
    if (selected === 'travel' && window.HomeGuide && HomeGuide.book) notice.textContent = en() ? `Making an e-book with AI · ${HomeGuide.book.count} pages` : `Cara membuat e-book dengan AI · ${HomeGuide.book.count} halaman`;
  }
  function select(event) {
    selected = event.currentTarget.dataset.sample; render();
    document.dispatchEvent(new Event('hh-sample-selected'));
    // Existing reading tools refresh their text and language caches through this event.
    document.dispatchEvent(new Event('langchange'));
  }
  document.querySelectorAll('.hh-sample[data-sample]').forEach(button => button.addEventListener('click', select));
  document.addEventListener('langchange', () => { paintLabels(); render(); });
})();
