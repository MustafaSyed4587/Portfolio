"""Run: py donations/test_donations.py"""
import json
import re
import sqlite3
import unittest

from donations import HERE, QUERIES, build


class DonationsTest(unittest.TestCase):
    def setUp(self):
        self.db = build()
        self.addCleanup(self.db.close)

    def test_bad_rows_are_rejected(self):
        for drive_id, lbs in ((1, 0), (1, -5), (999, 10)):  # 999 is not a drive
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute("INSERT INTO donations (drive_id, category, lbs) VALUES (?,'Snacks',?)",
                                (drive_id, lbs))

    def test_nothing_is_double_counted(self):
        # Work out the site rates again in plain Python, with no joins.
        site_of = dict(self.db.execute("SELECT drive_id, site FROM drives"))
        lbs, hours = dict.fromkeys(site_of.values(), 0), dict.fromkeys(site_of.values(), 0)
        for drive_id, weight in self.db.execute("SELECT drive_id, lbs FROM donations"):
            lbs[site_of[drive_id]] += weight
        for drive_id, people, length in self.db.execute("SELECT drive_id, volunteers, hours FROM shifts"):
            hours[site_of[drive_id]] += people * length
        for site, _, rate in self.db.execute(QUERIES["site"]):
            self.assertAlmostEqual(rate, lbs[site] / hours[site], delta=0.051)

    def test_portfolio_page_shows_this_output(self):
        page = (HERE.parent / "index.html").read_text(encoding="utf-8")
        start = re.search(r'"SQL": (?=\{)', page).end()
        shown = json.JSONDecoder().raw_decode(page, start)[0]
        for key, sql in QUERIES.items():
            result = self.db.execute(sql)
            self.assertEqual(shown[key], {"q": sql, "cols": [c[0] for c in result.description],
                                          "rows": [list(row) for row in result]})


if __name__ == "__main__":
    unittest.main()
