"""Private import of licensed price files the owner already holds (spec G6).

Files stay where the owner keeps them; the mapping lives in data/licensed.local.json and the values in
data/licensed.sqlite, both ignored by git. PriceWatch never fetches these files. Standard library only.
"""
import fnmatch, hashlib, json, math, re
from datetime import date, timedelta
from pathlib import Path
from core import Store, now
from worldbank import read_sheet, _col

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / 'data' / 'licensed.local.json'
DATABASE = ROOT / 'data' / 'licensed.sqlite'
NOTICE = 'Licensed data: for your own use, do not share.'
FILE_KEYS = {'pattern', 'publisher', 'product', 'sheet', 'header_row', 'period_column', 'frequency', 'values', 'forecast', 'unit', 'series'}
OPTIONAL = {'unit_cell', 'unit_row'}
SERIES_KEYS = {'id', 'column', 'name', 'basis'}
MONTH = re.compile(r'(\d{4})M(0[1-9]|1[0-2])')
FORECAST_FORMAT = re.compile(r'"f"|\\f')  # a number format that prints an "f" after the date marks a forecast row
MAX_FILE = 64 * 1024 * 1024


class LicensedStore(Store):
    """The point-in-time store, in its own database, plus the latest publisher forecast per series."""
    def __init__(self, path=DATABASE):
        super().__init__(path)
        with self.db() as c:
            c.execute('create table if not exists outlooks(sid text primary key, source text, points text, seen text)')
            c.execute('create table if not exists details(sid text primary key, data text, seen text)')  # weekly points and low/high ranges

    def save_outlooks(self, outlooks):
        with self.db() as c:
            for sid, o in outlooks.items():
                c.execute('insert into outlooks values(?,?,?,?) on conflict(sid) do update set source=excluded.source,points=excluded.points,seen=excluded.seen',
                          (sid, o['source'], json.dumps(o['points']), now()))

    def save_details(self, details):
        with self.db() as c:
            for sid, d in details.items():
                c.execute('insert into details values(?,?,?) on conflict(sid) do update set data=excluded.data,seen=excluded.seen', (sid, json.dumps(d), now()))

    def details(self):
        return {r['sid']: json.loads(r['data']) for r in self.rows('select * from details')}

    def outlooks(self):
        return {r['sid']: {'source': r['source'], 'points': json.loads(r['points'])} for r in self.rows('select * from outlooks')}


def enabled(path=CONFIG):
    """True when a mapping exists and the owner has not switched it off with "enabled": false."""
    if not path or not Path(path).exists():
        return False
    try:
        return json.loads(Path(path).read_text(encoding='utf-8-sig')).get('enabled', True) is not False
    except (ValueError, AttributeError):
        return True  # a broken file is reported by config(), not silently treated as off


def config(path=CONFIG):
    """The owner's mapping, validated, or None when there is none or it is switched off (the feature is then off)."""
    if not enabled(path):
        return None
    cfg = json.loads(Path(path).read_text(encoding='utf-8-sig'))
    if not isinstance(cfg, dict) or not isinstance(cfg.get('folder'), str) or not isinstance(cfg.get('files'), list):
        raise ValueError('Licensed configuration needs "folder" and "files"')
    ids = set()
    for f in cfg['files']:
        if (not isinstance(f, dict) or not FILE_KEYS <= set(f) or set(f) - FILE_KEYS - OPTIONAL
                or f['frequency'] not in ('monthly', 'weekly') or f['values'] not in ('single', 'low-high', 'low-high-ave')
                or f['forecast'] not in ('none', 'format', 'column') or not isinstance(f['header_row'], int) or f['header_row'] < 1
                or not re.fullmatch(r'[A-Z]{1,3}', f['period_column']) or not f['series']):
            raise ValueError(f'Invalid licensed file entry: {f.get("pattern") if isinstance(f, dict) else f!r}')
        for s in f['series']:
            extra = {'forecast_column'} if f['forecast'] == 'column' else set()
            if (not SERIES_KEYS | extra <= set(s) or set(s) - SERIES_KEYS - extra - {'compare'} or ('compare' in s and not re.fullmatch(r'[a-z0-9-]+', str(s['compare']))) or not re.fullmatch(r'LIC\.[a-z0-9-]+', s['id']) or s['id'] in ids
                    or not all(isinstance(s[k], str) and s[k].strip() for k in set(s))):
                raise ValueError(f'Invalid licensed series: {s.get("id")!r}')
            ids.add(s['id'])
    return cfg


