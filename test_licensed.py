"""Offline checks for the private licensed-file import (spec G6). Synthetic workbooks only: no licensed data in the repo."""
import io
import json
import os
import tempfile
import time
import unittest
import zipfile
from datetime import date
from pathlib import Path

import licensed

TODAY = date(2026, 12, 8)
M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'


def serial(y, m, d=1):
    return (date(y, m, d) - date(1899, 12, 30)).days


def workbook(rows, sheet='Price Forecast'):
    """A minimal .xlsx. A cell is a value, or (value, 'f') for a date printed with an "f" (forecast) format."""
    def cell(ref, v):
        style = ''
        if isinstance(v, tuple):
            v, style = v[0], ' s="2"'
        elif isinstance(v, int) and v > 20000:
            style = ' s="1"'
        if v is None:
            return ''
        if isinstance(v, (int, float)):
            return f'<c r="{ref}"{style}><v>{v}</v></c>'
        return f'<c r="{ref}" t="inlineStr"><is><t xml:space="preserve">{v}</t></is></c>'
    body = ''.join(f'<row r="{i + 1}">' + ''.join(cell(f'{chr(65 + j)}{i + 1}', v) for j, v in enumerate(r)) + '</row>' for i, r in enumerate(rows))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('xl/workbook.xml', f'<workbook xmlns="{M}" xmlns:r="{R}"><sheets><sheet name="Contents" sheetId="1" r:id="rId1"/>'
                                      f'<sheet name="{sheet}" sheetId="2" r:id="rId2"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>')
        z.writestr('xl/styles.xml', f'<styleSheet xmlns="{M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="mmm\\-yy\\ &quot;f&quot;"/></numFmts>'
                   '<cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="17"/><xf numFmtId="164"/></cellXfs></styleSheet>')
        z.writestr('xl/worksheets/sheet1.xml', f'<worksheet xmlns="{M}"><sheetData/></worksheet>')
        z.writestr('xl/worksheets/sheet2.xml', f'<worksheet xmlns="{M}"><sheetData>{body}</sheetData></worksheet>')
    return buf.getvalue()


MONTHLY = {'pattern': 'Outlook - *.xlsx', 'publisher': 'Agency', 'product': 'Monthly Outlook', 'sheet': 'Price Forecast', 'header_row': 3,
           'period_column': 'A', 'frequency': 'monthly', 'values': 'low-high', 'forecast': 'format', 'unit': '$/t', 'unit_cell': 'A3',
           'series': [{'id': 'LIC.agency-dap', 'column': 'DAP fob', 'name': 'DAP fob', 'basis': 'DAP, fob.'}]}


def monthly_rows():
    return [['Copyright'], [], ['$/t', 'DAP fob', None], [None, 'Low', 'High'],
            [serial(2026, 9), 600, 620], [serial(2026, 10), 610, 630],
            [serial(2025, 11), 1, 1],  # mislabelled: belongs between October and November 2026
            [serial(2026, 11), '#N/A', 640], [(serial(2026, 12), 'f'), 650, 670], [(serial(2027, 1), 'f'), 660, 680]]


