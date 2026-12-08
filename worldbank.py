"""World Bank Pink Sheet connector (spec G5). load() fetches the official monthly file or raises.

Standard library only: the .xlsx is read with zipfile and xml.etree. The configured inventory
(markets-worldbank.json) is the reviewed list: a missing header or changed unit fails the refresh,
a new header is reported and not ingested.
"""
import hashlib
import io
import json
import math
import re
import ssl
import zipfile
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, HTTPSHandler, Request, build_opener

ROOT = Path(__file__).resolve().parent
PAGE = 'https://www.worldbank.org/en/research/commodity-markets'
LINK = re.compile(r'https://thedocs\.worldbank\.org/en/doc/[0-9a-f]{32}-\d{10}/related/CMO-Historical-Data-Monthly\.xlsx')
HOSTS = {'www.worldbank.org', 'thedocs.worldbank.org'}
PAGE_MAX, FILE_MAX, TIMEOUT = 2_000_000, 8_000_000, 12
EXTRA_ROOT = ROOT / 'certs' / 'sslcom-tls-ecc-root-ca-2022.pem'
SHEET = 'Monthly Prices'
LICENSE = ('World Bank Commodity Price Data (the Pink Sheet). The World Bank Group authorizes the use of this material '
           'subject to the terms and conditions on its website, Legal. Local, single-user, non-commercial use only.')
MARKETS = {'energy', 'agriculture', 'metals', 'fertilizers-other'}
META = {'id', 'column', 'name', 'unit', 'basis', 'market', 'section', 'underlying_sources'}
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
RELNS = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
MONTH = re.compile(r'(\d{4})M(0[1-9]|1[0-2])')


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def _context(host):
    ctx = ssl.create_default_context()
    if host == 'thedocs.worldbank.org':  # its root is missing from Python's Windows store (spec G5 section 1)
        ctx.load_verify_locations(cafile=str(EXTRA_ROOT))
    return ctx


def _get(url, cap):
    host = urlsplit(url).hostname
    if urlsplit(url).scheme != 'https' or host not in HOSTS:
        raise ValueError(f'Host not allowlisted: {host}')
    opener = build_opener(_NoRedirect(), HTTPSHandler(context=_context(host)))
    with opener.open(Request(url, headers={'User-Agent': 'PriceWatch/1.0 (local workstation)'}), timeout=TIMEOUT) as res:
        if res.status != 200:
            raise ValueError(f'HTTP {res.status} from {host}')
        blob = res.read(cap + 1)
    if len(blob) > cap:
        raise ValueError(f'Response from {host} exceeds {cap} bytes')
    return blob


def find_link(page_html):
    """The release-specific file address, read from the commodity-markets page. Exactly one is accepted."""
    links = sorted(set(LINK.findall(page_html)))
    if len(links) != 1:
        raise ValueError(f'Expected one monthly Pink Sheet link, found {len(links)}')
    return links[0]


