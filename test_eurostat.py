import unittest
from datetime import date

import eurostat
from descriptors import describe

HEAD = 'DATAFLOW,LAST UPDATE,freq,reporter,partner,product,flow,indicators,TIME_PERIOD,OBS_VALUE\n'


def csv_blob(rows, partner=None):
    lines = [f'ESTAT:DS-045409(1.0),13/11/26 11:00:00,M,EU,{partner or who},{code},1,{ind},{period},{val}' for who, code, period, ind, val in rows]
    return (HEAD + '\n'.join(lines) + '\n').encode('utf-8')


def full(extra=()):
    rows = []
    for _, who, code, *_ in eurostat.PRODUCTS:
        rows += [(who, code, '2026-08', 'VALUE_IN_EUROS', 33_000_000), (who, code, '2026-08', 'QUANTITY_IN_100KG', 400_000)]  # 40,000 t
    return rows + list(extra)


class EurostatTest(unittest.TestCase):
    def test_unit_value_is_euros_per_tonne(self):
        batch, report = eurostat.parse(csv_blob(full()), date(2026, 12, 11))
        self.assertEqual([s['id'] for s in batch], [p[0] for p in eurostat.PRODUCTS])
        dap = batch[0]
        self.assertEqual((dap['unit'], dap['points']), ('EUR/t', [{'date': '2026-08-01', 'value': 825.0}]))
        self.assertEqual(report['last_update'], '13/11/26 11:00:00')
        self.assertIn('Eurostat is not responsible', dap['license'])
        d = describe(dap)
        self.assertEqual((d['commodity'], d['market_side'], d['price_type'], d['incoterm'], d['location'], d['approach']),
                         ('dap', 'import', 'unit value', 'CIF', 'EU border', 'trade statistics'))

    def test_thin_and_empty_months_are_left_out_not_filled(self):
        code = eurostat.PRODUCTS[4][2]
        extra = [('MA', code, '2026-05', 'VALUE_IN_EUROS', 1_000_000), ('MA', code, '2026-05', 'QUANTITY_IN_100KG', 5_000),  # 500 t
                 ('MA', code, '2026-06', 'QUANTITY_IN_100KG', 600_000)]  # no value
        batch, report = eurostat.parse(csv_blob(full(extra)), date(2026, 12, 11))
        self.assertEqual([p['date'] for p in batch[4]['points']], ['2026-08-01'])
        self.assertEqual(report['thin_months'], {'ES.rock-ma': ['2026-05', '2026-06']})

    def test_layout_changes_raise(self):
        with self.assertRaises(ValueError):
            eurostat.parse(csv_blob(full()[2:]), date(2026, 12, 11))  # a product missing
        with self.assertRaises(ValueError):
            eurostat.parse(csv_blob(full(), partner='EG'), date(2026, 12, 11))
        with self.assertRaises(ValueError):
            eurostat.parse(csv_blob([r for r in full() if r[0] != 'DZ']), date(2026, 12, 11))  # the Algeria line missing
        with self.assertRaises(ValueError):
            eurostat.parse(csv_blob(full()), date(2026, 7, 1))  # future month
        with self.assertRaises(ValueError):
            eurostat.parse(b'a,b\n1,2\n', date(2026, 12, 11))

    def test_ammonia_lines_keep_their_origin(self):
        batch, _ = eurostat.parse(csv_blob(full()), date(2026, 12, 11))
        by = {s['id']: s for s in batch}
        self.assertEqual(by['ES.ammonia-dz']['name'], 'Eurostat: Ammonia, EU imports from Algeria')
        self.assertEqual(describe(by['ES.ammonia-extra'])['commodity'], 'ammonia')
        self.assertIn('M.EU.MA+EXT_EU+DZ.', eurostat.url())

    def test_only_eurostat_over_https(self):
        self.assertTrue(eurostat.url().startswith('https://ec.europa.eu/'))
        for bad in ('http://ec.europa.eu/x', 'https://example.com/x'):
            with self.assertRaises(ValueError):
                eurostat._get(bad)


if __name__ == '__main__':
    unittest.main()
