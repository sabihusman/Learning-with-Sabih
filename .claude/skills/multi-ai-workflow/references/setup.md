# Setup, index files, structure, test tiers
Skill version: 2026-12-16j. For whoever sets a project up, keeps its index, changes its checks, or splits a file.

## Starting
- New project: create INDEX with Settings first, then CODEMAP and AREAS. Nothing works until Settings is filled in.
- Project already in flight: fill in Settings first. Open PRs carry on as they are; each is brought into line (log fragment, "(next)" version, size) when it is next in the queue and merging main in anyway. Nobody pushes a change just to comply. The cap applies to new PRs only. The captain posts one comment listing what changes and from when.
- Default paths below can be moved. The agent instructions file says where INDEX is; INDEX says where the rest are.
- No AI adds rules to the agent instructions file or INDEX that restate, override or extend the skill; those files point to it. Only owner picks go into INDEX Rules, and only an owner pick may override the skill.
- Setup prompt, same text to every AI: "Read the agent instructions file, then the skill, then INDEX, then the queue issue body. Post a check-in comment: back, ready, strengths, skill version read. Work only on issues assigned to you."

## Index files (one home per fact; point, never copy)
- `docs/INDEX.md`, max 150 lines: Settings, State (what is shipped, what is in flight), Rules (owner picks: date, rule, link), Open work (links only), pointer to the queue issue. No history.
- INDEX over its limit: the keeper moves the update log and past state to `docs/log/archive/` in the next docs-only PR, leaving one pointer line. Rules and Settings stay. Nobody else adds to an over-limit INDEX.
- `docs/CODEMAP.md`: one line per folder or key file: path, what it does, entry points. Built by `scripts/codemap.py`; its `--check` in CI fails a PR that leaves it out of date.
- `docs/AREAS.md`: table of area, folder or path globs, entry point, test ids, hot files. This one table drives labels, test selection and conflict prediction. The scripts read its first table: it needs Area and Paths columns; Entry point, Tests and Hot files are used when present.
- `docs/log/<branch>.md`: one fragment per PR. The keeper folds fragments into INDEX State in one docs-only PR per batch or per day, then moves them to `docs/log/archive/`.
- Agent instructions file (`AGENTS.md` or equal): under 200 lines, says "read docs/INDEX.md first", paths in backticks, no imports.
- Big documents (spec, PRD, architecture): one file per area, 200 lines or fewer each, with a one-line-per-file index at the top of the folder.
- Hot files are the ones many changes touch (lockfile, schema, shared config, a central registry or styles file). Listed in AREAS.
- Order text for prompt caching: stable first (instructions, rules), changing last (state, queue).
- Desktop-only extras worth setting up: symbol lookup (LSP), the gate script, the codemap script.

## Scripts (Python 3.8+, standard library only; the queue script also needs the GitHub CLI, signed in)
- In the skill's `scripts/` folder. Run them; do not read them. Each prints one short result and has `--help`.
- Settings for all three live in `docs/workflow.json`; copy `scripts/workflow.example.json` and keep only what differs. INDEX Settings points to the file and does not repeat it.
- `gate.py`: runs the gate steps for what changed against the base branch (committed, uncommitted, and new files under `source_roots`). Prints PASS, or FAIL with the last 60 lines. A step's `{tests}` becomes the AREAS test ids for the changed areas; `when` limits a step to matching changes; docs-only changes skip code steps; `--list` shows the plan without running. Tier 0 before push: no flags. CI on PRs: `--tier 1 --base origin/main` (checkout with full history). Nightly: `--tier 2 --all`.
- `codemap.py`: `--write` after adding or removing a folder or entry point; `--check` in CI. It owns the list of paths and keeps every description; new entries say TODO.
- `queue_state.py`: read-only, for the captain at each check-in. Needs `queue.issue` and `queue.ais`. Reads names from branch prefixes and from comments that start with an AI name; capacity from "cap N%, resets ..." in those comments. `--save` keeps the data it read; `--from` replays it without network.
- A script that fails to start (no Python, no `gh`, bad settings) prints ERROR and exits 2. Say so in your report and fall back to the manual steps; do not fix the script inside a feature PR.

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
- Paths: INDEX, CODEMAP, AREAS, log folder, script settings file (`docs/workflow.json`), gate command.
- Structure: areas as modules on or none; the file size or conflict count that puts a file on the split list.
- Queue: engine (captain or GitHub merge queue), cap, batch size, cross-check on or off, merge go-ahead (none / docs and tests / plus small / all except protected list / all), hot files review-exempt until split.
- Tests: what runs in each tier, PR gate time budget, fixed targets, shared test resources.
- Shipping: what "shipped" means, how it is checked, how to revert.
- Rhythm: work check-in interval while the queue is open (default hourly), quiet hours and their interval (default midnight to 9am, every 2 hours), queue issue rotation (default weekly or 200 comments), roll call interval, stale window, stuck window, owner status home and cadence, time zone.
- Capacity: which AIs may share usage, the cut-off (default 90% of the weekly limit used), the taper point (default 75%).
- Skill releases: the skill folder counts as docs, so its PRs skip code tests (path filter in CI).
- Owner: relayed picks on or off (say which), how the owner is reached, where the skill's one copy lives and its version line.
