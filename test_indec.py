import io
import tempfile
import unittest
import zipfile
from datetime import date
from pathlib import Path
from urllib.error import HTTPError

import indec
from descriptors import describe

HEAD = 'Año;mes;NCM;Porg;Pnet(kg);FOB(USD);Flete(USD);Seguro(USD);CIF(USD)'
LINES = ['{y};09;31053000;127;8472000,00;7277448,00;286353,60;1,00;1,00',
         '{y};09;31054000;127;2000000,00;1700000,00;70000,00;1,00;1,00',
         '{y};10;31054000;127;16550000,00;13802700,00;640485,00;1,00;1,00',
         '{y};10;31054000;310;9000000,00;9000000,00;900000,00;1,00;1,00',   # another origin
         '{y};10;28092011;127;9000000,00;9000000,00;900000,00;1,00;1,00']   # not a fertilizer


def blob(year, lines=LINES, head=HEAD, total=None):
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w') as z:
        z.writestr(f'impom{year % 100}.csv', '\r\n'.join([head] + [l.format(y=year) for l in lines]).encode('latin-1'))
        z.writestr(f'itotm{year % 100}.csv', f'Tabla;A;p;Total\r\nimpom;{year};mensual;{len(lines) if total is None else total};1'.encode('latin-1'))
    return out.getvalue()


class IndecTest(unittest.TestCase):
    def test_unit_values_and_labels(self):
        batch, report = indec.build(indec.extract(blob(2026), 2026), date(2026, 12, 13))
        by = {s['id']: s for s in batch}
        self.assertEqual(by['AR.dap-ma']['points'], [{'date': '2026-09-01', 'value': 859.0}])
        self.assertEqual(by['AR.map-ma']['points'], [{'date': '2026-10-01', 'value': 834.0}])
        self.assertEqual(by['AR.freight-ma']['points'], [{'date': '2026-09-01', 'value': 34.03}, {'date': '2026-10-01', 'value': 38.7}])
        self.assertEqual(report['thin_months'], {'AR.map-ma': ['2026-09']})
        d = describe(by['AR.dap-ma'])
        self.assertEqual((d['commodity'], d['location'], d['incoterm'], d['price_type'], d['approach']),
                         ('dap', 'Morocco', 'FOB', 'unit value', 'trade statistics'))
        f = describe(by['AR.freight-ma'])
        self.assertEqual((f['commodity'], f['route'], f['price_type']), ('ocean-freight', 'Morocco → Argentina', 'freight'))

    def test_bad_files_are_refused(self):
        self.assertEqual(len(indec.extract(blob(2019, head=HEAD.replace('USD', 'u$s')), 2019)), 3)  # older currency label
        for bad in (b'not a zip', blob(2025), blob(2026, head=HEAD.replace('Flete', 'Otro')), blob(2026, total=6), blob(2026, ['{y};09;x'])):
            with self.assertRaises(ValueError):
                indec.extract(bad, 2026)
        rows = indec.extract(blob(2026), 2026)
        with self.assertRaises(ValueError):
            indec.build(rows, date(2026, 9, 15))  # future month
        with self.assertRaises(ValueError):
            indec.build(rows[1:], date(2026, 12, 13))  # DAP missing

    def test_cache_downloads_only_what_changed(self):
        calls, missing = [], set()

        def get(year, etag):
            calls.append((year, etag))
            if year in missing:
                raise HTTPError('u', 404, 'nf', {}, None)
            return (None, etag) if etag == f'v{year}' else (blob(year), f'v{year}')
        with tempfile.TemporaryDirectory() as tmp:
            cache = Path(tmp) / 'c.json'
            first, info = indec.load(cache, date(2026, 12, 13), get)
            self.assertEqual(info['downloaded'], list(range(2019, 2027)))
            calls.clear()
            again, info = indec.load(cache, date(2026, 12, 13), get)
            self.assertEqual((calls, info['downloaded'], again), ([(2025, 'v2025'), (2026, 'v2026')], [], first))
            missing.add(2027)
            self.assertEqual(indec.load(cache, date(2027, 1, 10), get)[0], first)  # new year's file not out yet
            with self.assertRaises(HTTPError):
                indec.load(cache, date(2027, 6, 10), get)


if __name__ == '__main__':
    unittest.main()
