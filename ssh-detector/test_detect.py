"""Run: py ssh-detector/test_detect.py"""
import json
import unittest
from datetime import timedelta

from detect import HERE, Event, detect, report
from generate_log import ATTACKS, START, generate


def failures(count, gap, users=("root",)):
    """`count` failed logins from one address, `gap` apart, cycling through `users`."""
    return [Event(START + gap * n, False, False, users[n % len(users)], "192.0.2.1") for n in range(count)]


def rules(events):
    return [f["mitre"] for f in detect(events)]


class DetectorTest(unittest.TestCase):
    def test_every_planted_attack_is_found_with_no_false_alarms(self):
        result = report(generate())
        self.assertEqual(result["truth"], dict.fromkeys(ATTACKS, True))
        self.assertEqual(result["fp"], 0)
        self.assertEqual(result["events"], result["lines"])

    def test_each_rule_fires_at_its_threshold_and_not_below(self):
        second, minute, hour = timedelta(seconds=1), timedelta(minutes=1), timedelta(hours=1)
        self.assertEqual(rules(failures(10, second)), ["T1110"])
        self.assertEqual(rules(failures(9, second)), ["T1110.001"])  # too few for rule 1, enough for rule 3
        self.assertEqual(rules(failures(5, minute, "abcde")), ["T1110.003", "T1110.001"])
        self.assertEqual(rules(failures(4, minute, "abcd")), [])
        self.assertEqual(rules(failures(5, 6 * hour)), ["T1110.001"])  # exactly 24 hours
        self.assertEqual(rules(failures(5, 7 * hour)), [])
        login = Event(START + hour, True, False, "root", "192.0.2.1")
        self.assertIn("T1078", rules(failures(5, second) + [login]))
        self.assertEqual(rules(failures(4, second) + [login]), [])

    def test_portfolio_page_shows_this_output(self):
        page = (HERE.parent / "seclog.html").read_text(encoding="utf-8")
        shown = json.JSONDecoder().raw_decode(page, page.index("var D=") + len("var D="))[0]
        self.assertEqual(shown, report(generate()))


if __name__ == "__main__":
    unittest.main()
