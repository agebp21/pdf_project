"""The Flipbook's 🌐 Translate with AI (owner, 1 Dec 2026): nine target languages for AI,
the offline translator stays ID / EN / MS, and editions in the new languages are kept."""
import json
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class AiTranslateLanguageTests(unittest.TestCase):
    def test_languages(self):
        self.assertEqual(set(server.AI_TRANSLATE_LANGUAGES), {'id-ID', 'en-US', 'ms-MY', 'ar-SA', 'zh-CN', 'ja-JP', 'ko-KR', 'es-ES'})
        self.assertEqual(set(server.TRANSLATE_LANGUAGES), {'id-ID', 'en-US', 'ms-MY'}, 'summaries and the free machine unchanged')
        self.assertEqual(set(server.EDITION_LANGS), set(server.AI_TRANSLATE_LANGUAGES))

    def test_prompt_names_the_language(self):
        with mock.patch.object(server, 'ai_chat', return_value=json.dumps({'0': '日本語の本'})) as chat:
            out = server.translate_pages({'0': 'Buku bahasa Indonesia.'}, 'ja-JP')
        self.assertEqual(out, {'0': '日本語の本'})
        self.assertIn('Bahasa Jepang', chat.call_args[0][0])

    def test_editions_in_new_languages(self):
        self.assertEqual(server.validate_versions({'ja-JP': [1, 0], 'ar-SA': [2]}, 3, 'id-ID'), {'ja-JP': [0, 1], 'ar-SA': [2]})
        with self.assertRaises(ValueError):
            server.validate_versions({'fr-FR': [0]}, 3, 'id-ID')
        with self.assertRaises(ValueError):
            server.validate_versions({'id-ID': [0]}, 3, 'id-ID')


if __name__ == '__main__':
    unittest.main()
