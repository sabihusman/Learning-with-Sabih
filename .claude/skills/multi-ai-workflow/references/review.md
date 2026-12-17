# Peer review and shipped checks
Skill version: 2026-12-16j. For the AI named as reviewer, and for the checker.

## Peer review
Every PR gets exactly one review by another AI, never two.
- When: after merge by default, so the queue does not wait. Before merge for a PR that touches a hot file, spans more than one area, or runs over the size rule. Exception: a hot file INDEX lists as "review-exempt until split" does not trigger this on its own, while the issue to split it is open and p1. Cross-check (INDEX setting) on = before merge for every PR.
- Who: named by the captain in the queue issue body. Never the author. The captain's own PRs go to any other AI. A cheaper model is fine.
- Read the diff and the issue only.
- Write one line per acceptance criterion (met / not met / not verifiable), then anything outside the issue's limits, then missing tests. An issue with no criteria: check the goal and done test, mark the rest "not verifiable".
- Every verdict cites a file and line; one without does not count. The job is to find problems: "green, looks good" is not a review.
- Result: one comment on the PR.
  - Problem found before merge: the author fixes before it merges.
  - Problem found after merge: one hotfix issue for the author, ahead of new work. Users affected: revert first.
- Disagreement: author and reviewer get one reply each. Still not agreed: the owner gets lettered options. Nobody argues past that.
- One AI only: no peer review. The done test and shipped check stand in, and the owner is told the work was not reviewed.

## Shipped checks (live site, installed app, published package, generated output)
- What "shipped" means and how to check it is an INDEX setting. Nothing ships (pure library, notes repo): run the done test on main.
- Read-only: never press or run anything that saves, sends or changes real data.
- Quote only words or output actually seen, in short exact lines, never a whole page.
- Mark anything not checked "not verified". A target covered only by automated tests (screen sizes, platforms, versions) is "not checked, see test <id>". Only a change with no such test goes on the owner's manual list.
- After a merge that changes slow work: run it once, discard the result, report the seconds.
- Result is one comment on the issue: pass, or fail with the exact words seen.
- Small fail: hotfix. Broken for users: revert first, then fix.
