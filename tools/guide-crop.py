# Cuts the real-UI screens saved by tools/guide-shots.cjs into the images the home tutorial shows (assets/guide/<id|en>/<name>.webp).
# Needs Pillow. Crops are in CSS px of the 1000x760 window; assets/home-guide.css places the cursor, rings and camera by these crops.
import os, tempfile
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
  # "Cara membuat e-book" (the Buku slot): the real Buat Buku screens, taken by tools/guide-book-shots.cjs (1280x800 windows)
  'book-new-a': ('b0-start',   (0, 0, 640, 480), 1.2),
  'book-new-b': ('b1-cover',   (270, 90, 500, 375), 1.3),
  'book-src-a': ('b0-start',   (280, 270, 500, 375), 1.3),
  'book-src-b': ('b2-ide',     (280, 270, 500, 375), 1.3),
  'book-out-a': ('b2-ide',     (280, 330, 500, 375), 1.3),
  'book-out-b': ('b3-dialog',  (380, 195, 520, 390), 1.25),
  'book-out-c': ('b3-rows',    (280, 400, 500, 375), 1.3),
  'book-wr-b':  ('b4-written', (280, 400, 500, 375), 1.3),
  'book-wr-c':  ('b4-written', (770, 360, 500, 375), 1.3),
  'book-ed-a':  ('b4-written', (770, 95, 500, 375), 1.3),
  'book-ed-b':  ('b5-pages',   (770, 95, 500, 375), 1.3),
  'book-fb-a':  ('b4-written', (720, 425, 500, 375), 1.3),
  'book-fb-b':  ('b6-flipbook', (0, 0, 1100, 825), 0.75),
  'book-fb-c':  ('b8-chapter', (0, 0, 1100, 825), 0.75),
}
total = 0
for lang in ('id', 'en'):
    os.makedirs(os.path.join(OUT, lang), exist_ok=True)
    for name, (src, (x, y, w, h), k) in CROPS.items():
        im = Image.open(os.path.join(SRC, '%s-%s.png' % (lang, src))).convert('RGB')
        im = im.crop((x * 2, y * 2, (x + w) * 2, (y + h) * 2))
        if k != 2: im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        path = os.path.join(OUT, lang, name + '.webp'); im.save(path, 'WEBP', quality=80, method=6)
        total += os.path.getsize(path)
        if lang == 'id': print(name, im.size, os.path.getsize(path) // 1024, 'KB')
print('total both languages', total // 1024, 'KB')
