"""Account settings (owner, 3 Dec 2026): name, nickname, work, profile photo, and where you're logged in."""
import http.client, json, os, sys, tempfile, threading, unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

HOST = 'settings.test'
PNG = b'\x89PNG\r\n\x1a\n' + b'\0' * 64


class AccountSettings(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.env = mock.patch.dict(os.environ, {'MYFLIPBOOK_DB': str(Path(self.tmp.name) / 'a.sqlite3'), 'BUILD_WORKER_KEY': 'k'})
        self.env.start()
        self.config = mock.patch.dict(server.CONFIG, {'public_hosts': {HOST}, 'secure': False, 'verify_email': False, 'paywall': True})
        self.config.start()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.httpd = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown(); self.httpd.server_close(); self.config.stop(); self.env.stop()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.tmp.cleanup()

    def call(self, method, path, body=None, cookie='', headers=None):
        conn = http.client.HTTPConnection('127.0.0.1', self.httpd.server_port, timeout=20)
        h = {'Host': HOST, 'Cookie': cookie, 'X-Real-IP': '10.0.0.1'}
        if isinstance(body, dict):
            body = json.dumps(body).encode(); h['Content-Type'] = 'application/json'
        h.update(headers or {})
        conn.request(method, path, body, h)
        r = conn.getresponse(); raw = r.read(); set_cookie = r.getheader('Set-Cookie') or ''; conn.close()
        try:
            data = json.loads(raw or b'{}')
        except ValueError:
            data = raw
        return r.status, data, set_cookie.split(';')[0]

    def login(self, ua):
        status, _, cookie = self.call('POST', '/api/auth/login', {'email': 'a@example.com', 'password': 'secret-pass-1'}, headers={'User-Agent': ua})
        self.assertEqual(status, 200)
        return cookie

    def test_profile_photo_and_devices(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'a@example.com', 'password': 'secret-pass-1', 'name': 'Agung'})[0], 201)
        chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
        phone = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'
        pc, hp = self.login(chrome), self.login(phone)
        me = self.call('GET', '/api/auth/me', cookie=pc, headers={'User-Agent': chrome, 'X-Time-Zone': 'Asia/Jakarta'})[1]['user']
        self.assertRegex(me['accountId'], r'^MF-\d{6}$')
        self.call('GET', '/api/auth/me', cookie=hp, headers={'User-Agent': phone, 'X-Time-Zone': 'bad zone!'})
        # name, nickname, work
        status, body, _ = self.call('POST', '/api/auth/profile', {'name': '  Agung  BP ', 'nickname': 'Agung', 'occupation': 'guru'}, cookie=pc)
        self.assertEqual(status, 200)
        self.assertEqual((body['user']['name'], body['user']['nickname'], body['user']['occupation']), ('Agung BP', 'Agung', 'guru'))
        self.assertEqual(self.call('POST', '/api/auth/profile', {'occupation': 'astronot'}, cookie=pc)[0], 400)
        self.assertEqual(self.call('POST', '/api/auth/profile', {'name': ' '}, cookie=pc)[0], 400)
        # photo: PNG kept and served to its owner only; not an image refused
        self.assertEqual(self.call('POST', '/api/auth/avatar', b'hello', cookie=pc, headers={'Content-Type': 'image/png'})[0], 400)
        status, body, _ = self.call('POST', '/api/auth/avatar', PNG, cookie=pc, headers={'Content-Type': 'image/png'})
        self.assertEqual(status, 200); self.assertGreater(body['avatar'], 0)
        self.assertEqual(self.call('GET', '/api/auth/avatar', cookie=hp)[1], PNG)
        self.assertEqual(self.call('GET', '/api/auth/avatar')[0], 401)
        self.assertEqual(self.call('POST', '/api/auth/avatar/delete', {}, cookie=pc)[0], 200)
        self.assertEqual(self.call('GET', '/api/auth/avatar', cookie=pc)[0], 404)
        # where you're logged in
        sessions = self.call('GET', '/api/auth/sessions', cookie=pc)[1]['sessions']
        self.assertEqual(len(sessions), 3, 'sign-up, the PC and the phone')
        mine = next(s for s in sessions if s['current'])
        other = next(s for s in sessions if 'Android' in s['device'])
        self.assertEqual((mine['device'], mine['tz']), ('Chrome (Windows)', 'Asia/Jakarta'))
        self.assertEqual((other['device'], other['tz']), ('Chrome (Android)', ''))
        left = self.call('POST', '/api/auth/sessions/end', {'id': other['id']}, cookie=pc)[1]['sessions']
        self.assertEqual(len(left), 2)
        self.assertIsNone(self.call('GET', '/api/auth/me', cookie=hp)[1]['user'], 'the phone is signed out')
        self.assertEqual(self.call('POST', '/api/auth/sessions/end', {'id': other['id']}, cookie=pc)[0], 404)
        self.login(phone)
        self.assertEqual(self.call('POST', '/api/auth/sessions/end-all', {}, cookie=pc)[0], 200)
        self.assertIsNone(self.call('GET', '/api/auth/me', cookie=pc)[1]['user'], 'every device, this one too')


if __name__ == '__main__':
    unittest.main()
