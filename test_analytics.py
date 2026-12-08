import unittest


def points(values, start=0):
    rows = []
    for i, value in enumerate(values, start):
        year, month = divmod(i, 12)
        rows.append({'date': f'{2020 + year:04}-{month + 1:02}-01', 'value': value})
    return rows


class ForecastTests(unittest.TestCase):
    def test_linear_trend(self):
        from analytics_pw import forecast
        result = forecast(reversed(points(range(10, 22))))
        self.assertEqual(result['model'], 'drift')
        self.assertEqual(result['prediction'], 22)
        self.assertEqual(result['target_month'], '2021-01')
        self.assertEqual(result['mae'], 0)
        self.assertEqual(result['baseline_mae'], 1)
        self.assertEqual(result['n'], 4)

    def test_holdout_cannot_change_training_tie(self):
        from analytics_pw import forecast
        # A persistent training price followed by a strong trend. Selecting
        # on the entire series would incorrectly favor drift here.
        result = forecast(points([10] * 8 + [20, 30, 40, 50]))
        self.assertEqual(result['model'], 'persistence')
        self.assertEqual(result['prediction'], 50)
        self.assertEqual(result['mae'], 10)
        self.assertEqual(result['baseline_mae'], 10)

    def test_scoring_updates_drift_after_each_observation(self):
        from analytics_pw import forecast
        # Last training price 17, first price 10. Holdout stays flat.
        result = forecast(points(list(range(10, 18)) + [17] * 4))
        errors = [7 / elapsed for elapsed in (7, 8, 9, 10)]
        self.assertEqual(result['model'], 'drift')
        self.assertAlmostEqual(result['mae'], sum(errors) / 4)
        self.assertEqual(result['baseline_mae'], 0)
        self.assertAlmostEqual(result['prediction'], 17 + 7 / 11)
        self.assertAlmostEqual(result['low'], result['prediction'] - max(errors))
        self.assertAlmostEqual(result['high'], result['prediction'] + max(errors))
        self.assertIn('empirical', result['interval_method'])

    def test_calendar_gap_restarts_history(self):
        from analytics_pw import forecast
        old = points([900] * 24)
        fresh = points(range(5, 17), start=25)
        self.assertIsNone(forecast(old + fresh[:-1]))
        self.assertEqual(forecast(old + fresh), forecast(fresh))

    def test_ambiguous_month_rejected(self):
        from analytics_pw import forecast
        rows = points([7] * 12)
        rows.append({'date': '2020-02-29', 'value': 6})
        self.assertIsNone(forecast(rows))

    def test_invalid_points_rejected(self):
        from analytics_pw import forecast
        for bad in ({}, {'date': '2021-02-29', 'value': 4},
                    *({'date': '2021-01-01', 'value': v} for v in
                      (0, -1, float('nan'), float('inf'), True, '7'))):
            with self.subTest(bad=bad):
                self.assertIsNone(forecast(points([10] * 12) + [bad]))

    def test_large_outlier_not_used_as_p90_with_ten_errors(self):
        from analytics_pw import forecast
        result = forecast(points([10] * 29 + [75]))
        self.assertEqual(result['n'], 10)
        self.assertEqual(result['mae'], 6.5)
        self.assertEqual((result['low'], result['high']), (75, 75))

    def test_insufficient_history(self):
        from analytics_pw import forecast
        for n in (0, 1, 11):
            with self.subTest(n=n):
                self.assertIsNone(forecast(points([10] * n)))


if __name__ == '__main__':
    unittest.main()


class ReasonTests(unittest.TestCase):
    def test_reasons(self):
        from analytics_pw import unavailable_reason
        month = lambda i: f'{2020 + i // 12}-{i % 12 + 1:02}-01'
        full = [{'date': month(i), 'value': 100.0 + i} for i in range(24)]
        self.assertIsNone(unavailable_reason(full))
        self.assertEqual(unavailable_reason([]), 'no observations')
        self.assertIn('only 5 consecutive', unavailable_reason(full[:5]))
        gap = full[:20] + full[21:]
        self.assertIn('only 3 consecutive', unavailable_reason(gap))
        same = full + [{'date': '2021-12-15', 'value': 1.0}]
        self.assertEqual(unavailable_reason(same), 'more than one observation in the same month')


class UnusualMoveTests(unittest.TestCase):
    def setUp(self):
        from analytics_pw import unusual_moves
        self.flag = unusual_moves
        self.month = lambda i: f'{2020 + i // 12}-{i % 12 + 1:02}-01'

    def series(self, values):
        return [{'date': self.month(i), 'value': v} for i, v in enumerate(values)]

    def test_flags_large_move_using_only_earlier_months(self):
        values = [100 + (i % 2) for i in range(13)] + [110, 110.5]  # 12 swings of about 1%, then +10%
        flags = self.flag(self.series(values))
        self.assertEqual([f['date'] for f in flags], [self.month(13)])
        f = flags[0]
        self.assertAlmostEqual(f['change'], 10.0)
        self.assertAlmostEqual(f['pct'], 10.0)
        self.assertAlmostEqual(f['typical'], (6 * 1.0 + 6 * 100 / 101) / 12)
        self.assertAlmostEqual(f['ratio'], 10.0 / f['typical'])

    def test_needs_eleven_earlier_changes_and_keeps_data(self):
        pts = self.series([100, 101, 100, 101, 100, 101, 100, 101, 100, 101, 100, 150])
        self.assertEqual(self.flag(pts), [])  # only 10 earlier changes
        self.assertEqual(len(pts), 12)

    def test_gap_changes_not_counted(self):
        values = [100 + (i % 2) for i in range(13)]
        pts = self.series(values) + [{'date': self.month(15), 'value': 200.0}]
        self.assertEqual(self.flag(pts), [])  # 200 follows a gap: no one-month change

    def test_percentage_not_level_decides(self):
        # A 1% move is ordinary at any price level; a 10% move after 1% swings is unusual.
        high = [10000 + 100 * (i % 2) for i in range(13)]
        self.assertEqual(self.flag(self.series(high + [10100])), [])
        low = [100 + (i % 2) for i in range(13)]
        self.assertEqual(len(self.flag(self.series(low + [110]))), 1)

    def test_only_the_last_sixty_changes_set_the_typical_move(self):
        wild = [100 * (1.1 if i % 2 else 1.0) for i in range(101)]     # 100 swings of about 10%
        calm = [100 * (1.01 if i % 2 else 1.0) for i in range(1, 62)]  # then 61 swings of about 1%
        pts = self.series(wild + calm + [calm[-1] * 1.05])             # then +5%
        last = self.month(len(wild) + len(calm))
        self.assertIn(last, [f['date'] for f in self.flag(pts)])                   # unusual against the last 60 months
        self.assertNotIn(last, [f['date'] for f in self.flag(pts, window=10**6)])  # not against all history

    def test_invalid_input_gives_no_flags(self):
        self.assertEqual(self.flag([{'date': 'bad', 'value': 1}]), [])
