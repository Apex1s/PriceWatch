"""Build the public, static edition of PriceWatch (spec G12). Run: python publish.py --out _site --held _held

Fetches the open sources, keeps each one's last good values in --held, and writes the same pages as the local app
with their data as JSON files. No server, no visitor data, never any licensed series.
"""
import argparse, json, re, shutil, sys, tempfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PAGES = {'desk': 'index', 'commodity': 'commodity', 'signals': 'signals', 'contract': 'contract', 'catalog': 'catalog', 'guide': 'guide', 'methodology': 'methodology'}
SCRIPTS = ('ground', 'core', 'chart', 'picker', 'desk', 'commodity', 'signals', 'contract', 'contract-worker', 'catalog', 'guide', 'methodology', 'site')
STYLES = ('desk', 'guide', 'catalog', 'signals', 'contract')
REPO = 'https://github.com/Apex1s/PriceWatch'
WB_TERMS = 'https://www.worldbank.org/ext/en/legal/terms-conditions/datasets'
WB_LICENSE = ('The World Bank: Commodity Price Data (the Pink Sheet). Monthly values republished unchanged under the World Bank '
              f'Terms of Use for Datasets ({WB_TERMS}); flags and forecasts are PriceWatch calculations. Not endorsed by the World Bank.')
AR_LICENSE = ('Source: INDEC (Argentina), foreign trade database, CC BY-SA 4.0. Modified: PriceWatch divides the FOB value, or the '
              'freight, by the net weight and leaves out months under 5,000 t. These derived values are shared under the same CC BY-SA 4.0 licence '
              '(https://creativecommons.org/licenses/by-sa/4.0/).')

# The allowlist: prefix -> (name, label used for the held file). Nothing else can reach the output.
PUBLIC = {'WPU': 'bls', 'WB.': 'worldbank', 'ES.': 'eurostat', 'BR.': 'comexstat', 'AR.': 'indec'}
NAMES = {'bls': 'U.S. BLS', 'worldbank': 'World Bank', 'eurostat': 'Eurostat', 'comexstat': 'Comex Stat', 'indec': 'INDEC'}

# Wording that is true on one computer but not on a public page.
WORDS = [
    ('Connecting to the local coordinator…', 'Loading the latest data…'),
    ('Connection to the local coordinator lost. Last readings are kept on screen.', 'Could not load the data. Check your connection.'),
    ('Connection to the local coordinator lost. Saving and asking are paused.', 'Could not load the data. Check your connection.'),
    ('Local coordinator unavailable: ', 'Could not load the data: '),
    ('Coordinator returned HTTP ', 'The site returned HTTP '),
    ('while the coordinator is offline', 'for now'),
    ('Connected. Thresholds are checked after every refresh.', 'Your levels stay in this browser and are checked when you open this page.'),
    ('waiting for the coordinator to confirm', 'not confirmed yet'),
    ('Local workstation only.', f'Updated once a day. Not investment advice. <a href="{REPO}">Source code</a>.'),
    ('Local, single-user, non-commercial use only.', 'Values are republished unchanged; this site is non-commercial and not endorsed by the World Bank.'),
    ('https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets', WB_TERMS),
    ('One row per series on this computer', 'One row per series'),
    ('every series on this computer', 'every series'),
    ("'Local, single-user, non-commercial use; written consent from the World Bank is needed before any team, commercial or redistribution use.'",
     "'Monthly values republished unchanged under the World Bank Terms of Use for Datasets, with the data providers it names for each series. Flags and forecasts are PriceWatch calculations. Not endorsed by the World Bank.'"),
    ('It answers only from the data on this computer', 'It answers only from this data'),
    ('Everything stays on this computer.', 'Your levels stay in this browser; nothing is sent.'),
    ('The check runs now and after every refresh.', 'The check runs now and each time you open the site.'),
]
BANNED = ('local coordinator', 'this computer', 'workstation only', 'single-user')


