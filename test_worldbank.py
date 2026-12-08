"""Offline checks for the World Bank Pink Sheet connector (spec G5). No network, no World Bank data in the repo."""
import io
import unittest
import zipfile
from datetime import date
from unittest import mock

import worldbank

ITEMS = [
    {'id': 'WB.crude-oil-brent', 'column': 'Crude oil, Brent', 'name': 'Crude oil, Brent', 'unit': '$/bbl', 'basis': 'UK Brent 38 API.',
     'market': 'energy', 'section': 'Energy', 'underlying_sources': 'Example source.'},
    {'id': 'WB.urea', 'column': 'Urea ', 'name': 'Urea', 'unit': '$/mt', 'basis': 'Urea, bulk.', 'market': 'fertilizers-other',
     'section': 'Fertilizers', 'underlying_sources': ''},
]


def workbook(rows, sheet='Monthly Prices'):
    """A minimal .xlsx with inline strings: rows is a list of lists."""
    def cell(ref, v):
        if v is None:
            return ''
        if isinstance(v, (int, float)):
            return f'<c r="{ref}"><v>{v}</v></c>'
        return f'<c r="{ref}" t="inlineStr"><is><t xml:space="preserve">{v}</t></is></c>'
    body = ''.join(f'<row r="{i + 1}">' + ''.join(cell(f'{chr(65 + j)}{i + 1}', v) for j, v in enumerate(r)) + '</row>' for i, r in enumerate(rows))
    m = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    r = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('xl/workbook.xml', f'<workbook xmlns="{m}" xmlns:r="{r}"><sheets><sheet name="Mismatch Details" sheetId="1" r:id="rId1"/>'
                                      f'<sheet name="{sheet}" sheetId="2" r:id="rId2"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>')
        z.writestr('xl/worksheets/sheet1.xml', f'<worksheet xmlns="{m}"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>noise</t></is></c></row></sheetData></worksheet>')
        z.writestr('xl/worksheets/sheet2.xml', f'<worksheet xmlns="{m}"><sheetData>{body}</sheetData></worksheet>')
    return buf.getvalue()


def sheet(brent_unit='($/bbl)', extra=None):
    head = [None, 'Natural gas index', 'Crude oil, Brent', 'Urea '] + ([extra] if extra else [])
    units = [None, '(2010=100)', brent_unit, '($/mt)'] + (['($/kg)'] if extra else [])
    return [['World Bank Commodity Price Data (The Pink Sheet)'], ['monthly prices'], [], ['Updated on December 02, 2026'], head, units,
            ['2026M09', 100, 70.5, '…'], ['2026M10', 101, 68.25, '..'], ['2026M11', 99, 66, 410.5]]


class ConnectorTests(unittest.TestCase):
    URL = 'https://thedocs.worldbank.org/en/doc/' + 'a' * 32 + '-0050012026/related/CMO-Historical-Data-Monthly.xlsx'

    def test_reads_prices_skips_missing_cells_and_index(self):
        batch, rep = worldbank.parse(workbook(sheet()), ITEMS, self.URL, today=date(2026, 12, 8))
        brent, urea = batch
        self.assertEqual(brent['points'], [{'date': '2026-09-01', 'value': 70.5}, {'date': '2026-10-01', 'value': 68.25}, {'date': '2026-11-01', 'value': 66.0}])
        self.assertEqual(urea['points'], [{'date': '2026-11-01', 'value': 410.5}])  # '…' and '..' are missing, never filled
        self.assertEqual((brent['market'], brent['section'], brent['source_url']), ('energy', 'Energy', self.URL))
        self.assertTrue(brent['name'].startswith('World Bank: '))
        self.assertIn('non-commercial', urea['license'])
        self.assertEqual(rep, {'new_headers': [], 'error_cells': {}, 'rejected': {}})

    def test_new_header_is_reported_not_ingested(self):
        batch, rep = worldbank.parse(workbook(sheet(extra='Cashews')), ITEMS, self.URL, today=date(2026, 12, 8))
        self.assertEqual(rep['new_headers'], ['Cashews'])
        self.assertEqual([s['id'] for s in batch], ['WB.crude-oil-brent', 'WB.urea'])

    def test_changed_unit_or_missing_header_fails_loudly(self):
        with self.assertRaisesRegex(ValueError, 'Unit changed'):
            worldbank.parse(workbook(sheet(brent_unit='($/mt)')), ITEMS, self.URL, today=date(2026, 12, 8))
        gone = [dict(i, column='Crude oil, Dubai') if i['id'] == 'WB.crude-oil-brent' else i for i in ITEMS]
        with self.assertRaisesRegex(ValueError, 'header changed'):
            worldbank.parse(workbook(sheet()), gone, self.URL, today=date(2026, 12, 8))

    def test_error_cells_are_skipped_and_counted(self):
        rows = sheet()
        rows[-2][2] = '#VALUE!'
        batch, rep = worldbank.parse(workbook(rows), ITEMS, self.URL, today=date(2026, 12, 8))
        self.assertEqual([p['date'] for p in batch[0]['points']], ['2026-09-01', '2026-11-01'])
        self.assertEqual(rep['error_cells'], {'WB.crude-oil-brent': 1})

    def test_future_month_fails_and_nonpositive_values_are_rejected_one_by_one(self):
        with self.assertRaisesRegex(ValueError, 'Future observation'):
            worldbank.parse(workbook(sheet()), ITEMS, self.URL, today=date(2026, 10, 15))
        rows = sheet()
        rows[-1][2] = 0
        batch, rep = worldbank.parse(workbook(rows), ITEMS, self.URL, today=date(2026, 12, 8))
        self.assertEqual([p['date'] for p in batch[0]['points']], ['2026-09-01', '2026-10-01'])
        self.assertEqual(rep['rejected'], {'WB.crude-oil-brent': ['2026-11']})

    def test_link_must_be_exactly_one_official_monthly_file(self):
        self.assertEqual(worldbank.find_link(f'<a href="{self.URL}">XLS</a> <a href="{self.URL}">again</a>'), self.URL)
        with self.assertRaises(ValueError):
            worldbank.find_link('<a href="https://evil.example/CMO-Historical-Data-Monthly.xlsx">x</a>')
        other = self.URL.replace('a' * 32, 'b' * 32)
        with self.assertRaises(ValueError):
            worldbank.find_link(self.URL + ' ' + other)

    def test_only_allowlisted_https_hosts_are_fetched(self):
        with mock.patch.object(worldbank, 'build_opener') as opener:
            for url in ('http://www.worldbank.org/x', 'https://example.org/x'):
                with self.assertRaises(ValueError):
                    worldbank._get(url, 10)
            opener.assert_not_called()

    def test_configured_inventory_is_valid(self):
        items = worldbank.inventory()
        self.assertEqual(len(items), len({i['id'] for i in items}))
        self.assertEqual({i['market'] for i in items}, worldbank.MARKETS)
        self.assertNotIn('natural gas index', {i['column'].strip().lower() for i in items})

    def test_bundled_root_is_the_reviewed_certificate(self):
        import hashlib, ssl
        der = ssl.PEM_cert_to_DER_cert(worldbank.EXTRA_ROOT.read_text())
        self.assertEqual(hashlib.sha256(der).hexdigest().upper(), 'C32FFD9F46F936D16C36739909594 34B9AD60AAFBB9E7CF33654F144CC1BA143'.replace(' ', ''))


if __name__ == '__main__':
    unittest.main()
