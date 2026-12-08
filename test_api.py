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
 def test_desk_is_home_with_ops_and_signals_pages(self):
  self.assertIn(b'Market desk',urlopen(self.url+'/').read()); self.assertIn(b'Operations room',urlopen(self.url+'/ops').read()); self.assertIn(b'Alert inbox',urlopen(self.url+'/signals').read())
  with self.assertRaises(HTTPError) as gone: urlopen(self.url+'/workstation')
  self.assertEqual(gone.exception.code,404)
class ScheduleTest(unittest.TestCase):
 def test_busy_refresh_is_deferred_not_skipped(self):
  from app import scheduled_refresh
  class RT:
   def __init__(self): self.tries=0
   def start(self): self.tries+=1; return self.tries==3
  rt=RT(); waits=[]
  with self.assertLogs(level='WARNING'): scheduled_refresh(rt,wait=waits.append,retry=60)
  self.assertEqual((rt.tries,waits),(3,[60]))
class CursorTest(unittest.TestCase):
 def test_events_after_cursor(self):
  import json
  http=make_server(Path(tempfile.mkdtemp())/'c.db',0); self.addCleanup(http.server_close); threading.Thread(target=http.serve_forever,daemon=True).start(); self.addCleanup(http.shutdown)
  for i in range(3): http.runtime.store.event('r','control','start',f'e{i}')
  url='http://127.0.0.1:'+str(http.server_port)+'/api/state'
  get=lambda q='':json.loads(urlopen(url+q).read())['events']
  first=get()[0]['id']
  self.assertEqual([e['message'] for e in get(f'?after={first}')],['e1','e2'])
  self.assertEqual(get('?after=999999'),[])
  with self.assertRaises(HTTPError) as e: urlopen(url+'?after=-1')
  self.assertEqual(e.exception.code,400)
