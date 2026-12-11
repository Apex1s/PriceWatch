"""Brazil Comex Stat connector (specs G9, G10). load() fetches Brazil's monthly imports of sulphur and ammonia, and of
fertilizers from Morocco (freight paid per tonne, FOB Morocco unit values), or raises.

Standard library only. One JSON POST to the trade ministry's open API (no key) returns, per NCM code and month,
the CIF value in US dollars and the net weight in kg; the unit value is CIF / tonnes, in US dollars per tonne.
A month under MIN_TONNES is not published as a price (gap, counted in the report), never filled.
"""
import hashlib
import json
import math
from datetime import date
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

API = 'https://api-comexstat.mdic.gov.br/general?language=en'
PAGE = 'https://comexstat.mdic.gov.br/en/geral'
HOST, FILE_MAX, TIMEOUT, START = 'api-comexstat.mdic.gov.br', 2_000_000, 60, '2015-01'
MIN_TONNES = 5000
LICENSE = ('Source: Comex Stat, Ministry of Development, Industry, Trade and Services of Brazil (MDIC/SECEX), official '
           'foreign trade statistics. Reproduction is free with the source cited. Modified: PriceWatch divides the CIF '
           'value by the net weight to give a unit value and leaves out months under 5,000 t. Local, single-user use only; '
           'not redistributed.')
SECTION = 'Brazil imports (Comex Stat)'
MOROCCO = '474'  # Comex Stat country code
FOB_WHAT = ('monthly trade unit value: FOB value in US dollars divided by net tonnes, all shipments that month, '
            'contract and spot together; not a spot price. Months under 5,000 t are left out.')
FREIGHT_WHAT = ('freight paid divided by net tonnes, all fertilizer shipments from Morocco that month, every cargo size and '
                'contract freight included; an average of what importers paid, not a quoted vessel rate. Months under 5,000 t are left out.')
FOB_MA = (
    ('BR.map-ma', '31054000', 'MAP', 'Monoammonium phosphate (MAP, NCM 31054000) imported into Brazil from Morocco, FOB Morocco'),
    ('BR.tsp-ma', '31031100', 'TSP', 'Triple superphosphate (TSP, NCM 31031100) imported into Brazil from Morocco, FOB Morocco'),
)
WHAT = ('monthly trade unit value: CIF value in US dollars divided by net tonnes, all shipments that month, '
        'contract and spot together; not a spot price. Months under 5,000 t are left out.')
PRODUCTS = (
    ('BR.sulphur', '25030010', 'Sulphur', 'Sulphur in bulk (NCM 25030010) imported into Brazil, CIF Brazil'),
    ('BR.ammonia', '28141000', 'Ammonia', 'Anhydrous ammonia (NCM 28141000) imported into Brazil, CIF Brazil'),
)


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def query(today=None):
    today = today or date.today()
    return {'flow': 'import', 'monthDetail': True, 'period': {'from': START, 'to': f'{today:%Y-%m}'},
            'filters': [{'filter': 'ncm', 'values': [p[1] for p in PRODUCTS]}], 'details': ['ncm'],
            'metrics': ['metricKG', 'metricCIF']}


def query_morocco(today=None):
    today = today or date.today()
    return {'flow': 'import', 'monthDetail': True, 'period': {'from': START, 'to': f'{today:%Y-%m}'},
            'filters': [{'filter': 'chapter', 'values': ['31']}, {'filter': 'country', 'values': [MOROCCO]}],
            'details': ['country', 'ncm'], 'metrics': ['metricKG', 'metricFOB', 'metricFreight']}


