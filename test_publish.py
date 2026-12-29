"""The public edition (spec G12): allowlist, fallback to held values, wording and links. No network."""
import json, tempfile, unittest
from pathlib import Path
import publish


def series(sid, n=3, **extra):
    return dict({'id': sid, 'name': sid, 'unit': '$/t', 'basis': 'b', 'source_url': 'https://example.org/x', 'license': 'Open.',
                 'market': 'fertilizers-other', 'section': 'S', 'points': [{'date': f'2026-{m:02}-01', 'value': 100.0 + m} for m in range(1, n + 1)]}, **extra)


class PublicSite(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory(ignore_cleanup_errors=True); self.addCleanup(t.cleanup); self.tmp = Path(t.name); self.held = self.tmp / 'held'
        self.good = {'bls': lambda: ([series('WPU0652')], {}), 'eurostat': lambda: ([series('ES.dap-ma')], {'last_update': '01/12/26 11:00:00'})}

    def gather(self, load, now='2026-12-13T06:00:00+00:00'):
        return publish.gather(self.held, load, now, say=lambda *_: None)

    def test_only_allowlisted_open_sources_pass(self):
        publish.check_public([series(p + 'x') for p in publish.PUBLIC])
        for bad in (series('LIC.dap'), series('XX.dap'), series('WB.dap', source_url='licensed:file.xlsx'), series('WB.dap', market='licensed'), series('WB.dap', license='Licensed, private.')):
            with self.assertRaises(publish.Refused): publish.check_public([bad])

    def test_private_series_stop_the_build_instead_of_falling_back(self):
        self.gather(self.good)
        with self.assertRaises(publish.Refused): self.gather({**self.good, 'bls': lambda: ([series('LIC.dap')], {})})

    def test_failed_source_keeps_its_last_values_and_date(self):
        self.gather(self.good)
        def down(): raise ValueError('layout changed')
        batch, status = self.gather({**self.good, 'eurostat': down}, '2026-12-14T06:00:00+00:00')
        self.assertEqual({s['id'] for s in batch}, {'WPU0652', 'ES.dap-ma'})
        self.assertEqual((status['eurostat']['ok'], status['eurostat']['fetched'][:10]), (False, '2026-12-13')); self.assertEqual(status['bls']['fetched'][:10], '2026-12-14')
        state, _ = publish.compute(batch, status); self.assertEqual([x['source'] for x in state['late']], ['Eurostat'])

    def test_a_series_that_disappears_counts_as_a_failure(self):
        self.gather({'bls': lambda: ([series('WPU0651'), series('WPU0652')], {}), 'eurostat': self.good['eurostat']})
        batch, status = self.gather(self.good); self.assertFalse(status['bls']['ok']); self.assertEqual(len(batch), 3)

    def test_nothing_is_published_when_every_source_fails_or_none_is_held(self):
        def down(): raise ValueError('x')
        with self.assertRaises(RuntimeError): self.gather({'bls': down})
        self.gather(self.good)
        with self.assertRaises(RuntimeError): self.gather({'bls': down, 'eurostat': down})

    def test_site_has_relative_links_public_wording_and_credits(self):
        load = {**self.good, 'worldbank': lambda: ([series('WB.dap', license='Old. Underlying sources: Bloomberg.')], {}), 'indec': lambda: ([series('AR.dap-ma')], {})}
        state, full = publish.compute(*self.gather(load)); out = self.tmp / 'site'; publish.write(out, state, full)
        index = (out / 'index.html').read_text(encoding='utf-8')
        self.assertIn('href="./signals"', index); self.assertNotIn('Operations</a>', index); self.assertIn('id="run" type="button" hidden', index); self.assertLess(index.index('site.js'), index.index('desk.js'))
        self.assertIn('href="./contract"', index); self.assertIn('contract.js', (out / 'contract.html').read_text(encoding='utf-8')); self.assertEqual((out / 'contract.wasm').read_bytes(), (publish.ROOT / 'web/contract.wasm').read_bytes())
        guide = (out / 'guide.html').read_text(encoding='utf-8'); self.assertIn('How fresh is the site', guide); self.assertNotIn('Licensed files are for', guide)
        held = lambda sid: json.loads((out / f'data/series/{sid}.json').read_text(encoding='utf-8'))['license']
        self.assertIn('Not endorsed', held('WB.dap')); self.assertIn('Bloomberg', held('WB.dap')); self.assertIn('CC BY-SA 4.0', held('AR.dap-ma'))
        self.assertFalse((out / 'ops.html').exists()); publish.write(out, state, full)
        (out / 'data/series/LIC.x.json').write_text(json.dumps(series('LIC.x')), encoding='utf-8')
        with self.assertRaises(publish.Refused): publish.verify(out, len(full) + 1)

    def test_never_deletes_a_folder_it_did_not_make(self):
        out = self.tmp / 'mine'; out.mkdir(); (out / 'keep.txt').write_text('x')
        with self.assertRaises(SystemExit): publish.write(out, {}, [])
        self.assertTrue((out / 'keep.txt').exists())


if __name__ == '__main__':
    unittest.main()
