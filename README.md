# Mustafa Syed portfolio

Static site, no build step. Open index.html.

- index.html: home page
- pages.css: shared look for the project and game pages
- tool.css: layout for the three business tools
- js/: the logic behind the three business tools, with no libraries
- tests/: their tests. Run them with: node --test tests/*.test.js
- img/: images

## The business tools

- reconcile.html: matches a bank statement to a ledger. Amounts are whole cents. Strong evidence is matched automatically, and weak evidence becomes a question for a person.
- loanflow.html: a discrete-event simulation of a loan process, checked against queueing theory (Erlang C).
- renewal.html: renews 1,200 simulated mortgages at Bank of Canada rates. The households are simulated; the rates and typical loan-to-income ratios are published figures.
