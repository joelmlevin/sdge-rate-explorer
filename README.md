# SDGE Rate Explorer

[![GitHub](https://img.shields.io/badge/GitHub-joelmlevin%2Fsdge--rate--explorer-blue?logo=github)](https://github.com/joelmlevin/sdge-rate-explorer)

Visualize San Diego Gas & Electric (SDG&E) solar **export (buyback) rates** by hour across contract years — built for solar + battery owners deciding when to export versus store power.

**Live app:** https://joelmlevin.github.io/sdge-rate-explorer/

## Features

- **Contract-year selector** (2023–2026 / NBT23–NBT26)
- **Day / Week / Month / Year views** — color-coded hourly rates and a full-year heatmap
- **Month-by-hour grid** — every rate of a year on one screen, for weekdays or weekends and holidays
- **Contract-year comparison** — how two contract years differ by month and hour (bottom of the Year view)
- **Rate-component toggle** — Total, Generation, or Delivery (Total by default)
- **Shareable links** — the page address remembers the contract year, view, date and rate component (e.g. `?view=month&date=2026-08-12`)
- Best-hour highlighting, with details on hover (or on tap, on phones and tablets)

## Which contract year?

Pick the year you submitted your SDG&E solar application — it sets your export prices. SDG&E guarantees them for nine years from your permission-to-operate date; prices after that are illustrative only:

| Year | Schedule |
|------|----------|
| 2023 | NBT23 |
| 2024 | NBT24 |
| 2025 | NBT25 *(default)* |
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
