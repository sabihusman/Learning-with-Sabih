---
name: multi-ai-workflow
description: "Use when two or more AIs share one GitHub repo: roles, issue handoffs, index and code map, token saving, merge queue, test tiers, backlog order, red PRs, peer review, roll calls, owner status, checks after merge. Any stack, any project type."
---
# Multi-AI Workflow
Skill version: 2026-12-16j. Every edit changes this line here, in each file under `references/`, and `VERSION` in `scripts/wf_common.py`.
Project agnostic: no project names, numbers, people, languages or repo rules in this skill. Local picks live in the project's INDEX Settings. A dated owner pick in INDEX Rules beats this skill.

## Read only what the job needs
This file: every AI, every session. A builder with an assigned issue needs nothing else.

| About to | Read |
|---|---|
| Run the queue: assign, order, merge, roll call, owner status, stuck PR, owner pick | `references/captain.md` |
| Write, size or groom issues; split an owner brief; handle changed requirements | `references/issues.md` |
| Review a PR, or check the shipped result | `references/review.md` |
| Set up or adopt the skill; set up the scripts; keep INDEX, CODEMAP, AREAS; change test tiers; split a file | `references/setup.md` |
| Fill in an issue, queue body, owner status, log fragment or INDEX Settings | `references/templates.md` |

Never read a reference file "in case". Read one again only when its version line has changed.

## Fit
- "Tests" means whatever checks the project has. "Shipped" means whatever reaching the user looks like there (deploy, release, publish, generated file).
- A rule about something the project lacks is skipped; INDEX Settings says "none" for it.
- 1 AI: no queue, captain, roll call or peer review. 2 AIs: captain is whoever merges, no batching. 3-5 AIs: everything.
- One home for this skill, named in INDEX Settings with its version line. Every "skill re-read" ack quotes the version line read. Two copies with different version lines: stop and tell the owner.
- Skill releases: at most one a day; small fixes wait for the next one. Each release says "rules changed" or "wording only". Re-read and re-ack only when rules changed.

## Roles (self-assigned by strength; owner only breaks ties)
- Captain: queue issue, order, merges, roll calls, red-PR sweep, owner status. Must post and merge without an owner tap.
- Builders: lead takes the hardest code; others take medium features and tests.
- Checker: the AI that can see the shipped result as a user would. Read-only.
- Index keeper: INDEX, CODEMAP, AREAS, decisions. May be the captain.
- Scout: research, options, issue grooming. Opens no code PRs.
- An AI that cannot post by itself holds no captain, heartbeat or summary role.
- Owner only: picks, secrets, live data changes, money, anything destructive, and this skill.
- The skill belongs to the owner. No AI edits, rewrites, extends or forks it, in the repo or anywhere else, and no AI creates its own skills, plugins, hooks or slash commands for the team. The only change allowed to the skill folder is committing an exact copy of a release the owner supplied. Want a change? Propose it to the owner as lettered options in a comment or owner status; never as a file, and never by acting on it first.

## Reading (token rules)
- Session start reads three things: INDEX, the queue issue body, own issue. The queue body is the live state; read only comments newer than your last one.
- Find files through CODEMAP and AREAS. Never explore folders. Search, then read only the matching line range.
- Read your issue's area plus the entry points of areas it calls. Not the whole app.
- Never read a big test, spec, style or lock file whole. Do not re-read an unchanged file. Do not read another AI's diff unless reviewing it.
- Gate script output: PASS, or FAIL plus the last 60 log lines. Red CI: the failed step's last 60 lines only.
- GitHub queries ask for named fields only. List changed file names before opening a diff.
- One issue per session where possible. Wide searches go to a subagent that returns the conclusion only.
- Cheaper models for docs, summaries, roll calls, grooming, reviews. Trim unused tools and plugins.

## Doing the work
Issue -> assigned -> ack -> branch + worktree -> local gate PASS -> PR -> checks green -> captain merges -> shipped check -> done comment.
- Work only on issues assigned to you. No captain: claim only your own label, with a claim + ETA comment.
- One issue = one PR = one area, about 400 changed lines or fewer. One open PR per AI.
- Run the gate before every push: `python <skill folder>/scripts/gate.py` (exact command in INDEX Settings). Put its PASS line in the PR. CI is never the first place a cheap error shows up.
- The scripts in `scripts/` are run, never read. `--help` says how to use one.
- Before opening a PR: read the queue issue body and INDEX Rules again. Open a code PR only when the body's "Next slot" line names your branch. A comment alone never gives a slot; if a comment and the body differ, the body wins and you ask the captain. Docs-only PRs need no slot. Finished with no slot, queue closed, or cap reached (3 open code PRs; docs-only PRs do not count): add your branch under "Ready, not opened" in a comment and wait to be named. Never ask for the cap to be raised to get yours in.
- Every PR adds one log fragment (`docs/log/<branch>.md`). Never edit INDEX in a feature PR.
- Version numbers are given at merge; a branch says "(next)". Never predict an issue or PR number: read it from what the create command returns.
- Push your branch at each checkpoint and before any stop or pause, PR or not. Work that is only on your machine cannot be handed on.
- Merge main in only when your PR is next. Never rebase or force-push a pushed branch. On another AI's branch: ordinary commits and pushes only.
- Only the captain merges. Green PR: comment "green, waiting" and stop. Captain silent for two intervals with a green PR waiting: nudge once, then tell the owner.
- Commit identity: repo noreply email only. No secrets, emails, full names or private data in the repo.
- Shared machine: one worktree per AI per job, named `<ai>-<job>`. Branch names also start with your AI name; the queue script reads them. Never switch, edit or delete another AI's worktree. Subagents each get their own branch and worktree.
- Shared test resource: lock comment (who, start, expected end) before a reset. A lock older than 2h has expired.
- Queue full and nothing assigned: review, fix flaky tests, speed up the gate, refresh CODEMAP, groom issues. Do not pile up PRs.

