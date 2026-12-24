# SDGE Rate Explorer

[![GitHub](https://img.shields.io/badge/GitHub-joelmlevin%2Fsdge--rate--explorer-blue?logo=github)](https://github.com/joelmlevin/sdge-rate-explorer)

Visualize San Diego Gas & Electric (SDG&E) solar **export (buyback) rates** by hour across contract years — built for solar + battery owners deciding when to export versus store power.

**Live app:** https://joelmlevin.github.io/sdge-rate-explorer/

## Features

- **Contract-year selector** (2023–2026 / NBT23–NBT26) — asked on the first visit, then remembered in the browser
- **Day / Week / Month / Year views** — color-coded hourly rates
- **Month-by-hour year grid** — every rate of a year on one screen, for weekdays or weekends and holidays
- **Contract-year comparison** — how any two contract years differ by month and hour (link under the Year grid)
- **Export credit check** — from a few bill figures, how much more generation and delivery credit you can use before your true-up (`?page=credits`); nothing you type leaves the browser
- **Rate-component toggle** — Total, Generation, or Delivery (Total by default)
- **Shareable links** — the page address remembers the contract year, view, date and rate component (e.g. `?contract=2026&view=month&date=2026-08-12`)
- Best-hour highlighting, with details on hover (or on tap, on phones and tablets)

## Which contract year?

It is usually the year your solar application was submitted to SDG&E, even if your system was turned on the next year. If you are not sure, or bought a home with solar, look for your legacy pricing year on your SDG&E solar bill. If you applied before April 15, 2023, you are probably on net metering, which does not use these prices.

The site remembers your choice in the browser (`localStorage`). A year in the address (`?contract=2026`) takes precedence, so a bookmark keeps working if the browser clears its storage, and opening someone else's link does not change your remembered year.

SDG&E guarantees export prices for nine years from your permission-to-operate date; prices after that are illustrative only:

| Year | Schedule |
|------|----------|
| 2023 | NBT23 |
| 2024 | NBT24 |
| 2025 | NBT25 |
| 2026 | NBT26 |

## Data

Rates are preprocessed from SDG&E's "NBT Pricing Upload MIDAS" CSVs into one JSON file per contract year (`public/rates-<year>.json`), combining the generation + delivery components and converting times from **UTC to Pacific (PST/PDT)**. To regenerate or add a year, see [`scripts/README.md`](scripts/README.md).

## Development & deploy

```bash
npm install
npm run dev      # dev server at localhost:5173
npm run build    # production build
npm run deploy   # build + publish to GitHub Pages
```

Deploys are **manual and run from `main`**; the live site is GitHub Pages serving the `gh-pages` branch.

## Tech stack

React 19 · TypeScript · Vite · Zustand · Tailwind CSS · date-fns

## License

PolyForm Noncommercial 1.0.0 — noncommercial use only; commercial use requires a separate license (see [`COMMERCIAL-LICENSE.md`](COMMERCIAL-LICENSE.md)).

Author: Joel Levin
