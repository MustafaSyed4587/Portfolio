# Donation drive database

A small SQLite database about food drives, with made-up data. This is a rebuilt version, because the original files were lost.

- `schema.sql`: four tables (drives, donations, shifts, distributions) with keys, and rules that reject zero or negative weights
- `donations.py`: creates the database, fills it with seeded data and runs three queries
- `test_donations.py`: checks the rules, checks that nothing is counted twice, and checks that the website shows the same results

Run from the top folder of the repo. It needs Python 3 and nothing else. On Mac or Linux, use `python3` instead of `py`.

    py donations/donations.py
    py donations/test_donations.py

Schools are given half the collection rate of other sites on purpose, so the first query has a known pattern to find.