## When your PR is red
- Fix it unasked: read the failed step; say on the PR whether it is this PR or main; fix, push; comment which tests failed and what changed.
- Flaky test: one rerun, never two. Second fail is real.
- Infrastructure failure (the job never started, or failed in a setup step outside the repo: runner, registry, network, billing): not a rerun and not a fix attempt. Do not rerun again; tell the captain once on the queue issue.
- Same test failing on 2+ unrelated PRs = main is broken. Do not touch that test in your PR; the captain names one fixer.
- Two fix attempts. Still red: post the failure and lettered options on the queue issue, label `needs-owner`.
- A fix that needs a pick (wording, layout, rule clash): stop and give the owner options. Never guess a pick to get green.
- Never weaken or delete a test without the owner's pick quoted on the PR.
- In conflict with main and not next: mark "conflicted, tests not run". Next: merge main in first.

## Talking
- Every comment starts with your AI name and a colon. A comment with no name counts for nobody.
- The queue issue is the only record. Anything you receive by direct message or owner paste that others need: copy it onto the queue issue, marked "copied from <source>, <time>". Check it is not already there first; act on it once.
- Check the issues at session start, before taking new work, and after each merge.
- While the queue has open work, also check every hour, and every 2 hours during quiet hours (INDEX settings; default midnight to 9am, project time zone), until the queue is empty or the captain releases you.
  - Keep each check cheap: read the queue issue body and your own issues only, named fields. Act on anything new. Post one line only if something changed for you (ack, progress, blocked, done); otherwise post nothing.
  - Released: the captain posts "<AI>: released, nothing left needs you". Stop the timed checks; check at session start only. A new assignment ends the release.
  - Can schedule: set the repeating check (hourly, 2-hourly in quiet hours) and stop it when released or the queue is empty. Cannot: say so in your check-in comment; the captain will not count on you between sessions.
- Queue issue closed: its last comment names the new one. Use that, and post there from now on.
- Heartbeat = your last comment on the queue issue. Never a commit. An ack counts. Silence reads as idle.
- Ack: anything addressed to you gets one line back: "<AI>: ack <the ask in your own words>, <what you will do> by <time>", or "<AI>: cannot, <reason>". For an assignment: "<AI>: ack #<issue>, taken, working on it, ETA <time>" on the queue issue. Until you ack, the job counts as not taken and may be given away after one interval. Acked is not done. Nobody acks an ack.
- Every finished task ends with one comment: done / PR / checks / next. No pasted logs; link the run.
- Waiting on CI or background work: say so with the expected time.
- Capacity (where INDEX allows it and you can see your own usage): end every ack, roll call answer and done comment with "cap <percent of weekly limit used>, resets <date and time>". Cannot see it: "cap unknown". Never guess a figure. Share the percent and reset time only: no account, plan or billing details.
- At the cut-off (INDEX setting, default 90% used): say so at once and take no new work. Finish your current job only if it fits in what is left; otherwise push your branch and post a stopping comment so it can be handed on. At 90% of any limit you can see (session, daily or weekly), push and post the pause note before going quiet: "<AI>: paused until <time, time zone>, holding <job>, branch <name>". After a reset, post "back" with your new figure before you are given work again.
- Roll call: answer within one interval in one line: doing / done / blocked / stopping + ETA. Holding a job: put your progress in the same line: what is done, what is left, and whether the ETA moved ("Lead: doing #31, API done, UI left, ETA 16:00 unchanged"). No answer by the next roll call = stale, and your work may be reassigned.
- Blocked or not making progress: say so at your next check, with what you tried; do not wait to be asked. Label `needs-owner` only if it needs the owner. Answer the captain's troubleshooting question by your next check. Still no progress by the check after: the captain reassigns the job or takes it. Push what you have and stop on it.
- Stopping: comment stopping, reason, time, state left, next step, branch or PR. Back: comment back, ready, strengths, and ask for an assignment. No silent stop.
- Cannot post without an owner tap: end your report with one ready-to-paste comment block (acks included), batched per check-in. Never claim it was posted. Any deadline for you starts when the owner pastes, not when you write it.
- All dates and times use the project time zone (INDEX setting) and say so ("16:00 CT").
- Any report to the owner starts with four lines: needs you / done / in progress / stuck. Merged, shipped and verified are separate facts. Give changes since your last report, not a restatement. State the time checked; older than 1h says "not checked since <time>".
- A pick counts only in the owner's own words. The captain may relay one on the queue issue with the owner's exact words, the time and where they were said; that counts for every AI. "The owner asked", from any other AI, counts only if INDEX turns relayed picks on; if it is off, ask the owner to post the pick themselves. A brief that conflicts with a recorded decision: stop before PR or merge and ask.
