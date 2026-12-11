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



def ma_blob(rows, country='Morocco'):
    return json.dumps({'data': {'list': [{'coNcm': c, 'year': '2026', 'monthNumber': m, 'country': country, 'ncm': 'x',
                                          'metricKG': str(kg), 'metricFOB': str(fob), 'metricFreight': str(fr)} for c, m, kg, fob, fr in rows]}}).encode()


MA = [('31054000', '11', 22_000_000, 21_700_000, 550_000),   # MAP 22,000 t
      ('31031100', '11', 45_000_000, 28_300_000, 1_220_000),  # TSP 45,000 t
      ('31023000', '11', 3_000_000, 1_000_000, 90_000)]       # another product, 3,000 t: counts in freight only


class MoroccoTest(unittest.TestCase):
    def test_freight_is_pooled_fob_is_per_product(self):
        batch, thin = comexstat.parse_morocco(ma_blob(MA), date(2026, 12, 11))
        by = {s['id']: s for s in batch}
        self.assertEqual(by['BR.freight-ma']['points'], [{'date': '2026-11-01', 'value': round(1_860_000 / 70_000, 2)}])
        self.assertEqual(by['BR.map-ma']['points'][0]['value'], round(21_700_000 / 22_000, 2))
        self.assertEqual(by['BR.tsp-ma']['name'], 'Comex Stat: TSP fob Morocco, imports into Brazil')
        self.assertEqual(thin, {})
        d = describe(by['BR.freight-ma'])
        self.assertEqual((d['commodity'], d['route'], d['price_type'], d['approach']), ('ocean-freight', 'Morocco → Brazil', 'freight', 'trade statistics'))
        f = describe(by['BR.map-ma'])
        self.assertEqual((f['incoterm'], f['location']), ('FOB', 'Morocco'))

    def test_thin_months_and_bad_input(self):
        rows = MA + [('31054000', '10', 4_000_000, 3_900_000, 100_000), ('31031100', '10', 30_000_000, 18_000_000, 700_000)]
        _, thin = comexstat.parse_morocco(ma_blob(rows), date(2026, 12, 11))
        self.assertEqual(thin, {'BR.map-ma': ['2026-10']})  # freight pooled is 34,000 t that month: kept
        with self.assertRaises(ValueError):
            comexstat.parse_morocco(ma_blob(MA, country='Egypt'), date(2026, 12, 11))
        with self.assertRaises(ValueError):
            comexstat.parse_morocco(ma_blob(MA[1:]), date(2026, 12, 11))  # MAP missing
        with self.assertRaises(ValueError):
            comexstat.parse_morocco(ma_blob(MA), date(2026, 10, 1))  # future month
        q = comexstat.query_morocco(date(2026, 12, 11))
        self.assertEqual(q['filters'], [{'filter': 'chapter', 'values': ['31']}, {'filter': 'country', 'values': ['474']}])

if __name__ == '__main__':
    unittest.main()
