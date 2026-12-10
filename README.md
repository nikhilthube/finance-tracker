# Rupee Desk

A local-first personal finance tracker for INR. Log income and expenses, see where your money goes, and set monthly spending limits. No account or bank connection required.

## Run locally

1. Clone the repo or download it from **Code → Download ZIP** and extract it.
2. Open PowerShell or a terminal in the folder containing `index.html`.
3. Run one of these commands (requires Python 3):

   ```powershell
   # Windows
   py -m http.server 8000 --bind 127.0.0.1
   ```

   ```bash
   # macOS or Linux
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

4. Open [http://localhost:8000](http://localhost:8000). Keep the terminal open while you use the app; press `Ctrl+C` to stop it.

No packages need installing. Serve the folder rather than double-clicking `index.html`, because the app uses JavaScript modules.

## Get started

Select **Try sample data** for a ready-made ledger. You can edit it and try budget copying without touching your own records. Select **Leave sample mode** to return to your ledger.

| Feature | How it works |
| --- | --- |
| Transactions | Add income or expenses in INR. Search, filter, edit, or delete entries in the selected month. |
| Monthly overview | See income, expenses, net cash flow, and a six-month comparison. |
| Spending breakdown | See which categories account for the largest share of monthly expenses. |
| Savings rate | `(income − expenses) ÷ income`, shown as a percentage. It stays blank with no income and turns negative when expenses exceed income. |
| Category budgets | Set a limit for a category and see how much is left or how far over it you are. **Copy last month’s limits** fills in missing categories without changing limits you already set. |

## Back up your data

- **Export CSV** downloads the currently filtered transactions for the selected month.
- **Back up JSON** saves the entire ledger and all budgets. Use **Restore backup** to load a JSON backup; it replaces existing data only after you confirm.

Records are stored in this browser profile at the current address and port. Keep using the same address and port to see them. Back up before clearing site data or switching browsers or devices. There is no cloud sync, login, or encryption at rest. Keep backup files private.

## Work in more than one tab

Tabs in the same browser profile and at the same address refresh when another tab saves. If a transaction changes while you're editing it, copy any draft text you want to keep, then cancel and reopen the latest entry. If a save reports a conflict, review the latest records before retrying. When upgrading from an older version, reload any open tabs first.

For simultaneous saves, a current browser with Web Locks (on localhost or HTTPS) can ensure only one tab writes at a time. Without Web Locks, the app still checks for a newer copy before saving, but opening and editing the ledger in just one tab is safest.

## Run the tests

With Node.js 20 or newer installed, run:

```bash
node --test ledger.test.mjs storage.test.mjs
```

The unit tests cover money arithmetic, monthly reports, budgets, backup validation, filtering, CSV export, and safe saves across tabs. Only the test command needs Node.js.
