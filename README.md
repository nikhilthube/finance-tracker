# Rupee Desk

A personal finance tracker built for INR. It records income and expenses, calculates monthly cash flow, shows six-month trends, and compares category spending with optional monthly budgets.

## Run it

No dependencies or accounts are required. Serve the repository folder over HTTP (JavaScript modules are not reliable when you double-click an HTML file):

    python -m http.server 8000 --bind 127.0.0.1

Use [http://localhost:8000](http://localhost:8000). On Windows, use the same Python command or replace python with py. Try **Try sample data** to explore without affecting your own transactions.

## Features

- Add, edit, search, filter, and delete transactions.
- Set or remove monthly category limits. Copy last month's missing limits without overwriting any already set for the selected month.
- See a ranked spending breakdown with category amounts and their share of monthly expenses.
- View savings rate as (income minus expenses) divided by income. When there is no income, the rate stays blank; when expenses exceed income, it shows a negative rate.
- Export the currently filtered ledger to CSV and the full database to a JSON backup.
- Restore a validated JSON backup after confirming replacement.
- Use sample mode without writing sample transactions to your personal ledger.

All amounts are stored as integer paise to avoid floating-point totals. Data stays in this browser profile on this site address. Clearing site data, switching browser profiles, changing the address/port, or private browsing can make data unavailable. Keep a JSON backup somewhere private. There is **no cloud sync, bank connection, login, or encryption at rest**. Financial planning and tax advice are outside the app’s scope.

## Tests

    node --test ledger.test.mjs

Covers common and invalid amounts, month boundaries, cash-flow math, duplicate backup records, category budgets, transaction filters, and spreadsheet-safe CSV.
