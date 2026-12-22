"""Recalculates the headline numbers on ttc.html from the raw City of Toronto file.

Rebuilt in December 2026 as a check on the published page. It does not redo the seven cause groups.
Data: Toronto Open Data, "TTC Bus Delay Data since 2025", through August 2026.
Run: python checks/ttc.py ttc-bus-delay-data-since-2025.csv
"""
import sys
import pandas as pd

raw = pd.read_csv(sys.argv[1])
unique = raw.drop_duplicates(subset=raw.columns.drop("_id"))
late = unique[unique["Min Delay"] > 0].copy()
late["hour"] = late["Time"].str[:2].astype(int)
diversion = late["Code"] == "MFDV"
delay = late["Min Delay"]
long = delay >= 180
afternoon = late["hour"].between(14, 18)

found = {
    "raw rows": len(raw),
    "duplicates removed": len(raw) - len(unique),
    "zero-minute rows set aside": len(unique) - len(late),
    "delay incidents": len(late),
    "delay hours": round(delay.sum() / 60),
    "median delay, minutes": delay.median(),
    "diversions, % of incidents": round(diversion.mean() * 100, 1),
    "diversions, % of delay minutes": round(delay[diversion].sum() / delay.sum() * 100, 1),
    "median diversion, minutes": delay[diversion].median(),
    "median of everything else": delay[~diversion].median(),
    "2 pm to 7 pm, % of incidents": round(afternoon.mean() * 100, 1),
    "delays of 3 hours or more": int(long.sum()),
    "of those, diversions": int((long & diversion).sum()),
}
published = [102257, 298, 12962, 88997, 35982, 14, 7.6, 40.4, 70, 12, 32.2, 1509, 1380]
for (name, value), page in zip(found.items(), published, strict=True):
    print(f"{name:32} {value:>10,}  {'matches the page' if value == page else f'PAGE SAYS {page}'}")
sys.exit(list(found.values()) != published)
