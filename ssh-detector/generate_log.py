"""Makes one week of synthetic SSH logins with four attacks hidden inside.

Rebuilt version; the original files were lost. Nothing here is real: every IP
address is from a range reserved for documentation (RFC 5737).
"""
import random
from datetime import datetime, timedelta, timezone

SEED = 42  # same seed, same log every run
START = datetime(2026, 9, 1, tzinfo=timezone.utc)
STAFF = ["amira", "ben", "chloe", "dev", "elena", "farid", "grace", "hugo"]
REAL_ACCOUNTS = set(STAFF) | {"root", "deploy"}

# The answer key: which address ran each attack and which rule should catch it.
ATTACKS = {
    "brute_force": ("203.0.113.45", "Brute force"),
    "spray": ("198.51.100.200", "Account enumeration or spraying"),
    "compromise": ("203.0.113.99", "Login success after repeated failures"),
    "low_and_slow": ("192.0.2.150", "Slow guessing (low and slow)"),
}


def generate():
    """Return the log as a list of lines in time order."""
    rng = random.Random(SEED)
    events = []  # (time, succeeded, user, ip)

    def at(day, hour, minute=0):
        return START + timedelta(days=day, hours=hour, minutes=minute, seconds=rng.randint(0, 59))

    # Staff: two or three logins a day from their own address, some after a typo.
    for day in range(7):
        for number, user in enumerate(STAFF):
            ip = f"192.0.2.{10 + number}"
            for _ in range(rng.randint(2, 3)):
                time = at(day, rng.randint(8, 17), rng.randint(0, 59))
                if rng.random() < 0.15:
                    events.append((time - timedelta(seconds=rng.randint(5, 20)), False, user, ip))
                events.append((time, True, user, ip))

    # A near miss: one person mistypes four times, then gets in. Not an attack.
    time = at(3, 7, 30)
    for _ in range(4):
        events.append((time, False, "grace", "192.0.2.16"))
        time += timedelta(seconds=rng.randint(8, 20))
    events.append((time, True, "grace", "192.0.2.16"))

    # Background noise: 40 unrelated addresses that try once or twice and leave.
    for host in rng.sample(range(1, 200), 40):
        for _ in range(rng.randint(1, 2)):
            events.append((at(rng.randint(0, 6), rng.randint(0, 23), rng.randint(0, 59)),
                           False, rng.choice(["root", "admin", "test"]), f"198.51.100.{host}"))

    # Attack 1: many fast guesses at one account.
    ip, time = ATTACKS["brute_force"][0], at(1, 3, 12)
    for _ in range(60):
        events.append((time, False, "root", ip))
        time += timedelta(seconds=rng.randint(2, 7))

    # Attack 2: a few guesses at each of many usernames.
    ip, time = ATTACKS["spray"][0], at(2, 14, 40)
    for _ in range(3):
        for user in ["root", "deploy", "admin", "test", "guest", "oracle",
                     "postgres", "ubuntu", "git", "backup", "ftp", "jenkins"]:
            events.append((time, False, user, ip))
            time += timedelta(seconds=rng.randint(5, 15))

    # Attack 3: guessing that works.
    ip, time = ATTACKS["compromise"][0], at(4, 2, 5)
    for _ in range(30):
        events.append((time, False, "deploy", ip))
        time += timedelta(seconds=rng.randint(3, 9))
    events.append((time, True, "deploy", ip))

    # Attack 4: six guesses, hours apart, to stay under the 5-minute rule.
    ip, time = ATTACKS["low_and_slow"][0], at(5, 1, 5)
    for _ in range(6):
        events.append((time, False, "root", ip))
        time += timedelta(minutes=rng.randint(180, 240))

    lines = []
    for time, succeeded, user, ip in sorted(events):
        result = "Accepted" if succeeded else "Failed"
        account = user if user in REAL_ACCOUNTS else f"invalid user {user}"
        lines.append(f"{time.isoformat()} server sshd[{rng.randint(1000, 9999)}]: {result} password "
                     f"for {account} from {ip} port {rng.randint(30000, 60000)} ssh2")
    return lines
