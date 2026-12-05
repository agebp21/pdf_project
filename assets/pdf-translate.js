/* Translate a whole book "in place": every page keeps its background,
 * pictures, colours and layout; only the text is swapped for a translation.
 *
 * Per page (assets/pdf-layout.js): the page without its text + the text runs
 * (lines with position, size, font, colour). Lines are grouped into
 * paragraph blocks (headings, bullet items, "Label:" lines, table cells and
 * centred lines kept apart), blocks of several pages are translated together
 * (fewer AI calls, consistent terms), and each translation is drawn back into
 * its block — wrapped, growing into empty room, shrunk a little if needed.
 *
 *   PdfTranslate.book(pdf, {target, translate, maxPx, pages?, onProgress, onPage(index, blob, said, words), isCancelled})
 *   (words: {lines: PdfWords lines of the drawn text, text: their strings, ratio: page width / height})
 *     → Promise<{index: Blob (JPEG)}>   (pages without text are left out)
 *   translate(blocks {key: text}, target) → Promise<{key: translation}>
 */
(function (root) {
  'use strict';

  var BULLET = /^\s*(?:[•●▪◦■□▫▸►✓–—*-]|[-]|\d{1,2} ?[.)])\s+/;   // OCR writes '3 .'
  var FAMILY = {'Arial': 'Arial, Helvetica, sans-serif', 'Times New Roman': '"Times New Roman", Times, serif',
    'Courier New': '"Courier New", monospace', 'Calibri': 'Calibri, Carlito, Arial, sans-serif',
    'Cambria': 'Cambria, Caladea, Georgia, serif', 'Open Sans': '"Open Sans", Arial, sans-serif'};
  var BATCH_BLOCKS = 40, BATCH_CHARS = 9000;
  // Chinese and Japanese break between characters (they have no spaces; Korean does);
  // Arabic reads right to left. Set per book from the target language.
  var rtl = false;

  // (owner, 5 Dec 2026: "masih ada yang ketimpa") A footnote number in the middle of a line (smaller type, barely
  // raised) splits it in PdfLayout into the words before and after it, on one baseline; translated, the first part ran
  // into the second. Such parts are one line again: smaller type between them joins in when it has letters (small caps),
  // a bare number or sign (the footnote mark) is left out, as marks were before.
  function rejoin(lines, patches) {
    var LETTER = /[A-Za-zÀ-ɏЀ-ӿ]/;
    var used = [], out = [], mixed = 0;
    // rows first (baselines close, chained), then left to right in each: a line's leftmost piece takes the rest
    var byBase = lines.slice().sort(function (a, b) { return a.baseline - b.baseline; }), rowOf = new Map(), row = 0;
    byBase.forEach(function (l, i) {
      if (i && l.baseline - byBase[i - 1].baseline >= Math.min(l.size, byBase[i - 1].size) * 0.3) row++;
      rowOf.set(l, row);
    });
    var list = byBase.sort(function (a, b) { return rowOf.get(a) - rowOf.get(b) || a.x - b.x; });
    list.forEach(function (line) {
      if (used.indexOf(line) >= 0) return;
      used.push(line);
      var host = Object.assign({}, line, {parts: (line.parts || []).slice()});
      var letters = function (l) { return (l.text.match(/[A-Za-zÀ-ɏЀ-ӿ]/g) || []).length; }, most = letters(line);
      var small = line.size, big = line.size;                  // the sizes in the line so far
      for (var again = true; again;) {
        again = false;
        for (var i = 0; i < list.length; i++) {
          var next = list[i];
          if (next === line || used.indexOf(next) >= 0) continue;
          // (owner, 5 Dec 2026: OCR'd books, "Fd570178" fonts) the OCR sizes each word on its own (8.8, 13.7, 10.3 pt in one
          // line): words that close on one baseline are one line whatever their size
          var sameSize = Math.abs(next.size - host.size) <= Math.max(0.6, host.size * 0.12);
          if (!sameSize && !(next.size > small * 0.55 && next.size < big * 1.8 && LETTER.test(next.text))) continue;
          if (Math.abs(next.baseline - host.baseline) >= Math.min(next.size, host.size) * 0.3) continue;
          var end = host.x + host.w, gap = next.x - end, room = Math.max(host.size, next.size);   // a word space in the bigger type
          // a word the OCR could not read stays a picture between two pieces of the line: they are still one line
          var bridged = gap > 0 && gap < room * 12 && LETTER.test(next.text) && (patches || []).some(function (p) {
            return Math.min(p.y + p.h, host.y + host.h) - Math.max(p.y, host.y) > Math.min(host.h, next.h) * 0.3 &&
              p.x <= end + room * 0.8 && p.x + p.w >= next.x - room * 0.8;
          });
          if (gap < -Math.min(next.size, host.size) * 0.5) continue;
          var between = list.filter(function (o) {
            // (a raised mark may already have been met on its own: it still sits between them)
            return o !== line && o !== next && o.size < host.size * 0.85 && o.x >= end - 1 && o.x + o.w <= next.x + 1 &&
              Math.abs((o.y + o.h / 2) - (host.y + host.h / 2)) < host.size;
          });
          var marks = between.reduce(function (s, o) { return s + o.w; }, 0);
          if (!bridged && !sameSize && gap > room * 0.8 + marks) continue;   // ("o is a work of art-d = df": the "=" is a mark)
          if (!bridged && (gap > room * 1.2 + marks || (!between.length && gap > room * 0.6))) continue;
          // a smudge the OCR read as "\\" or "-" (no letter, no digit, another size) does not start the line: the words do
          if (!sameSize && !LETTER.test(host.text) && !/[0-9•●▪◦■□▫▸►✓]/.test(host.text)) {
            host = Object.assign({}, next, {parts: (next.parts || []).slice()});
            most = letters(next); small = big = next.size;
            used.push(next); between.forEach(function (o) { used.push(o); });
            again = true;
            break;
          }
          var words = between.filter(function (o) { return LETTER.test(o.text); }).map(function (o) { return o.text; });
          var join = ' ' + (words.length ? words.join(' ') + ' ' : '');
          host.text = host.text + join + next.text;
          (next.parts && next.parts.length ? next.parts : [{text: next.text, bold: next.bold, italic: next.italic, color: next.color, font: next.font}])
            .forEach(function (p, n) { host.parts.push(Object.assign({}, p, {text: (n ? '' : join) + p.text})); });
          if (sameSize) { var bottom = Math.max(host.y + host.h, next.y + next.h); host.y = Math.min(host.y, next.y); host.h = bottom - host.y; }
          else if (letters(next) > most) { most = letters(next); host.size = next.size; host.y = next.y; host.h = next.h; host.baseline = next.baseline; }
          if (!sameSize) mixed++;
          host.w = Math.max(end, next.x + next.w) - host.x;
          small = Math.min(small, next.size); big = Math.max(big, next.size);
          host.bold = host.bold && next.bold; host.italic = host.italic && next.italic;
          used.push(next); between.forEach(function (o) { used.push(o); });
          again = true;
          break;
        }
      }
      out.push(host);
    });
    out.mixed = mixed;   // pieces of one line in different sizes: an OCR page
    return out;
  }

  // Lines (merged runs from PdfLayout) → paragraph blocks.
  function blocks(lines, pageWidth, patches) {
    var sizesSeen = {};
    lines.forEach(function (l) { if (/[A-Za-zÀ-ɏ]{2}/.test(l.text)) sizesSeen[Math.round(l.size * 2)] = 1; });
    var noisy = Object.keys(sizesSeen).length >= 5;          // OCR: every word its own size
    var joined = rejoin(lines, patches), jitter = noisy || joined.mixed > 0;
    var sorted = joined.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    // Table rows: a short cell with its value close beside it on the same
    // baseline ("Opening | : Ambient…"). Rows are never joined. Columns of a
    // magazine page also share baselines, but their lines are as wide as the
    // column and a gutter apart, so they still join into paragraphs.
    var widths = sorted.filter(function (l) { return l.text.length > 30; }).map(function (l) { return l.w; }).sort(function (a, b) { return a - b; });
    var typical = widths.length ? widths[Math.floor(widths.length / 2)] : (pageWidth || 600) * 0.4;
    var short = function (l) { return l.w < Math.min((pageWidth || 600) * 0.25, typical * 0.6); };
    var sizes = sorted.filter(function (l) { return l.text.length > 30; }).map(function (l) { return l.size; }).sort(function (a, b) { return a - b; });
    var bodySize = sizes.length ? sizes[Math.floor(sizes.length / 2)] : 0;
    // (owner, 5 Dec 2026: "ukurannya tetep sama") On an OCR page the sizes lie (13.7 among 10.3 in one paragraph); the
    // line spacing does not. A line set at the body's own line pitch from the line above or below it is body text and
    // takes the body size; headings (room around them) and footnotes (a tighter pitch) keep theirs.
    if (jitter && bodySize) {
      var lettered = sorted.filter(function (l) { return /[A-Za-zÀ-ɏ]{3}/.test(l.text); });
      var nextTo = function (l, dir) {
        var best = null;
        lettered.forEach(function (o) {
          var d = (o.baseline - l.baseline) * dir;
          if (o === l || d <= l.size * 0.3 || Math.min(o.x + o.w, l.x + l.w) - Math.max(o.x, l.x) <= 0) return;
          if (!best || d < best.d) best = {d: d};
        });
        return best ? best.d : 0;
      };
      var steps = lettered.map(function (l) { return nextTo(l, 1); }).filter(function (d) { return d > 0 && d < bodySize * 2.2; }).sort(function (a, b) { return a - b; });
      var pitch = steps.length >= 3 ? steps[Math.floor(steps.length / 2)] : 0;
      if (pitch) lettered.forEach(function (l) {
        if (l.size === bodySize || l.size < bodySize * 0.7 || l.size > bodySize * 1.45) return;
        var onBody = [nextTo(l, -1), nextTo(l, 1)].some(function (d) { return d && Math.abs(d - pitch) < pitch * 0.12; });
        if (!onBody) return;
        var f = bodySize / l.size;
        l.y = l.baseline - (l.baseline - l.y) * f; l.h *= f; l.size = bodySize;
      });
    }
    // A line in a right-aligned stack (a photo caption) is no table cell.
    var stacked = function (l) {
      return sorted.some(function (o) {
        var gap = o.y > l.y ? o.y - (l.y + l.h) : l.y - (o.y + o.h);
        return o !== l && Math.abs((o.x + o.w) - (l.x + l.w)) < l.size * 0.6 && Math.abs(o.x - l.x) > l.size * 1.5 && gap > -l.size * 0.4 && gap < l.size * 0.9;
      });
    };
    sorted.forEach(function (line) {
      line.row = !stacked(line) && sorted.some(function (o) {
        if (o === line || Math.abs(o.baseline - line.baseline) >= line.size * 0.35) return false;
        var left = o.x < line.x ? o : line, right = left === o ? line : o;
        // ...same type size, and close (a caption beside a box of tips is no row).
        return short(left) && right.x - (left.x + left.w) < line.size * 4 && Math.abs(o.size - line.size) <= Math.max(0.6, line.size * 0.12);
      });
    });
    var out = [];
    sorted.forEach(function (line) {
      var bullet = BULLET.test(line.text);
      var startsBold = !!(line.parts && line.parts[0] && line.parts[0].bold && !line.bold);   // "Label: text"
      var fits = out.filter(function (b) {
        var last = b.lines[b.lines.length - 1];
        var gap = line.y - (last.y + last.h);
        var sameSize = Math.abs(last.size - line.size) <= Math.max(0.6, last.size * (jitter ? 0.25 : 0.15));
        // a line set at the paragraph's own line pitch is part of it, though the OCR sized it 13.9 among 12 (a heading has room above)
        var pitch = b.lines.length > 1 ? (last.baseline - b.lines[0].baseline) / (b.lines.length - 1) : 0;
        if (!sameSize && pitch > 0 && Math.abs(line.baseline - last.baseline - pitch) < pitch * 0.12 && Math.abs(last.size - line.size) <= last.size * 0.25) sameSize = true;
        var overlap = Math.min(b.x + b.w, line.x + line.w) - Math.max(b.x, line.x);
        // (owner, 5 Dec 2026: translated books piled up) a paragraph's lines after its first share the left edge of its
        // second line (contX), not the first line's: an indented first line no longer splits the paragraph, and once
        // that edge is known a line starting off it (the indent of the next paragraph, the next hanging reference) starts anew
        var leftAligned = b.contX != null ? Math.abs(line.x - b.contX) < line.size * 0.5 : Math.abs(line.x - b.textX) < line.size * 1.2;
        // the line after an indented first line starts further left and ends where it ends (justified text)
        var afterIndent = b.lines.length === 1 && !b.bullet && line.x < last.x - line.size * 0.3 && last.x - line.x <= line.size * 3.5 &&
          Math.abs((line.x + line.w) - (last.x + last.w)) < line.size * 1.5;
        // centred lines share a centre but not their right edge (justified lines with an indent share both: not centred)
        var centred = Math.abs((line.x + line.w / 2) - (last.x + last.w / 2)) < line.size * 0.8 && Math.abs((line.x + line.w) - (last.x + last.w)) > line.size * 0.3;
        var rightAligned = Math.abs((line.x + line.w) - (last.x + last.w)) < line.size * 0.6 && line.text.length < 60;
        // A line that ended early or with ":" was broken on purpose; a bold "Label:" starts anew.
        // (Right-aligned captions are ragged on the left: a short line there is normal. A full line ending in ":",
        // like "(Ithaca, N.Y.:" in a reference, just goes on.)
        var colonBreak = /:$/.test(last.text) && last.x + last.w < line.x + line.w - line.size * 1.5;
        var brokeOnPurpose = colonBreak || (startsBold && /[.:;]$/.test(last.text)) || (last.w < line.w * 0.6 && !(rightAligned && !leftAligned) && !afterIndent);
        return !bullet && !line.row && !last.row && sameSize && gap > -line.size * 0.4 && gap < line.size * 0.9 &&
          overlap > 0 && (leftAligned || afterIndent || centred || rightAligned) && !brokeOnPurpose;
      });
      var b = fits[fits.length - 1];
      if (b) {
        b.lines.push(line);
        b.contX = b.contX == null ? line.x : Math.min(b.contX, line.x);
        var right = Math.max(b.x + b.w, line.x + line.w);
        b.x = Math.min(b.x, line.x); b.w = right - b.x;
      } else {
        var mark = bullet ? (BULLET.exec(line.text) || [''])[0] : '';
        out.push({lines: [line], x: line.x, w: line.w, textX: bullet ? line.x + line.size * 1.2 : line.x, bullet: mark.trim()});
      }
    });
    out.forEach(function (b) {
      var first = b.lines[0], last = b.lines[b.lines.length - 1];
      b.y = first.y; b.h = last.y + last.h - first.y;
      b.size = first.size; b.color = first.color; b.font = first.font; b.bold = first.bold; b.italic = first.italic;
      b.step = b.lines.length > 1 ? (last.baseline - first.baseline) / (b.lines.length - 1) : first.size * 1.25;
      b.ascent = first.baseline - first.y;
      b.text = b.lines.map(function (l, i) { return i === 0 && b.bullet ? l.text.replace(BULLET, '') : l.text; })
        .reduce(function (all, t) { return /[A-Za-z]-$/.test(all) ? all.slice(0, -1) + t : (all ? all + ' ' : '') + t; }, '')
        .replace(/[�Ƞ-ȳ]/g, '').trim();   // glyphs the PDF gives no letter for (OCR fonts): nothing to translate
      var p0 = first.parts && first.parts[0];
      b.label = !!(p0 && p0.bold && !first.bold && /:\s*$/.test(p0.text + (first.parts[1] ? first.parts[1].text.slice(0, 1) : '')));
      var centres = b.lines.map(function (l) { return l.x + l.w / 2; }), lefts = b.lines.map(function (l) { return l.x; }), rights = b.lines.map(function (l) { return l.x + l.w; });
      var spread = function (v) { return Math.max.apply(null, v) - Math.min.apply(null, v); };
      // Centred: lines sharing a centre but neither a left nor a right edge
      // (justified text with an indented first line shares both centre and
      // right edge: not centred), or short lines whose centre is the page's
      // middle (a title, one line or a few).
      var shared = spread(centres) < b.size * 0.8;
      // A page-middle line is a title only when it looks like one (bigger than
      // the body text, or short) — the middle column of a magazine is not.
      var middle = pageWidth && b.x > pageWidth * 0.15 && Math.abs(centres[0] - pageWidth / 2) < pageWidth * 0.04 &&
        (!bodySize || b.size > bodySize * 1.15 || b.text.length < 30);
      var minLeft = Math.min.apply(null, lefts), moved = lefts.filter(function (x) { return x > minLeft + b.size * 0.4; }).length;
      // Several lines must start further in (ragged left): one indented first line is a paragraph.
      b.center = !b.bullet && ((b.lines.length > 1 && shared && moved >= 2 && moved >= b.lines.length * 0.4 && spread(rights) > b.size * 0.4) || (shared && middle));
      // Right-aligned (photo captions): a shared right edge, ragged left.
      b.right = !b.bullet && !b.center && b.lines.length > 1 && spread(rights) < b.size * 0.5 && spread(lefts) > b.size * 1.5;
      b.indent = 0;
      if (!b.bullet && !b.center && !b.right && b.lines.length > 1) {
        var restLeft = Math.min.apply(null, lefts.slice(1));
        if (first.x - restLeft > b.size * 0.5 && first.x - restLeft < b.size * 4) { b.indent = first.x - restLeft; b.textX = restLeft; }
        // a hanging indent (a definition, a reference): the first line further left, the rest in line under it
        else if (restLeft - first.x > b.size * 0.5 && restLeft - first.x < b.size * 4 && spread(lefts.slice(1)) < b.size * 0.5) { b.indent = first.x - restLeft; b.textX = restLeft; }
      }
      // OCR size jitter: a body paragraph a little off the body size (13.7 among 12) is drawn at the body size.
      // Lines of one paragraph in different sizes are OCR too: a digital paragraph keeps one size.
      var mixed = b.lines.some(function (l) { return Math.abs(l.size - first.size) > 0.3; });
      if ((jitter || mixed) && bodySize && !b.center && !b.right && !b.bold && (b.lines.length > 1 || b.text.length > 60) && b.size > bodySize * 0.85 && b.size < bodySize * 1.2) b.size = bodySize;
    });
    // A drop cap (one big letter beside the start of a paragraph) goes back
    // into its paragraph: "D" + "o you remember…" is translated as one text.
    out.forEach(function (cap) {
      if (cap.lines.length !== 1 || !/^[A-Za-zÀ-ɏ]$/.test(cap.text)) return;
      var para = out.filter(function (b) {
        var x = b.lines[0].x;                                    // its first line sits beside the letter
        return b !== cap && b.size < cap.size * 0.6 && x >= cap.x + cap.w - b.size && x - (cap.x + cap.w) < cap.size * 1.5 &&
          b.y < cap.y + cap.h && b.y + b.h > cap.y;
      }).sort(function (a, b) { return a.y - b.y; })[0];
      if (!para || !/^[a-z]/.test(para.text)) return;
      para.text = cap.text + para.text; cap.text = '';
    });
    return out.filter(function (b) { return /[A-Za-zÀ-ɏ]{2}/.test(b.text); });
  }

  // How far each block may grow: down to the next block in its columns, right
  // to the next block beside it (one-line blocks) or near the page edge.
  function rooms(list, pageWidth, pageHeight) {
    list.forEach(function (b) {
      var below = list.filter(function (o) { return o !== b && o.y >= b.y + b.h - 0.5 && Math.min(o.x + o.w, b.x + b.w) - Math.max(o.x, b.x) > 0; });
      var next = below.length ? Math.min.apply(null, below.map(function (o) { return o.y; })) : pageHeight - 20;
      b.roomBottom = Math.max(b.y + b.h, next - b.size * 0.3);
      // Anything to the right in the band the text could grow into (its own
      // lines down to the room below) stops it: no running into the next column.
      var bottom = Math.max(b.y + b.h, b.roomBottom);
      var beside = list.filter(function (o) { return o !== b && o.x >= b.x + b.w - 0.5 && o.y < bottom && o.y + o.h > b.y - b.size * 0.5; });
      var edge = beside.length ? Math.min.apply(null, beside.map(function (o) { return o.x; })) - b.size : pageWidth * 0.96;
      b.roomRight = Math.max(b.x + b.w, Math.min(edge, b.x + b.w * 1.6 + b.size * 4));
      var left = list.filter(function (o) { return o !== b && o.x + o.w <= b.x + 0.5 && o.y < bottom && o.y + o.h > b.y - b.size * 0.5; });
      b.roomLeft = Math.min(b.x, left.length ? Math.max.apply(null, left.map(function (o) { return o.x + o.w; })) + b.size : pageWidth * 0.04);
    });
  }

  function fontOf(b, px, bold) {
    return (b.italic ? 'italic ' : '') + (bold || b.bold ? 'bold ' : '') + px + 'px ' + (FAMILY[b.font] || '"' + b.font + '", Arial, sans-serif');
  }
  // The pieces a row may break between: words (joined back with the space they had),
  // and each Chinese / Japanese character with the punctuation after it (joined with nothing).
  var PIECE = /(\s+)|([\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff][\u3001\u3002\uff0c\uff0e\uff01\uff1f\uff1a\uff1b\u300d\u300f\uff09]*)|([^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]+)/g;
  function pieces(text) {
    var out = [], m, space = false;
    PIECE.lastIndex = 0;
    while ((m = PIECE.exec(text))) {
      if (m[1]) { space = true; continue; }
      out.push({text: m[2] || m[3], glue: out.length && space ? ' ' : ''});
      space = false;
    }
    return out;
  }
  function wrap(ctx, text, width, cut, firstWidth) {
    var rows = [], row = '';
    var room = function () { return rows.length ? width : (firstWidth == null ? width : firstWidth); };
    pieces(text).forEach(function (piece) {
      var word = piece.text;
      var next = row ? row + piece.glue + word : word;
      if (!row || ctx.measureText(next).width <= room()) row = next;
      else { rows.push(row); row = word; }
      // A word wider than the column (a long URL) is cut so it stays inside.
      while (cut && ctx.measureText(row).width > room() && row.length > 1 && row.indexOf(' ') < 0) {
        var at = row.length - 1;
        while (at > 1 && ctx.measureText(row.slice(0, at)).width > room()) at--;
        rows.push(row.slice(0, at)); row = row.slice(at);
      }
    });
    if (row) rows.push(row);
    return rows;
  }

  // (owner, 5 Dec 2026: scanned books came out "berantakan", with yellow marks) On a scanned page the printed text is in
  // the picture: under OCR text that is never painted, and in words the OCR left as picture (ClearScan), with a reader's
  // highlighter over it. Each block's box is painted over with the paper colour around it before the translation is
  // drawn. Only where the box is mostly that colour (paper with print on it), so text over a photo keeps its photo.
  // (owner, 5 Dec 2026: "bisa dibuat clean semua walaupun catatan kaki") A reader's highlighter (ClearScan keeps it as
  // yellow shapes, a scan in its picture) is cleaned off every block it lies on, footnotes too, down to the page's paper.
  function clean(ctx, items, k, dirty) {
    var W = ctx.canvas.width, H = ctx.canvas.height, data;
    try { data = ctx.getImageData(0, 0, W, H).data; } catch (e) { return; }
    // colours in coarse bins (32 levels a channel); dark pixels (print) all in one bin
    var bin = function (i) { var r = data[i], g = data[i + 1], b = data[i + 2]; return Math.max(r, g, b) < 110 ? -1 : ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5); };
    // a highlighter: light and vivid (yellow 250,205,90; green, pink, blue alike); pale panels and grey paper are not
    var marker = function (r, g, b) { var mx = Math.max(r, g, b); return mx >= 200 && mx - Math.min(r, g, b) >= 70 && 0.299 * r + 0.587 * g + 0.114 * b >= 170; };
    var marked = function (x, y) { var i = (y * W + x) * 4; return marker(data[i], data[i + 1], data[i + 2]); };
    // the page's own paper: its commonest light colour that is no highlighter
    var page = (function () {
      var seen = {}, best = null, s = Math.max(2, Math.round(Math.min(W, H) / 160));
      for (var y = 0; y < H; y += s) for (var x = 0; x < W; x += s) {
        var i = (y * W + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
        if (Math.max(r, g, b) < 150 || marker(r, g, b)) continue;
        var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3), e = seen[key] || (seen[key] = {n: 0, r: 0, g: 0, b: 0});
        e.n++; e.r += r; e.g += g; e.b += b;
        if (!best || e.n > best.n) best = e;
      }
      return best && [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
    })();
    var fills = [];
    items.forEach(function (item) {
      var b = item.block, pad = b.size * 0.4;
      var x0 = Math.max(0, Math.floor((b.x - pad) * k)), x1 = Math.min(W - 1, Math.ceil((b.x + b.w + pad) * k));
      var y0 = Math.max(0, Math.floor((b.y - pad * 0.85) * k)), y1 = Math.min(H - 1, Math.ceil((b.y + b.h + pad * 0.85) * k));
      if (x1 - x0 < 4 || y1 - y0 < 4) return;
      // highlighted: a good share of the box in a highlighter colour, and it hugs the words (a coloured panel in a
      // catalogue leaves room left of its text: that one stays)
      var hits = 0, tries = 0, hs = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 30));
      for (var hy = y0; hy <= y1; hy += hs) for (var hx = x0; hx <= x1; hx += hs) { tries++; if (marked(hx, hy)) hits++; }
      var lit = page && hits >= tries * 0.12 && !b.lines.some(function (l) {
        var px = Math.round((l.x - l.size * 1.1) * k), py = Math.round((l.y + l.h / 2) * k), n = 0;
        if (px < 2) return false;
        for (var d = -2; d <= 2; d++) if (marked(px, Math.max(0, Math.min(H - 1, py + d * Math.max(1, Math.round(l.h * k / 6)))))) n++;
        return n >= 3;
      });
      if (!lit && dirty.indexOf(item) < 0) return;
      // the paper: the commonest colour in a ring just outside the box (the mean of the pixels in that bin)
      var ring = Math.max(3, Math.round(b.size * 0.6 * k)), step = Math.max(1, Math.round(ring / 4)), seen = {}, best = null;
      for (var y = Math.max(0, y0 - ring); y <= Math.min(H - 1, y1 + ring); y += step) {
        for (var x = Math.max(0, x0 - ring); x <= Math.min(W - 1, x1 + ring); x += step) {
          if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { x = x1; continue; }
          var i = (y * W + x) * 4;
          if (bin(i) < 0) continue;
          var key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);   // fine bins: the paper itself
          var e = seen[key] || (seen[key] = {n: 0, r: 0, g: 0, b: 0});
          e.n++; e.r += data[i]; e.g += data[i + 1]; e.b += data[i + 2];
          if (!best || e.n > best.n) best = e;
        }
      }
      if (lit || (best && marker(best.r / best.n, best.g / best.n, best.b / best.n))) best = {n: 99, r: page[0] * 99, g: page[1] * 99, b: page[2] * 99};
      if (!best || best.n < 6) return;
      // inside: paper, print and a highlighter are a few colours; a photo is many
      var inStep = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) / 40)), counts = {}, all = 0;
      for (var yy = y0; yy <= y1; yy += inStep) for (var xx = x0; xx <= x1; xx += inStep) { var kq = bin((yy * W + xx) * 4); counts[kq] = (counts[kq] || 0) + 1; all++; }
      var top = Object.keys(counts).filter(function (q) { return q !== '-1'; }).map(function (q) { return counts[q]; }).sort(function (m, n) { return n - m; });
      var flat = ((counts[-1] || 0) + (top[0] || 0) + (top[1] || 0) + (top[2] || 0)) / all;
      if (flat < 0.8) return;
      var pr = Math.round(best.r / best.n), pg = Math.round(best.g / best.n), pb = Math.round(best.b / best.n);
      // print or a highlighter the OCR box missed (a line's end, a mark's round end) belongs to it: grow sideways while
      // there is some, up to a gap or the block beside
      var ink = function (x) {
        for (var y = y0; y <= y1; y += 2) { var i = (y * W + x) * 4; if (Math.abs(data[i] - pr) + Math.abs(data[i + 1] - pg) + Math.abs(data[i + 2] - pb) > 90) return true; }
        return false;
      };
      var gap = Math.max(3, Math.round(b.size * 0.8 * k));
      var maxR = Math.min(W - 1, Math.round((b.roomRight != null ? b.roomRight : b.x + b.w + b.size) * k)), maxL = Math.max(0, Math.round((b.roomLeft != null ? b.roomLeft : b.x - b.size) * k));
      for (var last = x1, xr = x1 + 1; xr <= maxR && xr - last <= gap; xr++) if (ink(xr)) last = xr;
      x1 = Math.min(W - 1, last + 2);
      for (var first = x0, xl = x0 - 1; xl >= maxL && first - xl <= gap; xl--) if (ink(xl)) first = xl;
      x0 = Math.max(0, first - 2);
      fills.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1, 'rgb(' + pr + ',' + pg + ',' + pb + ')']);
    });
    fills.forEach(function (f) { ctx.fillStyle = f[4]; ctx.fillRect(f[0], f[1], f[2], f[3]); });
  }

  // The translated page: blocks drawn on the text-free background.
  // Returns the canvas and, for reading aloud, what each block now says with
  // the box it fills: said = [[x, y, w, h, text]] in fractions of the page.
  function draw(layout, image, items) {
    var said = [], rowsOut = [], rowText = [];
    var U = function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 10000); };
    var canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    var ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    // a scan: every block; an OCR'd page: the blocks with a word left as picture over them
    var patched = (layout.patches || []).filter(function (p) { return p.w > 1 && p.h > 1; });
    var dirty = layout.scan ? items : items.filter(function (item) {
      var b = item.block;
      return patched.some(function (p) { return p.x < b.x + b.w && p.x + p.w > b.x && p.y < b.y + b.h && p.y + p.h > b.y; });
    });
    clean(ctx, items, image.width / layout.width, dirty);   // those, and every block under a highlighter
    var k = image.width / layout.width;
    // (owner, 5 Dec 2026: "ukurannya tetep sama, klo halamannya ga cukup tambah halaman gpp") The translation keeps the
    // original type size. Where it needs more rows, the blocks below it move down (into the paragraph gaps and part of
    // the bottom margin), with a little tighter line spacing if need be; a picture below stops that. Only a page that
    // cannot hold its translation even so is set smaller, all of it alike (counted in canvas.shrunk).
    var fit = function (b, text, scale, tight) {
      // Centred blocks may widen evenly on both sides (up to 70% of the page);
      // one-line left-aligned blocks into the empty room on their right.
      // ...but never past the blocks beside them (the next column).
      var mid = b.x + b.w / 2, roomLeft = b.roomLeft != null ? b.roomLeft : 0, roomRight = b.roomRight != null ? b.roomRight : layout.width;
      var width = Math.max((b.x + b.w - b.textX) * 1.02,
        b.center ? Math.min(layout.width * 0.7, Math.min(mid - roomLeft, roomRight - mid) * 2)
          : b.right ? Math.min(b.w * 1.3, b.x + b.w - roomLeft) : b.lines.length === 1 ? roomRight - b.textX : 0);
      var size, rows, indent = b.indent || 0, widest;
      var at = function (s) {
        size = s; ctx.font = fontOf(b, size * k);
        rows = wrap(ctx, text, width * k, false, (width - indent) * k);
        widest = Math.max.apply(null, rows.map(function (r, i) { return ctx.measureText(r).width + (i ? 0 : indent * k); }));
      };
      at(b.size * scale);
      // A table cell keeps its rows (more would push its column out of line with the others), and a word wider than its
      // column (a file name in a narrow cell) is not cut: those two alone may go a little smaller.
      // (a running head or page number too, and a stack of cells with the table's rules between its lines)
      var cell = b.lines.some(function (l) { return l.row; }) || furniture(b) || (b.lines.length > 1 && (layout.boxes || []).some(function (p) {
        return p.shape && p.h < 3 && p.y > b.y + 2 && p.y < b.y + b.h - 2 && Math.min(p.x + p.w, b.x + b.w) - Math.max(p.x, b.x) > b.w * 0.5;
      }));
      for (var s1 = size; (widest > width * k * 1.01 || (cell && rows.length > b.lines.length)) && s1 > b.size * scale * 0.72;) { s1 *= 0.96; at(s1); }
      if (widest > width * k * 1.01) rows = wrap(ctx, text, width * k, true, (width - indent) * k);   // still too wide: cut it
      var step = b.step * scale;
      if (tight) step = Math.max(size * 1.08, step * 0.9);
      var lineH = Math.max(b.size, b.h - (b.lines.length - 1) * b.step) * scale;
      return {size: size, rows: rows, step: step, width: width, indent: indent, mid: mid, roomRight: roomRight, height: (rows.length - 1) * step + lineH, cell: cell};
    };
    // a running head or a page number at the top or foot of the page stays where it is
    // (set apart by white space: the last line of the text at the foot of the page is no footer)
    var furniture = function (b) {
      if (b.lines.length !== 1 || b.text.length >= 140) return false;
      var foot = b.y + b.h > layout.height * 0.92, head = b.y < layout.height * 0.08;
      return (foot || head) && !items.some(function (item) {
        var o = item.block, gap = foot ? b.y - (o.y + o.h) : o.y - (b.y + b.h);
        return o !== b && gap > -1 && gap < b.size * 1.5 && Math.min(o.x + o.w, b.x + b.w) - Math.max(o.x, b.x) > 0;
      });
    };
    var body = items.filter(function (item) { return !furniture(item.block); });
    var lowest = Math.max.apply(null, (body.length ? body : items).map(function (item) { return item.block.y + item.block.h; }));
    var floor = Math.max(lowest, layout.height - Math.max(layout.height * 0.04, (layout.height - lowest) * 0.3));   // most of the bottom margin
    // pictures and shapes (not the page picture of a scan, not what lies under the text: word pictures, highlighter bands)
    // (a shape behind other text, a table's header band, still stops the text above it; a highlighter band does not)
    var vivid = function (c) {
      var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c || '') || /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
      if (!m) return false;
      var v = m.slice(1, 4).map(function (x) { return /^\d+$/.test(x) && m[0][0] !== '#' ? +x : parseInt(x, 16); });
      var mx = Math.max.apply(null, v);
      return mx >= 200 && mx - Math.min.apply(null, v) >= 70 && 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] >= 170;
    };
    var under = function (p, b) { return p.x < b.x + b.w && p.x + p.w > b.x && p.y < b.y + b.h && p.y + p.h > b.y; };
    var pictures = (layout.boxes || []).filter(function (p) {
      return p.cover < 0.6 && (p.h > 8 || (p.shape && p.w > 40)) && !(p.shape && vivid(p.color)) &&
        ((p.shape && p.w > 60) || !items.some(function (item) { return under(p, item.block); }));   // a band or rule; not a dot on the text
    });
    var order = items.map(function (_, i) { return i; }).sort(function (a, c) { return items[a].block.y - items[c].block.y || items[a].block.x - items[c].block.x; });
    var place = function (scale, tight) {
      var out = items.map(function (item) { return fit(item.block, item.text, scale, tight); }), ok = true;
      order.forEach(function (i) {
        var b = items[i].block, f = out[i], top = b.y;
        if (furniture(b)) { f.top = b.y; return; }
        order.forEach(function (j) {
          var o = items[j].block, g = out[j];
          // blocks wholly above it, in its column, that have moved or grown push it down by as much
          if (j === i || g.top == null || o.y + o.h > b.y + b.size * 0.5 || Math.min(o.x + o.w, b.x + b.w) - Math.max(o.x, b.x) <= 0) return;
          top = Math.max(top, g.top + g.height + Math.max(b.size * 0.25, (b.y - (o.y + o.h)) * (tight ? 0.7 : 1)));
        });
        f.top = top;
        // a picture, a shape or a page number below it in its column: a wall it may not cross
        var wall = Infinity;
        pictures.forEach(function (p) { if (!under(p, b) && p.y >= b.y + b.h - 1 && Math.min(p.x + p.w, b.x + b.w) - Math.max(p.x, b.x) > 0) wall = Math.min(wall, p.y - b.size * 0.2); });
        items.forEach(function (item) {
          var o = item.block;
          if (furniture(o) && o.y >= b.y + b.h - 1 && Math.min(o.x + o.w, b.x + b.w) - Math.max(o.x, b.x) > 0) wall = Math.min(wall, o.y - o.size * 0.6);
        });
        wall = Math.max(wall, b.y + b.h);
        if (wall < floor && top + f.height > wall + 0.5 && (b.lines.length === 1 || f.cell)) {
          // a label or a cell boxed in there (a caption over a picture): that one alone goes a little smaller; a paragraph
          // makes the whole page a little smaller instead, so the text keeps one size
          for (var s2 = scale * 0.96; top + out[i].height > wall + 0.5 && s2 >= scale * 0.7; s2 *= 0.96) { out[i] = fit(b, items[i].text, s2, tight); out[i].top = top; }
          f = out[i];
        }
        if (top + f.height > Math.min(wall, Math.max(floor, b.y + b.h)) + 0.5) ok = false;
      });
      return {fitted: out, ok: ok, scale: scale};
    };
    var laid = place(1, false);
    if (!laid.ok) laid = place(1, true);
    if (!laid.ok) {
      // the biggest of 0.96, 0.96², ... down to half that fits (a few tries, not each step)
      var lo = 0, hi = 17, best = place(Math.pow(0.96, hi), true);   // lo: 1 itself did not fit
      while (hi - lo > 1) { var mid = (lo + hi) >> 1, tryIt = place(Math.pow(0.96, mid), true); if (tryIt.ok) { hi = mid; best = tryIt; } else lo = mid; }
      laid = best;
    }
    var fitted = laid.fitted;
    canvas.shrunk = laid.ok && laid.scale === 1 ? 1 : laid.scale;
    items.forEach(function (item, n) {
      var b = item.block, text = item.text, f = fitted[n];
      var size = f.size, rows = f.rows, step = f.step, width = f.width, indent = f.indent;
      ctx.font = fontOf(b, size * k);
      ctx.fillStyle = '#' + (b.color || '000000');
      ctx.textBaseline = 'alphabetic';
      if (rtl) { try { ctx.direction = 'rtl'; } catch (e) {} ctx.textAlign = 'left'; }
      var top = f.top + b.ascent * (size / b.size);
      if (b.bullet) ctx.fillText(b.bullet, b.x * k, top * k);
      var label = b.label && /^[^:]{1,40}:/.exec(text);
      rows.forEach(function (row, i) {
        var x = (b.textX + (i ? 0 : indent)) * k, y = (top + i * step) * k;
        if (b.center) x = (b.x + b.w / 2) * k - ctx.measureText(row).width / 2;
        else if (b.right || rtl) x = (b.right ? b.x + b.w : Math.max(b.x + b.w, b.textX + width)) * k - ctx.measureText(row).width;
        // Where each word of this row lands (PdfWords lines: [y, h, x0, w0, ...]
        // in 1/10000 of the page), so the highlighter snaps to the translation.
        var line = [U((top + i * step - size * 0.82) / layout.height), Math.max(1, U(size * 1.05 / layout.height))], words = [];
        var re = /\S+/g, m;
        while ((m = re.exec(row)) && line.length < 600) {
          var x0 = x + ctx.measureText(row.slice(0, m.index)).width, w = ctx.measureText(m[0]).width;
          line.push(U(x0 / k / layout.width), Math.max(1, U(w / k / layout.width))); words.push(m[0]);
        }
        if (words.length) { rowsOut.push(line); rowText.push(words.join(' ')); }
        if (i === 0 && label && row.indexOf(label[0]) === 0) {
          var plain = ctx.font;
          ctx.font = fontOf(b, size * k, true);
          ctx.fillText(label[0], x, y);
          var w = ctx.measureText(label[0]).width;
          ctx.font = plain;
          ctx.fillText(row.slice(label[0].length), x + w, y);
          return;
        }
        ctx.fillText(row, x, y);
      });
      var left = b.center ? (b.x + b.w / 2) - width / 2 : b.right ? b.x + b.w - width : b.x, used = Math.max(size * 1.2, rows.length * step);
      var r = function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 10000) / 10000; };
      said.push([r(left / layout.width), r(f.top / layout.height), r((b.center ? width : Math.max(b.w, width - (b.textX - b.x))) / layout.width), r(used / layout.height), text]);
    });
    canvas.said = said;
    canvas.words = {lines: rowsOut, text: rowText, ratio: layout.width / layout.height};
    return canvas;
  }

  function loadImage(b64) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      image.onload = function () { resolve(image); };
      image.onerror = function () { reject(new Error('The page picture could not be read.')); };
      image.src = 'data:image/jpeg;base64,' + b64;
    });
  }
  function toBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) { if (blob) resolve(blob); else reject(new Error('The translated page could not be saved.')); }, 'image/jpeg', 0.86);
    });
  }

  // The whole book. Pages are read in order; blocks of several pages go to the
  // translator together; each page is drawn as soon as its blocks are back.
  async function book(pdf, options) {
    rtl = /^ar/i.test(String(options.target || ''));
    var target = options.target, maxPx = options.maxPx || 1100;
    // A hiccup (timeout, a reply the server could not read) is tried once more;
    // a second failure stops the book with the reason.
    var translate = async function (request, lang) {
      try { return await options.translate(request, lang); }
      catch (first) {
        if (/budget|quota|429|402|Medium|Pro|Business|log in|masuk/i.test(first && first.message)) throw first;   // retrying won't help
        await new Promise(function (resolve) { setTimeout(resolve, options.retryDelay === undefined ? 1500 : options.retryDelay); });
        return options.translate(request, lang);
      }
    };
    // Blocks the translator left out (AI now and then folds a sentence cut over two blocks into one) are asked for once
    // more on their own; only what is still missing is drawn in the original language.
    var again = async function (request, answer) {
      var missing = Object.keys(request).filter(function (key) { return !String(answer[key] || '').trim() && /[A-Za-z\u00C0-\u024F]{2}/.test(request[key]); });
      if (!missing.length) return answer;
      var ask = {};
      missing.forEach(function (key) { ask[key] = request[key]; });
      try { Object.assign(answer, await options.translate(ask, target) || {}); } catch (e) { /* the original text stays for those */ }
      return answer;
    };
    var progress = options.onProgress || function () {};
    var onPage = options.onPage || function () {};          // (index, Blob) as soon as a page is drawn
    var cancelled = options.isCancelled || function () { return false; };
    var wanted = options.pages || Array.from({length: pdf.numPages}, function (_, i) { return i; });
    var done = {}, batch = [], chars = 0, count = 0;
    var total = wanted.length, finished = 0;

    async function flush() {
      if (!batch.length) return;
      var request = {}, key = 0;
      batch.forEach(function (page) { page.list.forEach(function (b) { b.key = String(key++); request[b.key] = b.text; }); });
      progress('translate', finished, total);
      var answer = await again(request, await translate(request, target) || {});
      for (var i = 0; i < batch.length; i++) {
        if (cancelled()) throw new Error('cancelled');
        var page = batch[i];
        var items = page.list.map(function (b) { return {block: b, text: String(answer[b.key] || b.text).replace(/\s+/g, ' ').trim()}; });
        var image = await loadImage(page.layout.background.b64);
        var canvas = draw(page.layout, image, items);
        done[page.index] = await toBlob(canvas); onPage(page.index, done[page.index], canvas.said, canvas.words, {shrunk: canvas.shrunk});
        canvas.width = canvas.height = 0;
        finished++;
        progress('draw', finished, total);
      }
      batch = []; chars = 0;
    }

    for (var n = 0; n < wanted.length; n++) {
      if (cancelled()) throw new Error('cancelled');
      var index = wanted[n];
      progress('read', count++, total);
      var page = await pdf.getPage(index + 1);
      var layout = await root.PdfLayout.layoutPage(page, {maxPx: maxPx, invisible: true});   // scans: their OCR text too
      page.cleanup();
      var list = blocks(layout.runs, layout.width, layout.patches);
      if (!list.length) { finished++; continue; }              // no text: the original page is used
      rooms(list, layout.width, layout.height);
      var size = list.reduce(function (s, b) { return s + b.text.length; }, 0);
      var queued = batch.reduce(function (s, p) { return s + p.list.length; }, 0);
      if (batch.length && (queued + list.length > BATCH_BLOCKS || chars + size > BATCH_CHARS)) await flush();
      batch.push({index: index, layout: layout, list: list}); chars += size;
      // A single page with more blocks than one request takes: on its own, in parts.
      if (list.length > BATCH_BLOCKS) await flushLarge();
    }
    await flush();
    return done;

    // One page with very many blocks: translate it in several requests.
    async function flushLarge() {
      var page = batch.pop(), answer = {};
      await flush();
      for (var i = 0; i < page.list.length; i += BATCH_BLOCKS) {
        var request = {};
        page.list.slice(i, i + BATCH_BLOCKS).forEach(function (b, j) { b.key = String(i + j); request[b.key] = b.text; });
        progress('translate', finished, total);
        Object.assign(answer, await again(request, await translate(request, target) || {}));
      }
      var items = page.list.map(function (b) { return {block: b, text: String(answer[b.key] || b.text).replace(/\s+/g, ' ').trim()}; });
      var image = await loadImage(page.layout.background.b64);
      var canvas = draw(page.layout, image, items);
      done[page.index] = await toBlob(canvas); onPage(page.index, done[page.index], canvas.said, canvas.words, {shrunk: canvas.shrunk});
      canvas.width = canvas.height = 0;
      finished++;
      progress('draw', finished, total);
    }
  }

  root.PdfTranslate = {book: book, blocks: blocks, rooms: rooms, pieces: pieces, BATCH_BLOCKS: BATCH_BLOCKS};
})(typeof window !== 'undefined' ? window : globalThis);
