"""Argentina INDEC connector (spec G11). load() gives DAP and MAP FOB Morocco, and freight paid from Morocco to Argentina, or raises.

Standard library only. INDEC publishes one zip per year (no key): every import line by month, NCM code and country of
origin, with net weight, FOB, freight, insurance and CIF in US dollars. Only the Moroccan fertilizer lines are kept, in a
small local cache with each file's ETag, so an unchanged year is never downloaded twice.
A month under MIN_TONNES is not published as a price (gap, counted in the report), never filled.
"""
import hashlib
import io
import json
import math
import zipfile
from datetime import date
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

URL = 'https://comex.indec.gob.ar/files/zips/imports_{year}_M.zip'
PAGE = 'https://comex.indec.gob.ar/'
HOST, TIMEOUT, START = 'comex.indec.gob.ar', 120, 2019  # no line from Morocco before April 2019
ZIP_MAX, CSV_MAX = 25_000_000, 80_000_000
CACHE = Path(__file__).resolve().parent / 'data' / 'indec-cache.local.json'
MIN_TONNES = 5000
MOROCCO = '127'  # INDEC country code; the files carry codes only (checked against UN Comtrade, spec G11)
LICENSE = ('Source: INDEC (Argentina), foreign trade database, published under a Creative Commons licence; reproduction is '
           'allowed with the source cited. Modified: PriceWatch divides the FOB value, or the freight, by the net weight and '
           'leaves out months under 5,000 t. Local, single-user use only; not redistributed.')
SECTION = 'Argentina imports (INDEC)'
FOB_WHAT = ('monthly trade unit value: FOB value in US dollars divided by net tonnes, all shipments that month, '
            'contract and spot together; not a spot price. One or two cargoes often set the month. Months under 5,000 t are left out.')
FREIGHT_WHAT = ('freight paid divided by net tonnes, all fertilizer shipments from Morocco that month, every cargo size and '
                'contract freight included; an average of what importers paid, not a quoted vessel rate. Months under 5,000 t are left out.')
FOB_MA = (
    ('AR.dap-ma', '31053000', 'DAP', 'Diammonium phosphate (DAP, NCM 31053000) imported into Argentina from Morocco, FOB Morocco'),
    ('AR.map-ma', '31054000', 'MAP', 'Monoammonium phosphate (MAP, NCM 31054000) imported into Argentina from Morocco, FOB Morocco'),
)


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def _get(year, etag=None):
    """(blob, etag) of one yearly file; blob is None when the server says the file has not changed."""
    url = URL.format(year=year)
    if urlsplit(url).scheme != 'https' or urlsplit(url).hostname != HOST:
        raise ValueError('Host not allowlisted')
    headers = {'User-Agent': 'PriceWatch/1.0 (local workstation)'}
    if etag:
        headers['If-None-Match'] = etag
    try:
        with build_opener(_NoRedirect()).open(Request(url, headers=headers), timeout=TIMEOUT) as res:
            if res.status != 200:
                raise ValueError(f'HTTP {res.status} from {HOST}')
            blob, tag = res.read(ZIP_MAX + 1), res.headers.get('ETag')
    except HTTPError as e:
        if e.code == 304 and etag:
            return None, etag
        raise
    if len(blob) > ZIP_MAX:
        raise ValueError(f'Response from {HOST} exceeds {ZIP_MAX} bytes')
    return blob, tag


def _number(text):
    return float(text.strip().replace('.', '').replace(',', '.'))


