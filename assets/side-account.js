'use strict';
// The account at the foot of a tool page's sidebar, as in ChatGPT (owner, 1 Dec 2026): a row with the
// member's initial, name and plan; it opens a menu upwards (account settings, plan & billing, My Library,
// language, help, log out). A guest sees Masuk / Daftar there instead.
// Mounted at the bottom of every sidebar (owner, 1 Dec 2026): the Flipbook's (#fb-aside), the chat-layout
// ones (.cl-side), AI Ringkasan's sources (.side.sources), the Animation editor's (.ae-sidebar) the PDF editor's pages (#pe-thumbs) and the site sidebar of every other page (.ss-side, assets/site-side.js); needs assets/auth.js.
(() => {
  const L = (en, id) => (/^en/i.test(document.documentElement.lang || '') ? en : id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Any AI use (a request to one of these paths) tells the open panels to refresh the allowance: document event 'mf-usage'
  if (!window.__mfUsageHook && typeof window.fetch === 'function') {
    window.__mfUsageHook = true;
    const original = window.fetch, AI = /^\/api\/(ask|summary|highlight-summary|research|write|translate|podcast|video-overview)(\/|$)/;
    window.fetch = function (input, init) {
      const promise = original.apply(this, arguments);
      let path = ''; try { path = new URL(String((input && input.url) || input), location.href).pathname; } catch (e) {}
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method === 'POST' && AI.test(path)) promise.then(() => setTimeout(() => document.dispatchEvent(new Event('mf-usage')), 400), () => {});
      return promise;
    };
  }
  const CSS = `
.side-acct{position:sticky;bottom:-20px;margin:auto -10px -20px;padding:8px 10px 12px;background:inherit;border-top:1px solid rgba(28,25,23,.08);z-index:5;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
.cl-side .side-acct{bottom:-20px}
.side-acct.pe-acct{position:fixed;left:0;bottom:28px;width:200px;box-sizing:border-box;margin:0;padding:8px 10px 10px;background:#FFFDF6;z-index:40}.pe-acct .side-acct-menu{right:auto;width:300px;max-height:calc(100dvh - 230px)}@media (min-width:761px){#pe-thumbs{padding-bottom:76px;align-content:start}}@media (max-width:760px){.side-acct.pe-acct{display:none}}   /* PDF editor: under the page column; on a phone the header has the account */
@media (min-width:901px){aside.side.sources .side-acct{bottom:-16px;margin-bottom:-16px}}   /* AI Ringkasan's sidebar pads 16px, not 20: no overflow, so no scrollbar until the items reach the bottom */
@media (max-width:900px){aside.side.sources .side-acct{position:relative;bottom:auto;margin:8px -10px 0}aside.side.sources .side-acct-menu{bottom:auto;top:calc(100% - 4px);z-index:30}}   /* AI Ringkasan on a phone: the sources sit on top, the menu opens down */
.cl-side:has(#usage:not([hidden])) .side-acct{margin-top:10px}   /* My Library's allowance sits above it */
.side-acct-row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;margin:0;padding:6px 8px;border:0;border-radius:12px;background:transparent;color:#1c1917;text-align:left;cursor:pointer;font:inherit;box-shadow:none}
.side-acct-row:hover,.side-acct-row[aria-expanded="true"]{background:rgba(28,25,23,.06)}
.side-acct-row:focus-visible{outline:2px solid #1a3c34;outline-offset:1px}
.side-acct-av{flex:0 0 32px;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#1a3c34;color:#fff7ea;font-weight:800;font-size:14px;text-transform:uppercase}
.side-acct-who{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;line-height:1.25}
.side-acct-name{font-size:13.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.side-acct-plan{font-size:11.5px;color:#78716c}
.side-acct-dots{flex:0 0 auto;color:#78716c;font-size:16px;letter-spacing:1px}
.side-acct-menu{position:absolute;left:10px;right:10px;bottom:calc(100% - 4px);padding:6px;background:#fff;border:1px solid #e7e1d4;border-radius:14px;box-shadow:0 14px 34px rgba(28,25,23,.16);font-size:13.5px}
.side-acct-menu[hidden]{display:none}
.side-acct-menu{max-height:calc(100dvh - 150px);overflow-y:auto;scrollbar-width:thin}
.side-acct-usage{margin:2px 4px 6px;padding:10px;border-radius:10px;background:#faf7f0;display:flex;flex-direction:column;gap:10px;font-size:12.5px}
.side-acct-usage[hidden]{display:none}
.side-acct-usage .u-top{display:flex;justify-content:space-between;gap:8px;font-weight:600;color:#1c1917}
.side-acct-usage .u-top b{font-weight:700;white-space:nowrap}
.side-acct-usage .u-bar{height:6px;margin-top:5px;border-radius:99px;background:#ebe5d8;overflow:hidden}
.side-acct-usage .u-bar i{display:block;height:100%;border-radius:99px;background:#1a3c34}
.side-acct-usage .u-bar i.warn{background:#d97706}
.side-acct-usage .u-bar i.full{background:#b91c1c}
.side-acct-usage .u-note{margin-top:4px;color:#78716c;font-size:11.5px}
.side-acct-usage .u-more{color:#c2410c;font-weight:700;text-decoration:none}
.side-acct-usage .u-empty{color:#78716c}
.side-acct-mail{display:flex;align-items:center;gap:8px;padding:8px 10px 10px;margin-bottom:4px;border-bottom:1px solid #f1ece2;color:#78716c;font-size:12.5px;overflow:hidden}
.side-acct-mail span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.side-acct-menu a,.side-acct-menu button{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;margin:0;padding:9px 10px;border:0;border-radius:10px;background:none;color:#1c1917;text-decoration:none;font:500 13.5px/1.3 'Plus Jakarta Sans',system-ui,sans-serif;cursor:pointer;text-align:left;box-shadow:none;min-height:0}
.side-acct-menu a:hover,.side-acct-menu button:hover,.side-acct-menu a:focus-visible,.side-acct-menu button:focus-visible{background:#faf4e8;color:#1c1917;outline:none}
.side-acct-menu .ic{flex:0 0 20px;text-align:center}
.side-acct-menu .end{margin-left:auto;color:#78716c;font-size:12px}
.side-acct-menu .up{color:#c2410c;font-weight:700}
.side-acct-menu hr{border:0;border-top:1px solid #f1ece2;margin:4px 0}
.side-acct-menu .out{color:#b91c1c}
.side-acct-menu .out:hover{background:#fef2f2;color:#b91c1c}
.side-acct-guest{display:flex;gap:8px}
.side-acct-guest a{flex:1;display:flex;align-items:center;justify-content:center;height:38px;border-radius:10px;font-weight:700;font-size:13.5px;text-decoration:none}
.side-acct-guest .in{background:#1a3c34;color:#fff}
.side-acct-guest .up{border:1px solid rgba(28,25,23,.15);color:#1c1917;background:#fff}
/* the Flipbook's sidebar styles every button (orange hover, stretched spans): not these */
body.fb-chat aside .side-acct button>span{flex:0 0 auto!important;min-width:0!important}
body.fb-chat aside .side-acct button>span.side-acct-who,body.fb-chat aside .side-acct-menu button>span:nth-child(2){flex:1 1 auto!important}
body.fb-chat aside .side-acct .side-acct-row:hover:not(:disabled),body.fb-chat aside .side-acct .side-acct-row[aria-expanded="true"]{background:rgba(28,25,23,.06)!important;color:#1c1917!important}
body.fb-chat aside .side-acct-menu button:hover:not(:disabled){background:#faf4e8!important;color:#1c1917!important}
body.fb-chat aside .side-acct-menu button.out:hover:not(:disabled){background:#fef2f2!important;color:#b91c1c!important}
body.fb-chat aside .side-acct button{min-height:0!important;box-shadow:none!important}
body.fb-chat aside .side-acct-usage a.u-more,.side-acct-menu .side-acct-usage a.u-more{display:inline;width:auto;padding:0!important;min-height:0!important;background:none!important;color:#c2410c!important;font-weight:700}
`;
  function style() {
    if (document.getElementById('side-acct-style')) return;
    const s = el('style'); s.id = 'side-acct-style'; s.textContent = CSS; document.head.appendChild(s);
  }
  const here = () => location.pathname.replace(/^\//, '') + location.search;

  function guest(box) {
    const row = el('div', 'side-acct-guest');
    const login = el('a', 'in', L('Log in', 'Masuk')); login.href = 'login.html?next=' + encodeURIComponent(here() || 'index.html');
    const join = el('a', 'up', L('Sign up', 'Daftar')); join.href = 'login.html?mode=register&next=' + encodeURIComponent(here() || 'index.html');
    row.append(login, join); box.appendChild(row);
  }

  const num = n => Number(n || 0).toLocaleString(L('en-GB', 'id-ID'));
  const when = (sec, withDay) => {
    if (!sec) return '';
    const d = new Date(sec * 1000), loc = L('en-GB', 'id-ID');
    return withDay ? d.toLocaleDateString(loc, {day: 'numeric', month: 'long'}) : d.toLocaleTimeString(loc, {hour: '2-digit', minute: '2-digit'});
  };
  // one allowance: label, "used / limit" and a bar (or "no limit"), a line on when it refills
  function meter(panel, label, used, limit, note, shown, unit) {
    const wrap = el('div');
    const top = el('div', 'u-top');
    // the amounts (owner, 2 Dec 2026): what is used out of the whole; the percentage goes under the bar
    const pct = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) + L('% used', '% terpakai') : '';
    top.append(el('span', '', label), el('b', '', shown || (limit == null ? L('No limit', 'Tanpa batas') : limit > 0 ? num(used) + ' / ' + num(limit) + (unit ? ' ' + unit : '') : '')));
    wrap.appendChild(top);
    if (limit != null && limit > 0) {
      const share = Math.min(1, used / limit), bar = el('div', 'u-bar'), fill = el('i', share >= 1 ? 'full' : share >= 0.8 ? 'warn' : '');
      fill.style.width = Math.round(share * 100) + '%'; bar.appendChild(fill); wrap.appendChild(bar);
    }
    if (pct || note) wrap.appendChild(el('div', 'u-note', [pct, note].filter(Boolean).join(' · ')));
    panel.appendChild(wrap);
  }
  async function usage(panel, paid, silent) {
    if (!silent || !panel.firstChild) panel.replaceChildren(el('div', 'u-empty', L('Loading…', 'Memuat…')));
    let u = null;
    try { const r = await fetch('/api/auth/usage', {cache: 'no-store', credentials: 'same-origin'}); if (r.ok) u = await r.json(); } catch (e) {}
    panel.replaceChildren();
    if (!u) { panel.appendChild(el('div', 'u-empty', L('Usage could not be loaded.', 'Penggunaan belum bisa dimuat.'))); return; }
    if (!u.limited) { panel.appendChild(el('div', 'u-empty', L('No limits on this server.', 'Tanpa batas di server ini.'))); return; }
    const q = u.quotas || {}, hours = u.windowHours || 5;
    const refill = x => x && x.resetAt ? L('Refills at ', 'Terisi lagi pukul ') + when(x.resetAt) : L('Full', 'Penuh');
    if (q.ai) {
      meter(panel, L(`Credits (per ${hours} hours)`, `Kredit (per ${hours} jam)`), q.ai.used, q.ai.limit, refill(q.ai), null, L('credits', 'kredit'));
      if (q.ai.week) meter(panel, L('Credits (weekly)', 'Kredit (mingguan)'), q.ai.week.used, q.ai.week.limit, q.ai.week.resetAt ? L('Refills on ', 'Terisi lagi ') + when(q.ai.week.resetAt, true) : L('Full', 'Penuh'), null, L('credits', 'kredit'));
      if (q.ai.month) meter(panel, L('Credits (monthly)', 'Kredit (bulanan)'), q.ai.month.used, q.ai.month.limit, L('Refills on ', 'Terisi lagi ') + when(q.ai.month.resetAt, true), null, L('credits', 'kredit'));
      if (q.ai.credits) meter(panel, L('Extra credits', 'Kredit tambahan'), q.ai.credits, null, L('Used once the weekly credits run out', 'Dipakai bila kredit mingguan habis'), L(num(q.ai.credits) + ' left', 'sisa ' + num(q.ai.credits)));
    }
    if (q.trial) meter(panel, L('Free trial credits', 'Kredit coba gratis'), q.trial.used, q.trial.limit, q.trial.resetAt ? L('Ends ', 'Berakhir ') + when(q.trial.resetAt, true) : '', null, L('credits', 'kredit'));
    if (q.voice) meter(panel, L('Text-to-speech this month', 'Text-to-speech bulan ini'), q.voice.used, q.voice.limit, (q.voice.resetAt ? L('Resets on ', 'Reset ') + when(q.voice.resetAt, true) + ' · ' : '') + L('then the device voice', 'lalu suara perangkat'), null, L('parts', 'bagian'));
    if (q.office) meter(panel, L(`Conversions (per ${hours} hours)`, `Konversi (per ${hours} jam)`), q.office.used, q.office.limit, q.office.limit == null ? '' : refill(q.office));
    if (q.translate) meter(panel, L(`Translation (per ${hours} hours)`, `Terjemahan (per ${hours} jam)`), q.translate.used, q.translate.limit, (q.translate.limit == null ? L('no limit', 'tanpa batas') : refill(q.translate)), null, L('chars', 'karakter'));
    if (!paid && !q.trial) panel.appendChild(el('div', 'u-note', L('Summaries and translation come with Medium and Pro.', 'Ringkasan dan terjemahan tersedia di paket Medium dan Pro.')));
    const more = el('a', 'u-more', paid ? L('Buy credits →', 'Beli kredit →') : L('See plans →', 'Lihat paket →'));
    more.href = paid ? 'account.html#ai-credits' : 'account.html#plansSection';
    panel.appendChild(more);
  }

  function member(box, user) {
    const name = user.name || String(user.email || '').split('@')[0] || 'Member';
    const paid = user.plan && user.plan !== 'basic';
    const row = el('button', 'side-acct-row'); row.type = 'button';
    row.setAttribute('aria-haspopup', 'menu'); row.setAttribute('aria-expanded', 'false');
    const av = el('span', 'side-acct-av', name.trim().charAt(0) || '?'); av.setAttribute('aria-hidden', 'true');
    const who = el('span', 'side-acct-who');
    const plan = el('span', 'side-acct-plan', L('Plan: ', 'Paket ') + (user.planName || (paid ? user.plan : 'Basic')));
    who.append(el('span', 'side-acct-name', name), plan);
    // the plan's credits next to its name (owner, 2 Dec 2026): what is left of the month out of the whole, "Paket Pro · 74.050 / 75.000"
    const planBase = plan.textContent;
    async function paintPlanCredit() {
      if (!plan.isConnected) return;
      let u = null;
      try { const r = await fetch('/api/auth/usage', {cache: 'no-store', credentials: 'same-origin'}); if (r.ok) u = await r.json(); } catch (e) {}
      const q = (u && u.limited && u.quotas) || {};
      const m = q.ai && q.ai.month, w = m || (q.ai && q.ai.week) || q.trial;
      if (!w || !w.limit) { plan.textContent = planBase; plan.removeAttribute('title'); return; }
      const extra = (q.ai && q.ai.credits) || 0, left = Math.max(0, w.limit - w.used);
      plan.textContent = planBase + ' · ' + num(left) + ' / ' + num(w.limit);
      plan.title = (m ? L('Credits left this month out of the credits of your plan per month', 'Sisa kredit bulan ini dari total kredit paket per bulan')
        : q.trial && !q.ai ? L('Free trial credits left', 'Sisa kredit coba gratis') : L('Credits left this week', 'Sisa kredit minggu ini'))
        + (extra ? ' · ' + L(`${num(extra)} extra credits`, `${num(extra)} kredit tambahan`) : '')
        + (w.resetAt ? ' · ' + L('refills ', 'terisi lagi ') + when(w.resetAt, true) : '');
    }
    setTimeout(paintPlanCredit, 400);      // once the row is in the page
    document.addEventListener('mf-usage', paintPlanCredit);
    setInterval(paintPlanCredit, 60000);
    row.append(av, who, el('span', 'side-acct-dots', '⋯'));
    row.title = user.email || name;

    const menu = el('div', 'side-acct-menu'); menu.setAttribute('role', 'menu'); menu.hidden = true;
    const mail = el('div', 'side-acct-mail'); mail.append(el('span', 'ic', '👤'), el('span', '', user.email || name));
    const item = (icon, label, href, cls, end) => {
      const a = el('a', cls || ''); a.href = href; a.setAttribute('role', 'menuitem');
      a.append(el('span', 'ic', icon), el('span', '', label)); if (end) a.appendChild(el('span', 'end', end));
      return a;
    };
    const lang = el('button'); lang.type = 'button'; lang.setAttribute('role', 'menuitem');
    const paintLang = () => {
      lang.replaceChildren(el('span', 'ic', '🌐'), el('span', '', L('Language', 'Bahasa')), el('span', 'end', /^en/i.test(document.documentElement.lang || '') ? 'English' : 'Indonesia'));
    };
    paintLang();
    lang.addEventListener('click', () => {
      if (window.I18N && I18N.set) I18N.set(/^en/i.test(document.documentElement.lang || '') ? 'id' : 'en');   // 'langchange' redraws this
    });
    // 📊 Penggunaan: what is used of the member's allowances (/api/auth/usage), fetched when opened
    const use = el('button'); use.type = 'button'; use.setAttribute('role', 'menuitem'); use.setAttribute('aria-expanded', 'false');
    const caret = el('span', 'end', '▾');
    use.append(el('span', 'ic', '📊'), el('span', '', L('Usage', 'Penggunaan')), caret);
    const panel = el('div', 'side-acct-usage'); panel.hidden = true;
    use.addEventListener('click', e => {
      e.stopPropagation();
      panel.hidden = !panel.hidden; use.setAttribute('aria-expanded', String(!panel.hidden)); caret.textContent = panel.hidden ? '▾' : '▴';
      if (!panel.hidden) usage(panel, paid);
    });
    // live (owner, 2 Dec 2026): after any AI use, and every 20 s while the panel is open, so the percentages are never stale
    const live = () => { if (!panel.isConnected) return; if (!panel.hidden) usage(panel, paid, true); };
    document.addEventListener('mf-usage', live);
    setInterval(live, 20000);
    const out = el('button', 'out'); out.type = 'button'; out.setAttribute('role', 'menuitem');
    out.append(el('span', 'ic', '↪'), el('span', '', L('Log out', 'Keluar')));
    out.addEventListener('click', () => {
      out.disabled = true;
      const done = () => {
        try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
        location.href = '/';
      };
      (window.MFAuth ? MFAuth.api('POST', '/api/auth/logout', {}) : Promise.resolve()).catch(() => {}).then(done);
    });
    menu.append(mail);
    if (!paid) menu.appendChild(item('⭐', L('Upgrade plan', 'Upgrade paket'), 'account.html#plansSection', 'up'));
    menu.append(item('⚙️', L('Account settings', 'Pengaturan akun'), 'account.html'),
      item('💳', L('Plan & billing', 'Paket & tagihan'), 'account.html#plansSection', '', user.planName || ''),
      item('🪙', L('Buy credits', 'Beli kredit'), paid ? 'account.html#ai-credits' : 'account.html#plansSection'),
      use, panel,
      item('📚', L('My Library', 'Perpustakaan Saya'), 'library.html'),
      lang, item('❓', L('Help & tutorials', 'Bantuan & tutorial'), '/artikel'), el('hr'), out);

    const open = show => {
      menu.hidden = !show; row.setAttribute('aria-expanded', String(show));
      if (show) { const first = menu.querySelector('a,button'); if (first) first.focus(); }
    };
    row.addEventListener('click', e => { e.stopPropagation(); open(menu.hidden); });
    document.addEventListener('click', e => { if (!box.contains(e.target)) open(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { open(false); row.focus(); } });
    box.append(menu, row);
  }

  function mount() {
    const sides = document.querySelectorAll('#fb-aside, .cl-side, aside.side.sources, .ae-sidebar, #pe-thumbs, .ss-side');
    if (!sides.length || !window.MFAuth) return;
    style();
    MFAuth.me().then(data => {
      if (!data || data.offline) return;                // a local copy without accounts: nothing to show
      const boxes = [];
      const fill = box => { box.replaceChildren(); if (data.user) member(box, data.user); else guest(box); };
      sides.forEach(side => {
        if (side.querySelector('.side-acct') || (side.id === 'pe-thumbs' && document.querySelector('.pe-acct'))) return;
        const box = el('div', 'side-acct');
        fill(box); boxes.push(box);
        // the PDF editor redraws its page list (replaceChildren): its menu is pinned under that column instead
        if (side.id === 'pe-thumbs') { box.classList.add('pe-acct'); document.body.appendChild(box); } else side.appendChild(box);
      });
      document.addEventListener('langchange', () => boxes.forEach(fill));      // labels follow ID | EN
    });
  }
  window.MFSideAccount = {mount};
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
