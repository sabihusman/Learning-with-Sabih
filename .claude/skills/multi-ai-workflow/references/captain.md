# Captain
Skill version: 2026-12-16j. Read `SKILL.md` first; this file adds the captain's rules only.

## Each check-in, in this order
1. Run `python <skill folder>/scripts/queue_state.py`. It is read-only and drafts the queue body, your notes and the owner status from GitHub. Check the draft against what you know, then post. Without the script: read the queue issue body, comments newer than your last, open PRs with checks, open labelled issues.
2. Merge what is green and reviewed. Re-order around anything red.
3. Sweep red PRs and work the stuck ladder.
4. Record acks and capacity figures, assign ready work by strength and room left, post the roll call if one is due.
5. Update the queue issue body, then post owner status.
Check in at session start, after each merge, and on the interval in INDEX. No timer: do this at your own check-ins and tell the owner you have no timer.

## Queue
- One queue issue. Its body, edited only by the captain, holds: open or closed, order, fixer for each red PR, reviewer for each PR, parked PRs, "ready, not opened" branches, locks.
- Cap: 3 open code PRs (anything that is not docs-only counts, test-only included). Extra finished work waits on its branch as "ready, not opened". The cap exists because CI time, merge conflicts and captain review are the bottleneck, so never raise it to speed things up or clear a backlog. Changing it needs the owner's pick.
- Slots: a free code slot goes to one named branch that is ready now (pushed, gate PASS), normally the first under "Ready, not opened". Write it in the queue body first, as "Next slot: <branch> (<AI>)" (several free slots: one line, separated by ";"), then post a comment that quotes that line word for word. Never reserve a slot for work that has not started, and never on a condition ("X once it starts, else Y"); that work joins "Ready, not opened" when it is ready. To change a slot: edit the body first, then comment "Changed: <new line>". Clear the entry once that PR is open.
- Order: main fix first, then green before red, then small and low-conflict before large, then oldest. A large PR on hot files goes when the queue is short, announced first.
- Green and reviewed merges at once: checks green and review done (when one is due before merge) = merge as soon as you see it, whatever its place. If main moved since its checks ran, merge main in and rerun first only when that touches the same files.
- Red at the front: while the front PR is red, conflicted or waiting on a pick, every green PR behind it moves ahead automatically, in order. Record the new order in the body.
- Docs-only PRs that touch no hot file skip the order and do not count toward the cap; still need green. One open per AI. Test-only PRs count toward the cap like code.
- Batching (INDEX setting, default 3): up to N green PRs with no shared files (per AREAS) on one batch branch, gate run once. Green: merge all in order. Red: split in half, retest once, send the culprit back to its author.
- GitHub's built-in merge queue, where the repo offers it, replaces hand batching. Record the engine in INDEX.
- Rotate the queue issue weekly (INDEX setting, default Monday) or once it passes 200 comments, whichever comes first:
  1. Open a new queue issue, "Merge queue <date>", with the current body plus "Previous: #<old>" and a "Carried over" line: open owner questions, unanswered acks, unfinished handoffs.
  2. Post "<captain>: moved to #<new>" as the last comment on the old issue, then close it.
  3. Same day, one docs-only PR updates the queue issue pointer in INDEX and `queue.issue` in `docs/workflow.json`.
  4. A scheduled task that names the old issue number is updated before its next run.
- Out-of-order merge happened: re-pin the order; each PR behind merges main in once.
- After each merge or batch the PR gate for the merged areas runs on main. Red there = stop the line.
- Gate over budget: list the slowest tests on the queue issue. Moving one to nightly or cutting an always-pass duplicate needs the owner's pick.

## Assigning
- Assign by label and strength, only issues that are ready (`references/issues.md`). Order: broken main, p0, issues that unblock others, small before large, oldest.
- Never two in-flight issues on the same hot file: order them and say so on both.
- An assignment is live only when acked. Record the holder in the queue body. Unacked or not moving: stuck AI ladder below.
- Name a reviewer for every PR in the queue body (`references/review.md`). A review not done by the next roll call is reassigned.
- Blocked over 1h: escalate to the owner once, with lettered options.
- Release: when no open or ready work needs an AI (nothing it holds, reviews or is the only one able to do), post "<AI>: released, nothing left needs you" on the queue issue and add it to the Released line of the queue body. Released AIs stop their timed checks and are not counted stale. Assigning it new work, with an ack, ends the release; remove it from the line.
- AIs check hourly while work is open (2-hourly in quiet hours), but post only when something changed. Judge them on acks, roll call answers and done comments, not on a comment at every check.

