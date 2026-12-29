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
  self.assertIn(b'Did the market move',urlopen(self.url+'/').read()); self.assertIn(b'Operations room',urlopen(self.url+'/ops').read()); self.assertIn(b'Alert inbox',urlopen(self.url+'/signals').read()); self.assertIn(b'How to read a reference index',urlopen(self.url+'/guide').read())
  for page in ('/','/ops','/signals','/guide','/catalog','/commodity','/contract','/methodology'): self.assertIn(b'<script src="ground.js"></script>',urlopen(self.url+page).read()); self.assertIn(b'href="/catalog"',urlopen(self.url+page).read())
  self.assertIn(b'All series</h1>',urlopen(self.url+'/catalog').read()); self.assertIn(b'commodity.js',urlopen(self.url+'/commodity?c=dap').read())
  self.assertIn(b'methodology.js',urlopen(self.url+'/methodology').read()); r=urlopen(self.url+'/methodology.txt'); self.assertTrue(r.headers['Content-Type'].startswith('text/plain')); self.assertIn(b'Method v1.3',r.read())
  for script in ('chart.js','picker.js'): self.assertIn(b'use strict',urlopen(self.url+'/'+script).read())
  self.assertIn(b'pw.ground',urlopen(self.url+'/ground.js').read())
  self.assertEqual(urlopen(self.url+'/contract.wasm').read(4),b'\0asm'); self.assertIn(b'href="/contract"',urlopen(self.url+'/').read())
  with self.assertRaises(HTTPError) as gone: urlopen(self.url+'/workstation')
  self.assertEqual(gone.exception.code,404)
 def test_state_is_light_and_series_has_history(self):
  import json
  rt=self.http.runtime
  wb={'id':'WB.urea','name':'World Bank: Urea','unit':'$/mt','basis':'Urea, bulk.','source_url':'https://thedocs.worldbank.org/x','license':'Non-commercial.','market':'fertilizers-other','section':'Fertilizers',
      'points':[{'date':f'2025-{m:02}-01','value':300.0+m} for m in range(1,13)]}
  bls={'id':'WPU0652','name':'U.S. PPI: Fertilizer materials','unit':'Index','basis':'b','source_url':'https://api.bls.gov/x','license':'Public domain.','points':[{'date':'2025-12-01','value':400.0}]}
  rt.store.ingest([wb,bls],'r1');rt.reload()
  st=json.loads(urlopen(self.url+'/api/state').read())
  self.assertTrue(all('points' not in x and 'flags' not in x for x in st['series']))
  urea=next(x for x in st['series'] if x['id']=='WB.urea');ppi=next(x for x in st['series'] if x['id']=='WPU0652')
  self.assertEqual((urea['market'],urea['section'],urea['summary']['last']['value'],urea['summary']['change']),('fertilizers-other','Fertilizers',312.0,1.0))
  self.assertEqual((ppi['market'],ppi['summary']['prev']),('fertilizers-other',None))
  self.assertEqual((urea['descriptors']['commodity'],urea['descriptors']['approach'],ppi['descriptors']['price_type']),('urea','published price','index'))
  self.assertTrue(urea['headline']['text'].startswith('World Bank: Urea rose 0.3% to 312 $/mt in December 2025'));self.assertIsNone(urea['headline']['size']);self.assertIn('no monthly change is stated',ppi['headline']['text'])
  self.assertIn(b'World Bank: Urea rose 0.3%',urlopen(self.url+'/brief').read())
  full=json.loads(urlopen(self.url+'/api/series?id=WB.urea').read());self.assertEqual(len(full['points']),12);self.assertIn('flags',full)
  with self.assertRaises(HTTPError) as e:urlopen(self.url+'/api/series?id=nope')
  self.assertEqual(e.exception.code,404)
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

class FetchRetryTest(unittest.TestCase):
 def test_network_errors_are_retried_layout_errors_are_not(self):
  import app
  from urllib.error import URLError
  app.RETRY_WAIT=0; events=[]; calls=[]
  def flaky():
   calls.append(1)
   if len(calls)<3: raise URLError('getaddrinfo failed')
   return 'ok'
  self.assertEqual(app.fetch('BLS',flaky,lambda *a:events.append(a)),'ok');self.assertEqual(len(calls),3);self.assertEqual(len(events),2);self.assertIn('retry 1 of 3',events[0][2])
  def broken(): calls.append(1); raise ValueError('header changed')
  calls.clear()
  with self.assertRaises(ValueError): app.fetch('World Bank',broken,lambda *a:None)
  self.assertEqual(len(calls),1)
  def down(): raise TimeoutError()
  with self.assertRaises(TimeoutError): app.fetch('BLS',down,lambda *a:None)
