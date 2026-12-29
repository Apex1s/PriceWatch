"""PriceWatch single-user local server. Run: python app.py"""
import argparse,html,json,logging,mimetypes,os,threading,time,uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from core import Store
import crew
ROOT=Path(__file__).resolve().parent

RETRY_WAIT=10  # seconds before the first retry; then 20 and 30 (one minute in all)

def fetch(name,fn,ev,tries=4):
    """Call a source loader; retry only network errors (DNS, refused, timeout), never layout or value errors."""
    for i in range(tries):
        try: return fn()
        except OSError as e:
            if i==tries-1: raise
            ev('scout','start',f'{name} unreachable ({type(e).__name__}); retry {i+1} of {tries-1} in {RETRY_WAIT*(i+1)} s')
            time.sleep(RETRY_WAIT*(i+1))

class Runtime:
    def __init__(self,path,licensed_config=None):
        self.store=Store(path); self.lock=threading.Lock(); self.data=[]; self.light=[]; self.licensed_config=licensed_config; self.lic=None; self.es_update=None
        import licensed as _lic
        if licensed_config and _lic.enabled(licensed_config):  # G6: licensed values live in their own database beside the main one; "enabled": false switches them off
            from licensed import LicensedStore
            self.lic=LicensedStore(str(Path(path).with_name('licensed.sqlite')))
        self.reload()
    def store_for(self,sid): return self.lic if self.lic and str(sid).startswith('LIC.') else self.store
    def reload(self):
        data=self.store.series()
        if self.lic:
            ahead=self.lic.outlooks(); lic=self.lic.series()
            extra=self.lic.details()
            for s in lic: s['outlook']=ahead.get(s['id']); s.update(extra.get(s['id'],{}))
            for s in lic:  # G6: every publisher forecast for the same market, own first, for the comparison chart
                peers=[x for x in lic if x is s or (s.get('compare') and x.get('compare')==s.get('compare'))]
                s['outlooks']=[dict(series_id=x['id'],name=x['name'],**x['outlook']) for x in sorted(peers,key=lambda x:x is not s) if x.get('outlook')]
            data+=lic
        if data:
            from analytics_pw import forecast,unavailable_reason,unusual_moves,headline
            from descriptors import describe
            for s in data:
                s['descriptors']=describe(s)
                s['forecast']=forecast(s['points']); s['forecast_note']=unavailable_reason(s['points']) if s['forecast'] is None else None; s['flags']=unusual_moves(s['points']); s['headline']=headline(s['name'],s.get('unit'),s['points'])
                s.setdefault('market','fertilizers-other'); s.setdefault('section','U.S. producer price indexes (BLS)'); s['summary']=summary(s)
        self.data=data; self.light=[{k:v for k,v in s.items() if k not in ('points','flags','weekly','range')} for s in data]
    def start(self,seed=False):
        if not self.lock.acquire(False): return False
        threading.Thread(target=self.work,args=(seed,),daemon=True).start(); return True
    def work(self,seed):
        run=('seed-' if seed else 'refresh-')+uuid.uuid4().hex[:12]; agent='control'; ev=lambda a,s,m:self.store.event(run,a,s,m)
        try:
            ev(agent,'start','Opening local snapshot' if seed else 'Starting source refresh'); ev(agent,'handoff','Dispatch → scout'); agent='scout'; ev(agent,'start','Reading bundled source snapshot' if seed else 'Fetching official series')
            report=None;es=[];es_rep=None;br=[];br_rep=None;ar=[];ar_rep=None
            if seed: batch=json.loads((ROOT/'data/seed.json').read_text(encoding='utf-8-sig'))
            else:
                import feeds,worldbank
                batch=fetch('BLS',feeds.load,ev)
                wb,report=fetch('World Bank',worldbank.load,ev); batch=batch+wb
                try:  # G8: an open secondary source; its failure keeps the stored values and does not stop the run
                    import eurostat
                    es,es_rep=fetch('Eurostat',eurostat.load,ev); batch=batch+es; self.es_update=es_rep.get('last_update'); ev(agent,'done',f"Eurostat Comext dataset last updated {self.es_update}")
                except Exception as e:
                    logging.exception('Eurostat fetch failed');ev(agent,'error',f'Eurostat Comext not refreshed (stored values kept): {type(e).__name__}: {e}'[:300])
                try:  # G9: Brazil Comex Stat, same rule as Eurostat
                    import comexstat
                    br,br_rep=fetch('Comex Stat',comexstat.load,ev); batch=batch+br
                except Exception as e:
                    logging.exception('Comex Stat fetch failed');ev(agent,'error',f'Comex Stat not refreshed (stored values kept): {type(e).__name__}: {e}'[:300])
                try:  # G11: Argentina INDEC, same rule as Eurostat
                    import indec
                    ar,ar_rep=fetch('INDEC',indec.load,ev); batch=batch+ar; ev(agent,'done','INDEC yearly files downloaded: '+(', '.join(map(str,ar_rep['downloaded'])) or 'none, unchanged'))
                except Exception as e:
                    logging.exception('INDEC fetch failed');ev(agent,'error',f'INDEC not refreshed (stored values kept): {type(e).__name__}: {e}'[:300])
            lic=None
            if self.lic:
                try:
                    import licensed
                    lic=licensed.load(self.licensed_config)
                    if lic: ev(agent,'done',f"{len(lic[0])} licensed series from {len(lic[2]['files'])} local files (private)")
                except Exception as e:
                    logging.exception('Licensed import failed');ev(agent,'error',f'Licensed files not imported: {type(e).__name__}: {e}'[:300])
            ev(agent,'done',f'{len(batch)} series received' if report is None else f"{len(batch)-len(wb)-len(es)-len(br)-len(ar)} BLS + {len(wb)} World Bank + {len(es)} Eurostat + {len(br)} Comex Stat + {len(ar)} INDEC series (release {report['release'][:12]}…, sha256 {report['sha256'][:12]}…)");ev(agent,'handoff','Source batch → audit');agent='audit';ev(agent,'start','Checking basis, dates and values');self.store.ingest(batch,run)
            if report and (report['rejected'] or report['error_cells']): ev(agent,'done','Rejected, not filled: '+'; '.join(f"{k} {', '.join(v)}" for k,v in report['rejected'].items())+('; error cells: '+', '.join(f'{k} ×{n}' for k,n in report['error_cells'].items()) if report['error_cells'] else ''))
            if br_rep and br_rep['thin_months']: ev(agent,'done','Comex Stat months under 5,000 t left out, not filled: '+'; '.join(f"{k} ×{len(v)}" for k,v in br_rep['thin_months'].items()))
            if ar_rep and ar_rep['thin_months']: ev(agent,'done','INDEC months under 5,000 t left out, not filled: '+'; '.join(f"{k} ×{len(v)}" for k,v in ar_rep['thin_months'].items()))
            if es_rep and es_rep['thin_months']: ev(agent,'done','Eurostat months under 5,000 t left out, not filled: '+'; '.join(f"{k} ×{len(v)}" for k,v in es_rep['thin_months'].items()))
            if report and report['new_headers']: ev(agent,'done','New World Bank headers not ingested (review first): '+', '.join(report['new_headers']))
            if lic:
                self.lic.ingest(lic[0],run);self.lic.save_outlooks(lic[1]);self.lic.save_details(lic[2].get('details',{}));r=lic[2]
                skipped=[f"{k} {', '.join(v)}" for key in ('out_of_sequence','rejected') for k,v in r[key].items()]+[f'{k} error cells ×{n}' for k,n in r['error_cells'].items()]
                if skipped: ev(agent,'done','Licensed rows rejected, not filled: '+'; '.join(skipped))
            ev(agent,'done','Vintages recorded');ev(agent,'handoff','Validated history → analyst');agent='analyst';ev(agent,'start','Running walk-forward evaluation');self.reload();ev(agent,'done','Forecasts evaluated');ev(agent,'handoff','Latest observations → signal');agent='signal';ev(agent,'start','Checking threshold crossings');self.store.evaluate();self.lic and self.lic.evaluate();ev(agent,'done','Alert inbox updated');ev('control','done','Snapshot loaded' if seed else 'Refresh complete')
        except Exception as e:
            logging.exception('Pipeline failed');ev(agent,'error',f'{type(e).__name__}: stage failed; inspect local server log');ev('control','error','Run incomplete')
        finally: self.lock.release()
    def state(self,after=None):
        s=self.store;last=s.rows('select seen from runs order by rowid desc limit 1')
        ev=s.rows('select * from (select * from events order by id desc limit 180) order by id') if after is None else s.rows('select * from events where id>? order by id limit 500',(after,))
        alerts=s.rows('select * from alerts order by id desc limit 150'); rules=s.rows('select series_id,level,direction from rules')
        if self.lic:
            alerts=sorted(alerts+self.lic.rows('select * from alerts order by id desc limit 150'),key=lambda a:a['ts'],reverse=True)[:150]; rules+=self.lic.rows('select series_id,level,direction from rules')
        from releases import schedule
        if self.es_update is None:  # I6: after a restart, read the release date back from the last refresh that reported it
            r=s.rows("select message from events where message like 'Eurostat Comext dataset last updated %' order by id desc limit 1")
            if r: self.es_update=r[0]['message'].rsplit('updated ',1)[1]
        return dict(series=self.light,running=self.lock.locked(),events=ev,alerts=alerts,rules=rules,asof=last[0]['seen'] if last else None,releases=schedule(self.light,eurostat_update=self.es_update))
    def answer(self,sid,q):
        s=next((s for s in self.data if s['id']==sid),None)
        if not s or not isinstance(q,str) or not 0<len(q.strip())<=500: raise ValueError('Select a series and ask a short question')
        p=s['points'][-1];text=q.lower(); f=s['forecast']; ans='No supporting evidence for that question. Ask for the latest value, change, source or forecast.'
        if any(x in text for x in ('why','cause','reason')): ans='The source records observations, not causes. No causal explanation is available.'
        elif any(x in text for x in ('forecast','predict','outlook')): ans=(f"Next period: {f['prediction']:.2f} {s['unit']}; empirical interval {f['low']:.2f} to {f['high']:.2f}." if f else 'Insufficient comparable history for a forecast.')
        elif any(x in text for x in ('change','move','trend')) and len(s['points'])>1:
            prev=s['points'][-2];ans=f"From {prev['date']} to {p['date']}, change was {p['value']-prev['value']:+.2f} {s['unit']}."
        elif any(x in text for x in ('price','value','latest','level','source','basis')): ans=f"{s['name']}: {p['value']:g} {s['unit']} on {p['date']}. Basis: {s['basis']}."
        return dict(answer=ans,source_url=s['source_url'])

