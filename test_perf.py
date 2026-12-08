"""G1 target: cached local reads under 500 ms, measured on the shipped seed (4 series x 118 months)."""
import tempfile, threading, time, unittest
from pathlib import Path
from urllib.request import urlopen
from app import make_server

class ReadLatencyTest(unittest.TestCase):
    def test_cached_reads_under_500ms(self):
        tmp = tempfile.mkdtemp()
        http = make_server(Path(tmp) / 'perf.db', 0); self.addCleanup(http.server_close)
        threading.Thread(target=http.serve_forever, daemon=True).start(); self.addCleanup(http.shutdown)
        rt = http.runtime
        self.assertTrue(rt.start(seed=True))
        with rt.lock: pass
        self.assertEqual(len(rt.data), 4)
        base = f'http://127.0.0.1:{http.server_port}'
        sid = rt.data[0]['id']
        for path in ('/api/state', f'/api/audit?id={sid}', '/brief'):
            urlopen(base + path).read()  # warm
            times = []
            for _ in range(5):
                t = time.perf_counter(); urlopen(base + path).read(); times.append(time.perf_counter() - t)
            self.assertLess(sorted(times)[2], 0.5, f'{path} median {sorted(times)[2]:.3f}s')
