"""Eurostat Comext connector (specs G8, G9). load() fetches EU imports (from Morocco; ammonia from all non-EU countries
and from Algeria) and returns unit values or raises.

Standard library only. One SDMX-CSV request (dataset DS-045409, monthly, by CN8 product) returns the value in
euros and the quantity in 100 kg for each product; the unit value is value / tonnes, in EUR per tonne. A month
under MIN_TONNES is not published as a price (gap, counted in the report), never filled.
"""
import csv
import hashlib
import io
import math
from datetime import date
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

DATASET = 'DS-045409'
BASE = 'https://ec.europa.eu/eurostat/api/comext/dissemination/sdmx/2.1/data/'
PAGE = 'https://ec.europa.eu/eurostat/comext/newxtweb/'
HOST, FILE_MAX, TIMEOUT, START = 'ec.europa.eu', 4_000_000, 60, '2015-01'
MIN_TONNES = 5000
LICENSE = ('Source: Eurostat, Comext dataset DS-045409 (EU trade since 2002 by CN8), reused under the Eurostat copyright '
           'notice (CC BY 4.0). Modified: PriceWatch divides the value in euros by the quantity to give a unit value and '
           'leaves out months under 5,000 t. Eurostat is not responsible for this reuse.')
SECTION = 'EU imports (Eurostat Comext)'
WHAT = ('monthly trade unit value: customs value in euros divided by net tonnes, all shipments that month, '
        'contract and spot together; not a spot price. Months under 5,000 t are left out.')
# (id, partner, CN code, short name, basis clause)
PRODUCTS = (
    ('ES.dap-ma', 'MA', '31053000', 'DAP', 'Diammonium phosphate (DAP, CN 31053000) imported into the EU from Morocco, CIF EU border'),
    ('ES.map-ma', 'MA', '31054000', 'MAP', 'Monoammonium phosphate (MAP, CN 31054000) imported into the EU from Morocco, CIF EU border'),
    ('ES.tsp-ma', 'MA', '31031100', 'TSP', 'Triple superphosphate (TSP, at least 35% P2O5, CN 31031100) imported into the EU from Morocco, CIF EU border'),
    ('ES.phosacid-ma', 'MA', '28092000', 'Phosphoric acid', 'Phosphoric acid (CN 28092000) imported into the EU from Morocco, CIF EU border'),
    ('ES.rock-ma', 'MA', '25101000', 'Phosphate rock', 'Phosphate rock, unground (CN 25101000) imported into the EU from Morocco, CIF EU border'),
    ('ES.ammonia-extra', 'EXT_EU', '28141000', 'Ammonia', 'Anhydrous ammonia (CN 28141000) imported into the EU from all non-EU countries, CIF EU border'),
    ('ES.ammonia-dz', 'DZ', '28141000', 'Ammonia', 'Anhydrous ammonia (CN 28141000) imported into the EU from Algeria, CIF EU border'),
)
ORIGIN = {'MA': 'from Morocco', 'EXT_EU': 'from all non-EU countries', 'DZ': 'from Algeria'}


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def url(start=START):
    partners = '+'.join(dict.fromkeys(p[1] for p in PRODUCTS))
    codes = '+'.join(dict.fromkeys(p[2] for p in PRODUCTS))
    return f'{BASE}{DATASET}/M.EU.{partners}.{codes}.1.VALUE_IN_EUROS+QUANTITY_IN_100KG?startPeriod={start}&format=SDMX-CSV'


def _get(address):
    if urlsplit(address).scheme != 'https' or urlsplit(address).hostname != HOST:
        raise ValueError(f'Host not allowlisted: {urlsplit(address).hostname}')
    with build_opener(_NoRedirect()).open(Request(address, headers={'User-Agent': 'PriceWatch/1.0 (local workstation)'}), timeout=TIMEOUT) as res:
        if res.status != 200:
            raise ValueError(f'HTTP {res.status} from {HOST}')
        blob = res.read(FILE_MAX + 1)
    if len(blob) > FILE_MAX:
        raise ValueError(f'Response from {HOST} exceeds {FILE_MAX} bytes')
    return blob


def parse(blob, today=None, min_tonnes=MIN_TONNES):
    """(batch, report). A missing product, an unexpected column or a future month raises; thin months are counted, not filled."""
    today = today or date.today()
    rows = csv.DictReader(io.StringIO(blob.decode('utf-8-sig')))
    need = {'product', 'partner', 'flow', 'indicators', 'TIME_PERIOD', 'OBS_VALUE'}
    if not need <= set(rows.fieldnames or ()):
        raise ValueError(f'Comext layout changed; missing columns: {sorted(need - set(rows.fieldnames or ()))}')
    cells, updated = {}, None
    for r in rows:
        if r['partner'] not in ORIGIN or r['flow'] != '1':
            raise ValueError('Comext returned another partner or flow')
        raw = (r['OBS_VALUE'] or '').strip()
        if raw:
            cells.setdefault((r['partner'], r['product']), {}).setdefault(r['TIME_PERIOD'], {})[r['indicators']] = float(raw)
        updated = r.get('LAST UPDATE') or updated
    out, thin = [], {}
    for sid, partner, code, name, basis in PRODUCTS:
        months = cells.get((partner, code))
        if not months:
            raise ValueError(f'No observations for {sid} (CN {code})')
        points = []
        for period in sorted(months):
            d = date.fromisoformat(period + '-01')
            if d > today:
                raise ValueError(f'Future observation for {sid} in {period}')
            value, qty = months[period].get('VALUE_IN_EUROS'), months[period].get('QUANTITY_IN_100KG')
            tonnes = (qty or 0) / 10
            if not value or tonnes < min_tonnes or not math.isfinite(value):
                thin.setdefault(sid, []).append(period)
                continue
            points.append({'date': d.isoformat(), 'value': round(value / tonnes, 2)})
        if not points:
            raise ValueError(f'No month of {sid} reaches {min_tonnes:,} t')
        out.append({'id': sid, 'name': f'Eurostat: {name}, EU imports {ORIGIN[partner]}', 'unit': 'EUR/t',
                    'basis': f'{basis}; {WHAT}', 'source_url': PAGE, 'license': LICENSE,
                    'market': 'fertilizers-other', 'section': SECTION, 'points': points})
    return out, {'thin_months': thin, 'last_update': updated}


def load():
    """Fetch the monthly import figures and return (batch, info). Raises rather than returning stale data as live."""
    blob = _get(url())
    batch, report = parse(blob)
    return batch, dict(report, sha256=hashlib.sha256(blob).hexdigest(), bytes=len(blob))
