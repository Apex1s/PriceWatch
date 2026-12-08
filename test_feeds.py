"""Offline connector contract. Run: python -B -m unittest -v test_feeds"""
import io
import json
import math
from datetime import date
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
FIELDS = {'id', 'name', 'unit', 'basis', 'source_url', 'license', 'points'}


class FeedTests(unittest.TestCase):
    def setUp(self):
        import feeds
        self.feeds = feeds
        class TestDate(date):
            @classmethod
            def today(cls):
                return cls(2026, 12, 8)
        self.addCleanup(patch.stopall)
        patch.object(feeds, 'date', TestDate).start()
        self.markets = json.loads((ROOT / 'markets.json').read_text())
        self.series = [dict(seriesID=m['id'], data=[
            dict(year='2024', period='M03', value='123.456'),
            dict(year='2024', period='M13', value='999'),
            dict(year='2024', period='M01', value='100')]) for m in self.markets]

    def run_load(self, status='REQUEST_SUCCEEDED', message=None):
        payload = dict(status=status, message=message or [], Results=dict(series=self.series[::-1]))
        with patch.object(self.feeds._opener, 'open', return_value=io.BytesIO(json.dumps(payload).encode())) as get:
            result = self.feeds.load()
            get.assert_called_once()
            request = get.call_args.args[0]
            query = json.loads(request.data)
            self.assertEqual(request.full_url, 'https://api.bls.gov/publicAPI/v2/timeseries/data/')
            self.assertEqual(query['seriesid'], [m['id'] for m in self.markets])
            self.assertNotIn('registrationkey', query)
            self.assertTrue(0 < get.call_args.kwargs['timeout'] <= 15)
        return result

    def test_live_contract(self):
        rows = self.run_load()
        self.assertEqual([r['id'] for r in rows], [m['id'] for m in self.markets])
        for row, meta in zip(rows, self.markets):
            self.assertEqual(set(row), FIELDS)
            self.assertEqual(row, {**meta, 'points': [{'date': '2024-01-01', 'value': 100}, {'date': '2024-03-01', 'value': 123.456}]})

    def test_reject_bad_or_partial_batch(self):
        for status, msg in [('REQUEST_FAILED', []), ('REQUEST_SUCCEEDED', ['quota or missing data'])]:
            with self.assertRaises(ValueError):
                self.run_load(status, msg)
        self.series.pop()
        with self.assertRaises(ValueError):
            self.run_load()

    def test_fail_on_invalid_monthly_points(self):
        row = self.series[0]['data'][0]
        for key, val in [('value', 'NaN'), ('value', '-1'), ('value', '0'), ('value', True), ('period', 'M14'), ('period', 'M01'), ('year', '0000')]:
            with self.subTest(key=key, val=val), patch.dict(row, {key: val}), self.assertRaises(ValueError):
                self.run_load()

    def test_outage_is_not_reported_as_live_seed(self):
        with patch.object(self.feeds._opener, 'open', side_effect=TimeoutError), self.assertRaises((TimeoutError, RuntimeError)):
            self.feeds.load()

    def test_shipped_seed(self):
        rows = json.loads((ROOT / 'data/seed.json').read_text())
        self.assertEqual([r['id'] for r in rows], [m['id'] for m in self.markets])
        for row, m in zip(rows, self.markets):
            self.assertEqual(set(row), FIELDS)
            self.assertEqual({k:row[k] for k in m}, m)
            self.assertIn('index', row['unit'].lower())
            self.assertIn('Bureau of Labor Statistics', row['license'])
            dates = []
            for p in row['points']:
                self.assertEqual(set(p), {'date', 'value'})
                self.assertEqual(date.fromisoformat(p['date']).day, 1)
                self.assertIs(type(p['value']) in (float, int), True)
                self.assertTrue(math.isfinite(p['value']) and p['value'] > 0)
                dates.append(p['date'])
            self.assertGreaterEqual(len(dates), 36)
            self.assertEqual(dates, sorted(set(dates)))
