"""Journal search (OpenAlex): the request (title+abstract search, filters,
sort, key), results mapped to articles with links, abstracts rebuilt,
caching, rate-limit message, and the /api/journals route."""
import json
import os
from pathlib import Path
import sys
import threading
import unittest
import urllib.error
import urllib.request
from unittest import mock
from urllib.parse import unquote, parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

WORK = {
    'id': 'https://openalex.org/W123', 'display_name': '  Filsafat   Jawa dalam Novel ', 'publication_year': 2018,
    'doi': 'https://doi.org/10.1/abc', 'cited_by_count': 4, 'language': 'id',
    'authorships': [{'author': {'display_name': f'Penulis {n}'}} for n in range(10)] + [{'author': {'display_name': 'Penulis 0'}}],   # a repeat
    'primary_location': {'landing_page_url': 'https://jurnal.example/article/1', 'source': {'display_name': 'BAHAS', 'host_organization_name': 'UNIMED'}},
    'best_oa_location': {'pdf_url': 'https://jurnal.example/download/1.pdf', 'landing_page_url': 'https://jurnal.example/article/1', 'license': 'cc-by'},
    'open_access': {'is_oa': True},
    'abstract_inverted_index': {'Filsafat': [0], 'Jawa': [1], 'mengajarkan': [2], 'harmoni.': [3]},
}


def reply(data):
    response = mock.MagicMock()
    response.read.return_value = json.dumps(data).encode()
    response.__enter__.return_value = response
    return response


