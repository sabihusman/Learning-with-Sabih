# Learn with Sabih: index

Read this first, every session. Short state only. Detail lives in the files
this page points to. Do not copy that detail here.

Code map: [CODEMAP.md](CODEMAP.md)

## State (2027-01-02 03:41 America/Chicago)

- Live: learnwithsabih.com, 95 topics. Tier 2 done; Tier 3 done so far:
  ML trio (Regression, Trees, Clustering), Algorithms
  completion, Message Queues, HTTP and APIs, Circuit Breaker, Idempotency, Rate Limiting,
  Minimum Spanning Trees, A* Search, Consensus, TLS in Action,
  Write-Ahead Log, Git: Commits and Branches,
  OOP completion.
- In flight and the order: pinned queue issue #272. Owner status:
  pinned issue #304.
- Source audit of all 91 topics: done (#346). No topic failed; every fix is
  live. Report: `docs/audit/2026-12-source-audit.md`.
- Audit of the live site (2026-12-25): the seven display bugs are fixed
  (#398), and so are the figure text, code boxes and titles found after it
  (#401, #404). Page speed is fixed on the server (2027-01-01). Assessment
  answer lengths are fixed in all 54 topics that needed it (#406; #407,
  #409 to #413). The main accessibility problems are fixed (#415; #416,
  #417, #420): text contrast, a main-content marker, scrolling by
  keyboard, and the faded words in the two 3D figures. Their label font
  now comes from our own site (#418; #419), and both figures fit a phone
  screen with no word on another as they load (#422; #423). The remaining
  audit findings wait for Sabih's pick.
- iOS app for TestFlight: #381, `ios/` on branch `claude-code-ios-app`,
  built by a separate Claude Code session on Sabih's Mac.
- The site is at its cap of 95 topics (Sabih, 2026-12-22, quoted: "halt
  new topics after 95."). No new topics: Data and Compression stays
  parked with no slot left. The Git topic took the place of the old
  parked item "Software practice".
- History before this date: `docs/log/archive/index-2026-12-16.md`.

## Settings

Filled in from the multi-ai-workflow skill's section 13 template with
Learn's actual picks. "none" means Learn does not have it.

- Team: Claude Code = captain, lead builder, code reviewer, index
  keeper (as merger); Muse = checker (live site in a browser), claim
  reviewer, builder (Clustering); Claude Duet = builder (Circuit
  Breaker #303); Codex (ChatGPT's coding agent, added by Sabih
  2026-12-16) = builder, cannot post issue comments by itself, so it
  ends each report with a paste block for Sabih. Captain: Claude Code.
  Checker: Muse.
- Paths: INDEX `docs/INDEX.md` | CODEMAP `docs/CODEMAP.md` (kept by
  hand) | AREAS `docs/AREAS.md` | log none (the update log below) |
  gate: `npm run gate` (`scripts/gate.mjs`: validate, build, eslint,
  then the targeted Playwright specs; CODEMAP step 7).
- Queue: engine captain (issue #272) | cap "3 open code PRs; test-only count; docs-only do not"; slot
  timeout 2h (Sabih, 2026-12-17 CT)
  (Sabih, 2026-12-16 CT; new PRs only, none opens while the count is
  at the cap) |
  batch none | cross-check: one peer review per PR, after merge by
  default, before merge for hot files, more than one area, or over the
  size rule (Sabih, 2026-12-16) | open PRs per AI: 2, more only with
  Sabih's OK (Sabih, 2026-12-16).
- Tests: T0 local before push: validate, build, eslint, targeted specs
  | T1 PR gate: CI build, lint, link-check and test on every PR,
  plus SonarCloud, which must pass before a merge (Sabih, 2026-12-21,
  quoted: "sonarcloud must pass"); test runs the changed areas' specs plus the shared
  specs, or the full suite for hot or uncovered files (Tier B, #323) | T2 nightly full suite at 08:00 UTC and by hand
  before a release (`e2e-nightly.yml`, #294) |
  budget 10 min (Sabih, 2026-12-16; the CI test job takes about 5 to
  6 min) | after a merge no tests run on main (deploy
  only) | targets: 375 px and 800 px, checked by
  Playwright screenshots and the phone cases in `sources.spec` |
  shared resources none (each local run uses its own port and config
  file).
- CI runners: none. Every job runs on GitHub's machines. The repo is
  public, and under the skill's runner rule (references/runner.md) a
  public repo never uses a self-hosted runner. No repo variables set.
- Skill: home `.claude/skills/multi-ai-workflow/` in this repo; version
  line "Skill version: 2026-12-21a" (SKILL.md, the references and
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
- Structure: none (Sabih in chat, 2026-12-16). Muse relayed "A, light
  form" the same day; Sabih chose to mix (2C), so this line is held
  until he says which part stands. No split starts meanwhile.
- Rhythm (Sabih, 2026-12-16, option B; the check-in interval is now
  the hourly one in Skill above): check-in at Claude Code's session
  start and after each merge; ack window one check-in interval; roll call at each
  captain check-in, never repeated unanswered; stale after 8 hours with
  no comment on #272 (Muse relayed 24 hours; held for Sabih's 2C
  answer); stuck after one captain check-in; summary one a day on
  #272; time zone America/Chicago.
- Owner: owner status on pinned issue #304 (`owner_status_issue` in
  `docs/workflow.json`, skill 2026-12-16i). Skill home and relayed
  picks are settled above. Proposed and pending Sabih's pick: how he is
  reached. Posts through his own account send him no notification, so
  the captain also gives the status in its chat report and sends a
  push notification only for events that need him.

## Team rules

- Four AIs: Muse, Claude Code, Claude Duet and Codex. Hand off through
  GitHub issues and PRs. Labels: `for-muse`, `for-claude`, `for-duet`,
  `for-codex`,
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
- Cap (Sabih, 2026-12-16 21:52 CT, restated 2026-12-17 12:19 CT with
  skill 2026-12-17b, quoted): "Cap stays at 3 code PRs.
  Never raise it to speed things up. Reason: CI, conflicts and captain
  review are the bottleneck."
- Cap (Sabih, 2026-12-17 20:28 CT, quoted): "Cap stays at 3 code PRs;
  never raise it for speed."
- Issues (Sabih, 2026-12-17 20:28 CT, quoted): "Issue bodies must stand
  alone; thin issues are returned, not assigned."
- Next slot (Sabih, 2026-12-17 00:41 CT, skill 2026-12-16j): the queue
  body has a "Next slot:" line above "Ready, not opened". A free slot
  goes to one named branch that is ready now (pushed, gate PASS),
  normally the first under "Ready, not opened". The captain writes
  "Next slot: <branch> (<AI>)" in the body first, then posts a comment
  quoting that line word for word. Never reserve a slot for work that
  has not started, and never on a condition. To change a slot, edit
  the body first, then comment "Changed: <new line>". Clear the entry
  once that PR is open. The captain runs queue_state.py at each
  check-in; it flags stale slot entries and suggests the next one.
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
- 2026-12-16, chat with Claude Code: merge #295 and #300 (1A, done);
  AGENTS.md is brought in line with these rules (4A); Idempotency and
  Rate Limiting wait for Muse's Clustering until a deadline (3C, the
  deadline pending Sabih's pick).
- 2026-12-16, chat with Claude Code (option A): targeted tests. Before
  pushing, each AI runs only the specs the PR could break (see CODEMAP,
  step 7), not the full suite. CI's full run on every PR stays the
  merge gate. CI itself is unchanged.
- 2026-12-16, chat with Claude Code (option A): Claude Code may merge
  its own PRs when Sabih names the PR in his go-ahead. This replaces
  "the non-author merges" for Claude Code's PRs. Cross-review and the
  post-merge live check by another AI still apply.
- 2026-12-22, chat with Claude Code, quoted: "halt new topics after 95."
  With 91 live, at most 4 more.
- 2026-12-22, chat with Claude Code ("YES"): audit all 91 topics claim by
  claim against their cited sources (#346) before any new topic.
- 2026-12-22, chat with Claude Code ("YES" to option A on each point):
  peer review stays after merge by default, as in Settings, also while
  the merge go-ahead is "all"; log fragments stay optional and unused;
  the `gate.py` print crash on Windows waits for Sabih's next skill
  release, and until then AIs set `PYTHONIOENCODING=utf-8`.

## Where detail lives

- [CODEMAP.md](CODEMAP.md): where code and content live, how to add a topic.
- [../HANDOFF.md](../HANDOFF.md): handover notes.
- [../TECH-SPEC.md](../TECH-SPEC.md): technical spec.
- [../INFRA-NOTES.md](../INFRA-NOTES.md): hosting and deploy notes.
- [../AUDIT-REPORT.md](../AUDIT-REPORT.md) and
  [../AUDIT-NOTES.md](../AUDIT-NOTES.md): curriculum audit behind Tier 3.

## Update log

- Earlier entries: `docs/log/archive/index-2026-12-16.md`.
- 2026-12-16: INDEX archived (over 150 lines); Settings gained the Owner line (proposals pending Sabih's pick); Sabih's picks 1A, 3C and 4A recorded; AGENTS.md brought in line. Files: docs/INDEX.md, docs/log/archive/index-2026-12-16.md, AGENTS.md.
- 2026-12-16 CT: #306 and #309 merged: the team skill lives in the repo at `.claude/skills/multi-ai-workflow/`, now version 2026-12-16i, with `docs/workflow.json`; Settings record Sabih's merge go-ahead "all", relayed picks off, and times in CT. Files: the skill folder, docs/workflow.json, docs/INDEX.md, AGENTS.md. Tests: CI green.
- 2026-12-16 CT: #310 Clustering (k-means) merged on Sabih's go-ahead (Muse built it, Claude Code reviewed it before merge); live with 86 topics, linked from Finding Similar Rows and Trees and Ensembles; curl 200 on all three pages. Tests: CI full suite green.
- 2026-12-16 CT: #308 gate selection test (Codex, for #307) merged on Sabih's go-ahead. Files: e2e/gate-selection-logic.spec.ts. Tests: CI green; Claude Code reviews after merge.
- 2026-12-17 CT: #311 and #312 merged: skill 2026-12-16j (cap of 3 code PRs; Next slot rule). Files: the skill folder, docs/INDEX.md, docs/workflow.json.
- 2026-12-17 CT: #313 Circuit Breaker merged on Sabih's go-ahead (Claude Duet built it, Claude Code reviewed it before merge, twice); live with 87 topics, linked from Load Balancing and Percentiles and Tail Latency; StepSlider and useTickSim are now shared with Message Queues. Curl 200 on all four pages. Tests: CI full suite green.
- 2026-12-17 CT: #316 merged: skill 2026-12-17c (slot timeout 2h; thin issues returned). Playwright browser installed on this computer on Sabih's word. #314 merged.
- 2026-12-17 CT: #317 Idempotency merged on Sabih's go-ahead (Claude Duet built it, Claude Code reviewed it before merge at 843753e); live with 88 topics, linked from Circuit Breaker, HTTP and APIs and Message Queues; curl 200 on all four pages. Tests: CI full suite green. #274 closed as superseded by #305 (Sabih).
- 2026-12-18 CT: #319 Rate Limiting merged on Sabih's go-ahead (Codex built it for #302, Claude Code reviewed it before merge at 7d320bb); live with 89 topics, linked from HTTP and APIs and Load Balancing; curl 200 on all three pages. Tests: CI full suite green.
- 2026-12-18 CT: #321 merged (11:46 CT, for #320): the embeddings click test waits for the scene's first frame instead of a fixed sleep. Muse reviewed it before merge.
- 2026-12-18 CT: #325 merged (15:56 CT): skill 2026-12-18a (rules changed: self-hosted CI runner; adds references/runner.md). Settings: CI runners none (public repo).
- 2026-12-18 CT: #323 merged (15:57 CT, for #292): Tier B PR gate. The e2e PR check runs only the changed areas' specs plus the shared specs, picked by `scripts/gate.mjs --ci`; hot files or uncovered files run the full suite; nightly unchanged. Codex asked for changes, fixed; Muse reviewed it before merge at cb9eaa3. First one-topic PR (#326) ran 7 spec files, 128 tests in 50s.
- 2026-12-18 CT: #326 merged (16:27 CT, for #324): Message Queues article links to Rate Limiting (gap found by Muse's #266 live check); live.
- 2026-12-20 CT: #329 merged (01:21 CT, for #328, posted by Muse, queued on Sabih's word): Union-Find now says the five finds take 5 hops with union by rank (11 in total counting the unions); Idempotency and HTTP and APIs link to Circuit Breaker. Muse reviewed it before merge at bb88486; live, curl 200 on all three pages.
- 2026-12-20 CT: #332 merged (20:38 CT, for #331, Sabih's pick): Idempotency and Rate Limiting now link each other in-article (429 refusal versus a timed-out request). Live on both pages.
- 2026-12-21 CT: #334 closed: Codex's phone-width check (375 and 800 px) passed on six topic pages.
- 2026-12-21 CT: #337 merged (16:42 CT, Sabih in chat: "merge #337, then start #335 and #336"): skill 2026-12-21a (rules changed: 1h ready rule, 5-minute follow-up check, PRD file updates, roll call answers only on change).
- 2026-12-21 CT: #338 Minimum Spanning Trees merged (19:00 CT, for #335, Sabih in chat: "yes, merge #338 when green and reviewed"; Claude Code built it, Codex asked for changes at 4071fcb, then passed it before merge at c0d687a); live with 90 topics, linked from Dijkstra and Union-Find; curl 200 on all three pages. Tests: CI full suite green. Muse's live check on #266 passed at desktop width.
- 2026-12-21 CT: #339 A* Search merged (21:52 CT, for #336, Sabih in chat: "merge #340 now, and #339 when green and confirmed"; Claude Code built it, Codex asked for changes at 8def7f8 (optimality needs a consistent guess when nodes are never reopened), then passed it at 7febc37 and 27aad53); live with 91 topics, linked both ways with Dijkstra; figure checked live at 375 px. Tests: CI full suite and SonarCloud green. Muse's desktop check on #266 passed.
- 2026-12-21 CT: #342 merged (22:12 CT, for #341, Sabih's phone screenshot; Sabih in chat: "sure"): below 768 px the Contents tab is 26 px wide, so it no longer covers the article text. New phone test in e2e/drawer.spec.ts. Tests: CI and SonarCloud green. Muse's review after merge passed.
- 2026-12-21 CT: #343 merged (INDEX after #339 and #342); Muse's review after merge passed.
- 2026-12-21 CT: #345 merged (22:31 CT, for #344, Sabih's phone report; Sabih in chat: "sure"): a topic's assessment keeps its place when you leave and come back, has a Start over link, and always shows that topic's own questions. Checked live at 402 px. Tests: CI and SonarCloud green. Codex reviews after merge.
- 2026-12-22 CT: source audit #346 confirmed by Sabih ("YES") before any new topic: 91 topics in 8 batches (Claude Code 1 to 3 and 6 to 8, Muse 4 and 5). First pass: 6 pass, 85 pass with fixes, 0 fail; 1,193 rows checked, 58 wrong, 60 unsupported, 68 more unchecked.
- 2026-12-22 CT: wording fixes merged with Sabih's go-ahead for each: #352 (Systems, 13:30 CT), #351 (AI and ML, 13:31 CT), #355 (Databases) and #356 (Algorithms, both 14:17 CT), #358 (OOP, 16:49 CT). Muse's reviews passed.
- 2026-12-22 CT: Sabih's pick (14:49 CT, "yes"): up to 8 sources per topic, and links to official documentation allowed; accepted cost: links may break and need fixing. #360 (17:15 CT) made both possible.
- 2026-12-22 CT: missing citations added: #362 (OOP) and #364 (Systems, both 18:55 CT), #366 (AI and ML, 20:27 CT), #368 (Databases) and #370 (Algorithms, both 21:20 CT).
- 2026-12-22 to 24 CT: a 1 in 5 recheck found more, so Sabih said yes to rechecking all of Algorithms, Databases and OOP. Fixes: #372 (Dec 22, 22:44 CT), #374 (Dec 22, 23:03 CT), #376 (Algorithms, Dec 23, 07:46 CT), #378 (Databases, Dec 23, 12:06 CT), #380 (OOP, Dec 24, 00:04 CT). Live text checked by curl after each. #380 was merged from Sabih's account, not by the captain, before Muse's review; Muse reviewed it after merge, Dec 24: pass.
- 2026-12-24 CT: #382 merged (10:18 CT, Sabih in chat: "sure"): the source audit report and INDEX update; #346 closed. Muse reviewed it before merge at e553a7c.
- 2026-12-24 CT: #383 Consensus merged (15:39 CT, for #348, Sabih in chat: "sure"; Claude Code built it, Muse asked for SonarCloud green and a link for one source at 83ea840, then passed it before merge at ca70b03); live with 92 topics, linked both ways with Replication and CAP Theorem; all three runs, the links and the page width checked live at 375 and 1280 px. Tests: CI full suite and SonarCloud green.
- 2026-12-24 CT: Sabih's pick (14:40 CT, quoted: "yes, queue TLS in Action, Write-Ahead Log and Git"): the last three topics, #384 to #386, in that order.
- 2026-12-24 CT: #387 merged (18:24 CT, Sabih in chat: "yes, merge #387 and #388 once Muse passes them"): INDEX after Consensus. Muse reviewed it before merge at 20ecd23 and asked where "Software practice" went; the State section now says.
- 2026-12-24 CT: #388 TLS in Action merged (18:24 CT, for #384, same go-ahead; Claude Code built it, Muse passed it before merge at a4efb3b); live with 93 topics, linked both ways with Encryption and Public Keys and HTTP and APIs; all five runs, the links and the page width checked live at 375 and 1280 px. Tests: CI full suite and SonarCloud green.
- 2026-12-24 CT: #389 merged (22:51 CT, Sabih in chat: "sure"): INDEX after TLS in Action. Muse reviewed it before merge at 2564717, no notes.
- 2026-12-24 CT: #390 Write-Ahead Log merged (22:56 CT, for #385, same go-ahead; Claude Code built it, Muse passed it before merge at 8f7f8fb); live with 94 topics, linked both ways with Atomicity, Concurrency, Isolation Levels and Replication; all three modes, five crashes, the links and the page width checked live at 375 and 1280 px. Tests: CI full suite and SonarCloud green.
- 2026-12-24 CT: #392 merged (23:02 CT, for #391, Sabih in chat: "yes, merge #392 once Muse passes it"): the last note in the Consensus figure, and a disabled Step button that stayed solid black in every figure. Both came from Muse's live check. Muse passed it before merge at 58d9b61; checked live at 375 and 1280 px.
- 2026-12-24 CT: #393 Git: Commits and Branches merged (23:21 CT, for #386, Sabih in chat: "yes, merge #393 once Muse passes it"; Claude Code built it, Muse passed it before merge at 7b344ff); live with 95 topics, the cap; linked both ways with Graph Traversal and Topological Sort; all four runs, the links and the page width checked live at 375 and 1280 px. Tests: CI full suite and SonarCloud green.
- 2026-12-25 CT: #394 merged (00:40 CT, Sabih in chat: "yes, merge #394 once Muse passes it and build the cleanup PR"): INDEX after the Git topic. Muse passed it before merge at ce15325.
- 2026-12-25 CT: #396 merged (00:40 CT, for #395, Sabih in chat: "yes, merge #396 once Muse passes it"): tests for how the primary button looks, and one corrected comment. Muse passed it before merge at 22f0c7b.
- 2026-12-25 CT: #398 merged (20:51 CT, for #397, Sabih in chat: "yes, merge #398 once Muse passes it"; Claude Code built it, Muse passed it before merge at 9d1ebe0): seven display bugs from the audit of the live site, with 10 tests. All 95 topics checked live at 320, 375 and 1280 px. Tests: CI and SonarCloud green.
- 2026-12-25 CT: #399 merged (21:18 CT, Sabih in chat: "yes, merge #399 once Muse passes it and build the fix PR"): INDEX after the display fixes. Muse passed it before merge at d490e2f.
- 2026-12-25 CT: #401 merged (22:13 CT, for #400, Sabih in chat: "yes, merge #401 once Muse passes it"; Claude Code built it, Muse passed it before merge at 9fa3ed8): a figure's own text and code styles win over the article's, on 37 pages, with a test that goes through all 95. One Sorting test may take 90 seconds (Sabih in chat: "yes, raise the Sorting test limit to 90 seconds"). Checked live at 320, 375 and 1280 px. Tests: CI and SonarCloud green.
- 2026-12-25 CT: #402 merged (23:35 CT, Sabih in chat: "yes, merge #402 once Muse passes it and build the small PR"): INDEX after the figure text fix. Muse passed it before merge at 94923b5.
- 2026-12-26 CT: #404 merged (01:02 CT, for #403, Sabih in chat: "yes, merge #404 once Muse passes it"; Claude Code built it, Muse passed it before merge at 8f72dc2): figure titles at 18 px on all 95 pages, one TLS in Action sentence at 13 px, and Positional Encoding labels on their own line. Checked live at 320, 375 and 1280 px. Tests: CI and SonarCloud green.
- 2026-12-26 CT: #405 merged (05:05 CT, Sabih in chat: "yes, merge #405 now"): INDEX after the figure titles. Muse passed it before merge at 841a74f.
- 2027-01-01 CT: server change, no PR (14:46 CT, Sabih in chat: "yes, apply the page speed change"): scripts, styles and data files are now compressed, and browsers keep scripts and styles between visits. Most first visits to a topic went from about 675 KB to about 200 to 220 KB. All 95 topics checked live (#266).
- 2027-01-01 CT: #407 merged (15:19 CT, for #406, Sabih in chat: "yes, merge #407 once Muse passes it"; Claude Code built it, Muse passed it before merge at 595ea0e): in five topics the right assessment answer is no longer the longest every time, and a test checks option lengths in all 95 topics. Checked live at 375 and 1280 px. Tests: CI and SonarCloud green.
- 2027-01-01 CT: #408 merged (16:13 CT, Sabih in chat: "yes, merge #408 once Muse passes it and build batch 2"): INDEX after the first assessment batch. Muse passed it before merge at 6937410.
- 2027-01-01 CT: #409 merged (17:10 CT, for #406, Sabih in chat: "yes, merge #409 now and start batch 3"; Claude Code built it, Muse passed it before merge at 61c8d05): assessment answer lengths, batch 2, ten topics. Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #410 merged (18:25 CT, for #406, Sabih in chat: "yes, merge #410 once Muse passes it and build batch 4"; Claude Code built it, Muse passed it before merge at 7570ba6): assessment answer lengths, batch 3, ten topics. Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #411 merged (19:17 CT, for #406, Sabih in chat: "yes, merge #411 once Muse passes it and build batch 5"; Claude Code built it, Muse passed it before merge at 2abc177): assessment answer lengths, batch 4, ten topics. Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #412 merged (20:16 CT, for #406, Sabih in chat: "yes, merge #412 once Muse passes it and build batch 6"; Claude Code built it, Muse passed it before merge at 45cb1ac): assessment answer lengths, batch 5, ten topics. Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #413 merged (21:21 CT, for #406, Sabih in chat: "yes, merge #413 once Muse passes it and write the index update"; Claude Code built it, Muse passed it before merge at 6e5cfd7): assessment answer lengths, batch 6, the last nine topics. The length rule in the test now covers all 95 topics with no exceptions. Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #414 merged (22:44 CT, Sabih in chat: "yes, merge #414 once Muse passes it and start the accessibility fixes"): INDEX after the last assessment batch. Muse passed it before merge at 8917347.
- 2027-01-01 CT: #416 merged (22:50 CT, for #415, Sabih in chat: "yes, merge #416 once Muse passes it"; Claude Code built it, Muse passed it before merge at 3ada9cc): page text has a contrast of at least 4.5:1 on every topic page. Words drawn inside the 3D figures were not covered (fixed in #420). Checked live at 375 and 1280 px (#266). Tests: CI and SonarCloud green.
- 2027-01-01 CT: #417 merged (23:19 CT, for #415, Sabih in chat: "yes, merge #417 once Muse passes it and build the font fix"; Claude Code built it, Muse passed it before merge at 42e6f7d): each topic page has one main-content marker, and boxes that scroll can be reached and scrolled by keyboard. The quicksort test may also take 90 seconds (Sabih in chat: "yes, raise the Sorting test limit to 90 seconds"). Checked live at 375 and 1280 px (#266); not checked in Safari, Firefox or a screen reader. Tests: CI and SonarCloud green.
- 2027-01-01 CT: #419 merged (23:52 CT, for #418, Sabih in chat: "yes, merge the font fix once Muse passes it"; Claude Code built it, Muse passed it before merge at 214ce41): the two 3D figures load their label font from our own site, not an outside server. Checked live with outside servers blocked (#266). Tests: CI and SonarCloud green.
- 2027-01-02 CT: #420 merged (01:36 CT, for #415, Sabih in chat: "yes, merge #420 now and write the index update"; Claude Code built it, Muse passed it before merge at 6db27fa): words in the Attention and Embeddings 3D figures are drawn solid, so the faded ones have enough contrast. Checked live at 375 and 1100 px (#266). Still open: some labels overlap in Embeddings, and the Attention figure runs off both sides at 375 px. Tests: CI and SonarCloud green.
- 2027-01-02 CT: #421 merged (03:36 CT, docs only, Sabih in chat: "yes, merge #421 once Muse passes it and fix both figures"; Claude Code wrote it, Muse passed it before merge at 71188ec): this index, brought up to date after the accessibility fixes (#415). Tests: CI and SonarCloud green.
- 2027-01-02 CT: #423 merged (03:39 CT, for #422, Sabih in chat, asked whether to merge #423 once Muse passes it and all checks are green: "yes"; Claude Code built it, Muse passed it before merge at 0bdcb85): the Attention and Embeddings 3D figures fit a phone screen, and no word sits on another as a figure loads or after a pick. This fixes both problems left open in the #420 line. Checked live at 320, 375, 768 and 1280 px (#266). Limit: a reader can still turn a figure until words meet. Not checked on a real phone, Safari or Firefox. Tests: CI and SonarCloud green.
