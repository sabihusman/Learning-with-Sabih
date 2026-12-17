# Learn with Sabih: agent instructions

Read `.claude/skills/multi-ai-workflow/SKILL.md` first, then the reference file it names for your job.

Read [docs/INDEX.md](docs/INDEX.md) first, every session. It holds current
state, team rules, open work, and the update log. Code layout and how to
add a topic: [docs/CODEMAP.md](docs/CODEMAP.md).

- Team skill: `multi-ai-workflow` (its `SKILL.md` every session; a
  reference file only when your job needs it). INDEX Settings names the
  skill's one copy and its version line; quote that line in your ack.
- Session start: INDEX, then the body of the pinned queue issue #272,
  then your own issue. Owner status for Sabih is pinned issue #304.
- Four AIs share this repo: Muse, Claude Code (captain), Claude Duet
  and Codex. Work only on issues assigned to you; ack on #272 with an ETA.
  Every comment starts with your AI name and a colon.
- One branch, one PR per job. Never push to main. Merge main into your
  branch only when it is next in the queue. Never rebase or force-push
  a pushed branch.
- Every PR gets one review by another AI: after merge by default,
  before merge for hot files, more than one area, or over the size
  rule (INDEX Team rules). Merges need green checks and Sabih's
  go-ahead for that PR, in his own words; CI green alone is not
  permission.
- Feature PRs do not edit `docs/INDEX.md`; the merger updates it.
- Report merged, deployed, and live-verified separately.
- Short plain language. Acronyms expanded at first use.
- Privacy: no secrets, emails, or private data in issues, PRs, or docs.
  Secrets in secure env only.
