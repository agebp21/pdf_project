'use strict';
// A ChatGPT-like sidebar on every page that has none of its own (owner, 1 Dec 2026: "kabeh di kek i
// sidebar koyo gpt"): the account menu at its bottom (assets/side-account.js). The rows of the site's
// places were taken out the same day (the header has them). Pages with their own sidebar (Flipbook, Konversi, Perpustakaan,
// AI Ringkasan, Editor, Animasi) keep it. Loaded by assets/site-header.js once the header is built.
// Wide screens only: on a phone the header's ☰ already holds the places and the account.
(() => {
  const OWN = '#fb-aside, .cl-side, aside.side.sources, .ae-sidebar, #pe-thumbs';
  const WIDE = '(min-width:901px)';

  const CSS = `
.ss-shell{display:grid;grid-template-columns:260px minmax(0,1fr);align-items:stretch;min-height:calc(100dvh - var(--cl-top,68px))}
.ss-main{min-width:0}
.ss-side{position:sticky;top:var(--cl-top,68px);align-self:start;height:calc(100dvh - var(--cl-top,68px));box-sizing:border-box;overflow-y:auto;scrollbar-width:thin;
  display:flex;flex-direction:column;gap:2px;padding:12px 10px 20px;background:#FFFDF6;border-right:1px solid rgba(28,25,23,.06);z-index:20;
  font-family:'Plus Jakarta Sans',system-ui,sans-serif;text-align:left}
@media (max-width:900px){.ss-shell{display:block}.ss-side{display:none}}
html.embedded .ss-side{display:none}html.embedded .ss-shell{display:block}`;

  const L = (en, id) => (document.documentElement.lang || 'id').slice(0, 2) === 'en' ? en : id;

  function build() {
    if (document.querySelector(OWN) || document.querySelector('.ss-shell') || !matchMedia(WIDE).matches) return;
    if (document.documentElement.classList.contains('embedded')) return;
    if (location.pathname === '/' || /\/index\.html$/.test(location.pathname)) return;     // the home page stays as it was (owner, 1 Dec 2026)
    const header = document.querySelector('header.sh-wrap, [data-site-header]');
    if (!header || header.parentElement !== document.body) return;
    if (!document.getElementById('ss-style')) document.head.append(Object.assign(document.createElement('style'), {id: 'ss-style', textContent: CSS}));
    const shell = document.createElement('div'); shell.className = 'ss-shell';
    const side = document.createElement('aside'); side.className = 'ss-side'; side.id = 'ss-side';
    side.setAttribute('aria-label', L('Site menu', 'Menu situs'));
    const main = document.createElement('div'); main.className = 'ss-main';
    // everything after the header (scripts stay where they are)
    const moving = [...document.body.children].filter(n => n !== header && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE' && n.tagName !== 'LINK');
    header.after(shell);
    main.append(...moving);
    shell.append(side, main);
    // the account at the bottom: assets/side-account.js mounts into .ss-side
    if (!document.querySelector('script[src*="side-account.js"]')) {
      const s = document.createElement('script'); s.src = '/assets/side-account.js?v=10'; s.defer = true; document.head.append(s);
    } else if (window.MFSideAccount) window.MFSideAccount.mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
