import tempfile, unittest
from pathlib import Path
from core import Store

# Synthetic data strictly for isolated tests
S = dict(id='test',name='Test fixture',basis='synthetic',unit='index',source_url='https://example.org',license='fixture')
def batch(value): return [dict(S,points=[dict(date='2025-01-01',value=value)])]
class StoreTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup); self.s=Store(Path(self.tmp.name)/'db')
 def test_revision_preserves_original(self):
  for i,v in enumerate([100,100,101,100]): self.s.ingest(batch(v),str(i))
  self.assertEqual([r['value'] for r in self.s.audit('test')],[100,101,100]); self.assertEqual(self.s.series()[0]['points'][0]['value'],100)
 def test_invalid_batch_rolls_back(self):
  with self.assertRaises(ValueError): self.s.ingest(batch(1)+[dict(S,id='bad',points=[{'date':'2025-01-01','value':float('nan')}])],'r')
  self.assertEqual(self.s.series(),[])
 def test_alert_crossing_not_duplicate(self):
  self.s.ingest(batch(80),'a');self.s.rule('test',90);self.s.ingest(batch(99),'b');self.s.evaluate();self.s.evaluate();self.assertEqual(len(self.s.rows('select * from alerts')),1)
 def test_at_or_below_and_delete(self):
  self.s.ingest(batch(99),'a');self.s.rule('test',90,'below');self.assertEqual(self.s.rows('select * from alerts'),[])
  self.s.ingest(batch(85),'b');self.s.evaluate();self.s.evaluate();a=self.s.rows('select message from alerts')
  self.assertEqual(len(a),1);self.assertIn('at or below 90',a[0]['message'])
  with self.assertRaises(ValueError): self.s.rule('test',90,'sideways')
  self.s.delete_rule('test');self.assertEqual(self.s.rows('select * from rules'),[]);self.assertEqual(len(self.s.rows('select * from alerts')),1)
  with self.assertRaises(ValueError): self.s.delete_rule('test')
 def test_reopen_keeps_audit_rules_alerts(self):
  self.s.ingest(batch(80),'a');self.s.rule('test',90);self.s.ingest(batch(99),'b');self.s.evaluate()
  s2=Store(self.s.path)
  self.assertEqual([r['run'] for r in s2.audit('test')],['b','a'])
  self.assertEqual(s2.rows('select series_id,level from rules'),[{'series_id':'test','level':90.0}])
  self.assertEqual(len(s2.rows('select * from alerts')),1); s2.evaluate(); self.assertEqual(len(s2.rows('select * from alerts')),1)
