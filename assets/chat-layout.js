'use strict';
// Chat-style tool pages (see assets/chat-layout.css): keeps the sidebar right under the site
// header, and on narrow screens turns it into a drawer opened by [data-cl-toggle].
(() => {
  const body = document.body;
  function measure() {
    const header = document.querySelector('[data-site-header], .sh-wrap');
    const top = header ? Math.max(0, Math.round(header.getBoundingClientRect().height)) : 0;
    body.style.setProperty('--cl-top', top + 'px');
  }
  function open(on) {
    body.classList.toggle('cl-open', on);
    document.querySelectorAll('[data-cl-toggle]').forEach(b => b.setAttribute('aria-expanded', String(on)));
  }
  function start() {
    measure();
    addEventListener('resize', measure);
    addEventListener('load', measure);
    const header = document.querySelector('[data-site-header], .sh-wrap');
    if (header && window.ResizeObserver) new ResizeObserver(measure).observe(header);
    document.addEventListener('click', e => {
      if (e.target.closest('[data-cl-toggle]')) { open(!body.classList.contains('cl-open')); return; }
      if (e.target.closest('[data-cl-scrim]')) { open(false); return; }
      if (e.target.closest('.cl-side .cl-row') && matchMedia('(max-width:900px)').matches) open(false);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
