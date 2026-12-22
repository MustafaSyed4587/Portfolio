# Independent check of three browser calculators: written from the definitions, not from their JavaScript
import json, sys, ipaddress
from decimal import Decimal as D, ROUND_CEILING
d = json.load(sys.stdin)
bad = 0
for ip, p, net, bc, mask, usable, size in d["net"]:
    n = ipaddress.ip_network(f"{ip}/{p}", strict=False)
    want = 1 if p == 32 else 2 if p == 31 else n.num_addresses - 2
    bad += (str(n.network_address), str(n.broadcast_address), str(n.netmask), want, n.num_addresses) != (net, bc, mask, usable, size)
print("subnet", len(d["net"]), "cases,", bad, "different")
bad = 0
for p, npv, pay, roi, irr in d["biz"]:
    full = p["hrs"] * 52 * p["rate"] + p["waste"]
    flows = [-(p["setup"] + p["train"])] + [full * (p["ramp"] / 100 if y == 1 else 1) - p["lic"] for y in range(1, 6)]
    value = lambda r: sum(f / (1 + r) ** y for y, f in enumerate(flows))
    cost = p["setup"] + p["train"] + 5 * p["lic"]
    total, payback = flows[0], (0 if flows[0] >= 0 else None)
    for y in range(1, 6):
        if payback is None and total + flows[y] >= 0: payback = y - 1 - total / flows[y]
        total += flows[y]
    ok = abs(value(p["disc"] / 100) - npv) < 1e-6 and (payback is None) == (pay is None) and (pay is None or abs(payback - pay) < 1e-9)
    ok &= roi is None or abs((sum(flows)) / cost - roi) < 1e-9
    ok &= irr is None or abs(value(irr)) < 1e-3 * max(1, abs(flows[0]))
    bad += not ok
print("business case", len(d["biz"]), "scenarios,", bad, "different")
W = {"AV": dict(N=".85", A=".62", L=".55", P=".2"), "AC": dict(L=".77", H=".44"), "UI": dict(N=".85", R=".62"), "CIA": dict(H=".56", L=".22", N="0")}
bad = 0
for o, got in d["cv"]:
    ch = o["S"] == "C"
    pr = D(dict(N=".85", L=".68" if ch else ".62", H=".5" if ch else ".27")[o["PR"]])
    iss = 1 - (1 - D(W["CIA"][o["C"]])) * (1 - D(W["CIA"][o["I"]])) * (1 - D(W["CIA"][o["A"]]))
    imp = D("7.52") * (iss - D(".029")) - D("3.25") * (iss - D(".02")) ** 15 if ch else D("6.42") * iss
    ex = D("8.22") * D(W["AV"][o["AV"]]) * D(W["AC"][o["AC"]]) * pr * D(W["UI"][o["UI"]])
    raw = D(0) if imp <= 0 else min(D(10), (D("1.08") if ch else 1) * (imp + ex))
    want = raw.quantize(D(".00001")).quantize(D(".1"), ROUND_CEILING)
    bad += float(want) != got
print("CVSS", len(d["cv"]), "combinations,", bad, "different")
sys.exit(0)
