# AGENTS.md — shared rules for every contributor

PriceWatch is a local, single-user pricing intelligence workstation for fertilizer reference series.
Read this file, `PROGRESS.md` and the relevant file in `specs/` before any work.

## Specs drive the work
- `specs/` is the source of truth: `release.md` (G1–G3, PW1–PW5), `methodology.txt`, `G0-discovery.md`, `openapi.json`.
- Every task names the spec item it serves (for example "PW3"). If the behavior isn't in a spec, update the spec first and get the owner's OK.
- Constraints in `DECISIONS.md` and `RISKS.md` apply: loopback only, standard library only, no paid services, no credentials in the repo.

## How to work
- One small task at a time, on its own branch (`feat/…`, `fix/…`, `chore/…`). Never commit straight to `main`.
- Read only the files the task needs. Use `graphify-out/` (when present) to navigate instead of scanning the repo.
- No delegated helper processes, no web research and no large refactors without the owner's approval.
- Ask before changing the architecture, the database schema or dependencies.
- If the same fix fails twice, stop and explain.
- Use the lightest adequate setup for routine work (docs, small fixes, tests); keep the strongest for design problems.

## Finishing a task
1. Run only the relevant tests (`python -m unittest test_<area> -q`); keep output short. CI runs `python -m unittest discover`.
2. Commit with a clear message.
3. Update `PROGRESS.md`: done, next, blocked.
4. Check plan usage yourself (5-hour and weekly) when the tool allows; do not ask the owner. Continue while both are under 60%. At 60% or more, write a handoff note in `PROGRESS.md` and end.

## Never without the owner's approval
Push, merge to `main`, deploy, publish, or delete anything.

## Visibility
- The operations room (`ops/crew.html`, `crew.py`, spec PW3) shows real agent events only: start, handoff, failure, finish. Idle agents must look idle. Never expose prompts, arguments, results or credentials.
- Knowledge graph: `graphify-out/GRAPH_REPORT.md` (overview), `graph.html` (open in a browser), `graph.json`. Look things up with `graphify def|callers|importers|outline <name>` or `graphify query "<question>"` before reading files. After structural changes run `/graphify . --update`. Only those three outputs are committed; the cache and manifest stay local.
