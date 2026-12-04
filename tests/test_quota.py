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
        # The quick machine translation: Basic has 10.000 letters per 5 hours (owner, 1 Dec 2026).
        self.assertEqual(server.QUOTAS['basic']['translate'], 10_000)
        h = {'X-Build-Token': token}
        status, body = self.call('POST', '/api/translate-free', {'pages': {'0': 'x' * 30}, 'target': 'id-ID'}, h)
        self.assertNotIn(status, (401, 402, 429))
        status, body = self.call('POST', '/api/translate-free', {'pages': {'0': 'x' * 10_000}, 'target': 'id-ID'}, h)
        self.assertEqual(status, 429); self.assertIn('Jatah terjemahan buku habis', body['error'])
        usage = self.call('GET', '/api/auth/usage')[1]
        self.assertTrue(usage['limited']); self.assertEqual(usage['windowHours'], 5)
        self.assertEqual((usage['quotas']['office']['used'], usage['quotas']['office']['limit']), (2, 2))
        self.assertEqual(usage['quotas']['translate']['used'], 30)
        self.assertAlmostEqual(usage['quotas']['office']['resetAt'], time.time() + 5 * 3600, delta=60)
        # Medium: no office limit.
        with server.get_accounts().connect() as db:
            db.execute("UPDATE users SET plan='medium', plan_expires_at=? WHERE email='q@example.com'", (int(time.time()) + 86400,))
        self.assertNotIn('ai', usage['quotas'], 'Basic has no AI: no AI allowance shown')
        self.assertNotEqual(convert()[0], 429)
        medium = self.call('GET', '/api/auth/usage')[1]['quotas']
        self.assertIsNone(medium['office']['limit'])
        self.assertEqual((medium['ai']['used'], medium['ai']['limit']), (0, server.QUOTAS['medium']['ai']), 'Medium sees its AI allowance')

    def test_voice_has_a_monthly_allowance(self):
        # Gemini's voice (owner, 1 Dec 2026): pieces per month per plan, outside the AI credits; used up -> 429
        # (the reader's device voice then reads on); Penggunaan shows it.
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'v@example.com', 'password': 'secret-pass-1'})[0], 201)
        server.get_accounts().grant_plan('v@example.com', 'medium', 30)
        token = self.call('GET', '/api/capabilities')[1]['token']
        speak = lambda: self.call('POST', '/api/summary/speak', {'text': 'Halo semua.', 'lang': 'id-ID'}, {'X-Build-Token': token})
        server.SPEAK_HITS.clear()
        with mock.patch.dict(os.environ, {'SPEAK_MONTH_MEDIUM': '2'}), mock.patch.object(server, 'gemini_speech', return_value=b'RIFF'), \
                mock.patch.object(server, 'payments_live', return_value=True):
            self.assertEqual(speak()[0], 200); self.assertEqual(speak()[0], 200)
            status, body = speak()
            self.assertEqual(status, 429); self.assertIn('Jatah suara AI bulan ini sudah habis', body['error'])
            voice = self.call('GET', '/api/auth/usage')[1]['quotas']['voice']
            self.assertEqual((voice['used'], voice['limit']), (2, 2))
            ai = self.call('GET', '/api/auth/usage')[1]['quotas']['ai']
            self.assertEqual(ai['used'], 0, 'the voice spends no AI credit')
        self.assertEqual(server.speak_month_limit({'plan': 'pro'}), server.SPEAK_MONTH['pro'])
        self.assertEqual(server.speak_month_limit({'plan': 'basic'}), 0)

    def test_ai_tools_share_one_allowance(self):
        # Summary and Ask the document spend the same AI allowance; the podcast was taken out (402, even for Pro).
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'p@example.com', 'password': 'secret-pass-1'})[0], 201)
        server.get_accounts().grant_plan('p@example.com', 'pro', 30)
        token = self.call('GET', '/api/capabilities')[1]['token']
        # credits (1 Dec 2026): a summary is 200, a question 100; 400 a window leaves two summaries and no question
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI': '400'}), mock.patch.object(server, 'payments_live', return_value=True):
            summary = lambda: self.call('POST', '/api/summary', {'text': {}}, {'X-Build-Token': token})[0]
            self.assertNotEqual(summary(), 429); self.assertNotEqual(summary(), 429)
            self.assertEqual(self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})[0], 429, 'shared with the other AI tools')
            self.assertEqual(self.call('POST', '/api/podcast/script', {'text': {}}, {'X-Build-Token': token})[0], 402, 'no plan has the podcast')

    def test_ai_week_keeps_plans_profitable(self):
        # On top of the 5-hour window, AI credits are capped per rolling 7 days (Medium 5.800, Pro 17.400,
        # owner 2 Dec 2026): credits from earlier windows of the week still count; used up -> 429 naming the date it refills.
        self.assertEqual((server.accounts.AI_WEEK['medium'], server.accounts.AI_WEEK['pro']), (5_800, 17_400))
        self.assertEqual(server.CREDIT_COST['/api/ask'], 100); self.assertEqual(server.CREDIT_COST['/api/summary'], 200)
        # a summary costs by its length (owner, 3 Dec 2026): 10 / 50 / 100 pages, a short note, a huge book
        self.assertEqual([server.summary_credits(p * 2500) for p in (10, 50, 100)], [230, 550, 950])
        self.assertEqual((server.summary_credits(300), server.summary_credits(0), server.summary_credits(5_000_000)), (200, 200, 3000))
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'm@example.com', 'password': 'secret-pass-1'})[0], 201)
        server.get_accounts().grant_plan('m@example.com', 'medium', 30)
        token = self.call('GET', '/api/capabilities')[1]['token']
        with server.get_accounts().connect() as db:
            user = db.execute("SELECT id FROM users WHERE email='m@example.com'").fetchone()['id']
        earlier = int(time.time()) - 6 * 3600      # this week, outside the 5-hour window
        end = earlier + server.accounts.WEEK
        with mock.patch.dict(os.environ, {'QUOTA_MEDIUM_AI_WEEK': '300'}), mock.patch.object(server, 'payments_live', return_value=True):
            server.get_accounts().spend(user, 'ai', 200, earlier)
            ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})
            self.assertNotEqual(ask()[0], 429, 'the third of the week')
            ai = self.call('GET', '/api/auth/usage')[1]['quotas']['ai']
            self.assertEqual(ai['week'], {'used': 300, 'limit': 300, 'resetAt': end})
            self.assertEqual((ai['month']['limit'], ai['month']['used']), (server.accounts.AI_MONTH['medium'], 300), "the plan's credits per month, shown to the member")
            self.assertEqual(ai['used'], 100, 'the 5-hour window counts only its own')
            status, body = ask()
            self.assertEqual(status, 429)
            self.assertRegex(body['error'], r'^Kredit minggu ini sudah habis — terisi lagi \d+ \w+ \d{4}\. Beli kredit di halaman Akun, atau upgrade ke Pro\.$')
            status, body = self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token, 'Cookie': self.cookie + '; mf_lang=en'})
            self.assertRegex(body['error'], r"^This week's credits are used up — it refills on \w+ \d+, \d{4}\. Buy credits on the Account page, or upgrade to Pro\.$")
        # Pro: no upgrade offered, only credits; .env can lift the monthly limit.
        server.get_accounts().grant_plan('m@example.com', 'pro', 30)
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI_WEEK': '300'}), mock.patch.object(server, 'payments_live', return_value=True):
            status, body = self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})
            self.assertEqual(status, 429); self.assertNotIn('upgrade', body['error'])
            self.assertTrue(body['error'].endswith('Beli kredit di halaman Akun untuk lanjut sekarang.'))
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI_WEEK': 'none'}):
            self.assertNotIn('week', self.call('GET', '/api/auth/usage')[1]['quotas']['ai'])

    def test_ai_credits_go_on_past_the_month(self):
        # A Medium/Pro member buys an AI credit pack (Rupiah, once); paid, its questions are added and
        # spent only after the month's run out. Basic cannot buy one; dollars are refused.
        self.assertEqual({k: (p['questions'], p['amount']) for k, p in server.accounts.AI_PACKS.items()},
                         {'ai50': (5_000, 15_000), 'ai100': (10_000, 25_000), 'ai300': (30_000, 65_000), 'ai600': (60_000, 125_000)})
        mocked = mock.patch.dict(os.environ, {'MYFLIPBOOK_MOCK_PAYMENTS': '1'}); mocked.start(); self.addCleanup(mocked.stop)
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'c@example.com', 'password': 'secret-pass-1'})[0], 201)
        buy = lambda pack, currency='IDR': self.call('POST', '/api/billing/checkout', {'plan': pack, 'cycle': 'credit', 'currency': currency})
        status, body = buy('ai100')
        self.assertEqual(status, 403); self.assertIn('Medium atau Pro', body['error'])
        server.get_accounts().grant_plan('c@example.com', 'medium', 30)
        self.assertEqual(buy('ai100', 'USD')[0], 400, 'Rupiah only')
        self.assertEqual(buy('nope')[0], 400)
        packs = self.call('GET', '/api/billing/plans')[1]['aiPacks']
        self.assertEqual([(p['id'], p['questions'], p['amount']) for p in packs], [('ai50', 5_000, 15_000), ('ai100', 10_000, 25_000), ('ai300', 30_000, 65_000), ('ai600', 60_000, 125_000)])
        self.assertNotIn('ai100', [p['id'] for p in self.call('GET', '/api/billing/plans')[1]['plans']], 'not a plan on the price list')
        status, order = buy('ai100')
        self.assertEqual((status, order['amount']), (200, 25_000))
        store = server.get_accounts()
        self.assertTrue(store.mark_paid(order['orderId'], 25_000))
        self.assertFalse(store.mark_paid(order['orderId'], 25_000), 'credited once')
        with store.connect() as db:
            user = db.execute("SELECT id, plan, plan_expires_at FROM users WHERE email='c@example.com'").fetchone()
        self.assertEqual(user['plan'], 'medium', 'the plan stays as it was')
        self.assertEqual(store.ai_credits(user['id']), 10_000)
        [row] = self.call('GET', '/api/billing/orders')[1]['orders']
        self.assertEqual((row['plan'], row['cycle'], row['status']), ('ai100', 'credit', 'paid'))
        self.assertEqual(server.accounts.order_name(row), 'Kredit 10.000')
        import invoice
        self.assertTrue(invoice.build(dict(row, user_id=user['id'], reference=None), {'email': 'c@example.com', 'name': ''}, []).startswith(b'%PDF'))
        token = self.call('GET', '/api/capabilities')[1]['token']
        with mock.patch.dict(os.environ, {'QUOTA_MEDIUM_AI_WEEK': '100'}), mock.patch.object(server, 'payments_live', return_value=True):
            ask = lambda: self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token})[0]
            self.assertNotEqual(ask(), 429); self.assertEqual(store.ai_credits(user['id']), 10_000, 'the month first')
            self.assertNotEqual(ask(), 429); self.assertEqual(store.ai_credits(user['id']), 9_900, 'then the 100 credits of a question')
            ai = self.call('GET', '/api/auth/usage')[1]['quotas']['ai']
            self.assertEqual((ai['week']['used'], ai['credits']), (200, 9_900))
            with store.connect() as db:
                db.execute('UPDATE users SET ai_credits=0 WHERE id=?', (user['id'],))
            self.assertEqual(ask(), 429, 'no credits left')

    def test_ai_credits_go_past_the_5_hour_window(self):
        # Bought credits also pay past the 5-hour limit (owner, 4 Dec 2026); a Pro member is not told to upgrade to Pro.
        self.assertEqual(self.call('POST', '/api/auth/register', {'email': 'w@example.com', 'password': 'secret-pass-1'})[0], 201)
        store = server.get_accounts(); store.grant_plan('w@example.com', 'pro', 30)
        with store.connect() as db:
            user = db.execute("SELECT id FROM users WHERE email='w@example.com'").fetchone()['id']
            db.execute('UPDATE users SET ai_credits=150 WHERE id=?', (user,))
        token = self.call('GET', '/api/capabilities')[1]['token']
        with mock.patch.dict(os.environ, {'QUOTA_PRO_AI': '100'}), mock.patch.object(server, 'payments_live', return_value=True):
            ask = lambda lang='': self.call('POST', '/api/ask', {'text': {}, 'question': 'apa?'}, {'X-Build-Token': token, **({'Cookie': self.cookie + '; mf_lang=en'} if lang else {})})
            self.assertNotEqual(ask()[0], 429); self.assertEqual(store.ai_credits(user), 150, 'the window first')
            self.assertNotEqual(ask()[0], 429); self.assertEqual(store.ai_credits(user), 50, 'then the bought credits')
            status, body = ask()
            self.assertEqual(status, 429); self.assertEqual(store.ai_credits(user), 50, 'not enough left: nothing spent')
            self.assertRegex(body['error'], r'^Kredit AI per 5 jam habis untuk sementara — terisi lagi pukul \d\d:\d\d\. Beli kredit di halaman Akun untuk lanjut sekarang\.$')
            self.assertRegex(ask('en')[1]['error'], r'^Your AI credits for these 5 hours are used up — they refill at \d\d:\d\d\. Buy credits on the Account page to go on now\.$')

if __name__ == '__main__':
    unittest.main()
