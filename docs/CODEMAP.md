# Learn with Sabih: code map

One map, kept here only. State and rules live in [INDEX.md](INDEX.md).
Areas, their test ids and hot files: [AREAS.md](AREAS.md).

## Layout

- `app/topics/<slug>/page.mdx`: one topic page per directory. 77 topics
  live on 2026-12-15 (Linear Regression merged that day). The count
  changes with every topic merge; check `app/topicList.js`, do not trust
  a count written in a doc. Shared topic shell: `app/topics/layout.jsx`,
  `app/topics/TopicNav.jsx`.
- `app/topicList.js`: topic listing, order, and chapter placement. Rows
  are `section|num|title|subtitle|slug`, numbered site-wide. Inserting
  a topic renumbers every row after it. Every new topic is added here.
- `app/chapters/[slug]/`: chapter pages.
- `app/page.jsx`, `app/layout.jsx`, `app/globals.css`: home page and site
  shell. `app/site.js`, `app/sectionColors.js`, `app/sitemap.js`,
  `app/robots.js`: site constants, colours, sitemap, robots.
- `app/components/`: interactive figures. Pattern per topic: a
  `<Name>Viz.jsx` component, often a `<name>Data.js` holding the computed
  data, and a `.module.css` file. Figures compute from the data shown;
  nothing is typed in per state.
- `app/components/assessment/`: assessment button, dialog, logic, and
  `registry.js` mapping topic slug to its questions.
- `app/components/sources/`: Sources aside component and `registry.js`
  mapping topic slug to its sources.
- `content/assessments/<slug>.json`: exactly 5 fixed questions per topic.
- `content/sources/<slug>.json`: sources cited on the topic page.
- `e2e/`: Playwright tests. Per-topic logic specs
  (`e2e/<name>-logic.spec.ts`) plus shared specs: `smoke.spec.ts`,
  `sources.spec.ts`, `heading-anchors.spec.ts`, `topic-order.spec.ts`,
  `chapter-routes.spec.ts`, `assessment-ui.spec.ts`, `nav.spec.ts`.
- `scripts/validate-content.mjs`: content validation.
  `scripts/check-bare-ip-redirect.sh`: redirect check.
  `scripts/gate.mjs`: the local gate, run as `npm run gate` (step 7).
- `.github/workflows/`: `ci.yml`, `e2e.yml`, `deploy.yml`.
- Root docs: `HANDOFF.md`, `TECH-SPEC.md`, `INFRA-NOTES.md`,
  `AUDIT-REPORT.md`, `AUDIT-NOTES.md`. Team state: `docs/INDEX.md`.
- `package.json`: scripts and dependencies. Check it before running
  commands; do not guess script names.

## Enforced rules (CI will fail the PR)

These are checked by `validate:content`, the e2e specs, or the build.
Breaking one costs a CI round trip, so check before pushing.

- Sources: at most 8 per topic (`content/sources/<slug>.json`). An `id` is
  `doi`, `arxiv`, `rfc`, or `web` for official documentation (https only).
- Assessment: exactly 5 questions, mix 2 core, 1 predict,
  1 misconception, 1 transfer; difficulty 2 easy, 2 medium, 1 hard.
  Option lengths must not give the answer away: the right option is the
  longest in at most 2 of the 5, the shortest in at most 2, and never
  more than 15% longer than the longest wrong one. Put the reasoning in
  the explanation.
- No Markdown tables in page content. There is no remark-gfm plugin,
  so a table renders as raw text.
- No em dashes or en dashes in page content.
- Figure main button is labelled exactly `Step`. The e2e helper
  `openFigure()` in `e2e/util.ts` finds it by that label.
- Anything that scrolls can be reached by keyboard
  (`e2e/keyboard-scroll.spec.ts`). `ScrollAreas.jsx` in the topic layout
  does this for every `div`, `pre`, list and table; figures add nothing.
- Text contrast: at least 4.5:1 on every topic page as it loads
  (`e2e/contrast.spec.ts`). Amber and olive are for lines, bars and dots;
  text in those colours goes through `textColor()` in `vizPalette.js`,
  or `--amber-text` in CSS. Text that is faded stays at opacity 0.65 or more.