def parse_morocco(blob, today=None, min_tonnes=MIN_TONNES):
    """(batch, thin): freight per tonne pooled over every chapter-31 product from Morocco, and FOB Morocco for MAP and TSP."""
    today = today or date.today()
    try:
        rows = json.loads(blob)['data']['list']
    except (ValueError, KeyError, TypeError):
        raise ValueError('Comex Stat layout changed')
    pooled, fob = {}, {}
    for r in rows:
        try:
            if r['country'] != 'Morocco':
                raise ValueError('Comex Stat returned another country')
            code, d = str(r['coNcm']), date(int(r['year']), int(r['monthNumber']), 1)
            kg, value, freight = float(r['metricKG']), float(r['metricFOB']), float(r['metricFreight'])
        except (KeyError, TypeError):
            raise ValueError('Comex Stat layout changed')
        if d > today:
            raise ValueError(f'Future observation for NCM {code} in {d:%Y-%m}')
        f, k = pooled.get(d, (0.0, 0.0)); pooled[d] = (f + freight, k + kg)
        fob.setdefault(code, {})[d] = (value, kg)
    out, thin = [], {}

    def series(sid, months, name, basis, what):
        points = []
        for d in sorted(months):
            amount, kg = months[d]
            tonnes = kg / 1000
            if tonnes < min_tonnes or not amount > 0 or not math.isfinite(amount):
                thin.setdefault(sid, []).append(f'{d:%Y-%m}')
                continue
            points.append({'date': d.isoformat(), 'value': round(amount / tonnes, 2)})
        if not points:
            raise ValueError(f'No month of {sid} reaches {min_tonnes:,} t')
        out.append({'id': sid, 'name': name, 'unit': '$/t', 'basis': f'{basis}; {what}', 'source_url': PAGE,
                    'license': LICENSE, 'market': 'fertilizers-other', 'section': SECTION, 'points': points})

    if not pooled:
        raise ValueError('No fertilizer imports from Morocco')
    series('BR.freight-ma', pooled, 'Comex Stat: Ocean freight, Morocco to Brazil, fertilizers',
           'Ocean freight, fertilizers (chapter 31), Morocco to Brazil, all cargo sizes', FREIGHT_WHAT)
    for sid, code, name, basis in FOB_MA:
        if not fob.get(code):
            raise ValueError(f'No observations for {sid} (NCM {code})')
        series(sid, fob[code], f'Comex Stat: {name} fob Morocco, imports into Brazil', basis, FOB_WHAT)
    return out, thin


def _post(body):
    if urlsplit(API).scheme != 'https' or urlsplit(API).hostname != HOST:
        raise ValueError('Host not allowlisted')
    req = Request(API, data=json.dumps(body).encode(), method='POST',
                  headers={'Content-Type': 'application/json', 'User-Agent': 'PriceWatch/1.0 (local workstation)'})
    with build_opener(_NoRedirect()).open(req, timeout=TIMEOUT) as res:
        if res.status != 200:
            raise ValueError(f'HTTP {res.status} from {HOST}')
        blob = res.read(FILE_MAX + 1)
    if len(blob) > FILE_MAX:
        raise ValueError(f'Response from {HOST} exceeds {FILE_MAX} bytes')
    return blob


def parse(blob, today=None, min_tonnes=MIN_TONNES):
    """(batch, report). A missing product, a changed layout or a future month raises; thin months are counted, not filled."""
    today = today or date.today()
    try:
        rows = json.loads(blob)['data']['list']
    except (ValueError, KeyError, TypeError):
        raise ValueError('Comex Stat layout changed')
    cells = {}
    for r in rows:
        try:
            code, d = str(r['coNcm']), date(int(r['year']), int(r['monthNumber']), 1)
            cif, kg = float(r['metricCIF']), float(r['metricKG'])
        except (KeyError, TypeError, ValueError):
            raise ValueError('Comex Stat layout changed')
        if d > today:
            raise ValueError(f'Future observation for NCM {code} in {d:%Y-%m}')
        cells.setdefault(code, {})[d] = (cif, kg)
    out, thin = [], {}
    for sid, code, name, basis in PRODUCTS:
        months = cells.get(code)
        if not months:
            raise ValueError(f'No observations for {sid} (NCM {code})')
        points = []
        for d in sorted(months):
            cif, kg = months[d]
            tonnes = kg / 1000
            if tonnes < min_tonnes or not cif > 0 or not math.isfinite(cif):
                thin.setdefault(sid, []).append(f'{d:%Y-%m}')
                continue
            points.append({'date': d.isoformat(), 'value': round(cif / tonnes, 2)})
        if not points:
            raise ValueError(f'No month of {sid} reaches {min_tonnes:,} t')
        out.append({'id': sid, 'name': f'Comex Stat: {name}, imports into Brazil', 'unit': '$/t',
                    'basis': f'{basis}; {WHAT}', 'source_url': PAGE, 'license': LICENSE,
                    'market': 'fertilizers-other', 'section': SECTION, 'points': points})
    return out, {'thin_months': thin}


def load():
    """Fetch the monthly import figures and return (batch, info). Raises rather than returning stale data as live."""
    blob = _post(query())
    batch, report = parse(blob)
    blob2 = _post(query_morocco())
    more, thin = parse_morocco(blob2)
    report['thin_months'].update(thin)
    return batch + more, dict(report, sha256=hashlib.sha256(blob + blob2).hexdigest(), bytes=len(blob) + len(blob2))
