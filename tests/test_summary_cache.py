"""Summaries are cached (owner, 2 Dec 2026): the same request is answered from memory, a different one is not,
and a failure is never kept."""
import os
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class SummaryCacheTests(unittest.TestCase):
    def setUp(self):
        server.SUMMARY_CACHE.clear()
        env = mock.patch.dict(os.environ, {'SUMMARY_CACHE_HOURS': '24'}); env.start(); self.addCleanup(env.stop)

    def test_the_same_request_calls_gemini_once(self):
        with mock.patch.object(server, 'summarize_book', return_value={'lang': 'id-ID', 'text': 'Ringkas.'}) as call:
            first = server.summarize_cached('Buku', 'isi buku', 'id-ID', 'sedang', '', [], '', False)
            second = server.summarize_cached('Buku', 'isi buku', 'id-ID', 'sedang', '', [], '', False)
        self.assertEqual(call.call_count, 1)
        self.assertEqual(first, second)
        second['text'] = 'diubah'                               # a caller's edit never changes what is kept
        with mock.patch.object(server, 'summarize_book') as other:
            again = server.summarize_cached('Buku', 'isi buku', 'id-ID', 'sedang', '', [], '', False)
        self.assertEqual(again['text'], 'Ringkas.'); other.assert_not_called()

    def test_other_text_length_or_style_is_a_new_request(self):
        with mock.patch.object(server, 'summarize_book', return_value={'lang': 'id-ID', 'text': 'x'}) as call:
            server.summarize_cached('B', 'satu', 'id-ID', 'sedang', '', [], '', False)
            server.summarize_cached('B', 'dua', 'id-ID', 'sedang', '', [], '', False)
            server.summarize_cached('B', 'satu', 'id-ID', 'singkat', '', [], '', False)
            server.summarize_cached('B', 'satu', 'id-ID', 'sedang', '', [], 'santai', False)
        self.assertEqual(call.call_count, 4)

    def test_a_failure_is_not_kept(self):
        with mock.patch.object(server, 'summarize_book', side_effect=[RuntimeError('sibuk'), {'lang': 'id-ID', 'text': 'ok'}]) as call:
            with self.assertRaises(RuntimeError):
                server.summarize_cached('B', 't', 'id-ID', 'sedang', '', [], '', False)
            self.assertEqual(server.summarize_cached('B', 't', 'id-ID', 'sedang', '', [], '', False)['text'], 'ok')
        self.assertEqual(call.call_count, 2)

    def test_it_can_be_turned_off(self):
        with mock.patch.dict(os.environ, {'SUMMARY_CACHE_HOURS': '0'}), \
                mock.patch.object(server, 'summarize_book', return_value={'lang': 'id-ID', 'text': 'x'}) as call:
            server.summarize_cached('B', 't', 'id-ID', 'sedang', '', [], '', False)
            server.summarize_cached('B', 't', 'id-ID', 'sedang', '', [], '', False)
        self.assertEqual(call.call_count, 2)


if __name__ == '__main__':
    unittest.main()