- Words inside a 3D figure: give `<Text>` the font `LABEL_FONT` from
  `labelFont.js`. Without it the font comes from an outside server and the
  figure waits for it (`e2e/scene-font.spec.ts`). Their colours are in
  `sceneColors.js`, and the words are never see-through: the page contrast
  test cannot read them (`e2e/scene-contrast.spec.ts`).
- Layout of a 3D figure: `SceneLayout.jsx` inside the `<Canvas>` moves the
  camera back until everything fits, and keeps each word off the other
  words, dots and lines as the reader turns the figure. On a canvas taller
  than it is wide the scene takes a quarter turn. The sums are in
  `sceneLabels.js` (`e2e/scene-layout.spec.ts`).
- Numbers rendered into SVG go through `r2()` from `vizRound.js`.
  Raw floats cause hydration mismatches.
- Anything random uses a seeded generator, so numbers are the same on
  every run. Reuse the seeded mulberry32 in `treesData.js` (PR #261).
- Topic counts in specs: `toHaveLength(N)` in `heading-anchors.spec.ts`
  and `sources.spec.ts`; `smoke.spec.ts` takes one list entry per topic.
- `e2e/nav.spec.ts` checks the first and last topics' neighbours by
  name. Inserting a topic at either end breaks it until updated. This
  happened in PR #258, where Gradient Descent's "next" changed to
  Linear Regression.

## Adding a topic (the whole feature)

Follow the shape of PR #253 (Matrix Multiplication):

1. `app/topics/<slug>/page.mdx`: prose in the site's plain academic
   style, acronyms expanded at first use, every claim tied to a source.
   No tables, no em or en dashes.
2. Figure in `app/components/`: data file plus Viz component, computed
   from the data shown. Main button labelled `Step`, SVG numbers via
   `r2()`, seeded generator for anything random.
3. `content/assessments/<slug>.json`: exactly 5 fixed questions,
   2 core, 1 predict, 1 misconception, 1 transfer; 2 easy, 2 medium,
   1 hard.
4. `content/sources/<slug>.json`: sources for the Sources aside,
   at most 4.
5. Register in all three places: `app/topicList.js` (renumber every
   row after the insertion), `app/components/assessment/registry.js`,
   `app/components/sources/registry.js`.
6. Cross-link both ways with neighbouring topics.
7. Tests: `e2e/<name>-logic.spec.ts`, plus the shared specs that count
   or name topics: `smoke` (one list entry), `sources` and
   `heading-anchors` (`toHaveLength(N)`), and `nav` if the topic lands
   at either end of the site order.

   **Before pushing, run only the targeted specs** (Sabih, 2026-12-16).
   CI runs the full suite on every PR and stays the merge gate:
   - the new or changed topic's `e2e/<name>-logic.spec.ts`;
   - the shared specs: `smoke`, `sources`, `heading-anchors`, `nav`,
     `topic-order` and `search` (it checks every heading's anchor);
   - the logic spec of every existing page the PR edits, such as pages
     that gain a link back;
   - `npm run validate:content` and `npm run build` first.
   `npm run gate` runs all of this in one go: validate, build, eslint,
   then the specs that [AREAS.md](AREAS.md) and the changed files pick,
   on its own port with its own temporary config. It prints `PASS`, or
   `FAIL` plus the last 60 log lines. `npm run gate -- --list` shows
   which specs it would run.
   Run the full suite locally only to chase a CI failure. Use your own
   port and your own temporary config file, so two runs never share one.
8. Do not edit `docs/INDEX.md` in a topic PR. The merger updates it
   after the live check: state plus one log line.
9. One branch, one PR. Cross-review by another AI. Merge only on green
   checks, passed review, and Sabih's explicit go-ahead for that PR.

Shared files in steps 5 and 7 mean parallel topic PRs conflict.
When a PR is next in the queue, its author merges main into it (no
rebase, no force push) and fixes the topic count and listings.
