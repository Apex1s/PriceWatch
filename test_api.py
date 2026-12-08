import unittest,tempfile,threading
from pathlib import Path
from urllib.request import urlopen,Request
from urllib.error import HTTPError
from app import make_server
class APITest(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup);self.http=make_server(Path(self.tmp.name)/'test.db',0); self.addCleanup(self.http.server_close); threading.Thread(target=self.http.serve_forever,daemon=True).start();self.addCleanup(self.http.shutdown);self.url='http://127.0.0.1:'+str(self.http.server_port)
 def test_empty(self): self.assertIn(b'"series": []',urlopen(self.url+'/api/state').read())
 def test_foreign_origin(self):
  with self.assertRaises(HTTPError) as e:urlopen(Request(self.url+'/api/run',data=b'{}',headers={'Origin':'https://example.org','Content-Type':'application/json'}))
  self.assertEqual(e.exception.code,403)
 def test_crew(self): self.assertIn(b'The build yard',urlopen(self.url+'/crew').read())
