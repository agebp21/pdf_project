"""Extra My Library space (owner, 2 Dec 2026): bought once in Rupiah, adds to the plan's space while a paid plan
is active; the plan's own limits are untouched."""
from pathlib import Path
import sys
import tempfile
import time
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import accounts
import library

MB = library.MB


class StoragePackTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.store = accounts.Accounts(Path(self.folder.name) / 'a.db', accounts.MockProvider())
        self.store.register('a@example.com', 'secret-pass-1')
        with self.store.connect() as db:
            self.uid = db.execute('SELECT id FROM users').fetchone()['id']
            db.execute("UPDATE users SET plan='medium', plan_expires_at=? WHERE id=?", (int(time.time()) + 86400, self.uid))
        self.lib = library.Library(self.store, Path(self.folder.name) / 'lib')
        self.row = dict(id=self.uid, plan='medium', planName='Medium', email='a@example.com', name='A')

    def order(self, plan):
        order_id = f'MF-{plan}-1'
        with self.store.connect() as db:
            db.execute('INSERT INTO orders(id, user_id, plan, cycle, amount, currency, status, provider, created_at) VALUES(?,?,?,?,?,?,?,?,?)',
                       (order_id, self.uid, plan, 'credit', accounts.PACKS[plan]['amount'], 'IDR', 'pending', 'mock', int(time.time())))
        return order_id

    def test_a_paid_pack_adds_space_once(self):
        base = self.lib.usage(self.row)['maxBytes']
        order = self.order('disk5')
        self.assertTrue(self.store.mark_paid(order))
        self.assertFalse(self.store.mark_paid(order), 'idempotent')
        use = self.lib.usage(self.row)
        self.assertEqual(use['maxBytes'], base + 5 * 1024 * MB)
        self.assertEqual(use['extraBytes'], 5 * 1024 * MB)
        self.assertEqual(use['planBytes'], base)

    def test_basic_keeps_no_library_even_with_space(self):
        self.store.mark_paid(self.order('disk20'))
        self.assertEqual(self.lib.usage(dict(id=self.uid, plan='basic'))['maxBytes'], 0)

    def test_only_paid_members_can_buy(self):
        basic = dict(self.row, plan='basic')
        with self.assertRaises(accounts.AccountError) as cause:
            self.store.checkout(basic, 'disk5', 'credit')
        self.assertEqual(cause.exception.status, 403)

    def test_names_and_prices(self):
        self.assertEqual(accounts.order_name({'plan': 'disk20', 'cycle': 'credit'}), 'Ruang Library +20 GB')
        self.assertEqual((accounts.STORAGE_PACKS['disk5']['amount'], accounts.STORAGE_PACKS['disk20']['amount']), (15_000, 49_000))


if __name__ == '__main__':
    unittest.main()
