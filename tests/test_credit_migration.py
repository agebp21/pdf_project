"""AI credits (owner, 1 Dec 2026): balances and this month's AI use were counted in questions; on the
first start after the change they are multiplied by accounts.CREDIT_SCALE, once."""
import json
import os
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import accounts


class CreditMigrationTests(unittest.TestCase):
    def test_old_balances_become_credits_once(self):
        with tempfile.TemporaryDirectory() as folder:
            quotas = Path(folder) / 'ai-quotas.json'
            with mock.patch.dict(os.environ, {'MYFLIPBOOK_AI_QUOTAS_FILE': str(quotas)}):
                path = Path(folder) / 'accounts.db'
                store = accounts.Accounts(path, accounts.MockProvider())
                store.register('a@example.com', 'secret-pass-1')
                with store.connect() as db:
                    user = db.execute("SELECT id FROM users").fetchone()['id']
                    db.execute('UPDATE users SET ai_credits=7 WHERE id=?', (user,))
                    db.execute("DELETE FROM meta WHERE key='ai_credits_v2'")          # as before the change
                store.spend(user, 'ai', 3, int(time.time()))
                store.spend(user, 'office', 2, int(time.time()))
                quotas.write_text(json.dumps({'medium_month': 300, 'medium_window': 50, 'pro_month': 700, 'pro_window': 150}))
                again = accounts.Accounts(path, accounts.MockProvider())
                self.assertEqual(again.ai_credits(user), 700)
                self.assertEqual(again.usage_in(user, 'ai', 0)[0], 300)
                self.assertEqual(again.usage_in(user, 'office', 0)[0], 2, 'other allowances stay as they were')
                self.assertEqual(json.loads(quotas.read_text())['pro_month'], 70_000, "the admin's limits too")
                accounts.Accounts(path, accounts.MockProvider())
                self.assertEqual(again.ai_credits(user), 700, 'only once')
                self.assertEqual(json.loads(quotas.read_text())['pro_month'], 70_000)

    def test_a_new_database_is_left_alone(self):
        with tempfile.TemporaryDirectory() as folder:
            quotas = Path(folder) / 'ai-quotas.json'
            quotas.write_text(json.dumps({'medium_month': 25_000, 'medium_window': 5_000, 'pro_month': 75_000, 'pro_window': 15_000}))
            with mock.patch.dict(os.environ, {'MYFLIPBOOK_AI_QUOTAS_FILE': str(quotas)}):
                accounts.Accounts(Path(folder) / 'accounts.db', accounts.MockProvider())
            self.assertEqual(json.loads(quotas.read_text())['pro_month'], 75_000)


if __name__ == '__main__':
    unittest.main()
