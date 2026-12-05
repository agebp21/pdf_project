'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  // English or Indonesian, with the site language (assets/i18n.js).
  const L = (en, id) => window.I18N ? I18N.pick(en, id) : en;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let book = null, pdf = null, pageElements = [], imageUrls = [], frame = 0, loadVersion = 0;
  // Pages are drawn a few at a time: the book opens once the first ones are
  // ready and the rest follow in the background (pagesReady resolves then).
  const FIRST_PAGES = 6;
  let pagesReady = Promise.resolve(), blankPage = '';
  const isBlank = url => !url || url === blankPage;
  let opening = false;
  const overlays = new Map();
  let disposeLayout = null;
  // Loading and background OCR share a compact progress status in the left panel.
  function loading(text, part) {
    const box = $('#load-status'), on = text != null;
    const progress = Number.isFinite(part) ? Math.round(Math.min(1, Math.max(0, part)) * 100) : null;
    if (on) box.textContent = text + (progress == null ? '' : ' ' + progress + '%');
    box.classList.toggle('is-loading', on);
    box.classList.toggle('is-indeterminate', on && progress == null);
    box.style.setProperty('--reader-progress', (progress ?? 0) + '%');
  }
  // The whole page goes full screen and the preview fills it (class), so the
  // tools that open on the page body (highlighter bar, notes, search, dialogs)
  // stay visible; full-screening the preview alone hid them.
  $('#fullscreen').onclick=async()=>{
    const preview=$('.preview'), root=document.documentElement;
    if(preview.classList.contains('reading-fullscreen')){
      preview.classList.remove('reading-fullscreen');
      try { if(document.fullscreenElement)await document.exitFullscreen(); } catch(cause){}
    } else {
      preview.classList.add('reading-fullscreen');
      try { if(root.requestFullscreen)await root.requestFullscreen(); } catch(cause){}   // no API: the class alone fills the window
    }
    paintFullscreen();
  };
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.fullscreenElement){$('.preview').classList.remove('reading-fullscreen');paintFullscreen();}});
  // ⛶ in the book toolbar: the preview fills the screen (Esc or the button leaves).
  const paintFullscreen=()=>{const on=$('.preview').classList.contains('reading-fullscreen');
    $('#fullscreen').textContent=on?L('✕ Exit full screen','✕ Keluar layar penuh'):L('⛶ Full screen','⛶ Layar penuh');
    $('#fullscreen').setAttribute('aria-pressed',String(on));$('#fullscreen').title=$('#fullscreen').textContent.slice(2);};
  document.addEventListener('langchange',()=>paintFullscreen());
  // Esc / the browser leaving full screen: the preview goes back too.
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)$('.preview').classList.remove('reading-fullscreen');paintFullscreen();});paintFullscreen();
  // A phone turned sideways with a book open reads in full screen (the window is too low for the
  // page around it; owner, 2026-10-23); upright again it comes back, unless the reader chose full
  // screen. Only a turn of the phone does this, so leaving full screen sideways is respected.
  const sideways = () => matchMedia('(pointer: coarse)').matches && innerWidth > innerHeight && innerHeight <= 500;
  let wasSideways = sideways(), autoFull = false;
  const autoLandscape = (opened = false) => {
    const preview = $('.preview'), now = sideways();
    if (!preview || (!opened && now === wasSideways)) return;
    wasSideways = now;
    const on = preview.classList.contains('reading-fullscreen');
    if (now && book && !on) { preview.classList.add('reading-fullscreen'); autoFull = true; paintFullscreen(); }
    else if (!now && autoFull) { autoFull = false; if (on && !document.fullscreenElement) preview.classList.remove('reading-fullscreen'); paintFullscreen(); }
  };
  addEventListener('resize', () => autoLandscape()); addEventListener('orientationchange', () => setTimeout(autoLandscape, 250));
  $('#fullscreen').addEventListener('click', () => { autoFull = false; });
  let sourcePdf = null, bookRatio = 1, exporting = false, buildConfig = null, bookLinks = {}, bookWords = {}, bookText = {}, bookPodcast = null, podcastView = null, bookTranslations = {}, translateView = null, bookLang = null, bookVersions = {}, bookVersionText = {}, bookVersionWords = {}, editions = null, bookChecked = {}, bookComplete = new Set(), stopTranslating = false, liveLang = null, bookSummary = null, summaryView = null, marks = null, notes = null, highlights = null, speech = null, curl = null, zoom = null, turns = null;
  // Zoom (🔍, double-tap, pinch, Ctrl+wheel) scales this wrapper, so it never
  // fights the book's own transforms (cover centring, curl); bound once.
  const zoomBox = document.createElement('div'); zoomBox.id = 'pdf-zoom';
  // A title handed over with ?link= (e.g. from journal search) names the book.
  let pendingTitle = '';
  // My Library: the archived copy of the open book (members only).
  let libraryId = null, openingLibraryId = null, archiveUser;
  function exportState() {
    $('#export-fields').disabled = !sourcePdf || opening || exporting;
    $('#organize-pages').disabled = !sourcePdf || opening || exporting;
    $('#export-apk').disabled = !buildConfig?.apk;
    $('#export-exe').disabled = !buildConfig?.exe;
    $('#project-file').disabled = opening || exporting;
  }
  const model = () => ({version:1,title:$('#export-title').value.trim()||L('Interactive book','Buku interaktif'),pageCount:pageElements.length,ratio:bookRatio,overlays:Object.fromEntries(overlays),links:bookLinks,words:bookWords,text:bookText,...(bookPodcast?{podcast:bookPodcast}:{}),...(Object.keys(bookTranslations).length?{translations:bookTranslations}:{}),...(bookSummary?{summary:bookSummary}:{}),...(bookLang?{lang:bookLang}:{}),...(Object.keys(bookVersions).length?{versions:Object.fromEntries(Object.entries(bookVersions).map(([lang,pages])=>[lang,Object.keys(pages).map(Number).sort((a,b)=>a-b)]))}:{}),...(Object.keys(bookVersionText).length?{versionText:bookVersionText}:{}),...(Object.keys(bookVersionWords).length?{versionWords:bookVersionWords}:{})});
  const error = message => { $('#reader-error').textContent = message; $('#reader-error').hidden = !message; };
  // Sheets on screen (may include the blank back cover of an odd page count).
  function sheetsOnScreen() {
    if (!book) return [];
    const first = book.getCurrentPageIndex();
    const isCover = first === 0;
    return [first, ...(!isCover && book.getOrientation() === 'landscape' && first + 1 < book.getPageCount() ? [first + 1] : [])];
  }
  // Document pages on screen.
  const visiblePages = () => sheetsOnScreen().filter(index => index < pageElements.length);
  // (owner, 5 Dec 2026: "halaman e beda") The numbers printed on the pages ("4 CARROLL", "Konsep Estetis Seni 79", a lone
  // "25" at the foot) against the flipbook's: flipbook page = printed + offset. From the commonest difference over the
  // pages' first and last lines; null when there are too few numbers or they disagree.
  let numbering = null;
  function printedOffset() {
    const pages = Object.keys(bookText);
    if (numbering && numbering.text === bookText && numbering.count === pages.length) return numbering.offset;
    const votes = {};
    let seen = 0;
    pages.forEach(key => {
      const list = (bookText[key] || []).map(l => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!list.length) return;
      const found = new Set();
      [list[0], list[1], list[list.length - 2], list[list.length - 1]].forEach(line => {
        if (!line || line.length > 60) return;                    // a running head or a folio, not a line of text
        const m = /^(\d{1,4})(?=\s|$)/.exec(line) || /(?:^|\s)(\d{1,4})$/.exec(line);
        if (m && +m[1] > 0) found.add(+m[1]);
      });
      if (found.size) seen++;
      found.forEach(n => { const off = +key + 1 - n; votes[off] = (votes[off] || 0) + 1; });
    });
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    const offset = best && best[1] >= 3 && best[1] >= seen * 0.3 && +best[0] !== 0 ? +best[0] : null;
    numbering = {text: bookText, count: pages.length, offset};
    return offset;
  }
  function printedNote(visible) {                              // " · book p. 3–4" beside the flipbook's numbers
    const offset = printedOffset(), nums = visible.map(i => i + 1 - offset).filter(n => n >= 1);
    return offset === null || !nums.length ? '' : L(' · book p. ', ' · hlm. buku ') + nums.join('–');
  }
  function updatePage() {
    const shown = sheetsOnScreen(), visible = visiblePages();
    if (!shown.length) return;
    const isCover = shown[0] === 0;
    const total = pageElements.length;
    // The last page on its own is the back cover (a two-page spread shows it alone, too).
    const isBack = shown[0] === book.getPageCount() - 1 && total > 1;
    $('#page-status').textContent = isCover ? L(`Front cover · 1 / ${total}`, `Sampul depan · 1 / ${total}`)
      : isBack ? L(`Back cover · ${total} / ${total}`, `Sampul belakang · ${total} / ${total}`)
      : !visible.length ? L('Inside back cover','Bagian dalam sampul belakang')
      : L(`Pages ${visible.map(i => i + 1).join('–')} / ${total}`, `Halaman ${visible.map(i => i + 1).join('–')} / ${total}`) + printedNote(visible);
    $('#next').textContent = isCover ? L('Open cover →', 'Buka sampul →') : '→';
    $('#next').setAttribute('aria-label', isCover ? 'Open cover' : 'Next page');
    $('#prev').disabled = $('#home').disabled = isCover;
    $('#next').disabled = $('#end').disabled = shown[0] === book.getPageCount() - 1;
  }
  function stopAnimation() { cancelAnimationFrame(frame); frame = 0; }
  function animate(automatic = false) {
    stopAnimation();
    const visible = visiblePages();
    const start = performance.now();
    function draw(now) {
      const progress = automatic && reduced ? 1 : Math.min(1, (now - start) / 1800);
      const eased = 1 - Math.pow(1 - progress, 3);
      visible.forEach(index => {
        const config = overlays.get(index);
        const element = pageElements[index].querySelector('.stat-overlay');
        if (!config || !element) return;
        element.querySelector('strong').textContent = Math.round(config.value * eased).toLocaleString('id-ID');
        element.style.opacity = String(0.2 + 0.8 * eased);
        element.style.transform = `translateY(${16 * (1 - eased)}px)`;
      });
      if (progress < 1) frame = requestAnimationFrame(draw);
    }
    draw(start);
  }
  function renderOverlay(index, config) {
    pageElements[index].querySelector('.stat-overlay')?.remove();
    const element = document.createElement('div');
    element.className = 'stat-overlay ' + config.position;
    const number = document.createElement('strong');
    number.textContent = config.value.toLocaleString('id-ID');
    const label = document.createElement('span'); label.textContent = config.label;
    element.append(number, label); pageElements[index].append(element);
  }
  // Free members read with every tool (AI aside) but keep nothing: no My Library, no draft,
  // and their marks / notes / highlights live under this visit's keys, removed when it ends.
  const VISIT = Math.random().toString(36).slice(2, 10);
  const keeps = () => !lockedFor('library', buildConfig);
  const keyFor = key => keeps() ? key : 'mf-temp-' + VISIT + '-' + key;
  function forgetVisit(all) {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith(all ? 'mf-temp-' : 'mf-temp-' + VISIT + '-')) localStorage.removeItem(k);
      }
    } catch (e) {}
  }
  forgetVisit(true);                                                // leftovers of earlier visits
  addEventListener('pagehide', () => forgetVisit(false));
  // The plan, known before a book opens (it decides where its marks are kept).
  let capsLoading = null;
  function loadCaps() {
    if (buildConfig) return Promise.resolve(buildConfig);
    return capsLoading || (capsLoading = fetch('/api/capabilities', {cache: 'no-store'}).then(r => r.ok ? r.json() : null)
      .then(c => { if (c && !buildConfig) { buildConfig = c; markLocked(); paintLibraryButton(); } return buildConfig; }).catch(() => null));
  }
  // Bringing a document into the reader needs an account: guests may look
  // around the empty reader, but the book itself unlocks after signing in.
  // (Shared /s/ links use the standalone reader and are unaffected.) Every member,
  // Free too, reads with every reader tool; keeping / exporting is Pro (lockedFor).
  function openPdf(blob, name, project = null, pictures = {}) {
    if (!window.MFAuth) return openPdfNow(blob, name, project, pictures);
    return window.MFAuth.me().then(data => {
      if (data.user || data.offline) return openPdfNow(blob, name, project, pictures);
      window.MFAuth.loginPopup(() => openPdfNow(blob, name, project, pictures));
      return false;
    });
  }
  // A guest is asked to log in; `then` carries on afterwards. True when already signed in.
  async function signedIn(then) {
    if (!window.MFAuth) return true;
    try {
      const data = await window.MFAuth.me();
      if (data.user || data.offline) return true;
      window.MFAuth.loginPopup(then);
      return false;
    } catch (e) { return true; }
  }
  // A server feature answered 401: the visitor is a guest.
  const loginNeeded = (response, again) => { if (response.status === 401 && window.MFAuth) window.MFAuth.loginPopup(again); };
  async function openPdfNow(blob, name, project = null, pictures = {}) {
    if (opening || exporting) return false;
    opening = true; $('#pdf-file').disabled = true; $('#add-file').disabled = true; $('#overlay-fields').disabled = true;
    $('#home').disabled = $('#end').disabled = $('#prev').disabled = $('#next').disabled = $('#replay').disabled = true;
    stopAnimation(); error('');
    exportState();
    const version = ++loadVersion;
    let newPdf = null, task = null;
    const newUrls = [];
    let installed = false;
    try {
      loading(L('Reading PDF…', 'Membaca PDF…'), 0);
      await loadCaps();
      if (!window.pdfjsLib || !window.St) throw new Error('Libraries unavailable. Reload the page.');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
      task = pdfjsLib.getDocument({data: await blob.arrayBuffer(), isEvalSupported:false});
      newPdf = await task.promise;
      if (project && project.pageCount !== newPdf.numPages) throw Error('Project page count differs from the saved PDF.');
      const firstPage = await newPdf.getPage(1);
      const natural = firstPage.getViewport({scale:1});
      const newElements = [], total = newPdf.numPages, first = Math.min(total, FIRST_PAGES);
      // A white page of the book's shape stands in until a page is drawn.
      const blank = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(natural.width)}" height="${Math.round(natural.height)}"><rect width="100%" height="100%" fill="#fff"/></svg>`);
      for (let i = 1; i <= total; i++) {
        let url = blank;
        if (i <= first) {
          loading(L(`Preparing page ${i} / ${total}…`, `Menyiapkan halaman ${i} / ${total}…`), (i - 1) / first * 0.6);
          url = await renderPageImage(i === 1 ? firstPage : await newPdf.getPage(i));
        }
        newUrls.push(url);
        const element = document.createElement('article'); element.className = 'pdf-page';
        const image = document.createElement('img'); image.src = url; image.alt = `Page ${i}`;
        element.append(image); newElements.push(element);
      }
      // A project (My Library, .smflipbook) already carries its links and text:
      // no need to read the whole PDF again.
      const saved = project && project.words && typeof project.words === 'object' && project.text && typeof project.text === 'object';
      // Table of contents / cross-reference links (never blocks opening the book).
      let found = {links:{}, stats:{internal:0, external:0, toc:0}};
      if (saved) found = {links: project.links || {}, stats: {internal: Object.values(project.links || {}).reduce((n, list) => n + (list || []).length, 0), external: 0, toc: 0}};
      else try {
        if (window.PdfLinks) found = await PdfLinks.extract(newPdf, {progress:(i, n) => loading(L(`Finding links ${i} / ${n}…`, `Mencari tautan ${i} / ${n}…`), 0.6 + i / n * 0.15)});
      } catch (cause) { console.warn('Links skipped:', cause); }
      // Word positions so readers can highlight text (never blocks opening either).
      let words = {}, text = {};
      if (saved) { words = JSON.parse(JSON.stringify(project.words)); text = JSON.parse(JSON.stringify(project.text)); }
      else try {
        if (window.PdfWords) ({words, text} = await PdfWords.extract(newPdf, {withText:true, progress:(i, n) => loading(L(`Reading text ${i} / ${n}…`, `Membaca teks ${i} / ${n}…`), 0.75 + i / n * 0.25)}));
      } catch (cause) { console.warn('Words skipped:', cause); }
      if (version !== loadVersion) return false;
      // Text read from pictures earlier (OCR) comes back with the project.
      Object.keys((project && project.words) || {}).forEach(page => {
        if (window.PdfOcrWords && PdfOcrWords.needs(words, page) && Array.isArray(project.words[page]) && project.text && Array.isArray(project.text[page])) {
          words[page] = project.words[page]; text[page] = project.text[page];
        }
      });
      if (book) { disposeLayout?.(); book.destroy(); book = null; }
      if (pdf) await pdf.destroy();
      imageUrls.forEach(url => { if (!isBlank(url)) URL.revokeObjectURL(url); }); dropSharp();
      imageUrls = newUrls; blankPage = blank; pdf = newPdf; pageElements = newElements; overlays.clear(); installed = true; bookLinks = found.links; bookWords = words; bookText = text; bookPodcast = (project && project.podcast) || null; bookTranslations = (project && project.translations) || {}; bookSummary = (project && project.summary) || null;
      // Translated editions ("ID | EN"): the book's language and the pictures kept in the project.
      Object.values(bookVersions).forEach(pages => Object.values(pages).forEach(url => URL.revokeObjectURL(url)));
      bookVersions = {};
      bookLang = (project && project.lang) || FlipbookSpeech.lang(Object.values(text).slice(0, 8).map(lines => (lines || []).join(' ')).join(' ').slice(0, 12000));
      Object.entries((project && project.versions) || {}).forEach(([lang, pages]) => {
        const kept = pictures[lang] || {};
        if (pages.every(page => kept[page])) bookVersions[lang] = Object.fromEntries(pages.map(page => [page, URL.createObjectURL(kept[page])]));
      });
      bookComplete = new Set(Object.keys(bookVersions)); bookChecked = {}; stopTranslating = true;
      bookVersionText = JSON.parse(JSON.stringify((project && project.versionText) || {}));
      bookVersionWords = JSON.parse(JSON.stringify((project && project.versionWords) || {}));
      // Odd page counts get a blank back cover so the book can close.
      const sheets = FlipbookLayout.withBackCover(newElements, 'pdf-page');
      const container = document.createElement('div'); container.id = 'pdf-book'; container.append(...sheets);
      zoom?.reset();
      zoomBox.replaceChildren(container);
      $('#reader-stage').replaceChildren(zoomBox);
      const ratio = natural.width / natural.height;
      bookRatio = ratio;
      const width = ratio > 1 ? 460 : 380;
      FlipbookLayout.decorate(sheets);
      book = new St.PageFlip(container, {width, height:Math.round(width / ratio), size:'stretch', minWidth:230, maxWidth:500, minHeight:115, maxHeight:760, autoSize:true, usePortrait:true, startPage:0, showCover:true, ...FlipbookLayout.motion(reduced)});
      book.on('flip', updatePage); book.on('changeOrientation', () => { updatePage(); animate(true); });
      FlipbookSound.attach(book);
      turns = FlipbookTurns.bind(book, (forward, steps) => {
        if ($(forward ? '#next' : '#prev').disabled) return false;
        if (steps > 1 && book.getCurrentPageIndex() > 0) { zoom?.snap(); if (curl?.busy()) return; return FlipbookTurns.jump(book, forward, steps); }
        if (forward) goNext(); else goPrev();
      });
      book.on('changeState', event => {
        if (event.data === 'read') { updatePage(); animate(true); sharpen(); }
        else { stopAnimation(); $('#home').disabled = $('#end').disabled = true; }
      });
      book.loadFromHTML(sheets);
      disposeLayout=FlipbookLayout.bind(book,$('#reader-stage'),ratio,{compact:true});
      autoLandscape(true);                                   // opened on a phone held sideways
      FlipbookLayout.centerCover(book, container, reduced);
      curl = FlipbookCurl.bind(book, container, sheets, {reduced, onTurn: () => FlipbookSound.play('cover')});
      if (!zoom) zoom = FlipbookZoom.bind($('#reader-stage'), zoomBox, {button: $('#zoom'),
        state: () => { try { return book && book.getState(); } catch (e) { return 'read'; } },
        // The pages on screen: pan no further than the book.
        content: () => {
          const bounds = book && book.getBoundsRect(), block = document.querySelector('#pdf-book .stf__block');
          if (!bounds || !block) return null;
          const b = block.getBoundingClientRect(), s = b.width / (block.offsetWidth || b.width);
          return {left: b.left + bounds.left * s, top: b.top + bounds.top * s, width: bounds.width * s, height: bounds.height * s};
        }});
      book.on('flip', () => zoom.reset());
      sourcePdf = blob;
      $('#export-title').value = project ? project.title : pendingTitle || name.replace(/\.pdf$/i,'');
      pendingTitle = '';
      if (project) for (const [index,config] of Object.entries(project.overlays)) { overlays.set(Number(index),config); renderOverlay(Number(index),config); }
      $('#build-download').hidden = true;
      $('#document-name').textContent = name;
      draftName = name; saveDraft();
      $('#target-page').replaceChildren(...newElements.map((_, index) => {
        const option = document.createElement('option'); option.value = String(index); option.textContent = L('Page ', 'Halaman ') + (index + 1); return option;
      }));
      // Skip pages already on screen; a hovered corner (fold_corner) may still flip.
      const goPage = target => { if (book && ['read', 'fold_corner'].includes(book.getState()) && !visiblePages().includes(target)) { zoom?.snap(); book.flip(target, 'top'); } };
      Object.entries(bookLinks).forEach(([index, list]) => FlipbookLinks.mount(newElements[Number(index)], list, goPage));
      marks?.close();
      marks = FlipbookBookmarks.bind({key: keyFor(FlipbookBookmarks.key(name, newElements.length, ratio)), pages: newElements,
        visible: visiblePages, goPage, toggle: $('#bookmark'), open: $('#bookmarks')});
      book.on('flip', () => marks.refresh());
      notes?.close();
      notes = FlipbookNotes.bind({key: keyFor(FlipbookNotes.key(name, newElements.length, ratio)), title: name.replace(/\.pdf$/i, ''),
        pages: newElements, goPage, open: $('#notes'), blank: false, bookmark: (index, on) => marks.set(index, on),
        onRemove: (index, said) => highlights?.forget(index, said), onAsk: null, allowance: aiAllowance,   // no AI chat on a highlight's note (owner, 1 Dec 2026)
        askLabels: {intro: L('Ask anything, or develop this passage into new writing. The AI may draw on knowledge beyond the book.', 'Tanya apa saja, atau kembangkan bagian ini jadi tulisan baru. AI boleh memakai pengetahuan di luar buku.'),
          placeholder: L('Ask about this passage…', 'Tanya tentang bagian ini…'), send: L('Send', 'Kirim'),
          thinking: L('✨ Thinking…', '✨ Sedang menjawab…'), add: L('＋ Add to note', '＋ Tambahkan ke catatan'),
          starters: [L('Develop it into a new article', 'Kembangkan jadi artikel baru'), L('Explain it more simply', 'Jelaskan lebih sederhana'),
            L('Any practical suggestions?', 'Beri saran praktis'), L('Add data or examples from outside the book', 'Tambahkan data atau contoh di luar buku')]}});
      highlights?.close();
      highlights = FlipbookHighlights.bind({key: keyFor(FlipbookHighlights.key(name, newElements.length, ratio)),
        pages: newElements, words: bookWords, text: bookText, button: $('#highlight'),
        // On a translated edition the highlighter takes the translated words.
        edition: () => { const shown = editions?.current(), lang = shown && shown !== bookLang ? shown : liveLang; return lang && bookVersionWords[lang] ? {lang, words: bookVersionWords[lang]} : null; },
        // The highlight's tab on the page edge is back (owner, 3 Dec 2026): the highlighted text becomes a quote note there,
        // removed with the highlight, recoloured with it.
        onQuote: (index, said, color) => notes.quote(index, said, color), onUnquote: (index, said) => notes.unquote(index, said),
        onRecolor: (index, said, color) => notes.tint(index, said, color),
        // AI summary / translation of a highlight: off (owner, 1 Dec 2026). The AI now lives in
        // ✨ Ringkas buku and 🌐 Translate on the toolbar, both Premium (Medium/Pro).
        summarize: false, onSummary: (index, said, color) => notes.summary(index, said, color, highlightSummary),
        aiLocked: () => !!lockedFor('ai', buildConfig),
        onLocked: toPrices,                     // a crowned AI tool: straight to the price list
        // 🌐 Translate (AI): only the highlighted text, into a note.
        translate: false, onTranslate: (index, said, color) => notes.translation(index, said, color, highlightTranslate)});
      podcastView?.close();
      // Podcast / summary are made in AI Summarizer (notebook.html); a project that already
      // carries them still plays them in the preview.
      podcastView = FlipbookPodcast.bind({podcast: () => bookPodcast, button: $('#podcast'), onStart: () => speech?.stop()});
      translateView?.close();
      // Page translations made earlier with AI (older projects) still show;
      // new AI translations are made from highlights (Translate tool).
      translateView = FlipbookTranslate.bind({translations: () => bookTranslations, visible: visiblePages, button: $('#translate')});
      book.on('flip', () => translateView.pageChanged());
      // 🌐 ID | EN: the whole book in another language, layout unchanged.
      // 🌐 Translate (owner, 1 Dec 2026): a menu — language (8, AI; ID/EN/MS also the free machine), pages, then the credit check.
      editions = FlipbookEditions.bind({button: $('#edition'), original: bookLang, menu: true,
        ready: () => Object.keys(bookVersions).filter(l => Object.keys(bookVersions[l] || {}).length),
        langs: ['id-ID', 'en-US', 'ms-MY', 'es-ES', 'ar-SA', 'zh-CN', 'ja-JP', 'ko-KR'], free: ['id-ID', 'en-US'],   // the free machine: ID / EN only (free_translate.LANGS)
        pages: () => ({total: pageElements.length, visible: visiblePages().map(i => i + 1), offset: printedOffset()}),
        status: lang => bookComplete.has(lang) ? 'done' : (bookChecked[lang] && bookChecked[lang].size) || Object.keys(bookVersions[lang] || {}).length ? 'part' : null,
        estimate: translateEstimate,                          // no credit notice before translating (owner, 1 Dec 2026)
        // Basic members open it too: the quick machine translation is theirs (a small allowance);
        // choosing AI there leads to the prices (aiAllowed). Guests go to the prices.
        guard: () => { if (!lockedFor('ai', buildConfig) || member()) return true; toPrices(); return false; },
        freeOnly: () => !!lockedFor('ai', buildConfig),
        apply: lang => {
          pageElements.forEach((page, index) => {
            const image = page.querySelector('img');
            if (image) image.src = (lang !== bookLang && bookVersions[lang] && bookVersions[lang][index]) || imageUrls[index];
          });
          speech?.editionChanged();                             // the audio book reads on in the new language
          if (lang !== bookLang) fillVersionText(lang);
        },
        cancel: () => { stopTranslating = true; },
        make: translateBook,
        onError: message => error(message)});
      summaryView?.close();
      // ✨ Ringkas buku (Premium): a menu (length + style), then the summary in a chat card (owner, 1 Dec 2026).
      summaryView = FlipbookSummary.bind({summary: () => bookSummary, button: $('#summary'), make: bookSummaryAI, onError: error,
        title: () => $('#export-title').value.trim() || L('Book', 'Buku'),
        guard: () => { if (!lockedFor('ai', buildConfig)) return true; toPrices(); return false; },
        pages: () => ({total: pageElements.length, visible: visiblePages().map(i => i + 1)}),
        onListen: () => { speech?.stop(); podcastView?.stop(); },
        // the summary read by Gemini's voice (server: /api/summary/speak); fails over to the device's voice
        audio: async (text, lang, lines) => {
          const caps = await serverCaps();
          const response = await fetch('/api/summary/speak', {method: 'POST',
            headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''}, body: JSON.stringify(lines ? {lines, lang} : {text, lang})});
          if (!response.ok) { let data = {}; try { data = await response.json(); } catch (e) {} throw Error(data.error || L('The voice could not be made.', 'Suara gagal dibuat.')); }
          return URL.createObjectURL(await response.blob());
        },
        // ⬇ PDF: pdf-lib, loaded when first asked for
        pdfLib: async () => { await ensurePdfLib(); return window.PDFLib; },
        // ⬇ Audio (.mp3): the joined WAV made into an MP3 on the server (ffmpeg)
        toMp3: async wav => {
          const caps = await serverCaps();
          const response = await fetch('/api/audio/mp3', {method: 'POST', headers: {'Content-Type': 'audio/wav', 'X-Build-Token': caps.token || ''}, body: wav});
          if (!response.ok) { let data = {}; try { data = await response.json(); } catch (e) {} throw Error(data.error || L('The MP3 could not be made.', 'MP3 gagal dibuat.')); }
          return await response.blob();
        },
        // 🎙 Duo: the summary as a two-host talk (server: /api/summary/duo), then read in two voices
        duo: async (text, lang) => {
          const caps = await serverCaps();
          const response = await fetch('/api/summary/duo', {method: 'POST',
            headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''}, body: JSON.stringify({text, lang})});
          let data = {};
          try { data = await response.json(); } catch (e) {}
          loginNeeded(response);
          if (!response.ok || !Array.isArray(data.lines)) throw Error(data.error || L('The talk could not be made.', 'Obrolan gagal dibuat.'));
          return data.lines;
        },
        // 🌐 Translate the summary (owner, 2 Dec 2026): AI, like the Translate menu; long text goes in pieces of ~6,000 characters
        translate: async (text, target, questions = []) => {
          aiAllowed();
          const chunks = []; let current = '';
          String(text).split('\n').forEach(line => { if (current && current.length + line.length > 6000) { chunks.push(current); current = ''; } current += (current ? '\n' : '') + line; });
          if (current) chunks.push(current);
          const asked = (questions || []).filter(q => typeof q === 'string' && q.trim()).map(q => q.replace(/\s+/g, ' ').trim());
          const pieces = Object.fromEntries(chunks.map((c, i) => [String(i), c]));
          if (asked.length) pieces[String(chunks.length)] = asked.join('\n');         // the suggested questions: one more piece, a line each
          const pages = await translatePages(pieces, target, '/api/translate');
          return {text: chunks.map((c, i) => pages[String(i)] || c).join('\n'),
            questions: asked.length ? String(pages[String(chunks.length)] || '').split('\n').map(q => q.trim()).filter(Boolean).slice(0, asked.length) : []};
        },
        onAsk: askBook, area: () => {
          let r = null;
          pageElements.forEach(page => { const b = page.getBoundingClientRect(); if (b.width < 2 || b.right <= 0 || b.left >= innerWidth) return;
            r = r ? {left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom)} : {left: b.left, top: b.top, right: b.right, bottom: b.bottom}; });
          return r && r.right - r.left > 280 ? r : null; },
        labels: {view: () => L('📋 Summary', '📋 Ringkasan'), make: () => L('✨ Summarize book', '✨ Ringkas buku'), making: () => L('⏳ Summarizing…', '⏳ Meringkas…')}});
      speech?.close();
      speech = FlipbookSpeech.bind({text: bookText, words: bookWords, pages: newElements, visible: visiblePages, button: $('#speak'), engine: readerVoice(),
        busy: () => highlights.active(), onStart: () => podcastView?.stop(), notice: message => { $('#load-status').textContent = message; },
        // A translated edition on screen: read its text, in its language.
        // While a translation runs, its finished pages are already on screen: read those in the new language too.
        edition: () => { const current = editions?.current(), shown = current && current !== bookLang ? current : liveLang;
          return shown && bookVersionText[shown] ? {lang: shown, pages: bookVersionText[shown]} : null; },
        next: () => { if ($('#next').disabled) return false; goNext(); return true; }});
      book.on('flip', () => speech.pageChanged());
      book.on('changeState', event => { if (event.data === 'read') speech.pageChanged(); });
      const linkCount = found.stats.internal + found.stats.toc + found.stats.external;
      loading(null);
      $('#load-status').textContent = `${newElements.length} page${newElements.length === 1 ? '' : 's'} ready. The first page is the front cover.` +
        (linkCount ? ` ${linkCount} clickable link${linkCount === 1 ? '' : 's'} found` + (found.stats.toc ? ` (${found.stats.toc} from the table of contents).` : '.') : '');
      updatePage();
      libraryId = openingLibraryId; openingLibraryId = null;
      // A new book goes into My Library only when the member presses 💾 Save My Library.
      archiveNote(libraryId ? L('☁ Opened from My Library', '☁ Dibuka dari My Library') : '');
      paintLibraryButton();
      sharpen();                                               // the pages on screen, sharp for this screen
      pagesReady = drawRest(version);                          // the other pages, in the background
      pagesReady.then(() => readPictures(version));            // picture pages: their text by OCR, in the background
      return true;
    } catch (cause) {
      if (installed) sourcePdf = null;
      paintLibraryButton();
      if (!installed) {
        newUrls.forEach(url => URL.revokeObjectURL(url));
        if (task) await task.destroy().catch(() => {});
      }
      error(L('Could not open this PDF. ', 'PDF ini tidak bisa dibuka. ') + (cause.message || L('Make sure the PDF is valid and not password-protected.', 'Pastikan PDF valid dan tidak dikunci kata sandi.')));
      loading(null);
      $('#load-status').textContent = L('Failed to load the PDF. Pick another file to try again.', 'PDF gagal dimuat. Pilih file lain untuk mencoba lagi.');
      return false;
    } finally {
      opening = false; $('#pdf-file').disabled = false; $('#add-file').disabled = false;
      $('#overlay-fields').disabled = !book; $('#replay').disabled = !book;
      if (book) updatePage();
      exportState();
    }
  }
  // ---------- My Library: every book a member opens or exports is kept in their
  // personal archive on the server (project, cover, latest exports).
  async function archiveMember() {
    if (archiveUser === undefined) {
      try { const r = await fetch('/api/auth/me', {credentials:'same-origin', cache:'no-store'}); archiveUser = r.ok ? (await r.json()).user : null; }
      catch (e) { archiveUser = null; }
    }
    return archiveUser;
  }
  function archiveNote(text, bad = false) {
    $('#archive-status').textContent = text || '';
    $('#archive-status').classList.toggle('is-error', bad);
  }
  async function coverJpeg() {
    const img = pageElements[0]?.querySelector('img');
    if (!img || !img.src) return null;
    try {
      const bitmap = await createImageBitmap(await (await fetch(img.src)).blob());
      const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    } catch (e) { return null; }
  }
  // Save (or update) the open book in the member's archive. Never blocks the editor.
  async function archiveBook() {
    if (!sourcePdf || !(await archiveMember())) { if (archiveUser === null) archiveNote(L('Log in to save books in My Library.', 'Masuk untuk menyimpan buku ke My Library.')); return null; }
    try {
      archiveNote(L('☁ Saving to My Library…', '☁ Menyimpan ke My Library…'));
      const project = await FlipbookExport.saveProject(model(), sourcePdf, () => {}, bookVersions);
      const headers = {'Content-Type':'application/zip'};
      if (libraryId) headers['X-Book-Id'] = libraryId;
      const response = await fetch('/api/library/save', {method:'POST', credentials:'same-origin', headers, body: project});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(result.error || L('Saving failed.', 'Gagal menyimpan.'));
      const first = !libraryId;
      libraryId = result.id;
      if (first) {
        const cover = await coverJpeg();
        if (cover) await fetch(`/api/library/${libraryId}/cover`, {method:'POST', credentials:'same-origin', headers:{'Content-Type':'image/jpeg'}, body: cover});
      }
      archiveNote(L('☁ Saved in My Library', '☁ Tersimpan di My Library'));
      return libraryId;
    } catch (cause) { archiveNote('My Library: ' + cause.message, true); return null; }
  }
  // 📚 Open My Library while nothing new is open; 💾 Save My Library once a
  // new book (a new source) is open: it goes into the member's archive only
  // then, and the button is back to 📚 Open My Library (the book is there now,
  // and keeps itself up to date).
  function paintLibraryButton() {
    const saving = sourcePdf && !libraryId;
    $('#save-library').textContent = saving ? L('Save to My Library', 'Simpan ke My Library') : L('Open My Library', 'Buka My Library');
    $('#save-library').classList.toggle('plan-lock', !!(saving && lockedFor('library', buildConfig)));
  }
  paintLibraryButton();
  // 💾 Save My Library: the open book goes into the member's archive now
  // (with a link to it); nothing open yet → the archive itself.
  $('#save-library').onclick = async () => {
    if (!sourcePdf || libraryId) { location.href = 'library.html'; return; }
    if (!(await allowed('library'))) return;
    if (!(await archiveMember())) {
      archiveNote(L('Log in first to save this book in My Library.', 'Masuk dulu untuk menyimpan buku ini ke My Library.'), true);
      if (window.MFAuth) window.MFAuth.loginPopup(() => { archiveUser = undefined; archiveNote(''); $('#save-library').click(); });
      return;
    }
    const button = $('#save-library');
    button.disabled = true;
    try {
      if (!(await archiveBook())) return;
      archiveNote(L('☁ Saved in My Library', '☁ Tersimpan di My Library'));
    } finally { button.disabled = false; paintLibraryButton(); }
  };
  // Exports join the book in My Library only when the book is already there.
  async function archiveExport(kind, blob, filename) {
    if (!libraryId || !(await archiveBook())) return;
    try {
      const response = await fetch(`/api/library/${libraryId}/export`, {method:'POST', credentials:'same-origin',
        headers:{'Content-Type':'application/octet-stream', 'X-Kind': kind, 'X-Filename': encodeURIComponent(filename)}, body: blob});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(result.error || L('Saving the export failed.', 'Gagal menyimpan hasil ekspor.'));
      archiveNote(L('☁ Book + ' + kind.toUpperCase() + ' saved in My Library', '☁ Buku + hasil ' + kind.toUpperCase() + ' tersimpan di My Library'));
    } catch (cause) { archiveNote('My Library: ' + cause.message, true); }
  }

  // ---------- Add source: upload (PDF, Office, images), a link or Google Drive.
  const OFFICE_ROUTE = {docx:'word', doc:'word', xlsx:'excel', xls:'excel', csv:'excel', pptx:'pptx', ppt:'pptx'};
  const OFFICE_TYPE = {docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc:'application/msword',
    xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls:'application/vnd.ms-excel', csv:'text/csv',
    pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation', ppt:'application/vnd.ms-powerpoint'};
  const isImage = file => /^image\//.test(file.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name);
  const extOf = name => (String(name).split('.').pop() || '').toLowerCase();
  let adding = false;
  function addStatus(text, bad = false) { $('#add-status').textContent = text; $('#add-status').classList.toggle('is-error', bad); }
  function showAdd(open) {
    $('#add-dialog').hidden = !open;
    $('#add-file').setAttribute('aria-expanded', String(open));
    if (open) {
      addStatus(''); $('#add-drive-help').hidden = true;
      $('#add-url').placeholder = L('Paste a link: PDF, web page or Google Drive', 'Tempel tautan: PDF, halaman web, atau Google Drive');
      setTimeout(() => $('#add-url').focus(), 0);
      loadDriveConfig();
    }
  }
  // Google Drive picker settings (null until the server has GOOGLE_CLIENT_ID +
  // GOOGLE_API_KEY); Google's scripts load as the dialog opens so the
  // sign-in pop-up opens straight from the click.
  let driveConfig = null;
  async function loadDriveConfig() {
    try {
      const r = await fetch('/api/capabilities', {cache:'no-store'});
      driveConfig = r.ok ? (await r.json()).drive || null : null;
      if (driveConfig && window.DrivePicker) DrivePicker.preload().catch(() => {});
    } catch (e) { driveConfig = null; }
  }
  // While Google's file chooser is open, the Add source dialog steps aside
  // (it would cover the chooser); cancelling brings it back.
  async function fromDrive() {
    try {
      const file = await DrivePicker.pick(driveConfig, text => {
        if (/^Choose a file in Google Drive/.test(text)) { $('#add-dialog').hidden = true; return; }
        addStatus(text);
        if (text && $('#add-dialog').hidden) $('#load-status').textContent = text;   // downloading: shown beside the book
      });
      if (!file) { if ($('#add-dialog').hidden) showAdd(true); return; }
      pendingTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 200);
      await openSources([file]);
    } catch (cause) { showAdd(true); addStatus(cause.message, true); }
  }
  // A page's PDF lines as paragraphs (a line runs on unless it ends a sentence,
  // is short, or starts a list item) — what the translator reads.
  function pageParagraphs(index) {
    const lines = (bookText[String(index)] || []).map(l => String(l).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const lengths = lines.map(l => l.length).sort((a, b) => a - b), typical = lengths[Math.floor(lengths.length / 2)] || 0;
    return lines.reduce((out, line, i) => {
      if (!i) return line;
      const prev = lines[i - 1];
      if (/[.!?:;"'”)]$/.test(prev) || prev.length < typical * 0.6 || FlipbookHighlights.item(line)) return out + '\n' + line;
      return /[A-Za-z]-$/.test(prev) && /^[a-z]/.test(line) ? out + line : out + ' ' + line;
    }, '');
  }
  // Translation of some pages ({index: text}) through the server: AI for the
  // page-by-page panel, the free offline translator for whole-book editions.
  const translateFree = (pages, target) => translatePages(pages, target, '/api/translate-free');
  async function translatePages(pages, target, path = '/api/translate') {
    if (path === '/api/translate') aiAllowed();
    const caps = await serverCaps();
    const response = await fetch(path, {method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''},
      body: JSON.stringify({pages, target, title: $('#export-title').value.trim() || 'Book'})});
    let data = {};
    try { data = await response.json(); } catch (e) {}
    loginNeeded(response);
    if (!response.ok) throw Error(data.error || L('The translation could not be made.', 'Terjemahan tidak bisa dibuat.'));
    return data.pages || {};
  }
  // Original pages, then each translated edition's pictures (see FlipbookExport.versionImages).
  function allPictures(data) {
    return imageUrls.concat(FlipbookExport.versionImages(data).map(({lang, page}) => bookVersions[lang][page]));
  }
  // The whole book in another language, layout unchanged (assets/pdf-translate.js).
  // Each page shows up as soon as it is done; a press on the button stops, and
  // the next press carries on with the pages still to do.
  // What a translation would take: the pages still to do and, with AI, about how many credits
  // (one per request of up to ~9,000 characters, as assets/pdf-translate.js sends them).
  function translateTodo(lang, range) {
    const checked = bookChecked[lang] || new Set();
    return pageElements.map((_, index) => index).filter(index => !checked.has(index) && !(bookVersions[lang] || {})[index]
      && (!range || (index >= range[0] - 1 && index <= range[1] - 1)));
  }
  function translateEstimate(lang, range) {
    const todo = translateTodo(lang, range);
    const chars = todo.reduce((n, index) => n + pageParagraphs(index).length, 0);
    return {pages: todo.length, credits: Math.max(1, Math.ceil(chars / 8000))};
  }
  async function translateBook(lang, report, how = {}) {
    if (!pdf) throw Error(L('Open a PDF first.', 'Buka PDF dulu.'));
    const book = pdf, total = pageElements.length;
    const checked = bookChecked[lang] || (bookChecked[lang] = new Set());
    const pages = bookVersions[lang] || (bookVersions[lang] = {});
    const range = Array.isArray(how.pages) ? how.pages : null;
    // AI (Gemini) by default; the free offline machine knows ID / EN only
    const translate = how.engine === 'free' && ['id-ID', 'en-US'].includes(lang) ? translateFree : (blocks, target) => translatePages(blocks, target, '/api/translate');
    // From the page being read onward first, then the pages before it.
    const from = Math.min(...(visiblePages().length ? visiblePages() : [0]));
    const todo = translateTodo(lang, range).sort((a, b) => (a < from) - (b < from) || a - b);
    if (!todo.length) return;
    const before = total - todo.length;
    stopTranslating = false; liveLang = lang;
    // the button shows the count; the progress card under the book has the words and its Stop (FlipbookEditions)
    const say = done => report(`🌐 ${Math.min(total, before + done)} / ${total}`, {run: Math.min(done, todo.length), todo: todo.length, total});
    let made = 0, first = null;                                // pages drawn in this run (pages without text are skipped)
    const original = () => pageElements.forEach((page, index) => { const image = page.querySelector('img'); if (image) image.src = imageUrls[index]; });
    say(0);
    // Carrying on after a stop: the pages done before show translated again right away.
    Object.entries(pages).forEach(([index, url]) => { const image = pageElements[index] && pageElements[index].querySelector('img'); if (image) image.src = url; });
    if (Object.keys(pages).length) speech?.editionChanged();
    try {
      await PdfTranslate.book(book, {target: lang, translate, maxPx: 1100, pages: todo,
        isCancelled: () => stopTranslating || book !== pdf,
        onProgress: (stage, done) => { if (stage !== 'read') say(done); },   // pages finished, not just read
        onPage: (index, blob, said, drawn) => {
          if (book !== pdf) return;
          if (pages[index]) URL.revokeObjectURL(pages[index]);
          pages[index] = URL.createObjectURL(blob);
          made++; if (first === null || index < first) first = index;
          (bookVersionText[lang] || (bookVersionText[lang] = {}))[index] = said || [];   // read aloud by the audio book
          if (drawn && drawn.lines.length) (bookVersionWords[lang] || (bookVersionWords[lang] = {}))[index] = {w: boxedLines(drawn.lines, drawn.ratio), t: drawn.text};   // the highlighter snaps to it
          highlights?.refreshText(index);
          const image = pageElements[index] && pageElements[index].querySelector('img');
          if (image) image.src = pages[index];                  // the page changes language right away
          if (visiblePages().includes(index)) speech?.editionChanged();   // and the audio book follows
        }});
      todo.forEach(index => checked.add(index));                // pages without text count as done too
    } catch (cause) {
      if (book === pdf) {
        liveLang = null;
        Object.keys(pages).forEach(index => checked.add(Number(index)));
        // stopped / failed (owner, 5 Dec 2026): the pages done stay translated on screen (FlipbookEditions shows that
        // edition); it used to go back to the original, which looked as if nothing had been translated
        if (!Object.keys(pages).length) { original(); delete bookVersions[lang]; }
        else if (libraryId) archiveBook();
        speech?.editionChanged();
      } else if (cause) cause.gone = true;                                     // another book was opened: say nothing
      throw cause;
    }
    if (book !== pdf) throw Object.assign(Error('cancelled'), {gone: true});
    const noText = range ? L(`Pages ${range[0]}–${range[1]} have no readable text (pictures or a scan), so they can't be translated.`,
      `Halaman ${range[0]}–${range[1]} tidak punya teks yang bisa dibaca (gambar atau hasil scan), jadi tidak bisa diterjemahkan.`) : null;
    if (!Object.keys(pages).length) {
      delete bookVersions[lang];
      throw Error(noText || L('This book has no text to translate (a scan? run OCR first).', 'Buku ini tidak punya teks untuk diterjemahkan (hasil scan? jalankan OCR dulu).'));
    }
    liveLang = null;
    // (owner, 5 Dec 2026: "pilih halaman 16-30 tapi ga bisa di terjemahkan") chosen pages without text (pictures, a scan)
    // used to end in "done" with nothing changed: say so
    if (!made) {
      throw Error(noText || L('The pages left have no readable text (pictures or a scan).', 'Halaman yang tersisa tidak punya teks yang bisa dibaca (gambar atau hasil scan).'));
    }
    if (pageElements.every((_, index) => checked.has(index))) bookComplete.add(lang);   // only some pages chosen: not complete
    if (libraryId) archiveBook();                              // keep My Library up to date
    // chosen pages while reading elsewhere: the book opens at the first one translated, so the result shows
    if (range && first !== null && !visiblePages().some(index => index >= range[0] - 1 && index <= range[1] - 1)) turnTo(first);
    return {made, skipped: todo.length - made, range};          // editions.show(lang) takes over; the card says how many
  }
  function turnTo(index) { if (!book || !book.turnToPage) return; book.turnToPage(index); updatePage(); animate(true); }
  // Word lines in page fractions → the book page box (pages shaped unlike page 1
  // sit letterboxed in it, like PdfWords does for the original text).
  function boxedLines(lines, ratio) {
    let sx = 1, sy = 1;
    if (ratio < bookRatio) sx = ratio / bookRatio; else if (ratio > bookRatio) sy = bookRatio / ratio;
    if (sx === 1 && sy === 1) return lines;
    const ox = (1 - sx) / 2 * 10000, oy = (1 - sy) / 2 * 10000;
    return lines.map(line => line.map((v, i) => i === 0 ? Math.round(oy + v * sy) : i === 1 ? Math.max(1, Math.round(v * sy))
      : i % 2 === 0 ? Math.round(ox + v * sx) : Math.max(1, Math.round(v * sx))));
  }
  // Editions made before the audio book read them (no text kept): translate
  // the pages' text once more (free translator) so they are read in that language.
  const filling = new Set();
  async function fillVersionText(lang) {
    const said = bookVersionText[lang] || (bookVersionText[lang] = {});
    const missing = Object.keys(bookVersions[lang] || {}).filter(index => !said[index] && pageParagraphs(Number(index)).trim());
    if (!missing.length || filling.has(lang) || !['id-ID', 'en-US', 'ms-MY'].includes(lang)) return;   // the free machine knows these only
    filling.add(lang);
    const book = pdf;
    try {
      const out = await translateFree(Object.fromEntries(missing.map(index => [index, pageParagraphs(Number(index))])), lang);
      if (book !== pdf) return;
      Object.entries(out).forEach(([index, text]) => {
        said[index] = String(text || '').split('\n').map(t => t.trim()).filter(Boolean).map(t => [0, 0, 0, 0, t]);
      });
      speech?.editionChanged();
      if (libraryId) archiveBook();
    } catch (cause) {
      // Not fatal: those pages are read from the original text.
    } finally { filling.delete(lang); }
  }
  // AI translation of one highlighted passage (Translate tool in the highlighter):
  // English text into Indonesian, anything else into English.
  async function highlightTranslate(text) {
    const target = FlipbookSpeech.lang(text) === 'en-US' ? 'id-ID' : 'en-US';
    const out = await translatePages({0: text}, target);
    return out['0'] || out[0];
  }
  // One page as a JPEG picture (object URL). The book's own pictures (also what exports and
  // share links carry) have a 1100 px long side; `long` asks for a sharper one (sharpen()).
  async function renderPageImage(page, long = 0, quality = 0.86) {
    const original = page.getViewport({scale:1}), side = Math.max(original.width, original.height);
    const viewport = page.getViewport({scale: long ? long / side : Math.min(1.5, 1100 / side)});
    const canvas = document.createElement('canvas'); canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    try {
      await page.render({canvasContext:canvas.getContext('2d'), viewport}).promise;
      const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!imageBlob) throw new Error('Could not render the page image.');
      return URL.createObjectURL(imageBlob);
    } finally { page.cleanup(); canvas.width = canvas.height = 0; }
  }
  // Sharp pages on screen (owner, 2026-10-23: text looked soft once the book got big). The
  // book's pictures are 1100 px; a page on screen gets a picture drawn from the PDF for its
  // size there (times the screen's pixel ratio, zoom included), up to 3000 px. The last 8
  // are kept; older ones go back to the book's picture. Exports keep the book's pictures.
  const sharp = new Map();                                   // page index -> {url, px}
  let sharpTimer = 0, sharpBusy = false, sharpAgain = false;
  function sharpen() { clearTimeout(sharpTimer); sharpTimer = setTimeout(sharpenNow, 160); }
  function dropSharp() { sharp.forEach(entry => URL.revokeObjectURL(entry.url)); sharp.clear(); }
  async function sharpenNow() {
    if (sharpBusy) { sharpAgain = true; return; }
    if (!book || !pdf || (book.getState && book.getState() !== 'read')) return;
    sharpBusy = true;
    const doc = pdf, version = loadVersion;
    try {
      for (const index of visiblePages()) {
        const element = pageElements[index], image = element && element.querySelector('img');
        if (!image || isBlank(imageUrls[index])) continue;
        const mine = sharp.get(index);
        if (image.src !== imageUrls[index] && !(mine && image.src === mine.url)) continue;   // a translated edition is showing
        const box = element.getBoundingClientRect();
        const need = Math.min(3000, Math.ceil(Math.max(box.width, box.height) * (window.devicePixelRatio || 1)));
        if (need <= Math.max(1100, mine ? mine.px : 0) * 1.08) continue;
        const url = await renderPageImage(await doc.getPage(index + 1), need, 0.9);
        if (version !== loadVersion || doc !== pdf) { URL.revokeObjectURL(url); return; }
        // the page changed while it was drawn (a translated edition arrived): keep that, not the original's sharp picture
        if (image.src !== imageUrls[index] && !(mine && image.src === mine.url)) { URL.revokeObjectURL(url); continue; }
        sharp.delete(index); sharp.set(index, {url, px: need});
        image.src = url;
        if (mine) URL.revokeObjectURL(mine.url);
        while (sharp.size > 8) {
          const [old, entry] = sharp.entries().next().value;
          sharp.delete(old);
          const shown = pageElements[old] && pageElements[old].querySelector('img');
          if (shown && shown.src === entry.url) shown.src = imageUrls[old];
          URL.revokeObjectURL(entry.url);
        }
      }
    } catch (cause) { console.warn('Sharp page skipped:', cause); }
    finally { sharpBusy = false; if (sharpAgain) { sharpAgain = false; sharpen(); } }
  }
  addEventListener('resize', sharpen);
  // Full screen and the fitted layout resize the book without resizing the window.
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(sharpen).observe($('#reader-stage'));
  // Zoom (pinch, Ctrl+wheel, double tap, 🔍) changes a page's size on screen without a resize.
  ['wheel', 'pointerup', 'touchend', 'transitionend'].forEach(type => $('#reader-stage').addEventListener(type, sharpen, {passive: true}));
  $('#zoom').addEventListener('click', () => setTimeout(sharpen, 400));

  // The pages not drawn yet, after the book has opened: the ones on screen
  // first, then onward in order. A page showing its blank stand-in gets its
  // picture at once (a translated edition on screen keeps its own picture).
  async function drawRest(version) {
    const doc = pdf, total = pageElements.length;
    const left = () => imageUrls.map((url, index) => index).filter(index => isBlank(imageUrls[index]));
    if (!left().length) return;
    const gone = () => version !== loadVersion || doc !== pdf;
    let done = total - left().length;
    try {
      while (!gone()) {
        const todo = left();
        if (!todo.length) break;
        const index = visiblePages().find(i => todo.includes(i)) ?? todo[0];
        const url = await renderPageImage(await doc.getPage(index + 1));
        if (gone()) { URL.revokeObjectURL(url); return; }
        imageUrls[index] = url; done++; sharpen();
        const image = pageElements[index] && pageElements[index].querySelector('img');
        if (image && image.src === blankPage) image.src = url;
        loading(L(`Preparing pages ${done} / ${total}…`, `Menyiapkan halaman ${done} / ${total}…`), done / total);
      }
    } catch (cause) {
      console.warn('Pages skipped:', cause);
    } finally {
      if (!gone()) { loading(null); $('#load-status').textContent = L(`${total} pages ready.`, `${total} halaman siap.`); }
    }
  }
  // Pages that are only a picture (scans, magazine spreads): read their text
  // with OCR in the background, from the page being read onward, so the
  // highlighter and the audio book work there too. The pictures stay as they
  // are; the text is kept with the project / My Library.
  async function readPictures(version) {
    if (!window.PdfOcrWords || !pdf) return;
    const book = pdf, from = Math.min(...(visiblePages().length ? visiblePages() : [0]));
    const todo = pageElements.map((_, index) => index).filter(index => PdfOcrWords.needs(bookWords, index))
      .sort((a, b) => (a < from) - (b < from) || a - b);
    if (!todo.length) return;
    const gone = () => version !== loadVersion || book !== pdf;
    let worker = null, found = 0;
    try {
      loading(L(`Reading text in pictures (OCR) 0 / ${todo.length}…`, `Membaca teks di gambar (OCR) 0 / ${todo.length}…`), 0);
      worker = await PdfOcrWords.start('eng+ind');
      for (let n = 0; n < todo.length; n++) {
        if (gone()) return;
        const index = todo[n], page = await book.getPage(index + 1);
        const got = await worker.page(page, bookRatio);
        page.cleanup();
        if (gone()) return;
        if (got) {
          bookWords[String(index)] = got.lines; bookText[String(index)] = got.text; found++;
          highlights?.refreshText(index); speech?.refreshText();
        }
        loading(L(`Reading text in pictures (OCR) ${n + 1} / ${todo.length}…`, `Membaca teks di gambar (OCR) ${n + 1} / ${todo.length}…`), (n + 1) / todo.length);
      }
      loading(null);
      $('#load-status').textContent = '';
      if (found && libraryId) archiveBook();                   // keep it in My Library
    } catch (cause) {
      if (!gone()) { loading(null); $('#load-status').textContent = L('Text in pictures skipped: ', 'Teks di gambar dilewati: ') + cause.message; }
    } finally { worker?.stop(); }
  }
  // Short AI summary of one highlighted passage (Summarize tool in the preview).
  async function highlightSummary(text) {
    aiAllowed();
    const caps = await serverCaps();
    const response = await fetch('/api/highlight-summary', {method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''}, body: JSON.stringify({text})});
    let data = {};
    try { data = await response.json(); } catch (e) {}
    loginNeeded(response);
    // the month's summary allowance used up: say so, and offer the price list
    if (!response.ok && data.upgrade && window.MFDialog && !/coba gratis|free trial/i.test(data.error || '')) {
      MFDialog.confirm({title: L('Summary allowance used up', 'Kuota ringkasan habis'), message: data.error,
        ok: L('Upgrade to Pro', 'Upgrade ke Pro'), cancel: L('Later', 'Nanti'), icon: '👑'}).then(go => { if (go) location.href = data.upgrade; });
    }
    if (!response.ok) throw Error(data.error || 'The summary could not be made.');
    return data.summary;
  }
  // Summary of the whole book (📋 button, when the book has none yet): the server's AI
  // (SUMMARY_MODEL, Gemini) writes it; it is kept with the project and goes into exports.
  async function bookSummaryAI(choice = {}) {
    aiAllowed();
    const caps = await serverCaps();
    const lang = ['id-ID', 'en-US', 'ms-MY'].includes(bookLang) ? bookLang : L('en-US', 'id-ID');
    // only the chosen pages ([first, last], from 1), their numbers kept so the summary cites them right
    const pages = Array.isArray(choice.pages) ? choice.pages : null;
    const text = pages ? Object.fromEntries(Object.entries(bookText).filter(([k]) => +k >= pages[0] - 1 && +k <= pages[1] - 1)) : bookText;
    if (pages && !Object.values(text).some(lines => Array.isArray(lines) && lines.join('').trim()))
      throw Error(L('These pages have no text to summarize.', 'Halaman ini tidak punya teks untuk diringkas.'));
    const name = $('#export-title').value.trim() || L('Book', 'Buku');
    const response = await fetch('/api/summary', {method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''},
      body: JSON.stringify({title: pages ? name + L(` (pages ${pages[0]}–${pages[1]})`, ` (halaman ${pages[0]}–${pages[1]})`) : name, text, lang,
        length: choice.length || 'sedang', style: choice.style || '', form: 'prose', scope: pages ? 'pages' : ''})});
    let data = {};
    try { data = await response.json(); } catch (e) {}
    loginNeeded(response);
    if (!response.ok && data.upgrade && window.MFDialog && !/coba gratis|free trial/i.test(data.error || '')) {
      MFDialog.confirm({title: L('Summary allowance used up', 'Kuota ringkasan habis'), message: data.error,
        ok: L('Upgrade to Pro', 'Upgrade ke Pro'), cancel: L('Later', 'Nanti'), icon: '👑'}).then(go => { if (go) location.href = data.upgrade; });
    }
    if (!response.ok || !data.text) throw Error(data.error || L('The summary could not be made.', 'Ringkasan gagal dibuat.'));
    bookSummary = {lang: data.lang || lang, text: data.text, length: choice.length || 'sedang', style: choice.style || '', pages,
      questions: Array.isArray(data.questions) ? data.questions.filter(q => typeof q === 'string' && q.trim()).slice(0, 4) : []};
    if (libraryId) archiveBook();                              // keep My Library up to date
  }
  // The audio book's voice: the device's for the book itself; a translated edition (Premium) is read
  // by Gemini's voice (/api/summary/speak, one voice, owner 1 Dec 2026), the next piece fetched while
  // this one plays; when Gemini is not there, the device's voice reads on.
  function readerVoice() {
    const device = FlipbookSpeech.engine();
    const clips = new Map();
    let player = null, run = 0;
    const useAi = lang => lang && lang !== bookLang && !!bookVersions[lang] && !lockedFor('ai', buildConfig);
    const clip = (text, lang) => {
      const key = lang + '|' + text;
      if (!clips.has(key)) {
        if (clips.size > 60) clips.clear();
        clips.set(key, (async () => {
          const caps = await serverCaps();
          const response = await fetch('/api/summary/speak', {method: 'POST',
            headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''}, body: JSON.stringify({text, lang})});
          if (!response.ok) throw Error('voice');
          return URL.createObjectURL(await response.blob());
        })().catch(cause => { clips.delete(key); throw cause; }));
      }
      return clips.get(key);
    };
    return {
      speak(text, lang, done, gender) {
        const mine = ++run;
        if (player) { player.pause(); player = null; }
        const fallback = () => { if (mine !== run) return; if (device) device.speak(text, lang, done, gender); else done(false); };
        if (!useAi(lang)) { fallback(); return; }
        clip(text, lang).then(url => {
          if (mine !== run) return;
          player = new Audio(url);
          player.onended = () => { if (mine === run) { player = null; done(true); } };
          player.onerror = () => { player = null; fallback(); };
          const played = player.play();
          if (played && played.catch) played.catch(fallback);
        }, fallback);
      },
      prepare(text, lang) { if (useAi(lang)) clip(text, lang).catch(() => {}); },
      stop() { run++; if (player) { player.pause(); player = null; } if (device) device.stop(); },
      has(lang) { return useAi(lang) || !device || !device.has || device.has(lang); }
    };
  }
  // What is left of the member's AI allowance (per QUOTA_WINDOW_HOURS), for the note chat;
  // null where there is no limit to show (Basic has no AI allowance, a local copy no limits).
  async function aiAllowance() {
    let u = null;
    try { const r = await fetch('/api/auth/usage', {cache: 'no-store'}); if (r.ok) u = await r.json(); } catch (e) {}
    const ai = u && u.limited && u.quotas && u.quotas.ai;
    if (!ai || ai.limit == null) return null;
    // the week's credits (on top of the 5-hour window): used up, that is what the member sees
    const m = ai.week, day = m && m.resetAt && new Date(m.resetAt * 1000).toLocaleDateString(L('en-GB', 'id-ID'), {day: 'numeric', month: 'long'});
    // past it, bought AI credits go on (accounts.AI_PACKS); none left: a link to buy them
    const n = x => Number(x || 0).toLocaleString('id-ID');      // credits in thousands (1 Dec 2026)
    const pc = x => Math.min(100, Math.round(x.used / x.limit * 100));      // members see percentages only
    const credits = ai.credits || 0, weekOut = !!m && m.used >= m.limit;
    if (weekOut && !credits) return {out: true, used: m.limit, limit: m.limit,
      text: L(`This week's credits are used up · refill on ${day}`, `Kredit minggu ini habis · terisi lagi ${day}`),
      link: {text: L('Buy credits', 'Beli kredit'), href: 'account.html#ai-credits'}};
    // when the week's credits refill: day and time (owner, 3 Dec 2026)
    const weekAt = m && m.resetAt ? new Date(m.resetAt * 1000).toLocaleDateString(L('en-GB', 'id-ID'), {day: 'numeric', month: 'short'})
      + L(' at ', ' pukul ') + new Date(m.resetAt * 1000).toLocaleTimeString(L('en-GB', 'id-ID'), {hour: '2-digit', minute: '2-digit'}) : '';
    const left = Math.max(0, ai.limit - ai.used);
    const at = ai.resetAt ? new Date(ai.resetAt * 1000).toLocaleTimeString(L('en-GB', 'id-ID'), {hour: '2-digit', minute: '2-digit'}) : '';
    // the bar: whichever allowance is fuller
    const fuller = m && !weekOut && m.used / m.limit > ai.used / ai.limit ? m : ai;
    return {out: !left, used: fuller.used, limit: fuller.limit, text: (left
      ? L(`5-hour credits: ${pc(ai)}%`, `Kredit 5 jam: ${pc(ai)}%`)
      : L(`5-hour credits used up · refill at ${at}`, `Kredit 5 jam habis · terisi lagi pukul ${at}`))
      + (weekOut ? L(` · using extra credits: ${n(credits)} left`, ` · memakai kredit tambahan: sisa ${n(credits)}`)
        : m ? L(` · This week: ${pc(m)}%`, ` · Minggu ini: ${pc(m)}%`) + (weekAt ? L(` (refills ${weekAt})`, ` (terisi lagi ${weekAt})`) : '') : '')};
  }
  // Chat under a highlight's note: the question about that passage, answered by the server's
  // AI (ASK_MODEL, Gemini) from its page and the pages beside it; page citations stay as "hlm. N".
  // Chat under the book summary: questions about the whole book (the server picks the pages
  // that fit the question), answered by the AI; page citations as "hlm. N".
  async function askBook({question, history, summary}) {
    aiAllowed();
    const caps = await serverCaps();
    const response = await fetch('/api/ask', {method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''},
      body: JSON.stringify({title: $('#export-title').value.trim() || L('Book', 'Buku'), text: bookText, question, history, work: summary, followUps: true})});
    let data = {};
    try { data = await response.json(); } catch (e) {}
    loginNeeded(response);
    if (!response.ok) throw Error(data.error || L('The AI could not answer. Try again.', 'AI belum bisa menjawab. Coba lagi.'));
    const cited = n => (data.citations || []).find(c => String(c.n) === n);
    return {text: String(data.answer || '').replace(/\[(\d+)\]/g, (all, n) => cited(n) ? '(' + L('p. ', 'hlm. ') + cited(n).page + ')' : all),
      suggestions: data.suggestions || []};
  }
  async function askPassage({page, quote, note, question, history}) {
    aiAllowed();
    const caps = await serverCaps();
    const text = {};
    for (let i = page - 1; i <= page + 1; i++) if (bookText[i]) text[i] = bookText[i];
    const response = await fetch('/api/ask', {method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Build-Token': caps.token || ''},
      body: JSON.stringify({title: $('#export-title').value.trim() || L('Book', 'Buku'), text, question, history, passage: quote, work: note})});
    let data = {};
    try { data = await response.json(); } catch (e) {}
    loginNeeded(response);
    if (!response.ok) throw Error(data.error || L('The AI could not answer. Try again.', 'AI belum bisa menjawab. Coba lagi.'));
    const cited = n => (data.citations || []).find(c => String(c.n) === n);
    return {text: String(data.answer || '').replace(/\[(\d+)\]/g, (all, n) => cited(n) ? '(' + L('p. ', 'hlm. ') + cited(n).page + ')' : all),
      suggestions: data.suggestions || []};
  }
  async function serverCaps() {
    let caps = null;
    try { const r = await fetch('/api/capabilities', {cache:'no-store'}); if (r.ok) caps = await r.json(); } catch (e) {}
    if (!caps) throw Error(L('Could not reach the MyFlipbook server. Check your connection and reload the page.', 'Server MyFlipbook tidak terjangkau. Periksa koneksi lalu muat ulang halaman.'));
    if (caps.loginRequired && !caps.token) throw Error('Please log in first to add Office files or links.');
    return caps;
  }
  let pdfLibLoading = null;
  function ensurePdfLib() {
    if (window.PDFLib) return Promise.resolve();
    if (!pdfLibLoading) pdfLibLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = 'assets/vendor/pdf-lib.min.js';
      s.onload = resolve; s.onerror = () => reject(Error('Could not load the PDF engine.'));
      document.head.appendChild(s);
    });
    return pdfLibLoading;
  }
  // Images become pages of one PDF, each page the image's own shape
  // (phone photos upright, transparency on white, very large ones scaled).
  async function imagesToPdf(images) {
    await ensurePdfLib();
    const doc = await PDFLib.PDFDocument.create();
    for (let i = 0; i < images.length; i++) {
      addStatus(L(`Turning image ${i + 1} / ${images.length} into a page…`, `Mengubah gambar ${i + 1} / ${images.length} menjadi halaman…`));
      let bitmap;
      try { bitmap = await createImageBitmap(images[i]); }
      catch (e) {
        // SVG (and a few others) only decode through an <img>.
        bitmap = await new Promise((resolve, reject) => {
          const url = URL.createObjectURL(images[i]), img = new Image();
          img.onload = () => { URL.revokeObjectURL(url); img.naturalWidth ? resolve(img) : reject(); };
          img.onerror = () => { URL.revokeObjectURL(url); reject(); };
          img.src = url;
        }).catch(() => { throw Error(images[i].name + ' could not be read as an image.'); });
        if (!bitmap.width) { bitmap.width = bitmap.naturalWidth; bitmap.height = bitmap.naturalHeight; }
      }
      const scale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close?.();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      const image = await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const w = canvas.width * 0.75, h = canvas.height * 0.75;
      doc.addPage([w, h]).drawImage(image, {x:0, y:0, width:w, height:h});
      canvas.width = canvas.height = 0;
    }
    return new Blob([await doc.save()], {type:'application/pdf'});
  }
  async function officeToPdf(file) {
    const ext = extOf(file.name), caps = await serverCaps();
    if (!caps.office) throw Error('LibreOffice was not found on the server, so Office files cannot be converted.');
    addStatus(L(`Converting ${file.name} to PDF…`, `Mengonversi ${file.name} ke PDF…`));
    const response = await fetch('/api/convert/' + OFFICE_ROUTE[ext] + '-to-pdf', {method:'POST', headers:{
      'Content-Type': OFFICE_TYPE[ext], 'X-Build-Token': caps.token, 'X-Filename': encodeURIComponent(file.name)}, body: file});
    if (!response.ok) { let m = 'Conversion failed.'; try { m = (await response.json()).error || m; } catch (e) {} throw Error(m); }
    return response.blob();
  }
  async function openSources(list) {
    const files = [...list];
    if (!files.length || opening || exporting || adding) return;
    adding = true; $('#add-dialog').classList.add('is-busy');
    try {
      const first = files[0], ext = extOf(first.name), base = first.name.replace(/\.[^.]+$/, '') || 'document';
      let pdf;
      if (files.every(isImage)) pdf = await imagesToPdf(files);
      else if (ext === 'pdf' || first.type === 'application/pdf') pdf = first;
      else if (OFFICE_ROUTE[ext]) pdf = await officeToPdf(first);
      else throw Error(first.name + ': this file type is not supported. Use PDF, Word, Excel, PowerPoint or an image.');
      if (files.length > 1 && !files.every(isImage)) addStatus(L('Only the first file was used: ', 'Hanya file pertama yang dipakai: ') + first.name);
      showAdd(false);
      await openPdf(pdf, ext === 'pdf' ? first.name : base + '.pdf');
    } catch (cause) { showAdd(true); addStatus(cause.message, true); }
    finally { adding = false; $('#add-dialog').classList.remove('is-busy'); }
  }
  $('#pdf-file').addEventListener('change', event => {
    const files = [...event.target.files];
    event.target.value = '';
    openSources(files);
  });
  $('#add-file').addEventListener('click', () => showAdd(true));
  $('#add-close').addEventListener('click', () => showAdd(false));
  $('#add-dialog').addEventListener('click', event => { if (event.target === $('#add-dialog')) showAdd(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#add-dialog').hidden) showAdd(false); });
  $('#add-dialog').querySelectorAll('[data-source]').forEach(button => button.addEventListener('click', () => {
    const source = button.dataset.source;
    if (source === 'upload') { $('#pdf-file').click(); return; }
    if (source === 'drive') {
      if (driveConfig && window.DrivePicker) { fromDrive(); return; }
      // Drive picking not set up on this server: open Drive, the reader shares
      // the file publicly and pastes its link.
      window.open('https://drive.google.com/drive/my-drive', '_blank', 'noopener');
      $('#add-url').placeholder = L('Paste the Google Drive share link here', 'Tempel link berbagi Google Drive di sini');
      $('#add-drive-help').hidden = false;
    }
    $('#add-url').focus();
  }));
  $('#add-link').addEventListener('submit', async event => {
    event.preventDefault();
    const url = $('#add-url').value.trim();
    if (!url || adding || opening) return;
    adding = true; $('#add-dialog').classList.add('is-busy');
    try {
      const caps = await serverCaps();
      addStatus(/google\.com/.test(url) ? 'Downloading from Google Drive…' : 'Fetching the link…');
      const response = await fetch('/api/fetch-source', {method:'POST', headers:{'Content-Type':'application/json', 'X-Build-Token': caps.token}, body: JSON.stringify({url})});
      if (!response.ok) { let m = 'The link could not be opened.'; try { m = (await response.json()).error || m; } catch (e) {} throw Error(m); }
      const blob = await response.blob(), name = decodeURIComponent(response.headers.get('X-Filename') || 'document.pdf');
      adding = false;
      await openSources([new File([blob], name, {type: blob.type})]);
      $('#add-url').value = '';
    } catch (cause) { addStatus(cause.message, true); }
    finally { adding = false; $('#add-dialog').classList.remove('is-busy'); }
  });
  const drop = $('#add-drop');
  ['dragenter', 'dragover'].forEach(type => $('#add-dialog').addEventListener(type, e => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach(type => $('#add-dialog').addEventListener(type, e => { e.preventDefault(); if (type === 'drop' || e.target === $('#add-dialog')) drop.classList.remove('is-over'); }));
  $('#add-dialog').addEventListener('drop', e => openSources(e.dataTransfer.files));
  // The cover opens/closes with the curved turn; other pages use PageFlip.
  // Ignore clicks while a cover turn is still animating.
  const goPrev = () => { zoom?.snap(); if (!book || curl?.busy()) return; if (book.getCurrentPageIndex() === 1 && curl?.close()) return; FlipbookTurns.back(book); };
  const goNext = () => { zoom?.snap(); if (!book || curl?.busy()) return; if (!curl?.open()) book.flipNext(); };
  // No scrolling on desktop (owner, 2026-10-23): on a short or wide window the whole sidebar
  // shrinks evenly (text, buttons, gaps) until it fits above the bottom of the window, like the
  // book fits itself (FlipbookLayout). Below 70% it stays at 70% and scrolls inside itself.
  const fitAside = () => {
    const aside = document.querySelector('.workspace > aside');
    if (!aside) return;
    aside.style.zoom = aside.style.maxHeight = aside.style.overflowY = '';
    if (innerWidth <= 1050) return;
    const top = aside.getBoundingClientRect().top + scrollY, room = innerHeight - top - 20;
    const shown = () => aside.getBoundingClientRect().height;
    if (shown() <= room) return;
    // Text re-wraps at a new size, so the height is not quite proportional: measure and correct.
    let zoom = 1;
    for (let i = 0; i < 4 && shown() > room && zoom > 0.7; i++) {
      zoom = Math.max(0.7, zoom * room / shown() - 0.005);
      aside.style.zoom = zoom.toFixed(3);
    }
    if (shown() > room) { aside.style.maxHeight = Math.floor(room / zoom) + 'px'; aside.style.overflowY = 'auto'; }
  };
  fitAside(); addEventListener('resize', fitAside); addEventListener('load', fitAside);
  // The page can change height under the sidebar (fonts, banner image): fit again.
  // So does the sidebar when its own content changes (status lines, the save buttons appearing).
  if (typeof ResizeObserver !== 'undefined') {
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fitAside); };
    const watch = new ResizeObserver(later);
    watch.observe(document.querySelector('main'));
    [...(document.querySelector('.workspace > aside')?.children || [])].forEach(child => watch.observe(child));
  }
  $('#prev').addEventListener('click', () => { if (turns) turns.request(false); else goPrev(); });
  $('#next').addEventListener('click', () => { if (turns) turns.request(true); else goNext(); });
  FlipbookWheel.bind($('#reader-stage'), {enabled: () => !!book,
    next: () => turns?.request(true), prev: () => turns?.request(false)});
  FlipbookSound.bindButton($('#sound'));
  $('#home').addEventListener('click', () => {
    zoom?.reset();
    if (!book || opening || curl?.busy()) return;
    if (curl?.close()) return;
    if (book.getState() !== 'read') return;
    book.turnToPage(0); updatePage(); animate(true);
  });
  // Keep every reader button on one row (owner, 30 Nov 2026): tighten spacing, then shrink the
  // whole row; below 60 % (phones) it stays one row and scrolls sideways so buttons stay tappable.
  // Measured again on resize, full screen, and when a button appears or hides.
  const MIN_SCALE = 0.6;
  function fitControls() {
    const bar = document.querySelector('.controls'), row = bar && bar.querySelector('.navigation');
    if (!row) return;
    row.classList.remove('fit-tight'); bar.classList.remove('fit-scroll', 'fit-wrap'); row.style.transform = ''; row.style.marginRight = ''; row.style.zoom = '';
    const room = () => bar.clientWidth - (parseFloat(getComputedStyle(bar).paddingLeft) || 0) - (parseFloat(getComputedStyle(bar).paddingRight) || 0);
    if (row.scrollWidth <= room()) return;
    row.classList.add('fit-tight');
    const width = row.scrollWidth, space = room();
    if (width <= space) return;
    const scale = Math.floor(space / width * 1000) / 1000;
    row.style.zoom = String(Math.max(MIN_SCALE, scale));
    if (scale < MIN_SCALE) bar.classList.add('fit-scroll');
  }
  {
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fitControls); };
    const bar = document.querySelector('.controls');
    if (bar && window.ResizeObserver) new ResizeObserver(later).observe(bar);
    const row = bar && bar.querySelector('.navigation');
    if (row) new MutationObserver(later).observe(row, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden']});   // not style/class: fitControls sets those itself
    addEventListener('resize', later); document.addEventListener('fullscreenchange', later);
    later();
  }
  // End: straight to the back cover (the last spread), like Home to the front.
  $('#end').addEventListener('click', () => {
    zoom?.reset();
    if (!book || opening || curl?.busy() || book.getState() !== 'read') return;
    book.turnToPage(book.getPageCount() - 1); updatePage(); animate(true);
  });
  FlipbookIdle.bind({
    host: $('.preview'),
    active: () => !!book && !opening && !exporting && book.getState() === 'read' && book.getCurrentPageIndex() > 0 && !speech?.active() && !podcastView?.active(),
    home: () => { book.turnToPage(0); updatePage(); animate(true); }
  });
  $('#replay').addEventListener('click', () => animate());
  $('#overlay-form').addEventListener('submit', event => {
    event.preventDefault(); if (!book || opening || !$('#overlay-form').reportValidity()) return;
    const index = Number($('#target-page').value);
    const config = {label:$('#stat-label').value.trim(), value:Number($('#stat-value').value), position:$('#position').value};
    overlays.set(index, config); renderOverlay(index, config);
    book.turnToPage(index); updatePage(); animate();
  });
  $('#target-page').addEventListener('change', () => {
    const index = Number($('#target-page').value), config = overlays.get(index);
    if (config) { $('#stat-label').value = config.label; $('#stat-value').value = config.value; $('#position').value = config.position; }
    book?.turnToPage(index); updatePage(); animate(true);
  });
  $('#remove-overlay').addEventListener('click', () => {
    const index = Number($('#target-page').value); overlays.delete(index); pageElements[index]?.querySelector('.stat-overlay')?.remove();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAnimation(); });
  $('#project-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = '';
    if (!file || opening || exporting) return;
    exporting = true; exportState(); $('#pdf-file').disabled = true; $('#overlay-fields').disabled = true;
    try {
      const project = await FlipbookExport.readProject(file);
      exporting = false;
      await openPdf(project.pdf, project.data.title + '.pdf', project.data, project.versions);
    } catch(cause) { error(L('The project could not be opened: ', 'Proyek gagal dibuka: ') + cause.message); }
    finally { exporting = false; exportState(); $('#pdf-file').disabled=false; $('#overlay-fields').disabled=!book; }
  });
  // Paywall (server decides; this only explains it before any work starts).
  // project / organize / openproject (save project, Organize, open project), library (My Library)
  // and html need 'export' (Medium); ai the AI tools (Medium); apk and exe Pro. Reading stays free.
  function lockedFor(target, caps) {
    if (!caps || !caps.paywall) return null;
    const need = target === 'exe' ? 'exe' : target === 'apk' ? 'apk' : target === 'ai' ? 'ai' : 'export';
    if ((caps.entitlements || []).includes(need)) return null;
    return target === 'exe' || target === 'apk' ? 'Pro' : 'Medium';
  }
  // A signed-in member (any plan): Basic has 'office'.
  const member = () => !!(buildConfig && (buildConfig.entitlements || []).length);
  // A crowned (locked) feature clicked: straight to the price list.
  function toPrices() { location.href = '/harga'; }
  const CROWN = '<svg viewBox="0 0 24 20" width="17" height="14" aria-hidden="true"><path fill="currentColor" d="M2.2 6.2 7 10l5-6.6L17 10l4.8-3.8-1.9 9.6H4.1z"/>' +
    '<rect x="4" y="16.6" width="16" height="2.6" rx="1.1" fill="currentColor"/><circle cx="2.2" cy="5.2" r="1.9" fill="currentColor"/><circle cx="12" cy="2.3" r="2" fill="currentColor"/><circle cx="21.8" cy="5.2" r="1.9" fill="currentColor"/></svg>';
  function markLocked() {
    for (const [id, target] of [['#save-project','project'],['#export-html','html'],['#export-apk','apk'],['#export-exe','exe'],['#organize-pages','organize'],['#open-project','openproject']]) {
      const button = $(id), plan = lockedFor(target, buildConfig);
      if (!button) continue;
      if (!button.dataset.label) button.dataset.label = button.textContent;
      // A locked feature carries an orange crown (Medium and Pro alike; the tooltip names the plan).
      const pill = plan ? Object.assign(document.createElement('span'), {className: 'plan-crown', innerHTML: CROWN, title: L(plan + ' feature', 'Fitur ' + plan)}) : null;
      if (pill) pill.setAttribute('aria-label', pill.title);
      button.replaceChildren(button.dataset.label, ...(pill ? [pill] : []));
    }
    // Ringkas buku and Translate are Premium (Medium/Pro): a crown while the plan lacks them.
    // (Their text is repainted by the reader, so the crown is the .plan-lock::after.)
    const ai = lockedFor('ai', buildConfig);
    for (const id of ['#summary', '#edition']) {
      const button = $(id);
      if (!button) continue;
      const locked = ai && !(id === '#edition' && member());        // Basic translates with the quick machine
      button.classList.toggle('plan-lock', !!locked);
      if (locked) button.dataset.plan = ai; else delete button.dataset.plan;
    }
  }
  // Progress bar for every export: fraction 0..1, or null to hide.
  function progress(fraction) {
    const bar = $('#export-progress');
    if (fraction === null) { bar.hidden = true; return; }
    const percent = Math.max(0, Math.min(100, Math.round(fraction * 100)));
    bar.hidden = false; bar.setAttribute('aria-valuenow', String(percent));
    bar.querySelector('span').style.width = percent + '%';
    $('#export-percent').textContent = percent + '%';
  }
  const EXPORT_NAMES = {project: '.smflipbook', html: '.html', apk: '.apk', exe: '-Windows.zip'};
  // The AI tools (highlighter's AI translate / summary): Medium, Pro and the trial.
  function aiAllowed() {
    if (!lockedFor('ai', buildConfig)) return;
    toPrices();
    throw Error(L('AI tools need the Medium or Pro plan.', 'Fitur AI butuh paket Medium atau Pro.'));
  }
  // The action a locked button stands for (run again after a guest logs in).
  const retry = target => ({ project: () => exportBook('project'), html: () => exportBook('html'), apk: () => exportBook('apk'), exe: () => exportBook('exe'),
    organize: () => $('#organize-pages').click(), openproject: () => $('#open-project').click() }[target] || (() => {}))();
  // The plan check before a locked action (the config loaded with the page, so a save dialog
  // still opens within the click; fetched only if it never arrived).
  async function allowed(target) {
    // After the login the plan is read again (the guest's capabilities lock everything).
    if (!(await signedIn(() => { buildConfig = null; allowed(target).then(ok => ok && retry(target)); }))) return false;
    if (!buildConfig) { try { const r = await fetch('/api/capabilities', { cache: 'no-store' }); if (r.ok) { buildConfig = await r.json(); markLocked(); } } catch (e) {} }
    const plan = lockedFor(target, buildConfig);
    if (plan) { toPrices(); return false; }
    return true;
  }
  async function exportBook(target) {
    if (!sourcePdf || opening || exporting) return;
    if (!(await allowed(target))) return;
    exporting = true; exportState(); $('#pdf-file').disabled=true; $('#overlay-fields').disabled=true;
    error(''); $('#build-download').hidden=true;
    const status = message => { $('#export-status').textContent=message; };
    // Map a step's own 0..1 into its slice of the whole bar.
    const step = (from, to) => fraction => progress(from + (to - from) * Math.max(0, Math.min(1, fraction)));
    try {
      const data = model(), name = FlipbookExport.titleFile(data.title);   // files named like the book
      const outputName = name + EXPORT_NAMES[target];
      // Every export asks where to save first (inside the click), then runs to the end on its own.
      const saveHandle = await FlipbookExport.chooseSave(outputName);
      status(L('Preparing the export…', 'Menyiapkan ekspor…')); progress(0);
      if (target === 'project') {
        const blob = await FlipbookExport.saveProject(data, sourcePdf, (message, fraction) => { status(message); step(0, .9)(fraction); }, bookVersions);
        status(L('Saving the project…', 'Menyimpan proyek…'));
        const saved = await FlipbookExport.saveBlob(blob, outputName, saveHandle); progress(1);
        status(saved?L('Project saved where you chose.','Proyek tersimpan di lokasi pilihan Anda.'):L('Project sent to the browser downloads.','Proyek dikirim ke download browser.'));
        if (libraryId) archiveBook();                          // only books already in My Library
        return;
      }
      const native = target === 'apk' || target === 'exe';
      if (!native) {
        // One file named after the book: pages and data encrypted inside.
        status(L('Preparing the pages…', 'Menyiapkan halaman…')); await pagesReady;
        const single = await FlipbookExport.packageSingleHtml(data, allPictures(data), (message, fraction) => { status(message); if (fraction !== undefined) step(0, .95)(fraction); });
        status(L('Saving the HTML…', 'Menyimpan HTML…'));
        const saved = await FlipbookExport.saveBlob(single, outputName, saveHandle); progress(1);
        archiveExport('html', single, outputName);
        status(L((saved?'HTML saved where you chose. ':'HTML sent to the browser downloads. ')+'Double-click '+outputName+' to read the book.',
          (saved?'HTML tersimpan di lokasi pilihan Anda. ':'HTML dikirim ke download browser. ')+'Klik 2x file '+outputName+' untuk membaca bukunya.'));
        return;
      }
      const pack = step(0, .12);
      status(L('Preparing the pages…', 'Menyiapkan halaman…')); await pagesReady;
      const bundle = await FlipbookExport.packageBook(data, allPictures(data), (message, fraction) => { status(message); if (fraction !== undefined) pack(fraction); });
      const capabilities=await fetch('/api/capabilities',{cache:'no-store'});
      if(!capabilities.ok)throw Error(L('The app build service is not available right now. Please try again later.', 'Layanan build aplikasi sedang tidak tersedia. Coba lagi nanti.'));
      buildConfig=await capabilities.json();
      if(!buildConfig[target])throw Error(L(target.toUpperCase()+' builds are not available on this computer yet.', 'Build '+target.toUpperCase()+' belum tersedia di komputer ini.'));
      status(L('Sending the book to the build service…', 'Mengirim buku ke layanan build…'));
      // The server keeps the build with the book in My Library (when it is there).
      const archived = libraryId ? await archiveBook() : null;
      const buildHeaders = {'Content-Type':'application/zip','X-Build-Token':buildConfig.token};
      if (archived) buildHeaders['X-Library-Book'] = archived;
      const sent = await FlipbookExport.upload('/api/build/'+target, bundle, buildHeaders, step(.12, .2));
      if(!sent.ok)throw Error(sent.data.error||L('The build could not start.','Build gagal dimulai.'));
      // Server reports its stage (0..1); while the compiler runs, creep
      // toward the next stage so the bar keeps moving honestly.
      const building = step(.2, .9), started = Date.now(), tau = target === 'apk' ? 45000 : 20000;
      let job = {status: 'queued', progress: 0}, stageAt = Date.now(), stage = 0;
      while (job.status !== 'done') {
        await new Promise(resolve=>setTimeout(resolve,1000));
        const check=await fetch('/api/jobs/'+sent.data.id);if(!check.ok)throw Error(L('Build status is not available.','Status build tidak tersedia.'));
        job=await check.json();status(job.message);
        if(job.status==='failed') {
          if(job.log) { const link=$('#build-download');link.onclick=null;link.href=job.log;link.textContent=L('Download the build log','Unduh log build');link.hidden=false; }
          throw Error(job.message);
        }
        const reported = Number(job.progress) || 0;
        if (reported !== stage) { stage = reported; stageAt = Date.now(); }
        const next = reported >= .3 ? .97 : Math.min(.97, reported + .1);
        building(reported + (next - reported) * (1 - Math.exp(-(Date.now() - stageAt) / (reported >= .3 ? tau : 8000))));
      }
      status(L('Saving ','Menyimpan ')+(target==='apk'?'APK':'EXE ZIP')+'…');
      const saved = await FlipbookExport.saveRemote(job.download, outputName, saveHandle, step(.9, 1));
      progress(1);
      // Keep a link to fetch the result again (e.g. another copy for a phone).
      const link=$('#build-download');link.href=job.download;link.textContent=L('Save another copy…','Simpan salinan lagi…');link.hidden=false;
      let saving=false;
      link.onclick=async event=>{
        event.preventDefault();if(saving)return;saving=true;error('');
        try {
          const again = await FlipbookExport.chooseSave(outputName);
          const ok=await FlipbookExport.saveRemote(job.download,outputName,again);
          status(ok?L('Copy saved where you chose.','Salinan tersimpan di lokasi pilihan Anda.'):L('File sent to the browser downloads.','File dikirim ke download browser.'));
        } catch(cause) { if(cause.name==='AbortError')status(L('Saving cancelled.','Penyimpanan dibatalkan.'));else error(L('Saving failed: ','Gagal menyimpan: ')+cause.message); }
        finally { saving=false; }
      };
      status((saved?(target==='apk'?'APK':'EXE ZIP')+L(' saved where you chose',' tersimpan di lokasi pilihan Anda'):L('Build sent to the browser downloads','Hasil build dikirim ke download browser'))+' ('+Math.round((Date.now()-started)/1000)+L(' seconds).',' detik).'));
    } catch(cause) { progress(null); if(cause.name==='AbortError')status(L('Export cancelled.','Ekspor dibatalkan.'));else { status(L('Export failed: ','Ekspor gagal: ')+cause.message); error(cause.message); } }
    finally { exporting=false;exportState();$('#pdf-file').disabled=false;$('#overlay-fields').disabled=!book; }
  }
  // Draft autosave (this device only): reopening the editor after a
  // refresh offers the last document back, so work is not lost. Notes,
  // highlights and bookmarks already persist per book in localStorage;
  // AI translations/editions do not — use My Library (or a project file)
  // when those must survive. Storage lives in flipbook-export.js so the
  // save/load round-trip is unit-testable.
  let draftName = '', draftTimer = 0;
  function saveDraft() {
    if (!sourcePdf || !keeps()) return;
    const titleEl = $('#export-title');
    FlipbookExport.draftSave({blob: sourcePdf, name: draftName || 'document.pdf',
      title: (titleEl && titleEl.value) || '', savedAt: Date.now()}).then(() => {});
  }
  function queueDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 4000); }
  // Share link: upload the sealed single-file HTML so anyone with the  // link can read the book in a browser and download it for keeping.
  // Same bytes as "Save offline HTML", only the destination differs.
  // Share-link popup (top header button): the link text with a Copy button
  // below it. Stays usable on short screens where the sidebar is folded away.
  function openSharePopup(message) {
    $('#share-popup-status').textContent = message || '';
    $('#share-popup-row').hidden = true;
    paintCopy($('#share-popup-copy'), false);
    $('#share-popup').hidden = false;
  }
  function showShareLink(url) {
    $('#share-popup-url').value = url;
    $('#share-popup-row').hidden = false;
  }
  function closeSharePopup() { $('#share-popup').hidden = true; }
  function paintCopy(button, done) {
    if (!button) return;
    if (!button.dataset.label) button.dataset.label = button.textContent;
    if (button.dataset.timer) { clearTimeout(Number(button.dataset.timer)); delete button.dataset.timer; }
    button.classList.toggle('is-copied', !!done);
    button.textContent = done ? L('✓ Copied', '✓ Tersalin') : button.dataset.label;
    if (done) button.dataset.timer = String(setTimeout(() => paintCopy(button, false), 2500));
  }
  async function copyShareLink(input, note, button) {
    if (!input.value) return;
    try { await navigator.clipboard.writeText(input.value); }
    catch (e) { input.select(); try { document.execCommand('copy'); } catch (_) {} }
    note.textContent = L('Link copied.', 'Tautan disalin.');
    paintCopy(button, true);
  }
  async function shareBook(){
    if(!sourcePdf||opening||exporting) return;
    // A tab may have stayed open across a server restart; its build token then expires.
    try{ const r=await fetch('/api/capabilities',{cache:'no-store'}); if(r.ok){ buildConfig=await r.json(); markLocked(); } }catch(e){}
    const plan=lockedFor('html', buildConfig);
    if(plan){
      // Publishing is Pro, but Free gets its first shares: guests sign in
      // first, members go through — the server counts the 3 free shares and
      // answers 402 (trial over / quota spent) with the upgrade message.
      let loggedIn = false;
      try { const d = window.MFAuth ? await window.MFAuth.me() : null; loggedIn = !!(d && (d.user || d.offline)); } catch (e) {}
      if (!loggedIn && window.MFAuth) { window.MFAuth.loginPopup(() => shareBook()); return; }
      if (!loggedIn) return;
    }
    if(!buildConfig||!buildConfig.token){ error(L('Please sign in to share a book.','Silakan masuk dulu untuk membagikan buku.')); return; }
    exporting=true; exportState(); $('#pdf-file').disabled=true; $('#overlay-fields').disabled=true;
    error(''); $('#share-box').hidden=true;
    const status=message=>{ $('#export-status').textContent=message; $('#share-popup-status').textContent=message; };
    openSharePopup(L('Preparing the pages…','Menyiapkan halaman…'));
    const step=(from,to)=>fraction=>progress(from+(to-from)*Math.max(0,Math.min(1,fraction)));
    try{
      status(L('Preparing the pages…','Menyiapkan halaman…')); await pagesReady;
      const data=model();
      const single=await FlipbookExport.packageSingleHtml(data, allPictures(data), (message,fraction)=>{ status(message); if(fraction!==undefined) step(0,.8)(fraction); });
      status(L('Uploading the book for sharing…','Mengunggah buku untuk dibagikan…'));
      const upload=()=>FlipbookExport.upload('/api/share', single,
        {'Content-Type':'text/html','X-Build-Token':buildConfig.token,'X-Title':encodeURIComponent(data.title||'Interactive book')}, step(.8,.98));
      let sent=await upload();
      if(sent.status===403 && sent.data?.error?.includes('Sesi build tidak valid')){
        const fresh=await fetch('/api/capabilities',{cache:'no-store'});
        if(fresh.ok){ buildConfig=await fresh.json(); if(buildConfig.token) sent=await upload(); }
      }
      if(!sent.ok) throw Error((sent.data&&sent.data.error)||L('Sharing failed.','Berbagi gagal.'));
      const url=location.origin+sent.data.url;
      $('#share-url').value=url; $('#share-box').hidden=false;
      $('#share-status').textContent=L('Link ready — send it anywhere (chat, Drive, email). The book plays in the browser and can be downloaded there.',
        'Tautan siap — kirim ke mana saja (chat, Drive, email). Buku langsung diputar di browser dan bisa diunduh di sana.');
      showShareLink(url);
      progress(1); status(L('Share link ready.','Tautan berbagi siap.'));
    }catch(cause){ progress(null); status(L('Sharing failed: ','Berbagi gagal: ')+cause.message); error(cause.message); }
    finally{ exporting=false; exportState(); $('#pdf-file').disabled=false; $('#overlay-fields').disabled=!book; }
  }
  $('#share-copy').onclick=()=>copyShareLink($('#share-url'), $('#share-status'), $('#share-copy'));
  $('#share-popup-copy').onclick=()=>copyShareLink($('#share-popup-url'), $('#share-popup-status'), $('#share-popup-copy'));
  // Drive launcher: tiny redirect file the owner uploads to Google Drive.
  // Members download + double-click it and land straight in the player.
  $('#share-popup-launcher').onclick=()=>{
    const url = $('#share-popup-url').value; if (!url) return;
    try {
      const title = ($('#export-title') && $('#export-title').value) || 'book';
      FlipbookExport.download(new Blob([FlipbookExport.shareLauncher(title, url)], {type: 'text/html'}),
        'Open-' + FlipbookExport.titleFile(title) + '.html');
      $('#share-popup-status').textContent = L('Launcher downloaded — upload it to Google Drive and share that file. Phones open this one; Windows members can use the .url shortcut below.',
        'Launcher terunduh — upload ke Google Drive lalu bagikan file itu. HP membuka file ini; member Windows bisa memakai shortcut .url di bawah.');
    } catch (cause) { $('#share-popup-status').textContent = cause.message; }
  };
  $('#share-popup-shortcut').onclick=()=>{
    const url = $('#share-popup-url').value; if (!url) return;
    try {
      const title = ($('#export-title') && $('#export-title').value) || 'book';
      FlipbookExport.download(new Blob([FlipbookExport.shareShortcut(url)], {type: 'application/internet-shortcut'}),
        'Open-' + FlipbookExport.titleFile(title) + '.url');
      $('#share-popup-status').textContent = L('Shortcut downloaded — upload it to Google Drive. On Windows a double-click always opens the browser (never Notepad).',
        'Shortcut terunduh — upload ke Google Drive. Di Windows, klik dua kali selalu membuka browser (bukan Notepad).');
    } catch (cause) { $('#share-popup-status').textContent = cause.message; }
  };
  // Google Doc straight into the reader's Drive (title = book title, the
  // share link clickable inside): Drive previews Docs natively, one click
  // reaches the player — no download step at all.
  $('#share-popup-doc').onclick = async () => {
    const url = $('#share-popup-url').value; if (!url) return;
    const statusEl = $('#share-popup-status');
    const link = (text, href) => {
      const anchor = document.createElement('a');
      anchor.href = href; anchor.target = '_blank'; anchor.rel = 'noopener'; anchor.textContent = text;
      return anchor;
    };
    try {
      if (!driveConfig) await loadDriveConfig();
      if (!driveConfig || !window.DrivePicker) throw Error(L('Google Drive is not set up on this server (GOOGLE_CLIENT_ID + GOOGLE_API_KEY). Copy the link or grab a file above instead.',
        'Google Drive belum disetel di server ini (GOOGLE_CLIENT_ID + GOOGLE_API_KEY). Salin link-nya atau unduh file di atas saja.'));
      const title = ($('#export-title') && $('#export-title').value) || 'book';
      const doc = await DrivePicker.createDoc(driveConfig, title, url, message => { statusEl.textContent = message; });
      if (!doc) { statusEl.textContent = L('Cancelled.', 'Batal.'); return; }
      // Where it landed: fresh Docs always start in My Drive (root), so the
      // owner knows exactly where to find, move and share it.
      const folderUrl = !doc.parentId || doc.parentId === 'root'
        ? 'https://drive.google.com/drive/my-drive'
        : 'https://drive.google.com/drive/folders/' + encodeURIComponent(doc.parentId);
      statusEl.replaceChildren(L('Document created: ', 'Dokumen dibuat: '), link(doc.name, doc.url),
        L(' — saved in ', ' — tersimpan di '), link(L('My Drive', 'Drive Saya'), folderUrl),
        L('. Open it there to move or share it with members.', '. Buka di sana untuk memindahkan atau membagikannya ke member.'));
    } catch (cause) { statusEl.textContent = cause.message; }
  };
  $('#share-popup-close').onclick=closeSharePopup;
  $('#share-popup').addEventListener('mousedown', event => { if (event.target.id === 'share-popup') closeSharePopup(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#share-popup').hidden) closeSharePopup(); });
  $('#save-project').onclick=()=>exportBook('project');$('#export-html').onclick=()=>exportBook('html');
  $('#export-apk').onclick=()=>exportBook('apk');$('#export-exe').onclick=()=>exportBook('exe');
  $('#share-link-top').onclick=()=>shareBook();
  $('#open-project').onclick=async ()=>{ if(await allowed('openproject')) $('#project-file').click(); };
  $('#organize-pages').onclick=async ()=>{
    if(!sourcePdf){ error(L('Open a PDF first.','Buka PDF dulu.')); return; }
    const editWindow=window.open('', '_blank');
    if(!editWindow){ error(L('Allow pop-ups to open Organize PDF in a new tab.','Izinkan pop-up agar Organize PDF bisa dibuka di tab baru.')); return; }
    editWindow.opener=null;
    try{
      if(!(await allowed('organize'))){ editWindow.close(); return; }
      const raw=(($('#document-name')||{}).textContent||'').trim()||'document.pdf';
      const name=/\.pdf$/i.test(raw)?raw:raw+'.pdf';
      loading(L('Preparing Organize PDF…','Menyiapkan Organize PDF…'));
      const id=await FlipbookTransfer.save(sourcePdf, name);
      if(editWindow.closed){ await FlipbookTransfer.remove(id); return; }
      editWindow.location.replace('converter.html?tool=organize-pdf&source='+encodeURIComponent(id));
      loading(null);
    }catch(cause){ editWindow.close(); loading(null); error(L('Could not open Organize PDF: ','Tidak bisa membuka Organize PDF: ')+(cause&&cause.message||cause)); }
  };
  fetch('/api/capabilities').then(async response=>{
    if(!response.ok)throw Error(L('The build service is not running','Layanan build belum berjalan'));
    buildConfig=await response.json();exportState();markLocked();
    const buildNote=$('#build-availability');
    if(buildNote)buildNote.textContent=buildConfig.apk||buildConfig.exe?L('APK/EXE builds run on the MyFlipbook build service and can take a few minutes.','Build APK/EXE diproses di layanan build MyFlipbook dan bisa memakan waktu beberapa menit.'):L('Building apps is not available right now. HTML export and saving projects still work.','Build aplikasi sedang tidak tersedia. Ekspor HTML dan simpan proyek tetap bisa digunakan.');
  }).catch(()=>{ const buildNote=$('#build-availability'); if(buildNote)buildNote.textContent=L('Building apps is not available right now. HTML export still works.','Build aplikasi sedang tidak tersedia. Ekspor HTML tetap bisa digunakan.'); });
  const fromLibrary = new URLSearchParams(location.search).get('library');
  if (/^[0-9a-f]{32}$/.test(fromLibrary || '')) {
    (async () => {
      try {
        archiveNote(L('☁ Opening from My Library…', '☁ Membuka dari My Library…'));
        const response = await fetch(`/api/library/${fromLibrary}/project`, {credentials:'same-origin'});
        if (!response.ok) throw Error(((await response.json().catch(() => ({}))).error) || L('The book could not be opened from My Library.', 'Buku tidak bisa dibuka dari My Library.'));
        const project = await FlipbookExport.readProject(await response.blob());
        openingLibraryId = fromLibrary;
        await openPdf(project.pdf, project.data.title + '.pdf', project.data, project.versions);
        history.replaceState(null, '', location.pathname);
      } catch (cause) { openingLibraryId = null; archiveNote(cause.message, true); error(cause.message); }
    })();
  }
  // flipbook.html?link=<public PDF>&title=… (journal search): fetch it like
  // "Add source → paste a link" and open it as a book.
  const handedLink = new URLSearchParams(location.search).get('link');
  if (handedLink && /^https?:\/\//i.test(handedLink)) {
    pendingTitle = (new URLSearchParams(location.search).get('title') || '').slice(0, 200);
    history.replaceState(null, '', location.pathname);
    $('#add-url').value = handedLink;
    showAdd(true);
    addStatus(L('Fetching the PDF…', 'Mengambil PDF artikel…'));
    $('#add-link').requestSubmit();
  }
  // flipbook.html?journal=W…&pdf=…&title=… (journal search): the server hands over the
  // article's checked open-access PDF, for visitors without an account too.
  // ?book=oapen|archive|openlibrary|gutenberg&id=… (ebook / magazine search) the same way through
  // /api/ebooks/file (a Gutenberg book is typeset into a PDF there).
  const handedJournal = new URLSearchParams(location.search).get('journal');
  const handedBook = new URLSearchParams(location.search).get('book');
  if ((handedJournal && /^(W\d{1,12}|S2[0-9a-f]{40}|doi)$/.test(handedJournal)) || /^(oapen|archive|openlibrary|gutenberg)$/.test(handedBook || '')) {
    const params = new URLSearchParams(location.search);
    pendingTitle = (params.get('title') || '').slice(0, 200);
    history.replaceState(null, '', location.pathname);
    showAdd(true);
    addStatus(handedJournal ? L('Fetching the article PDF…', 'Mengambil PDF artikel…') : L('Fetching the PDF…', 'Mengambil PDF…'));
    (async () => {
      try {
        const response = await fetch(handedJournal ? '/api/journals/file?' + new URLSearchParams({id: handedJournal === 'doi' ? '' : handedJournal, pdf: params.get('pdf') || '', doi: params.get('doi') || ''})
                                                   : '/api/ebooks/file?' + new URLSearchParams({src: handedBook, id: params.get('id') || ''}));
        if (!response.ok) { let m = L('The article PDF could not be fetched.', 'PDF artikel tidak bisa diambil.'); try { m = (await response.json()).error || m; } catch (e) {} throw Error(m); }
        const blob = await response.blob(), name = decodeURIComponent(response.headers.get('X-Filename') || (handedJournal || 'document') + '.pdf');
        await openSources([new File([blob], name, {type: 'application/pdf'})]);
      } catch (cause) { addStatus(cause.message, true); }
    })();
  }
  const source = new URLSearchParams(location.search).get('source');
  const saveToLibrary = new URLSearchParams(location.search).get('save') === 'library' && window.parent !== window;
  const tellOpener = data => { try { window.parent.postMessage(Object.assign({type: 'mf-library-saved'}, data), location.origin); } catch (e) {} };
  // A new title is worth keeping too (debounced into the draft).
  const titleInput = $('#export-title');
  if (titleInput) titleInput.addEventListener('input', queueDraft);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveDraft(); });
  // With no incoming document, restore the saved draft without adding controls to the sidebar.
  async function resumeDraft(draft) {
    if (await openPdf(draft.blob, draft.name)) {
      if (draft.title) $('#export-title').value = draft.title;
      draftName = draft.name; saveDraft();
    }
  }
  if (!fromLibrary && !handedLink && !handedJournal && !handedBook && !source) {
    loadCaps().then(() => keeps() ? FlipbookExport.draftLoad() : FlipbookExport.draftClear().then(() => null)).then(draft => {
      if (!draft || !draft.blob || sourcePdf) return;
      resumeDraft(draft);
    });
  }
  if (source) {    (async () => {
      try {
        const entry = await FlipbookTransfer.get(source);
        if (!entry) throw new Error(L('The conversion result was not found. Choose a PDF or convert again.', 'Hasil konversi tidak ditemukan. Pilih PDF atau konversi ulang.'));
        if (await openPdf(entry.blob, entry.name)) {
          await FlipbookTransfer.remove(source);
          history.replaceState(null, '', location.pathname);
          // ?save=library (AI Ringkasan "Simpan ke My Library", in a hidden frame): keep the book in My Library
          // right away and tell the page that opened it (owner, 3 Dec 2026)
          if (saveToLibrary) {
            const id = (await archiveMember()) ? await archiveBook() : null;
            tellOpener(id ? {ok: true, id} : {ok: false, error: $('#archive-status').textContent.replace(/^My Library: /, '') || L('Log in first.', 'Masuk dulu.')});
          }
        } else if (saveToLibrary) tellOpener({ok: false, error: L('The document could not be opened.', 'Dokumen gagal dibuka.')});
      } catch (cause) { error(cause.message); if (saveToLibrary) tellOpener({ok: false, error: cause.message}); }
    })();
  }
})();
