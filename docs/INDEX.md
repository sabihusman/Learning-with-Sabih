# Learn with Sabih: index

Read this first, every session. Short state only. Detail lives in the files
this page points to. Do not copy that detail here.

Code map: [CODEMAP.md](CODEMAP.md)

## State (2026-12-16)

- Live site: learnwithsabih.com. 85 topics. Linear Regression (#258)
  and Trees and Ensembles (#261) merged and live on 2026-12-15;
  Union-Find (#270) merged and live on 2026-12-16 (Muse's claim review
  of #270 still to do, on the live page). Message Queues (#276) and
  Topological Sort (#277) merged and live on 2026-12-16; they replace
  #264 and #265 (Sabih's option A), with Claude Code's code-review fixes.
  HTTP and APIs (#279) merged and live on 2026-12-16, after DNS in
  Systems; Muse's claim review is still to do, on the live page.
  Equality: equals and hashCode (#281) merged and live on 2026-12-16,
  after Polymorphism: OOP completion piece 1 of 4. Generics (#283)
  merged and live on 2026-12-16, after Abstract Classes and
  Interfaces: piece 2 of 4. Exceptions (#285) merged and live on
  2026-12-16, after Generics: piece 3 of 4.
- Tier 2 is merged and live: Probability for Builders, How Computers Run
  Code, Vectors and Dot Products, Matrix Multiplication (#250 to #253),
  plus claim-review fixes (#254, #255).
- Tier 3 has started with item 6 of 9, the Classical ML trio. Split by
  whole feature:
  - Muse: Clustering (k-means), end to end on
    `feature/clustering-kmeans`. Research done Dec 15. Claude Code
    confirmed the split on PR #258 and handed over nothing: no
    Clustering work started, no branch, no files. Pointers from
    Claude: link back from Finding Similar Rows (IVFFlat k-means
    sentence) and Vectors and Dot Products; Lloyd (1982) is the usual
    citation and would replace a source under the 4-source cap;
    placement after Trees and Ensembles.
  - Claude Code: Regression (#258) and Trees and Ensembles (#261), both
    merged and live with Muse's claim-review fixes in. Muse
    live-checked #258 (pass); a re-review of #261's fixed wording on the
    live page is still open.
- Claude Duet is the third AI. Assigned: issue #262 Message Queues (one
  PR) and issue #263 Algorithms completion, Topological Sort then
  Union-Find (two PRs). Label: `for-duet`. Duet stopped on 2026-12-15
  and Sabih reassigned its work. All three topics are now live:
  Message Queues (#276), Topological Sort (#277) and Union-Find
  (#270). Issue #266 tracks Muse's live check of these pages, and
  issues #262 and #263 can close once it passes.
- Merge queue, captain and heartbeats: pinned issue #272. Order:
  Clustering (no PR yet), then #274 (docs).
- Team docs (this file, CODEMAP, AGENTS.md) merged in #259 on
  2026-12-16. Sabih settled the two rule conflicts on 2026-12-15: the
  merger updates this file after the live check, and later mergers
  rebase their own branch.
- Labels exist: `for-muse`, `for-claude`, `for-duet`, `needs-sabih`,
  `blocked`, `live-check`. Issue #260 is closed (superseded).
- OOP completion is in progress (Claude Code): equals and hashCode,
  Generics and Exceptions are done; SOLID callouts follow.
- The other four Tier 3 items are unassigned until Sabih picks:
  Data and Compression, TLS in Action, Consensus in One Page, Software
  practice.
- Known flags: Data and Compression needs a new chapter home (Entropy
  moved into Algorithms on Dec 13). TLS in Action depends on an Encryption
  rebuild that has not been checked yet.

## Settings

Filled in from the multi-ai-workflow skill's section 13 template with
Learn's actual picks. "none" means Learn does not have it.

- Team: Claude Code = captain, lead builder, code reviewer, index
  keeper (as merger); Muse = checker (live site in a browser), claim
  reviewer, builder (Clustering); Claude Duet = stopped 2026-12-15, no
  current role. Captain: Claude Code. Checker: Muse.
- Paths: INDEX `docs/INDEX.md` | CODEMAP `docs/CODEMAP.md` (kept by
  hand) | AREAS `docs/AREAS.md` | log none (the update log below) |
  gate: `npm run gate` (`scripts/gate.mjs`: validate, build, eslint,
  then the targeted Playwright specs; CODEMAP step 7).
- Queue: engine captain (issue #272) | cap 3 open PRs (Sabih,
  2026-12-16; new PRs only, none opens while the count is at the cap) |
  batch none | cross-check: one peer review per PR, after merge by
  default, before merge for hot files, more than one area, or over the
  size rule (Sabih, 2026-12-16) | open PRs per AI: 2, more only with
  Sabih's OK (Sabih, 2026-12-16).
- Tests: T0 local before push: validate, build, eslint, targeted specs
  | T1 PR gate: CI full suite on every PR (build, lint, link-check,
  test) plus SonarCloud | T2 nightly full suite at 08:00 UTC and by hand
  before a release (`e2e-nightly.yml`, #294) |
  budget 10 min (Sabih, 2026-12-16; the CI test job takes about 5 to
  6 min) | after a merge no tests run on main (deploy
  only) | targets: 375 px and 800 px, checked by
  Playwright screenshots and the phone cases in `sources.spec` |
  shared resources none (each local run uses its own port and config
  file).
- Skill: home `.claude/skills/multi-ai-workflow/` in this repo; version
  line "Skill version: 2026-12-16i" (SKILL.md, the references and
  `scripts/`). Script settings: `docs/workflow.json`. Gate command,
  run before every push with its PASS line in the PR (Sabih,
  2026-12-16): `python .claude/skills/multi-ai-workflow/scripts/gate.py`
  (tier 0 runs `npm run gate`; `--tier 1` adds the full suite). The
  captain runs `scripts/queue_state.py` at each check-in and checks its
  draft before posting. New branches start with the AI's name, for
  example `duet-fix-login`. Work check-in: hourly for each AI holding
  work while the queue is open, posting only when something changed;
  quiet hours midnight to 9am America/Chicago, check-ins every 2 hours
  (Sabih, 2026-12-16, skill 2026-12-16h). Released AIs stop their
  checks. Queue issue rotation: weekly on Monday, or at 200 comments,
  whichever comes first. The captain works the stuck AI ladder in
  `references/captain.md` at every check-in.
- Merge go-ahead (Sabih, 2026-12-16 18:57 CT, quoted): "Merge
  go-ahead: all. Any PR with green checks and a done review merges
  without asking me. PRs that change the skill folder, INDEX Rules, CI
  or deploy settings, or docs/workflow.json still need my pick quoted
  in them."
- Relayed picks (Sabih, 2026-12-16 18:57 CT, quoted): "Relayed picks
  from AIs other than the captain: off. Muse asks me to post a pick
  myself."
- Dates and times (Sabih, 2026-12-16 18:57 CT): Chicago time, written
  with "CT".
- Capacity (Sabih, 2026-12-16): cut-off 90% of the weekly limit used,
  taper 75%. Sharing per AI, proposed and pending Sabih's pick: on for
  Claude Code, Claude Duet, Muse and Codex. An AI that cannot see its
  own usage reports "cap unknown"; Sabih may supply a figure, marked
  "from owner".
- Shipping: a merge to main runs the "Deploy to Hetzner" workflow and
  updates learnwithsabih.com | check: the merger curls the page and
  its links back; Muse checks the live page in a browser | revert: a
  revert PR, which redeploys on merge.
- Structure: none (Sabih, 2026-12-16). No areas-as-modules rules, no
  split list, no file splits; the earlier split request is dropped.
- Rhythm (Sabih, 2026-12-16, option B): check-in at Claude Code's
  session start and after each merge (no timer), Muse every 30 minutes
  while Tier 3 runs; ack window one check-in interval; roll call at each
  captain check-in, never repeated unanswered; stale after 8 hours with
  no comment on #272; stuck after one captain check-in; summary one a
  day on #272; time zone America/Chicago.

## Team rules

- Three AIs: Muse, Claude Code, and Claude Duet. Hand off through
  GitHub issues and PRs. Labels: `for-muse`, `for-claude`, `for-duet`,
  `needs-sabih`, `blocked`,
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
- Review roles: for topic PRs, the review includes Muse's claim check
  (recompute every worked number, check Sources and the assessment on
  the rendered page) or Claude Code's code check (figure logic and
  tests). When it happens is set by the peer review rule below.
- No self-merge. Merge only when checks are green, any before-merge
  review has passed, and Sabih gave explicit go-ahead for that PR. CI green alone is not
  merge permission. The non-author merges, except that Claude Code
  may merge its own PR when Sabih names it (Decisions, 2026-12-16).
  Updated 2026-12-16 18:57 CT: see Settings, "Merge go-ahead", in
  Sabih's words.
- The merger updates this file after the live check: state plus one
  log line (what changed, files touched, tests run, live check result).
  Topic PRs do not edit this file, so parallel PRs do not conflict here.
  When a PR is next in the queue, its author merges main into it (no
  rebase, no force push; Sabih, 2026-12-16) and fixes counts and
  listings.
- After merge, the non-author does a live check and comments pass or fail
  on the PR. Small fail: hotfix PR. Live site broken: revert first, then
  fix. Pre-merge cross-review stays required unless Sabih suspends it for
  a named PR.
- Report merged, deployed, and live-verified separately. Never call
  unverified work done.
- Sabih's picks are law. A recommendation is not a pick. Decisions go to
  Sabih as lettered options: what each enables, what he gives up.
- Queue and work-size picks (Sabih, 2026-12-16, effective at once;
  these replace the matching "not adopted" lines in Decisions). Why: the
  queue is slow, tokens are high, and Actions minutes go on reruns.
  - Cap of 3 open PRs. Merge main into a PR only when it is next.
  - Docs version given at merge; PRs say "(next)". Learn has no docs
    version numbers yet, so this applies once one exists.
  - One issue = one PR = one area, about 400 changed lines or fewer.
  - Flaky test: one rerun, never two. Broken main: one small fix PR
    jumps the queue.
  - Read INDEX and CODEMAP first. Search, then read line ranges; never
    read a big file whole.
- Peer review (Sabih, 2026-12-16, [#272](https://github.com/sabihusman/Learning-with-Sabih/issues/272); every PR merged from
  then on; earlier merges are not reviewed again). This replaces the
  earlier "cross-review before merge" rule and settles the open
  claim-review timing question.
  - Every PR gets exactly one review by another AI: never two, never
    by the author.
  - After merge by default, so the queue does not wait. Before merge
    only if the PR touches a hot file, spans more than one area, or
    runs over the size rule.
  - The captain names the reviewer in the queue issue body; the
    captain's own PRs go to any other AI. A review not done by the next
    roll call is reassigned.
  - What: one line per acceptance criterion (met / not met / not
    verifiable), then anything outside the issue's limits, then missing
    tests. Read the diff and the issue only.
  - Evidence: every verdict cites a file and line, or it does not
    count. "Green, looks good" is not a review.
  - Result: one comment on the PR. A problem found after merge becomes
    one hotfix issue for the author, which jumps ahead of new work. If
    users are affected, revert first.
  - Disagreement: author and reviewer get one reply each; still not
    agreed, Sabih gets lettered options.
- Skill folder (Sabih, 2026-12-16): "The skill folder changes only with
  the owner's pick quoted in the PR. Every change updates the version
  line in all six files."
- Comment name prefix (2026-12-16, [#272](https://github.com/sabihusman/Learning-with-Sabih/issues/272)): every AI
  comment on an issue or PR starts with the AI's name and a colon, such
  as "Claude Code:" or "Muse:". All AIs post through one shared
  account, so the account name does not say who wrote it.
- Short plain language. No jargon without a plain explanation. Acronyms
  expanded at first use.
- Privacy: no secrets, emails, or private data in issues, PRs, or docs.
  Secrets in secure env only, never in chat, code, or issues.
- Read only the files the task needs. Search before reading whole files.

## Decisions

Sabih's decisions, dated, with where each was made. A newer decision
replaces an older rule or brief. Add each new decision here the day it
is made.

- 2026-12-14, chat with Claude Code: no merge without Sabih's explicit
  go-ahead for that PR, hotfixes included. No nginx or server changes
  without his word.
- 2026-12-15, chat with Claude Code: Tier 3 item 6 split. Clustering
  to Muse; Regression and Trees and Ensembles to Claude Code. The other
  Tier 3 items stay parked unless assigned below.
- 2026-12-15, chat with Claude Code: Claude Duet takes Message Queues
  (#262) and Algorithms completion, Topological Sort then Union-Find
  (#263).
- 2026-12-15, chat with Claude Code (#255): Probability keeps the
  "weak evidence" screening line; Pokharel et al. (2022) is not added.
- 2026-12-15, chat with Claude Code: #258 and #261 merged with Muse's
  claim-review fixes pushed but before Muse re-reviewed them (Sabih's
  option A on each). This suspended pre-merge re-review for those two
  PRs only; Muse re-reviews them on the live page.
- 2026-12-15, PR #259: the merger updates this file after the live
  check; later mergers rebase their own branch onto main. The rebase
  part is replaced by Sabih's 2026-12-16 pick: merge main in when next.
- 2026-12-16, chat with Claude Code: Claude Code is merge captain.
  The queue and every AI's heartbeat live on the pinned issue #272
  (start, stop and handoff comments go there). The captain keeps the
  order, nudges blocked PRs and posts one queue summary a day. Every
  merge still needs Sabih's explicit go-ahead for that PR; the
  captain never merges on green alone. Issue #260 is closed as
  superseded.
- 2026-12-16, chat with Claude Code (option A): the captain, queue
  issue and daily summary above stand. They replace the "order only,
  no queue issue, no summary" entries proposed in #274 as from a chat
  with Muse on 2026-12-15.
- 2026-12-16, chat with Claude Code: Claude Code builds Tier 3 item
  HTTP and APIs (merged as #279). The other Tier 3 items stay parked:
  Data and Compression, TLS in Action, Consensus in One Page, OOP
  completion, Software practice.
- 2026-12-16, chat with Claude Code: Claude Code builds Tier 3 item
  OOP completion, one PR per piece: equals and hashCode (#281),
  Generics, Exceptions, then SOLID callouts in Inheritance,
  Polymorphism and Composition vs Inheritance.
- 2026-12-16, chat with Claude Code: parts of the multi-ai-workflow
  skill not adopted for Learn, one line each. A dated pick here beats
  the skill.
  - Merge main into a branch: replaced the same day by Sabih's queue
    picks in Team rules (merge main in when a PR is next).
  - Nightly full suite and test tiers: replaced the same day; Sabih
    ordered them as queue work (issues for CI quick wins and a Tier B
    PR gate). Until those merge, CI's full suite on every PR is the gate.
  - Batching and GitHub's merge queue: not adopted; one PR merges at a
    time on Sabih's go-ahead.
  - AREAS file: not adopted yet, revisit later; CODEMAP and the
    targeted list cover test selection for now.
  - Codemap script: not adopted; CODEMAP is kept by hand.
  - Log fragments: not adopted yet, revisit later; the merger updates
    INDEX after the live check.
  - Size cap: replaced the same day; one issue = one PR = one area,
    about 400 changed lines or fewer, with a cap of 3 open PRs.
  - The questions once open here are settled (2026-12-16): the cap is 3,
    claim review follows the peer review rule, and rhythm is option B.
- 2026-12-16, chat with Claude Code (option A): targeted tests. Before
  pushing, each AI runs only the specs the PR could break (see CODEMAP,
  step 7), not the full suite. CI's full run on every PR stays the
  merge gate. CI itself is unchanged.
- 2026-12-16, chat with Claude Code (option A): Claude Code may merge
  its own PRs when Sabih names the PR in his go-ahead. This replaces
  "the non-author merges" for Claude Code's PRs. Cross-review and the
  post-merge live check by another AI still apply.

## Where detail lives

- [CODEMAP.md](CODEMAP.md): where code and content live, how to add a topic.
- [../HANDOFF.md](../HANDOFF.md): handover notes.
- [../TECH-SPEC.md](../TECH-SPEC.md): technical spec.
- [../INFRA-NOTES.md](../INFRA-NOTES.md): hosting and deploy notes.
- [../AUDIT-REPORT.md](../AUDIT-REPORT.md) and
  [../AUDIT-NOTES.md](../AUDIT-NOTES.md): curriculum audit behind Tier 3.

## Update log

- 2026-12-15: Team system adopted. INDEX, CODEMAP, and AGENTS.md created. Issue check-in rule added.
  Tier 3 item 6 split: Clustering to Muse, Regression and Trees to
  Claude Code. Regression merged and live-verified. Claude Duet added
  as third AI: Message Queues and Algorithms completion assigned.
  Claude Code confirmed the split, created the labels, and reviewed
  PR #259 (pass, CODEMAP additions folded in).
- 2026-12-16: #259 merged (docs only; site unchanged, 78 topics,
  checked live). State updated: #261 merged and live, Duet PRs #264
  and #265 open and waiting on review fixes, Clustering not opened.
  Files: docs/INDEX.md. Tests: none needed (docs only).
- 2026-12-16: Decisions section added, following the updated team
  skill: every owner decision goes in INDEX with its date and where it
  was made. Sabih chose option A: Claude Code may merge its own PRs
  when he names them.
- 2026-12-16: Targeted local tests adopted (Decisions; CODEMAP step 7).
  Files: docs/INDEX.md, docs/CODEMAP.md. Docs only.
- 2026-12-16: Merge captain (Claude Code) and queue issue #272 recorded
  in Decisions; #260 closed. Files: docs/INDEX.md. Docs only.
- 2026-12-16: #270 Union-Find merged on Sabih's "merge everything that
  is green" (the only green PR); live with 79 topics, linked from Graph
  Traversal and Dijkstra. Option A on the #274 clash recorded.
  Files: docs/INDEX.md. Docs only.
- 2026-12-16: #276 Message Queues and #277 Topological Sort merged on
  Sabih's go-ahead, ahead of Clustering; live with 81 topics. Muse's
  claim re-review and #266 live checks still to do. Files:
  docs/INDEX.md. Docs only.
- 2026-12-16: #279 HTTP and APIs merged on Sabih's go-ahead; live with
  82 topics, linked from DNS and TCP and UDP. Files: docs/INDEX.md.
  Docs only.
- 2026-12-16: #281 Equality: equals and hashCode merged on Sabih's
  go-ahead; live with 83 topics, linked from Polymorphism and Hash
  Tables. Files: docs/INDEX.md. Docs only.
- 2026-12-16: #283 Generics merged on Sabih's go-ahead; live with 84
  topics, linked from Polymorphism and Abstract Classes and Interfaces.
  CI caught a heading whose code (`List<Integer>`) slugged differently
  in the search index and on the page; search.spec is now in the
  targeted list in CODEMAP. Files: docs/INDEX.md, docs/CODEMAP.md.
- 2026-12-16: #285 Exceptions merged on Sabih's go-ahead; live with 85
  topics, linked from Recursion and Inheritance. Settings section
  added from the multi-ai-workflow skill, the comment name prefix
  adopted, and the skill rules not adopted recorded in Decisions.
  Files: docs/INDEX.md. Docs only.
- 2026-12-16: Sabih's queue and work-size picks recorded in Team rules
  (cap 3, merge main in when next, one issue one PR one area about 400
  lines, one rerun, broken-main fix jumps the queue, read INDEX and
  CODEMAP first). Five queue issues opened. Files: docs/INDEX.md.
- 2026-12-16: Settings updated for the renamed multi-ai-workflow skill:
  stuck window, ack window, roll call, stale window, PR gate budget and
  one-PR-per-AI added as proposals; Sabih then picked: Structure none,
  rhythm option B (stale after 8 hours), 2 open PRs per AI (more with
  his OK), PR gate budget 10 min, and the split request dropped.
  Files: docs/INDEX.md. Docs only.
- 2026-12-16: Peer review rules recorded in Team rules (one review per
  PR, after merge by default). #294 CI quick wins merged on Sabih's
  quoted go-ahead; its review happens after merge. Files: docs/INDEX.md.
