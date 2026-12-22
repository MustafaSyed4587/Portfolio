"""SSH log threat hunt (rebuilt version; the original files were lost).

Generates the synthetic log, writes it to auth.log, reads it back and applies
four detection rules. Run: py ssh-detector/detect.py
"""
import re
from collections import defaultdict, namedtuple
from datetime import datetime, timedelta
from pathlib import Path

from generate_log import ATTACKS, START, generate

HERE = Path(__file__).parent
FIVE_MINUTES, HOUR, DAY = timedelta(minutes=5), timedelta(hours=1), timedelta(hours=24)

Event = namedtuple("Event", "time ok invalid user ip")
LINE = re.compile(r"(\S+) \S+ sshd\[\d+\]: (Accepted|Failed) password for "
                  r"(invalid user )?(\S+) from (\S+) port \d+ ssh2")


def parse(lines):
    """Turn log lines into events in time order. Lines that are not password logins are left out."""
    matches = (LINE.fullmatch(line.strip()) for line in lines)
    return sorted(Event(datetime.fromisoformat(m[1]), m[2] == "Accepted", bool(m[3]), m[4], m[5])
                  for m in matches if m)


def usernames(events):
    return len({e.user for e in events})


def busiest(events, span, score=len):
    """Slide a window of length `span` over the events and return the highest-scoring one."""
    # shortcut: copies each window, use running counts if one IP has many thousands of failures
    best, start = [], 0
    for end, event in enumerate(events):
        while event.time - events[start].time > span:
            start += 1
        window = events[start:end + 1]
        if score(window) > score(best):
            best = window
    return best


def detect(events):
    """Apply the four rules to each source address and return the findings."""
    by_ip = defaultdict(list)
    for event in events:
        by_ip[event.ip].append(event)

    findings = []
    for ip, seen in by_ip.items():
        failures = [e for e in seen if not e.ok]

        def add(severity, rule, mitre, detail):
            findings.append({"severity": severity, "rule": rule, "mitre": mitre, "ip": ip, "detail": detail})

        # Rule 1: 10 or more failures in 5 minutes.
        fast = busiest(failures, FIVE_MINUTES)
        if len(fast) >= 10:
            add("High", "Brute force", "T1110",
                f"{len(fast)} failed logins within 5 minutes; {usernames(fast)} account{'s' * (usernames(fast) > 1)} targeted")

        # Rule 2: 5 or more usernames in an hour.
        spray = busiest(failures, HOUR, usernames)
        if usernames(spray) >= 5:
            add("Medium", "Account enumeration or spraying", "T1110.003",
                f"{usernames(spray)} different usernames tried within an hour "
                f"({sum(e.invalid for e in spray)} attempts used names that do not exist)")

        # Rule 3: 5 or more failures in 24 hours, if rule 1 has not already reported them.
        slow = busiest(failures, DAY)
        if len(slow) >= 5 and len(fast) < 10:
            add("Medium", "Slow guessing (low and slow)", "T1110.001",
                f"{len(slow)} failed logins within 24 hours, too slow to trip the 5-minute rule")

        # Rule 4: a success after 5 or more failures in the previous 24 hours.
        for login in (e for e in seen if e.ok):
            before = [e for e in failures if timedelta(0) <= login.time - e.time <= DAY]
            if len(before) >= 5:
                add("Critical", "Login success after repeated failures", "T1078",
                    f"'{login.user}' logged in at {login.time:%H:%M:%S} after {len(before)} failures from the same address")
                break  # one report per address is enough
    return findings


def report(lines):
    """Everything seclog.html shows, including the score against the answer key."""
    events = parse(lines)
    findings = detect(events)
    caught = {(f["ip"], f["rule"]) for f in findings}
    attackers = {ip for ip, _ in ATTACKS.values()}

    def ok_and_failed(chosen):
        succeeded = sum(e.ok for e in chosen)
        return [succeeded, len(chosen) - succeeded]

    days = [START + timedelta(days=n) for n in range(7)]
    return {
        "lines": len(lines),
        "events": len(events),
        "failed": sum(not e.ok for e in events),
        "unique_fail_ips": len({e.ip for e in events if not e.ok}),
        "findings": findings,
        "hourly": [ok_and_failed([e for e in events if e.time.hour == h]) for h in range(24)],
        "daily": [[f"{d:%a %b %d}", ok_and_failed([e for e in events if e.time.date() == d.date()])] for d in days],
        "truth": {name: answer in caught for name, answer in ATTACKS.items()},
        "fp": sum(f["ip"] not in attackers for f in findings),
    }


def main():
    log = HERE / "auth.log"
    log.write_text("\n".join(generate()) + "\n")
    r = report(log.read_text().splitlines())
    print(f"{r['events']} of {r['lines']} log lines parsed, {r['failed']} failed logins "
          f"from {r['unique_fail_ips']} addresses\n")
    for f in r["findings"]:
        print(f"{f['severity']:<8} {f['mitre']:<9} {f['ip']:<15} {f['rule']}: {f['detail']}")
    print(f"\n{sum(r['truth'].values())} of {len(r['truth'])} hidden attacks found, {r['fp']} false alarms")


if __name__ == "__main__":
    main()