class Refused(ValueError):
    """The output would contain something that may not be published."""


def source_of(sid):
    for prefix, key in PUBLIC.items():
        if str(sid).startswith(prefix):
            return key
    raise Refused(f'{sid} is not on the public allowlist')


def check_public(batch):
    """Every series must come from an allowlisted official source, over https."""
    for s in batch:
        source_of(s['id'])
        if not str(s.get('source_url', '')).startswith('https://') or 'licensed' in str(s.get('license', '')).lower() or s.get('market') == 'licensed':
            raise Refused(f"{s['id']} carries a private or unknown source")
    return batch


def loaders(held):
    import comexstat, eurostat, feeds, indec, worldbank
    return {
        'bls': lambda: (feeds.load(), {}),
        'worldbank': worldbank.load,
        'eurostat': eurostat.load,
        'comexstat': comexstat.load,
        'indec': lambda: indec.load(cache=held / 'indec-cache.json'),
    }


def gather(held, load, now, say=print):
    """Fetch each source; on failure fall back to its last good values. Returns (batch, status)."""
    from app import fetch
    held.mkdir(parents=True, exist_ok=True)
    try:
        status = json.loads((held / 'status.json').read_text(encoding='utf-8'))
    except (OSError, ValueError):
        status = {}
    batch = []
    for key, fn in load.items():
        path = held / f'{key}.json'
        old = json.loads(path.read_text(encoding='utf-8')) if path.is_file() else None
        row = dict(status.get(key) or {})
        try:
            series, info = fetch(NAMES[key], fn, lambda *a: say(' '.join(a)))
            check_public(series)
            if any(source_of(s['id']) != key for s in series):
                raise ValueError('a series came back under another source')
            missing = {s['id'] for s in old or []} - {s['id'] for s in series}
            if not series or missing:
                raise ValueError('series missing: ' + (', '.join(sorted(missing)) or 'all'))
            row = {'fetched': now, 'ok': True, 'series': len(series)}
            if info.get('last_update'):
                row['last_update'] = info['last_update']
            path.write_text(json.dumps(series, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            say(f'{NAMES[key]}: {len(series)} series')
        except Refused:
            raise
        except Exception as e:
            say(f'{NAMES[key]}: FAILED, {type(e).__name__}: {e}'[:300])
            if old is None:
                raise RuntimeError(f'{NAMES[key]} failed and no earlier values are held') from e
            series, row['ok'] = old, False
        status[key] = row
        batch += series
    if not any(r['ok'] for r in status.values()):
        raise RuntimeError('every source failed; the published site is left as it is')
    (held / 'status.json').write_text(json.dumps(status, indent=1, sort_keys=True), encoding='utf-8')
    return check_public(batch), status


def compute(batch, status):
    """The same validation, flags, headlines and forecasts as the local app, through the same code."""
    from app import Runtime
    for s in batch:
        s['license'] = {'worldbank': WB_LICENSE + ' Underlying sources:' + s['license'].split('Underlying sources:')[-1], 'indec': AR_LICENSE}.get(source_of(s['id']), s['license'])
        s['license'] = s['license'].replace(' Local, single-user use only; not redistributed.', '')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        rt = Runtime(Path(tmp) / 'public.sqlite')
        rt.store.ingest(batch, 'publish'); rt.reload()
        rt.es_update = (status.get('eurostat') or {}).get('last_update', '')
        state = rt.state()
        full = rt.data
    state.update(events=[], alerts=[], rules=[], running=False, asof=max(r['fetched'] for r in status.values()),
                 late=[{'source': NAMES[k], 'since': r.get('fetched')} for k, r in status.items() if not r['ok']])
    check_public(full)
    return state, full


def page(text):
    """One page or script: relative links, so the site works under any path, and public wording."""
    for a, b in WORDS:
        text = text.replace(a, b)
    return re.sub(r'(href|src)="/(?!/)', r'\1="./', text)


def html(name):
    t = (ROOT / 'web' / f'{name}.html').read_text(encoding='utf-8')
    t = re.sub(r'[ \t]*<a href="/ops"[^>]*>Operations</a>\r?\n', '', t)
    t = t.replace(' data-local>', ' hidden>')  # needs the server: refresh, observation record, question box
    t = t.replace('href="/brief"', 'href="/brief.txt"')
    t = re.sub(r'<!--local-->.*?<!--/local-->', '', t, flags=re.S)
    t = re.sub(r'<!--public(.*?)-->', r'\1', t, flags=re.S)
    return page(t).replace('<script src="ground.js"></script>', '<script src="ground.js"></script>\n<script src="site.js"></script>')


def brief(full, day):
    lines = ['PRICEWATCH | Weekly desk brief', day, 'Latest available observations; these are not weekly price changes.', '']
    for s in full:
        p = s['points'][-1]
        lines += [f"{s['name']} | {p['date']}: {p['value']:g} {s['unit']}"] + ([s['headline']['text']] if s.get('headline') else []) + [s['basis'], s['source_url'], '']
    return '\n'.join(lines)


def write(out, state, full):
    if out.exists():
        if not (out / '.pricewatch').is_file():
            raise SystemExit(f'{out} exists and was not made by this script; choose another folder')
        shutil.rmtree(out)
    (out / 'data/series').mkdir(parents=True)
    put = lambda rel, text: (out / rel).write_text(text, encoding='utf-8', newline='\n')
    dump = lambda v: json.dumps(v, allow_nan=False, ensure_ascii=False, separators=(',', ':'))
    put('.pricewatch', 'generated\n'); put('.nojekyll', '')
    for name, target in PAGES.items():
        put(f'{target}.html', html(name))
    for name in SCRIPTS:
        put(f'{name}.js', page((ROOT / 'web' / f'{name}.js').read_text(encoding='utf-8')))
    for name in STYLES:
        shutil.copyfile(ROOT / 'web' / f'{name}.css', out / f'{name}.css')
    shutil.copyfile(ROOT / 'web/contract.wasm', out / 'contract.wasm')  # the contract simulator's engine (G13)
    put('methodology.txt', (ROOT / 'specs/methodology.txt').read_text(encoding='utf-8-sig'))
    put('brief.txt', brief(full, state['asof'][:10]))
    put('data/state.json', dump(state))
    for s in full:
        put(f"data/series/{s['id']}.json", dump(s))
    verify(out, len(full))


def verify(out, count):
    """Last gate before publishing: allowlist by file, and no page that claims to be the local app."""
    files = sorted((out / 'data/series').glob('*.json'))
    if len(files) != count:
        raise Refused('series files do not match the batch')
    for f in files:
        check_public([json.loads(f.read_text(encoding='utf-8'))])
    check_public([dict(s, source_url=s['source_url']) for s in json.loads((out / 'data/state.json').read_text(encoding='utf-8'))['series']])
    for f in [*out.glob('*.html'), *out.glob('*.js')]:
        text = f.read_text(encoding='utf-8')
        for phrase in BANNED:
            if phrase in text:
                raise Refused(f'{f.name} still says "{phrase}"')
        if re.search(r'(href|src)="/(?!/)', text):
            raise Refused(f'{f.name} has an absolute link')


def main(argv=None):
    p = argparse.ArgumentParser(description='Build the public static site (spec G12).')
    p.add_argument('--out', type=Path, default=ROOT / '_site'); p.add_argument('--held', type=Path, default=ROOT / '_held')
    a = p.parse_args(argv)
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    batch, status = gather(a.held, loaders(a.held), now)
    state, full = compute(batch, status)
    write(a.out, state, full)
    size = sum(f.stat().st_size for f in a.out.rglob('*') if f.is_file())
    print(f'{len(full)} series, {size / 1e6:.1f} MB in {a.out}; not refreshed: ' + (', '.join(x['source'] for x in state['late']) or 'none'))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
