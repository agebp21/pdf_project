// Barengan in Buat Buku (owner, 10 Dec 2026): two people work on one team book, so their work is joined chapter by chapter.
// merge(base, mine, theirs): base is the copy both started from, mine is this browser's, theirs is the newer one on the server.
// Whatever only one side touched is taken from that side. When both changed the same thing the server's one stays and it is
// named in `conflicts`; the caller then keeps this browser's book as a copy, so nothing is thrown away.
(function (root) {
  const LABEL = '(?:Bab|Chapter|Bagian|Section)';
  const SUB_NUM = /^(#{3,4} )\d+(?=\.\d)/gm;                 // "### 2.1 …": the first number is the chapter's
  const norm = s => String(s ?? '').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').trim();
  const keyOf = t => String(t || '').trim().toLowerCase();
  const escRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const sameText = (a, b) => norm(a) === norm(b);
  // a chapter's text, whatever number it stands under now; null = its heading is not in the text yet
  const sameBody = (a, b) => (a === null) === (b === null) && norm(a).replace(SUB_NUM, '$1') === norm(b).replace(SUB_NUM, '$1');
  const sameHead = (a, b) => norm(String(a).replace(/^•.*$/gm, '')) === norm(String(b).replace(/^•.*$/gm, ''));      // the contents list is rebuilt

  function split(d) {
    const text = String(d.text || ''), titles = d.bookChapters || [];
    let from = 0;
    const found = titles.map((title, i) => {
      const re = new RegExp(`(^|\\n)(${LABEL}) ${i + 1}[ \\t]*\\n${escRe(title)}[ \\t]*(?=\\n|$)`, 'g');
      re.lastIndex = Math.max(0, from - 1);
      const m = re.exec(text);
      if (!m) return null;
      from = re.lastIndex;
      return {start: m.index + m[1].length, bodyAt: re.lastIndex, label: m[2]};
    });
    const marks = found.filter(Boolean);
    let tailAt = text.length;
    if (marks.length) {
      const last = marks[marks.length - 1].bodyAt, hit = text.slice(last).search(/\n(?:Daftar Pustaka|References)[ \t]*\n/);
      if (hit >= 0) tailAt = last + hit + 1;
    }
    const parts = titles.map((title, i) => {
      const f = found[i], next = f && found.slice(i + 1).find(Boolean);
      return {title, label: f ? f.label : '', info: d.chapterInfo?.[keyOf(title)] ?? null, lit: d.chapterLit?.[keyOf(title)] ?? null,
        body: f ? text.slice(f.bodyAt, next ? next.start : tailAt).replace(/^\n+|\s+$/g, '') : null};
    });
    return {head: marks.length ? text.slice(0, marks[0].start) : text, tail: text.slice(tailAt), parts};
  }

  // which chapter of the shared copy each chapter of one side is (-1 = new): by title, else a rename in the same place
  function match(base, side) {
    const used = new Set(), map = side.map(() => -1);
    side.forEach((p, j) => {
      const b = base.findIndex((q, k) => !used.has(k) && keyOf(q.title) === keyOf(p.title));
      if (b >= 0) { map[j] = b; used.add(b); }
    });
    if (side.length === base.length) side.forEach((p, j) => { if (map[j] < 0 && !used.has(j)) { map[j] = j; used.add(j); } });
    return map;
  }

  function merge(base, mine, theirs) {
    if (same(mine, base)) return {draft: theirs, conflicts: []};
    if (same(theirs, base)) return {draft: mine, conflicts: []};
    const conflicts = new Set();
    const pick = (b, m, t, what, eq = same) => eq(m, b) ? t : eq(t, b) || eq(m, t) ? m : (conflicts.add(what), t);
    const B = split(base), M = split(mine), T = split(theirs);
    const mineMap = match(B.parts, M.parts), theirMap = match(B.parts, T.parts);
    const moved = map => map.length !== B.parts.length || map.some((b, j) => b !== j);
    const byBase = (side, map) => new Map(map.map((b, j) => [b, side.parts[j]]).filter(([b]) => b >= 0));
    const mineAt = byBase(M, mineMap), theirAt = byBase(T, theirMap);
    const changed = (p, b) => !sameBody(p.body, b.body) || p.title !== b.title || !same(p.info, b.info) || !same(p.lit, b.lit);

    // the order comes from the side that added, removed or moved chapters; when both did, theirs, with mine's new ones put in
    const mineLeads = moved(mineMap) && !moved(theirMap);
    const [lead, leadMap, other, otherMap, otherAt] = mineLeads
      ? [M, mineMap, T, theirMap, theirAt] : [T, theirMap, M, mineMap, mineAt];
    const order = [];
    lead.parts.forEach((p, j) => {
      const b = leadMap[j];
      // removed on the other side: gone, unless this side had worked on it
      if (b >= 0 && !otherAt.has(b)) { if (!changed(p, B.parts[b])) return; conflicts.add(p.title); }
      order.push({b, own: p});
    });
    B.parts.forEach((q, b) => {      // removed by the leading side, but the other one had worked on it: it stays
      if (!leadMap.includes(b) && otherAt.has(b) && changed(otherAt.get(b), q)) { conflicts.add(q.title); order.splice(Math.min(b, order.length), 0, {b, own: otherAt.get(b)}); }
    });
    other.parts.forEach((p, j) => { if (otherMap[j] < 0) order.splice(Math.min(j, order.length), 0, {b: -1, own: p}); });
    if (moved(mineMap) && moved(theirMap)) {
      const seq = (map, keep) => map.filter(b => b >= 0 && keep.has(b)).join();
      if (seq(mineMap, theirAt) !== seq(theirMap, mineAt)) conflicts.add('urutan bab');
    }

    const label = [...T.parts, ...M.parts, ...B.parts].find(p => p.label)?.label || 'Bab';
    const parts = order.map(({b, own}) => {
      if (b < 0) return own;
      const was = B.parts[b], m = mineAt.get(b) ?? own, t = theirAt.get(b) ?? own;
      const what = t.title;
      return {label: own.label || was.label, title: pick(was.title, m.title, t.title, what), body: pick(was.body, m.body, t.body, what, sameBody),
        info: pick(was.info, m.info, t.info, what), lit: pick(was.lit, m.lit, t.lit, what)};
    });

    const out = {};
    for (const k of new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)])) {
      if (['text', 'bookChapters', 'chapterInfo', 'chapterLit'].includes(k)) continue;
      const b = base[k], m = mine[k], t = theirs[k];
      // reading sources added on both sides are all kept
      if (k === 'refs' && [b, m, t].every(Array.isArray) && !same(m, b) && !same(t, b)) {
        const had = new Set(b.map(x => x.id)), mineIds = new Set(m.map(x => x.id)), theirIds = new Set(t.map(x => x.id));
        out[k] = [...t.filter(x => !had.has(x.id) || mineIds.has(x.id)), ...m.filter(x => !had.has(x.id) && !theirIds.has(x.id))];
        continue;
      }
      out[k] = pick(b, m, t, k);
    }
    const head = pick(B.head, M.head, T.head, 'bagian depan', sameHead);
    const tail = sameText(M.tail, B.tail) ? T.tail : sameText(T.tail, B.tail) ? M.tail : T.tail;      // the references are rebuilt too
    const blocks = [head.trim()];
    parts.forEach((p, i) => {
      if (p.body === null) return;
      blocks.push(`${p.label || label} ${i + 1}\n${p.title}`, p.body.replace(SUB_NUM, `$1${i + 1}`));
    });
    blocks.push(tail.trim());
    out.text = blocks.filter(Boolean).join('\n\n') + '\n\n';
    out.bookChapters = parts.map(p => p.title);
    for (const [field, from] of [['chapterInfo', 'info'], ['chapterLit', 'lit']]) {
      out[field] = Object.fromEntries(parts.filter(p => p[from] !== null).map(p => [keyOf(p.title), p[from]]));
    }
    return {draft: out, conflicts: [...conflicts]};
  }

  root.TeamMerge = {merge, split};
})(typeof window === 'undefined' ? globalThis : window);
