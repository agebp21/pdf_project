"""/harga: Medium and Pro broken down in AI credits (owner, 1 Dec 2026), from the same settings the
server enforces, so the page and the limits never disagree."""
import os
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import accounts
import seo


class PlanBreakdownTests(unittest.TestCase):
    def test_numbers_follow_the_settings(self):
        page = seo.harga_html()
        self.assertIn('id="rincian"', page)
        for plan in ('medium', 'pro'):
            self.assertIn(f'{seo._num(accounts.ai_limit(plan, "week"))} kredit', page)
            self.assertIn(f'{seo._num(accounts.ai_limit(plan, "window"))} kredit', page)
        self.assertIn('5.800 kredit', page); self.assertIn('17.400 kredit', page)      # owner, 2 Dec 2026
        self.assertNotIn('± 58 pertanyaan', page); self.assertNotIn('± 174 pertanyaan', page)      # owner, 2 Dec 2026: no question counts under the credits
        self.assertNotIn('Pemakaian kredit per fitur', page); self.assertNotIn('kredit tambahan', page)   # taken out (owner, 1 Dec 2026)
        self.assertNotIn('35.000', page); self.assertNotIn('60.000', page)   # summary words stay ours (owner, 2026-10-20)
        self.assertIn('50 buku · 1 GB', page); self.assertIn('200 buku · 5 GB', page)
        self.assertIn('400.000 karakter', page); self.assertNotIn('tanpa AI', page)
        self.assertIn('150 bagian', page); self.assertIn('400 bagian', page)   # Gemini's voice per month

    def test_costs_match_the_server(self):
        import server
        for route, cost in seo.CREDIT_COST.items():
            self.assertEqual(server.CREDIT_COST[route], cost, route)
        self.assertEqual(server.CREDIT_PER_PAGE, seo.CREDIT_PER_PAGE)

    def test_env_override_shows(self):
        with mock.patch.dict(os.environ, {'QUOTA_PRO_TRANSLATE': '900000'}):
            self.assertEqual(seo.plan_numbers('pro')['translate'], 900000)


if __name__ == '__main__':
    unittest.main()