def _col(ref):
    n = 0
    for ch in re.match(r'[A-Z]+', ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def _formats(z):
    """Number-format code for each cell style index (built-in formats are returned as their id)."""
    if 'xl/styles.xml' not in z.namelist():
        return []
    st = ET.fromstring(z.read('xl/styles.xml'))
    codes = {n.get('numFmtId'): n.get('formatCode') for n in st.iter('{%s}numFmt' % NS['m'])}
    xfs = st.find('m:cellXfs', NS)
    return [codes.get(x.get('numFmtId'), x.get('numFmtId')) for x in (xfs if xfs is not None else [])]


def read_sheet(blob, name=SHEET, formats=False):
    """Rows of one worksheet as dicts {column index: text}, or {column index: (text, number format)} with formats=True.
    Raises if the sheet is absent."""
    z = zipfile.ZipFile(io.BytesIO(blob))
    fmt = _formats(z) if formats else []
    strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            strings.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    book = ET.fromstring(z.read('xl/workbook.xml'))
    sheets = [s for s in book.find('m:sheets', NS) if s.get('name') == name]
    if len(sheets) != 1:
        raise ValueError(f'Sheet {name!r} not found')
    rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    target = rels[sheets[0].get(RELNS)].lstrip('/')
    target = target if target.startswith('xl/') else 'xl/' + target
    rows = []
    for r in ET.fromstring(z.read(target)).iter('{%s}row' % NS['m']):
        row = {}
        for c in r.findall('m:c', NS):
            v, inline = c.find('m:v', NS), c.find('m:is', NS)
            if v is not None:
                text = strings[int(v.text)] if c.get('t') == 's' else v.text
            elif inline is not None:
                text = ''.join(t.text or '' for t in inline.iter('{%s}t' % NS['m']))
            else:
                text = None
            if formats:
                s = int(c.get('s') or 0)
                text = (text, fmt[s] if s < len(fmt) else None)
            row[_col(c.get('r'))] = text
        rows.append(row)
    return rows


def _unit(text):
    return (text or '').strip().strip('()').strip()


def inventory():
    items = json.loads((ROOT / 'markets-worldbank.json').read_text(encoding='utf-8'))
    ids = set()
    for m in items:
        if (set(m) != META or not all(isinstance(m[k], str) for k in META) or not re.fullmatch(r'WB\.[a-z0-9-]+', m['id'])
                or m['id'] in ids or m['market'] not in MARKETS or not m['column'].strip() or not m['unit'] or not m['name']):
            raise ValueError(f'Invalid World Bank market configuration: {m.get("id")!r}')
        ids.add(m['id'])
    return items


def parse(blob, items, source_url, today=None):
    """Normalized series and a report. Missing and spreadsheet-error cells (#VALUE!) are skipped, never filled, and counted."""
    today = today or date.today()
    rows = read_sheet(blob)
    wanted = {m['column'] for m in items}
    head = next((i for i, r in enumerate(rows) if wanted <= set(v for v in r.values() if v)), None)
    if head is None or head + 1 >= len(rows):
        missing = wanted - set(v for r in rows[:12] for v in r.values() if v)
        raise ValueError(f'Pink Sheet header changed; missing: {sorted(missing)[:5]}')
    names, units = rows[head], rows[head + 1]
    where = {v: k for k, v in names.items() if v}
    new = sorted(v.strip() for v in where if v not in wanted and 'index' not in v.lower())
    out, errors, rejected = [], {}, {}
    for m in items:
        k = where[m['column']]
        if _unit(units.get(k)) != m['unit']:
            raise ValueError(f'Unit changed for {m["column"].strip()}: {_unit(units.get(k))!r}')
        points = []
        for r in rows[head + 2:]:
            month = MONTH.fullmatch(str(r.get(0) or '').strip())
            if not month:
                continue
            raw = (r.get(k) or '').strip()
            if not raw or raw in ('…', '..', '...', '�'):
                continue
            if raw.startswith('#'):
                errors[m['id']] = errors.get(m['id'], 0) + 1
                continue
            d = date(int(month.group(1)), int(month.group(2)), 1)
            if d > today:
                raise ValueError(f'Future observation for {m["id"]} in {d:%Y-%m}')
            value = float(raw)
            if not math.isfinite(value) or value <= 0:  # G2: not a price; rejected, listed in the report, never filled
                rejected.setdefault(m['id'], []).append(f'{d:%Y-%m}')
                continue
            points.append({'date': d.isoformat(), 'value': value})
        if not points:
            raise ValueError(f'No observations for {m["id"]}')
        out.append({'id': m['id'], 'name': 'World Bank: ' + m['name'], 'unit': m['unit'], 'basis': m['basis'] or 'Not supplied by the source.',
                    'source_url': source_url, 'license': LICENSE + ' Underlying sources: ' + (m['underlying_sources'] or 'not stated') + '.',
                    'market': m['market'], 'section': m['section'], 'points': points})
    return out, {'new_headers': new, 'error_cells': errors, 'rejected': rejected}


def load():
    """Fetch the official monthly file and return (batch, info). Raises rather than returning stale data as live."""
    items = inventory()
    url = find_link(_get(PAGE, PAGE_MAX).decode('utf-8', 'replace'))
    blob = _get(url, FILE_MAX)
    batch, report = parse(blob, items, url)
    return batch, dict(report, release=url.split('/')[5], sha256=hashlib.sha256(blob).hexdigest(), bytes=len(blob))
