# Learn with Sabih — code map

One map, kept here only. State and rules live in [INDEX.md](INDEX.md).

## Layout

- `app/topics/<slug>/page.mdx` — one topic page per directory. 76 topics
  on 2026-12-15. Shared topic shell: `app/topics/layout.jsx`,
  `app/topics/TopicNav.jsx`.
- `app/topicList.js` — topic listing, order, and chapter placement. Every
  new topic is added here.
- `app/chapters/[slug]/` — chapter pages.
- `app/page.jsx`, `app/layout.jsx`, `app/globals.css` — home page and site
  shell. `app/site.js`, `app/sectionColors.js`, `app/sitemap.js`,
  `app/robots.js` — site constants, colours, sitemap, robots.
- `app/components/` — interactive figures. Pattern per topic: a
  `<Name>Viz.jsx` component, often a `<name>Data.js` holding the computed
  data, and a `.module.css` file. Figures compute from the data shown;
  nothing is typed in per state.
- `app/components/assessment/` — assessment button, dialog, logic, and
  `registry.js` mapping topic slug to its questions.
- `app/components/sources/` — Sources aside component and `registry.js`
  mapping topic slug to its sources.
- `content/assessments/<slug>.json` — exactly 5 fixed questions per topic.
- `content/sources/<slug>.json` — sources cited on the topic page.
- `e2e/` — Playwright tests. Per-topic logic specs
  (`e2e/<name>-logic.spec.ts`) plus shared specs: `smoke.spec.ts`,
  `sources.spec.ts`, `heading-anchors.spec.ts`, `topic-order.spec.ts`,
  `chapter-routes.spec.ts`, `assessment-ui.spec.ts`.
- `scripts/validate-content.mjs` — content validation.
  `scripts/check-bare-ip-redirect.sh` — redirect check.
- `.github/workflows/` — `ci.yml`, `e2e.yml`, `deploy.yml`.
- Root docs: `HANDOFF.md`, `TECH-SPEC.md`, `INFRA-NOTES.md`,
  `AUDIT-REPORT.md`, `AUDIT-NOTES.md`. Team state: `docs/INDEX.md`.
- `package.json` — scripts and dependencies. Check it before running
  commands; do not guess script names.

## Adding a topic (the whole feature)

Follow the shape of PR #253 (Matrix Multiplication):

1. `app/topics/<slug>/page.mdx` — prose in the site's plain academic
   style, acronyms expanded at first use, every claim tied to a source.
2. Figure in `app/components/`: data file plus Viz component, computed
   from the data shown.
3. `content/assessments/<slug>.json` — exactly 5 fixed questions.
4. `content/sources/<slug>.json` — sources for the Sources aside.
5. Register in all three places: `app/topicList.js`,
   `app/components/assessment/registry.js`,
   `app/components/sources/registry.js`.
6. Cross-link both ways with neighbouring topics.
7. Tests: `e2e/<name>-logic.spec.ts`, plus updates to the shared specs
   that count topics (`smoke`, `sources`, `heading-anchors`).
8. Update `docs/INDEX.md` state plus one log line.
9. One branch, one PR. Cross-review by the other AI. Merge only on green
   checks, passed review, and Sabih's explicit go-ahead for that PR.

Shared files in steps 5, 7, and 8 mean parallel topic PRs conflict.
Whoever merges later rebases and fixes the topic count and listings.
