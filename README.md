# Mustafa Syed: portfolio

**[mustafa-syed.vercel.app](https://mustafa-syed.vercel.app)**

Cybersecurity, privacy, data, business analysis and game projects that run in the browser. A static site with no build step.

## What's here
| Folder or file | Contents |
| --- | --- |
| `index.html` | Home page |
| Other `.html` pages | One page per project or game |
| `js/` | Logic for the reconciliation, loan process and mortgage renewal tools, with no libraries |
| `ssh-detector/` | Generates a week of SSH logins with four hidden attacks, then finds them |
| `donations/` | SQLite database and queries for the food drive analysis |
| `tests/`, `checks/` | JavaScript tests and independent Python checks |

## Run it
Open `index.html`. For the tests and Python projects:

```
node --test tests/*.test.js
python3 ssh-detector/detect.py
python3 donations/donations.py
```
On Windows, use `py` instead of `python3`.

## About the data
The SSH and donation projects are rebuilt versions: the original files were lost, so the data was generated again and the figures on the site come from this code. Their data is synthetic. Mortgage households are simulated, using published rates.