def summary(s):
    """Latest, previous, change, 12-month range and flags: the card and matrix facts, without sending every point."""
    p=s['points']
    if not p: return None
    last=p[-1]; prev=p[-2] if len(p)>1 else None; n=lambda d: int(d[:4])*12+int(d[5:7]); year=[x['value'] for x in p if n(x['date'])>n(last['date'])-12]
    return dict(last=last,prev=prev,change=last['value']-prev['value'] if prev else None,pct=(last['value']-prev['value'])/prev['value']*100 if prev else None,
                low12=min(year),high12=max(year),months12=len(year),count=len(p),flags=len(s['flags']),lastFlag=s['flags'][-1] if s['flags'] else None)

def scheduled_refresh(rt,wait=time.sleep,retry=60):
    """Start the daily refresh; if a run is in progress, wait for it instead of skipping a whole day."""
    if rt.start(): return
    logging.warning('Daily refresh deferred: another run is in progress')
    while not rt.start(): wait(retry)

def make_server(path,port,licensed_config=None):
    rt=Runtime(path,licensed_config)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def send(self,code,payload,ctype='application/json'):
            blob=payload if isinstance(payload,bytes) else (json.dumps(payload,allow_nan=False) if ctype=='application/json' else payload).encode();self.send_response(code);self.send_header('Content-Type',ctype+('; charset=utf-8' if ctype.startswith('text/') else ''));self.send_header('Content-Length',str(len(blob)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-Frame-Options','DENY');self.end_headers();self.wfile.write(blob)
        def allowed(self):return self.headers.get('Host') in (f'localhost:{self.server.server_port}',f'127.0.0.1:{self.server.server_port}')
        def do_GET(self):
            if not self.allowed():return self.send(403,{'error':'Loopback only'})
            u=urlsplit(self.path); path=u.path
            if path=='/api/state':
                after=parse_qs(u.query).get('after',[None])[0]
                if after is not None and not after.isdigit():return self.send(400,{'error':'after must be a non-negative event id'})
                return self.send(200,rt.state(None if after is None else int(after)))
            if path=='/api/series':
                s=next((s for s in rt.data if s['id']==parse_qs(u.query).get('id',[''])[0]),None)
                return self.send(200,s) if s else self.send(404,{'error':'Unknown series'})
            if path=='/api/crew':return self.send(200,crew.snapshot())
            if path=='/api/audit':return self.send(200,{'rows':rt.store_for(parse_qs(u.query).get('id',[''])[0]).audit(parse_qs(u.query).get('id',[''])[0])})
            if path=='/brief':
                lines=['PRICEWATCH | Weekly desk brief',datetime.now(timezone.utc).date().isoformat(),'Latest available observations; these are not weekly price changes.']+(['Includes licensed data: for your own use, do not share.'] if any(x['id'].startswith('LIC.') for x in rt.data) else [])+['']
                for s in rt.data:
                    p=s['points'][-1];lines.extend([f"{s['name']} | {p['date']}: {p['value']:g} {s['unit']}"]+([s['headline']['text']] if s.get('headline') else [])+[s['basis'],s['source_url'],''])
                return self.send(200,'\n'.join(lines),'text/plain')
            files={'/':ROOT/'web/desk.html','/ops':ROOT/'web/ops.html','/signals':ROOT/'web/signals.html','/guide':ROOT/'web/guide.html','/catalog':ROOT/'web/catalog.html','/commodity':ROOT/'web/commodity.html','/contract':ROOT/'web/contract.html','/crew':ROOT/'ops/crew.html','/methodology':ROOT/'web/methodology.html','/methodology.txt':ROOT/'specs/methodology.txt','/openapi.json':ROOT/'specs/openapi.json'};f=files.get(path)
            if not f:
                base=(ROOT/'web').resolve(); f=(base/path.lstrip('/')).resolve();
                if base not in f.parents or f.suffix.lower() not in {'.html','.js','.css','.svg','.png','.ico','.mjs','.woff2','.wasm'}:return self.send(404,{'error':'Not found'})
            if not f.is_file():return self.send(404,{'error':'Not found'})
            return self.send(200,f.read_bytes(),mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
        def do_POST(self):
            if not self.allowed() or self.headers.get('Origin','http://'+self.headers['Host'])!='http://'+self.headers['Host']:return self.send(403,{'error':'Same-origin requests only'})
            if self.headers.get_content_type()!='application/json':return self.send(415,{'error':'Use application/json'})
            try:
                n=int(self.headers.get('Content-Length','0'));self.connection.settimeout(5)
                if not 1<=n<=4096: return self.send(413,{'error':'Invalid payload size'})
                d=json.loads(self.rfile.read(n));
                if not isinstance(d,dict):raise ValueError('JSON object required')
                if self.path=='/api/run':
                    if not rt.start():return self.send(409,{'error':'Worker already running'})
                    return self.send(202,{'started':True})
                if self.path=='/api/rules': rt.store_for(d['series_id']).rule(d['series_id'],d['level'],d.get('direction','above'));return self.send(200,{'saved':True})
                if self.path=='/api/rules/delete': rt.store_for(d['series_id']).delete_rule(d['series_id']);return self.send(200,{'deleted':True})
                if self.path=='/api/ask':return self.send(200,rt.answer(d['series_id'],d['question']))
                return self.send(404,{'error':'Not found'})
            except (ValueError,TypeError,KeyError,OverflowError,TimeoutError):return self.send(400,{'error':'Invalid request values'})
    h=ThreadingHTTPServer(('127.0.0.1',port),Handler);h.runtime=rt;return h

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);args=parser.parse_args();d=ROOT/'data';d.mkdir(exist_ok=True);import licensed;srv=make_server(d/'pricewatch.sqlite',args.port,licensed.CONFIG);rt=srv.runtime
    def automatic():
        if not rt.data and (d/'seed.json').exists():
            rt.start(True)
            with rt.lock: pass
        while True:
            scheduled_refresh(rt);time.sleep(86400)
    threading.Thread(target=automatic,daemon=True).start();print(f'PriceWatch: http://127.0.0.1:{srv.server_port}',flush=True);srv.serve_forever()
if __name__=='__main__':main()