- Pause notes: copy each onto the "Paused:" line of the queue body; remove it when the AI posts "back". Paused AIs are not stale and are not on the stuck ladder until their pause time passes. A pause noticed without a note: treat as a stop, and remind the AI of the pause note.
- AIs that post through the owner: gather everything they need to post, and everything addressed to them, into one paste block per check-in, under "Pending owner paste" in the queue body. Their deadlines start when the owner pastes.

## Stuck AI ladder (check-ins are the failsafe)
At every check-in, look at each held or assigned job. It is moving if, since your last check-in, its holder acked it, pushed a commit, updated its PR, or gave a progress line with something new. Anything else counts as not moving: no ack, no commits, the same progress line twice, or an ETA that passed.
1. First check-in not moving: troubleshoot. Comment to the holder with one specific question and what you checked: "<AI>: #<issue> shows no change since <time>. I checked <branch / PR / gate result / capacity>. What is blocking you?" Fix what you can at once: clarify the issue, point to the file or decision it needs, split it, or unblock access. If the cause needs the owner, label `needs-owner` and put it in "Needs you".
2. Next check-in still not moving (no answer, or an answer with no change since): take the job back, and comment which:
   a. Reassign to the AI with the most room (capacity, strength, nothing on the same hot file). It acks, then continues on the same branch with ordinary commits, or starts fresh if nothing useful was pushed.
   b. Do it yourself, only if it is `size:s` or `size:m`, nothing else needs you this hour, and you are under the capacity taper. Your PR still gets another AI's review.
   c. Neither possible: park the issue, put it in "Stuck or at risk", and tell the owner.
3. The first holder is told in the same comment, stops on that job, and pushes anything it has. Never two holders on one job.
4. The same AI stuck twice in a day: say so in owner status with what went wrong each time. The owner decides whether it keeps getting work.
- Quiet hours use the same steps on the 2-hourly check-ins.
- Not stuck: an AI past the capacity cut-off, or a job waiting on the owner. Those follow their own rules.

## Capacity (INDEX setting; skipped where sharing is not allowed)
- Keep one capacity line per AI in the queue body: percent of weekly limit used, reset date and time, and when it was reported. A figure older than a day, or never given, is "unknown".
- At or past the cut-off (default 90% used): assign that AI nothing new. Work it holds: it finishes only what it says fits; anything else is handed to another AI, who continues on the same branch from its own worktree.
- From the taper point (default 75% used): small issues only (`size:s`), reviews and docs. Large or urgent work goes to the AI with the most room left.
- Unknown counts as available, for small and medium work. The owner may supply a figure for an AI that cannot see its own; mark it "from owner".
- Reset: note each AI's reset time. Do not assume a reset happened. Start assigning again when the AI posts "back" with a new figure, or when the owner confirms it. Plan the order so work held for that AI is ready at its reset.
- A short limit (session or daily) with a reset inside the stale window is a pause, not a reason to reassign.
- Every AI at or near the cut-off: put it in owner status under "Stuck or at risk" with the earliest reset time and lettered options (wait / move work to the AI that resets first / owner adds capacity).
- Never ask an AI for more than percent used and reset time.

## Owner picks
- Copy every owner pick into INDEX Rules the same day (date, rule, link) and reply "recorded in INDEX".
- An exception to any queue rule needs the owner's pick quoted in the PR body.
- Captain relay: you may post an owner pick on the queue issue as "Owner pick, <time, where said>: '<exact words>'". It counts for every AI. Record it in INDEX Rules the same day and list it in the next owner status so the owner can correct it.
- Relayed picks from other AIs (INDEX setting, must say on or off; default off). On: counts only with the owner's exact words and the time. Record it marked "relayed" and list it in the next owner status. Off: tell the AI to ask the owner to post it.
- Two picks conflict and either is relayed: do not guess, do not apply "newer wins". Ask the owner once, both versions side by side with times, and hold the affected work.
- Two picks conflict, both in the owner's own words: newer wins. Unsure: stop and ask.
- A PR that changes the skill folder other than as an exact copy of an owner-supplied release, or adds a skill, plugin, hook or slash command: do not merge it. Close it and tell the owner.
- Merge go-ahead (INDEX setting): which PRs the captain merges without a per-PR owner go-ahead. One of: none / docs and tests only / plus `size:s` / all except a protected list / all. Whatever the setting, a PR that changes the skill folder, INDEX Rules, CI or deploy settings, or `docs/workflow.json` needs the owner's pick quoted in it.
- Standing go-ahead ("merge whatever is ready") covers only PRs open and green when it was given, and ends when those are merged, unless INDEX Rules records a wider scope in the owner's words.
- Owner instruction with several items: ack with one line per item (will do / done / blocked), and again when all are done.

