/* Home feature links require sign-in, then return to the selected tool. */
(() => {
  'use strict';
  const toolPages = new Set(['flipbook.html', 'converter.html', 'notebook.html', 'journals.html', 'library.html']);
  let navigating = false;

  document.addEventListener('click', async event => {
    if (navigating || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || !window.MFAuth) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !toolPages.has(url.pathname.slice(1))) return;
    const next = MFAuth.safeNext(url.pathname.slice(1) + url.search);
    if (!next) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    navigating = true;
    let signedIn = false;
    try { signedIn = !!(await MFAuth.me()).user; } catch (_) {}
    location.assign(signedIn ? url.href : '/login.html?next=' + encodeURIComponent(next) + '&choose=1');
  }, true);
})();
