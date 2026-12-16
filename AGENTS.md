# Learn with Sabih: agent instructions

Read `.claude/skills/multi-ai-workflow/SKILL.md` first, then the reference file it names for your job.

Read [docs/INDEX.md](docs/INDEX.md) first, every session. It holds current
state, team rules, open work, and the update log. Code layout and how to
add a topic: [docs/CODEMAP.md](docs/CODEMAP.md).

- Three AIs share this repo: Muse, Claude Code, and Claude Duet.
  Hand off through GitHub issues and PRs. Claim only issues with your
  label (`for-muse`, `for-claude`, or `for-duet`). Comment your claim and ETA. If blocked, comment the
  blocker and relabel `needs-sabih`. Never sit on assigned work silently.
- Check Issues at session start, before claiming new work, and after each
  merge. Muse also checks on a 30-minute watch while Tier 3 item 6 runs.
- One branch, one PR per job. Never push to main. Own branch only; never
  switch another AI's folder or branch.
- Cross-review before merge. No self-merge. Merge only on green checks,
  passed cross-review, and Sabih's explicit go-ahead for that PR.
- The merger updates docs/INDEX.md after the live check: state plus
  one log line. Topic PRs do not edit it. Later mergers rebase their
  own branch onto main.
- Report merged, deployed, and live-verified separately.
- Short plain language. Acronyms expanded at first use.
- Privacy: no secrets, emails, or private data in issues, PRs, or docs.
  Secrets in secure env only.
