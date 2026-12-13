import unittest
from datetime import date

from releases import business_day, schedule


def s(sid, d):
    return {'id': sid, 'points': [{'date': d, 'value': 1.0}]}


class ReleaseTest(unittest.TestCase):
    def test_second_working_day_and_estimates(self):
        self.assertEqual(business_day(2026, 11, 2), date(2026, 11, 3))  # 1 Nov 2026 is a Sunday
        rows = {r['source']: r for r in schedule([s('WB.dap', '2026-11-01'), s('WPU0652', '2026-10-01'), s('ES.dap-ma', '2026-09-01')],
                                                 date(2026, 12, 11), '13/11/26 11:00:00')}
        wb, bls, es = rows['World Bank Pink Sheet'], rows['U.S. BLS Producer Price Index'], rows['Eurostat Comext']
        self.assertEqual((wb['held'], wb['next']), ('November 2026', '2027-01-04'))  # 1 Jan 2027 is a Friday
        self.assertEqual((bls['held'], bls['next']), ('October 2026', '2026-12-15'))
        self.assertEqual((es['released'], es['next']), ('2026-11-13', '2026-12-13'))
        self.assertTrue(all('estimate' in r['next_note'] for r in rows.values()))
        br = schedule([s('BR.sulphur', '2026-11-01')], date(2026, 12, 11))[0]
        self.assertEqual((br['source'], br['held'], br['next']), ('Brazil Comex Stat', 'November 2026', '2027-01-07'))  # 5th working day
        ar = schedule([s('AR.freight-ma', '2026-10-01')], date(2026, 12, 13))[0]
        self.assertEqual((ar['source'], ar['held'], ar['next']), ('Argentina INDEC', 'October 2026', '2026-12-20'))

    def test_unknown_update_and_absent_sources(self):
        rows = schedule([s('ES.dap-ma', '2026-09-01')], date(2026, 12, 11), 'garbled')
        self.assertEqual(len(rows), 1)
        self.assertIsNone(rows[0]['released'])
        self.assertGreater(rows[0]['next'], '2026-12-11')
        self.assertEqual(schedule([], date(2026, 12, 11)), [])


if __name__ == '__main__':
    unittest.main()
