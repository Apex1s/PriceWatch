# G12 Public site, updated daily (DRAFT, awaiting the owner's approval)

Owner request, 2026-12-13: put the platform online on a free host, updating itself every day without intervention.

## 1. Recommendation
A **static site on GitHub Pages**, rebuilt by **GitHub Actions** once a day. Free for this public repository, no server to maintain, no new account, no key. Address: `https://apex1s.github.io/PriceWatch/`.

The Python server is not put online. It has no login, and its write requests (refresh, alerts) were designed for one person on one computer. `DECISIONS.md` and `RISKS.md` forbid publishing it, and that stays true. Only the pages and the prepared data files are published.

## 2. What may be published
| Source | Series | Public site | Why |
|---|---:|---|---|
| U.S. BLS | 4 | Yes | Public domain, source cited |
| Eurostat | 7 | Yes | CC BY 4.0, source and changes stated |
| Comex Stat | 5 | Yes | Free reproduction, source cited |
| INDEC | 3 | Yes, after a check | Creative Commons; the exact variant must be confirmed first |
| World Bank | 70 | **No** | Admitted for local, single-user use only; `sources.md` requires written consent before redistribution |
| Licensed files | any | **Never** | Private |

So the public site opens with up to **19 series**: DAP, MAP, TSP, rock, phosphoric acid, ammonia, sulphur, freight from Morocco and the BLS indexes. Urea, potash, the US Gulf DAP reference, energy, crops and metals stay in the local app until the World Bank agrees in writing.

The build uses an **allowlist** of source prefixes. Anything not listed is left out, and the build fails if an excluded series reaches the output.

This replaces the line in G9 that keeps derived unit values "local, never redistributed", for the approved sources only.

## 3. What changes for a visitor
- **Same as the local app:** Prices, Compare, All series, Brief and guide, Methodology, charts, CSV and PNG.
- **Alerts:** levels are kept in the visitor's own browser and checked when they open the site. No email. The question box needs the server, so it is hidden.
- **Hidden:** Operations, "Refresh sources" and the observation record.
- **Always shown:** the date of the last successful update. If it is more than 3 days old, the page says so.

## 4. Daily update
1. Once a day, the workflow downloads the approved sources and runs the existing validation, flags and forecasts.
2. If one source fails, its last good values are kept with their date and the other sources still update. Nothing is invented.
3. The tests and the allowlist check must pass before anything is published. If not, yesterday's site stays online.
4. The day's values are committed to a separate `data` branch, only when they change, or once every 30 days at most. GitHub switches off scheduled jobs in public repositories after 60 days without activity; this is meant to prevent that.
5. A failed run triggers GitHub's normal failure email to the owner.

## 5. To prove before launch
- The four sources answer from GitHub's servers. Some public sites block data centres. Test with a manual run that publishes nothing.
- The INDEC licence variant. If it forbids changed versions, its 3 series stay local.
- Every page works under the `/PriceWatch/` path, on a phone, in both grounds.

## 6. Build steps, one branch
1. `publish.py`: standard library only; writes the static site and JSON files; allowlist and tests.
2. Pages read either the local server or the static files.
3. Workflow with a manual dry run, then the schedule.
4. Owner approves the launch; Pages is switched on.

## 7. Rejected
- **Render, Fly.io, PythonAnywhere and similar:** free plans sleep, lose local files or change terms, and the server would need accounts and security work first.
- **Cloudflare Pages or Netlify:** suitable, but they need another account and add nothing here.
