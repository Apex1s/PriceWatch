"""Offline one-month-ahead forecast for one monthly price series.

Select persistence (last price) or drift (last price plus the mean historical
monthly change, floored at zero) by expanding-window one-step MAE on the
training prefix. Both start scoring at the third month; ties keep persistence.
Reserve the last third (rounded down) before selection. Freeze model identity,
not its parameters: each held-out price becomes history only after scoring it.

mae and baseline_mae are mean absolute one-month errors in the price's units
on the same n held-out targets. Lower is better, not a significance test;
MAE hides bias and tail risk. A selected challenger can lose on the holdout.
The interval uses the nearest-rank 90th percentile of those absolute errors
around the next forecast, with a zero lower floor. This is a descriptive
historical-error band, not guaranteed 90% coverage or an independently tested
interval. Small samples, serial dependence and regime shifts limit inference.
Backtests use supplied vintages: revisions or publication delays can make them
more favorable than forecasts actually available at the time.
"""
from datetime import date
from math import fsum, isfinite


def _forecast_at(values, i, model):
    last = values[i - 1]
    if model == 'persistence':
        return last
    return max(0.0, last + (last - values[0]) / (i - 1))


def _errors(values, targets, model):
    return [abs(values[i] - _forecast_at(values, i, model)) for i in targets]


def _mae(errors):
    return fsum(e / len(errors) for e in errors)


def _monthly_prices(points):
    prices = {}
    for point in points:
        stamp, value = point['date'], point['value']
        day = date.fromisoformat(stamp)
        if (stamp != day.isoformat() or type(value) not in (int, float)
                or not isfinite(value) or value <= 0):
            raise ValueError('expected YYYY-MM-DD and a positive finite price')
        month = day.year * 12 + day.month - 1
        if month in prices:
            raise ValueError('more than one observation in the same month')
        prices[month] = float(value)
    return prices


def forecast(points):
    """Accept dated {date, value} records in any order, one per month.

    Use only the latest uninterrupted run; never interpolate across gaps.
    Return None for invalid/ambiguous input, fewer than 12 consecutive
    months ending at the last observation, or unrepresentable results.
    The horizon is relative to that observation, not the current date.
    """
    try:
        prices = _monthly_prices(points)
    except (KeyError, TypeError, ValueError, OverflowError):
        return None
    if not prices:
        return None
    end = start = max(prices)
    while start - 1 in prices:
        start -= 1
    values = [prices[m] for m in range(start, end + 1)]
    size = len(values)
    if size < 12:
        return None
    n = size // 3
    split = size - n
    training = range(2, split)
    model = 'persistence'
    if _mae(_errors(values, training, 'drift')) < _mae(_errors(values, training, model)):
        model = 'drift'
    holdout = range(split, size)
    baseline = _errors(values, holdout, 'persistence')
    errors = baseline if model == 'persistence' else _errors(values, holdout, model)
    prediction = _forecast_at(values, size, model)
    radius = sorted(errors)[(9 * n - 1) // 10]
    if not isfinite(prediction + radius) or not all(map(isfinite, errors)):
        return None
    year, month = divmod(end + 1, 12)
    if year > 9999:
        return None
    return dict(model=model, prediction=prediction, low=max(0.0, prediction - radius),
                high=prediction + radius, mae=_mae(errors), baseline_mae=_mae(baseline),
                n=n, history_months=size, target_month=f'{year:04}-{month + 1:02}',
                interval_method='empirical p90 absolute held-out error (nearest rank)')


def unavailable_reason(points):
    """Plain-language reason forecast(points) returned None; None if a forecast exists."""
    if forecast(points) is not None:
        return None
    try:
        prices = _monthly_prices(points)
    except (KeyError, TypeError):
        return 'observations are missing a date or value'
    except (ValueError, OverflowError) as e:
        return str(e)
    if not prices:
        return 'no observations'
    end = start = max(prices)
    while start - 1 in prices:
        start -= 1
    run = end - start + 1
    if run < 12:
        return f'only {run} consecutive months end at the latest observation; 12 are needed'
    return 'the result is not representable'


def unusual_moves(points, factor=3.0, min_history=11, window=60):
    """Flag months whose one-month percentage change exceeds factor x the typical percentage change.

    Typical: mean absolute percentage change over the `window` most recent earlier
    one-month changes (at least min_history), so flags use no later data and follow
    the series' recent volatility. Changes across gaps are skipped. Flags label
    observations; nothing is removed. Each flag: date, change (series unit), pct,
    typical (percent), ratio. Returns [] for invalid input. specs/methodology.txt, v1.2.
    """
    try:
        prices = _monthly_prices(points)
    except (KeyError, TypeError, ValueError, OverflowError):
        return []
    flags, history = [], []
    for m in sorted(prices):
        if m - 1 not in prices:
            continue
        change = prices[m] - prices[m - 1]
        pct = change / prices[m - 1] * 100
        recent = history[-window:]
        if len(recent) >= min_history:
            typical = _mae(recent)
            if typical > 0 and abs(pct) > factor * typical:
                year, month = divmod(m, 12)
                flags.append(dict(date=f'{year:04}-{month + 1:02}-01', change=change, pct=pct,
                                  typical=typical, ratio=abs(pct) / typical))
        history.append(abs(pct))
    return flags
