"""Batalkan langganan (owner, 5 Dec 2026): the plan stays active until its end date, nothing is refunded or charged again."""
import contextlib
import io
import sqlite3
import unittest
import urllib.error

import accounts
import server
from test_accounts import AccountsBase, Client, FakeResponse


class CancelPlanTests(AccountsBase):
    def member(self, email, plan=None):
        client = Client(self.base)
        client.call('POST', '/api/auth/register', {'email': email, 'password': 'rahasia-123', 'name': 'Budi'})
        if plan:
            server.ACCOUNTS.grant_plan(email, plan, 30)
        return client

    def me(self, client):
        return client.call('GET', '/api/auth/me')[1]['user']

    def test_cancel_keeps_the_plan_until_its_end(self):
        client = self.member('cancel@b.co', 'pro')
        before = self.me(client)
        self.assertIsNone(before['planCancelledAt'])
        status, body, _ = client.call('POST', '/api/billing/cancel', {})
        self.assertEqual(status, 200)
        user = body['user']
        self.assertEqual((user['plan'], user['planExpiresAt']), ('pro', before['planExpiresAt']))
        self.assertIsInstance(user['planCancelledAt'], int)
        self.assertEqual(self.me(client)['planCancelledAt'], user['planCancelledAt'])
        again = client.call('POST', '/api/billing/cancel', {})[1]['user']
        self.assertEqual(again['planCancelledAt'], user['planCancelledAt'], 'cancelling twice changes nothing')

    def test_paying_again_undoes_the_cancellation(self):
        client = self.member('renew@b.co', 'pro')
        client.call('POST', '/api/billing/cancel', {})
        order = client.call('POST', '/api/billing/checkout', {'plan': 'pro', 'cycle': 'monthly'})[1]
        self.assertEqual(client.call('POST', '/api/billing/mock/pay', {'orderId': order['orderId']})[0], 200)
        self.assertIsNone(self.me(client)['planCancelledAt'])

    def test_nothing_to_cancel(self):
        self.assertEqual(self.member('basic@b.co').call('POST', '/api/billing/cancel', {})[0], 400)
        self.assertEqual(Client(self.base).call('POST', '/api/billing/cancel', {})[0], 401)

    def test_expired_plan_hides_the_cancellation(self):
        client = self.member('old@b.co', 'pro')
        client.call('POST', '/api/billing/cancel', {})
        with contextlib.closing(sqlite3.connect(server.ACCOUNTS.path)) as db, db:
            db.execute("UPDATE users SET plan_expires_at=1 WHERE email='old@b.co'")
        user = self.me(client)
        self.assertEqual((user['plan'], user['planCancelledAt']), ('basic', None))


class LemonSqueezyCancelTests(AccountsBase):
    requests = []
    answer = None

    @staticmethod
    def opener(request, timeout):
        LemonSqueezyCancelTests.requests.append(request)
        if LemonSqueezyCancelTests.answer:
            raise urllib.error.HTTPError(request.full_url, LemonSqueezyCancelTests.answer, 'x', {}, io.BytesIO(b'{}'))
        return FakeResponse({'data': {'type': 'subscriptions', 'id': '9001', 'attributes': {'cancelled': True}}})

    usd_provider = accounts.LemonSqueezyProvider('ls-api', '4242', 'whsec', {('medium', 'monthly'): '111'}, opener=opener.__func__)

    def subscribe(self, email, sub):
        client = Client(self.base)
        client.call('POST', '/api/auth/register', {'email': email, 'password': 'rahasia-123'})
        server.ACCOUNTS.grant_plan(email, 'medium', 30)
        user_id = client.call('GET', '/api/auth/me')[1]['user']['id']
        with contextlib.closing(sqlite3.connect(server.ACCOUNTS.path)) as db, db:
            db.execute("INSERT INTO subscriptions VALUES('lemonsqueezy', ?, ?, 'medium', 'monthly', NULL, 1)", (sub, user_id))
        return client

    def test_renewals_stopped_at_lemon_squeezy(self):
        LemonSqueezyCancelTests.answer = None
        client = self.subscribe('usd-cancel@b.co', '9001')
        status, body, _ = client.call('POST', '/api/billing/cancel', {})
        self.assertEqual(status, 200)
        request = self.requests[-1]
        self.assertEqual((request.get_method(), request.full_url), ('DELETE', 'https://api.lemonsqueezy.com/v1/subscriptions/9001'))
        self.assertEqual(request.get_header('Authorization'), 'Bearer ls-api')
        self.assertIsNotNone(body['user']['planCancelledAt'])

    def test_gateway_error_is_not_a_cancellation(self):
        client = self.subscribe('usd-err@b.co', '9002')
        LemonSqueezyCancelTests.answer = 500
        try:
            self.assertEqual(client.call('POST', '/api/billing/cancel', {})[0], 502)
            self.assertIsNone(client.call('GET', '/api/auth/me')[1]['user']['planCancelledAt'])
            LemonSqueezyCancelTests.answer = 404              # already ended there: counts as stopped
            self.assertEqual(client.call('POST', '/api/billing/cancel', {})[0], 200)
        finally:
            LemonSqueezyCancelTests.answer = None


if __name__ == '__main__':
    unittest.main()
