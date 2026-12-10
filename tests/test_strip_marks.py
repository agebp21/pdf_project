"""The marks a written section keeps: numbered sub-chapter headings stay, other markdown headings and bold go."""
import unittest

import server


class StripMarksTests(unittest.TestCase):
    def test_numbered_sub_chapter_headings_stay(self):
        text = '### 1.1 Judul\n\nisi\n\n#### 1.1.1 Pokok\nisi'
        self.assertEqual(server.strip_marks(text), text)

    def test_other_headings_and_bold_go_without_leftover_marks(self):
        self.assertEqual(server.strip_marks('## Judul\n### Penutup\n**tebal** isi'), 'Judul\nPenutup\ntebal isi')


if __name__ == '__main__':
    unittest.main()
