# Cuts the real-UI screens saved by tools/guide-shots.cjs into the images the home tutorial shows (assets/guide/<id|en>/<name>.webp).
# Needs Pillow. Crops are in CSS px of the 1000x760 window; assets/home-guide.css places the cursor, rings and camera by these crops.
import json, os, tempfile
from PIL import Image
SRC = os.path.join(tempfile.gettempdir(), 'mf-guide-shots'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'guide')
# name: (source, (x, y, w, h) in CSS px of the 1000x760 window, scale of the saved pixels per CSS px)
CROPS = {
  'side-empty': ('1-empty',  (0, 68, 400, 300), 1.5),
  'modal':      ('2-modal',  (220, 170, 560, 420), 1.4),
  'modal-over': ('3-over',   (220, 170, 560, 420), 1.4),
  'win-cover':  ('4-cover',  (0, 0, 1000, 760), 2),
  'win-spread': ('5-spread', (0, 0, 1000, 760), 2),
  'side-book':  ('4-cover',  (0, 68, 400, 300), 1.5),
  'side-saved': ('6-saved',  (0, 68, 400, 300), 1.5),
  'library':    ('9-library', (0, 64, 680, 510), 1.2),
  'share':      ('7-share',  (180, 120, 640, 480), 1.3),
  'copied':     ('8-copied', (180, 120, 640, 480), 1.3),
  # "Cara membuat e-book" (book-*) "Cara meringkas dokumen" (sum-*) and "Cara konversi PDF" (conv-*): framed by their capture scripts
  # (tools/guide-book-shots.cjs, guide-summary-shots.cjs, guide-convert-shots.cjs, guide-journal-shots.cjs: jrn-*), read from their crops-*-<lang>.json below
  # "Cara gabung, pisah, dan atur PDF" (the former Katalog 2 slot): the real Atur PDF and editor screens, taken by tools/guide-organize-shots.cjs
  'org-up-a':    ('o0-empty',     (300, 200, 660, 495), 1.1),
  'org-up-b':    ('o1-files',     (300, 150, 660, 495), 1.1),
  'org-merge-a': ('o1-files',     (780, 255, 500, 375), 1.3),
  'org-merge-b': ('o2-merged',    (780, 255, 500, 375), 1.3),
  'org-split-a': ('o3-split',     (270, 170, 720, 540), 1.0),
  'org-split-b': ('o4-selected',  (780, 425, 500, 375), 1.3),
  'org-split-c': ('o5-splitdone', (780, 380, 500, 375), 1.3),
  'org-page-a':  ('o6-hover',     (300, 255, 520, 390), 1.25),
  'org-page-b':  ('o7-rotated',   (300, 255, 520, 390), 1.25),
  'org-page-c':  ('o8-deleted',   (300, 255, 520, 390), 1.25),
  'org-ed-a':    ('o9-editor',    (0, 0, 960, 720), 0.8),
  'org-ed-b':    ('o10-editing',  (0, 0, 960, 720), 0.8),
  'org-zip-a':   ('o11-compress', (780, 255, 500, 375), 1.3),
  'org-zip-b':   ('o12-compressed', (300, 270, 640, 480), 1.1),
}
total = 0
for lang in ('id', 'en'):
    os.makedirs(os.path.join(OUT, lang), exist_ok=True)
    book = {}
    for part in ('book', 'summary', 'convert', 'search'):          # framed by the capture scripts themselves
        framed = os.path.join(SRC, 'crops-%s-%s.json' % (part, lang))
        if os.path.exists(framed): book.update(json.load(open(framed, encoding='utf-8')))
    for name, (src, (x, y, w, h), k) in {**CROPS, **book}.items():
        shot = os.path.join(SRC, '%s-%s.png' % (lang, src))
        if not os.path.exists(shot): continue          # only the screens that were taken again are cut again
        im = Image.open(shot).convert('RGB')
        im = im.crop((x * 2, y * 2, (x + w) * 2, (y + h) * 2))
        if k != 2: im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        path = os.path.join(OUT, lang, name + '.webp'); im.save(path, 'WEBP', quality=80, method=6)
        total += os.path.getsize(path)
        if lang == 'id': print(name, im.size, os.path.getsize(path) // 1024, 'KB')
# the cover of the "Atur PDF" slot (tools/guide-organize-shots.cjs draws it)
cover = os.path.join(SRC, 'cover-organize.png')
if os.path.exists(cover):
    dest = os.path.join(OUT, '..', 'samples', 'organize'); os.makedirs(dest, exist_ok=True)
    Image.open(cover).convert('RGB').save(os.path.join(dest, 'cover.webp'), 'WEBP', quality=86, method=6)
# the covers of the "AI Ringkasan", "Konversi PDF" and "Cari Jurnal" slots (their capture scripts draw them)
for part in ('summary', 'convert', 'search'):
    cover = os.path.join(SRC, 'cover-%s.png' % part)
    if not os.path.exists(cover): continue
    dest = os.path.join(OUT, '..', 'samples', part); os.makedirs(dest, exist_ok=True)
    Image.open(cover).convert('RGB').save(os.path.join(dest, 'cover.webp'), 'WEBP', quality=86, method=6)
print('total both languages', total // 1024, 'KB')
