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
class ScheduleTest(unittest.TestCase):
 def test_busy_refresh_is_deferred_not_skipped(self):
  from app import scheduled_refresh
  class RT:
   def __init__(self): self.tries=0
   def start(self): self.tries+=1; return self.tries==3
  rt=RT(); waits=[]
  with self.assertLogs(level='WARNING'): scheduled_refresh(rt,wait=waits.append,retry=60)
  self.assertEqual((rt.tries,waits),(3,[60]))
