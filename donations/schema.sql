-- Four linked tables. Everything else belongs to one drive.
CREATE TABLE drives (
  drive_id   INTEGER PRIMARY KEY,
  site       TEXT NOT NULL,
  drive_date TEXT NOT NULL            -- YYYY-MM-DD
);

CREATE TABLE donations (
  donation_id INTEGER PRIMARY KEY,
  drive_id    INTEGER NOT NULL REFERENCES drives(drive_id),
  category    TEXT NOT NULL,
  lbs         REAL NOT NULL CHECK (lbs > 0)
);

CREATE TABLE shifts (
  shift_id   INTEGER PRIMARY KEY,
  drive_id   INTEGER NOT NULL REFERENCES drives(drive_id),
  volunteers INTEGER NOT NULL CHECK (volunteers > 0),
  hours      REAL NOT NULL CHECK (hours > 0)
);

CREATE TABLE distributions (
  dist_id    INTEGER PRIMARY KEY,
  drive_id   INTEGER NOT NULL REFERENCES drives(drive_id),
  households INTEGER NOT NULL CHECK (households > 0),
  lbs        REAL NOT NULL CHECK (lbs > 0)
);
