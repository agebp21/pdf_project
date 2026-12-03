"""One-off trial credits for a Basic member (owner, 2 Dec 2026): questions and summaries only, until used up."""
import http.client, json, os, sys, tempfile, threading, unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import server

HOST = 'trial.test'


class TrialCredits(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.env = mock.patch.dict(os.environ, {'MYFLIPBOOK_DB': str(Path(self.tmp.name) / 'a.sqlite3'), 'BUILD_WORKER_KEY': 'k',
                                                'QUOTA_TRIAL_CREDITS': '250'})
        self.env.start()
        self.config = mock.patch.dict(server.CONFIG, {'public_hosts': {HOST}, 'secure': False, 'verify_email': False, 'paywall': True})
        self.config.start()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.httpd = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.cookie = ''

    def tearDown(self):
        self.httpd.shutdown(); self.httpd.server_close(); self.config.stop(); self.env.stop()
        server.ACCOUNTS = server.LIBRARY = server.VISITS = None
        self.tmp.cleanup()

    def call(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection('127.0.0.1', self.httpd.server_port, timeout=20)
        h = {'Host': HOST, 'Cookie': self.cookie, 'X-Real-IP': '10.0.0.1'}
        h.update(headers or {})
        data = json.dumps(body).encode() if isinstance(body, dict) else body
        if isinstance(body, dict):
            h['Content-Type'] = 'application/json'
        conn.request(method, path, data, h)
        r = conn.getresponse(); raw = r.read(); cookie = r.getheader('Set-Cookie'); conn.close()
        if cookie and 'mf_session' in cookie or (cookie and not self.cookie):
            self.cookie = cookie.split(';')[0]
        try:
            return r.status, json.loads(raw or b'{}')
        except ValueError:
            return r.status, raw

    def test_basic_trial_credits_are_one_off(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 't@example.com', 'password': 'secret-pass-1'})[0], 201)
        token = self.call('GET', '/api/capabilities')[1]['token']
        headers = {'X-Build-Token': token}
        ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, headers)
        # the voice, the podcast and the builds stay Medium / Pro
        for path in ('/api/summary/speak', '/api/podcast/script', '/api/video-overview'):
            self.assertIn(self.call('POST', path, {'text': 'x'}, headers)[0], (402, 503), path)
        self.assertIn('ai', self.call('GET', '/api/capabilities')[1]['entitlements'], 'the pages let a trial member try it')
        # writing costs 300: more than the 250 left in this test, so it is refused as used up, not as a paid feature
        status, body = self.call('POST', '/api/write', {'kind': 'quiz', 'title': 't', 'text': 'x'}, headers)
        self.assertEqual(status, 402); self.assertIn('Kredit coba gratis', body['error'])
        with mock.patch.object(server, 'payments_live', return_value=True):
            for _ in range(2):
                self.assertNotIn(ask()[0], (402, 429, 503), 'inside the trial credits')
            trial = self.call('GET', '/api/auth/usage')[1]['quotas']['trial']
            self.assertEqual((trial['used'], trial['limit']), (200, 250))
            status, body = ask()
            self.assertEqual(status, 402)
            self.assertIn('Kredit coba gratis', body['error']); self.assertEqual(body.get('upgrade'), '/harga')
            self.assertEqual(self.call('GET', '/api/auth/usage')[1]['quotas']['trial']['used'], 200, 'a refused question costs nothing')
        self.assertNotIn('ai', self.call('GET', '/api/auth/usage')[1]['quotas'], 'no 5-hour AI allowance for Basic')

    def test_each_feature_has_its_own_cap(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'f@example.com', 'password': 'secret-pass-1'})[0], 201)
        headers = {'X-Build-Token': self.call('GET', '/api/capabilities')[1]['token']}
        ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, headers)
        caps = dict(server.accounts.TRIAL_FEATURE_CREDITS, ask=100)
        with mock.patch.object(server, 'payments_live', return_value=True), mock.patch.dict(server.accounts.TRIAL_FEATURE_CREDITS, caps):
            self.assertNotIn(ask()[0], (402, 429, 503), 'the first question fits its cap')
            status, body = ask()
            self.assertEqual(status, 402); self.assertIn('Kredit coba untuk Tanya jawab', body['error'])
            self.assertNotIn('upgrade', body, 'not the "all used up" dialog: other features are still open')
            trial = self.call('GET', '/api/auth/usage')[1]['quotas']['trial']
            self.assertEqual((trial['used'], trial['parts']['ask']['used'], trial['parts']['ask']['limit']), (100, 100, 100))
            self.assertEqual(trial['parts']['summary']['used'], 0)
        # the trial rows survive the 40-day clean-up (they never fill up again)
        store = server.get_accounts()
        with store.connect() as db:
            user_id = db.execute("SELECT id FROM users WHERE email='f@example.com'").fetchone()['id']
        store.spend(user_id, 'office', 1, now=int(__import__('time').time()) + 50 * 86400)
        self.assertEqual(store.usage_in(user_id, 'ai_trial', 0)[0], 100)

    def test_summary_costs_by_length(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 's@example.com', 'password': 'secret-pass-1'})[0], 201)
        headers = {'X-Build-Token': self.call('GET', '/api/capabilities')[1]['token']}
        body = json.dumps({'title': 'B', 'text': {'1': ['x' * 22_000]}}).encode()       # ~9 pages of 2.500 characters
        with mock.patch.object(server, 'payments_live', return_value=True):
            self.call('POST', '/api/summary', body, dict(headers, **{'Content-Type': 'application/json'}))
        self.assertEqual(self.call('GET', '/api/auth/usage')[1]['quotas']['trial']['used'], server.summary_credits(len(body)))
        self.assertGreater(server.summary_credits(len(body)), 200)

    def test_expired_trial_and_zero_setting_close_it(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'e@example.com', 'password': 'secret-pass-1'})[0], 201)
        token = self.call('GET', '/api/capabilities')[1]['token']
        headers = {'X-Build-Token': token}
        with mock.patch.dict(os.environ, {'QUOTA_TRIAL_CREDITS': '0'}):
            self.assertEqual(self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, headers)[0], 402)
            self.assertNotIn('trial', self.call('GET', '/api/auth/usage')[1]['quotas'])
        with server.get_accounts().connect() as db:
            db.execute('UPDATE users SET created_at=created_at-?', (9 * 86400,))
        # no end date by default (owner, 3 Dec 2026): after 9 days the credits are still there, with no "ends" date
        trial = self.call('GET', '/api/auth/usage')[1]['quotas']['trial']
        self.assertEqual((trial['limit'], trial['resetAt']), (server.trial_credit_limit(), None))
        with mock.patch.object(server.accounts, 'TRIAL_DAYS', 7):     # a day limit set again closes it
            status, body = self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, headers)
            self.assertEqual(status, 402, 'after the 7 days'); self.assertEqual(body.get('upgrade'), '/harga', 'the way out is the price list')
            self.assertNotIn('trial', self.call('GET', '/api/auth/usage')[1]['quotas'])


if __name__ == '__main__':
    unittest.main()
