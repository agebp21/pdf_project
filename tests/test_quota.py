"""Usage allowance per rolling window (hosted): Free (trial) members get a small
allowance per kind (office conversions, AI, book translation by characters),
then 429 says when it refills; Pro/Business get bigger or no limits; the
account page reads /api/auth/usage. Limits come from .env (QUOTA_*)."""
import http.client
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import time
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

HOST = 'quota.myflipbook.local'


class Quota(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.env = mock.patch.dict(os.environ, {'MYFLIPBOOK_DB': str(Path(self.tmp.name) / 'a.sqlite3'), 'QUOTA_BASIC_OFFICE': '2',
                                                'QUOTA_BASIC_TRANSLATE': '50', 'FREE_TRANSLATE_LOCAL': '0', 'BUILD_WORKER_KEY': 'k'})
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

    def test_allowance(self):
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'q@example.com', 'password': 'secret-pass-1'})[0], 201)
        token = self.call('GET', '/api/capabilities')[1]['token']
        convert = lambda: self.call('POST', '/api/convert/word-to-pdf', b'not a document',
                                    {'Content-Type': 'application/octet-stream', 'X-Build-Token': token, 'X-Filename': 'a.docx'})
        self.assertNotEqual(convert()[0], 429); self.assertNotEqual(convert()[0], 429)
        status, body = convert()
        self.assertEqual(status, 429); self.assertRegex(body['error'], r'Jatah konversi habis .* terisi lagi pukul \d\d:\d\d')
        # Book translation is Premium (owner, 1 Dec 2026): Basic is turned away before any counting.
        text = {'pages': {'0': 'x' * 30}, 'target': 'id-ID'}
        h = {'X-Build-Token': token}
        status, body = self.call('POST', '/api/translate-free', text, h)
        self.assertEqual(status, 402); self.assertIn('Medium atau Pro', body['error'])
        usage = self.call('GET', '/api/auth/usage')[1]
        self.assertTrue(usage['limited']); self.assertEqual(usage['windowHours'], 5)
        self.assertEqual((usage['quotas']['office']['used'], usage['quotas']['office']['limit']), (2, 2))
        self.assertEqual(usage['quotas']['translate']['used'], 0)
        self.assertAlmostEqual(usage['quotas']['office']['resetAt'], time.time() + 5 * 3600, delta=60)
        # Medium: no office limit.
        with server.get_accounts().connect() as db:
            db.execute("UPDATE users SET plan='medium', plan_expires_at=? WHERE email='q@example.com'", (int(time.time()) + 86400,))
        self.assertNotIn('ai', usage['quotas'], 'Basic has no AI: no AI allowance shown')
        self.assertNotEqual(convert()[0], 429)
        self.assertNotIn('summaryWords', usage, 'Basic: no summary words')
        report = self.call('GET', '/api/auth/usage')[1]
        self.assertEqual(report['summaryWords']['used'], 0, 'Medium: the month\'s summary words (account menu)')
        self.assertIn('resetAt', report['summaryWords'])
        medium = report['quotas']
        self.assertIsNone(medium['office']['limit'])
        self.assertEqual((medium['ai']['used'], medium['ai']['limit']), (0, server.QUOTAS['medium']['ai']), 'Medium sees its AI allowance')

    def test_ai_tools_share_one_allowance(self):
        # Summary and Ask the document spend the same AI allowance; the podcast was taken out (402, even for Pro).
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'p@example.com', 'password': 'secret-pass-1'})[0], 201)
        server.get_accounts().grant_plan('p@example.com', 'pro', 30)
        token = self.call('GET', '/api/capabilities')[1]['token']
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI': '2'}), mock.patch.object(server, 'payments_live', return_value=True):
            summary = lambda: self.call('POST', '/api/summary', {'text': {}}, {'X-Build-Token': token})[0]
            self.assertNotEqual(summary(), 429); self.assertNotEqual(summary(), 429)
            self.assertEqual(self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})[0], 429, 'shared with the other AI tools')
            self.assertEqual(self.call('POST', '/api/podcast/script', {'text': {}}, {'X-Build-Token': token})[0], 402, 'no plan has the podcast')

    def test_ai_month_keeps_plans_profitable(self):
        # On top of the 5-hour window, AI questions are capped per calendar month (Medium 300, Pro 700):
        # questions from earlier windows of the month still count; used up -> 429 naming the date it refills.
        self.assertEqual((server.AI_MONTH['medium'], server.AI_MONTH['pro']), (300, 700))
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'm@example.com', 'password': 'secret-pass-1'})[0], 201)
        server.get_accounts().grant_plan('m@example.com', 'medium', 30)
        token = self.call('GET', '/api/capabilities')[1]['token']
        with server.get_accounts().connect() as db:
            user = db.execute("SELECT id FROM users WHERE email='m@example.com'").fetchone()['id']
        start, end = server.accounts.month_bounds()
        earlier = max(start + 60, int(time.time()) - 6 * 3600)      # this month, outside the 5-hour window when it can be
        with mock.patch.dict(os.environ, {'QUOTA_MEDIUM_AI_MONTH': '3'}), mock.patch.object(server, 'payments_live', return_value=True):
            server.get_accounts().spend(user, 'ai', 2, earlier)
            ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})
            self.assertNotEqual(ask()[0], 429, 'the third of the month')
            ai = self.call('GET', '/api/auth/usage')[1]['quotas']['ai']
            self.assertEqual(ai['month'], {'used': 3, 'limit': 3, 'resetAt': end})
            self.assertEqual(ai['used'], 1 if earlier < time.time() - 5 * 3600 else 3, 'the 5-hour window counts only its own')
            status, body = ask()
            self.assertEqual(status, 429)
            self.assertRegex(body['error'], r'^Kuota AI bulan ini sudah habis — terisi lagi 1 \w+ \d{4}\. Beli kredit AI di halaman Akun, atau upgrade ke Pro\.$')
            status, body = self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token, 'Cookie': self.cookie + '; mf_lang=en'})
            self.assertRegex(body['error'], r"^This month's AI allowance is used up — it refills on \w+ 1, \d{4}\. Buy AI credits on the Account page, or upgrade to Pro\.$")
        # Pro: no upgrade offered, only credits; .env can lift the monthly limit.
        server.get_accounts().grant_plan('m@example.com', 'pro', 30)
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI_MONTH': '3'}), mock.patch.object(server, 'payments_live', return_value=True):
            status, body = self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})
            self.assertEqual(status, 429); self.assertNotIn('upgrade', body['error'])
            self.assertTrue(body['error'].endswith('Beli kredit AI di halaman Akun untuk lanjut sekarang.'))
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI_MONTH': 'none'}):
            self.assertNotIn('month', self.call('GET', '/api/auth/usage')[1]['quotas']['ai'])

    def test_ai_credits_go_on_past_the_month(self):
        # A Medium/Pro member buys an AI credit pack (Rupiah, once); paid, its questions are added and
        # spent only after the month's run out. Basic cannot buy one; dollars are refused.
        self.assertEqual({k: (p['questions'], p['amount']) for k, p in server.accounts.AI_PACKS.items()},
                         {'ai100': (100, 25_000), 'ai300': (300, 65_000)})
        mocked = mock.patch.dict(os.environ, {'MYFLIPBOOK_MOCK_PAYMENTS': '1'}); mocked.start(); self.addCleanup(mocked.stop)
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'c@example.com', 'password': 'secret-pass-1'})[0], 201)
        buy = lambda pack, currency='IDR': self.call('POST', '/api/billing/checkout', {'plan': pack, 'cycle': 'credit', 'currency': currency})
        status, body = buy('ai100')
        self.assertEqual(status, 403); self.assertIn('Medium atau Pro', body['error'])
        server.get_accounts().grant_plan('c@example.com', 'medium', 30)
        self.assertEqual(buy('ai100', 'USD')[0], 400, 'Rupiah only')
        self.assertEqual(buy('nope')[0], 400)
        packs = self.call('GET', '/api/billing/plans')[1]['aiPacks']
        self.assertEqual([(p['id'], p['questions'], p['amount']) for p in packs], [('ai100', 100, 25_000), ('ai300', 300, 65_000)])
        self.assertNotIn('ai100', [p['id'] for p in self.call('GET', '/api/billing/plans')[1]['plans']], 'not a plan on the price list')
        status, order = buy('ai100')
        self.assertEqual((status, order['amount']), (200, 25_000))
        store = server.get_accounts()
        self.assertTrue(store.mark_paid(order['orderId'], 25_000))
        self.assertFalse(store.mark_paid(order['orderId'], 25_000), 'credited once')
        with store.connect() as db:
            user = db.execute("SELECT id, plan, plan_expires_at FROM users WHERE email='c@example.com'").fetchone()
        self.assertEqual(user['plan'], 'medium', 'the plan stays as it was')
        self.assertEqual(store.ai_credits(user['id']), 100)
        [row] = self.call('GET', '/api/billing/orders')[1]['orders']
        self.assertEqual((row['plan'], row['cycle'], row['status']), ('ai100', 'credit', 'paid'))
        self.assertEqual(server.accounts.order_name(row), 'Kredit AI 100')
        import invoice
        self.assertTrue(invoice.build(dict(row, user_id=user['id'], reference=None), {'email': 'c@example.com', 'name': ''}, []).startswith(b'%PDF'))
        token = self.call('GET', '/api/capabilities')[1]['token']
        with mock.patch.dict(os.environ, {'QUOTA_MEDIUM_AI_MONTH': '1'}), mock.patch.object(server, 'payments_live', return_value=True):
            ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})[0]
            self.assertNotEqual(ask(), 429); self.assertEqual(store.ai_credits(user['id']), 100, 'the month first')
            self.assertNotEqual(ask(), 429); self.assertEqual(store.ai_credits(user['id']), 99, 'then a credit')
            ai = self.call('GET', '/api/auth/usage')[1]['quotas']['ai']
            self.assertEqual((ai['month']['used'], ai['credits']), (2, 99))
            with store.connect() as db:
                db.execute('UPDATE users SET ai_credits=0 WHERE id=?', (user['id'],))
            self.assertEqual(ask(), 429, 'no credits left')

if __name__ == '__main__':
    unittest.main()
