"""The summary's audio downloads as MP3 (owner, 3 Dec 2026): POST /api/audio/mp3 turns the joined WAV into MP3 with
ffmpeg (no AI, no credits). A summary of chosen pages says "halaman ini", the whole book "buku"."""
import http.client
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
import wave
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


def tone_wav(seconds=1, rate=24000):
    out = io.BytesIO()
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(b'\x00\x10' * (rate * seconds))
    return out.getvalue()


class AudioMp3(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.env = mock.patch.dict(os.environ, {'MYFLIPBOOK_DB': str(Path(self.tmp.name) / 'a.sqlite3')})
        self.env.start()
        self.config = mock.patch.dict(server.CONFIG, {'public_hosts': set(), 'secure': False, 'paywall': False})
        self.config.start()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.httpd = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown(); self.httpd.server_close(); self.config.stop(); self.env.stop()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.tmp.cleanup()

    def call(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection('127.0.0.1', self.httpd.server_port, timeout=60)
        conn.request(method, path, body, headers or {})
        r = conn.getresponse(); raw = r.read(); kind = r.getheader('Content-Type'); conn.close()
        return r.status, kind, raw

    def token(self):
        return json.loads(self.call('GET', '/api/capabilities')[2])['token']

    def test_wav_to_mp3(self):
        h = {'Content-Type': 'audio/wav', 'X-Build-Token': self.token()}
        status, _, raw = self.call('POST', '/api/audio/mp3', b'not a wav file at all, just some bytes here....', h)
        self.assertEqual(status, 400)
        status, kind, raw = self.call('POST', '/api/audio/mp3', tone_wav(), h)
        if not server.find_ffmpeg():
            self.assertEqual(status, 503)
            return
        self.assertEqual((status, kind), (200, 'audio/mpeg'))
        self.assertTrue(raw[:3] == b'ID3' or raw[0] == 0xFF, raw[:8])
        self.assertGreater(len(raw), 1000)

    def test_needs_the_build_token(self):
        status, _, _ = self.call('POST', '/api/audio/mp3', tone_wav(), {'Content-Type': 'audio/wav'})
        self.assertEqual(status, 403)


class PageSummaryWording(unittest.TestCase):
    def test_pages_say_halaman_ini(self):
        seen = []
        reply = 'Isi ringkasan ' * 20
        with mock.patch.object(server, 'ai_chat', side_effect=lambda system, *a, **k: seen.append(system) or reply):
            server.summarize_book('Buku (halaman 3–5)', '[Halaman 3] teks', prose=True, pages=True)
            server.summarize_book('Buku', '[Halaman 3] teks', prose=True)
        self.assertIn('halaman ini', seen[0]); self.assertIn('jangan "buku ini"', seen[0])
        self.assertNotIn('jangan "buku ini"', seen[1]); self.assertIn('inti buku', seen[1])


if __name__ == '__main__':
    unittest.main()