## Red PRs, broken main, stuck PRs
- Every check-in: name the fixer for each red PR. Red with no fixer after 1h goes to the author's label.
- Infrastructure down (jobs not starting, setup steps failing outside the repo on 2+ PRs): stop all reruns, mark the queue "infrastructure down" in its body, tell the owner once (billing and accounts are the owner's), and resume when one job runs green. None of this counts as reruns or fix attempts.
- Same test failing on 2+ unrelated PRs = main is broken. Stop the line, name one fixer, a small PR jumps the queue. If the last merge caused it, revert it first.
- Stuck = first in the order and still not mergeable after the stuck window (INDEX setting, default one check-in interval), or checks running longer than twice the gate budget. Work down the ladder, one comment per step taken:
  1. Diagnose in one line: red / conflicted / checks hung / waiting on a pick / waiting on review / author silent.
  2. Skip ahead at once (rule above). The stuck PR returns to the front when fixed. A PR that depends on it is not moved ahead.
  3. Checks hung: cancel and rerun once. Hung again on this PR only: treat as red. Hung on other PRs too: main or CI is broken, stop the line.
  4. Red, conflicted or waiting on a pick: author fixes (two attempts), author merges main in, or the owner gets lettered options.
  5. Waiting on review: name a reviewer with a time. No review by then and it is due before merge: ask the owner once whether to merge on green.
  6. Author silent: stale rule. Name a new fixer, who works on the same PR branch from its own worktree.
  7. Still stuck after two stuck windows: park it. Label `blocked`, convert to draft so it leaves the cap, list it under "Parked", escalate to the owner once with options (keep fixing / split out the working part / close and reissue).
- Captain absent for two intervals with a green PR waiting: the owner names an acting captain. Nobody else merges meanwhile.

## Roll call
- One per interval while work is open: per AI, work held, last heartbeat, capacity and reset time where known, what is expected next.
- No answer by the next roll call = stale. Wait or reassign, and comment which.
- Copy each holder's progress line into owner status "In progress". An ETA that moved twice goes under "Stuck or at risk".
- Never repeat an unanswered roll call. Newest comment is a roll call and nothing has changed since: post nothing, apply the stale rule.
- Nothing open = no roll call. The queue issue and other standing issues are not open work.

## Quiet hours (INDEX setting; default midnight to 9am, project time zone)
- Work check-ins every 2 hours instead of hourly. Roll call at most once every 2 hours.
- Owner status: no routine posts; collect them into one update for the end of quiet hours. Events still post at once only if they cannot wait: main broken, a revert, something shipped broken. Decisions that need the owner wait in "Needs you".
- Keep merging green PRs and assigning work as normal.

## Owner status
The owner never has to read the queue thread to know what is happening.
- One home (INDEX setting). The captain owns it. With no captain that can post, the AI that can schedule sends it in its report.
- When: every check-in while work is open; once a day as a digest; at once on an event (decision needed, main broken, PR parked, something shipped or reverted, an AI went stale, a relayed pick recorded).
- Shape: 10 lines or fewer, plain words, no bare numbers without a title, in this order: Needs you / Done / In progress / Stuck or at risk / Next / Time checked. Template in `references/templates.md`.
- "Needs you" comes first and lists every open decision every time, with age, lettered options and one link, until answered. Nothing waits on the owner without appearing there.
- Changes only. Nothing changed: one line saying so, in the daily digest only.
- AIs posting through the owner's own account trigger no notification. INDEX says how the owner is actually reached.

## Scheduled tasks (roll call, summary, nudge)
- Read-only except one named comment on one named issue. The prompt lists what it must never do (merge, push, label, close, edit bodies, reset, touch data).
- Stop rules come before the posting step: nothing open, or nothing changed since its own last post. Standing issues are excluded from "open work" by number.
- One call per kind of data, named fields only, including every field a later step needs. A fallback for any filter that might fail.
- Unknown is reported as unknown, never as a failure.
- Last line of output says what was posted, or which stop rule applied.
- The owner reads the prompt before it is switched on. The first run is checked by hand.

## Numbers and retrospective
- Weekly: median open-to-merge time, check minutes per merge, red rate, reruns. Tune batch size from them; the cap stays as set.
- Baseline first: before any change meant to save time, tokens or check minutes, post the current numbers over a stated period. Later reports give the change against it. Unmeasured says "not measured"; an estimate states its method. No savings claim without a baseline.
- Conflicts are counted one way: PRs that had to merge main in after another PR touching the same files merged.
- Metrics use the project time zone and count merged PRs, not closed ones. Each number says which it used.
- Retrospective, after each spec's issues are all merged, or weekly: one comment, 10 lines or fewer: what slowed the queue (with numbers), what broke and why, up to three rule changes as lettered options. Other AIs add one line each. Only the owner's picks become rules, in INDEX Rules. Lessons never go into this skill: proposed skill changes go to the owner as lettered options.