def newest(folder, pattern):
    """The most recently modified file matching the pattern, so a new release replaces the old one."""
    hits = [p for p in Path(folder).iterdir() if p.is_file() and not p.name.startswith('~$') and fnmatch.fnmatch(p.name, pattern)]
    if not hits:
        raise FileNotFoundError(f'No file matches {pattern!r}')
    return max(hits, key=lambda p: (p.stat().st_mtime, p.name))


def _text(cell):
    return (cell[0] if isinstance(cell, tuple) else cell) or ''


def _period(cell):
    """Month start for an Excel date serial or a 2020M01 code; None for anything else."""
    raw = _text(cell).strip()
    m = MONTH.fullmatch(raw)
    if m:
        return date(int(m.group(1)), int(m.group(2)), 1), None
    try:
        serial = float(raw)
    except ValueError:
        return None, None
    if not 20000 < serial < 80000:  # 1954..2119: anything else is not a date in these files
        return None, None
    day = date(1899, 12, 30) + timedelta(days=int(serial))
    return day.replace(day=1), day


def _number(raw, report, sid, when):
    raw = raw.strip()
    if not raw:
        return None
    if raw.startswith('#'):
        report['error_cells'][sid] = report['error_cells'].get(sid, 0) + 1
        return None
    try:
        v = float(raw)
    except ValueError:
        report['error_cells'][sid] = report['error_cells'].get(sid, 0) + 1
        return None
    if not math.isfinite(v) or v <= 0:  # G2: not a price; listed in the report, never filled
        report['rejected'].setdefault(sid, []).append(when)
        return None
    return v


