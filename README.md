# Mustafa Syed portfolio

Static site, no build step. Open index.html.

- index.html: home page
- pages.css: shared look for the project and game pages
- tool.css: layout for the three business tools
- js/: the logic behind the three business tools, with no libraries
- tests/: tests for those tools and for the PIPEDA, AI policy and CHIP-8 pages. Run them with: node --test tests/*.test.js
- checks/: Python checks. cases.js and check.py compare the subnet, business case and CVSS calculators with separate Python code. ttc.py recalculates the TTC numbers from the City file
- img/: images

## The business tools

- reconcile.html: matches a bank statement to a ledger. Amounts are whole cents. Strong evidence is matched automatically, and weak evidence becomes a question for a person.
- loanflow.html: a discrete-event simulation of a loan process, checked against queueing theory (Erlang C).
- renewal.html: renews 1,200 simulated mortgages at Bank of Canada rates. The households are simulated; the rates and typical loan-to-income ratios are published figures.

## The two Python projects

These are rebuilt versions. The original files were lost, so the data was generated again and the figures on the site come from this code. All data is synthetic. They need Python 3 and nothing else.

- donations/: builds a SQLite database from schema.sql, fills it with seeded data and runs the three queries on the home page.
  - Run: py donations/donations.py
  - Test: py donations/test_donations.py
- ssh-detector/: generates a week of SSH logins with four hidden attacks, then finds them with four rules.
  - Run: py ssh-detector/detect.py
  - Test: py ssh-detector/test_detect.py

The tests also check that index.html and seclog.html show the same figures the code produces. On Mac or Linux, use python3 instead of py.
