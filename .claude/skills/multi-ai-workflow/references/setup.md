# Setup, index files, structure, test tiers
Skill version: 2026-12-16c. For whoever sets a project up, keeps its index, changes its checks, or splits a file.

## Starting
- New project: create INDEX with Settings first, then CODEMAP and AREAS. Nothing works until Settings is filled in.
- Project already in flight: fill in Settings first. Open PRs carry on as they are; each is brought into line (log fragment, "(next)" version, size) when it is next in the queue and merging main in anyway. Nobody pushes a change just to comply. The cap applies to new PRs only. The captain posts one comment listing what changes and from when.
- Default paths below can be moved. The agent instructions file says where INDEX is; INDEX says where the rest are.
- Setup prompt, same text to every AI: "Read the agent instructions file, then the skill, then INDEX, then the queue issue body. Post a check-in comment: back, ready, strengths, skill version read. Work only on issues assigned to you."

## Index files (one home per fact; point, never copy)
- `docs/INDEX.md`, max 150 lines: Settings, State (what is shipped, what is in flight), Rules (owner picks: date, rule, link), Open work (links only), pointer to the queue issue. No history.
- INDEX over its limit: the keeper moves the update log and past state to `docs/log/archive/` in the next docs-only PR, leaving one pointer line. Rules and Settings stay. Nobody else adds to an over-limit INDEX.
- `docs/CODEMAP.md`: one line per folder or key file: path, what it does, entry points. Built by a script; a check fails the PR if it is out of date.
- `docs/AREAS.md`: table of area, folder or path globs, entry point, test ids, hot files. This one table drives labels, test selection and conflict prediction.
- `docs/log/<branch>.md`: one fragment per PR. The keeper folds fragments into INDEX State in one docs-only PR per batch or per day, then moves them to `docs/log/archive/`.
- Agent instructions file (`AGENTS.md` or equal): under 200 lines, says "read docs/INDEX.md first", paths in backticks, no imports.
- Big documents (spec, PRD, architecture): one file per area, 200 lines or fewer each, with a one-line-per-file index at the top of the folder.
- Hot files are the ones many changes touch (lockfile, schema, shared config, a central registry or styles file). Listed in AREAS.
- Order text for prompt caching: stable first (instructions, rules), changing last (state, queue).
- Desktop-only extras worth setting up: symbol lookup (LSP), the gate script, the codemap script.

## Areas as modules (INDEX setting; a small project may say "none")
- An area is the unit of code: one folder, one entry point other areas call, its own tests.
- New project: lay out folders by area from the first commit. No shared "misc" or "utils" files that every area edits; they become hot files.
- Existing project: no rewrite. The captain lists split candidates: files touched by the most PRs or causing the most conflicts in the last 30 days, size as tiebreaker, generated files and lockfiles excluded. The owner picks which to split.
- A split is its own PR: one file or one area, move-only, no logic or behaviour change. Done means the same tests exist and pass before and after. It lands when the queue is short, and AREAS and CODEMAP are updated in the same PR.
- Gains are reported against a baseline: conflicts per week, lines read per issue where known, check minutes per PR.

## Test tiers (fast gate, full coverage elsewhere)
- The project names its own checks per tier in Settings. Few checks: Tier 0 and Tier 2 only. No CI: the gate script run locally is the gate, and its PASS line goes in the PR.
- Tier 0, local, before every push: the same gate script CI runs (format, static checks, unit tests for changed areas).
- Tier 1, PR gate: unit + smoke + end-to-end scenarios for changed areas only, picked from AREAS. Time budget in Settings (default 10 min).
- Tier 2, nightly and before release: full suite, every supported target (screen sizes, platforms, versions), quarantined tests.
- Path filters: a docs-only change runs no code tests; a test-only change runs only those tests.
- Fail fast: cheapest checks first. A new push cancels the older run on that PR.
- Draft PRs run Tier 0 only. Marking ready starts Tier 1.
- Cache dependencies and build output. Split the slowest tests across parallel runners.
- Quarantine a flaky test only with the owner's pick, an issue and an end date. Quarantined tests still run nightly.
- Keep every test that has caught a real issue. Moving a test to nightly or cutting a duplicate needs the owner's pick.
- Targets a checker cannot see are covered by automated tests at fixed targets (Settings).

## INDEX Settings (write "none" for anything the project lacks; template in `references/templates.md`)
- Team: AIs and roles, captain name or order-only, checker.
- Paths: INDEX, CODEMAP, AREAS, log folder, gate script command.
- Structure: areas as modules on or none; the file size or conflict count that puts a file on the split list.
- Queue: engine (captain or GitHub merge queue), cap, batch size, cross-check on or off.
- Tests: what runs in each tier, PR gate time budget, fixed targets, shared test resources.
- Shipping: what "shipped" means, how it is checked, how to revert.
- Rhythm: check-in and roll call interval, stale window, stuck window, owner status home and cadence, time zone.
- Capacity: which AIs may share usage, the cut-off (default 90% of the weekly limit used), the taper point (default 75%).
- Owner: relayed picks on or off, how the owner is reached, where the skill's one copy lives and its version line.
