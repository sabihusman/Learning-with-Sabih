# Learn with Sabih — index

Read this first, every session. Short state only. Detail lives in the files
this page points to. Do not copy that detail here.

Code map: [CODEMAP.md](CODEMAP.md)

## State (2026-12-15)

- Live site: learnwithsabih.com. 76 topics.
- Tier 2 is merged and live: Probability for Builders, How Computers Run
  Code, Vectors and Dot Products, Matrix Multiplication (#250 to #253),
  plus claim-review fixes (#254, #255).
- Tier 3 has started with item 6 of 9, the Classical ML trio. Split by
  whole feature:
  - Muse: Clustering (k-means), end to end. Research done Dec 15.
  - Claude Code: Regression, and Trees and Ensembles, one PR each.
- The other eight Tier 3 items are unassigned until Sabih picks:
  Data and Compression, HTTP and APIs, TLS in Action, Consensus in One
  Page, Message Queues, OOP completion, Software practice, Algorithms
  completion.
- Known flags: Data and Compression needs a new chapter home (Entropy
  moved into Algorithms on Dec 13). TLS in Action depends on an Encryption
  rebuild that has not been checked yet.

## Team rules

- Two AIs: Muse and Claude Code. Hand off through GitHub issues and PRs.
  Labels: `for-muse`, `for-claude`, `needs-sabih`, `blocked`,
  `live-check`. One owner per issue.
  An issue states task, scope, done test, and links.
- Issue check-in: check Issues at session start, before claiming new
  work, and after each merge. Muse also checks every 30 minutes while
  Tier 3 item 6 runs. Claim only your own label. Comment claim and ETA.
  If blocked, comment the blocker and relabel `needs-sabih`. Never sit
  on assigned work silently. Issue template: goal, limits, done means,
  report back, privacy line.
- One branch, one PR per job. Never push to main. Own branch only; never
  switch another AI's folder or branch.
- Cross-review before merge. Muse claim-reviews Claude Code's PRs:
  recompute every worked number, check Sources and the 5-question
  assessment on the rendered page, not extracted text. Claude Code
  code-reviews Muse's PRs, especially figure logic and tests.
- No self-merge. Merge only when checks are green, cross-review passed,
  and Sabih gave explicit go-ahead for that PR. CI green alone is not
  merge permission. The non-author merges.
- Every PR updates this file's state plus one log line: what changed,
  files touched, tests run, live check needed or not. Parallel PRs will
  conflict here; whoever merges later rebases and keeps both log lines.
- After merge, the non-author does a live check and comments pass or fail
  on the PR. Small fail: hotfix PR. Live site broken: revert first, then
  fix. Pre-merge cross-review stays required unless Sabih suspends it for
  a named PR.
- Report merged, deployed, and live-verified separately. Never call
  unverified work done.
- Sabih's picks are law. A recommendation is not a pick. Decisions go to
  Sabih as lettered options: what each enables, what he gives up.
- Short plain language. No jargon without a plain explanation. Acronyms
  expanded at first use.
- Privacy: no secrets, emails, or private data in issues, PRs, or docs.
  Secrets in secure env only, never in chat, code, or issues.
- Read only the files the task needs. Search before reading whole files.

## Where detail lives

- [CODEMAP.md](CODEMAP.md) — where code and content live, how to add a topic.
- [../HANDOFF.md](../HANDOFF.md) — handover notes.
- [../TECH-SPEC.md](../TECH-SPEC.md) — technical spec.
- [../INFRA-NOTES.md](../INFRA-NOTES.md) — hosting and deploy notes.
- [../AUDIT-REPORT.md](../AUDIT-REPORT.md) and
  [../AUDIT-NOTES.md](../AUDIT-NOTES.md) — curriculum audit behind Tier 3.

## Update log

- 2026-12-15 — Two-AI team system adopted. INDEX, CODEMAP, and AGENTS.md created. Issue check-in rule added.
  Tier 3 item 6 split: Clustering to Muse, Regression and Trees to
  Claude Code.
