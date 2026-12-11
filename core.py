"""Local point-in-time store. One transaction per source batch; one connection per operation."""
import hashlib, json, math, sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timezone

def now(): return datetime.now(timezone.utc).isoformat(timespec='milliseconds')

def number(v):
    if isinstance(v,bool) or not isinstance(v,(float,int)) or not math.isfinite(v) or v <= 0: raise ValueError('Expected a positive finite number')
    return v

class Store:
    def __init__(self,path):
        self.path=path
        with self.db() as c:
            c.executescript('''pragma journal_mode=WAL;
            create table if not exists observations(id integer primary key,sid text, date text,value real,seen text,run text,meta text,digest text);
            create index if not exists vintage on observations(sid,date,id);
            create table if not exists runs(run text primary key,seen text,digest text);
            create table if not exists events(id integer primary key,ts text,run text,agent text,status text,message text);
            create table if not exists rules(series_id text primary key,level real,active int default 0);
            create table if not exists alerts(id integer primary key,series_id text,level real,message text,ts text);
            ''')
            if 'direction' not in [r[1] for r in c.execute('pragma table_info(rules)')]: c.execute("alter table rules add column direction text not null default 'above'")  # A4: at or below
    @contextmanager
    def db(self):
        c=sqlite3.connect(self.path,timeout=10); c.row_factory=sqlite3.Row
        try:
            with c: yield c
        finally: c.close()
    def rows(self,sql,args=()):
        with self.db() as c: return [dict(row) for row in c.execute(sql,args)]
    def event(self,run,agent,status,message):
        with self.db() as c: c.execute('insert into events(ts,run,agent,status,message) values(?,?,?,?,?)',(now(),run,agent,status,message))
    def ingest(self,batch,run):
        seen=now(); ids=set()
        if not isinstance(batch,list) or not batch: raise ValueError('Empty source batch')
        digest=hashlib.sha256(json.dumps(batch,sort_keys=True).encode()).hexdigest()
        with self.db() as c:
            for s in batch:
                meta=json.dumps({k:s[k] for k in ('id','name','basis','unit','source_url','license','market','section','compare') if k in s or k not in ('market','section','compare')},sort_keys=True); sid=s['id']; dates=set()
                if sid in ids or not s['points'] or not s['source_url'].startswith(('https://','licensed:')) or not s['license']: raise ValueError('Invalid series')
                ids.add(sid)
                for p in s['points']:
                    d=p['date']; v=number(p['value']); dt=date.fromisoformat(d)
                    if dt.isoformat()!=d or d in dates or dt>date.today(): raise ValueError('Invalid or duplicate date')
                    dates.add(d); old=c.execute('select value,meta from observations where sid=? and date=? order by id desc limit 1',(sid,d)).fetchone()
                    if not old or (old['value'],old['meta'])!=(v,meta): c.execute('insert into observations(sid,date,value,seen,run,meta,digest) values(?,?,?,?,?,?,?)',(sid,d,v,seen,run,meta,digest))
            c.execute('insert into runs values(?,?,?)',(run,seen,digest))
    def series(self):
        groups={}
        for r in self.rows('select * from observations where id in (select max(id) from observations group by sid,date) order by sid,date'):
            g=groups.setdefault(r['sid'],{'points':[]}); g.update(json.loads(r['meta'])); g['points'].append({'date':r['date'],'value':r['value']})
        return list(groups.values())
    def audit(self,sid): return self.rows('select date,value,seen,run,meta,digest from observations where sid=? order by id desc',(sid,))
    def rule(self,sid,level,direction='above'):
        number(level)
        if direction not in ('above','below'): raise ValueError('Direction must be above or below')
        with self.db() as c:
            if not c.execute('select 1 from observations where sid=? limit 1',(sid,)).fetchone(): raise ValueError('Unknown series')
            c.execute('insert into rules(series_id,level,active,direction) values(?,?,0,?) on conflict(series_id) do update set level=excluded.level,direction=excluded.direction,active=0 where rules.level!=excluded.level or rules.direction!=excluded.direction',(sid,level,direction))
        self.evaluate()
    def delete_rule(self,sid):
        """A4: remove the level; alerts already recorded stay in the inbox."""
        with self.db() as c:
            if not c.execute('delete from rules where series_id=?',(sid,)).rowcount: raise ValueError('No rule for this series')
    def evaluate(self):
        with self.db() as c:
            c.execute('begin immediate')
            for r in c.execute('select * from rules').fetchall():
                p=c.execute('select value,date from observations where sid=? order by date desc,id desc limit 1',(r['series_id'],)).fetchone(); below=r['direction']=='below'; active=p['value']<=r['level'] if below else p['value']>=r['level']
                if active and not r['active']: c.execute('insert into alerts(series_id,level,message,ts) values(?,?,?,?)',(r['series_id'],r['level'],f"{p['date']}: {p['value']:g} at or {'below' if below else 'above'} {r['level']:g}",now()))
                c.execute('update rules set active=? where series_id=?',(active,r['series_id']))
