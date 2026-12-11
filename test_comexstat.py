import json
import unittest
from datetime import date

import comexstat
from descriptors import describe


def blob(rows):
    return json.dumps({'data': {'list': [{'coNcm': c, 'year': y, 'monthNumber': m, 'ncm': 'x', 'metricCIF': str(v), 'metricKG': str(kg)}
                                         for c, y, m, v, kg in rows]}}).encode()


FULL = [('25030010', '2026', '11', 80_000_000, 78_000_000), ('28141000', '2026', '11', 10_000_000, 14_000_000)]


class ComexStatTest(unittest.TestCase):
    def test_cif_unit_value_in_dollars_per_tonne(self):
        batch, report = comexstat.parse(blob(FULL), date(2026, 12, 11))
        sul, amm = batch
        self.assertEqual((sul['id'], sul['unit'], sul['points']), ('BR.sulphur', '$/t', [{'date': '2026-11-01', 'value': 1025.64}]))
        self.assertEqual(amm['name'], 'Comex Stat: Ammonia, imports into Brazil')
        self.assertEqual(report['thin_months'], {})
        d = describe(sul)
        self.assertEqual((d['commodity'], d['location'], d['incoterm'], d['price_type'], d['approach']),
                         ('sulphur', 'Brazil', 'CIF', 'unit value', 'trade statistics'))

    def test_thin_months_left_out(self):
        rows = FULL + [('25030010', '2026', '10', 4_000_000, 4_000_000)]  # 4,000 t
        batch, report = comexstat.parse(blob(rows), date(2026, 12, 11))
        self.assertEqual([p['date'] for p in batch[0]['points']], ['2026-11-01'])
        self.assertEqual(report['thin_months'], {'BR.sulphur': ['2026-10']})

    def test_layout_changes_raise(self):
        for bad in (b'{}', b'not json', blob(FULL[:1]), blob([('25030010', '2026', 'xx', 1, 1)] + FULL)):
            with self.assertRaises(ValueError):
                comexstat.parse(bad, date(2026, 12, 11))
        with self.assertRaises(ValueError):
            comexstat.parse(blob(FULL), date(2026, 10, 1))  # future month

    def test_query_asks_for_both_products_from_2015(self):
        q = comexstat.query(date(2026, 12, 11))
        self.assertEqual((q['flow'], q['period'], q['filters'][0]['values']), ('import', {'from': '2015-01', 'to': '2026-12'}, ['25030010', '28141000']))


if __name__ == '__main__':
    unittest.main()
