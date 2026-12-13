# G12 Public site, updated daily (plan approved 2026-12-13; launch still needs the owner's go-ahead)

Owner request, 2026-12-13: put the platform online on a free host, updating itself every day without intervention.

## 1. Recommendation
A **static site on GitHub Pages**, rebuilt by **GitHub Actions** once a day. Free for this public repository, no server to maintain, no new account, no key. Address: `https://apex1s.github.io/PriceWatch/`.

The Python server is not put online. It has no login, and its write requests (refresh, alerts) were designed for one person on one computer. `DECISIONS.md` and `RISKS.md` forbid publishing it, and that stays true. Only the pages and the prepared data files are published.

## 2. What may be published
Owner decision, 2026-12-13: publish **all 89 series**. The rights were read again on that day, on the publishers' own pages:

| Source | Series | Public site | Terms found |
|---|---:|---|---|
| U.S. BLS | 4 | Yes | Public domain, source cited |
| Eurostat | 7 | Yes | CC BY 4.0, source and changes stated |
| Comex Stat | 5 | Yes | Free reproduction, source cited |
| INDEC | 3 | Yes | CC BY-SA 4.0 (linked from indec.gob.ar). Derived values are shared under the same licence |
| World Bank | 70 | Yes | See below |
| Licensed files | any | **Never** | Private |

**World Bank.** The Pink Sheet page links, under "Using this Data", to the [Terms of Use for Datasets](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets) and the [summary terms](https://data.worldbank.org/summary-terms-of-use). They allow copying and sharing with attribution (CC BY 4.0) unless a dataset is labelled otherwise. The terms say third-party restrictions appear in the dataset's own metadata; a text search of the December 2026 monthly file found none.

**What stays uncertain.** The Pink Sheet is not listed in the World Bank data catalog, so no licence field confirms this. 60-odd series name third parties such as Bloomberg or S&P Global, and the World Bank does not guarantee it holds every right. So the site is non-commercial, republishes the values unchanged, credits the providers of each series, claims no endorsement, and removes a series if a rights holder asks. Before any commercial use, write to data@worldbank.org.

The build uses an **allowlist** of source prefixes. Anything else stops the build. This replaces the "local only" decision for the World Bank in G5 and `sources.md`, and the "never redistributed" line in G9.

## 3. What changes for a visitor
- **Same as the local app:** Prices, Compare, All series, Brief and guide, Methodology, charts, CSV and PNG.
- **Alerts:** levels are kept in the visitor's own browser and checked when they open the site. No email. The question box needs the server, so it is hidden.
- **Hidden:** Operations, "Refresh sources" and the observation record.
- **Always shown:** the date of the last successful update. If it is more than 3 days old, the page says so.

## 4. Daily update
1. Once a day, the workflow downloads the approved sources and runs the existing validation, flags and forecasts.
2. If one source fails, its last good values are kept with their date and the other sources still update. Nothing is invented.
3. The tests and the allowlist check must pass before anything is published. If not, or if every source fails, yesterday's site stays online.
4. The day's values are committed to a separate `data` branch, which also keeps a history of revisions. GitHub switches off scheduled jobs in public repositories after 60 days without activity; the job asks GitHub to keep its own schedule on at each run.
5. A failed run triggers GitHub's normal failure email to the owner.

## 5. To prove before launch
- The five sources answer from GitHub's servers. Some public sites block data centres. Test with a manual run that publishes nothing.
- Every page works under the `/PriceWatch/` path, on a phone, in both grounds.

## 6. Build steps, one branch
1. `publish.py`: standard library only; writes the static site and JSON files; allowlist and tests.
2. Pages read either the local server or the static files.
3. Workflow with a manual dry run, then the schedule.
4. Owner approves the launch; Pages is switched on.

## 7. Rejected
- **Render, Fly.io, PythonAnywhere and similar:** free plans sleep, lose local files or change terms, and the server would need accounts and security work first.
- **Cloudflare Pages or Netlify:** suitable, but they need another account and add nothing here.