class ParseTests(unittest.TestCase):
    def test_low_high_midpoint_forecast_rows_and_out_of_sequence(self):
        batch, outlooks, rep = licensed.parse(workbook(monthly_rows()), MONTHLY, 'Outlook - Dec.xlsx', TODAY)
        s, = batch
        self.assertEqual(s['points'], [{'date': '2026-09-01', 'value': 610.0}, {'date': '2026-10-01', 'value': 620.0}])
        self.assertEqual(outlooks['LIC.agency-dap']['points'], [{'date': '2026-12-01', 'value': 660.0}, {'date': '2027-01-01', 'value': 670.0}])
        self.assertEqual(rep['out_of_sequence'], {'LIC.agency-dap': ['2025-11-01']})  # rejected and reported, never re-dated
        self.assertEqual(rep['error_cells'], {'LIC.agency-dap': 1})
        self.assertEqual((s['market'], s['source_url'], s['name']), ('licensed', 'licensed:Outlook - Dec.xlsx', 'Agency: DAP fob'))
        self.assertIn('do not share', s['license'])
        self.assertIn('Midpoint of low and high', s['basis'])

    def test_forecast_column_and_period_codes(self):
        entry = dict(MONTHLY, header_row=1, period_column='B', values='single', forecast='column', unit_cell='A1',
                     series=[{'id': 'LIC.c-dap', 'column': 'DAP FOB', 'forecast_column': 'DAP Fcast', 'name': 'DAP', 'basis': 'DAP.'}])
        rows = [['$/t', None, 'DAP FOB', 'DAP Fcast'], [None, '2026M10', 500, None], [None, '2026M11', 510, 512], [None, '2026M12', None, 520]]
        batch, outlooks, _ = licensed.parse(workbook(rows), entry, 'f.xlsx', TODAY)
        self.assertEqual([p['date'] for p in batch[0]['points']], ['2026-10-01', '2026-11-01'])
        self.assertEqual(outlooks['LIC.c-dap']['points'], [{'date': '2026-11-01', 'value': 512.0}, {'date': '2026-12-01', 'value': 520.0}])

    def test_weekly_prices_become_monthly_averages(self):
        entry = dict(MONTHLY, header_row=1, period_column='B', frequency='weekly', values='single', forecast='none', unit='USD/t', unit_row=2,
                     series=[{'id': 'LIC.w-dap', 'column': 'DAP Spot', 'name': 'DAP', 'basis': 'DAP.'}])
        del entry['unit_cell']
        rows = [['Back', None, 'DAP Spot'], [None, None, 'USD/t'], [None, serial(2026, 10, 2), 600], [None, serial(2026, 10, 9), 610],
                [None, serial(2026, 10, 16), ''], [None, serial(2026, 11, 6), 0]]
        batch, _, rep = licensed.parse(workbook(rows, 'All_W'), dict(entry, sheet='All_W'), 'w.xlsx', TODAY)
        self.assertEqual(batch[0]['points'], [{'date': '2026-10-01', 'value': 605.0}])
        self.assertEqual(rep['rejected'], {'LIC.w-dap': ['2026-11-06']})  # zero is not a price
        self.assertIn('Monthly average of weekly', batch[0]['basis'])
        rows[1][2] = 'EUR/t'
        with self.assertRaisesRegex(ValueError, 'unit changed'):
            licensed.parse(workbook(rows, 'All_W'), dict(entry, sheet='All_W'), 'w.xlsx', TODAY)

    def test_layout_changes_raise(self):
        rows = monthly_rows()
        with self.assertRaisesRegex(ValueError, 'not found'):
            licensed.parse(workbook(rows), dict(MONTHLY, series=[dict(MONTHLY['series'][0], column='MAP fob')]), 'x.xlsx', TODAY)
        with self.assertRaisesRegex(ValueError, 'unit cell'):
            licensed.parse(workbook(rows), dict(MONTHLY, unit='$/st'), 'x.xlsx', TODAY)
        rows[3] = [None, 'Bid', 'Ask']
        with self.assertRaisesRegex(ValueError, 'Low/High'):
            licensed.parse(workbook(rows), MONTHLY, 'x.xlsx', TODAY)
        rows = monthly_rows(); rows[-1] = [serial(2027, 1), 660, 680]  # an "actual" after today
        with self.assertRaisesRegex(ValueError, 'after today'):
            licensed.parse(workbook(rows), MONTHLY, 'x.xlsx', TODAY)


    def test_freight_low_high_ave_keeps_weeks_and_ranges(self):
        entry = dict(MONTHLY, header_row=1, period_column='A', frequency='weekly', values='low-high-ave', forecast='none',
                     series=[{'id': 'LIC.f-route', 'column': 'Morocco - India', 'name': 'Freight', 'basis': 'Freight.'}])
        del entry['unit_cell']
        rows = [['Back', 'Morocco - India', None, None], [None, 'low', 'high', 'ave'],
                [serial(2026, 10, 2), 30, 34, 31], [serial(2026, 10, 9), 32, 36, None], [serial(2026, 11, 6), 33, 35, 34]]
        batch, _, rep = licensed.parse(workbook(rows, 'Freight'), dict(entry, sheet='Freight'), 'f.xlsx', TODAY)
        self.assertEqual(batch[0]['points'], [{'date': '2026-10-01', 'value': 32.5}, {'date': '2026-11-01', 'value': 34.0}])  # ave, else midpoint
        d = rep['details']['LIC.f-route']
        self.assertEqual(d['weekly'][1], {'date': '2026-10-09', 'value': 34.0, 'low': 32.0, 'high': 36.0})
        self.assertEqual(d['range'], [{'date': '2026-10-01', 'low': 30.0, 'high': 36.0}, {'date': '2026-11-01', 'low': 33.0, 'high': 35.0}])
        self.assertIn('Published average of low and high', batch[0]['basis'])
        rows[1] = [None, 'low', 'high', 'mid']
        with self.assertRaisesRegex(ValueError, 'Low/High/Ave'):
            licensed.parse(workbook(rows, 'Freight'), dict(entry, sheet='Freight'), 'f.xlsx', TODAY)

class ConfigAndStoreTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory(); self.addCleanup(self.dir.cleanup); self.root = Path(self.dir.name)

    def write_config(self, entry=MONTHLY):
        p = self.root / 'licensed.local.json'
        p.write_text(json.dumps({'folder': str(self.root), 'files': [entry]}), encoding='utf-8')
        return p

    def test_no_mapping_means_feature_off(self):
        self.assertIsNone(licensed.load(self.root / 'absent.json'))

    def test_switched_off_mapping_hides_stored_licensed_series(self):
        import app
        (self.root / 'Outlook - Dec.xlsx').write_bytes(workbook(monthly_rows()))
        on = app.Runtime(str(self.root / 'pricewatch.sqlite'), self.write_config())
        self.assertTrue(on.start(True))
        with on.lock:
            pass
        self.assertTrue(any(s['id'].startswith('LIC.') for s in on.data))
        cfg = json.loads((self.root / 'licensed.local.json').read_text(encoding='utf-8')); cfg['enabled'] = False
        (self.root / 'licensed.local.json').write_text(json.dumps(cfg), encoding='utf-8')
        self.assertFalse(licensed.enabled(self.root / 'licensed.local.json'))
        self.assertIsNone(licensed.load(self.root / 'licensed.local.json'))
        off = app.Runtime(str(self.root / 'pricewatch.sqlite'), self.root / 'licensed.local.json')
        self.assertFalse(any(s['id'].startswith('LIC.') for s in off.data))
        self.assertTrue((self.root / 'licensed.sqlite').exists())  # stored values are kept, only hidden

    def test_invalid_ids_and_keys_are_refused(self):
        for bad in (dict(MONTHLY, series=[dict(MONTHLY['series'][0], id='argus-dap')]), dict(MONTHLY, frequency='daily'), dict(MONTHLY, extra=1)):
            with self.assertRaises(ValueError):
                licensed.config(self.write_config(bad))

    def test_newest_matching_file_is_read_and_lock_files_skipped(self):
        old = self.root / 'Outlook - Nov.xlsx'; old.write_bytes(b'not a workbook')
        os.utime(old, (time.time() - 3600,) * 2)
        (self.root / 'Outlook - Dec.xlsx').write_bytes(workbook(monthly_rows()))
        (self.root / '~$Outlook - Dec.xlsx').write_bytes(b'lock')
        batch, outlooks, rep = licensed.load(self.write_config(), TODAY)
        self.assertEqual(rep['files'][0]['file'], 'Outlook - Dec.xlsx')
        self.assertEqual(len(rep['files'][0]['sha256']), 64)
        store = licensed.LicensedStore(str(self.root / 'licensed.sqlite'))
        store.ingest(batch, 'run-1'); store.save_outlooks(outlooks)
        self.assertEqual(store.series()[0]['points'][-1], {'date': '2026-10-01', 'value': 620.0})
        self.assertEqual(store.outlooks()['LIC.agency-dap']['points'][0]['date'], '2026-12-01')
        with self.assertRaises(ValueError):  # only https:// and licensed: sources are accepted
            store.ingest([dict(batch[0], id='LIC.other', source_url='http://example.com')], 'run-2')


    def test_compare_group_is_checked(self):
        ok = dict(MONTHLY, series=[dict(MONTHLY['series'][0], compare='dap-fob')])
        self.assertTrue(licensed.config(self.write_config(ok)))
        with self.assertRaises(ValueError):
            licensed.config(self.write_config(dict(MONTHLY, series=[dict(MONTHLY['series'][0], compare='DAP fob!')])))

    def test_runtime_shows_every_publisher_forecast_of_the_same_market(self):
        import app
        rows = monthly_rows()
        rows[2] += ['MAP fob', None]; rows[3] += ['Low', 'High']
        for r in rows[4:]:
            r += [500, 520]
        (self.root / 'Outlook - Dec.xlsx').write_bytes(workbook(rows))
        entry = dict(MONTHLY, series=[dict(MONTHLY['series'][0], compare='fob'), {'id': 'LIC.agency-map', 'column': 'MAP fob', 'name': 'MAP fob', 'basis': 'MAP, fob.', 'compare': 'fob'}])
        rt = app.Runtime(str(self.root / 'pricewatch.sqlite'), self.write_config(entry))
        self.assertTrue(rt.start(True))
        with rt.lock:  # wait for the run to finish
            pass
        lic = {s['id']: s for s in rt.data if s['market'] == 'licensed'}
        self.assertEqual([o['series_id'] for o in lic['LIC.agency-dap']['outlooks']], ['LIC.agency-dap', 'LIC.agency-map'])  # own first
        self.assertEqual(lic['LIC.agency-map']['outlooks'][0]['series_id'], 'LIC.agency-map')
        self.assertTrue((self.root / 'licensed.sqlite').exists())
        self.assertEqual(lic['LIC.agency-dap']['range'][0], {'date': '2026-09-01', 'low': 600.0, 'high': 620.0})  # kept for the chart
        self.assertNotIn('range', next(s for s in rt.light if s['id'] == 'LIC.agency-dap'))  # but not sent with every state poll
        self.assertFalse(any(e['status'] == 'error' for e in rt.store.rows('select status from events')))

if __name__ == '__main__':
    unittest.main()
