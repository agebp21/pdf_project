'use strict';
(() => {
  const positions = new Set(['top-left','top-right','bottom-left','bottom-right']);
  // Reader-facing instructions packed into every offline HTML book.
  const HOW_TO_OPEN = [
    'HOW TO OPEN THIS BOOK',
    '',
    '1. Extract the WHOLE ZIP into one folder (right-click > Extract All).',
    '2. Open index.html in any web browser.',
    '',
    'No internet connection or server is needed.',
    'Keep index.html together with the other files and the "pages" folder.',
    ''].join('\n');
  // Page links: fractions of the page box, a target page or a web/mail URL.
  function validLinks(links, pageCount) {
    const out = {};
    if (links === undefined) return out;
    if (!links || typeof links !== 'object' || Array.isArray(links)) throw Error('Data tautan tidak valid.');
    const unit = value => Number.isFinite(value) && value >= 0 && value <= 1;
    for (const [key, list] of Object.entries(links)) {
      if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= pageCount || !Array.isArray(list)) throw Error('Halaman tautan tidak valid.');
      out[key] = list.slice(0, 200).map(link => {
        if (!link || ![link.x, link.y, link.w, link.h].every(unit)) throw Error('Posisi tautan tidak valid.');
        const clean = {x:link.x, y:link.y, w:link.w, h:link.h};
        if (Number.isInteger(link.page) && link.page >= 0 && link.page < pageCount) clean.page = link.page;
        else if (typeof link.url === 'string' && /^(https?:\/\/|mailto:)/i.test(link.url) && link.url.length <= 500) clean.url = link.url;
        else throw Error('Tujuan tautan tidak valid.');
        return clean;
      });
    }
    return out;
  }
  // Word positions for highlights: per page, lines [y, h, x0, w0, x1, w1, ...]
  // as integers 0..10000 (see pdf-words.js).
  function validWords(words, pageCount) {
    const out = {};
    if (words === undefined) return out;
    if (!words || typeof words !== 'object' || Array.isArray(words)) throw Error('Data teks halaman tidak valid.');
    const unit = v => Number.isInteger(v) && v >= 0 && v <= 10000;
    for (const [key, lines] of Object.entries(words)) {
      if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= pageCount || !Array.isArray(lines)) throw Error('Halaman teks tidak valid.');
      out[key] = lines.slice(0, 400).map(line => {
        if (!Array.isArray(line) || line.length < 4 || line.length % 2 || line.length > 602 || !line.every(unit)) throw Error('Posisi teks tidak valid.');
        return line.slice();
      });
    }
    return out;
  }
  // Text of those lines (words joined by single spaces), same pages and
  // line count as words; highlighted text becomes a reader note.
  function validText(text, words) {
    const out = {};
    if (text === undefined) return out;
    if (!text || typeof text !== 'object' || Array.isArray(text)) throw Error('Data teks halaman tidak valid.');
    for (const [key, lines] of Object.entries(text)) {
      if (!words[key] || !Array.isArray(lines) || lines.length > words[key].length || !lines.every(line => typeof line === 'string')) throw Error('Isi teks halaman tidak valid.');
      out[key] = lines.map(line => line.slice(0, 4000));
    }
    return out;
  }
  // Podcast script: {lines: [{s: 'A'|'B', t}], hosts: [a, b], lang}.
  function validPodcast(podcast) {
    if (podcast === undefined || podcast === null) return null;
    if (typeof podcast !== 'object' || !Array.isArray(podcast.lines) || podcast.lines.length > 400) throw Error('Data podcast tidak valid.');
    const lines = podcast.lines.map(line => {
      if (!line || (line.s !== 'A' && line.s !== 'B') || typeof line.t !== 'string' || !line.t.trim()) throw Error('Baris podcast tidak valid.');
      return {s: line.s, t: line.t.trim().slice(0, 2000)};
    });
    if (!lines.length) return null;
    const hosts = Array.isArray(podcast.hosts) && podcast.hosts.length === 2 && podcast.hosts.every(h => typeof h === 'string' && h.trim())
      ? podcast.hosts.map(h => h.trim().slice(0, 30)) : ['Rina', 'Bima'];
    const lang = ['id-ID', 'ms-MY', 'en-US'].includes(podcast.lang) ? podcast.lang : 'id-ID';
    return {lines, hosts, lang};
  }
  // Translations: {lang: {page: text}} for id-ID / en-US / ms-MY.
  function validTranslations(translations, pageCount) {
    if (translations === undefined || translations === null) return null;
    if (typeof translations !== 'object' || Array.isArray(translations)) throw Error('Data terjemahan tidak valid.');
    const out = {};
    for (const [lang, pages] of Object.entries(translations)) {
      if (!['id-ID', 'en-US', 'ms-MY'].includes(lang) || !pages || typeof pages !== 'object' || Array.isArray(pages)) throw Error('Bahasa terjemahan tidak valid.');
      const clean = {};
      for (const [key, text] of Object.entries(pages)) {
        if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= pageCount || typeof text !== 'string') throw Error('Halaman terjemahan tidak valid.');
        if (text.trim()) clean[key] = text.slice(0, 20000);
      }
      if (Object.keys(clean).length) out[lang] = clean;
    }
    return Object.keys(out).length ? out : null;
  }
  // Translated editions ("ID | EN"): the book's language and, per other
  // language, the pages that have a translated picture. Those pictures follow
  // the original pages in every package: originals 1…N, then each language
  // (in name order) with its pages in order — see versionImages().
  const LANGS = ['id-ID', 'en-US', 'ms-MY'];
  const EDITION_LANGS = LANGS.concat(['ar-SA', 'zh-CN', 'ja-JP', 'ko-KR', 'es-ES']);   // AI editions (owner, 1 Dec 2026)
  function validLang(lang) { return LANGS.includes(lang) ? lang : null; }
  function validVersions(versions, pageCount, lang) {
    if (versions === undefined || versions === null) return null;
    if (typeof versions !== 'object' || Array.isArray(versions)) throw Error('Data edisi terjemahan tidak valid.');
    const out = {};
    for (const [code, pages] of Object.entries(versions)) {
      if (!EDITION_LANGS.includes(code) || code === lang || !Array.isArray(pages)) throw Error('Bahasa edisi terjemahan tidak valid.');
      const clean = [...new Set(pages)].sort((a, b) => a - b);
      if (clean.some(i => !Number.isInteger(i) || i < 0 || i >= pageCount)) throw Error('Halaman edisi terjemahan tidak valid.');
      if (clean.length) out[code] = clean;
    }
    return Object.keys(out).length ? out : null;
  }
  // What each translated page says, block by block, for the audio book:
  // {lang: {page: [[x, y, w, h, text]]}} (fractions of the page), only for
  // pages that are in the edition.
  function validVersionText(texts, versions) {
    if (!texts || typeof texts !== 'object' || Array.isArray(texts) || !versions) return null;
    const unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
    const out = {};
    for (const [lang, pages] of Object.entries(texts)) {
      if (!versions[lang] || !pages || typeof pages !== 'object' || Array.isArray(pages)) continue;
      const clean = {};
      for (const [key, blocks] of Object.entries(pages)) {
        if (!/^(0|[1-9]\d*)$/.test(key) || !versions[lang].includes(Number(key)) || !Array.isArray(blocks)) continue;
        const list = blocks.filter(b => Array.isArray(b) && b.length === 5 && b.slice(0, 4).every(unit) && typeof b[4] === 'string' && b[4].trim())
          .slice(0, 300).map(b => b.slice(0, 4).concat(b[4].slice(0, 4000)));
        if (list.length) clean[key] = list;
      }
      if (Object.keys(clean).length) out[lang] = clean;
    }
    return Object.keys(out).length ? out : null;
  }
  // Where the words of each translated page are (highlighter): {lang: {page: {w: lines, t: strings}}}.
  // Bad entries are dropped, not refused (they only help highlighting).
  function validVersionWords(all, versions) {
    if (!all || typeof all !== 'object' || Array.isArray(all) || !versions) return null;
    const unit = v => Number.isInteger(v) && v >= 0 && v <= 10000, out = {};
    for (const [lang, pages] of Object.entries(all)) {
      if (!versions[lang] || !pages || typeof pages !== 'object' || Array.isArray(pages)) continue;
      const clean = {};
      for (const [key, page] of Object.entries(pages)) {
        if (!/^(0|[1-9]\d*)$/.test(key) || !versions[lang].includes(Number(key)) || !page || !Array.isArray(page.w) || !Array.isArray(page.t)) continue;
        const w = page.w.slice(0, 400), t = page.t.slice(0, w.length);
        if (!w.every(line => Array.isArray(line) && line.length >= 4 && line.length % 2 === 0 && line.length <= 602 && line.every(unit)) ||
            !t.every(line => typeof line === 'string') || !w.length) continue;
        clean[key] = {w: w.map(line => line.slice()), t: t.map(line => line.slice(0, 4000))};
      }
      if (Object.keys(clean).length) out[lang] = clean;
    }
    return Object.keys(out).length ? out : null;
  }
  // [{lang, page}] in the order their pictures follow the original pages.
  function versionImages(data) {
    const out = [];
    Object.keys(data.versions || {}).sort().forEach(lang => data.versions[lang].forEach(page => out.push({lang, page})));
    return out;
  }
  // Summary: {lang, text} (an overview and key points written with AI).
  function validSummary(summary) {
    if (summary === undefined || summary === null) return null;
    if (typeof summary !== 'object' || typeof summary.text !== 'string') throw Error('Data ringkasan tidak valid.');
    const text = summary.text.trim().slice(0, 20000);
    return text ? {lang: ['id-ID', 'en-US', 'ms-MY'].includes(summary.lang) ? summary.lang : 'id-ID', text} : null;
  }
  function validate(data) {
    if (!data || data.version !== 1 || typeof data.title !== 'string' || !Number.isInteger(data.pageCount) || data.pageCount < 1 || !Number.isFinite(data.ratio) || data.ratio <= 0) throw Error('Format proyek tidak valid atau belum didukung.');
    if (!data.overlays || typeof data.overlays !== 'object' || Array.isArray(data.overlays)) throw Error('Data animasi tidak valid.');
    const overlays = {};
    for (const [key, config] of Object.entries(data.overlays)) {
      if (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= data.pageCount || !config || typeof config.label !== 'string' || !Number.isFinite(config.value) || config.value < 0 || config.value > 999999 || !positions.has(config.position)) throw Error('Data animasi atau nomor halaman tidak valid.');
      overlays[key] = {label:config.label.slice(0,40),value:config.value,position:config.position};
    }
    const words=validWords(data.words,data.pageCount);
    const podcast=validPodcast(data.podcast), translations=validTranslations(data.translations,data.pageCount), summary=validSummary(data.summary);
    const lang=validLang(data.lang), versions=lang?validVersions(data.versions,data.pageCount,lang):null, versionText=validVersionText(data.versionText,versions), versionWords=validVersionWords(data.versionWords,versions);
    return {version:1,title:data.title.slice(0,200),pageCount:data.pageCount,ratio:data.ratio,overlays,links:validLinks(data.links,data.pageCount),words,text:validText(data.text,words),...(podcast?{podcast}:{}),...(translations?{translations}:{}),...(summary?{summary}:{}),...(lang?{lang}:{}),...(versions?{versions}:{}),...(versionText?{versionText}:{}),...(versionWords?{versionWords}:{})};
  }
  const scriptData = data => 'window.FLIPBOOK_DATA = ' + JSON.stringify(validate(data)).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029') + ';\n';
  async function asset(path) {
    const response = await fetch(path); if (!response.ok) throw Error('Aset ekspor tidak tersedia: '+path); return response.text();
  }
  // onProgress(message, fraction 0..1) — fraction is optional.
  async function packageBook(model, imageUrls, onProgress = () => {}) {
    const data = validate(model);
    if(imageUrls.length!==data.pageCount+versionImages(data).length)throw Error('Jumlah gambar dan halaman tidak cocok.');
    const zip = new JSZip();
    for(const name of ['index.html','viewer.css','share-theme.css','book-effects.css','layout.js','viewer.js','share-toolbar.js'])zip.file(name,await asset('assets/export/'+name));
    zip.file('page-flip.browser.js',await asset('assets/vendor/page-flip.browser.js'));
    zip.file('ENGINE-SOURCE.md',await asset('assets/vendor/SOURCE.md'));
    zip.file('PAGEFLIP-LICENSE.txt',await asset('assets/vendor/PAGEFLIP-LICENSE.txt'));
    zip.file('book.json',JSON.stringify(data,null,2));zip.file('book-data.js',scriptData(data));
    zip.file('HOW-TO-OPEN.txt',HOW_TO_OPEN);
    for(let i=0;i<imageUrls.length;i++) {
      onProgress(`Mengemas halaman ${i+1} / ${imageUrls.length}…`, 0.6*i/imageUrls.length);
      const response=await fetch(imageUrls[i]);if(!response.ok)throw Error('Gambar halaman gagal dibaca.');
      zip.file(`pages/${i+1}.jpg`,await response.arrayBuffer());
    }
    return zip.generateAsync({type:'blob',compression:'STORE'},meta=>onProgress('Membuat ZIP…',0.6+0.4*meta.percent/100));
  }
  // The book as ONE html file (reader inlined, pages + data encrypted), for
  // HTML exports: nothing to unzip, one file to open.
  async function packageSingleHtml(model, imageUrls, onProgress = () => {}) {
    if (!globalThis.BookSeal) throw Error('Modul enkripsi buku tidak tersedia. Muat ulang halaman.');
    const data = validate(model);
    if (imageUrls.length !== data.pageCount + versionImages(data).length) throw Error('Jumlah gambar dan halaman tidak cocok.');
    const names = ['index.html','viewer.css','share-theme.css','book-effects.css','book-seal.js','layout.js','viewer.js','share-toolbar.js'];
    const [template, viewerCss, shareTheme, effectsCss, seal, layout, viewer, toolbar] = await Promise.all(names.map(name => asset('assets/export/' + name)));
    const engine = await asset('assets/vendor/page-flip.browser.js');
    const pages = [];
    for (let i = 0; i < imageUrls.length; i++) {
      onProgress(`Mengemas halaman ${i+1} / ${imageUrls.length}…`, 0.45 * i / imageUrls.length);
      const response = await fetch(imageUrls[i]); if (!response.ok) throw Error('Gambar halaman gagal dibaca.');
      pages.push(new Uint8Array(await response.arrayBuffer()));
    }
    const payload = await BookSeal.sealAsync(data, pages, fraction => onProgress('Mengenkripsi halaman…', 0.45 + 0.5 * fraction));
    onProgress('Menyusun file buku…', 0.97);
    const html = BookSeal.singleHtml(template, [viewerCss, effectsCss, shareTheme], [seal, 'BookSeal.open();', engine, layout, viewer, toolbar], payload, data.title);
    return new Blob([html], {type: 'text/html;charset=utf-8'});
  }
  // A file name from the book title, as readable as the OS allows.
  const titleFile = title => String(title).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().replace(/^[.-]+|[.-]+$/g, '').slice(0, 80) || 'flipbook';
  // versionPictures: {lang: {page: Blob|URL}} for the pages listed in model.versions.
  async function saveProject(model, sourcePdf, onProgress = () => {}, versionPictures = {}) {
    const data=validate(model);
    const zip=new JSZip();zip.file('project.json',JSON.stringify(data,null,2));zip.file('source.pdf',await sourcePdf.arrayBuffer());
    for(const {lang,page} of versionImages(data)){
      let picture=(versionPictures[lang]||{})[page];
      if(typeof picture==='string')picture=await (await fetch(picture)).blob();
      if(!picture)throw Error('Gambar edisi terjemahan tidak lengkap.');
      zip.file(`versions/${lang}/${page+1}.jpg`,await picture.arrayBuffer());
    }
    return zip.generateAsync({type:'blob',compression:'STORE'},meta=>onProgress('Menyusun proyek…',meta.percent/100));
  }
  async function readProject(file) {
    const zip=await JSZip.loadAsync(await file.arrayBuffer());
    if(!zip.file('project.json')||!zip.file('source.pdf'))throw Error('Pilih file proyek .smflipbook, bukan ZIP hasil HTML.');
    const data=validate(JSON.parse(await zip.file('project.json').async('string')));
    // Translated pictures; a project missing some keeps only the complete languages.
    const versions={};
    for(const lang of Object.keys(data.versions||{})){
      const pictures={};
      for(const page of data.versions[lang]){
        const entry=zip.file(`versions/${lang}/${page+1}.jpg`);
        if(!entry){delete data.versions[lang];break;}
        pictures[page]=new Blob([await entry.async('arraybuffer')],{type:'image/jpeg'});
      }
      if(data.versions&&data.versions[lang])versions[lang]=pictures;
    }
    if(data.versions&&!Object.keys(data.versions).length)delete data.versions;
    return {data,pdf:new Blob([await zip.file('source.pdf').async('arraybuffer')],{type:'application/pdf'}),versions};
  }
  function download(blob,name) {
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function chooseSave(name) {
    if (typeof globalThis.showSaveFilePicker !== 'function') return null;
    const extension = '.' + name.split('.').pop();
    // Chrome rejects accept-extensions with characters like '-' (".sm-flipbook"
    // throws TypeError), so only send a type filter it will accept; the
    // suggested name still carries the full extension.
    const options = {id:'flipbook-export',suggestedName:name};
    if (/^\.[A-Za-z0-9+]{1,16}$/.test(extension)) options.types=[{description:'File flipbook',accept:{'application/octet-stream':[extension]}}];
    try {
      try { return await globalThis.showSaveFilePicker(options); }
      catch(cause) { if(cause.name!=='TypeError'||!options.types)throw cause; delete options.types; return await globalThis.showSaveFilePicker(options); }
    }
    catch(cause) {
      // Embedded/restricted browsers may expose the API but forbid using it.
      // Keep explicit user cancellation distinct from unavailable capability.
      if(cause.name==='SecurityError'||cause.name==='NotSupportedError')return null;
      throw cause;
    }
  }
  async function saveBlob(blob,name,handle) {
    if (!handle) { download(blob,name); return false; }
    const writable = await handle.createWritable();
    try { await writable.write(blob); await writable.close(); }
    catch(cause) { await writable.abort().catch(()=>{}); throw cause; }
    return true;
  }
  // Writes a server file to a handle chosen earlier (in the click), with
  // progress; without a handle the browser downloads it instead.
  async function saveRemote(url,name,handle,onProgress = () => {}) {
    if (!handle) {
      const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();onProgress(1);return false;
    }
    const response=await fetch(url);if(!response.ok)throw Error('File hasil build tidak tersedia.');
    const total=Number(response.headers.get('Content-Length'))||0;
    const writable=await handle.createWritable();
    try {
      if(response.body) {
        const reader=response.body.getReader();let received=0;
        for(;;) {
          const {done,value}=await reader.read();if(done)break;
          await writable.write(value);received+=value.length;if(total)onProgress(received/total);
        }
      } else await writable.write(await response.blob());
      await writable.close();
    } catch(cause) { await writable.abort().catch(()=>{});throw cause; }
    onProgress(1);
    return true;
  }
  // POST with upload progress (fetch cannot report it).
  function upload(url,body,headers,onProgress = () => {}) {
    return new Promise((resolve,reject)=>{
      const request=new XMLHttpRequest();request.open('POST',url);
      for(const key of Object.keys(headers))request.setRequestHeader(key,headers[key]);
      request.upload.onprogress=event=>{if(event.lengthComputable)onProgress(event.loaded/event.total);};
      request.onload=()=>{let data={};try{data=JSON.parse(request.responseText||'{}');}catch(e){}resolve({ok:request.status>=200&&request.status<300,status:request.status,data});};
      request.onerror=()=>reject(Error('Upload ke layanan build gagal.'));
      request.send(body);
    });
  }
  const filename = title => (title.replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'flipbook');
  // Draft autosave (this device only): the editor keeps its last document
  // here so a refresh offers it back. Everything degrades silently when
  // IndexedDB is missing, so callers never branch on capability.
  const DRAFT_DB = 'pdf-tools-draft', DRAFT_KEY = 'open-book';
  function draftDb() {
    return new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(DRAFT_DB, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('drafts');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || Error('idb'));
      } catch (cause) { reject(cause); }
    });
  }
  async function draftWithDb(mode, operation) {
    let db = null;
    try {
      db = await draftDb();
      return await new Promise((resolve, reject) => {
        try {
          const tx = db.transaction('drafts', mode);
          const request = operation(tx.objectStore('drafts'));
          tx.oncomplete = () => resolve(request.result === undefined ? true : request.result);
          tx.onerror = tx.onabort = () => reject(tx.error || Error('idb'));
        } catch (cause) { reject(cause); }
      });
    } catch (cause) { return null; }
    finally { try { db && db.close(); } catch (cause) {} }
  }
  function draftSave(data) { return draftWithDb('readwrite', store => store.put(data, DRAFT_KEY)); }
  function draftLoad() { return draftWithDb('readonly', store => store.get(DRAFT_KEY)); }
  function draftClear() { return draftWithDb('readwrite', store => store.delete(DRAFT_KEY)); }
  // Windows shortcut (.url) to the share player: unlike the HTML launcher
  // it can never open in Notepad — a double-click always goes to the
  // browser. Best for Windows members (phones prefer the HTML launcher).
  // Pure function (testable).
  function shareShortcut(url) {
    const safeUrl = String(url || '');
    if (!/^https?:\/\/[A-Za-z0-9.-]+(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/.test(safeUrl)) throw Error('Tautan share tidak valid.');
    return '[InternetShortcut]\r\nURL=' + safeUrl + '\r\n';
  }
  function shareLauncher(title, url) {
    // Drive launcher: a tiny HTML file the owner uploads to Google Drive
    // (Drive cannot play book files itself). Downloaded + double-clicked, it
    // jumps straight into the share player link. Pure function (testable).
    const safeTitle = String(title || 'Book').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeUrl = String(url || '');
    if (!/^https?:\/\/[A-Za-z0-9.-]+(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?$/.test(safeUrl)) throw Error('Tautan share tidak valid.');
    if (safeUrl.indexOf('</script') >= 0 || safeUrl.indexOf('<!--') >= 0) throw Error('Tautan share tidak valid.');
    const js = JSON.stringify(safeUrl);
    return '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">'
      + '<title>Buka: ' + safeTitle + '</title>'
      + '<meta http-equiv="refresh" content="0;url=' + safeUrl + '">'
      + '<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#FFFDF6;color:#1C1917;text-align:center}</style>'
      + '</head><body><main><p>Membuka buku…</p>'
      + '<p><a href="' + safeUrl + '">Klik di sini bila tidak terbuka otomatis</a></p></main>'
      + '<script>location.replace(' + js + ')<\/script></body></html>';
  }
  globalThis.FlipbookExport={validate,versionImages,LANGS,scriptData,packageBook,packageSingleHtml,titleFile,saveProject,readProject,download,filename,chooseSave,saveBlob,saveRemote,upload,draftSave,draftLoad,draftClear,shareLauncher,shareShortcut,HOW_TO_OPEN};
})();
