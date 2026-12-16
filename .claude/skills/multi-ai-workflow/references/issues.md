# Issues and backlog
Skill version: 2026-12-16c. For whoever writes, sizes or grooms issues (Scout, captain). Template in `references/templates.md`.

- One owner per issue. Labels: `for-<name>`, `needs-owner`, `blocked`, `ship-check`, `area:<name>`, `size:s|m|l`, `p0|p1|p2`.
- Ready means: goal, limits, numbered acceptance criteria, read-these pointers, area, hot files touched, depends-on, done test. Not ready: Scout fills the gaps before anyone is assigned.
- Self-contained: a builder needs only the issue plus the lines it points to. No reading the thread, the spec or other issues to work out what to do.
- Pointers name one file and a heading or line range, never a whole document.
- Size rule: one issue = one PR = one area, about 400 changed lines or fewer.
- The size label picks the track:
  - `size:s` (fix, tweak, one file): goal and done test. Straight to a builder.
  - `size:m` (one feature in one area): full template with acceptance criteria.
  - `size:l` (several areas, or a new design choice): short spec first (goal, lettered options, owner pick, areas touched), then split into s and m issues with an order. Nobody builds from an l issue.
- A change that reaches inside another area is named in the issue, or split into one issue per area.
- Decisions are written as lettered options, each with what it enables and what it gives up.

## Owner brief (one message with several asks)
The captain splits it before anyone builds:
- Rules (no code needed) go into INDEX Rules.
- Work becomes one issue per item, sized, ordered by depends-on. Anything that restructures a hot file goes after the current queue.
- The captain replies with the split in one comment and says where the brief replaces an earlier pick.
- An item that is unclear or clashes with a recorded decision goes back to the owner with lettered options.

## Readiness check (before a batch of issues from one spec is assigned)
One AI (Scout or captain) confirms in a single comment:
- every acceptance criterion in the spec is covered by an issue;
- no two issues contradict, or touch the same hot file without an order;
- depends-on forms no loop;
- each issue has a done test.
Gaps go back to Scout. A clash that needs a pick goes to the owner.

## Change of course (a requirement or recorded decision changes while work is in flight)
1. Captain closes the queue.
2. Captain lists every open issue, branch and PR the change touches, with lettered options per item: finish as is / rework / drop.
3. Affected AIs stop at their next commit and wait.
4. The owner's pick goes in INDEX Rules, issues are rewritten, the queue reopens.
