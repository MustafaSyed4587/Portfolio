# SSH log threat hunt

Finds password-guessing attacks in an SSH login log. The log is synthetic, and every address comes from a range reserved for documentation. This is a rebuilt version, because the original files were lost.

- `generate_log.py`: makes one week of logins with four attacks hidden inside
- `detect.py`: reads the log and applies the four rules
- `test_detect.py`: checks that all four attacks are found with no false alarms, that each rule fires at its limit and not below, and that the website shows the same results

| Rule | Limit | MITRE ATT&CK |
|---|---|---|
| Brute force | 10 or more failures in 5 minutes | T1110 |
| Account enumeration or spraying | 5 or more usernames in an hour | T1110.003 |
| Slow guessing | 5 or more failures in 24 hours | T1110.001 |
| Success after failures | a login after 5 or more failures in 24 hours | T1078 |

Run from the top folder of the repo. It needs Python 3 and nothing else. On Mac or Linux, use `python3` instead of `py`.

    py ssh-detector/detect.py
    py ssh-detector/test_detect.py

Limits: it reads password logins in one log format, and the thresholds were only tested on generated data.
