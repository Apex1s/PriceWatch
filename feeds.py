"""Official BLS fertilizer PPI connector. load() fetches live data or raises."""
import json
import math
import re
from datetime import date
from pathlib import Path
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parent
API = 'https://api.bls.gov/publicAPI/v2/timeseries/data/'
MAX_BYTES = 2_000_000
META = {'id', 'name', 'unit', 'basis', 'source_url', 'license'}


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


_opener = build_opener(_NoRedirect())


def _points(series, first, last):
    by_date = {}
    for row in series['data']:
        period = row['period']
        if period == 'M13':  # Annual average, not a month.
            continue
        if not re.fullmatch(r'M(?:0[1-9]|1[0-2])', period):
            raise ValueError(f'Unexpected BLS period: {period!r}')
        year = row['year']
        if not re.fullmatch(r'[0-9]{4}', year) or not first <= int(year) <= last:
            raise ValueError(f'Unexpected BLS year: {year!r}')
        stamp = date(int(year), int(period[1:]), 1).isoformat()
        raw = row['value']
        if isinstance(raw, bool) or not isinstance(raw, (int, float, str)):
            raise ValueError(f'Invalid BLS value on {stamp}')
        value = float(raw)
        if not math.isfinite(value) or value <= 0 or stamp in by_date:
            raise ValueError(f'Invalid or duplicate BLS point on {stamp}')
        by_date[stamp] = value
    if not by_date:
        raise ValueError(f'No monthly values for {series["seriesID"]}')
    return [{'date': d, 'value': by_date[d]} for d in sorted(by_date)]


def load():
    """Return a complete normalized refresh. Never pass a seed off as live."""
    markets = json.loads((ROOT / 'markets.json').read_text(encoding='utf-8'))
    for m in markets:
        if (set(m) != META or not all(isinstance(v, str) and v.strip() for v in m.values())
                or not re.fullmatch(r'WPU065[0-9A-Z]+', m['id']) or m['source_url'] != API + m['id']):
            raise ValueError('Invalid BLS market configuration')
    ids = [m['id'] for m in markets]
    if not 1 <= len(ids) <= 25 or len(set(ids)) != len(ids):
        raise ValueError('Expected 1–25 distinct BLS series')
    last = date.today().year
    first = last - 9  # Anonymous API permits ten inclusive calendar years.
    query = dict(seriesid=ids, startyear=str(first), endyear=str(last))
    request = Request(API, json.dumps(query).encode(), {'Content-Type': 'application/json'})
    with _opener.open(request, timeout=12) as response:
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError('Oversized BLS response')
    doc = json.loads(raw)
    if doc['status'] != 'REQUEST_SUCCEEDED' or doc['message']:
        raise ValueError(f'BLS rejected or qualified batch: {doc.get("message")}')
    series = doc['Results']['series']
    indexed = {s['seriesID']: s for s in series}
    if len(series) != len(ids) or set(indexed) != set(ids):
        raise ValueError('BLS returned an incomplete or unexpected set of series')
    return [{**m, 'points': _points(indexed[m['id']], first, last)} for m in markets]
