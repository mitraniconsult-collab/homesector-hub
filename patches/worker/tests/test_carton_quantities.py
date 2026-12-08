import csv
import tempfile
import unittest
from pathlib import Path

from export_carton_quantities import carton_quantity, export


class CartonReportTests(unittest.TestCase):
    def test_quantity_is_strict(self):
        for raw in (None, '', True, False, 0, '0', -1, 2.5, '2.5', '12 pcs', [], {}):
            with self.subTest(raw=raw):
                self.assertIsNone(carton_quantity(raw))
        self.assertEqual(carton_quantity(' 06 '), 6)
        self.assertEqual(carton_quantity(1), 1)

    def test_catalogue_export_and_duplicate_conflicts(self):
        rows = [
            {'codeArticle': '0001', 'conditionnement': 6, 'nbPiecesMin': 12, 'libelle': 'Купа'},
            {'codeArticle': 'x', 'conditionnement': 4},
            {'codeArticle': ' X ', 'conditionnement': 5},
            {'codeArticle': 'Z', 'qteDispo': 60, 'nbArtPalette': 120},
            {'codeArticle': 'i', 'conditionnement': True},
            {'codeArticle': 'B', 'conditionnement': 7},
            {'codeArticle': 'a', 'libelle': '=1+2', 'conditionnement': 1},
            {'codeArticle': '0001', 'conditionnement': '6'},
        ]

        def fetch(observe_row):
            for row in rows:
                observe_row(row)
            return {r['codeArticle'].strip().upper(): r for r in reversed(rows)}, {'B'}, ''

        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'test.csv'
            self.assertEqual(export(path, fetch), 0)
            self.assertTrue(path.read_bytes().startswith(b'\xef\xbb\xbf'))
            with path.open(encoding='utf-8-sig') as f:
                out = {r['sku']: r for r in csv.DictReader(f)}
        self.assertEqual(out['0001']['units_per_carton'], '6')
        self.assertEqual(out['0001']['carton_5_plus'], 'YES')
        self.assertEqual(out['Z']['carton_5_plus'], '')
        self.assertEqual(out['0001']['title'], 'Купа')
        self.assertEqual(out['A']['title'], "'=1+2")
        self.assertEqual(out['A']['units_per_carton'], '1')
        self.assertEqual(out['Z']['status'], 'REVIEW_MISSING')
        self.assertEqual(out['I']['status'], 'REVIEW_INVALID')
        for sku in ('B', 'X'):
            self.assertEqual(out[sku]['status'], 'REVIEW_CONFLICT')
            self.assertEqual(out[sku]['units_per_carton'], '')

    def test_partial_or_unmapped_catalogue_is_not_success(self):
        for present in (False, True):
            with self.subTest(present=present), tempfile.TemporaryDirectory() as d:
                row = {'codeArticle': 'X', 'conditionnement': 4} if present else {'codeArticle': 'X'}
                def fetch(observe_row):
                    observe_row(row)
                    return {'X': row}, set(), 'incomplete' if present else ''
                path = Path(d) / 'test.csv'
                self.assertEqual(export(path, fetch), 1)
                self.assertTrue(path.is_file())

    def test_paginated_catalogue_keeps_duplicate_packaging_for_review(self):
        from unittest.mock import Mock, patch
        from import_products import fetch_catalog

        def response(rows):
            r = Mock()
            r.json.return_value = {'totalResults': 3, 'results': rows}
            return r

        session = Mock()
        session.post.side_effect = [
            response([{'codeArticle': 'A', 'conditionnement': 6}]),
            response([{'codeArticle': 'A', 'conditionnement': 8},
                      {'codeArticle': 'B', 'conditionnement': 4}]),
            response([]),
        ]
        with patch('import_products.time.sleep'), tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'test.csv'
            self.assertEqual(export(path, lambda **kwargs: fetch_catalog(session, 'fixture', **kwargs)), 0)
            with path.open(encoding='utf-8-sig') as file:
                rows = list(csv.DictReader(file))
        self.assertEqual([r['status'] for r in rows], ['REVIEW_CONFLICT', 'CONFIRMED'])
        self.assertEqual(rows[1]['units_per_carton'], '4')
        self.assertEqual(rows[1]['carton_5_plus'], 'NO')

        self.assertEqual([call.kwargs['json']['page'] for call in session.post.call_args_list], [1, 2, 3])

    def test_exact_threshold(self):
        from export_carton_quantities import report_rows
        rows = list(report_rows({'A': {}, 'B': {}}, set(), {'A': {4}, 'B': {5}}, set()))
        self.assertEqual([x['carton_5_plus'] for x in rows], ['NO', 'YES'])
