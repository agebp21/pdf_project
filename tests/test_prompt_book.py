"""Prompt-only publishing must not impersonate a PDF source."""
import unittest
from unittest import mock

import server


class PromptBookTests(unittest.TestCase):
    def test_outline_and_section_without_sources(self):
        data = {'createFromPrompt': 'outline', 'prompt': 'Buatkan buku tentang sejarah Kerajaan Majapahit',
                'question': 'Susun kerangka buku tentang Majapahit', 'title': 'Sejarah Majapahit', 'language': 'id'}
        with mock.patch.object(server, 'ai_chat', return_value='1. Awal Kerajaan Majapahit\n2. Masa Kejayaan') as chat:
            self.assertIn('Awal Kerajaan', server.create_from_prompt(data))
        system, user = chat.call_args.args[:2]
        self.assertIn('Jangan mengarang sitasi', system)
        self.assertIn('Majapahit', user)
        self.assertIn('sebanyak yang diminta pengguna', system); self.assertIn('paling banyak 30', system)
        data['createFromPrompt'] = 'section'
        with mock.patch.object(server, 'ai_chat', return_value='Majapahit berkembang di Jawa Timur.') as chat:
            self.assertIn('Jawa Timur', server.create_from_prompt(data))
        self.assertIn('HANYA isi bagian', chat.call_args.args[0])

    def test_prompt_required(self):
        with self.assertRaisesRegex(ValueError, 'topik'):
            server.create_from_prompt({'createFromPrompt': 'outline', 'prompt': '', 'question': 'Buatkan kerangka Majapahit'})


if __name__ == '__main__':
    unittest.main()
