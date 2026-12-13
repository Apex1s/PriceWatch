"""Release dates per source (spec G7 I6). No network: built from the data held and each publisher's stated rhythm.

Each row: source, the latest month held, when that data was released (when known), and the next expected release.
An expected date is an estimate from the publisher's usual rhythm and is labelled as such; it is never a promise.
"""
from datetime import date, datetime, timedelta

MONTHS = ('January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December')


def _month(d):
    return f'{MONTHS[d.month - 1]} {d.year}'


def _next_month(d):
    return date(d.year + (d.month == 12), d.month % 12 + 1, 1)


def business_day(year, month, n):
    """The n-th weekday (Monday to Friday) of a month. Public holidays are not known here."""
    d, seen = date(year, month, 1), 0
    while True:
        if d.weekday() < 5:
            seen += 1
            if seen == n:
                return d
        d += timedelta(days=1)


def _latest(series, prefix):
    dates = [s['points'][-1]['date'] if s.get('points') else (s.get('summary') or {}).get('last', {}).get('date')
             for s in series if s['id'].startswith(prefix)]
    dates = [date.fromisoformat(x) for x in dates if x]
    return max(dates) if dates else None


def schedule(series, today=None, eurostat_update=None):
    """Rows for the sources held. eurostat_update is Comext's 'LAST UPDATE' text (dd/mm/yy hh:mm:ss) when known."""
    today = today or date.today()
    rows = []
    held = _latest(series, 'WB.')
    if held:
        this = business_day(today.year, today.month, 2)
        nxt = this if today < this else business_day(_next_month(today).year, _next_month(today).month, 2)
        rows.append(dict(source='World Bank Pink Sheet', held=_month(held), released=None,
                         next=nxt.isoformat(), next_note='estimate: published on the second working day of each month',
                         calendar='https://www.worldbank.org/en/research/commodity-markets'))
    held = _latest(series, 'WPU')
    if held:
        nxt = _next_month(_next_month(held)).replace(day=15)
        while nxt <= today:
            nxt = _next_month(nxt).replace(day=15)
        rows.append(dict(source='U.S. BLS Producer Price Index', held=_month(held), released=None,
                         next=nxt.isoformat(), next_note='estimate: the PPI comes out around the middle of the month; the BLS release calendar has the exact day',
                         calendar='https://www.bls.gov/schedule/news_release/ppi.htm'))
    held = _latest(series, 'ES.')
    if held:
        released = None
        try:
            released = datetime.strptime((eurostat_update or '').strip(), '%d/%m/%y %H:%M:%S').date()
        except ValueError:
            pass
        base = released or today
        nxt = _next_month(base).replace(day=min(base.day, 28))
        while nxt <= today:
            nxt = _next_month(nxt).replace(day=min(base.day, 28))
        rows.append(dict(source='Eurostat Comext', held=_month(held), released=released and released.isoformat(),
                         next=nxt.isoformat(), next_note='estimate: Comext adds a month about once a month, around the same day',
                         calendar='https://ec.europa.eu/eurostat/web/international-trade-in-goods/database'))
    held = _latest(series, 'BR.')
    if held:
        this = business_day(today.year, today.month, 5)
        nxt = this if today < this else business_day(_next_month(today).year, _next_month(today).month, 5)
        rows.append(dict(source='Brazil Comex Stat', held=_month(held), released=None,
                         next=nxt.isoformat(), next_note='estimate: Brazil publishes the previous month early in each month, within the first working week',
                         calendar='https://comexstat.mdic.gov.br/en/home'))
    held = _latest(series, 'AR.')
    if held:
        nxt = _next_month(_next_month(held)).replace(day=20)
        while nxt <= today:
            nxt = _next_month(nxt).replace(day=20)
        rows.append(dict(source='Argentina INDEC', held=_month(held), released=None,
                         next=nxt.isoformat(), next_note='estimate: INDEC adds the previous month around the 20th; a month under 5,000 t adds no value here',
                         calendar='https://comex.indec.gob.ar/'))
    return rows
