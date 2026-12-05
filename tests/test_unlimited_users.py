"""Trial accounts in .env UNLIMITED_USERS: no 5-hour and no 7-day AI limit, their use still counted (owner, 5 Dec 2026)."""
import os
import sqlite3
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import accounts
import admin_server
import server


class UnlimitedUsersTest(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'UNLIMITED_USERS': ' 7 , Trial@Example.com '})
        self.env.start()

    def tearDown(self):
        self.env.stop()

    def test_listed_by_id_or_email(self):
        self.assertTrue(accounts.unlimited_ai({'id': 7, 'email': 'a@b.co', 'plan': 'pro'}))
        self.assertTrue(accounts.unlimited_ai({'id': 8, 'email': 'trial@example.com', 'plan': 'pro'}))
        self.assertFalse(accounts.unlimited_ai({'id': 9, 'email': 'other@example.com', 'plan': 'pro'}))
        self.assertFalse(accounts.unlimited_ai(None))
        with patch.dict(os.environ, {'UNLIMITED_USERS': ''}):
            self.assertFalse(accounts.unlimited_ai({'id': 7, 'email': 'a@b.co', 'plan': 'pro'}))

    def test_limits_lifted_only_for_them(self):
        free, other = {'id': 7, 'email': 'a@b.co', 'plan': 'pro'}, {'id': 9, 'email': 'o@b.co', 'plan': 'pro'}
        self.assertIsNone(server.ai_week_limit(free))
        self.assertIsNone(server.quota_limit(free, 'ai'))
        self.assertIsNotNone(server.ai_week_limit(other))
        self.assertIsNotNone(server.quota_limit(other, 'ai'))

    def test_past_the_limits_still_counted(self):
        spent = []
        store = SimpleNamespace(usage_in=lambda *_: (10 ** 9, 1), use_ai_credits=lambda *_: False, spend=lambda *a: spent.append(a))
        handler = SimpleNamespace(current_user=lambda: {'id': 7, 'email': 'a@b.co', 'plan': 'pro'}, path='/api/ask')
        with patch.object(server, 'hosted', return_value=True), patch.object(server, 'get_accounts', return_value=store):
            server.Handler.quota(handler, 'ai', 500)
            self.assertEqual(spent[0][:3], (7, 'ai', 500))
            handler.current_user = lambda: {'id': 9, 'email': 'o@b.co', 'plan': 'pro'}
            with self.assertRaises(accounts.AccountError) as caught:
                server.Handler.quota(handler, 'ai', 500)
        self.assertEqual(caught.exception.status, 429)

    def test_admin_row_reads_tanpa_batas(self):
        db = sqlite3.connect(':memory:')
        db.row_factory = sqlite3.Row
        db.execute('CREATE TABLE users (id INTEGER, email TEXT, plan TEXT, plan_expires_at INTEGER, ai_credits INTEGER)')
        db.execute("INSERT INTO users VALUES (7, 'a@b.co', 'pro', 4102444800, 0), (9, 'o@b.co', 'pro', 4102444800, 0)")
        rows = list(db.execute('SELECT * FROM users ORDER BY id'))
        usage = admin_server.ai_usage_rows(db, rows, 1_800_000_000)
        self.assertIsNone(usage[7]['week']['limit'])
        self.assertIsNone(usage[7]['window']['limit'])
        self.assertIsNotNone(usage[9]['week']['limit'])


if __name__ == '__main__':
    unittest.main()