class JournalTests(unittest.TestCase):
    def setUp(self):
        server.JOURNAL_CACHE.clear()

    @unittest.skip('OpenAlex is switched off (anonymous search rate-limited, owner chose Crossref, 1 Dec 2026); keep for when it returns')
    def test_request_and_mapping(self):
        with mock.patch.dict(os.environ, {'OPENALEX_API_KEY': 'k1', 'OPENALEX_MAILTO': ''}), \
             mock.patch('urllib.request.urlopen', return_value=reply({'meta': {'count': 173}, 'results': [WORK, dict(WORK, best_oa_location=None, open_access={'is_oa': False}, abstract_inverted_index=None)]})) as call:
            out = server.openalex_search('filsafat, jawa', page=2, oa=True, year_from=2010, year_to=2024, lang='id', indonesia=True, sort='cited')
        query = parse_qs(urlsplit(call.call_args[0][0].full_url).query)
        filters = query['filter'][0].split(',')
        self.assertIn('is_oa:true', filters); self.assertIn('publication_year:2010-2024', filters)
        self.assertIn('language:id', filters); self.assertIn('institutions.country_code:id', filters)
        self.assertIn('title_and_abstract.search.exact:filsafat  jawa', filters, 'exact words in title + abstract; commas would split the filter')
        self.assertEqual((query['sort'][0], query['page'][0], query['api_key'][0]), ('cited_by_count:desc', '2', 'k1'))
        self.assertNotIn('mailto', query)
        self.assertEqual(out['total'], 173)
        first, closed = out['results']
        self.assertEqual(first['title'], 'Filsafat Jawa dalam Novel')
        self.assertEqual((len(first['authors']), first['moreAuthors']), (8, 2))
        self.assertEqual((first['journal'], first['publisher'], first['year'], first['license']), ('BAHAS', 'UNIMED', 2018, 'cc-by'))
        self.assertEqual(first['pdf'], 'https://jurnal.example/download/1.pdf')
        self.assertEqual(first['abstract'], 'Filsafat Jawa mengajarkan harmoni.')
        self.assertEqual((closed['pdf'], closed['oa'], closed['abstract']), ('', False, ''))
        self.assertEqual(closed['link'], 'https://jurnal.example/article/1', 'falls back to the publisher page')

    def test_crossref_search_mapping_and_sort(self):
        """Journal search goes to Crossref (OpenAlex rate-limits anonymous search): CC licence = open access,
        clean titles, short licence labels, and the sort options."""
        item = {'DOI': '10.1/x', 'title': ['&lt;b&gt;Seni  Kontemporer&lt;/b&gt;'], 'author': [{'given': 'Ayu', 'family': 'Sari'}],
                'container-title': ['Jurnal Seni'], 'publisher': 'UNY', 'issued': {'date-parts': [[2024]]}, 'is-referenced-by-count': 3,
                'license': [{'URL': 'https://creativecommons.org/licenses/by-sa/4.0/'}], 'abstract': '<jats:p>Isi.</jats:p>'}
        closed = dict(item, DOI='10.1/y', license=[{'URL': 'https://publisher.example/terms'}])
        with mock.patch('urllib.request.urlopen', return_value=reply({'message': {'total-results': 2, 'items': [item, closed]}})) as call:
            out = server.journal_search('seni', page=1, oa=True, year_from=2020, year_to=2024, sort='cited')
        query = parse_qs(urlsplit(call.call_args[0][0].full_url).query)
        filters = query['filter'][0].split(',')
        self.assertIn('has-license:true', filters); self.assertIn('from-pub-date:2020-01-01', filters); self.assertIn('until-pub-date:2024-12-31', filters)
        self.assertEqual((query['sort'][0], query['order'][0]), ('is-referenced-by-count', 'desc'))
        self.assertEqual(len(out['results']), 1, 'without a Creative Commons licence it is not open access')
        first = out['results'][0]
        self.assertEqual((first['title'], first['license'], first['licenseUrl']), ('Seni Kontemporer', 'cc-by-sa 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'))
        self.assertEqual((first['authors'], first['year'], first['doi']), (['Ayu Sari'], 2024, 'https://doi.org/10.1/x'))
        self.assertEqual(server.cc_label('https://creativecommons.org/publicdomain/zero/1.0/'), 'cc0')
        with mock.patch('urllib.request.urlopen', return_value=reply({'message': {'items': []}})) as call:
            server.journal_search('seni', sort='relevance')
        self.assertNotIn('sort', parse_qs(urlsplit(call.call_args[0][0].full_url).query), 'relevance is the default order')

    def test_doaj_filters_mapping_and_merge(self):
        """DOAJ joins Crossref: country/language filters (DOAJ alone), same DOI once, newest by year."""
        doaj_item = {'bibjson': {'title': 'Tari &lt;i&gt;Bedhaya&lt;/i&gt;', 'year': '2025', 'author': [{'name': 'Sri Lestari'}],
            'identifier': [{'type': 'doi', 'id': '10.1/x'}], 'abstract': 'Isi.', 'start_page': '1', 'end_page': '9',
            'link': [{'type': 'fulltext', 'url': 'https://jurnal.example/view/1', 'content_type': 'HTML'}],
            'journal': {'title': 'Mudra', 'publisher': 'ISI Denpasar', 'language': ['ID'], 'country': 'ID', 'volume': '3', 'number': '2'}}}
        cross_item = {'DOI': '10.1/X', 'title': ['Duplicate'], 'container-title': ['J'], 'issued': {'date-parts': [[2020]]},
                      'license': [{'URL': 'https://creativecommons.org/licenses/by/4.0/'}]}
        cross_new = dict(cross_item, DOI='10.1/z', title=['Baru'], issued={'date-parts': [[2026]]})
        cross_typo = dict(cross_item, DOI='10.1/t', title=['Salah ketik'], issued={'date-parts': [[2055]]})
        def answer(request, timeout=0):
            url = request.full_url
            return reply({'total': 1, 'results': [doaj_item]} if 'doaj.org' in url else {'message': {'total-results': 3, 'items': [cross_item, cross_new, cross_typo]}})
        with mock.patch('urllib.request.urlopen', side_effect=answer) as call:
            out = server.journal_search('tari jawa', sort='newest')
        self.assertEqual([r['title'] for r in out['results']], ['Baru', 'Tari Bedhaya', 'Salah ketik'], 'newest first; the Crossref copy of 10.1/x dropped; year 2055 is not newest')
        first = [r for r in out['results'] if r['source'] == 'doaj'][0]
        self.assertEqual((first['journal'], first['year'], first['pages'], first['oa'], first['doi'], first['link']),
                         ('Mudra', 2025, '1-9', True, 'https://doi.org/10.1/x', 'https://jurnal.example/view/1'))
        urls = [c.args[0].full_url for c in call.call_args_list]
        doaj = unquote(next(u for u in urls if 'doaj.org' in u))
        self.assertIn('(tari jawa)', doaj); self.assertIn('sort=bibjson.year.exact:desc', doaj)
        server.JOURNAL_CACHE.clear()
        with mock.patch('urllib.request.urlopen', side_effect=answer) as call:
            server.journal_search('Tari AND (Bali)', lang='id', indonesia=True, year_from=2020)
        urls = [unquote(c.args[0].full_url) for c in call.call_args_list]
        self.assertEqual(len(urls), 1, 'country/language: DOAJ alone')
        self.assertIn('(tari and bali) AND bibjson.journal.country:ID AND bibjson.journal.language:ID AND bibjson.year:[2020 TO *]', urls[0])
        server.JOURNAL_CACHE.clear()
        def doaj_down(request, timeout=0):
            if 'doaj.org' in request.full_url:
                raise urllib.error.HTTPError('u', 503, 'Down', {}, None)
            return answer(request)
        with mock.patch('urllib.request.urlopen', side_effect=doaj_down):
            out = server.journal_search('tari jawa')
        self.assertEqual({r['source'] for r in out['results']}, {'crossref'}, 'one source down: the other still answers')

    def test_doaj_article_page_helps_find_the_pdf(self):
        """A DOAJ article without a DOI is known by its page; the page is read for its PDF link."""
        self.assertEqual(server.journal_candidates('page:x', '', '', 'https://jurnal.example/index.php/j/article/view/1'),
                         ['https://jurnal.example/index.php/j/article/view/1'])
        with self.assertRaises(ValueError):
            server.journal_pdf('', '', '', 'ftp://nope')
        with mock.patch.object(server, 'probe_pdf', return_value=(True, 1234, '', 'https://jurnal.example/download/1.pdf')):
            found = server.journal_pdf('', '', '', 'https://jurnal.example/index.php/j/article/view/1')
        self.assertTrue(found['pdf'])

    def test_cache_and_rate_limit(self):
        with mock.patch('urllib.request.urlopen', return_value=reply({'meta': {'count': 1}, 'results': [WORK]})) as call:
            server.journal_search('padi'); server.journal_search('padi')
        self.assertEqual(call.call_count, 2, 'DOAJ + Crossref once; the same search again is served from the cache')
        error = urllib.error.HTTPError('u', 429, 'Too Many', {}, None)
        with mock.patch('urllib.request.urlopen', side_effect=error):
            with self.assertRaisesRegex(RuntimeError, 'Batas pencarian'):
                server.journal_search('jagung')

    def test_abstract_is_cut_on_a_word(self):
        index = {f'kata{n}': [n] for n in range(400)}
        text = server.abstract_text(index, limit=50)
        self.assertTrue(text.endswith('…')); self.assertLessEqual(len(text), 51)

    def test_pdf_links_on_an_article_page(self):
        html = ('<meta name="citation_pdf_url" content="https://j.example/index.php/jp/article/view/12/34">'
                '<a href="/index.php/jp/article/view/12/35">PDF</a>')
        links = server.pdf_links_in(html, 'https://j.example/index.php/jp/article/view/12')
        self.assertIn('https://j.example/index.php/jp/article/download/12/34', links, 'OJS viewer page -> download')
        self.assertIn('https://j.example/index.php/jp/article/download/12/35', links)
        self.assertLessEqual(len(links), 6)

    def test_journal_pdf_follows_the_page_to_the_real_pdf(self):
        server.JOURNAL_PDF_CACHE.clear()
        page = '<meta content="https://j.example/article/view/1/2" name="citation_pdf_url">'
        probes = {'https://doi.org/10.1/abc': (False, 0, page, 'https://j.example/article/view/1'),
                  'https://j.example/article/download/1/2': (True, 4096, '', 'https://j.example/article/download/1/2')}
        with mock.patch.object(server, 'journal_candidates', return_value=['https://doi.org/10.1/abc']),                 mock.patch.object(server, 'probe_pdf', side_effect=lambda u: probes.get(u, (False, 0, '', u))):
            self.assertEqual(server.journal_pdf('W123'), {'pdf': 'https://j.example/article/download/1/2', 'size': 4096})
        with self.assertRaises(ValueError):
            server.journal_pdf('../etc')
        server.JOURNAL_PDF_CACHE.clear()
        with mock.patch.object(server, 'journal_candidates', return_value=['https://x.example/page']),                 mock.patch.object(server, 'probe_pdf', return_value=(False, 0, '', 'https://x.example/page')):
            self.assertEqual(server.journal_pdf('W9'), {'pdf': '', 'size': 0}, 'a web page is never handed over as the PDF')

    def test_route(self):
        httpd = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True); thread.start()
        base = f'http://127.0.0.1:{httpd.server_port}/api/journals'
        def get(query):
            try:
                with urllib.request.urlopen(base + query) as response:
                    return response.status, json.loads(response.read())
            except urllib.error.HTTPError as error:
                with error:
                    return error.code, json.loads(error.read())
        try:
            with mock.patch.object(server, 'journal_search', return_value={'total': 0, 'page': 1, 'results': []}) as search:
                self.assertEqual(get('?q=a')[0], 400, 'too short')
                self.assertEqual(get('?q=filsafat%20jawa&page=99&oa=0&from=2015&to=abc&id=1&lang=id&sort=bogus')[0], 200)
                args, kwargs = search.call_args
                self.assertEqual(args, ('filsafat jawa', 50))
                self.assertEqual(kwargs, dict(oa=False, year_from=2015, year_to=None, lang='id', indonesia=True, sort='relevance'))
            with mock.patch.object(server, 'journal_search', side_effect=RuntimeError('Batas pencarian harian tercapai.')):
                status, body = get('?q=padi')
                self.assertEqual(status, 502); self.assertIn('Batas', body['error'])
        finally:
            httpd.shutdown(); httpd.server_close(); thread.join()


if __name__ == '__main__':
    unittest.main()
