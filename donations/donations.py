"""Donation drive database (rebuilt version; the original files were lost).

Creates donations.db from schema.sql, fills it with made-up data and runs
three queries. Run: py donations/donations.py
"""
import random
import sqlite3
from pathlib import Path

HERE = Path(__file__).parent
SEED = 42  # same seed, same data, same answers every run

# Assumptions behind the made-up data. Schools are deliberately given half the
# rate of other sites, so the first query has a known pattern to find.
LBS_PER_VOLUNTEER_HOUR = {"Community centre": 8, "Grocery store": 8,
                          "Place of worship": 8, "School": 4}
CATEGORY_WEIGHTS = {"Canned goods": 40, "Grains and pasta": 25, "Protein": 15,
                    "Snacks": 10, "Baby and infant": 10}

QUERIES = {
    # A drive has many donations and many shifts. Joining those tables directly
    # would repeat rows, so each is summed to one row per drive before the join.
    "site": """\
SELECT d.site, COUNT(*) AS drives, ROUND(SUM(x.lbs)/SUM(s.vol_hours),1) AS lbs_per_vol_hour
FROM drives d
JOIN (SELECT drive_id, SUM(lbs) AS lbs FROM donations GROUP BY drive_id) x USING(drive_id)
JOIN (SELECT drive_id, SUM(volunteers*hours) AS vol_hours FROM shifts GROUP BY drive_id) s USING(drive_id)
GROUP BY d.site ORDER BY lbs_per_vol_hour DESC""",
    "cat": """\
SELECT category, ROUND(SUM(lbs)) AS lbs, ROUND(100.0*SUM(lbs)/(SELECT SUM(lbs) FROM donations),1) AS pct
FROM donations GROUP BY category ORDER BY SUM(lbs) DESC""",
    "month": """\
SELECT SUBSTR(d.drive_date,6,2) AS month, ROUND(SUM(x.lbs)) AS lbs
FROM drives d
JOIN (SELECT drive_id, SUM(lbs) AS lbs FROM donations GROUP BY drive_id) x USING(drive_id)
GROUP BY month ORDER BY month""",
}


def build(path=":memory:"):
    """Create the tables and fill them with seeded random data."""
    db = sqlite3.connect(path)
    db.execute("PRAGMA foreign_keys = ON")  # SQLite leaves this off by default
    db.executescript((HERE / "schema.sql").read_text())
    rng = random.Random(SEED)

    for drive_id in range(1, 25):  # 24 drives, two a month
        site = rng.choice(list(LBS_PER_VOLUNTEER_HOUR))
        date = f"2025-{(drive_id + 1) // 2:02d}-{rng.randint(1, 28):02d}"
        db.execute("INSERT INTO drives VALUES (?,?,?)", (drive_id, site, date))

        vol_hours = 0
        for _ in range(rng.randint(1, 3)):
            volunteers, hours = rng.randint(2, 6), rng.randint(2, 4)
            vol_hours += volunteers * hours
            db.execute("INSERT INTO shifts (drive_id, volunteers, hours) VALUES (?,?,?)",
                       (drive_id, volunteers, hours))

        # Food collected follows volunteer time, give or take 20%.
        collected = round(vol_hours * LBS_PER_VOLUNTEER_HOUR[site] * rng.uniform(0.8, 1.2), 1)
        left = collected
        while left > 0:
            lbs = min(left, round(rng.uniform(5, 40), 1))
            category = rng.choices(list(CATEGORY_WEIGHTS), CATEGORY_WEIGHTS.values())[0]
            db.execute("INSERT INTO donations (drive_id, category, lbs) VALUES (?,?,?)",
                       (drive_id, category, lbs))
            left = round(left - lbs, 1)

        # Most, but never all, of the food is handed out.
        db.execute("INSERT INTO distributions (drive_id, households, lbs) VALUES (?,?,?)",
                   (drive_id, rng.randint(5, 20), round(collected * rng.uniform(0.6, 0.95), 1)))
    db.commit()
    return db


def main():
    path = HERE / "donations.db"
    path.unlink(missing_ok=True)  # generated file, rebuilt on every run
    db = build(path)
    for table in ("drives", "donations", "shifts", "distributions"):
        print(f"{table}: {db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]} rows")
    for sql in QUERIES.values():
        result = db.execute(sql)
        print("\n" + " | ".join(column[0] for column in result.description))
        for row in result:
            print(" | ".join(map(str, row)))
    db.close()


if __name__ == "__main__":
    main()