def extract(blob, year):
    """Moroccan fertilizer lines of one yearly file: [month, ncm, kg, fob, freight]. The line count must match INDEC's own total."""
    try:
        z = zipfile.ZipFile(io.BytesIO(blob))
        data, control = z.getinfo(f'impom{year % 100:02}.csv'), z.getinfo(f'itotm{year % 100:02}.csv')
    except (zipfile.BadZipFile, KeyError):
        raise ValueError(f'INDEC file layout changed ({year})')
    if data.file_size > CSV_MAX or control.file_size > 10_000:
        raise ValueError(f'INDEC file larger than expected ({year})')
    try:
        expected = int(z.read(control).decode('latin-1').splitlines()[1].split(';')[3])
    except (IndexError, ValueError):
        raise ValueError(f'INDEC control total unreadable ({year})')
    out, count = [], 0
    with z.open(data) as fh:
        head = [h.split('(')[0].strip() for h in fh.readline().decode('latin-1').split(';')]
        if head != ['Año', 'mes', 'NCM', 'Porg', 'Pnet', 'FOB', 'Flete', 'Seguro', 'CIF']:
            raise ValueError(f'INDEC columns changed ({year})')
        for raw in fh:
            if not raw.strip():
                continue
            count += 1
            c = [x.strip() for x in raw.decode('latin-1').split(';')]
            if len(c) < 9:
                raise ValueError(f'INDEC line unreadable ({year})')
            if c[3] != MOROCCO or not c[2].startswith('31'):
                continue
            if int(c[0]) != year:
                raise ValueError(f'INDEC file holds another year ({year})')
            out.append([date(year, int(c[1]), 1).isoformat(), c[2], _number(c[4]), _number(c[5]), _number(c[6])])
    if count != expected:
        raise ValueError(f'INDEC file incomplete ({year}): {count} lines, {expected} expected')
    return out


def build(rows, today=None, min_tonnes=MIN_TONNES):
    """(batch, report) from the kept lines. A missing product or a future month raises; thin months are counted, not filled."""
    today = today or date.today()
    pooled, fob = {}, {}
    for d, code, kg, value, freight in rows:
        if date.fromisoformat(d) > today:
            raise ValueError(f'Future observation for NCM {code} in {d[:7]}')
        for months, key, amount in ((pooled, d, freight), (fob.setdefault(code, {}), d, value)):
            a, k = months.get(key, (0.0, 0.0))
            months[key] = (a + amount, k + kg)
    out, thin = [], {}

    def series(sid, months, name, basis, what):
        points = []
        for d in sorted(months):
            amount, kg = months[d]
            tonnes = kg / 1000
            if tonnes < min_tonnes or not amount > 0 or not math.isfinite(amount):
                thin.setdefault(sid, []).append(d[:7])
                continue
            points.append({'date': d, 'value': round(amount / tonnes, 2)})
        if not points:
            raise ValueError(f'No month of {sid} reaches {min_tonnes:,} t')
        out.append({'id': sid, 'name': name, 'unit': '$/t', 'basis': f'{basis}; {what}', 'source_url': PAGE,
                    'license': LICENSE, 'market': 'fertilizers-other', 'section': SECTION, 'points': points})

    for sid, code, name, basis in FOB_MA:
        if not fob.get(code):
            raise ValueError(f'No observations for {sid} (NCM {code})')
        series(sid, fob[code], f'INDEC: {name} fob Morocco, imports into Argentina', basis, FOB_WHAT)
    series('AR.freight-ma', pooled, 'INDEC: Freight, Morocco to Argentina, fertilizers',
           'Freight, fertilizers (chapter 31), Morocco to Argentina, all cargo sizes', FREIGHT_WHAT)
    return out, {'thin_months': thin}


def _read_cache(path):
    try:
        held = json.loads(Path(path).read_text(encoding='utf-8'))
        return held if isinstance(held, dict) else {}
    except (OSError, ValueError):
        return {}


def load(cache=CACHE, today=None, get=None):
    """Refresh the yearly files that can still change and return (batch, info). Raises rather than returning stale data as live."""
    today, get = today or date.today(), get or _get
    held, downloaded, size = _read_cache(cache), [], 0
    for year in range(START, today.year + 1):
        old = held.get(str(year))
        if old and year < today.year - 1:
            continue  # settled year, already held
        try:
            blob, etag = get(year, old and old.get('etag'))
        except HTTPError as e:
            if e.code == 404 and year == today.year and today.month <= 3:
                continue  # the new year's first file comes out in the second half of February
            raise
        if blob is None:
            continue
        held[str(year)] = {'etag': etag, 'sha256': hashlib.sha256(blob).hexdigest(), 'rows': extract(blob, year)}
        downloaded.append(year)
        size += len(blob)
        tmp = Path(cache).with_suffix('.tmp')  # saved per year, so an interrupted first run resumes
        tmp.write_text(json.dumps(held), encoding='utf-8')
        tmp.replace(cache)
    years = [held[str(y)] for y in range(START, today.year + 1) if str(y) in held]
    batch, report = build([r for y in years for r in y['rows']], today)
    digest = hashlib.sha256(''.join(y['sha256'] for y in years).encode()).hexdigest()
    return batch, dict(report, sha256=digest, bytes=size, downloaded=downloaded)