def parse(blob, entry, file_name, today=None):
    """(series batch, {sid: outlook}, report) for one workbook. Raises when the layout no longer matches the mapping."""
    today = today or date.today()
    rows = read_sheet(blob, entry['sheet'], formats=True)
    h = entry['header_row'] - 1
    if h >= len(rows):
        raise ValueError(f'{file_name}: header row {entry["header_row"]} is past the end of the sheet')
    where = {}
    for k, cell in rows[h].items():
        t = _text(cell).strip()
        if t:
            where.setdefault(t, k)
    if 'unit_cell' in entry:
        ref = entry['unit_cell']; r = int(re.search(r'\d+', ref).group()) - 1
        if r >= len(rows) or entry['unit'] not in _text(rows[r].get(_col(ref))):
            raise ValueError(f'{file_name}: unit cell {ref} no longer says {entry["unit"]!r}')
    pc = _col(entry['period_column'])
    report = {'error_cells': {}, 'rejected': {}, 'out_of_sequence': {}}
    batch, outlooks = [], {}
    for s in entry['series']:
        sid = s['id']
        if s['column'] not in where:
            raise ValueError(f'{file_name}: column {s["column"]!r} not found in header row {entry["header_row"]}')
        k = where[s['column']]
        if 'unit_row' in entry and _text(rows[entry['unit_row'] - 1].get(k)).strip() != entry['unit']:
            raise ValueError(f'{file_name}: unit changed for {s["column"]!r}')
        start = h + 1
        ranged = entry['values'] != 'single'
        if ranged:
            want = ['low', 'high'] + (['ave'] if entry['values'] == 'low-high-ave' else [])
            pair = next((i for i in range(h + 1, min(h + 4, len(rows)))
                         if [_text(rows[i].get(k + j)).strip().lower() for j in range(len(want))] == want), None)
            if pair is None:
                raise ValueError(f'{file_name}: no {"/".join(w.title() for w in want)} columns under {s["column"]!r}')
            start = pair + 1
        fk = None
        if entry['forecast'] == 'column':
            if s['forecast_column'] not in where:
                raise ValueError(f'{file_name}: forecast column {s["forecast_column"]!r} not found')
            fk = where[s['forecast_column']]
        actual, ahead, last, weeks, ranges = {}, {}, None, [], {}
        for r in rows[start:]:
            month, day = _period(r.get(pc))
            if month is None:
                continue
            when = f'{(day or month):%Y-%m-%d}'
            if last is not None and (day or month) <= last:  # a mislabelled row: rejected and reported, never re-dated
                report['out_of_sequence'].setdefault(sid, []).append(when)
                continue
            last = day or month
            lo = hi = None
            if ranged:
                lo = _number(_text(r.get(k)), report, sid, when); hi = _number(_text(r.get(k + 1)), report, sid, when)
                ave = _number(_text(r.get(k + 2)), report, sid, when) if entry['values'] == 'low-high-ave' else None
                v = ave if ave is not None else (lo + hi) / 2 if lo is not None and hi is not None else None
            else:
                v = _number(_text(r.get(k)), report, sid, when)
            fmt = r.get(pc)[1] if isinstance(r.get(pc), tuple) else None
            is_forecast = entry['forecast'] == 'format' and bool(fmt) and bool(FORECAST_FORMAT.search(str(fmt)))
            if fk is not None:
                fv = _number(_text(r.get(fk)), report, sid, when)
                if fv is not None:
                    ahead.setdefault(month, []).append(fv)
            if v is None:
                continue
            if is_forecast:
                ahead.setdefault(month, []).append(v)
                continue
            if month > today:
                raise ValueError(f'{file_name}: an actual price dated {month:%Y-%m}, after today, in {s["column"]!r}')
            actual.setdefault(month, []).append(v)
            if entry['frequency'] == 'weekly':
                weeks.append({'date': when, 'value': round(v, 4), **({'low': lo, 'high': hi} if lo is not None and hi is not None else {})})
            if lo is not None and hi is not None:
                g = ranges.setdefault(month, [lo, hi]); g[0] = min(g[0], lo); g[1] = max(g[1], hi)
        if not actual:
            raise ValueError(f'{file_name}: no actual prices for {s["column"]!r}')
        weekly = entry['frequency'] == 'weekly'
        points = [{'date': m.isoformat(), 'value': round(sum(v) / len(v), 4)} for m, v in sorted(actual.items())]
        basis = s['basis'] + (' Monthly average of weekly assessments.' if weekly else '') + {'low-high': ' Midpoint of low and high.', 'low-high-ave': ' Published average of low and high.'}.get(entry['values'], '')
        source = f'{entry["publisher"]}, {entry["product"]} ({file_name})'
        batch.append({'id': sid, 'name': f'{entry["publisher"]}: {s["name"]}', 'unit': entry['unit'], 'basis': basis,
                      'source_url': 'licensed:' + file_name, 'license': f'Licensed, private. {source}. {NOTICE}',
                      'market': 'licensed', 'section': f'{entry["publisher"]} ({entry["product"]})', 'points': points,
                      **({'compare': s['compare']} if 'compare' in s else {})})
        extra = {}
        if weeks:
            extra['weekly'] = weeks
        if ranges:
            extra['range'] = [{'date': m.isoformat(), 'low': lh[0], 'high': lh[1]} for m, lh in sorted(ranges.items())]
        if extra:
            report.setdefault('details', {})[sid] = extra
        if ahead:
            outlooks[sid] = {'source': source, 'points': [{'date': m.isoformat(), 'value': round(sum(v) / len(v), 4)} for m, v in sorted(ahead.items())]}
    return batch, outlooks, report


def load(path=CONFIG, today=None):
    """(batch, outlooks, report) from the owner's files, or None when no mapping is set up. Raises on any layout change."""
    cfg = config(path)
    if cfg is None:
        return None
    batch, outlooks, report = [], {}, {'files': [], 'error_cells': {}, 'rejected': {}, 'out_of_sequence': {}}
    for entry in cfg['files']:
        p = newest(cfg['folder'], entry['pattern'])
        if p.stat().st_size > MAX_FILE:
            raise ValueError(f'{p.name}: larger than {MAX_FILE >> 20} MB')
        blob = p.read_bytes()
        b, o, r = parse(blob, entry, p.name, today)
        batch += b; outlooks.update(o)
        report['files'].append({'file': p.name, 'sha256': hashlib.sha256(blob).hexdigest(), 'series': len(b)})
        for k in ('error_cells', 'rejected', 'out_of_sequence', 'details'):
            report.setdefault(k, {}).update(r.get(k, {}))
    return batch, outlooks, report
