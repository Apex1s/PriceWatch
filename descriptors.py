"""Structured series identity (spec G7, item I1).

Descriptors are read from a series' own id, name and basis text when the app loads its data. A value the
source does not state is None: nothing is guessed. Only the current clause of the basis counts (text before
the first ';'), because the World Bank lists the current definition first and older ones after it.
Standard library only.
"""
import re

FIELDS = ('commodity', 'commodity_label', 'location', 'route', 'market_side', 'price_type', 'incoterm', 'spec', 'approach')

# Grouping across publishers. First match wins, so the more specific names come first.
COMMODITIES = [
    ('ocean-freight', 'Ocean freight', r'\bfreight\b'),
    ('dap', 'DAP', r'\bdap\b|diammonium phosphate'),
    ('map', 'MAP', r'\bmap\b|monoammonium phosphate'),
    ('tsp', 'TSP', r'\btsp\b|triple superphosphate'),
    ('phosphoric-acid', 'Phosphoric acid', r'phosphoric acid'),
    ('phosphate-rock', 'Phosphate rock', r'phosphate rock|\brock\b'),
    ('ammonia', 'Ammonia', r'\bammonia\b'),
    ('urea', 'Urea', r'\burea\b'),
    ('potassium-chloride', 'Potassium chloride', r'potassium chloride|muriate of potash'),
    ('sulphur', 'Sulphur', r'\bsulph?ur\b|\bsulfur\b'),
]

# BLS producer price indexes: the id is the only reliable key.
BLS = {
    'WPU0651': ('mixed-fertilizers', 'Mixed fertilizers'),
    'WPU0652': ('fertilizer-materials', 'Fertilizer materials'),
    'WPU065201': ('nitrogenates', 'Nitrogenates'),
    'WPU065202': ('phosphates', 'Phosphates'),
}

# Hand-checked corrections where the basis text cannot settle a field. Keep this short and explain each one.
OVERRIDES = {
    # "Brazil CFR granular": the place comes before the incoterm.
    'WB.potassium-chloride': {'location': 'Brazil', 'spec': 'granular'},
    # "spot, import US Gulf": US Gulf is the import point; there is no incoterm in the text.
    'WB.tsp': {'location': 'US Gulf'},
    # "f.o.b. and stowed at greater Caribbean ports": the place follows a phrase.
    'WB.sugar-world': {'location': 'greater Caribbean ports'},
}

INCOTERMS = [
    ('FOB', r'\bf\.?\s?o\.?\s?b\b'),
    ('CFR', r'\bc\.?\s?f\.?\s?r\b|\bc/f\b'),
    ('CIF', r'\bc\.?\s?i\.?\s?f\b'),
    ('EXW', r'\bexw\b|ex[- ]works'),
    ('FAS', r'\bf\.?\s?a\.?\s?s\b'),
    ('FOT', r'\bf\.?\s?o\.?\s?t\b'),
    ('delivered', r'\bdelivered\b'),
]
TERM = r'(?:f\.?\s?o\.?\s?b|c\.?\s?f\.?\s?r|c\.?\s?i\.?\s?f|f\.?\s?a\.?\s?s|f\.?\s?o\.?\s?t|exw)\.?'
STOP = re.compile(r'\s+(?:beginning|from|for|since|prior|previously|and|including|\d).*$|[(),;:].*$', re.I)


NOTE = re.compile(r'\.\s+(?:From|Previously|Prior|Before|Beginning|Midpoint|Published|Monthly|The file)\b.*$', re.S)


def _clause(basis):
    return NOTE.sub('', (basis or '').split(';')[0]).strip()


def _commodity(s):
    name = re.sub(r'^[^:]+:\s*', '', s.get('name') or '')
    if s['id'] in BLS:
        return BLS[s['id']]
    for key, label, pattern in COMMODITIES:
        if re.search(pattern, name, re.I):
            return key, label
    label = (name or s['id']).split(',')[0].strip()
    return re.sub(r'[^a-z0-9]+', '-', label.lower()).strip('-') or None, label or None


def _location(clause):
    m = re.search(TERM + r'\s+([A-Za-z][A-Za-z .\'-]*)', clause, re.I)
    if not m:
        return None
    place = STOP.sub('', m.group(1)).strip()
    place = re.sub(r'\s+(?:spot|prill|granular|bulk|futures|price|imported)\.?$', '', place, flags=re.I).strip()
    place = place if re.search(r'\b[A-Z]\.$', place) else place.rstrip(' .')  # keep the dot of "U.S."
    return place or None


def _price_type(s, clause):
    low = clause.lower()
    if s['id'].startswith('WPU'):
        return 'index'
    if 'freight' in low:
        return 'freight'
    if 'unit value' in low or s['id'].startswith(('ES.', 'BR.', 'AR.')):
        return 'unit value'
    spot, contract = 'spot' in low, 'contract' in low and 'futures' not in low
    if spot and contract:
        return 'spot and contract'
    if 'futures' in low:
        return 'futures'
    if spot:
        return 'spot'
    if contract:
        return 'contract'
    if 'settlement price' in low:
        return 'settlement'
    if 'auction' in low:
        return 'auction'
    return None


def _spec(clause):
    found = re.findall(r'\d+(?:[.,]\d+)?(?:-\d+(?:[.,]\d+)?)?%\s*(?:BPL|Fe|protein|broken|(?:minimum\s+)?purity|refined|chemical lean)'
                       r'|\bgranular\b|\bprill(?:ed)?\b|\blump and granular\b|\d+-\d+,000 t', clause, re.I)
    seen = []
    for f in (x.strip() for x in found):
        if f and f.lower() not in (x.lower() for x in seen) and not any(f.lower() in x.lower() for x in seen):
            seen.append(f)
    return ', '.join(seen) or None


def describe(s):
    """Return the descriptors of one series (a dict with id, name and basis)."""
    clause = _clause(s.get('basis'))
    key, label = _commodity(s)
    out = dict.fromkeys(FIELDS)
    out.update(commodity=key, commodity_label=label, price_type=_price_type(s, clause), spec=_spec(clause))
    sid = s['id']
    out['approach'] = ('published index' if sid.startswith('WPU') else 'licensed assessment' if sid.startswith('LIC.')
                       else 'published price' if sid.startswith('WB.') else 'trade statistics' if sid.startswith(('ES.', 'BR.', 'AR.')) else None)
    low = clause.lower()
    if sid.startswith('WPU'):
        out['market_side'] = 'domestic' if 'domestic' in low else None
        out['location'] = 'United States' if 'u.s.' in low else None
    else:
        out['market_side'] = next((w for w in ('export', 'import', 'domestic') if re.search(rf'\b{w}(?:ed)?\b', low)), None)
        out['incoterm'] = next((name for name, p in INCOTERMS if re.search(p, clause, re.I)), None)
        out['location'] = _location(clause)
    if key == 'ocean-freight':
        m = re.search(r',\s*([^,]+?)\s+to\s+([^,]+?),', clause)
        out['route'] = f'{m.group(1).strip()} → {m.group(2).strip()}' if m else None
        out['location'] = None
        cargo = re.search(r'freight,\s*([^,]+),', clause, re.I)
        size = re.search(r'\d+-\d+,000 t', clause)
        out['spec'] = ', '.join(x for x in (cargo and cargo.group(1).strip(), size and size.group(0)) if x) or None
    out.update(OVERRIDES.get(sid, {}))
    return out
